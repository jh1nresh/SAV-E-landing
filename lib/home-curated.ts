import {
  DUPLICATE_TRAVEL_CANONICAL_REDIRECTS,
} from "./canonical-redirects.mjs";
import { getTravelCover, type EditorialCover } from "./editorial-covers";
import { getFoodStations, getShanghaiFoodStations, type FoodStation } from "./metro";
import { stationLineBadges } from "./metro-editorial";
import {
  extractStationExits,
  formatExitsEn,
  guideStationName,
  shopPhoto,
  stationNameEn,
} from "./metro-guide.mjs";
import {
  getInitialFeaturedSocialPlaces,
  getSocialPlaceSummary,
  type CityFacet,
  type SocialPlaceWithLinks,
} from "./social-places";
import type { SiteLang } from "./site-lang.mjs";
import { toZhHans } from "./zh-convert.mjs";
import { getCityAtlasArtwork, type CityArtwork } from "../app/explore/city-artwork";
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
} from "../app/zh-tw/travel/content";

const EXCLUDED_TRAVEL_SLUGS = new Set(Object.keys(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS));

export interface CuratedSeasonalGuide {
  slug: string;
  title: string;
  description: string;
  city: string;
  region: string;
  date: string;
  href: string;
  badge: string;
  badgeEn: string;
  isFallbackEn?: boolean;
  cover: EditorialCover;
  score: number;
}

export interface CuratedCityCard {
  id: string;
  labelZh: string;
  labelZhHans: string;
  labelEn: string;
  count: number;
  href: string;
  artwork: CityArtwork | null;
}

export interface CuratedMetroPick {
  slug: string;
  city: "taipei" | "shanghai";
  nameZh: string;
  nameZhHans: string;
  nameEn: string;
  shopCount: number;
  exitHintZh: string;
  exitHintEn: string;
  photo: string;
  lineCode: string;
  lineColor: string;
  lineShortEn: string;
  href: string;
}

export interface CuratedPlacePick {
  slug: string;
  name: string;
  cityId: string;
  cityZh: string;
  cityZhHans: string;
  cityEn: string;
  creatorCount: number;
  sourceCount: number;
  summaryZh: string;
  summaryZhHans: string;
  summaryEn: string;
  mustOrderZh: string | null;
  mustOrderEn: string | null;
  transitHint: string | null;
  href: string;
}

export interface CuratedHomeData {
  seasonalGuides: CuratedSeasonalGuide[];
  flagshipCities: CuratedCityCard[];
  moreCities: CuratedCityCard[];
  metroPicks: CuratedMetroPick[];
  verifiedPlaces: CuratedPlacePick[];
  stats: {
    totalPlaces: number;
    totalCities: number;
    totalVerifiedLinks: number;
    totalQuarantinedLinks: number;
    taipeiMetroCount: number;
    shanghaiMetroCount: number;
    totalTravelGuides: number;
  };
}

// Seasonal, festival, exhibition, and high-EPC campaign patterns for automatic scoring.
const SEASONAL_CAMPAIGN_RULES: ReadonlyArray<{
  re: RegExp;
  points: number;
  badgeZh: string;
  badgeEn: string;
}> = [
  {
    re: /(?:nye|跨年|101-hotels|christmas|xmas|聖誕|耶誕)/i,
    points: 95,
    badgeZh: "跨年・節慶",
    badgeEn: "NYE & Festive",
  },
  {
    re: /(?:cny|2027|春節|snow-festival|雪祭|ice-snow)/i,
    points: 90,
    badgeZh: "春節・雪季",
    badgeEn: "Winter & CNY",
  },
  {
    re: /(?:exhibition|特展|展覽|pixar|penguin|disney)/i,
    points: 85,
    badgeZh: "話題特展",
    badgeEn: "Exhibitions",
  },
  {
    re: /(?:winter|ski|onsen|hot-springs|whale|溫泉|滑雪|賞鯨|火鍋|hotpot|strawberry|草莓|甜湯|ramen)/i,
    points: 72,
    badgeZh: "冬季企劃",
    badgeEn: "Winter Pick",
  },
  {
    re: /(?:city-pass|day-tours|bib-gourmand|night-market|wukang|streets)/i,
    points: 40,
    badgeZh: "編輯精選",
    badgeEn: "Featured",
  },
];

/**
 * Deterministic auto-scorer for `content/travel/*.json` guides.
 * Supports explicit `featured` / `featuredPriority` overrides, seasonal event/festival/exhibition
 * signals, real-photo cover preference, and recency so daily auto-sync packs bubble up automatically.
 */
