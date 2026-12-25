import type { Metadata } from "next";
import { DUPLICATE_TRAVEL_CANONICAL_REDIRECTS } from "../../lib/canonical-redirects.mjs";
import { getTravelCover } from "../../lib/editorial-covers";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import {
  APP_STORE_URL,
  TESTFLIGHT_STATE,
  TESTFLIGHT_URL,
  getAppCtaCopy,
} from "../../lib/release-state.mjs";
import { SITE_ORIGIN } from "../../lib/site-content";
import { countMappablePlaces } from "../components/RecentFoodMapsStrip";
import { travelGuides, travelPath, type TravelGuide } from "../zh-tw/travel/content";
import ThreadsHubShelf, { type ThreadsHubFilterEntry } from "./ThreadsHubShelf";
import "./threads.css";

const CANONICAL_URL = `${SITE_ORIGIN}/threads`;
const PAGE_TITLE = "Threads 實拍美食地圖總覽｜Savvy";
const PAGE_DESCRIPTION =
  "@savvysave_ Threads 最新實拍美食名單總覽：點擊直達互動實拍地圖、核對完整地址與營業提醒，一鍵存進 Savvy 地圖。";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: CANONICAL_URL,
    types: {
      "text/markdown": `${SITE_ORIGIN}/threads.md`,
    },
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: CANONICAL_URL,
    siteName: "Savvy",
    locale: "zh_TW",
    type: "website",
    images: [
      {
        url: "/assets/savvy-share-monochrome.png",
        width: 1200,
        height: 630,
        alt: "Savvy Threads 實拍美食地圖總覽",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: ["/assets/savvy-share-monochrome.png"],
  },
};

function getHubGuides(): TravelGuide[] {
  const canonical = travelGuides.filter(
    (guide) => !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, guide.slug),
  );
  const mappable = canonical.filter((guide) => countMappablePlaces(guide) >= 1);
  const rest = canonical.filter((guide) => countMappablePlaces(guide) === 0);
  // Mappable real-photo interactive guides lead in reverse chronological order so
  // newest interactive food maps (including taipei-dingxi-food) appear immediately above the fold.
  return [...mappable, ...rest];
}

function getCardThumb(guide: TravelGuide): { src: string | null; code: string } {
  const firstPin = guide.places?.find((p) => p.photoSrc)?.photoSrc;
  if (firstPin) return { src: firstPin, code: "" };
  const firstSlide = guide.images?.[0]?.src;
  if (firstSlide) return { src: firstSlide, code: "" };
  const cover = getTravelCover(guide.slug, guide.region, guide.city);
  if (cover.kind === "photo") return { src: cover.src, code: "" };
  return { src: null, code: cover.code };
}

