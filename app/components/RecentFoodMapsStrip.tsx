import { DUPLICATE_TRAVEL_CANONICAL_REDIRECTS } from "../../lib/canonical-redirects.mjs";
import { getTravelCover } from "../../lib/editorial-covers";
import { isValidCoord } from "../../lib/editorial-list-payload";
import { toZhHans } from "../../lib/zh-convert.mjs";
import type { SiteLang } from "../site";
import {
  enTravelGuides,
  enTravelPath,
  jaTravelGuides,
  jaTravelPath,
  koTravelGuides,
  koTravelPath,
  travelGuides,
  travelPath,
  zhCnTravelGuides,
  zhCnTravelPath,
  type TravelGuide,
  type TravelGuideTranslation,
} from "../zh-tw/travel/content";
import "./recent-food-maps-strip.css";

type StripCopy = {
  eyebrow: string;
  heading: string;
  moreLabel: string;
  mapBadge: string;
  shopCount: (n: number) => string;
  openMap: string;
  readGuide: string;
};

const STRIP_COPY: Record<SiteLang, StripCopy> = {
  "zh-Hant": {
    eyebrow: "Threads 最新實拍名單",
    heading: "最新實拍美食地圖",
    moreLabel: "全部 Threads 地圖 →",
    mapBadge: "含互動實拍地圖",
    shopCount: (n) => `${n} 家實拍店家`,
    openMap: "開互動地圖 →",
    readGuide: "看實拍清單 →",
  },
  "zh-Hans": {
    eyebrow: "Threads 最新实拍名单",
    heading: "最新实拍美食地图",
    moreLabel: "全部 Threads 地图 →",
    mapBadge: "含互动实拍地图",
    shopCount: (n) => `${n} 家实拍店铺`,
    openMap: "开互动地图 →",
    readGuide: "看实拍清单 →",
  },
  en: {
    eyebrow: "Latest on Threads",
    heading: "Recent Real-Photo Food Maps",
    moreLabel: "All Threads Maps →",
    mapBadge: "Interactive Map",
    shopCount: (n) => `${n} real-photo spots`,
    openMap: "Open photo map →",
    readGuide: "View food list →",
  },
  ja: {
    eyebrow: "Threads 最新グルメ特集",
    heading: "最新の実写グルメマップ",
    moreLabel: "Threads マップ一覧 →",
    mapBadge: "実写マップ付き",
    shopCount: (n) => `実写スポット ${n} 軒`,
    openMap: "写真マップを開く →",
    readGuide: "リストを見る →",
  },
  ko: {
    eyebrow: "Threads 최신 실사 리스트",
    heading: "최신 실사 맛집 지도",
    moreLabel: "Threads 지도 전체 보기 →",
    mapBadge: "실사 지도 포함",
    shopCount: (n) => `실사 맛집 ${n}곳`,
    openMap: "사진 지도 열기 →",
    readGuide: "리스트 보기 →",
  },
};

export function countMappablePlaces(guide: TravelGuide): number {
  if (!guide.places?.length) return 0;
  let count = 0;
  for (const place of guide.places) {
    if (isValidCoord(place.lat, place.lng)) count += 1;
  }
  return count;
}

const isCanonical = (g: TravelGuide) => !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, g.slug);

type LocaleCatalog = {
  list: readonly TravelGuide[];
  bySlug: Map<string, TravelGuide>;
  path: (slug: string) => string;
  pick: (g: TravelGuide) => Pick<TravelGuideTranslation, "title" | "city">;
};

function makeCatalog<T extends TravelGuide>(
  list: readonly T[],
  path: (slug: string) => string,
  pick: (g: T) => Pick<TravelGuideTranslation, "title" | "city">,
): LocaleCatalog {
  const filtered = list.filter(isCanonical);
  return {
    list: filtered,
    bySlug: new Map(filtered.map((g) => [g.slug, g])),
    path,
    pick: pick as LocaleCatalog["pick"],
  };
}

const CATALOGS: Record<SiteLang, LocaleCatalog> = {
  "zh-Hant": makeCatalog(travelGuides, travelPath, (g) => g),
  "zh-Hans": makeCatalog(zhCnTravelGuides, zhCnTravelPath, (g) => g.zhHans),
  en: makeCatalog(enTravelGuides, enTravelPath, (g) => g.en),
  ja: makeCatalog(jaTravelGuides, jaTravelPath, (g) => g.ja),
  ko: makeCatalog(koTravelGuides, koTravelPath, (g) => g.ko),
};

function rankGuidesForStrip(candidates: readonly TravelGuide[], includeTextOnly: boolean): TravelGuide[] {
  const withMap: TravelGuide[] = [];
  const withVisuals: TravelGuide[] = [];
  const rest: TravelGuide[] = [];
  for (const guide of candidates) {
    if (!isCanonical(guide)) continue;
    if (countMappablePlaces(guide) >= 1) withMap.push(guide);
    else if (guide.images?.length) withVisuals.push(guide);
    else if (includeTextOnly) rest.push(guide);
  }
  return [...withMap, ...withVisuals, ...rest];
}

