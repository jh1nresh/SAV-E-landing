import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGIN = "https://savvy.jeezlabs.io";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (["next/navigation", "next/dynamic", "next/server"].includes(specifier)) return nextResolve(`${specifier}.js`, context);
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && specifier.endsWith(".css")) {
      return { url: "data:text/javascript,export default {};", shortCircuit: true };
    }
    const base = specifier.startsWith("@/")
      ? resolve(repoRoot, specifier.slice(2))
      : (specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")
        ? resolve(dirname(fileURLToPath(context.parentURL)), specifier)
        : null;
    if (base && !existsSync(base)) {
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        if (existsSync(base + ext)) return { url: pathToFileURL(base + ext).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith("file:")) {
      const fp = fileURLToPath(url);
      if (fp.endsWith(".json")) return { format: "json", source: readFileSync(fp, "utf8"), shortCircuit: true };
      if (fp.endsWith(".css")) return { format: "module", source: "export default {};", shortCircuit: true };
      if (fp.endsWith(".tsx") && !fp.includes("/node_modules/")) {
        const out = ts.transpileModule(readFileSync(fp, "utf8"), {
          fileName: fp,
          compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
        });
        return { format: "module", source: out.outputText, shortCircuit: true };
      }
    }
    return nextLoad(url, context);
  },
});

const [travelContent, travelViews, recentStripMod, landingMod, metroMod, exploreCitiesMod, socialPlacesMod, siteContentMod, infoPageMod, metroStationPageMod, exploreCityPageMod, exploreIndexPageMod] = await Promise.all([
  import("../../app/zh-tw/travel/content.ts"), import("../../app/components/TravelGuideViews.tsx"),
  import("../../app/components/RecentFoodMapsStrip.tsx"), import("../../app/landing/LandingClient.tsx"),
  import("../../lib/metro.ts"), import("../../lib/explore-cities.mjs"), import("../../lib/social-places.ts"),
  import("../../lib/site-content.ts"), import("../../app/InfoPage.tsx"), import("../../app/metro/[slug]/page.tsx"),
  import("../../app/explore/[city]/page.tsx"), import("../../app/explore/page.tsx"),
]);

const validStationSlugs = new Set([...metroMod.getFoodStations(), ...metroMod.getShanghaiFoodStations()].map((s) => s.slug));
const stubPlace = (name, localAddress) => ({
  name, nameEn: name, localName: name, localAddress, category: "小吃", categoryEn: "Snack",
  curation: "", curationEn: "", mapHref: "https://maps.google.com", mapLabel: "Map", mapLabelEn: "Map",
});

