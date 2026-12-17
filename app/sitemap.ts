import { getFoodStations, getShanghaiFoodStations } from "../lib/metro";
import { TAIPEI_LINES, getLineStations } from "../lib/metro-lines-network.mjs";
import type { MetadataRoute } from "next";
import { GUIDE_ROOT, SITE_ORIGIN, guidePath, guides } from "./zh-tw/guides/content";
import { EN_GUIDE_ROOT, enGuidePath, enGuides } from "./en/guides/content";
import {
  JA_GUIDE_ROOT,
  KO_GUIDE_ROOT,
  ZH_CN_GUIDE_ROOT,
  zhCnGuidePath,
  zhCnGuides,
} from "./zh-cn/guides/content";
import { guideUpdatedAt } from "../lib/metro-guide.mjs";

import {
  EN_TRAVEL_ROOT,
  JA_TRAVEL_ROOT,
  KO_TRAVEL_ROOT,
  TRAVEL_ROOT,
  ZH_CN_TRAVEL_ROOT,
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
} from "./zh-tw/travel/content";
import { threadPosts, postPath } from "./zh-tw/posts/content";
import { getIndexableVerifiedSocialPlaces, getSocialPlaceSummary } from "../lib/social-places";
import {
  DUPLICATE_TRAVEL_CANONICAL_REDIRECTS,
  STATION_POST_CANONICAL_REDIRECTS,
} from "../lib/canonical-redirects.mjs";

export const EXCLUDED_DUPLICATE_TRAVEL_SLUGS = new Set(
  Object.keys(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS),
);

/**
 * Thin Threads reposts that duplicate canonical `/metro/[slug]` station hubs.
 * Derived directly from `STATION_POST_CANONICAL_REDIRECTS` so sitemap & 301s never drift.
 */
export const EXCLUDED_STATION_MIRROR_POST_SLUGS = new Set(
  Object.keys(STATION_POST_CANONICAL_REDIRECTS),
);

function maxDate(dates: readonly (string | undefined)[]): string | undefined {
  let latest: string | undefined;
  for (const date of dates) {
    if (date && (!latest || date > latest)) latest = date;
  }
  return latest;
}

let cachedSitemap: MetadataRoute.Sitemap | null = null;

