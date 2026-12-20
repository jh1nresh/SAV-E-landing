"use client";

import { useEffect, useState } from "react";
import { APP_STORE_URL, TESTFLIGHT_URL, pickLang, type SiteLang } from "../site";
import { useSiteLang } from "../SiteChrome";

export type MobileStickyAppBarProps = {
  locale?: SiteLang;
  shopCount: number;
  targetId?: string;
};

const NAV_ARIA = {
  "zh-Hant": "Savvy App 快速下載列",
  "zh-Hans": "Savvy App 快速下载栏",
  en: "Savvy App quick actions",
  ja: "Savvy アプリクイックバー",
  ko: "Savvy 앱 빠른 실행 바",
} as const;

const DISMISS_ARIA = {
  "zh-Hant": "關閉快速下載列",
  "zh-Hans": "关闭快速下载栏",
  en: "Dismiss Savvy bar",
  ja: "バーを閉じる",
  ko: "앱 바 닫기",
} as const;

const PREORDER_LABEL = {
  "zh-Hant": "免費預購",
  "zh-Hans": "免费预订",
  en: "Pre-Order",
  ja: "無料予約",
  ko: "무료 예약",
} as const;

const TESTFLIGHT_LABEL = {
  "zh-Hant": "先試用",
  "zh-Hans": "先试用",
  en: "Try Beta",
  ja: "今すぐ試す",
  ko: "베타 체험",
} as const;

function buildHookCopy(locale: SiteLang, shopCount: number): string {
  const count = Math.max(1, Math.floor(shopCount));
  switch (locale) {
    case "zh-Hans":
      return `把这 ${count} 家存进 Savvy`;
    case "en":
      return `Save ${count} spots in Savvy`;
    case "ja":
      return `この${count}軒を Savvy へ`;
    case "ko":
      return `${count}곳 Savvy에 저장`;
    default:
      return `把這 ${count} 家存進 Savvy`;
  }
}

export default function MobileStickyAppBar({
  locale,
  shopCount,
  targetId = "food-save-section",
}: MobileStickyAppBarProps) {
  const { lang: siteLang } = useSiteLang();
  const activeLocale = locale ?? siteLang;
  const [pastHero, setPastHero] = useState(false);
  const [targetVisible, setTargetVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (dismissed || typeof IntersectionObserver === "undefined") return;

    const heroSentinel = document.querySelector(".guide-header");
    const targetEl = document.getElementById(targetId);

    const heroObserver = heroSentinel
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            setPastHero(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
          },
          { threshold: 0 },
        )
      : null;

    if (heroObserver && heroSentinel) {
      heroObserver.observe(heroSentinel);
    }

    const targetObserver = targetEl
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            setTargetVisible(entry.isIntersecting);
          },
          { threshold: 0.05 },
        )
      : null;

    if (targetObserver && targetEl) {
      targetObserver.observe(targetEl);
    }

    return () => {
      heroObserver?.disconnect();
      targetObserver?.disconnect();
    };
  }, [dismissed, targetId]);

  if (dismissed) return null;

  const isVisible = pastHero && !targetVisible;

  return (
    <aside
      className="mobile-sticky-ticket-bar"
      data-visible={isVisible ? "true" : "false"}
      data-sticky-surface="metro_app_bar"
      aria-label={pickLang(NAV_ARIA, activeLocale)}
      aria-hidden={!isVisible}
    >
      <div className="mobile-sticky-ticket-bar__inner">
        <p className="mobile-sticky-ticket-bar__hook">
          {buildHookCopy(activeLocale, shopCount)}
        </p>
        <div className="mobile-sticky-ticket-bar__actions">
          <a
            className="mobile-sticky-ticket-bar__secondary"
            href={TESTFLIGHT_URL}
            data-cta-surface="metro_sticky_bar"
            data-cta-label="TestFlight Sticky"
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={isVisible ? 0 : -1}
          >
            {pickLang(TESTFLIGHT_LABEL, activeLocale)}
          </a>
          <a
            className="mobile-sticky-ticket-bar__cta"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            data-cta-surface="metro_sticky_bar"
            data-cta-label="App Store Sticky"
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={isVisible ? 0 : -1}
          >
            {pickLang(PREORDER_LABEL, activeLocale)}
          </a>
          <button
            type="button"
            className="mobile-sticky-ticket-bar__dismiss"
            onClick={() => setDismissed(true)}
            aria-label={pickLang(DISMISS_ARIA, activeLocale)}
            tabIndex={isVisible ? 0 : -1}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
