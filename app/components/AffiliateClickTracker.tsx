"use client";

import { useEffect } from "react";
import {
  buildAiReferralEventPayload,
  claimAiReferralLandingOnce,
  classifyAiReferral,
  resolveSessionAiAttribution,
  type AiAssistantId,
  type AiReferralDetail,
  type AiReferralMatchType,
} from "../../lib/ai-referral.mjs";
import {
  appendAppleCampaignParams,
  buildAppStoreClickEventPayload,
  classifyAppleCtaHref,
  organicLandingCampaign,
  type AppStoreClickDetail,
} from "../../lib/app-store-attribution.mjs";

export type { AiReferralDetail, AppStoreClickDetail };

export type AffiliateClickPayload = {
  sub_id: string;
  merchant: string;
  surface: string;
  slug: string;
  variant: string;
  position: number;
  label: string;
  locale: string;
  href: string;
  page: string;
  ts: number;
  referrer_host?: string;
  ai_assistant?: AiAssistantId;
  ai_referral_match?: AiReferralMatchType;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  session_id?: string;
};

type AffiliateAttribution = {
  referrer_host?: string;
  ai_assistant?: AiAssistantId;
  ai_referral_match?: AiReferralMatchType;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
};

type AffiliateWindow = Window & {
  dataLayer?: Array<Record<string, unknown>>;
  gtag?: (...args: unknown[]) => void;
  __SAVVY_AFFILIATE_BEACON_URL?: string;
  __SAVVY_AI_REFERRAL_BEACON_URL?: string;
  __SAVVY_FUNNEL_BEACON_URL?: string;
  __SAVVY_APP_STORE_PROVIDER_TOKEN?: string;
};

const DEFAULT_BEACON_URL = "/api/affiliate-click";
const DEFAULT_AI_REFERRAL_BEACON_URL = "/api/ai-referral";
const DEFAULT_FUNNEL_BEACON_URL = "https://save-backend-production.up.railway.app/v0/analytics/events";
const ATTR_STORAGE_KEY = "savvy_aff_attr_v1";
const SESSION_STORAGE_KEY = "savvy_aff_sid_v1";

const ORGANIC_LANDING_KEY = "savvy_organic_landing_v1";
let organicCampaign: string | undefined;
let activeTrackers = 0;

function readSessionStorage(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionStorage(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Private browsing or blocked storage must never break navigation.
  }
}

function getOrCreateSessionId(): string | undefined {
  const existing = readSessionStorage(SESSION_STORAGE_KEY);
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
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
  if (!next) return undefined;
  writeSessionStorage(SESSION_STORAGE_KEY, next);
  return next;
}

function parseExternalReferrerHost(): string | undefined {
  if (!document.referrer) return undefined;
  try {
    const refUrl = new URL(document.referrer);
    if (refUrl.protocol !== "https:" && refUrl.protocol !== "http:") return undefined;
    const host = refUrl.hostname.toLowerCase();
    if (!host || host === window.location.hostname.toLowerCase()) return undefined;
    return host;
  } catch {
    return undefined;
  }
}

function captureSessionAttribution(freshLanding = false): AffiliateAttribution {
  let stored: AffiliateAttribution = {};
  const params = new URLSearchParams(window.location.search);
  // A tagged arrival owns the entire campaign, even when it omits medium or content.
  const raw = freshLanding || params.get("utm_source")?.trim() ? null : readSessionStorage(ATTR_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") stored = parsed as AffiliateAttribution;
    } catch {
      stored = {};
    }
  }

  const current: AffiliateAttribution = {};
  const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
  for (const key of utmKeys) {
    const val = params.get(key)?.trim();
    if (val) current[key] = val.slice(0, 64);
  }
  const refHost = parseExternalReferrerHost();
  if (refHost && (!stored.referrer_host || classifyAiReferral({ referrerHost: refHost }))) {
    current.referrer_host = refHost;
  }

  const merged = resolveSessionAiAttribution(stored, current);
  if (JSON.stringify(merged) !== JSON.stringify(stored)) {
    writeSessionStorage(ATTR_STORAGE_KEY, JSON.stringify(merged));
  }
  return merged;
}