export function scoreSeasonalGuide(
  guide: Pick<TravelGuide, "slug" | "title" | "description" | "date" | "featured" | "featuredPriority" | "images" | "region" | "city">,
): { score: number; badgeZh: string; badgeEn: string } {
  let score = 0;
  let badgeZh = "當季精選";
  let badgeEn = "Featured";

  if (guide.featured === true) {
    score += 1000;
    if (typeof guide.featuredPriority === "number" && Number.isFinite(guide.featuredPriority)) {
      score += Math.max(-200, Math.min(500, guide.featuredPriority)) * 10;
    }
  }

  const haystack = `${guide.slug} ${guide.title} ${guide.description}`;
  let matchedBadge = false;
  for (const rule of SEASONAL_CAMPAIGN_RULES) {
    if (rule.re.test(haystack)) {
      score += rule.points;
      if (!matchedBadge) {
        badgeZh = rule.badgeZh;
        badgeEn = rule.badgeEn;
        matchedBadge = true;
      }
    }
  }

  // Prefer guides that have real editorial photography (higher click-through & visual richness).
  const cover = resolveGuideCover(guide);
  if (cover.kind === "photo") {
    score += 36;
  }

  // Recency boost: days since 2025-01-01 scaled gently so newer auto-synced packs rise naturally.
  const parsedMs = Date.parse(guide.date);
  if (!Number.isNaN(parsedMs)) {
    const epochMs = Date.parse("2025-01-01T00:00:00Z");
    const days = Math.max(0, Math.floor((parsedMs - epochMs) / 86_400_000));
    score += Math.min(days, 1200) * 0.25;
  }

  return { score, badgeZh, badgeEn };
}

function resolveGuideCover(
  guide: Pick<TravelGuide, "slug" | "region" | "city" | "images">,
): EditorialCover {
  const mapped = getTravelCover(guide.slug, guide.region, guide.city);
  if (mapped.kind === "photo") return mapped;
  const firstImg = guide.images?.[0];
  if (firstImg?.src) {
    return {
      kind: "photo",
      src: firstImg.src,
      alt: firstImg.alt,
      width: firstImg.width,
      height: firstImg.height,
      objectPosition: "50% 45%",
    };
  }
  return mapped;
}

function localizeBadge(badgeZh: string, badgeEn: string, locale: SiteLang): string {
  switch (locale) {
    case "zh-Hans":
      return toZhHans(badgeZh);
    case "en":
      return badgeEn;
    case "ja":
      if (badgeEn === "NYE & Festive") return "年末年始・季節";
      if (badgeEn === "Winter & CNY") return "冬・春節特集";
      if (badgeEn === "Exhibitions") return "注目イベント";
      if (badgeEn === "Winter Pick") return "冬のおすすめ";
      return "編集部厳選";
    case "ko":
      if (badgeEn === "NYE & Festive") return "연말·시즌";
      if (badgeEn === "Winter & CNY") return "겨울·설 특집";
      if (badgeEn === "Exhibitions") return "전시·이벤트";
      if (badgeEn === "Winter Pick") return "겨울 추천";
      return "에디터 픽";
    default:
      return badgeZh;
  }
}