test("Task 1: TravelGuideViews closes hub-and-spoke loop (-> /metro/[stationSlug], -> /explore/[city], -> /place/[slug]) with zero 404s and O(1) lookup speed", () => {
  assert.equal(travelViews.resolveTravelGuideStationHub({ stationSlug: "nonexistent-station-xyz" }, "zh-Hant"), null);
  for (const city of ["巴黎", "倫敦", "羅馬", "巴塞隆納", "清邁", "富國島"]) assert.deepEqual(travelViews.resolveTravelGuideCityHubs({ city }, "zh-Hant"), []);
  assert.equal(travelViews.resolveStationHubHref("ximen", "zh-Hant"), "/metro/ximen");
  assert.equal(travelViews.resolveStationHubHref("ximen", "en"), "/en/metro/ximen");
  assert.equal(travelViews.resolveStationHubHref("ximen", "ja"), "/ja/metro/ximen");
  assert.equal(travelViews.resolveStationHubHref("ximen", "ko"), "/ko/metro/ximen");
  assert.equal(travelViews.resolveStationHubHref("ximen", "zh-Hans"), "/metro/ximen");
  assert.equal(travelViews.resolveStationHubHref("shanghai-jingan-temple", "zh-Hans"), "/zh-cn/metro/shanghai-jingan-temple");

  // Branch/road-conflict counterexample: Zhongshan Rd #31 matches svp_changhua_poi_ad455a04; Sanmin Rd #117 (different branch) rejects!
  const lukangHit = travelViews.resolveTravelPlaceSavvyId(stubPlace("老龍師肉包（中山店）", "彰化縣鹿港鎮中山路31號"), ["changhua"]);
  assert.equal(lukangHit, "svp_changhua_poi_ad455a04");
  assert.equal(travelViews.resolveTravelPlaceSavvyId(stubPlace("老龍師肉包（三民本店）", "彰化縣鹿港鎮三民路117號"), ["changhua"]), null);

  const collections = {
    "zh-Hant": travelContent.travelGuides, "zh-Hans": travelContent.zhCnTravelGuides,
    en: travelContent.enTravelGuides, ja: travelContent.jaTravelGuides, ko: travelContent.koTravelGuides,
  };
  let [stationHubCount, cityHubGuideCount, matchedPlaceLinks] = [0, 0, 0];
  const t0 = performance.now();
  for (const [locale, guides] of Object.entries(collections)) {
    for (const guide of guides) {
      const sh = travelViews.resolveTravelGuideStationHub(guide, locale);
      if (sh) { if (locale === "zh-Hant") stationHubCount += 1; assert.ok(validStationSlugs.has(sh.stationSlug)); }
      const chs = travelViews.resolveTravelGuideCityHubs(guide, locale);
      if (chs.length > 0 && locale === "zh-Hant") cityHubGuideCount += 1;
      for (const h of chs) assert.ok(exploreCitiesMod.EXPLORE_CITY_BY_ID.has(h.cityId) && socialPlacesMod.getSocialCityById(h.cityId) && h.href === `/explore/${h.cityId}`);
      const cityIds = chs.map((h) => h.cityId);
      for (const p of guide.places ?? []) {
        const id = travelViews.resolveTravelPlaceSavvyId(p, cityIds);
        if (id) { if (locale === "zh-Hant") matchedPlaceLinks += 1; assert.ok(socialPlacesMod.getVerifiedSocialPlaceBySlug(id)); }
      }
    }
  }
  assert.ok(stationHubCount >= 30 && cityHubGuideCount >= 110 && matchedPlaceLinks >= 80 && performance.now() - t0 < 150);

  const ximenHtml = renderToStaticMarkup(React.createElement(travelViews.TravelGuideView, { slug: "taipei-mrt-ximen", locale: "zh-Hant" }));
  assert.match(ximenHtml, /href="\/metro\/ximen"[^>]*>[^<]*西門[^<]*捷運美食總整理/);
  assert.match(ximenHtml, /href="\/explore\/taipei"[^>]*>[^<]*台北無業配美食地圖總覽/);
  assert.match(ximenHtml, /href="\/about#editor-jhin"/);

  const chiayiHtml = renderToStaticMarkup(React.createElement(travelViews.TravelGuideView, { slug: "chiayi-turkey-rice-top-6", locale: "zh-Hant" }));
  assert.match(chiayiHtml, /href="\/explore\/chiayi"[^>]*>[^<]*嘉義無業配美食地圖總覽/);
  assert.match(chiayiHtml, /href="\/place\/svp_chiayi_[^"]+"[^>]*>[^<]*菜單與必點評價 →/);
  const chiayiGraph = JSON.parse(chiayiHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
  assert.equal(chiayiGraph.find((n) => n["@type"] === "Article").author["@id"], `${ORIGIN}/about#editor-jhin`);
  assert.ok(chiayiGraph.find((n) => n["@type"] === "ItemList").itemListElement.some((el) => String(el.item?.url ?? "").startsWith(`${ORIGIN}/place/svp_chiayi_`)));
});

test("Task 2: Metro station & Explore city pages emit keyword-rich {storeName}菜單與必點評價 anchors (zero generic anchor regressions)", async () => {
  const ximenHtml = renderToStaticMarkup(await metroStationPageMod.default({ params: Promise.resolve({ slug: "ximen" }) }));
  assert.doesNotMatch(ximenHtml, />(?:無業配)?口碑詳情 →</);
  assert.match(ximenHtml, /href="\/about#editor-jhin"/);
  const metroAnchors = [...ximenHtml.matchAll(/<a\b[^>]*href="\/place\/svp_[^"]+"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  assert.ok(metroAnchors.length >= 1 && metroAnchors.every((t) => /.+菜單與必點評價 →$/.test(t)));

  const exploreZhHtml = renderToStaticMarkup(await exploreCityPageMod.default({ params: Promise.resolve({ city: "taipei" }), searchParams: Promise.resolve({}) }));
  assert.doesNotMatch(exploreZhHtml, />店家資訊\s*→</);
  const zhAnchors = [...exploreZhHtml.matchAll(/<a\b[^>]*class="explore-card__action-link"[^>]*href="\/place\/svp_[^"]+"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  assert.ok(zhAnchors.length >= 10 && zhAnchors.every((t) => /.+菜單與必點評價\s*→$/.test(t)));

  const exploreEnHtml = renderToStaticMarkup(await exploreCityPageMod.default({ params: Promise.resolve({ city: "taipei" }), searchParams: Promise.resolve({ lang: "en" }) }));
  assert.doesNotMatch(exploreEnHtml, />Place details\s*→</);
  const enAnchors = [...exploreEnHtml.matchAll(/<a\b[^>]*class="explore-card__action-link"[^>]*href="\/place\/svp_[^"]+"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  assert.ok(enAnchors.length >= 10 && enAnchors.every((t) => /.+\s+menu &(?:amp;)? reviews\s*→$/.test(t)));
});

test("Task 3: RecentFoodMapsStrip routes all 5 locales without 404s, LandingClient feeds Tier-1 MRT/city links, and /explore opens all 81 cities in SSR", async () => {
  const validTravelPaths = new Set([
    ...travelContent.travelGuides.map((g) => travelContent.travelPath(g.slug)),
    ...travelContent.zhCnTravelGuides.map((g) => travelContent.zhCnTravelPath(g.slug)),
    ...travelContent.enTravelGuides.map((g) => travelContent.enTravelPath(g.slug)),
    ...travelContent.jaTravelGuides.map((g) => travelContent.jaTravelPath(g.slug)),
    ...travelContent.koTravelGuides.map((g) => travelContent.koTravelPath(g.slug)),
  ]);
  for (const [locale, prefix] of [["zh-Hant", "/zh-tw/travel/"], ["zh-Hans", "/zh-cn/travel/"], ["en", "/en/travel/"], ["ja", "/ja/travel/"], ["ko", "/ko/travel/"]]) {
    const html = renderToStaticMarkup(React.createElement(recentStripMod.default, { locale, variant: "home", limit: 6 }));
    const hrefs = [...html.matchAll(/<a\b[^>]*class="rfm-card"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(hrefs.length, 6);
    for (const h of hrefs) assert.ok(validTravelPaths.has(h) && h.startsWith(prefix), `${locale}: ${h}`);
  }
  const untranslated = travelContent.travelGuides.find((g) => !g.en && !g.ja && !g.ko);
  for (const locale of ["en", "ja", "ko"]) {
    const fb = recentStripMod.resolveRecentTravelGuideForLocale(untranslated, locale);
    assert.ok(!fb.isLocalized && fb.href === `/zh-tw/travel/${untranslated.slug}` && validTravelPaths.has(fb.href));
  }

  const landingHtml = renderToStaticMarkup(React.createElement(landingMod.LandingClient, null));
  for (const href of ["/metro", "/shanghai", "/explore/taipei", "/metro/taipei-main-station", "/metro/ximen", "/metro/zhongshan", "/metro/dongmen", "/metro/daan", "/metro/gongguan", "/metro/taipei-city-hall", "/metro/shilin"]) {
    assert.ok(landingHtml.includes(`href="${href}"`), `missing ${href}`);
  }
  assert.doesNotMatch(landingHtml, /\/metro\/lines\//);

  const exploreHtml = renderToStaticMarkup(await exploreIndexPageMod.default({ searchParams: Promise.resolve({}) }));
  const details = [...exploreHtml.matchAll(/<details\b[^>]*class="explore-region-group"[^>]*>/g)].map((m) => m[0]);
  assert.ok(details.length === 7 && details.every((tag) => /\bopen\b/.test(tag)));
  assert.equal(new Set([...exploreHtml.matchAll(/class="explore-city-hubs__link"\s+href="(\/explore\/[^"]+)"/g)].map((m) => m[1])).size, 81);
});

test("Task 4: InfoPage & InfoPageClient render zh-Hant on SSR (zero English-flip), expose /about#editor-jhin in HTML & Schema.org, and preserve >=500-char trust pages", () => {
  assert.equal(infoPageMod.infoMetadata("about").title, "關於 Savvy");
  assert.equal(infoPageMod.infoMetadata("contact").title, "聯絡 Savvy");
  const aboutHtml = renderToStaticMarkup(React.createElement(infoPageMod.InfoPage, { name: "about" }));
  assert.match(aboutHtml, /<div lang="zh-Hant">[\s\S]*?<h1 class="h">關於 Savvy<\/h1>/);
  assert.doesNotMatch(aboutHtml, /<h1 class="h">About Savvy<\/h1>/);
  assert.match(aboutHtml, /<section[^>]*\bid="editor-jhin"[\s\S]*?Jhin · Savvy 編輯部/);
  const aboutGraph = JSON.parse(aboutHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
  assert.equal(aboutGraph.find((n) => n["@type"] === "Person")?.["@id"], `${ORIGIN}/about#editor-jhin`);
  const aboutPage = aboutGraph.find((n) => n["@type"] === "AboutPage");
  assert.ok(aboutPage.inLanguage === "zh-Hant" && aboutPage.accountablePerson?.["@id"] === `${ORIGIN}/about#editor-jhin`);

  const contactHtml = renderToStaticMarkup(React.createElement(infoPageMod.InfoPage, { name: "contact" }));
  assert.match(contactHtml, /<h1 class="h">聯絡 Savvy<\/h1>/);
  assert.ok(contactHtml.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, "").trim().length >= 550);
  for (const locale of ["en", "zh-Hant", "zh-Hans", "ja", "ko"]) assert.equal(siteContentMod.infoPagesByLang[locale].about.sections[3]?.id, "editor-jhin");
});
