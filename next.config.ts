import type { NextConfig } from "next";
import editorial from "./lib/editorial.public.json";

const STATION_POST_CANONICAL_REDIRECTS: Record<string, string> = {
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
  "shanghai-lujiazui-food-guide": "/metro/shanghai-lujiazui",
  "shanghai-xujiahui-food-guide": "/metro/shanghai-xujiahui",
};

const nextConfig: NextConfig = {
  devIndicators: false,
  // Playwright loads the dev server at 127.0.0.1. Next only allows localhost
  // unless this is set, and a blocked origin never hydrates client components.
  allowedDevOrigins: ["127.0.0.1"],
  // Next's built-in slash redirect is a priority 308 from /taipei/ to /taipei.
  // Skip it so the Taipei rule below can 301 /taipei and /taipei/ straight to /metro.
  skipTrailingSlashRedirect: true,
  turbopack: {
    root: __dirname,
  },
  outputFileTracingIncludes: {
    "/api/v1/places/*": ["./lib/places-directory.public.json.gz"],
    "/api/mcp": ["./lib/places-directory.public.json.gz"],
    "/place/[slug]": [
      "./lib/social-places.public.json",
      "./lib/social-places-summary.public.json",
    ],
  },
  async redirects() {
    return [
      // Preserve image URLs shared before the coffee gallery switched to WebP.
      ...Array.from({ length: 12 }, (_, index) => {
        const card = String(index + 1).padStart(2, "0");
        return {
          source: `/posts/taipei-coffee-festival-top-10/${card}.png`,
          destination: `/posts/taipei-coffee-festival-top-10/${card}.webp`,
          permanent: true,
        };
      }),
      // Consolidate duplicate travel guide into its canonical Zhongxiao Xinsheng food guide.
      ...["", ".md"].flatMap(format =>
        ["", "/"].map(slash => ({
          source: `/zh-tw/travel/taipei-mrt-zhongxiao-xinsheng${format}${slash}`,
          destination: `/zh-tw/travel/taipei-zhongxiao-xinsheng-food${format}`,
          statusCode: 301,
        })),
      ),
      // Consolidate the 25 station-overlapping Threads mirrors into canonical /metro/[slug] hubs.
      // Protected thematic non-station listicles (26 posts) stay live under /zh-tw/posts/*.
      ...Object.entries(STATION_POST_CANONICAL_REDIRECTS).flatMap(([slug, metroDest]) =>
        ["", ".md"].flatMap(format =>
          ["", "/"].map(slash => ({
            source: `/zh-tw/posts/${slug}${format}${slash}`,
            destination: `${metroDest}${format}`,
            statusCode: 301,
          })),
        ),
      ),
      // Keep shared Threads-code URLs working while indexing only canonical URLs.
      // Station-overlapping codes jump in a single hop straight to /metro/[slug].
      ...editorial.threads.flatMap(({ code, slug }) => {
        const metroDest = STATION_POST_CANONICAL_REDIRECTS[slug];
        return ["", ".md"].flatMap(format =>
          ["", "/"].map(slash => ({
            source: `/zh-tw/posts/${code}${format}${slash}`,
            destination: metroDest ? `${metroDest}${format}` : `/zh-tw/posts/${slug}${format}`,
            statusCode: 301,
          })),
        );
      }),
      ...["", ".md"].flatMap(format => ["", "/"].map(slash => ({
        source: `/discover${format}${slash}`,
        destination: `/metro${format}`,
        permanent: true,
      }))),
      // Old city links still land on the map now that / serves the workspace.
      { source: "/", has: [{ type: "query", key: "city", value: "(?:taipei|shanghai)" }], destination: "/metro", permanent: true },
      // Route Shanghai city-query entry points to the dedicated /shanghai directory.
      { source: "/metro", has: [{ type: "query", key: "city", value: "shanghai" }], destination: "/shanghai", permanent: true },
      { source: "/metro.md", has: [{ type: "query", key: "city", value: "shanghai" }], destination: "/shanghai.md", permanent: true },
      // Canonicalize /planner permanently (301) into /explore's embedded Trip Planner tab.
      { source: "/planner", destination: "/explore?tab=planner", statusCode: 301 },
      { source: "/planner/", destination: "/explore?tab=planner", statusCode: 301 },
      { source: "/planner.md", destination: "/explore.md", statusCode: 301 },
      { source: "/trips/index.html", destination: "/explore?tab=planner", statusCode: 301 },
      { source: "/taipei", destination: "/metro", statusCode: 301 },
      { source: "/taipei.md", destination: "/metro.md", statusCode: 301 },
      // Same slash cleanup the framework used to do, after the Taipei rules.
      { source: "/:path+/", destination: "/:path+", permanent: true },
    ];
  },
  async rewrites() {
    const shareOrigin = "https://sav-e-app.vercel.app";
    return [
      // /p/:code and /list are rendered directly by app/p/[code]/route.ts and app/list/route.ts
      // with SSR HTML + OG metadata + App Clip Smart App Banner.
      // Forward remaining SAV-E Universal Link share routes and Expo runtime bundles while
      // keeping savvy.jeezlabs.io in the address bar. Segment rules never match /trips.
      { source: "/_expo/:path*", destination: `${shareOrigin}/_expo/:path*` },
      { source: "/trip", destination: `${shareOrigin}/trip` },
      { source: "/trip/:path+", destination: `${shareOrigin}/trip/:path+` },
      { source: "/r/:path*", destination: `${shareOrigin}/r/:path*` },
      { source: "/u/:path*", destination: `${shareOrigin}/u/:path*` },
      { source: "/my/:path*", destination: `${shareOrigin}/my/:path*` },
    ];
  },
  async headers() {
    const publicHtmlHeaders = [
      {
        key: "Cache-Control",
        value: "public, s-maxage=3600, stale-while-revalidate=86400",
      },
      {
        key: "Vary",
        value: "Accept, RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Accept-Encoding",
      },
    ];
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      { source: "/", headers: publicHtmlHeaders },
      { source: "/explore", headers: publicHtmlHeaders },
      { source: "/explore/:path*", headers: publicHtmlHeaders },
      { source: "/place/:path*", headers: publicHtmlHeaders },
      { source: "/metro", headers: publicHtmlHeaders },
      { source: "/metro/:path*", headers: publicHtmlHeaders },
      { source: "/shanghai", headers: publicHtmlHeaders },
      { source: "/shanghai/:path*", headers: publicHtmlHeaders },
      { source: "/zh-tw/:path*", headers: publicHtmlHeaders },
      { source: "/en/:path*", headers: publicHtmlHeaders },
      { source: "/about", headers: publicHtmlHeaders },
      { source: "/earlyaccess", headers: publicHtmlHeaders },
      { source: "/docs", headers: publicHtmlHeaders },
      { source: "/contact", headers: publicHtmlHeaders },
      { source: "/privacy", headers: publicHtmlHeaders },
      { source: "/support", headers: publicHtmlHeaders },
    ];
  },
};

export default nextConfig;
