import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGIN = "https://savvy.jeezlabs.io";
globalThis.__dirname = repoRoot;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/navigation" || specifier === "next/dynamic" || specifier === "next/server") {
      return nextResolve(`${specifier}.js`, context);
    }
    let base = null;
    if (specifier.startsWith("@/")) base = resolve(repoRoot, specifier.slice(2));
    else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (base && !existsSync(base)) {
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        if (existsSync(base + ext)) return { url: pathToFileURL(base + ext).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith("file:")) {
      const filePath = fileURLToPath(url);
      if (filePath.endsWith(".json")) return { format: "json", source: readFileSync(filePath, "utf8"), shortCircuit: true };
      if (filePath.endsWith(".css")) return { format: "module", source: "export default {};", shortCircuit: true };
      if (filePath.endsWith(".tsx") && !filePath.includes("/node_modules/")) {
        const transpiled = ts.transpileModule(readFileSync(filePath, "utf8"), {
          fileName: filePath,
          compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
        });
        return { format: "module", source: transpiled.outputText, shortCircuit: true };
      }
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = await import("next/server");
const redirectsMod = await import("../../lib/canonical-redirects.mjs");
const nextConfigMod = await import("../../next.config.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const proxyMod = await import("../../proxy.ts");
const markdownMod = await import("../../lib/markdown.ts");
const metroMod = await import("../../lib/metro.ts");
const networkMod = await import("../../lib/metro-lines-network.mjs");
const editorialMod = await import("../../lib/metro-editorial.ts");
const zhLinesMod = await import("../../lib/metro-lines-zh.ts");
const travelContent = await import("../../app/zh-tw/travel/content.ts");
const locMetroMod = await import("../../app/components/LocalizedMetroViews.tsx");
const locGuidesMod = await import("../../app/components/LocalizedGuidesViews.tsx");
const zhLinePageMod = await import("../../app/metro/lines/[line]/page.tsx");
const enLinePageMod = await import("../../app/en/metro/lines/[line]/page.tsx");

const makeReq = (path, accept = "*/*") => new NextRequest(`${ORIGIN}${path}`, { headers: { Accept: accept } });

test("P1 Task 1: stationSlug repair, 6 three-URL-one-station 301s, Shanghai/stub post 301s, zero loops, and featuredGuide safety", async () => {
  for (const [file, station] of [["taipei-mrt-zhongshan.json", "zhongshan"], ["taipei-mrt-jiangzicui.json", "jiangzicui"], ["taipei-mrt-jingmei.json", "jingmei"]]) {
    assert.equal(JSON.parse(readFileSync(resolve(repoRoot, "content/travel", file), "utf8")).stationSlug, station);
  }
  for (const [station, expectedSlug] of [
    ["zhongshan", "taipei-mrt-zhongshan"], ["jiangzicui", "taipei-jiangzicui-food"], ["jingmei", "taipei-jingmei-food"],
    ["taipei-bridge", "taipei-mrt-taipei-bridge"], ["songjiang-nanjing", "taipei-mrt-songjiang-nanjing"],
    ["technology-building", "taipei-mrt-tech-building"], ["xingtian-temple", "taipei-mrt-xingtian-temple"], ["dingxi", "taipei-dingxi-food"],
  ]) {
    const featured = travelContent.getFeaturedTravelGuideForStation(station);
    assert.equal(featured?.slug, expectedSlug, `station ${station} featuredGuide mismatch`);
    assert.equal(Object.hasOwn(redirectsMod.DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, featured.slug), false);
  }

  const sitemapSet = new Set(sitemapMod.default().map((e) => new URL(e.url).pathname));
  const bySource = new Map((await nextConfigMod.default.redirects()).map((r) => [r.source, r]));

  for (const [dupSlug, expectedDest] of [
    ["taipei-bridge-food", "/metro/taipei-bridge"], ["taipei-songjiang-nanjing-food", "/metro/songjiang-nanjing"],
    ["taipei-technology-building-food", "/metro/technology-building"], ["taipei-xingtiangong-food", "/metro/xingtian-temple"],
    ["taipei-mrt-jiangzicui", "/metro/jiangzicui"], ["taipei-mrt-jingmei", "/metro/jingmei"],
  ]) {
    assert.equal(redirectsMod.resolveCanonicalRedirectPath(`/zh-tw/travel/${dupSlug}`), expectedDest);
    assert.equal(redirectsMod.resolveCanonicalRedirectPath(`/zh-cn/travel/${dupSlug}`), expectedDest);
    assert.equal(bySource.get(`/zh-tw/travel/${dupSlug}`)?.destination, expectedDest);
    assert.equal(sitemapSet.has(`/zh-tw/travel/${dupSlug}`), false);
    assert.equal(sitemapSet.has(expectedDest), true);
    assert.equal(redirectsMod.resolveCanonicalRedirectPath(expectedDest), null);
    assert.equal(proxyMod.proxy(makeReq(`/zh-tw/travel/${dupSlug}.md`)).status, 301);
  }
  for (const [postSlug, expectedDest] of [
    ["shanghai-peoples-square-food-guide", "/metro/shanghai-nanjing-west-road"],
    ["shanghai-east-nanjing-road-bund-food-guide", "/metro/shanghai-yuyuan"],
    ["shanghai-west-nanjing-road-food-guide", "/metro/shanghai-nanjing-west-road"],
    ["shanghai-crab-roe-noodles-serving-notes", "/zh-tw/posts/shanghai-crab-roe-noodles-top-4"],
  ]) {
    assert.equal(redirectsMod.resolveCanonicalRedirectPath(`/zh-tw/posts/${postSlug}`), expectedDest);
    assert.equal(bySource.get(`/zh-tw/posts/${postSlug}`)?.destination, expectedDest);
    assert.equal(sitemapSet.has(`/zh-tw/posts/${postSlug}`), false);
    assert.equal(sitemapSet.has(expectedDest), true);
    assert.equal(redirectsMod.resolveCanonicalRedirectPath(expectedDest), null);
  }
});

test("P1 Task 2: Taiwan /zh-cn/metro/* noindex + canonical + hreflang cleanup, Shanghai /zh-cn/metro/* kept, empty /ja & /ko guides noindex, static layout Bing tag", () => {
  const metroSitemap = new Set(sitemapMod.getMetroSitemapEntries().map((e) => new URL(e.url).pathname));
  const coreSitemap = new Set(sitemapMod.getCoreSitemapEntries().map((e) => new URL(e.url).pathname));
  for (const st of metroMod.getFoodStations()) {
    assert.equal(metroSitemap.has(`/zh-cn/metro/${st.slug}`), false);
    assert.equal(metroSitemap.has(`/ja/metro/${st.slug}`), true);
    assert.equal(metroSitemap.has(`/en/metro/${st.slug}`), true);
    const zhCnMeta = locMetroMod.getLocalizedMetroStationMetadata(st.slug, "zh-Hans");
    assert.deepEqual(zhCnMeta.robots, { index: false, follow: true });
    assert.equal(zhCnMeta.alternates?.canonical, `${ORIGIN}/metro/${st.slug}`);
    assert.equal(zhCnMeta.alternates?.languages?.["zh-Hans"], undefined);
  }
  for (const st of metroMod.getShanghaiFoodStations()) {
    assert.equal(metroSitemap.has(`/zh-cn/metro/${st.slug}`), true);
    const shMeta = locMetroMod.getLocalizedMetroStationMetadata(st.slug, "zh-Hans");
    assert.equal(shMeta.robots, undefined);
    assert.equal(shMeta.alternates?.canonical, `${ORIGIN}/zh-cn/metro/${st.slug}`);
    assert.equal(shMeta.alternates?.languages?.["zh-Hans"], `${ORIGIN}/zh-cn/metro/${st.slug}`);
  }
  for (const loc of ["ja", "ko"]) {
    assert.equal(coreSitemap.has(`/${loc}/guides`), false);
    const gMeta = locGuidesMod.getLocalizedGuidesIndexMetadata(loc);
    assert.deepEqual(gMeta.robots, { index: false, follow: true });
    assert.equal(gMeta.alternates?.languages?.ja, undefined);
    assert.equal(gMeta.alternates?.languages?.ko, undefined);
  }
  assert.equal(coreSitemap.has("/zh-cn/guides"), true);
  assert.equal(locGuidesMod.getLocalizedGuidesIndexMetadata("zh-Hans").robots, undefined);
  const layoutSrc = readFileSync(resolve(repoRoot, "app/layout.tsx"), "utf8");
  assert.doesNotMatch(layoutSrc, /\bheaders\s*\(/);
  assert.match(layoutSrc, /NEXT_PUBLIC_BING_SITE_VERIFICATION/);
  assert.match(layoutSrc, /msvalidate\.01/);
});

test("P1 Task 3: 6 zh-TW MRT Line Pillar pages, 16/16 egg-yolk spotlights, JSON-LD, bidirectional hreflang, .md mirrors, yellow-line 301, and adversarial slug rejection", async () => {
  const taipeiStations = metroMod.getFoodStations();
  const metroSitemap = new Set(sitemapMod.getMetroSitemapEntries().map((e) => e.url));
  const spotlightUnion = new Set();
  for (const line of networkMod.TAIPEI_LINES) {
    const zhPath = `/metro/lines/${line.slug}`;
    assert.equal(metroSitemap.has(`${ORIGIN}${zhPath}`), true);
    const [zhMeta, enMeta] = await Promise.all([
      zhLinePageMod.generateMetadata({ params: Promise.resolve({ line: line.slug }) }),
      enLinePageMod.generateMetadata({ params: Promise.resolve({ line: line.slug }) }),
    ]);
    assert.match(String(zhMeta.title), new RegExp(`^2027 ${line.name}美食攻略`));
    assert.deepEqual(zhMeta.alternates?.languages, enMeta.alternates?.languages);
    assert.equal(enMeta.alternates?.languages?.["zh-TW"], `${ORIGIN}${zhPath}`);
    const data = editorialMod.getTaipeiLineHubData(line, taipeiStations);
    for (const s of zhLinesMod.getZhLineSpotlightStops(data)) spotlightUnion.add(s.station.slug);
    for (const g of zhLinesMod.relatedZhTravelGuidesForLine(line.code, data.covered)) {
      assert.equal(Object.hasOwn(redirectsMod.DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, g.slug), false);
    }
    const schema = zhLinesMod.zhLineHubSchema({
      origin: ORIGIN, line, title: zhLinesMod.zhLineHubTitle(line),
      description: zhLinesMod.zhLineHubDescription(line, data), entries: data.covered, faqs: zhLinesMod.zhLineHubFaq(line, data),
    });
    const types = new Set(schema["@graph"].map((n) => n["@type"]));
    for (const t of ["CollectionPage", "ItemList", "BreadcrumbList", "FAQPage"]) assert.equal(types.has(t), true);
    const md = markdownMod.markdownFor(zhPath);
    assert.ok(md && md.startsWith(`# ${zhLinesMod.zhLineHubTitle(line)}`));
    assert.equal(proxyMod.proxy(makeReq(`${zhPath}.md`)).status, 200);
    assert.equal(proxyMod.isPublicCacheableHtmlPath(zhPath), true);
  }
  for (const eggYolk of zhLinesMod.CORE_EGG_YOLK_STATION_SLUGS) assert.equal(spotlightUnion.has(eggYolk), true);
  for (const bad of ["", "__proto__", "constructor", "purple-line", "red-line/extra"]) {
    assert.equal(zhLinesMod.zhTaipeiLineHubPath(bad), null);
    assert.equal(markdownMod.markdownFor(`/metro/lines/${bad}`), null);
  }
  assert.equal(redirectsMod.resolveCanonicalRedirectPath("/metro/lines/yellow-line"), "/metro/lines/circular-line");
  assert.equal(proxyMod.proxy(makeReq("/metro/lines/yellow-line.md")).status, 301);
  assert.match(readFileSync(resolve(repoRoot, "app/metro/page.tsx"), "utf8"), /\/metro\/lines\/\$\{line\.slug\}/);
});
