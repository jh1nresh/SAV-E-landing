import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  OPTION_A_REQUIRED_ROUTES,
  checkAppRouterCoverage,
  checkHomepageBundleIsolation,
  checkPlannerDataContracts,
  checkPublicAssetRefs,
  checkRetiredPlannerContracts,
  checkRetiredPlannerLinks,
  checkRouteHeaderParity,
  runRouteContractChecks,
} from "../../scripts/check-route-contracts.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
globalThis.__dirname = repoRoot;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
    }
    let base = null;
    if (specifier.startsWith("@/")) {
      base = resolve(repoRoot, specifier.slice(2));
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (base && !existsSync(base)) {
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        if (existsSync(base + ext)) {
          return { url: pathToFileURL(base + ext).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith("file:") && url.endsWith(".json")) {
      return {
        format: "json",
        source: readFileSync(fileURLToPath(url), "utf8"),
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const sitemapMod = await import("../../app/sitemap.ts");
const robotsMod = await import("../../app/robots.ts");
const proxyMod = await import("../../proxy.ts");
const markdownMod = await import("../../lib/markdown.ts");
const nextConfigMod = await import("../../next.config.ts");

function matchesNextHeader(headersList, pathname) {
  for (const rule of headersList) {
    const src = rule.source;
    if (src === pathname) return true;
    if (src.endsWith("/:path*")) {
      const prefix = src.slice(0, -"/:path*".length);
      if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return true;
    }
  }
  return false;
}

test("check-route-contracts passes cleanly on the live repository", () => {
  const result = runRouteContractChecks(repoRoot);
  assert.equal(result.ok, true, `unexpected route/asset contract violations:\n${result.errors.join("\n")}`);
  assert.ok(result.refsChecked >= 100, `expected >= 100 public asset refs, got ${result.refsChecked}`);
  assert.ok(result.checkedRoutes >= 12, `expected >= 12 cacheable route contracts, got ${result.checkedRoutes}`);
});

test("check-route-contracts fails deterministically on broken asset refs, header parity drift, and malformed AASA", () => {
  const dir = mkdtempSync(join(tmpdir(), "savvy-route-contracts-"));
  try {
    mkdirSync(join(dir, "app/demo"), { recursive: true });
    mkdirSync(join(dir, "public/.well-known"), { recursive: true });

    writeFileSync(
      join(dir, "app/demo/page.tsx"),
      'export default function Page() { return <img src="/assets/editorial/does-not-exist.webp" />; }\n',
    );
    writeFileSync(
      join(dir, "proxy.ts"),
      `export function isPublicCacheableHtmlPath(path: string): boolean {
  return path === "/" || ["/about", "/unmapped"].includes(path);
}
`,
    );
    writeFileSync(
      join(dir, "next.config.ts"),
      `const nextConfig = {
  async headers() {
    const publicHtmlHeaders = [];
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      { source: "/about", headers: publicHtmlHeaders },
    ];
  },
};
export default nextConfig;
`,
    );
    writeFileSync(
      join(dir, "vercel.json"),
      JSON.stringify({
        headers: [
          { source: "/(about)(/.*)?", headers: [{ key: "Vary", value: "Accept" }] },
          {
            source: "/.well-known/apple-app-site-association",
            headers: [
              { key: "Content-Type", value: "application/json" },
              { key: "X-Content-Type-Options", value: "nosniff" },
            ],
          },
        ],
      }),
    );
    writeFileSync(
      join(dir, "public/.well-known/apple-app-site-association"),
      JSON.stringify({ applinks: { details: [{ appIDs: ["BAD_ID"], components: [] }] }, appclips: { apps: [] } }),
    );

    const assets = checkPublicAssetRefs(dir);
    assert.equal(assets.ok, false);
    assert.ok(assets.errors.some((e) => e.includes("/assets/editorial/does-not-exist.webp")));

    const parity = checkRouteHeaderParity(dir);
    assert.equal(parity.ok, false);
    assert.ok(parity.errors.some((e) => e.includes("/unmapped") && e.includes("next.config.ts")));
    assert.ok(parity.errors.some((e) => e.includes("/unmapped") && e.includes("vercel.json")));
    assert.ok(parity.errors.some((e) => e.includes("malformed appID")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("every sitemap.ts URL is unique, allowed by robots.ts, non-redirected, cacheable across proxy/next/vercel, and backed by markdownFor()", async () => {
  const entries = sitemapMod.default();
  const robots = robotsMod.default();
  const disallow = robots.rules[0]?.disallow ?? [];
  const redirects = await nextConfigMod.default.redirects();
  const nextHeaders = await nextConfigMod.default.headers();
  const vercelConfig = JSON.parse(readFileSync(join(repoRoot, "vercel.json"), "utf8"));
  const vercelVaryRules = vercelConfig.headers
    .filter((rule) => rule.headers.some((h) => h.key === "Vary" && /\bAccept\b/.test(h.value)))
    .map((rule) => new RegExp(`^${rule.source}$`));

  assert.ok(entries.length >= 400, `expected >= 400 sitemap entries, got ${entries.length}`);

  const seen = new Set();
  for (const entry of entries) {
    assert.equal(seen.has(entry.url), false, `duplicate sitemap URL: ${entry.url}`);
    seen.add(entry.url);

    const parsed = new URL(entry.url);
    assert.equal(parsed.origin, "https://savvy.jeezlabs.io", `unexpected origin in sitemap: ${entry.url}`);
    const pathname = parsed.pathname;

    assert.equal(
      disallow.some((prefix) => pathname.startsWith(prefix)),
      false,
      `sitemap URL ${pathname} is disallowed by robots.ts`,
    );
    assert.equal(
      redirects.some((rule) => !rule.has && rule.source === pathname),
      false,
      `sitemap URL ${pathname} is shadowed by an unconditional redirect in next.config.ts`,
    );
    assert.equal(
      proxyMod.isPublicCacheableHtmlPath(pathname),
      true,
      `sitemap URL ${pathname} is not marked cacheable in proxy.ts`,
    );
    assert.equal(
      matchesNextHeader(nextHeaders, pathname),
      true,
      `sitemap URL ${pathname} is missing publicHtmlHeaders in next.config.ts`,
    );
    assert.equal(
      vercelVaryRules.some((re) => re.test(pathname)),
      true,
      `sitemap URL ${pathname} is missing Vary: Accept rule in vercel.json`,
    );

    const md = markdownMod.markdownFor(pathname);
    assert.ok(
      typeof md === "string" && md.trim().length > 50,
      `sitemap URL ${pathname} returned empty/null markdown from markdownFor()`,
    );
  }
});

test("retired /planner redirects 301 permanently into /explore?tab=planner before /:path+/ and is absent from sitemap & standalone handlers", async () => {
  assert.equal(existsSync(join(repoRoot, "app/planner/route.ts")), false);
  assert.equal(existsSync(join(repoRoot, "public/trips/index.html")), false);

  const redirects = await nextConfigMod.default.redirects();
  const slashIdx = redirects.findIndex((r) => r.source === "/:path+/");
  assert.ok(slashIdx > 0, "next.config.ts must keep /:path+/ trailing-slash rule");

  for (const [source, destination] of [
    ["/planner", "/explore?tab=planner"],
    ["/planner/", "/explore?tab=planner"],
    ["/planner.md", "/explore.md"],
    ["/trips/index.html", "/explore?tab=planner"],
  ]) {
    const idx = redirects.findIndex(
      (r) => r.source === source && r.destination === destination && r.statusCode === 301,
    );
    assert.ok(idx !== -1, `next.config.ts missing strict 301 redirect ${source} -> ${destination}`);
    assert.ok(idx < slashIdx, `redirect ${source} must appear before /:path+/ to avoid 308->301 double-hop`);
  }

  const sitemapUrls = sitemapMod.default().map((e) => new URL(e.url).pathname);
  assert.equal(sitemapUrls.includes("/planner"), false, "sitemap must not include redirecting /planner");
  assert.equal(proxyMod.isPublicCacheableHtmlPath("/planner"), false, "proxy.ts must not mark /planner cacheable");

  // Negotiated Markdown fallback for /planner delegates cleanly to /explore
  const plannerMd = markdownMod.markdownFor("/planner");
  assert.equal(plannerMd, markdownMod.markdownFor("/explore"));

  // Negative probe: checkRetiredPlannerContracts catches re-introduced /planner files, misordered redirects, and stale headers
  const dir = mkdtempSync(join(tmpdir(), "savvy-retired-planner-"));
  try {
    mkdirSync(join(dir, "app/planner"), { recursive: true });
    mkdirSync(join(dir, "public/trips"), { recursive: true });
    writeFileSync(join(dir, "app/planner/route.ts"), "export function GET() { return new Response('old'); }\n");
    writeFileSync(join(dir, "public/trips/index.html"), "<!doctype html><title>old</title>\n");
    writeFileSync(
      join(dir, "next.config.ts"),
      `const nextConfig = {
  async redirects() {
    return [
      { source: "/:path+/", destination: "/:path+", permanent: true },
      { source: "/planner", destination: "/explore?tab=planner", statusCode: 301 },
    ];
  },
  async headers() {
    return [{ source: "/planner", headers: publicHtmlHeaders }];
  },
};
`,
    );
    writeFileSync(
      join(dir, "proxy.ts"),
      `export function isPublicCacheableHtmlPath(path: string): boolean {
  return ["/about", "/planner"].includes(path);
}
`,
    );

    const probe = checkRetiredPlannerContracts(dir);
    assert.equal(probe.ok, false);
    assert.ok(probe.errors.some((e) => e.includes("app/planner/route.ts")));
    assert.ok(probe.errors.some((e) => e.includes("public/trips/index.html")));
    assert.ok(probe.errors.some((e) => e.includes('"/planner"') && e.includes("before \"/:path+/\"")));
    assert.ok(probe.errors.some((e) => e.includes('"/planner/"')));
    assert.ok(probe.errors.some((e) => e.includes('"/planner.md"')));
    assert.ok(probe.errors.some((e) => e.includes('"/trips/index.html"')));
    assert.ok(probe.errors.some((e) => e.includes("publicHtmlHeaders")));
    assert.ok(probe.errors.some((e) => e.includes("proxy.ts")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("every internal page and Markdown URL in /llms.txt and /llms-full.txt resolves cleanly (zero dead links)", () => {
  const llmsCombined = `${markdownMod.getLlmsText()}\n${markdownMod.getLlmsFullText()}`;
  const STATIC_OR_API_ALLOWLIST = new Set([
    "/openapi.json",
    "/sitemap.xml",
    "/llms.txt",
    "/llms-full.txt",
    "/trips/library.json",
    "/robots.txt",
  ]);
  const rawMatches = [...llmsCombined.matchAll(/https:\/\/savvy\.jeezlabs\.io(\/[^\s)\]`"'>]+)/g)].map((m) =>
    m[1].replace(/[.,;:]+$/, ""),
  );
  const uniquePaths = [...new Set(rawMatches)];
  assert.ok(uniquePaths.length >= 100, `expected >= 100 internal URLs in llms indexes, got ${uniquePaths.length}`);

  const dead = [];
  for (const p of uniquePaths) {
    if (p.startsWith("/api/") || p.includes("<") || p.includes("{") || STATIC_OR_API_ALLOWLIST.has(p)) {
      continue;
    }
    if (/\.(png|jpg|jpeg|webp|svg|css|js|json)$/i.test(p)) {
      const assetPath = join(repoRoot, "public", p);
      if (!existsSync(assetPath)) dead.push(`missing asset ${p}`);
      continue;
    }
    const canonical = p.endsWith(".md") ? (p === "/index.md" ? "/" : p.slice(0, -3)) : p;
    const md = markdownMod.markdownFor(canonical);
    if (typeof md !== "string" || md.trim().length < 50) {
      dead.push(`dead llms link ${p} (canonical ${canonical})`);
    }
  }
  assert.deepEqual(dead, [], `dead internal links found in llms.txt / llms-full.txt:\n${dead.join("\n")}`);
});

test("checkContentInternalLinks catches dangling metro, line-hub, and enOnly zh-tw travel links", async () => {
  const { checkContentInternalLinks } = await import("../../scripts/check-route-contracts.mjs");
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "savvy-content-links-"));
  try {
    mkdirSync(join(dir, "app/metro"), { recursive: true });
    mkdirSync(join(dir, "content/travel"), { recursive: true });
    writeFileSync(
      join(dir, "app/metro/metro.public.json"),
      JSON.stringify({ foodStations: [{ slug: "dongmen" }], shanghaiFoodStations: [] }),
    );
    writeFileSync(
      join(dir, "content/travel/en-only-sample.json"),
      JSON.stringify({ slug: "en-only-sample", enOnly: true, en: { title: "EN only" } }),
    );
    writeFileSync(
      join(dir, "content/travel/broken-sample.json"),
      JSON.stringify({
        slug: "broken-sample",
        en: {
          title: "Broken",
          links: [
            "https://savvy.jeezlabs.io/en/metro/dongmen",
            "https://savvy.jeezlabs.io/en/metro/nonexistent-stop",
            "https://savvy.jeezlabs.io/en/metro/lines/red-line",
            "https://savvy.jeezlabs.io/en/metro/lines/purple-line",
            "https://savvy.jeezlabs.io/zh-tw/travel/en-only-sample",
            "https://savvy.jeezlabs.io/en/travel/missing-guide",
          ],
        },
      }),
    );
    // Without app/en/metro/lines/[line]/page.tsx, even red-line must fail
    const resWithoutRoute = checkContentInternalLinks(dir);
    assert.equal(resWithoutRoute.ok, false);
    assert.equal(resWithoutRoute.errors.length, 5, `expected 5 violations without line route, got:\n${resWithoutRoute.errors.join("\n")}`);
    assert.ok(resWithoutRoute.errors.some((e) => e.includes("/en/metro/lines/red-line")));

    // Once the implemented line-hub route exists, red-line passes while purple-line still fails
    mkdirSync(join(dir, "app/en/metro/lines/[line]"), { recursive: true });
    writeFileSync(join(dir, "app/en/metro/lines/[line]/page.tsx"), "export default function Page() { return null; }\n");
    const res = checkContentInternalLinks(dir);
    assert.equal(res.ok, false);
    assert.equal(res.errors.length, 4, `expected 4 violations with line route, got:\n${res.errors.join("\n")}`);
    assert.ok(res.errors.some((e) => e.includes("nonexistent-stop")));
    assert.ok(res.errors.some((e) => e.includes("purple-line")));
    assert.ok(res.errors.some((e) => e.includes("en-only-sample")));
    assert.ok(res.errors.some((e) => e.includes("missing-guide")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("checkRetiredPlannerLinks & checkPlannerDataContracts pass live and catch stray /planner hrefs, missing Pocket City files, and dangling planner guideUrls", () => {
  const liveLinks = checkRetiredPlannerLinks(repoRoot);
  assert.equal(liveLinks.ok, true, `stray /planner links found:\n${liveLinks.errors.join("\n")}`);

  const livePlannerData = checkPlannerDataContracts(repoRoot);
  assert.equal(
    livePlannerData.ok,
    true,
    `planner-data contract violations:\n${livePlannerData.errors.join("\n")}`,
  );
  assert.ok(livePlannerData.guidesChecked >= 15, `expected >= 15 planner guideUrls, got ${livePlannerData.guidesChecked}`);
  assert.ok(livePlannerData.scenesChecked >= 9, `expected >= 9 pocket-city scenes, got ${livePlannerData.scenesChecked}`);

  const dir = mkdtempSync(join(tmpdir(), "savvy-planner-contracts-"));
  try {
    mkdirSync(join(dir, "app/explore"), { recursive: true });
    mkdirSync(join(dir, "app/metro"), { recursive: true });
    mkdirSync(join(dir, "content/travel"), { recursive: true });
    mkdirSync(join(dir, "public/landing"), { recursive: true });
    mkdirSync(join(dir, "public/trips/pocket-city/Shanghai"), { recursive: true });

    writeFileSync(join(dir, "app/explore/BadLink.tsx"), '<a href="/planner#app">Old</a>\n');
    writeFileSync(join(dir, "public/landing/index.html"), '<a href="/planner">Open</a>\n');
    writeFileSync(
      join(dir, "app/metro/metro.public.json"),
      JSON.stringify({ foodStations: [{ slug: "dongmen" }], shanghaiFoodStations: [] }),
    );
    writeFileSync(
      join(dir, "content/travel/en-only-guide.json"),
      JSON.stringify({ slug: "en-only-guide", enOnly: true, en: { title: "EN" } }),
    );
    writeFileSync(join(dir, "public/trips/pocket-city/Shanghai/index.html"), "<!doctype html>\n");
    writeFileSync(
      join(dir, "app/explore/planner-data.ts"),
      `const POCKET_CITY_SCENES: ReadonlyMap<string, string> = new Map([
  ["上海", "Shanghai"],
  ["火星", "Mars"],
]);
const POCKET_CITY_STILLS = new Set(["Shanghai"]);
export const PLANNER_SEED_PLACES = [
  { guideUrl: "/zh-tw/travel/en-only-guide" },
  { guideUrl: "/metro/nonexistent-station" },
  { guideUrl: "/explore/atlantis" },
  { guideUrl: "/planner" },
];
`,
    );

    const linkProbe = checkRetiredPlannerLinks(dir);
    assert.equal(linkProbe.ok, false);
    assert.ok(linkProbe.errors.some((e) => e.includes("app/explore/BadLink.tsx:1:") && e.includes("/planner#app")));
    assert.ok(linkProbe.errors.some((e) => e.includes("public/landing/index.html:1:") && e.includes("/planner")));

    const dataProbe = checkPlannerDataContracts(dir);
    assert.equal(dataProbe.ok, false);
    assert.ok(dataProbe.errors.some((e) => e.includes("pocket-city/Mars/index.html")));
    assert.ok(dataProbe.errors.some((e) => e.includes("pocket-city/Shanghai/still.png")));
    assert.ok(dataProbe.errors.some((e) => e.includes("enOnly guide")));
    assert.ok(dataProbe.errors.some((e) => e.includes("nonexistent-station")));
    assert.ok(dataProbe.errors.some((e) => e.includes("atlantis")));
    assert.ok(dataProbe.errors.some((e) => e.includes("retired /planner guideUrl")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Option A App-Router coverage, root / parity, sitemap/markdown coverage, and homepage bundle-isolation gates", () => {
  const liveCoverage = checkAppRouterCoverage(repoRoot);
  assert.equal(liveCoverage.ok, true, `App Router coverage drift:\n${liveCoverage.errors.join("\n")}`);
  assert.ok(liveCoverage.staticRoutesChecked >= 25, `expected >= 25 static App Router routes, got ${liveCoverage.staticRoutesChecked}`);

  const liveIsolation = checkHomepageBundleIsolation(repoRoot);
  assert.equal(liveIsolation.ok, true, `Homepage bundle boundary violation:\n${liveIsolation.errors.join("\n")}`);
  assert.ok(liveIsolation.filesChecked >= 5, `expected >= 5 checked homepage files, got ${liveIsolation.filesChecked}`);

  // Canonical Option A homepages exist in sitemap.ts while /app duplicates are excluded; all 10 return non-empty markdownFor()
  const sitemapPathnames = new Set(sitemapMod.default().map((e) => new URL(e.url).pathname));
  for (const route of OPTION_A_REQUIRED_ROUTES) {
    const isDuplicateAppRoute = route === "/app" || route.endsWith("/app");
    assert.equal(
      sitemapPathnames.has(route),
      !isDuplicateAppRoute,
      isDuplicateAppRoute
        ? `sitemap.ts must exclude canonicalized duplicate Option A route ${route}`
        : `sitemap.ts missing Option A route ${route}`,
    );
    const md = markdownMod.markdownFor(route);
    assert.ok(typeof md === "string" && md.trim().length > 100, `markdownFor(${route}) returned empty/short markdown`);
  }

  // Synthetic negative probes for App-Router coverage (missing /en in proxy & /app in vercel) and homepage bundle isolation
  const dir = mkdtempSync(join(tmpdir(), "savvy-option-a-gates-"));
  try {
    for (const route of OPTION_A_REQUIRED_ROUTES) {
      const pageDir = route === "/" ? join(dir, "app") : join(dir, "app", route.slice(1));
      mkdirSync(pageDir, { recursive: true });
      writeFileSync(join(pageDir, "page.tsx"), "export default function Page() { return null; }\n");
    }
    mkdirSync(join(dir, "app/components"), { recursive: true });
    writeFileSync(
      join(dir, "app/page.tsx"),
      'import { Helper } from "./components/Helper";\nexport default function Home() { return <Helper />; }\n',
    );
    writeFileSync(
      join(dir, "app/components/Helper.tsx"),
      'import { ExploreClient } from "../explore/ExploreClient";\nimport { ExploreHomeView } from "./ExploreHomeView";\nexport const Helper = [ExploreClient, ExploreHomeView];\n',
    );
    writeFileSync(
      join(dir, "app/app/page.tsx"),
      'import { getCuratedHomeData } from "../../lib/home-curated";\nexport default function App() { return getCuratedHomeData("zh-Hant") ? null : null; }\n',
    );
    writeFileSync(
      join(dir, "proxy.ts"),
      `export function isPublicCacheableHtmlPath(path: string): boolean {
  return path === "/" || path === "/app" || path.startsWith("/en/") || path === "/zh-cn" || path.startsWith("/zh-cn/") || path === "/ja" || path.startsWith("/ja/") || path === "/ko" || path.startsWith("/ko/");
}
`,
    );
    writeFileSync(
      join(dir, "next.config.ts"),
      `const nextConfig = {
  async headers() {
    const publicHtmlHeaders = [];
    return [
      { source: "/", headers: publicHtmlHeaders },
      { source: "/app", headers: publicHtmlHeaders },
      { source: "/zh-cn/:path*", headers: publicHtmlHeaders },
      { source: "/en/:path*", headers: publicHtmlHeaders },
      { source: "/ja/:path*", headers: publicHtmlHeaders },
      { source: "/ko/:path*", headers: publicHtmlHeaders },
    ];
  },
};
export default nextConfig;
`,
    );
    writeFileSync(
      join(dir, "vercel.json"),
      JSON.stringify({
        headers: [
          { source: "/", headers: [{ key: "Vary", value: "Accept" }] },
          { source: "/(zh-cn|en|ja|ko)(/.*)?", headers: [{ key: "Vary", value: "Accept" }] },
        ],
      }),
    );

    const covProbe = checkAppRouterCoverage(dir);
    assert.equal(covProbe.ok, false);
    assert.ok(covProbe.errors.some((e) => e.includes("/en ") && e.includes("proxy.ts")));
    assert.ok(covProbe.errors.some((e) => e.includes("/app ") && e.includes("vercel.json")));

    const isoProbe = checkHomepageBundleIsolation(dir);
    assert.equal(isoProbe.ok, false);
    assert.ok(isoProbe.errors.some((e) => e.includes("Helper.tsx") && e.includes("ExploreClient")));
    assert.ok(isoProbe.errors.some((e) => e.includes("Helper.tsx") && e.includes("ExploreHomeView")));
    assert.ok(isoProbe.errors.some((e) => e.includes("app/app/page.tsx") && e.includes("lib/home-curated")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("resolveLegacyWorkspaceRedirect preserves locale, query params, and screenshot bypass across all 5 locales on / and /app", async () => {
  const { resolveLegacyWorkspaceRedirect } = await import("../../lib/home-routing.mjs");

  const localePaths = [
    ["/", null],
    ["/app", null],
    ["/zh-cn", "zh-Hans"],
    ["/zh-cn/app", "zh-Hans"],
    ["/en", "en"],
    ["/en/app", "en"],
    ["/ja", "ja"],
    ["/ja/app", "ja"],
    ["/ko", "ko"],
    ["/ko/app", "ko"],
  ];
  const legacyHashes = ["#trips", "#new-trip", "#trip/tokyo-weekend", "#collection", "#atlas", "#journey", "#TRIPS?from=old"];

  for (const [pathname, expectedLang] of localePaths) {
    for (const hash of legacyHashes) {
      const target = resolveLegacyWorkspaceRedirect(pathname, "?utm_source=threads", hash);
      assert.ok(target, `expected redirect for ${pathname}${hash}`);
      const url = new URL(target, "https://savvy.jeezlabs.io");
      assert.equal(url.pathname, "/explore");
      assert.equal(url.searchParams.get("tab"), "planner");
      assert.equal(url.searchParams.get("utm_source"), "threads");
      assert.equal(url.searchParams.get("lang"), expectedLang, `locale drift for ${pathname}${hash}`);
      assert.equal(url.hash, hash);

      // ?screenshot=1 must bypass redirect
      assert.equal(resolveLegacyWorkspaceRedirect(pathname, "?screenshot=1", hash), null);

      // Explicit ?lang= wins over pathname locale
      const explicitTarget = resolveLegacyWorkspaceRedirect(pathname, "?lang=ja", hash);
      assert.equal(new URL(explicitTarget, "https://savvy.jeezlabs.io").searchParams.get("lang"), "ja");
    }

    // Non-legacy hashes must never redirect
    for (const ignored of ["", "#app", "#faq", "#features", "#trip/"]) {
      assert.equal(resolveLegacyWorkspaceRedirect(pathname, "", ignored), null, `unexpected redirect for ${pathname}${ignored}`);
    }
  }
});

test("verify-evidence.mjs DEFAULT_ROUTES match live non-redirecting sitemap routes and validateJsonLdBlocks rejects bad JSON-LD", async () => {
  const { DEFAULT_ROUTES, validateJsonLdBlocks } = await import("../../scripts/verify-evidence.mjs");
  const sitemapPathnames = new Set(sitemapMod.default().map((e) => new URL(e.url).pathname));
  const redirects = await nextConfigMod.default.redirects();

  assert.ok(DEFAULT_ROUTES.includes("/"));
  assert.ok(DEFAULT_ROUTES.includes("/app"));
  assert.ok(DEFAULT_ROUTES.includes("/explore"));
  assert.ok(DEFAULT_ROUTES.includes("/metro"));
  assert.equal(DEFAULT_ROUTES.includes("/zh-tw"), false, "redirecting /zh-tw must not be in DEFAULT_ROUTES");

  for (const route of DEFAULT_ROUTES) {
    const isDuplicateAppRoute = route === "/app" || route.endsWith("/app");
    assert.equal(
      sitemapPathnames.has(route),
      !isDuplicateAppRoute,
      isDuplicateAppRoute
        ? `DEFAULT_ROUTES duplicate ${route} must be excluded from sitemap.ts`
        : `DEFAULT_ROUTES entry ${route} missing from sitemap.ts`,
    );
    assert.equal(
      redirects.some((r) => !r.has && r.source === route),
      false,
      `DEFAULT_ROUTES entry ${route} must not be shadowed by a redirect`,
    );
  }

  assert.equal(validateJsonLdBlocks(['{"@context":"https://schema.org","@type":"WebSite"}']).ok, true);
  assert.equal(validateJsonLdBlocks(['{"@context":"https://schema.org","@graph":[{"@type":"Organization"}]}']).ok, true);
  assert.equal(validateJsonLdBlocks([]).ok, false);
  assert.equal(validateJsonLdBlocks(["{not valid json"]).ok, false);
  assert.equal(validateJsonLdBlocks(['{"foo":"bar"}']).ok, false);
});
