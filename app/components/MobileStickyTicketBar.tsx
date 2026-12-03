"use client";

import { useEffect, useState, type MouseEvent } from "react";

export type MobileStickyTicketBarProps = {
  locale?: "zh-Hant" | "en";
  hookText: string;
  ctaLabel: string;
  targetId?: string;
};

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
  const isEn = locale === "en";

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
      aria-label={isEn ? "Quick ticket navigation" : "快速購票導覽列"}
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
            aria-label={isEn ? "Dismiss quick-buy bar" : "關閉快速購票列"}
            tabIndex={isVisible ? 0 : -1}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