// Explicit public-content allowlist. Never derive entries from user/share data.
export default function sitemap(): MetadataRoute.Sitemap {
  if (cachedSitemap) return cachedSitemap;
  const taipeiStations = getFoodStations();
  const taipeiBySlug = new Map(taipeiStations.map((s) => [s.slug, s]));
  const shanghaiStations = getShanghaiFoodStations();
  const allStations = [...taipeiStations, ...shanghaiStations];

  const shanghaiLastMod = maxDate(shanghaiStations.map(guideUpdatedAt));
  const metroLastMod = maxDate(allStations.map(guideUpdatedAt));
  const taipeiLineHubEntries = TAIPEI_LINES.map((line) => {
    const covered = getLineStations(line.code)
      .map((net) => taipeiBySlug.get(net.slug))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    return {
      url: `${SITE_ORIGIN}/en/metro/lines/${line.slug}`,
      lastModified: maxDate(covered.map(guideUpdatedAt)) ?? metroLastMod,
    };
  });
  const indexableTravelGuides = travelGuides.filter(
    (g) => !EXCLUDED_DUPLICATE_TRAVEL_SLUGS.has(g.slug),
  );
  const indexableZhCnTravelGuides = zhCnTravelGuides.filter(
    (g) => !EXCLUDED_DUPLICATE_TRAVEL_SLUGS.has(g.slug),
  );
  const indexableEnTravelGuides = enTravelGuides.filter(
    (g) => !EXCLUDED_DUPLICATE_TRAVEL_SLUGS.has(g.slug),
  );
  const indexableJaTravelGuides = jaTravelGuides.filter(
    (g) => !EXCLUDED_DUPLICATE_TRAVEL_SLUGS.has(g.slug),
  );
  const indexableKoTravelGuides = koTravelGuides.filter(
    (g) => !EXCLUDED_DUPLICATE_TRAVEL_SLUGS.has(g.slug),
  );
  const indexableThreadPosts = threadPosts.filter(
    (p) => !EXCLUDED_STATION_MIRROR_POST_SLUGS.has(p.slug),
  );
  const travelLastMod = maxDate(indexableTravelGuides.map((g) => g.date));
  const zhCnTravelLastMod = maxDate(indexableZhCnTravelGuides.map((g) => g.date)) ?? travelLastMod;
  const enTravelLastMod = maxDate(indexableEnTravelGuides.map((g) => g.date));
  const jaTravelLastMod = maxDate(indexableJaTravelGuides.map((g) => g.date)) ?? travelLastMod;
  const koTravelLastMod = maxDate(indexableKoTravelGuides.map((g) => g.date)) ?? travelLastMod;
  const postsLastMod = maxDate(indexableThreadPosts.map((p) => p.date));
  const guidesLastMod = maxDate(guides.map((g) => g.updatedAt));
  const enGuidesLastMod = maxDate(enGuides.map((g) => g.updatedAt));
  const socialSummary = getSocialPlaceSummary();
  const exploreCities = socialSummary.city_facets;
  const indexablePlaces = getIndexableVerifiedSocialPlaces();
  const exploreLastMod = socialSummary.generated_at.slice(0, 10);
  const homeLastMod = maxDate([
    metroLastMod,
    travelLastMod,
    postsLastMod,
    guidesLastMod,
    enGuidesLastMod,
    exploreLastMod,
  ]);

  cachedSitemap = [
    { url: `${SITE_ORIGIN}/`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/zh-cn`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/en`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/ja`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/ko`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/app`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/zh-cn/app`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/en/app`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/ja/app`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/ko/app`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/explore`, lastModified: exploreLastMod },
    ...exploreCities.map((city) => ({ url: `${SITE_ORIGIN}/explore/${city.id}`, lastModified: exploreLastMod })),
    ...indexablePlaces.map((place) => ({
      url: `${SITE_ORIGIN}/place/${place.savvy_place_id}`,
      lastModified: place.updated_at?.slice(0, 10) || exploreLastMod,
    })),
    { url: `${SITE_ORIGIN}/shanghai`, lastModified: shanghaiLastMod },
    ...["about", "contact", "privacy", "support", "docs", "earlyaccess"].map((path) => ({
      url: `${SITE_ORIGIN}/${path}`,
    })),
    // 5-language Metro hubs & station pages
    { url: `${SITE_ORIGIN}/metro`, lastModified: metroLastMod },
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}/zh-cn/metro`, lastModified: metroLastMod },
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/zh-cn/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}/en/metro`, lastModified: metroLastMod },
    ...taipeiLineHubEntries,
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/en/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}/ja/metro`, lastModified: metroLastMod },
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/ja/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}/ko/metro`, lastModified: metroLastMod },
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/ko/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    // 5-language Travel Guides (anti-thin-content: ja/ko only emit translated slugs)
    { url: `${SITE_ORIGIN}${TRAVEL_ROOT}`, lastModified: travelLastMod },
    ...indexableTravelGuides.map((g) => ({ url: SITE_ORIGIN + travelPath(g.slug), lastModified: g.date })),
    { url: `${SITE_ORIGIN}${ZH_CN_TRAVEL_ROOT}`, lastModified: zhCnTravelLastMod },
    ...indexableZhCnTravelGuides.map((g) => ({ url: SITE_ORIGIN + zhCnTravelPath(g.slug), lastModified: g.date })),
    { url: `${SITE_ORIGIN}${EN_TRAVEL_ROOT}`, lastModified: enTravelLastMod },
    ...indexableEnTravelGuides.map((g) => ({ url: SITE_ORIGIN + enTravelPath(g.slug), lastModified: g.date })),
    { url: `${SITE_ORIGIN}${JA_TRAVEL_ROOT}`, lastModified: jaTravelLastMod },
    ...indexableJaTravelGuides.map((g) => ({ url: SITE_ORIGIN + jaTravelPath(g.slug), lastModified: g.date })),
    { url: `${SITE_ORIGIN}${KO_TRAVEL_ROOT}`, lastModified: koTravelLastMod },
    ...indexableKoTravelGuides.map((g) => ({ url: SITE_ORIGIN + koTravelPath(g.slug), lastModified: g.date })),
    // Thematic Posts
    { url: SITE_ORIGIN + "/zh-tw/posts", lastModified: postsLastMod },
    ...indexableThreadPosts.map((p) => ({ url: SITE_ORIGIN + postPath(p), lastModified: p.date })),
    // 5-language Guides
    { url: `${SITE_ORIGIN}${GUIDE_ROOT}`, lastModified: guidesLastMod },
    ...guides.map((guide) => ({ url: `${SITE_ORIGIN}${guidePath(guide.slug)}`, lastModified: guide.updatedAt })),
    { url: `${SITE_ORIGIN}${ZH_CN_GUIDE_ROOT}`, lastModified: guidesLastMod },
    ...zhCnGuides.map((guide) => ({ url: `${SITE_ORIGIN}${zhCnGuidePath(guide.slug)}`, lastModified: guide.updatedAt })),
    { url: `${SITE_ORIGIN}${EN_GUIDE_ROOT}`, lastModified: enGuidesLastMod },
    ...enGuides.map((guide) => ({ url: `${SITE_ORIGIN}${enGuidePath(guide.slug)}`, lastModified: guide.updatedAt })),
    { url: `${SITE_ORIGIN}${JA_GUIDE_ROOT}`, lastModified: enGuidesLastMod ?? guidesLastMod },
    { url: `${SITE_ORIGIN}${KO_GUIDE_ROOT}`, lastModified: enGuidesLastMod ?? guidesLastMod },
  ];
  return cachedSitemap;
}
