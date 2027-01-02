/**
 * Single source of truth for canonical SEO consolidation redirects.
 * Shared across `next.config.ts`, `app/sitemap.ts`, `app/zh-tw/posts/content.ts`,
 * `app/components/TravelGuideViews.tsx`, and `proxy.ts` so redirect rules and
 * sitemap/index exclusions can never drift.
 */

export const DUPLICATE_TRAVEL_CANONICAL_REDIRECTS = Object.freeze({
  "taipei-mrt-zhongxiao-xinsheng": "/zh-tw/travel/taipei-zhongxiao-xinsheng-food",
  "taipei-bridge-food": "/metro/taipei-bridge",
  "taipei-songjiang-nanjing-food": "/metro/songjiang-nanjing",
  "taipei-technology-building-food": "/metro/technology-building",
  "taipei-xingtiangong-food": "/metro/xingtian-temple",
  "taipei-mrt-jiangzicui": "/metro/jiangzicui",
  "taipei-mrt-jingmei": "/metro/jingmei",
});

/**
 * Legacy `/zh-tw/guides/*` editorial URLs that were published under `/zh-tw/travel/*`.
 * Consolidated via 301 and rewritten in `social-places-filter.mjs` so neither crawlers
 * nor `/place/*` source citations hit HTTP 404.
 */
export const LEGACY_GUIDE_TRAVEL_REDIRECTS = Object.freeze({
  "chiayi-turkey-rice-xhs": "/zh-tw/travel/chiayi-turkey-rice-top-6",
  "shanghai-disneyland-first-visit-guide": "/zh-tw/travel/shanghai-disneyland-guide",
  "taichung-xhs-food-contrast": "/zh-tw/travel/taichung-local-food-top-6",
  "taipei-winter-sweet-soup": "/zh-tw/travel/taipei-winter-sweet-soup",
  "taiwan-daoxiaomian-xhs": "/zh-tw/travel/taiwan-daoxiaomian-top-6",
});

/**
 * Exact 25 station-overlapping Threads mirrors consolidated via 301 to canonical
 * `/metro/[slug]` hubs. Protected thematic non-station listicles (26 posts) are
 * NEVER included here.
 */
export const STATION_POST_CANONICAL_REDIRECTS = Object.freeze({
  "taipei-shuanglian-food-menu-prices": "/metro/shuanglian",
  "taipei-shuanglian-food-guide": "/metro/shuanglian",
  "taipei-dongmen-food-guide": "/metro/dongmen",
  "taipei-houshanpi-food-guide": "/metro/houshanpi",
  "taipei-shilin-solo-dining": "/metro/shilin",
  "taipei-gongguan-food-guide": "/metro/gongguan",
  "taipei-arena-soup-shops": "/metro/xiaojudan",
  "taipei-songshan-raohe-street-food": "/metro/raohe-songshan",
  "taipei-nanjing-fuxing-food-guide": "/metro/nanjing-fuxing",
  "taipei-zhongxiao-fuxing-food-guide": "/metro/zhongxiao-fuxing",
  "taipei-ximen-food-guide": "/metro/ximen",
  "taipei-daan-food-guide": "/metro/daan",
  "taipei-guting-food-guide": "/metro/guting",
  "taipei-zhongshan-food-guide": "/metro/zhongshan",
  "taipei-daqiaotou-food-guide": "/metro/daqiaotou",
  "taipei-chiang-kai-shek-memorial-hall-food-guide": "/metro/chiang-kai-shek-memorial-hall",
  "taipei-city-hall-food-guide": "/metro/taipei-city-hall",
  "shanghai-yuyuan-food-guide": "/metro/shanghai-yuyuan",
  "shanghai-jingan-temple-food-guide": "/metro/shanghai-jingan-temple",
  "shanghai-south-huangpi-road-food-guide": "/metro/shanghai-south-huangpi-road",
  "shanghai-jiaotong-university-food-guide": "/metro/shanghai-jiaotong-university",
  "shanghai-dapuqiao-food-guide": "/metro/shanghai-dapuqiao",
  "shanghai-west-nanjing-road-food-guide": "/metro/shanghai-nanjing-west-road",
  "shanghai-peoples-square-food-guide": "/metro/shanghai-nanjing-west-road",
  "shanghai-east-nanjing-road-bund-food-guide": "/metro/shanghai-yuyuan",
  "shanghai-lujiazui-food-guide": "/metro/shanghai-lujiazui",
  "shanghai-xujiahui-food-guide": "/metro/shanghai-xujiahui",
  "shanghai-crab-roe-noodles-serving-notes": "/zh-tw/posts/shanghai-crab-roe-noodles-top-4",
});

/**
 * Given a normalized HTML path (no trailing slash, no `.md`), return its
 * canonical 301 destination path if it is a consolidated station post or
 * duplicate travel guide; otherwise `null`.
 */
export function resolveCanonicalRedirectPath(normalizedPath) {
  if (typeof normalizedPath !== "string") return null;
  if (normalizedPath === "/metro/lines/yellow-line") return "/metro/lines/circular-line";
  if (normalizedPath === "/en/metro/lines/yellow-line") return "/en/metro/lines/circular-line";
  if (normalizedPath.startsWith("/zh-tw/guides/")) {
    const slug = normalizedPath.slice("/zh-tw/guides/".length);
    if (Object.hasOwn(LEGACY_GUIDE_TRAVEL_REDIRECTS, slug)) {
      return LEGACY_GUIDE_TRAVEL_REDIRECTS[slug];
    }
  }
  if (normalizedPath.startsWith("/zh-tw/posts/")) {
    const slug = normalizedPath.slice("/zh-tw/posts/".length);
    if (Object.hasOwn(STATION_POST_CANONICAL_REDIRECTS, slug)) {
      return STATION_POST_CANONICAL_REDIRECTS[slug];
    }
  }
  if (normalizedPath.startsWith("/zh-tw/travel/")) {
    const slug = normalizedPath.slice("/zh-tw/travel/".length);
    if (Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, slug)) {
      return DUPLICATE_TRAVEL_CANONICAL_REDIRECTS[slug];
    }
  }
  if (normalizedPath.startsWith("/zh-cn/travel/")) {
    const slug = normalizedPath.slice("/zh-cn/travel/".length);
    if (Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, slug)) {
      return DUPLICATE_TRAVEL_CANONICAL_REDIRECTS[slug].replace(/^\/zh-tw\//, "/zh-cn/");
    }
  }
  return null;
}