export function resolveRecentTravelGuideForLocale(
  guideOrSlug: TravelGuide | string,
  locale: SiteLang = "zh-Hant",
): { href: string; title: string; city: string; isLocalized: boolean } {
  const slug = typeof guideOrSlug === "string" ? guideOrSlug : guideOrSlug.slug;
  const target = CATALOGS[locale] ?? CATALOGS["zh-Hant"];
  const hit = target.bySlug.get(slug);
  if (hit) {
    const t = target.pick(hit);
    return { href: target.path(slug), title: t.title, city: t.city, isLocalized: true };
  }
  const zhHit = CATALOGS["zh-Hant"].bySlug.get(slug);
  if (zhHit) {
    const zhTitle = locale === "zh-Hans" ? toZhHans(zhHit.title) : zhHit.title;
    const zhCity = locale === "zh-Hans" ? toZhHans(zhHit.city) : zhHit.city;
    return { href: travelPath(slug), title: zhTitle, city: zhCity, isLocalized: false };
  }
  const enHit = CATALOGS.en.bySlug.get(slug);
  if (enHit) return { href: enTravelPath(slug), ...CATALOGS.en.pick(enHit), isLocalized: false };
  const fb = typeof guideOrSlug === "string" ? undefined : guideOrSlug;
  return { href: fb?.enOnly ? enTravelPath(slug) : travelPath(slug), title: fb?.title ?? slug, city: fb?.city ?? "", isLocalized: false };
}

export function selectRecentFoodMapGuides(limit = 6, locale: SiteLang = "zh-Hant"): TravelGuide[] {
  const catalog = CATALOGS[locale] ?? CATALOGS["zh-Hant"];
  const picked = rankGuidesForStrip(catalog.list, locale !== "zh-Hant").slice(0, limit);
  if (locale === "zh-Hant" || picked.length >= limit) return picked;
  const seen = new Set(picked.map((g) => g.slug));
  for (const fb of rankGuidesForStrip(CATALOGS["zh-Hant"].list, false)) {
    if (picked.length >= limit) break;
    if (!seen.has(fb.slug)) { seen.add(fb.slug); picked.push(fb); }
  }
  return picked;
}

function guideCoverThumb(guide: TravelGuide): { src: string | null; code: string } {
  const firstPlacePhoto = guide.places?.find((p) => p.photoSrc)?.photoSrc;
  if (firstPlacePhoto) return { src: firstPlacePhoto, code: "" };
  const firstSlide = guide.images?.[0]?.src;
  if (firstSlide) return { src: firstSlide, code: "" };
  const cover = getTravelCover(guide.slug, guide.region, guide.city);
  if (cover.kind === "photo") return { src: cover.src, code: "" };
  return { src: null, code: cover.code };
}

export default function RecentFoodMapsStrip({
  locale = "zh-Hant",
  variant = "home",
  limit = 6,
}: {
  locale?: SiteLang;
  variant?: "home" | "food-home";
  limit?: number;
}) {
  const copy = STRIP_COPY[locale] ?? STRIP_COPY["zh-Hant"];
  const guides = selectRecentFoodMapGuides(limit, locale);

  if (guides.length === 0) return null;

  return (
    <section
      className={`rfm-strip rfm-strip--${variant}`}
      aria-labelledby="recent-food-maps-heading"
      data-testid="recent-food-maps-strip"
    >
      <div className="rfm-head">
        <div className="rfm-head-copy">
          <p className="rfm-eyebrow">{copy.eyebrow}</p>
          <h2 id="recent-food-maps-heading" className="rfm-heading">
            {copy.heading}
          </h2>
        </div>
        <a className="rfm-more" href="/threads">
          {copy.moreLabel}
        </a>
      </div>

      <div className="rfm-grid">
        {guides.map((guide) => {
          const mappableCount = countMappablePlaces(guide);
          const placesCount = guide.places?.length ?? 0;
          const thumb = guideCoverThumb(guide);
          const { href, title, city } = resolveRecentTravelGuideForLocale(guide, locale);

          return (
            <a key={guide.slug} className="rfm-card" href={href}>
              <div className="rfm-media">
                {thumb.src ? (
                  <img
                    src={thumb.src}
                    alt={title}
                    width={480}
                    height={300}
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span className="rfm-media-plate" aria-hidden="true">
                    {thumb.code || city}
                  </span>
                )}
                {mappableCount >= 1 ? (
                  <span className="rfm-map-badge">{copy.mapBadge}</span>
                ) : null}
              </div>
              <div className="rfm-body">
                <p className="rfm-meta">
                  {city}
                  {placesCount > 0 ? ` · ${copy.shopCount(placesCount)}` : ""}
                </p>
                <h3 className="rfm-title">{title}</h3>
                <div className="rfm-foot">
                  <span>{mappableCount >= 1 ? copy.openMap : copy.readGuide}</span>
                  <time className="rfm-date" dateTime={guide.date}>
                    {guide.date}
                  </time>
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
