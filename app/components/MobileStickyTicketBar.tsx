"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { pickLang, type SiteLang } from "../site";

export type MobileStickyTicketBarProps = {
  locale?: SiteLang;
  hookText: string;
  ctaLabel: string;
  targetId?: string;
};

const NAV_ARIA = {
  "zh-Hant": "快速購票導覽列",
  "zh-Hans": "快速购票导航栏",
  en: "Quick ticket navigation",
  ja: "チケット予約クイックバー",
  ko: "빠른 티켓 예약 바",
} as const;

const DISMISS_ARIA = {
  "zh-Hant": "關閉快速購票列",
  "zh-Hans": "关闭快速购票栏",
  en: "Dismiss quick-buy bar",
  ja: "クイックバーを閉じる",
  ko: "빠른 예약 바 닫기",
} as const;

export default function MobileStickyTicketBar({
  locale = "zh-Hant",
  hookText,
  ctaLabel,
  targetId = "places",
}: MobileStickyTicketBarProps) {
  const [pastHero, setPastHero] = useState(false);
  const [targetVisible, setTargetVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (dismissed || typeof IntersectionObserver === "undefined") return;

    const heroSentinel =
      document.querySelector(".post-gallery") ??
      document.querySelector(".guide-header");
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

  function handleJump(event: MouseEvent<HTMLAnchorElement>) {
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return;
    event.preventDefault();
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    targetEl.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  return (
    <aside
      className="mobile-sticky-ticket-bar"
      data-visible={isVisible ? "true" : "false"}
      aria-label={pickLang(NAV_ARIA, locale)}
      aria-hidden={!isVisible}
    >
      <div className="mobile-sticky-ticket-bar__inner">
        <p className="mobile-sticky-ticket-bar__hook">{hookText}</p>
        <div className="mobile-sticky-ticket-bar__actions">
          <a
            className="mobile-sticky-ticket-bar__cta"
            href={`#${targetId}`}
            onClick={handleJump}
            tabIndex={isVisible ? 0 : -1}
          >
            {ctaLabel}
          </a>
          <button
            type="button"
            className="mobile-sticky-ticket-bar__dismiss"
            onClick={() => setDismissed(true)}
            aria-label={pickLang(DISMISS_ARIA, locale)}
            tabIndex={isVisible ? 0 : -1}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
