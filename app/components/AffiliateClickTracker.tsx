"use client";

import { useEffect } from "react";
import {
  appendAppleCampaignParams,
  buildAppStoreClickEventPayload,
  classifyAppleCtaHref,
  type AppStoreClickDetail,
} from "../../lib/app-store-attribution.mjs";

export type { AppStoreClickDetail };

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
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  session_id?: string;
};

type AffiliateAttribution = {
  referrer_host?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
};

type AffiliateWindow = Window & {
  dataLayer?: Array<Record<string, unknown>>;
  __SAVVY_AFFILIATE_BEACON_URL?: string;
  __SAVVY_FUNNEL_BEACON_URL?: string;
  __SAVVY_APP_STORE_PROVIDER_TOKEN?: string;
};

const DEFAULT_BEACON_URL = "/api/affiliate-click";
const DEFAULT_FUNNEL_BEACON_URL = "https://save-backend-production.up.railway.app/v0/analytics/events";
const ATTR_STORAGE_KEY = "savvy_aff_attr_v1";
const SESSION_STORAGE_KEY = "savvy_aff_sid_v1";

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

function captureSessionAttribution(): AffiliateAttribution {
  let stored: AffiliateAttribution = {};
  const raw = readSessionStorage(ATTR_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") stored = parsed as AffiliateAttribution;
    } catch {
      stored = {};
    }
  }

  const params = new URLSearchParams(window.location.search);
  const current: AffiliateAttribution = {};
  const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
  for (const key of utmKeys) {
    const val = params.get(key)?.trim();
    if (val) current[key] = val.slice(0, 64);
  }
  const refHost = parseExternalReferrerHost();
  if (refHost && !stored.referrer_host) {
    current.referrer_host = refHost;
  }

  const merged: AffiliateAttribution = { ...stored, ...current };
  if (Object.keys(current).length > 0) {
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

  const attributed = appendAppleCampaignParams(anchor.href, attribution, providerToken);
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

  const postHogKey = (process.env.NEXT_PUBLIC_POSTHOG_API_KEY ?? "").trim();
  if (postHogKey && postHogKey !== "phc_YOUR_KEY_HERE") {
    const postHogHost = (
      process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com"
    )
      .trim()
      .replace(/\/+$/, "");
    const postHogPayload = JSON.stringify({
      api_key: postHogKey,
      event: analyticsBody.event,
      distinct_id: analyticsBody.distinct_id,
      timestamp: analyticsBody.timestamp,
      properties: {
        $lib: "savvy-web-funnel",
        ...analyticsBody.properties,
      },
    });
    sendNonBlockingJsonBeacon(`${postHogHost}/capture/`, postHogPayload, {
      sameOrigin: false,
    });
  }
}

function handleAffiliateClick(event: MouseEvent) {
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
    captureSessionAttribution();
    if (activeTrackers === 0) {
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