export default function ThreadsHubPage() {
  const guides = getHubGuides();
  const cta = getAppCtaCopy("zh-Hant");

  const cityCounts = new Map<string, number>();
  for (const guide of guides) {
    if (guide.city) {
      cityCounts.set(guide.city, (cityCounts.get(guide.city) ?? 0) + 1);
    }
  }
  const topCities = [...cityCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([city]) => city)
    .slice(0, 6);

  const filterEntries: ThreadsHubFilterEntry[] = guides.map((guide) => {
    const placeNames = guide.places?.map((p) => p.name) ?? [];
    return {
      city: guide.city,
      mappable: countMappablePlaces(guide) >= 1,
      searchIndex: [guide.title, guide.city, guide.region, guide.stationSlug ?? "", ...placeNames]
        .join(" ")
        .toLowerCase(),
    };
  });

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${CANONICAL_URL}#collection`,
        name: PAGE_TITLE,
        description: PAGE_DESCRIPTION,
        url: CANONICAL_URL,
        inLanguage: "zh-Hant",
        mainEntity: { "@id": `${CANONICAL_URL}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${CANONICAL_URL}#itemlist`,
        numberOfItems: guides.length,
        itemListElement: guides.map((guide, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: guide.title,
          url: `${SITE_ORIGIN}${travelPath(guide.slug)}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${CANONICAL_URL}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Threads 實拍美食地圖", item: CANONICAL_URL },
        ],
      },
    ],
  };

  return (
    <main className="guide-shell th-shell" id="main-content" lang="zh-Hant">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />

      <header className="th-hero">
        <p className="th-eyebrow">@savvysave_ · Threads</p>
        <h1 className="th-title">Threads 實拍美食地圖</h1>
        <p className="th-lead">
          點開清單就能看地圖。也可以把貼文分享給 Savvy，出門時看看附近有哪些你存過的店。
        </p>
        <a
          className="th-cta-primary"
          href={APP_STORE_URL}
          data-swap="appstore-url"
          data-cta-surface="threads_hero"
          target="_blank"
          rel="noopener noreferrer"
        >
          {cta.storePrimaryLabel} ↗
        </a>
      </header>

      <ThreadsHubShelf entries={filterEntries} cities={topCities}>
        {guides.map((guide, index) => {
          const mappableCount = countMappablePlaces(guide);
          const placesCount = guide.places?.length ?? 0;
          const thumb = getCardThumb(guide);
          const shopPreview = guide.places
            ?.slice(0, 4)
            .map((p) => p.name)
            .join(" · ");

          return (
            <a
              key={guide.slug}
              className="th-card"
              href={travelPath(guide.slug)}
              data-guide-slug={guide.slug}
            >
              <div className="th-card-media">
                {thumb.src ? (
                  <img
                    src={thumb.src}
                    alt={guide.title}
                    width={480}
                    height={300}
                    loading={index < 4 ? "eager" : "lazy"}
                    decoding="async"
                  />
                ) : (
                  <span className="th-card-plate" aria-hidden="true">
                    {thumb.code || guide.city}
                  </span>
                )}
                {mappableCount >= 1 ? (
                  <span className="th-card-badge">含互動實拍地圖</span>
                ) : null}
              </div>
              <div className="th-card-body">
                <p className="th-card-meta">
                  {guide.city}
                  {placesCount > 0 ? ` · ${placesCount} 家店家` : ""}
                </p>
                <h2 className="th-card-title">{guide.title}</h2>
                {shopPreview ? <p className="th-card-shops">{shopPreview}</p> : null}
                <div className="th-card-foot">
                  <span>{mappableCount >= 1 ? "開互動實拍地圖 →" : "閱讀實拍名單 →"}</span>
                  <time className="th-card-date" dateTime={guide.date}>
                    {guide.date}
                  </time>
                </div>
              </div>
            </a>
          );
        })}
      </ThreadsHubShelf>

      <aside className="th-cta-card" aria-labelledby="threads-cta-heading" data-testid="threads-app-cta">
        <p className="th-cta-badge">{cta.iosOnlyBadge}</p>
        <h2 id="threads-cta-heading" className="th-cta-heading">
          把 Threads 看到的實拍好店，直接釘上自己的地圖
        </h2>
        <p className="th-cta-desc">
          在 Savvy 一次收齊實拍照片地標、正確分店與營業時間提醒；Android 或電腦使用者也可先免安裝使用網頁版行程表。
        </p>
        <div className="th-cta-actions">
          <a
            className="th-cta-primary"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            data-cta-surface="threads_hub"
            target="_blank"
            rel="noopener noreferrer"
          >
            {cta.storePrimaryLabel} ↗
          </a>
          {cta.testflightDirectEnabled ? (
            <a
              className="th-cta-secondary"
              href={TESTFLIGHT_URL}
              data-swap="testflight-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {cta.testflightLabel} ↗
            </a>
          ) : TESTFLIGHT_STATE === "full" ? (
            <a className="th-cta-secondary" href="/earlyaccess">
              {cta.testflightLabel} →
            </a>
          ) : null}
          <a className="th-cta-secondary" href="/explore?tab=planner">
            網頁版行程表 →
          </a>
        </div>
        <p className="th-cta-subnote">{cta.storeSubnote}</p>
      </aside>
    </main>
  );
}
