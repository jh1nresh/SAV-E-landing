import { getFoodStations, getShanghaiFoodStations } from "../lib/metro";
import { TAIPEI_LINES, getLineStations } from "../lib/metro-lines-network.mjs";
import type { MetadataRoute } from "next";
import { GUIDE_ROOT, SITE_ORIGIN, guidePath, guides } from "./zh-tw/guides/content";
import { EN_GUIDE_ROOT, enGuidePath, enGuides } from "./en/guides/content";
import { guideUpdatedAt } from "../lib/metro-guide.mjs";

import {
  EN_TRAVEL_ROOT,
  TRAVEL_ROOT,
  enTravelGuides,
  enTravelPath,
  travelGuides,
  travelPath,
} from "./zh-tw/travel/content";
import { threadPosts, postPath } from "./zh-tw/posts/content";
import { getIndexableVerifiedSocialPlaces, getSocialPlaceSummary } from "../lib/social-places";

export const EXCLUDED_DUPLICATE_TRAVEL_SLUGS = new Set([
  "taipei-mrt-zhongxiao-xinsheng",
]);

/**
 * Thin Threads reposts that duplicate canonical `/metro/[slug]` station hubs.
 * Excluded from sitemap.xml while protecting all 26 thematic/non-station posts.
 */
export const EXCLUDED_STATION_MIRROR_POST_SLUGS = new Set([
  "shanghai-dapuqiao-food-guide",
  "shanghai-jiaotong-university-food-guide",
  "shanghai-jingan-temple-food-guide",
  "shanghai-lujiazui-food-guide",
  "shanghai-south-huangpi-road-food-guide",
  "shanghai-west-nanjing-road-food-guide",
  "shanghai-xujiahui-food-guide",
  "shanghai-yuyuan-food-guide",
  "taipei-arena-soup-shops",
  "taipei-chiang-kai-shek-memorial-hall-food-guide",
  "taipei-city-hall-food-guide",
  "taipei-daan-food-guide",
  "taipei-daqiaotou-food-guide",
  "taipei-dongmen-food-guide",
  "taipei-gongguan-food-guide",
  "taipei-guting-food-guide",
  "taipei-houshanpi-food-guide",
  "taipei-nanjing-fuxing-food-guide",
  "taipei-shilin-solo-dining",
  "taipei-shuanglian-food-guide",
  "taipei-shuanglian-food-menu-prices",
  "taipei-songshan-raohe-street-food",
  "taipei-ximen-food-guide",
  "taipei-zhongshan-food-guide",
  "taipei-zhongxiao-fuxing-food-guide",
]);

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
  const indexableEnTravelGuides = enTravelGuides.filter(
    (g) => !EXCLUDED_DUPLICATE_TRAVEL_SLUGS.has(g.slug),
  );
  const indexableThreadPosts = threadPosts.filter(
    (p) => !EXCLUDED_STATION_MIRROR_POST_SLUGS.has(p.slug),
  );
  const travelLastMod = maxDate(indexableTravelGuides.map((g) => g.date));
  const enTravelLastMod = maxDate(indexableEnTravelGuides.map((g) => g.date));
  const postsLastMod = maxDate(indexableThreadPosts.map((p) => p.date));
  const guidesLastMod = maxDate(guides.map((g) => g.updatedAt));
  const enGuidesLastMod = maxDate(enGuides.map((g) => g.updatedAt));
  const socialSummary = getSocialPlaceSummary();
  const exploreCities = socialSummary.city_facets;
  const indexablePlaces = getIndexableVerifiedSocialPlaces();
  const exploreLastMod = socialSummary.generated_at.slice(0, 10);
  const homeLastMod = maxDate([metroLastMod, travelLastMod, postsLastMod, guidesLastMod, enGuidesLastMod, exploreLastMod]);

  cachedSitemap = [
    { url: `${SITE_ORIGIN}/`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/explore`, lastModified: exploreLastMod },
    ...exploreCities.map((city) => ({ url: `${SITE_ORIGIN}/explore/${city.id}`, lastModified: exploreLastMod })),
    ...indexablePlaces.map((place) => ({
      url: `${SITE_ORIGIN}/place/${place.savvy_place_id}`,
      lastModified: place.updated_at?.slice(0, 10) || exploreLastMod,
    })),
    { url: `${SITE_ORIGIN}/shanghai`, lastModified: shanghaiLastMod },
    ...["about", "contact", "privacy", "support", "docs", "earlyaccess"].map(path => ({ url: `${SITE_ORIGIN}/${path}` })),
    { url: `${SITE_ORIGIN}/metro`, lastModified: metroLastMod },
    ...allStations.map(s => ({ url: `${SITE_ORIGIN}/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}/en/metro`, lastModified: metroLastMod },
    ...taipeiLineHubEntries,
    ...allStations.map(s => ({ url: `${SITE_ORIGIN}/en/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}${TRAVEL_ROOT}`, lastModified: travelLastMod },
    ...indexableTravelGuides.map(g => ({ url: SITE_ORIGIN + travelPath(g.slug), lastModified: g.date })),
    { url: `${SITE_ORIGIN}${EN_TRAVEL_ROOT}`, lastModified: enTravelLastMod },
    ...indexableEnTravelGuides.map(g => ({ url: SITE_ORIGIN + enTravelPath(g.slug), lastModified: g.date })),
    { url: SITE_ORIGIN + "/zh-tw/posts", lastModified: postsLastMod },
    ...indexableThreadPosts.map(p => ({ url: SITE_ORIGIN + postPath(p), lastModified: p.date })),
    { url: `${SITE_ORIGIN}${GUIDE_ROOT}`, lastModified: guidesLastMod },
    ...guides.map((guide) => ({ url: `${SITE_ORIGIN}${guidePath(guide.slug)}`, lastModified: guide.updatedAt })),
    { url: `${SITE_ORIGIN}${EN_GUIDE_ROOT}`, lastModified: enGuidesLastMod },
    ...enGuides.map((guide) => ({ url: `${SITE_ORIGIN}${enGuidePath(guide.slug)}`, lastModified: guide.updatedAt })),
  ];
  return cachedSitemap;
}
