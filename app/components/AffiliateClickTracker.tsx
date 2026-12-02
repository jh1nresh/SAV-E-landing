"use client";

import { useEffect } from "react";

export type AffiliateClickPayload = {
  sub_id: string;
  merchant: string;
  surface: string;
  slug: string;
  variant: string;
  href: string;
  page: string;
  ts: number;
};

type AffiliateWindow = Window & {
  dataLayer?: Array<Record<string, unknown>>;
  __SAVVY_AFFILIATE_BEACON_URL?: string;
};

let activeTrackers = 0;

function handleAffiliateClick(event: MouseEvent) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const anchor = target.closest("a[data-affiliate-subid]");
  if (!(anchor instanceof HTMLAnchorElement)) return;

  const subId = anchor.dataset.affiliateSubid ?? "";
  if (!subId) return;

  const payload: AffiliateClickPayload = {
    sub_id: subId,
    merchant: anchor.dataset.affiliateMerchant ?? "",
    surface: anchor.dataset.affiliateSurface ?? "",
    slug: anchor.dataset.affiliateSlug ?? "",
    variant: anchor.dataset.affiliateVariant ?? "",
    href: anchor.href,
    page: window.location.pathname,
    ts: Date.now(),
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
    process.env.NEXT_PUBLIC_AFFILIATE_BEACON_URL;
  if (beaconUrl && typeof navigator.sendBeacon === "function") {
    try {
      const blob = new Blob([JSON.stringify(payload)], {
        type: "application/json",
      });
      navigator.sendBeacon(beaconUrl, blob);
    } catch {
      // Never block outbound navigation on telemetry failures.
    }
  }
}

export default function AffiliateClickTracker() {
  useEffect(() => {
    if (activeTrackers === 0) {
      document.addEventListener("click", handleAffiliateClick, {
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
      }
    };
  }, []);

  return null;
}
