"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pickLang, type SiteLang } from "../site";

export type PostGalleryImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export type PostGalleryProps = {
  images: PostGalleryImage[];
  headingId: string;
  heading: string;
  subtitle: string;
  regionLabel: string;
  locale?: SiteLang;
};

const PREV_LABEL = {
  "zh-Hant": "上一組圖卡",
  "zh-Hans": "上一组图卡",
  en: "Previous cards",
  ja: "前のカード",
  ko: "이전 카드",
} as const;

const NEXT_LABEL = {
  "zh-Hant": "下一組圖卡",
  "zh-Hans": "下一组图卡",
  en: "Next cards",
  ja: "次のカード",
  ko: "다음 카드",
} as const;

function enlargeLabel(locale: SiteLang, num: number, alt: string): string {
  switch (locale) {
    case "en":
      return `Enlarge card ${num}: ${alt}`;
    case "zh-Hans":
      return `放大第 ${num} 张：${alt}`;
    case "ja":
      return `${num}枚目のカードを拡大：${alt}`;
    case "ko":
      return `${num}번 카드 확대: ${alt}`;
    default:
      return `放大第 ${num} 張：${alt}`;
  }
}

function formatIndex(value: number, total: number): string {
  const digits = Math.max(2, String(total).length);
  return String(value).padStart(digits, "0");
}

export default function PostGallery({
  images,
  headingId,
  heading,
  subtitle,
  regionLabel,
  locale = "zh-Hant",
}: PostGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(images.length > 1);

  const isSingle = images.length <= 1;

  const syncScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    setCanPrev(track.scrollLeft > 4);
    setCanNext(track.scrollLeft < maxScroll - 4);

    const items = track.querySelectorAll<HTMLLIElement>(":scope > ol > li");
    if (!items.length) return;

    const baseLeft = items[0].offsetLeft;
    let closest = 0;
    let smallestDelta = Number.POSITIVE_INFINITY;

    items.forEach((item, index) => {
      const delta = Math.abs(item.offsetLeft - baseLeft - track.scrollLeft);
      if (delta < smallestDelta) {
        smallestDelta = delta;
        closest = index;
      }
    });

    setActiveIndex(closest);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        syncScrollState();
      });
    };

    syncScrollState();
    track.addEventListener("scroll", onScroll, { passive: true });

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => syncScrollState());
      observer.observe(track);
    }

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      track.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, [syncScrollState, images.length]);

  const stepBy = useCallback((direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;

    const items = Array.from(track.querySelectorAll<HTMLLIElement>(":scope > ol > li"));
    if (items.length <= 1) return;

    const firstWidth = items[0].getBoundingClientRect().width;
    const perView = firstWidth > 0 ? Math.max(1, Math.floor((track.clientWidth + 8) / firstWidth)) : 1;
    const baseLeft = items[0].offsetLeft;

    let currentIndex = 0;
    let smallestDelta = Number.POSITIVE_INFINITY;
    items.forEach((item, index) => {
      const delta = Math.abs(item.offsetLeft - baseLeft - track.scrollLeft);
      if (delta < smallestDelta) {
        smallestDelta = delta;
        currentIndex = index;
      }
    });

    const maxIndex = Math.max(0, items.length - perView);
    const nextIndex = Math.max(0, Math.min(maxIndex, currentIndex + direction * perView));
    const targetLeft = Math.max(0, items[nextIndex].offsetLeft - baseLeft);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    track.scrollTo({
      left: targetLeft,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, []);

  if (!images.length) return null;

  const totalFormatted = formatIndex(images.length, images.length);
  const currentFormatted = formatIndex(activeIndex + 1, images.length);

  return (
    <section
      className={`post-gallery${isSingle ? " post-gallery--single" : ""}`}
      aria-labelledby={headingId}
    >
      <div className="post-gallery-heading">
        <div className="post-gallery-meta">
          <h2 id={headingId}>{heading}</h2>
          <p className="guide-small">{subtitle}</p>
        </div>
        {!isSingle ? (
          <div className="post-gallery-controls">
            <span className="post-gallery-status" aria-live="polite" aria-atomic="true">
              {currentFormatted} / {totalFormatted}
            </span>
            <div className="post-gallery-nav">
              <button
                type="button"
                className="post-gallery-btn"
                onClick={() => stepBy(-1)}
                disabled={!canPrev}
                aria-label={pickLang(PREV_LABEL, locale)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M15 18l-6-6 6-6"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                className="post-gallery-btn"
                onClick={() => stepBy(1)}
                disabled={!canNext}
                aria-label={pickLang(NEXT_LABEL, locale)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M9 18l6-6-6-6"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        ) : null}
      </div>
      <div
        ref={trackRef}
        className="post-gallery-track"
        tabIndex={0}
        role="region"
        aria-label={regionLabel}
      >
        <ol>
          {images.map((image, index) => (
            <li key={image.src}>
              <figure>
                <a
                  href={image.src}
                  aria-label={enlargeLabel(locale, index + 1, image.alt)}
                >
                  <img
                    src={image.src}
                    alt={image.alt}
                    width={image.width}
                    height={image.height}
                    style={
                      image.width && image.height
                        ? { aspectRatio: `${image.width} / ${image.height}` }
                        : undefined
                    }
                    loading={index < 2 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? "high" : "auto"}
                  />
                </a>
                <figcaption>
                  <span className="post-gallery-count">
                    {formatIndex(index + 1, images.length)} / {totalFormatted}
                  </span>
                  <span className="post-gallery-caption">{image.alt}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