export function getFeaturedSeasonalGuides(
  locale: SiteLang = "zh-Hant",
  limit = 6,
): CuratedSeasonalGuide[] {
  const seen = new Set<string>();
  const picked: CuratedSeasonalGuide[] = [];

  const pushScored = <T extends TravelGuide>(
    pool: readonly T[],
    mapper: (guide: T, scored: { score: number; badgeZh: string; badgeEn: string }) => CuratedSeasonalGuide,
  ) => {
    const scored = pool
      .filter((g) => !EXCLUDED_TRAVEL_SLUGS.has(g.slug) && !seen.has(g.slug))
      .map((g) => ({ guide: g, meta: scoreSeasonalGuide(g) }))
      .sort((a, b) => b.meta.score - a.meta.score || b.guide.date.localeCompare(a.guide.date) || a.guide.slug.localeCompare(b.guide.slug));

    for (const item of scored) {
      if (picked.length >= limit) break;
      seen.add(item.guide.slug);
      picked.push(mapper(item.guide, item.meta));
    }
  };

  if (locale === "zh-Hant") {
    pushScored(travelGuides, (g, meta) => ({
      slug: g.slug,
      title: g.title,
      description: g.description,
      city: g.city,
      region: g.region,
      date: g.date,
      href: travelPath(g.slug),
      badge: localizeBadge(meta.badgeZh, meta.badgeEn, locale),
      badgeEn: meta.badgeEn,
      cover: resolveGuideCover(g),
      score: meta.score,
    }));
    return picked;
  }

  if (locale === "zh-Hans") {
    pushScored(zhCnTravelGuides, (g, meta) => ({
      slug: g.slug,
      title: g.zhHans.title,
      description: g.zhHans.description,
      city: g.zhHans.city,
      region: g.zhHans.region,
      date: g.date,
      href: zhCnTravelPath(g.slug),
      badge: localizeBadge(meta.badgeZh, meta.badgeEn, locale),
      badgeEn: meta.badgeEn,
      cover: resolveGuideCover(g),
      score: meta.score,
    }));
    return picked;
  }

  if (locale === "ja") {
    pushScored(jaTravelGuides, (g, meta) => ({
      slug: g.slug,
      title: g.ja.title,
      description: g.ja.description,
      city: g.ja.city,
      region: g.ja.region,
      date: g.date,
      href: jaTravelPath(g.slug),
      badge: localizeBadge(meta.badgeZh, meta.badgeEn, locale),
      badgeEn: meta.badgeEn,
      cover: resolveGuideCover(g),
      score: meta.score,
    }));
  } else if (locale === "ko") {
    pushScored(koTravelGuides, (g, meta) => ({
      slug: g.slug,
      title: g.ko.title,
      description: g.ko.description,
      city: g.ko.city,
      region: g.ko.region,
      date: g.date,
      href: koTravelPath(g.slug),
      badge: localizeBadge(meta.badgeZh, meta.badgeEn, locale),
      badgeEn: meta.badgeEn,
      cover: resolveGuideCover(g),
      score: meta.score,
    }));
  }

  // English primary, or graceful EN fallback for ja/ko remaining slots (zero dead localized links)
  if (picked.length < limit) {
    pushScored(enTravelGuides, (g, meta) => ({
      slug: g.slug,
      title: g.en.title,
      description: g.en.description,
      city: g.en.city,
      region: g.en.region,
      date: g.date,
      href: enTravelPath(g.slug),
      badge: localizeBadge(meta.badgeZh, meta.badgeEn, locale),
      badgeEn: meta.badgeEn,
      isFallbackEn: locale !== "en",
      cover: resolveGuideCover(g),
      score: meta.score,
    }));
  }

  return picked;
}

const FLAGSHIP_CITY_IDS = ["taipei", "shanghai", "tokyo", "seoul"] as const;
const MORE_CITY_PRIORITY = [
  "osaka",
  "busan",
  "fukuoka",
  "beijing",
  "guangzhou",
  "tainan",
  "kaohsiung",
  "new_taipei",
  "taichung",
  "chengdu",
  "shenzhen",
  "hong_kong",
] as const;

const CURATED_TAIPEI_STATION_SLUGS = [
  "ximen",
  "shuanglian",
  "dongmen",
  "shilin",
  "zhongshan",
  "daan",
] as const;

const CURATED_SHANGHAI_STATION_SLUGS = [
  "shanghai-jingan-temple",
  "shanghai-yuyuan",
] as const;

function metroStationHref(slug: string, locale: SiteLang): string {
  switch (locale) {
    case "zh-Hans":
      return `/zh-cn/metro/${slug}`;
    case "en":
      return `/en/metro/${slug}`;
    case "ja":
      return `/ja/metro/${slug}`;
    case "ko":
      return `/ko/metro/${slug}`;
    default:
      return `/metro/${slug}`;
  }
}

function toCityCard(city: CityFacet): CuratedCityCard {
  return {
    id: city.id,
    labelZh: city.labelZh,
    labelZhHans: toZhHans(city.labelZh),
    labelEn: city.labelEn,
    count: city.count,
    href: `/explore/${city.id}`,
    artwork: getCityAtlasArtwork(city.id),
  };
}

function buildMetroPicks(locale: SiteLang): CuratedMetroPick[] {
  const taipeiBySlug = new Map(getFoodStations().map((s) => [s.slug, s]));
  const shanghaiBySlug = new Map(getShanghaiFoodStations().map((s) => [s.slug, s]));
  const picked: FoodStation[] = [];

  for (const slug of CURATED_TAIPEI_STATION_SLUGS) {
    const st = taipeiBySlug.get(slug);
    if (st) picked.push(st);
  }
  for (const slug of CURATED_SHANGHAI_STATION_SLUGS) {
    const st = shanghaiBySlug.get(slug);
    if (st) picked.push(st);
  }

  return picked
    .map((station) => {
      const photo = shopPhoto(station, station.shops[0]);
      if (!photo) return null;
      const badges = stationLineBadges(station);
      const primaryBadge = badges[0];
      const { label: exitHintZh } = extractStationExits(station, 2);
      const nameZh = guideStationName(station);
      return {
        slug: station.slug,
        city: station.city,
        nameZh,
        nameZhHans: toZhHans(nameZh),
        nameEn: stationNameEn(station.slug, station.name_en),
        shopCount: station.shops.length,
        exitHintZh,
        exitHintEn: formatExitsEn(exitHintZh),
        photo,
        lineCode: primaryBadge?.code ?? (station.city === "shanghai" ? "SH" : "MRT"),
        lineColor: primaryBadge?.color ?? "#111111",
        lineShortEn: primaryBadge?.shortNameEn ?? (station.city === "shanghai" ? "Shanghai" : "Taipei"),
        href: metroStationHref(station.slug, locale),
      };
    })
    .filter((item): item is CuratedMetroPick => item !== null);
}

