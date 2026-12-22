import type { MetadataRoute } from "next";
import { getFoodStations, getShanghaiFoodStations } from "../lib/metro";
import { TAIPEI_LINES, getLineStations } from "../lib/metro-lines-network.mjs";
import { guideUpdatedAt } from "../lib/metro-guide.mjs";
import { scorePlaceSignal } from "../lib/place-seo.mjs";
import { getIndexableVerifiedSocialPlaces, getSocialPlaceSummary } from "../lib/social-places";
import {
  DUPLICATE_TRAVEL_CANONICAL_REDIRECTS,
  STATION_POST_CANONICAL_REDIRECTS,
} from "../lib/canonical-redirects.mjs";
import { GUIDE_ROOT, SITE_ORIGIN, guidePath, guides } from "./zh-tw/guides/content";
import { EN_GUIDE_ROOT, enGuidePath, enGuides } from "./en/guides/content";
import {
  JA_GUIDE_ROOT,
  KO_GUIDE_ROOT,
  ZH_CN_GUIDE_ROOT,
  zhCnGuidePath,
  zhCnGuides,
} from "./zh-cn/guides/content";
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

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatLastMod(value: string | Date | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

let cachedCoreSitemap: MetadataRoute.Sitemap | null = null;
let cachedPlaceSitemap: MetadataRoute.Sitemap | null = null;
let cachedAllSitemap: MetadataRoute.Sitemap | null = null;

/**
 * Core real-travel, metro food review, and city hub URLs (no `/place/*` tail).
 * Placed first in `/sitemap.xml` and exposed independently at `/sitemap-core.xml`
 * so crawl budget & GSC diagnostics prioritize core travel and food review hubs.
 */
export function getCoreSitemapEntries(): MetadataRoute.Sitemap {
  if (cachedCoreSitemap) return cachedCoreSitemap;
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
  const exploreLastMod = socialSummary.generated_at.slice(0, 10);
  const homeLastMod = maxDate([
    metroLastMod,
    travelLastMod,
    postsLastMod,
    guidesLastMod,
    enGuidesLastMod,
    exploreLastMod,
  ]);

  cachedCoreSitemap = [
    // 1. Localized Homepages
    { url: `${SITE_ORIGIN}/`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/zh-cn`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/en`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/ja`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/ko`, lastModified: homeLastMod },
    // 2. Product BoFu Guides, GEO Data Reports & App Showcase (high-priority commercial & AEO hubs)
    { url: `${SITE_ORIGIN}${GUIDE_ROOT}`, lastModified: guidesLastMod },
    ...guides.map((guide) => ({ url: `${SITE_ORIGIN}${guidePath(guide.slug)}`, lastModified: guide.updatedAt })),
    { url: `${SITE_ORIGIN}${EN_GUIDE_ROOT}`, lastModified: enGuidesLastMod },
    ...enGuides.map((guide) => ({ url: `${SITE_ORIGIN}${enGuidePath(guide.slug)}`, lastModified: guide.updatedAt })),
    { url: `${SITE_ORIGIN}${ZH_CN_GUIDE_ROOT}`, lastModified: guidesLastMod },
    ...zhCnGuides.map((guide) => ({ url: `${SITE_ORIGIN}${zhCnGuidePath(guide.slug)}`, lastModified: guide.updatedAt })),
    { url: `${SITE_ORIGIN}${JA_GUIDE_ROOT}`, lastModified: enGuidesLastMod ?? guidesLastMod },
    { url: `${SITE_ORIGIN}${KO_GUIDE_ROOT}`, lastModified: enGuidesLastMod ?? guidesLastMod },
    { url: `${SITE_ORIGIN}/app`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/zh-cn/app`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/en/app`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/ja/app`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/ko/app`, lastModified: homeLastMod },
    // 3. Real Travel Guides (5 languages; ja/ko emit translated slugs only)
    { url: `${SITE_ORIGIN}${TRAVEL_ROOT}`, lastModified: travelLastMod },
    ...indexableTravelGuides.map((g) => ({ url: SITE_ORIGIN + travelPath(g.slug), lastModified: g.date })),
    { url: `${SITE_ORIGIN}${EN_TRAVEL_ROOT}`, lastModified: enTravelLastMod },
    ...indexableEnTravelGuides.map((g) => ({ url: SITE_ORIGIN + enTravelPath(g.slug), lastModified: g.date })),
    { url: `${SITE_ORIGIN}${ZH_CN_TRAVEL_ROOT}`, lastModified: zhCnTravelLastMod },
    ...indexableZhCnTravelGuides.map((g) => ({ url: SITE_ORIGIN + zhCnTravelPath(g.slug), lastModified: g.date })),
    { url: `${SITE_ORIGIN}${JA_TRAVEL_ROOT}`, lastModified: jaTravelLastMod },
    ...indexableJaTravelGuides.map((g) => ({ url: SITE_ORIGIN + jaTravelPath(g.slug), lastModified: g.date })),
    { url: `${SITE_ORIGIN}${KO_TRAVEL_ROOT}`, lastModified: koTravelLastMod },
    ...indexableKoTravelGuides.map((g) => ({ url: SITE_ORIGIN + koTravelPath(g.slug), lastModified: g.date })),
    // 4. Metro Exit Food Reviews (primary zh-Hant & en hubs first, then zh-cn/ja/ko)
    { url: `${SITE_ORIGIN}/metro`, lastModified: metroLastMod },
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}/en/metro`, lastModified: metroLastMod },
    ...taipeiLineHubEntries,
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/en/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}/shanghai`, lastModified: shanghaiLastMod },
    { url: `${SITE_ORIGIN}/zh-cn/metro`, lastModified: metroLastMod },
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/zh-cn/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}/ja/metro`, lastModified: metroLastMod },
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/ja/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}/ko/metro`, lastModified: metroLastMod },
    ...allStations.map((s) => ({ url: `${SITE_ORIGIN}/ko/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    // 5. City Store-Review Hubs (/explore + 81 cities)
    { url: `${SITE_ORIGIN}/explore`, lastModified: exploreLastMod },
    ...exploreCities.map((city) => ({ url: `${SITE_ORIGIN}/explore/${city.id}`, lastModified: exploreLastMod })),
    // 6. Thematic Food Lists & Info Pages
    { url: `${SITE_ORIGIN}/threads`, lastModified: travelLastMod },
    { url: `${SITE_ORIGIN}/zh-tw/posts`, lastModified: postsLastMod },
    ...indexableThreadPosts.map((p) => ({ url: SITE_ORIGIN + postPath(p), lastModified: p.date })),
    ...["about", "contact", "privacy", "terms", "support", "docs", "earlyaccess"].map((path) => ({
      url: `${SITE_ORIGIN}/${path}`,
    })),
  ];
  return cachedCoreSitemap;
}

/**
 * Store-review `/place/[slug]` sitemap entries, ranked highest-signal first
 * with deterministic slug tie-breaking. Exposed independently at `/sitemap-places.xml`.
 */
export function getPlaceSitemapEntries(): MetadataRoute.Sitemap {
  if (cachedPlaceSitemap) return cachedPlaceSitemap;
  const exploreLastMod = getSocialPlaceSummary().generated_at.slice(0, 10);
  const rankedPlaces = [...getIndexableVerifiedSocialPlaces()].sort((a, b) => {
    const scoreDiff = scorePlaceSignal(b) - scorePlaceSignal(a);
    if (scoreDiff !== 0) return scoreDiff;
    return a.savvy_place_id < b.savvy_place_id ? -1 : a.savvy_place_id > b.savvy_place_id ? 1 : 0;
  });
  cachedPlaceSitemap = rankedPlaces.map((place) => ({
    url: `${SITE_ORIGIN}/place/${place.savvy_place_id}`,
    lastModified: place.updated_at?.slice(0, 10) || exploreLastMod,
  }));
  return cachedPlaceSitemap;
}

export function renderSitemapXml(entries: MetadataRoute.Sitemap): string {
  const rows = entries.map((entry) => {
    const lastMod = formatLastMod(entry.lastModified);
    return lastMod
      ? `  <url>\n    <loc>${escapeXml(entry.url)}</loc>\n    <lastmod>${escapeXml(lastMod)}</lastmod>\n  </url>`
      : `  <url>\n    <loc>${escapeXml(entry.url)}</loc>\n  </url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...rows,
    "</urlset>",
    "",
  ].join("\n");
}

const XML_SITEMAP_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
  "X-Content-Type-Options": "nosniff",
} as const;

