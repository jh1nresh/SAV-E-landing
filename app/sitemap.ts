import { getFoodStations, getShanghaiFoodStations } from "../lib/metro";
import type { MetadataRoute } from "next";
import { GUIDE_ROOT, SITE_ORIGIN, guidePath, guides } from "./zh-tw/guides/content";
import { guideUpdatedAt } from "../lib/metro-guide.mjs";

import { travelGuides, travelPath, TRAVEL_ROOT } from "./zh-tw/travel/content";
import { threadPosts, postPath } from "./zh-tw/posts/content";

function maxDate(dates: readonly (string | undefined)[]): string | undefined {
  let latest: string | undefined;
  for (const date of dates) {
    if (date && (!latest || date > latest)) latest = date;
  }
  return latest;
}

// Explicit public-content allowlist. Never derive entries from user/share data.
export default function sitemap(): MetadataRoute.Sitemap {
  const taipeiStations = getFoodStations();
  const shanghaiStations = getShanghaiFoodStations();
  const allStations = [...taipeiStations, ...shanghaiStations];

  const shanghaiLastMod = maxDate(shanghaiStations.map(guideUpdatedAt));
  const metroLastMod = maxDate(allStations.map(guideUpdatedAt));
  const travelLastMod = maxDate(travelGuides.map((g) => g.date));
  const postsLastMod = maxDate(threadPosts.map((p) => p.date));
  const guidesLastMod = maxDate(guides.map((g) => g.updatedAt));
  const homeLastMod = maxDate([metroLastMod, travelLastMod, postsLastMod, guidesLastMod]);

  return [
    { url: `${SITE_ORIGIN}/`, lastModified: homeLastMod },
    { url: `${SITE_ORIGIN}/shanghai`, lastModified: shanghaiLastMod },
    ...["about", "contact", "privacy", "support", "docs"].map(path => ({ url: `${SITE_ORIGIN}/${path}` })),
    { url: `${SITE_ORIGIN}/metro`, lastModified: metroLastMod },
    ...allStations.map(s => ({ url: `${SITE_ORIGIN}/metro/${s.slug}`, lastModified: guideUpdatedAt(s) })),
    { url: `${SITE_ORIGIN}${TRAVEL_ROOT}`, lastModified: travelLastMod },
    ...travelGuides.map(g => ({ url: SITE_ORIGIN + travelPath(g.slug), lastModified: g.date })),
    { url: SITE_ORIGIN + "/zh-tw/posts", lastModified: postsLastMod },
    ...threadPosts.map(p => ({ url: SITE_ORIGIN + postPath(p), lastModified: p.date })),
    { url: `${SITE_ORIGIN}${GUIDE_ROOT}`, lastModified: guidesLastMod },
    ...guides.map((guide) => ({ url: `${SITE_ORIGIN}${guidePath(guide.slug)}`, lastModified: guide.updatedAt })),
  ];
}