function buildVerifiedPlaces(
  cityById: Map<string, CityFacet>,
  limit = 8,
): CuratedPlacePick[] {
  const candidates = getInitialFeaturedSocialPlaces(24);
  const ranked: SocialPlaceWithLinks[] = [...candidates].sort((a, b) => {
    const creatorDiff = b.unbiased_consensus.creator_count - a.unbiased_consensus.creator_count;
    if (creatorDiff !== 0) return creatorDiff;
    return b.unbiased_consensus.source_count - a.unbiased_consensus.source_count;
  });

  const picked: CuratedPlacePick[] = [];
  const seen = new Set<string>();
  for (const place of ranked) {
    if (picked.length >= limit) break;
    if (seen.has(place.savvy_place_id)) continue;
    seen.add(place.savvy_place_id);
    const cityFacet = cityById.get(place.city);
    const cityZh = cityFacet?.labelZh ?? place.city;
    const cityEn = cityFacet?.labelEn ?? place.city;
    const firstDish = place.unbiased_consensus.must_order?.[0];
    const transitHint =
      place.district?.trim() ||
      place.address?.split(/[，,]/)[0]?.trim() ||
      null;
    const summaryZh = place.unbiased_consensus.summary || place.unbiased_consensus.summary_en || "";
    const summaryEn = place.unbiased_consensus.summary_en || place.unbiased_consensus.summary || "";

    picked.push({
      slug: place.savvy_place_id,
      name: place.canonical_name,
      cityId: place.city,
      cityZh,
      cityZhHans: toZhHans(cityZh),
      cityEn,
      creatorCount: place.unbiased_consensus.creator_count,
      sourceCount: place.unbiased_consensus.source_count,
      summaryZh,
      summaryZhHans: toZhHans(summaryZh),
      summaryEn,
      mustOrderZh: firstDish?.local ?? null,
      mustOrderEn: firstDish?.en || firstDish?.local || null,
      transitHint,
      href: `/place/${place.savvy_place_id}`,
    });
  }
  return picked;
}

export function getCuratedHomeData(locale: SiteLang = "zh-Hant"): CuratedHomeData {
  const socialSummary = getSocialPlaceSummary();
  const cityFacets = socialSummary.city_facets;
  const cityById = new Map(cityFacets.map((c) => [c.id, c]));

  const flagshipCities: CuratedCityCard[] = [];
  const usedCityIds = new Set<string>();
  for (const id of FLAGSHIP_CITY_IDS) {
    const found = cityById.get(id);
    if (found) {
      flagshipCities.push(toCityCard(found));
      usedCityIds.add(id);
    }
  }

  const moreCities: CuratedCityCard[] = [];
  for (const id of MORE_CITY_PRIORITY) {
    if (moreCities.length >= 8) break;
    const found = cityById.get(id);
    if (found && !usedCityIds.has(id)) {
      moreCities.push(toCityCard(found));
      usedCityIds.add(id);
    }
  }
  if (moreCities.length < 8) {
    for (const city of cityFacets) {
      if (moreCities.length >= 8) break;
      if (!usedCityIds.has(city.id)) {
        moreCities.push(toCityCard(city));
        usedCityIds.add(city.id);
      }
    }
  }

  const taipeiMetroCount = getFoodStations().length;
  const shanghaiMetroCount = getShanghaiFoodStations().length;

  return {
    seasonalGuides: getFeaturedSeasonalGuides(locale, 6),
    flagshipCities,
    moreCities,
    metroPicks: buildMetroPicks(locale),
    verifiedPlaces: buildVerifiedPlaces(cityById, 8),
    stats: {
      totalPlaces: socialSummary.summary.total_places,
      totalCities: cityFacets.length,
      totalVerifiedLinks: socialSummary.summary.total_verified_links,
      totalQuarantinedLinks: socialSummary.summary.total_quarantined_links,
      taipeiMetroCount,
      shanghaiMetroCount,
      totalTravelGuides: travelGuides.length,
    },
  };
}