export function buildSitemapXmlResponse(entries: MetadataRoute.Sitemap): Response {
  return new Response(renderSitemapXml(entries), {
    status: 200,
    headers: XML_SITEMAP_HEADERS,
  });
}

export type SitemapIndexItem = {
  url: string;
  lastModified?: string | Date;
};

export function getSitemapIndexEntries(): SitemapIndexItem[] {
  const coreLastMod = maxDate(
    getCoreSitemapEntries().map((entry) => formatLastMod(entry.lastModified) ?? undefined),
  );
  const placeLastMod = maxDate(
    getPlaceSitemapEntries().map((entry) => formatLastMod(entry.lastModified) ?? undefined),
  );
  return [
    { url: `${SITE_ORIGIN}/sitemap-core.xml`, lastModified: coreLastMod },
    { url: `${SITE_ORIGIN}/sitemap-places.xml`, lastModified: placeLastMod },
  ];
}

export function renderSitemapIndexXml(entries: readonly SitemapIndexItem[]): string {
  const rows = entries.map((entry) => {
    const lastMod = formatLastMod(entry.lastModified);
    return lastMod
      ? `  <sitemap>\n    <loc>${escapeXml(entry.url)}</loc>\n    <lastmod>${escapeXml(lastMod)}</lastmod>\n  </sitemap>`
      : `  <sitemap>\n    <loc>${escapeXml(entry.url)}</loc>\n  </sitemap>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...rows,
    "</sitemapindex>",
    "",
  ].join("\n");
}

export function buildSitemapIndexXmlResponse(
  entries: readonly SitemapIndexItem[] = getSitemapIndexEntries(),
): Response {
  return new Response(renderSitemapIndexXml(entries), {
    status: 200,
    headers: XML_SITEMAP_HEADERS,
  });
}

// Explicit public-content allowlist. Never derive entries from user/share data.
// Core real-travel & metro food hubs are emitted before `/place/*` store reviews.
export default function sitemap(): MetadataRoute.Sitemap {
  if (cachedAllSitemap) return cachedAllSitemap;
  cachedAllSitemap = [...getCoreSitemapEntries(), ...getPlaceSitemapEntries()];
  return cachedAllSitemap;
}