function resolveAffiliatePosition(
  anchor: HTMLAnchorElement,
  variant: string,
): number {
  const rawPos = anchor.dataset.affiliatePosition;
  if (rawPos !== undefined && rawPos !== "") {
    const parsed = Number(rawPos);
    if (Number.isInteger(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  const container =
    anchor.closest(".booking-cta, .guide-places, table") ??
    anchor.parentElement ??
    document;
  const siblings = Array.from(
    container.querySelectorAll<HTMLAnchorElement>("a[data-affiliate-subid]"),
  ).filter((el) => !variant || (el.dataset.affiliateVariant ?? "") === variant);

  return Math.max(0, siblings.indexOf(anchor));
}

function sendPostHogCapture(
  event: string,
  distinctId: string,
  timestamp: string,
  properties: Record<string, unknown>,
): void {
  const postHogKey = (process.env.NEXT_PUBLIC_POSTHOG_API_KEY ?? "").trim();
  if (!postHogKey || postHogKey === "phc_YOUR_KEY_HERE") return;
  const postHogHost = (
    process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com"
  )
    .trim()
    .replace(/\/+$/, "");
  const postHogPayload = JSON.stringify({
    api_key: postHogKey,
    event,
    distinct_id: distinctId,
    timestamp,
    properties: {
      $lib: "savvy-web-funnel",
      ...properties,
    },
  });
  sendNonBlockingJsonBeacon(`${postHogHost}/capture/`, postHogPayload, {
    sameOrigin: false,
  });
}

function dispatchAiReferralLanding(attribution: AffiliateAttribution): void {
  if (!attribution.ai_assistant) return;
  const page = window.location.pathname;
  if (
    !claimAiReferralLandingOnce(
      readSessionStorage,
      writeSessionStorage,
      attribution.ai_assistant,
    )
  ) {
    return;
  }

  const sessionId = getOrCreateSessionId();
  const { detail, distinctId, timestamp } = buildAiReferralEventPayload({
    assistant: attribution.ai_assistant,
    matchType: attribution.ai_referral_match ?? "referrer",
    page,
    locale: document.documentElement.lang || "",
    attribution,
    sessionId,
  });

  window.dispatchEvent(
    new CustomEvent<AiReferralDetail>("savvy:ai_referral", {
      detail,
    }),
  );

  const win = window as AffiliateWindow;
  if (Array.isArray(win.dataLayer)) {
    win.dataLayer.push({ ...detail });
  }
  if (typeof win.gtag === "function") {
    try {
      win.gtag("event", "ai_referral_landing", {
        ai_assistant: detail.ai_assistant,
        match_type: detail.match_type,
        surface: detail.surface,
        page: detail.page,
        locale: detail.locale,
        ...(detail.referrer_host ? { referrer_host: detail.referrer_host } : {}),
        ...(detail.utm_source ? { utm_source: detail.utm_source } : {}),
      });
    } catch {
      // Never block page hydration if third-party gtag throws.
    }
  }

  const aiBeaconUrl =
    win.__SAVVY_AI_REFERRAL_BEACON_URL ??
    process.env.NEXT_PUBLIC_AI_REFERRAL_BEACON_URL ??
    DEFAULT_AI_REFERRAL_BEACON_URL;
  sendNonBlockingJsonBeacon(aiBeaconUrl, JSON.stringify(detail), {
    sameOrigin: aiBeaconUrl.startsWith("/"),
  });

  sendPostHogCapture("ai_referral_landing", distinctId, timestamp, {
    platform: "web",
    ai_assistant: detail.ai_assistant,
    match_type: detail.match_type,
    surface: detail.surface,
    page: detail.page,
    ...(detail.locale ? { locale: detail.locale } : {}),
    ...(detail.referrer_host ? { referrer_host: detail.referrer_host } : {}),
    ...(detail.utm_source ? { utm_source: detail.utm_source } : {}),
    ...(detail.utm_medium ? { utm_medium: detail.utm_medium } : {}),
    ...(detail.utm_campaign ? { utm_campaign: detail.utm_campaign } : {}),
    ...(detail.utm_content ? { utm_content: detail.utm_content } : {}),
  });
}

function sendNonBlockingJsonBeacon(
  url: string,
  serialized: string,
  { sameOrigin }: { sameOrigin: boolean },
): void {
  if (!url) return;
  let sent = false;
  if (typeof navigator.sendBeacon === "function") {
    try {
      const mimeType = sameOrigin ? "application/json" : "text/plain";
      const blob = new Blob([serialized], { type: mimeType });
      sent = navigator.sendBeacon(url, blob);
    } catch {
      sent = false;
    }
  }
  if (!sent && typeof fetch === "function") {
    try {
      void fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: serialized,
        keepalive: true,
        credentials: sameOrigin ? "same-origin" : "omit",
      }).catch(() => {
        // Never block outbound navigation on telemetry failures.
      });
    } catch {
      // Never block outbound navigation on telemetry failures.
    }
  }
}

function dispatchAffiliateClick(anchor: HTMLAnchorElement) {
  const subId = anchor.dataset.affiliateSubid ?? "";
  if (!subId) return;

  const variant = anchor.dataset.affiliateVariant ?? "";
  const label = (
    anchor.dataset.affiliateLabel ??
    anchor.textContent ??
    ""
  )
    .replace(/\s+/g, " ")
    .trim();

  const attribution = captureSessionAttribution();
  const sessionId = getOrCreateSessionId();

  const payload: AffiliateClickPayload = {
    sub_id: subId,
    merchant: anchor.dataset.affiliateMerchant ?? "",
    surface: anchor.dataset.affiliateSurface ?? "",
    slug: anchor.dataset.affiliateSlug ?? "",
    variant,
    position: resolveAffiliatePosition(anchor, variant),
    label,
    locale: document.documentElement.lang || "",
    href: anchor.href,
    page: window.location.pathname,
    ts: Date.now(),
    ...attribution,
    ...(sessionId ? { session_id: sessionId } : {}),
  };

  window.dispatchEvent(
    new CustomEvent<AffiliateClickPayload>("savvy:affiliate_click", {
      detail: payload,
    }),
  );

  const win = window as AffiliateWindow;
  if (Array.isArray(win.dataLayer)) {
    win.dataLayer.push({ event: "savvy_affiliate_click", ...payload });
  }

  const beaconUrl =
    win.__SAVVY_AFFILIATE_BEACON_URL ??
    process.env.NEXT_PUBLIC_AFFILIATE_BEACON_URL ??
    DEFAULT_BEACON_URL;
  sendNonBlockingJsonBeacon(beaconUrl, JSON.stringify(payload), { sameOrigin: true });
}

function dispatchAppleCtaClick(anchor: HTMLAnchorElement) {
  const destination = classifyAppleCtaHref(anchor.href);
  if (!destination) return;

  const attribution = captureSessionAttribution();
  const sessionId = getOrCreateSessionId();
  const win = window as AffiliateWindow;

  const providerToken =
    win.__SAVVY_APP_STORE_PROVIDER_TOKEN ??
    (process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN?.trim() ||
      process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN ||
      "");

  const ideaId = anchor.dataset.ideaId?.trim() || undefined;
  const attributed = appendAppleCampaignParams(
    anchor.href,
    attribution,
    providerToken,
    organicCampaign,
    ideaId,
  );
  if (attributed.modified) {
    try {
      anchor.href = attributed.href;
    } catch {
      // Never block outbound App Store navigation if href mutation fails.
    }
  }

  const label = (anchor.dataset.ctaLabel ?? anchor.textContent ?? "")
    .replace(/\s+/g, " ")
    .trim();

  const { detail, analyticsBody } = buildAppStoreClickEventPayload({
    destination,
    href: attributed.href,
    page: window.location.pathname,
    locale: document.documentElement.lang || "",
    label,
    surface: anchor.dataset.ctaSurface,
    attribution,
    sessionId,
    ideaId,
    appleCt: attributed.ct,
    applePt: attributed.pt,
  });

  window.dispatchEvent(
    new CustomEvent<AppStoreClickDetail>("savvy:app_store_click", {
      detail,
    }),
  );

  if (Array.isArray(win.dataLayer)) {
    win.dataLayer.push({ ...detail });
  }

  const funnelBeaconUrl =
    win.__SAVVY_FUNNEL_BEACON_URL ??
    (process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL?.trim() ||
      process.env.NEXT_PUBLIC_FUNNEL_BEACON_URL ||
      DEFAULT_FUNNEL_BEACON_URL);
  sendNonBlockingJsonBeacon(funnelBeaconUrl, JSON.stringify(analyticsBody), {
    sameOrigin: funnelBeaconUrl.startsWith("/"),
  });

  sendPostHogCapture(
    analyticsBody.event,
    analyticsBody.distinct_id,
    analyticsBody.timestamp,
    analyticsBody.properties,
  );
}

function handleAffiliateClick(event: MouseEvent) {
  if (event.isTrusted === false) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const affiliateAnchor = target.closest("a[data-affiliate-subid]");
  if (affiliateAnchor instanceof HTMLAnchorElement) {
    dispatchAffiliateClick(affiliateAnchor);
    return;
  }
  const linkAnchor = target.closest("a[href]");
  if (linkAnchor instanceof HTMLAnchorElement) {
    dispatchAppleCtaClick(linkAnchor);
  }
}

function handleAffiliateAuxClick(event: MouseEvent) {
  if (event.button !== 1) return;
  handleAffiliateClick(event);
}

export default function AffiliateClickTracker() {
  useEffect(() => {
    const internal = document.referrer.startsWith(window.location.origin + "/");
    // A fresh search arrival in the same tab must not inherit an old UTM or AI source.
    const landing = activeTrackers === 0 && !internal
      ? organicLandingCampaign(parseExternalReferrerHost(), window.location.pathname, window.location.search)
      : undefined;
    const attribution = captureSessionAttribution(Boolean(landing));
    dispatchAiReferralLanding(attribution);
    if (activeTrackers === 0) {
      organicCampaign = internal ? readSessionStorage(ORGANIC_LANDING_KEY) || undefined : landing;
      writeSessionStorage(ORGANIC_LANDING_KEY, organicCampaign ?? "");
      document.addEventListener("click", handleAffiliateClick, {
        capture: true,
        passive: true,
      });
      document.addEventListener("auxclick", handleAffiliateAuxClick, {
        capture: true,
        passive: true,
      });
    }
    activeTrackers += 1;
    return () => {
      activeTrackers = Math.max(0, activeTrackers - 1);
      if (activeTrackers === 0) {
        document.removeEventListener("click", handleAffiliateClick, {
          capture: true,
        });
        document.removeEventListener("auxclick", handleAffiliateAuxClick, {
          capture: true,
        });
      }
    };
  }, []);

  return null;
}
