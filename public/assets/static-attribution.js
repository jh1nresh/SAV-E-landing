(() => {
  "use strict";

  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (document.__savvyStaticAttrInstalled) return;
  document.__savvyStaticAttrInstalled = true;

  const DEFAULT_BEACON_URL = "/api/affiliate-click";
  const DEFAULT_FUNNEL_BEACON_URL =
    "https://save-backend-production.up.railway.app/v0/analytics/events";
  const ATTR_STORAGE_KEY = "savvy_aff_attr_v1";
  const SESSION_STORAGE_KEY = "savvy_aff_sid_v1";
  const APPLE_CAMPAIGN_TOKEN_MAX_LEN = 30;
  const PROVIDER_TOKEN_RE = /^\d{4,16}$/;
  const SESSION_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
  const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
  const ALLOWED_ATTR_KEYS = ["referrer_host", ...UTM_KEYS];

  function readSessionStorage(key) {
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeSessionStorage(key, value) {
    try {
      window.sessionStorage.setItem(key, value);
    } catch {
      // Private browsing or blocked storage must never break navigation.
    }
  }

  function readMetaContent(name) {
    if (typeof document.querySelector !== "function") return "";
    try {
      const meta = document.querySelector(`meta[name="${name}"]`);
      const content = meta && typeof meta.getAttribute === "function" ? meta.getAttribute("content") : "";
      return typeof content === "string" ? content.trim() : "";
    } catch {
      return "";
    }
  }

  function sanitizeProviderToken(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    return PROVIDER_TOKEN_RE.test(trimmed) ? trimmed : "";
  }

  function sanitizeBeaconUrl(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 500) return "";
    if (/[\u0000-\u001f\u007f\s"'<>]/.test(trimmed)) return "";
    if (trimmed.startsWith("/")) {
      if (trimmed.startsWith("//") || trimmed.includes("\\") || trimmed.length > 200) return "";
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:") return "";
      if (parsed.username || parsed.password) return "";
      return parsed.toString();
    } catch {
      return "";
    }
  }

  function resolveProviderToken() {
    if (typeof window.__SAVVY_APP_STORE_PROVIDER_TOKEN === "string") {
      return sanitizeProviderToken(window.__SAVVY_APP_STORE_PROVIDER_TOKEN);
    }
    return sanitizeProviderToken(readMetaContent("savvy-apple-pt"));
  }

  function resolveFunnelBeaconUrl() {
    if (typeof window.__SAVVY_FUNNEL_BEACON_URL === "string") {
      return sanitizeBeaconUrl(window.__SAVVY_FUNNEL_BEACON_URL);
    }
    const fromMeta = sanitizeBeaconUrl(readMetaContent("savvy-funnel-beacon"));
    return fromMeta || DEFAULT_FUNNEL_BEACON_URL;
  }

  function resolveAffiliateBeaconUrl() {
    if (typeof window.__SAVVY_AFFILIATE_BEACON_URL === "string") {
      return sanitizeBeaconUrl(window.__SAVVY_AFFILIATE_BEACON_URL);
    }
    return DEFAULT_BEACON_URL;
  }

  let memorySessionId = "";

  function getOrCreateSessionId() {
    const existing = readSessionStorage(SESSION_STORAGE_KEY);
    if (existing && SESSION_ID_RE.test(existing)) {
      memorySessionId = existing;
      return existing;
    }
    if (memorySessionId && SESSION_ID_RE.test(memorySessionId)) return memorySessionId;
    let next = "";
    try {
      if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        next = crypto.randomUUID().replace(/-/g, "");
      } else if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        const bytes = new Uint8Array(12);
        crypto.getRandomValues(bytes);
        next = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      }
    } catch {
      return undefined;
    }
    if (!next || !SESSION_ID_RE.test(next)) return undefined;
    memorySessionId = next;
    writeSessionStorage(SESSION_STORAGE_KEY, next);
    return next;
  }

  function parseExternalReferrerHost() {
    if (!document.referrer) return undefined;
    try {
      const refUrl = new URL(document.referrer);
      if (refUrl.protocol !== "https:" && refUrl.protocol !== "http:") return undefined;
      const host = refUrl.hostname.toLowerCase();
      const ownHost = (window.location && window.location.hostname ? window.location.hostname : "").toLowerCase();
      if (!host || host === ownHost) return undefined;
      return host;
    } catch {
      return undefined;
    }
  }

  function captureSessionAttribution() {
    const stored = {};
    const params = new URLSearchParams((window.location && window.location.search) || "");
    const raw = params.get("utm_source")?.trim() ? null : readSessionStorage(ATTR_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          for (const key of ALLOWED_ATTR_KEYS) {
            if (typeof parsed[key] === "string" && parsed[key].trim()) {
              stored[key] = parsed[key].trim().slice(0, key === "referrer_host" ? 120 : 64);
            }
          }
        }
      } catch {
        // Ignore corrupt stored attribution JSON.
      }
    }

    const current = {};
    for (const key of UTM_KEYS) {
      const val = params.get(key);
      const trimmed = typeof val === "string" ? val.trim() : "";
      if (trimmed) current[key] = trimmed.slice(0, 64);
    }
    const refHost = parseExternalReferrerHost();
    if (refHost && !stored.referrer_host) {
      current.referrer_host = refHost;
    }

    const merged = Object.assign({}, stored, current);
    if (Object.keys(current).length > 0) {
      writeSessionStorage(ATTR_STORAGE_KEY, JSON.stringify(merged));
    }
    return merged;
  }

  function sanitizeTokenSegment(raw) {
    if (typeof raw !== "string") return "";
    return raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function classifyAppleCtaHref(rawHref) {
    if (typeof rawHref !== "string") return null;
    const trimmed = rawHref.trim();
    if (trimmed.length < 12 || trimmed.length > 1000) return null;
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null;
    }
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (host === "apps.apple.com") return "app_store";
    if (host === "testflight.apple.com") return "testflight";
    return null;
  }

  // Mirror lib/app-store-attribution.mjs on the standalone landing pages.
  function fitCampaignToken(token) {
    if (token.length <= APPLE_CAMPAIGN_TOKEN_MAX_LEN) return token;
    // Keep long campaigns with the same prefix distinguishable within Apple's limit.
    let hash = 2166136261;
    for (const char of token) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return `${token.slice(0, APPLE_CAMPAIGN_TOKEN_MAX_LEN - 9)}_${(hash >>> 0).toString(16).padStart(8, "0")}`;
  }

  function buildAppleCampaignToken(attribution) {
    const source = sanitizeTokenSegment(attribution && attribution.utm_source);
    if (!source) return undefined;

    const campaign = sanitizeTokenSegment(attribution && attribution.utm_campaign);
    const content = sanitizeTokenSegment(attribution && attribution.utm_content);
    const parts = [source];
    if (campaign && campaign !== source) parts.push(campaign);
    if (content && content !== campaign && content !== source) parts.push(content);

    const joined = parts.join("_").replace(/[_-]+$/g, "");
    return fitCampaignToken(joined || source);
  }

  function appendAppleCampaignParams(rawHref, attribution, providerToken) {
    const destination = classifyAppleCtaHref(rawHref);
    if (destination !== "app_store") {
      return { href: rawHref, ct: undefined, pt: undefined, mt: undefined, modified: false };
    }

    const campaignToken = buildAppleCampaignToken(attribution);
    if (!campaignToken) {
      return { href: rawHref, ct: undefined, pt: undefined, mt: undefined, modified: false };
    }

    const parsed = new URL(rawHref);
    let modified = false;
    const cleanProviderToken = sanitizeProviderToken(providerToken) || undefined;

    if (!parsed.searchParams.get("pt") && cleanProviderToken) {
      parsed.searchParams.set("pt", cleanProviderToken);
      modified = true;
    }
    if (!parsed.searchParams.get("ct")) {
      parsed.searchParams.set("ct", campaignToken);
      modified = true;
    }
    if (!parsed.searchParams.get("mt")) {
      parsed.searchParams.set("mt", "8");
      modified = true;
    }

    return {
      href: parsed.toString(),
      ct: parsed.searchParams.get("ct") || undefined,
      pt: parsed.searchParams.get("pt") || undefined,
      mt: parsed.searchParams.get("mt") || undefined,
      modified,
    };
  }

  function inferCtaSurface(pathname) {
    if (typeof pathname !== "string") return "landing";
    const normalized = pathname.replace(/^\/(?:en|zh-tw)(?=\/|$)/i, "") || "/";
    if (normalized === "/") return "landing";
    if (normalized.startsWith("/explore")) return "explore";
    if (normalized.startsWith("/metro")) return "metro";
    if (normalized.startsWith("/travel")) return "travel";
    if (normalized.startsWith("/guides") || normalized.startsWith("/guide")) return "guide";
    if (normalized.startsWith("/posts") || normalized.startsWith("/post")) return "post";
    if (normalized.startsWith("/earlyaccess")) return "earlyaccess";
    if (normalized.startsWith("/planner")) return "planner";
    if (normalized.startsWith("/trips")) return "trips";
    return "other";
  }

  function buildAppStoreClickEventPayload({
    destination,
    href,
    page,
    locale,
    label,
    surface,
    attribution,
    sessionId,
    appleCt,
    applePt,
    ts,
  }) {
    const nowTs = typeof ts === "number" ? ts : Date.now();
    const event = destination === "testflight" ? "testflight_cta_click" : "app_store_cta_click";
    const resolvedSurface = (surface || "").trim() || inferCtaSurface(page);
    const safePage =
      typeof page === "string" && page.startsWith("/") ? page.split(/[?#]/)[0].slice(0, 200) : "/";
    const safeLabel =
      typeof label === "string" ? label.replace(/\s+/g, " ").trim().slice(0, 128) : "";
    const safeLocale = typeof locale === "string" ? locale.trim().slice(0, 16) : "";

    const detail = {
      event,
      destination,
      surface: resolvedSurface,
      label: safeLabel,
      locale: safeLocale,
      href,
      page: safePage,
      ts: nowTs,
    };
    const properties = {
      platform: "web",
      destination,
      surface: resolvedSurface,
      page: safePage,
    };
    if (safeLocale) properties.locale = safeLocale;
    if (safeLabel) properties.label = safeLabel;
    for (const key of ALLOWED_ATTR_KEYS) {
      if (attribution && attribution[key]) {
        detail[key] = attribution[key];
        properties[key] = attribution[key];
      }
    }
    if (sessionId) detail.session_id = sessionId;
    if (appleCt) {
      detail.apple_ct = appleCt;
      properties.apple_ct = appleCt;
    }
    if (applePt) {
      detail.apple_pt = applePt;
      properties.apple_pt = applePt;
    }

    const analyticsBody = {
      event,
      distinct_id: sessionId ? `web_${sessionId}` : `web_anon_${String(nowTs)}`,
      timestamp: new Date(nowTs).toISOString(),
      properties,
    };

    return { detail, analyticsBody };
  }

  function isSameOriginBeacon(url) {
    if (url.startsWith("/")) return true;
    try {
      const origin = window.location && window.location.origin;
      return Boolean(origin && new URL(url).origin === origin);
    } catch {
      return false;
    }
  }

  function sendNonBlockingJsonBeacon(url, serialized) {
    if (!url) return;
    const sameOrigin = isSameOriginBeacon(url);
    let sent = false;
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      try {
        const mimeType = sameOrigin ? "application/json" : "text/plain";
        const body = typeof Blob === "function" ? new Blob([serialized], { type: mimeType }) : serialized;
        sent = navigator.sendBeacon(url, body);
      } catch {
        sent = false;
      }
    }
    if (!sent && typeof fetch === "function") {
      try {
        Promise.resolve(
          fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: serialized,
            keepalive: true,
            credentials: sameOrigin ? "same-origin" : "omit",
          }),
        ).catch(() => {
          // Never block outbound navigation on telemetry failures.
        });
      } catch {
        // Never block outbound navigation on telemetry failures.
      }
    }
  }

  function getAttr(el, name) {
    if (!el || typeof el.getAttribute !== "function") return "";
    const val = el.getAttribute(name);
    return typeof val === "string" ? val : "";
  }

  function getAnchorHref(anchor) {
    if (!anchor) return "";
    if (typeof anchor.href === "string" && anchor.href) return anchor.href;
    return getAttr(anchor, "href");
  }

  function setAnchorHref(anchor, nextHref) {
    try {
      anchor.href = nextHref;
    } catch {
      // Ignore read-only href wrappers.
    }
    try {
      if (typeof anchor.setAttribute === "function" && getAttr(anchor, "href") !== nextHref) {
        anchor.setAttribute("href", nextHref);
      }
    } catch {
      // Never block outbound navigation if attribute mutation fails.
    }
  }

  function decorateAppleAnchor(anchor, attribution, providerToken) {
    const rawHref = getAnchorHref(anchor);
    const attributed = appendAppleCampaignParams(rawHref, attribution, providerToken);
    if (attributed.modified) {
      setAnchorHref(anchor, attributed.href);
    }
    return attributed;
  }

  function decorateAllAppleLinks(initialAttribution) {
    if (typeof document.querySelectorAll !== "function") return;
    const attribution = initialAttribution || captureSessionAttribution();
    if (!attribution.utm_source) return;
    const providerToken = resolveProviderToken();
    const anchors = document.querySelectorAll("a[href]");
    for (let i = 0; i < anchors.length; i += 1) {
      if (classifyAppleCtaHref(getAnchorHref(anchors[i])) === "app_store") {
        decorateAppleAnchor(anchors[i], attribution, providerToken);
      }
    }
  }

  function resolveAffiliatePosition(anchor, variant) {
    const rawPos = getAttr(anchor, "data-affiliate-position") || getAttr(anchor, "data-aff-position");
    if (rawPos !== "") {
      const parsed = Number(rawPos);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 100) {
        return parsed;
      }
    }
    const container =
      (typeof anchor.closest === "function" && anchor.closest(".booking-cta, .guide-places, table")) ||
      anchor.parentElement ||
      document;
    if (!container || typeof container.querySelectorAll !== "function") return 0;
    const siblings = Array.from(
      container.querySelectorAll("a[data-affiliate-subid], a[data-aff-merchant]"),
    ).filter((el) => {
      if (!variant) return true;
      const elVariant = getAttr(el, "data-affiliate-variant") || getAttr(el, "data-aff-variant");
      return elVariant === variant;
    });
    return Math.min(100, Math.max(0, siblings.indexOf(anchor)));
  }

  function emitWindowEvent(name, detail) {
    if (typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") return;
    try {
      window.dispatchEvent(new CustomEvent(name, { detail }));
    } catch {
      // Ignore synthetic event errors in restricted environments.
    }
  }

  function dispatchAffiliateClick(anchor) {
    const subId = getAttr(anchor, "data-affiliate-subid") || getAttr(anchor, "data-aff-subid");
    if (!subId) return false;

    const variant = getAttr(anchor, "data-affiliate-variant") || getAttr(anchor, "data-aff-variant");
    const label = (
      getAttr(anchor, "data-affiliate-label") ||
      getAttr(anchor, "data-aff-label") ||
      anchor.textContent ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim();

    const attribution = captureSessionAttribution();
    const sessionId = getOrCreateSessionId();

    const payload = {
      sub_id: subId,
      merchant: getAttr(anchor, "data-affiliate-merchant") || getAttr(anchor, "data-aff-merchant"),
      surface: getAttr(anchor, "data-affiliate-surface") || getAttr(anchor, "data-aff-surface"),
      slug: getAttr(anchor, "data-affiliate-slug") || getAttr(anchor, "data-aff-slug"),
      variant,
      position: resolveAffiliatePosition(anchor, variant),
      label,
      locale: (document.documentElement && document.documentElement.lang) || "",
      href: getAnchorHref(anchor),
      page: (window.location && window.location.pathname) || "/",
      ts: Date.now(),
    };
    for (const key of ALLOWED_ATTR_KEYS) {
      if (attribution[key]) payload[key] = attribution[key];
    }
    if (sessionId) payload.session_id = sessionId;

    emitWindowEvent("savvy:affiliate_click", payload);
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push(Object.assign({ event: "savvy_affiliate_click" }, payload));
    }

    const beaconUrl = resolveAffiliateBeaconUrl();
    sendNonBlockingJsonBeacon(beaconUrl, JSON.stringify(payload));
    return true;
  }

  function dispatchAppleCtaClick(anchor) {
    const rawHref = getAnchorHref(anchor);
    const destination = classifyAppleCtaHref(rawHref);
    if (!destination) return;

    const attribution = captureSessionAttribution();
    const sessionId = getOrCreateSessionId();
    const providerToken = resolveProviderToken();
    const attributed = decorateAppleAnchor(anchor, attribution, providerToken);

    const label = (getAttr(anchor, "data-cta-label") || anchor.textContent || "")
      .replace(/\s+/g, " ")
      .trim();

    const { detail, analyticsBody } = buildAppStoreClickEventPayload({
      destination,
      href: attributed.href,
      page: (window.location && window.location.pathname) || "/",
      locale: (document.documentElement && document.documentElement.lang) || "",
      label,
      surface: getAttr(anchor, "data-cta-surface"),
      attribution,
      sessionId,
      appleCt: attributed.ct,
      applePt: attributed.pt,
    });

    emitWindowEvent("savvy:app_store_click", detail);
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push(Object.assign({}, detail));
    }

    const funnelBeaconUrl = resolveFunnelBeaconUrl();
    sendNonBlockingJsonBeacon(funnelBeaconUrl, JSON.stringify(analyticsBody));
  }

  function findClosestAnchor(target, selector) {
    const el = target && target.nodeType === 3 ? target.parentElement : target;
    if (!el || typeof el.closest !== "function") return null;
    const anchor = el.closest(selector);
    if (!anchor || typeof anchor.getAttribute !== "function") return null;
    return anchor;
  }

  function handlePointerOrContext(event) {
    const anchor = findClosestAnchor(event && event.target, "a[href]");
    if (!anchor) return;
    if (classifyAppleCtaHref(getAnchorHref(anchor)) !== "app_store") return;
    const attribution = captureSessionAttribution();
    decorateAppleAnchor(anchor, attribution, resolveProviderToken());
  }

  function handleClick(event) {
    const affiliateAnchor = findClosestAnchor(
      event && event.target,
      "a[data-affiliate-subid], a[data-aff-merchant]",
    );
    if (affiliateAnchor && dispatchAffiliateClick(affiliateAnchor)) {
      return;
    }
    const linkAnchor = findClosestAnchor(event && event.target, "a[href]");
    if (linkAnchor) {
      dispatchAppleCtaClick(linkAnchor);
    }
  }

  function handleAuxClick(event) {
    if (!event || event.button !== 1) return;
    handleClick(event);
  }

  function init() {
    const attribution = captureSessionAttribution();
    getOrCreateSessionId();
    decorateAllAppleLinks(attribution);
  }

  if (typeof document.addEventListener === "function") {
    document.addEventListener("pointerdown", handlePointerOrContext, {
      capture: true,
      passive: true,
    });
    document.addEventListener("contextmenu", handlePointerOrContext, {
      capture: true,
      passive: true,
    });
    document.addEventListener("click", handleClick, {
      capture: true,
      passive: true,
    });
    document.addEventListener("auxclick", handleAuxClick, {
      capture: true,
      passive: true,
    });
  }

  if (document.readyState === "loading" && typeof document.addEventListener === "function") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
