import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGIN = "https://savvy.jeezlabs.io";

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

const { NextRequest } = await import("next/server");
const travelContent = await import("../../app/zh-tw/travel/content.ts");
const zhGuideContent = await import("../../app/zh-tw/guides/content.ts");
const enGuideContent = await import("../../app/en/guides/content.ts");
const zhCnGuideContent = await import("../../app/zh-cn/guides/content.ts");
const siteLang = await import("../../lib/site-lang.mjs");
const zhConvert = await import("../../lib/zh-convert.mjs");
const affiliatesCore = await import("../../lib/affiliates-core.mjs");
const placeSeo = await import("../../lib/place-seo.mjs");
const exploreSeo = await import("../../lib/explore-seo.mjs");
const socialPlaces = await import("../../lib/social-places.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const markdownMod = await import("../../lib/markdown.ts");
const proxyMod = await import("../../proxy.ts");
const homeCuratedMod = await import("../../lib/home-curated.ts");

function makeReq(path, { method = "GET", accept = "*/*" } = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method,
    headers: accept ? { Accept: accept } : {},
  });
}

test("5-language travel architecture: routes, exports, dynamic native-only hreflang, and build-editorial preservation", () => {
  // All 5 roots and path helpers exist and resolve cleanly
  assert.equal(travelContent.TRAVEL_ROOT, "/zh-tw/travel");
  assert.equal(travelContent.ZH_CN_TRAVEL_ROOT, "/zh-cn/travel");
  assert.equal(travelContent.EN_TRAVEL_ROOT, "/en/travel");
  assert.equal(travelContent.JA_TRAVEL_ROOT, "/ja/travel");
  assert.equal(travelContent.KO_TRAVEL_ROOT, "/ko/travel");

  assert.equal(travelContent.zhCnTravelPath("shanghai-bib-gourmand"), "/zh-cn/travel/shanghai-bib-gourmand");
  assert.equal(travelContent.jaTravelPath("shanghai-bib-gourmand"), "/ja/travel/shanghai-bib-gourmand");
  assert.equal(travelContent.koTravelPath("shanghai-bib-gourmand"), "/ko/travel/shanghai-bib-gourmand");

  assert.ok(travelContent.travelGuides.length >= 70);
  assert.equal(travelContent.zhCnTravelGuides.length, travelContent.travelGuides.length);
  assert.ok(travelContent.enTravelGuides.length >= 25);
  assert.ok(Array.isArray(travelContent.jaTravelGuides));
  assert.ok(Array.isArray(travelContent.koTravelGuides));

  // Travel index emits full 5-way hreflang + consistent x-default
  const idxLangs = travelContent.TRAVEL_INDEX_LANGUAGES;
  assert.deepEqual(Object.keys(idxLangs).sort(), ["en", "ja", "ko", "x-default", "zh-Hans", "zh-Hant"]);
  assert.equal(idxLangs["zh-Hant"], `${ORIGIN}/zh-tw/travel`);
  assert.equal(idxLangs["zh-Hans"], `${ORIGIN}/zh-cn/travel`);
  assert.equal(idxLangs.en, `${ORIGIN}/en/travel`);
  assert.equal(idxLangs.ja, `${ORIGIN}/ja/travel`);
  assert.equal(idxLangs.ko, `${ORIGIN}/ko/travel`);
  assert.equal(idxLangs["x-default"], `${ORIGIN}/zh-tw/travel`);

  // Dynamic per-guide hreflang emits ONLY locales that have native content on that guide
  const bilingualGuide = travelContent.travelGuides.find((g) => g.slug === "shanghai-bib-gourmand");
  assert.ok(bilingualGuide);
  const biLangs = travelContent.travelGuideHreflang(bilingualGuide);
  assert.equal(biLangs["zh-Hant"], `${ORIGIN}/zh-tw/travel/shanghai-bib-gourmand`);
  assert.equal(biLangs["zh-Hans"], `${ORIGIN}/zh-cn/travel/shanghai-bib-gourmand`);
  assert.equal(biLangs.en, `${ORIGIN}/en/travel/shanghai-bib-gourmand`);
  assert.equal(biLangs.ja, undefined, "must not emit ja hreflang when guide has no ja translation");
  assert.equal(biLangs.ko, undefined, "must not emit ko hreflang when guide has no ko translation");

  // Synthetic 5-language guide emits all 5 locales + x-default cleanly
  const synthetic5Lang = {
    ...bilingualGuide,
    zhHans: { ...bilingualGuide.en, title: "上海必比登", region: "中国", city: "上海" },
    ja: { ...bilingualGuide.en, title: "上海ビブグルマン", region: "中国", city: "上海" },
    ko: { ...bilingualGuide.en, title: "상하이 빕 구르망", region: "중국", city: "상하이" },
  };
  const all5Langs = travelContent.travelGuideHreflang(synthetic5Lang);
  assert.deepEqual(Object.keys(all5Langs).sort(), ["en", "ja", "ko", "x-default", "zh-Hans", "zh-Hant"]);
  assert.equal(all5Langs.ja, `${ORIGIN}/ja/travel/${bilingualGuide.slug}`);
  assert.equal(all5Langs.ko, `${ORIGIN}/ko/travel/${bilingualGuide.slug}`);

  // travelMetadata sets og:locale correctly for all 5 locales
  const expectedOgLocale = {
    "zh-Hant": "zh_TW",
    "zh-Hans": "zh_CN",
    en: "en_US",
    ja: "ja_JP",
    ko: "ko_KR",
  };
  for (const [locale, ogLocale] of Object.entries(expectedOgLocale)) {
    const meta = travelContent.travelMetadata("Test", "Desc", travelContent.travelRootForLocale(locale), {
      locale,
      languages: travelContent.TRAVEL_INDEX_LANGUAGES,
    });
    assert.equal(meta.openGraph?.locale, ogLocale, `wrong og:locale for ${locale}`);
    assert.deepEqual(meta.alternates?.languages, travelContent.TRAVEL_INDEX_LANGUAGES);
  }

  // build-editorial.mjs validates & preserves zhHans, ja, and ko
  const buildEditorialSrc = readFileSync(join(repoRoot, "scripts/build-editorial.mjs"), "utf8");
  assert.match(buildEditorialSrc, /\["en",\s*"zhHans",\s*"ja",\s*"ko"\]/);

  // New App Router files exist for all 5-language travel, metro, and guides routes
  for (const relFile of [
    "app/zh-cn/travel/page.tsx",
    "app/zh-cn/travel/[slug]/page.tsx",
    "app/ja/travel/page.tsx",
    "app/ja/travel/[slug]/page.tsx",
    "app/ko/travel/page.tsx",
    "app/ko/travel/[slug]/page.tsx",
    "app/zh-cn/metro/page.tsx",
    "app/zh-cn/metro/[slug]/page.tsx",
    "app/ja/metro/page.tsx",
    "app/ja/metro/[slug]/page.tsx",
    "app/ko/metro/page.tsx",
    "app/ko/metro/[slug]/page.tsx",
    "app/zh-cn/guides/page.tsx",
    "app/zh-cn/guides/[slug]/page.tsx",
    "app/ja/guides/page.tsx",
    "app/ko/guides/page.tsx",
  ]) {
    assert.ok(existsSync(join(repoRoot, relFile)), `missing required 5-language route ${relFile}`);
  }
});

test("5-way hreflang symmetry holds across Metro hubs, Metro stations, and Guides hubs", () => {
  // Metro index 5-way symmetry
  const zhMetroMeta = zhGuideContent.guideMetadata("t", "d", "/metro", "/en/metro");
  assert.deepEqual(zhMetroMeta.alternates.languages, {
    "zh-Hant": `${ORIGIN}/metro`,
    "zh-Hans": `${ORIGIN}/zh-cn/metro`,
    en: `${ORIGIN}/en/metro`,
    ja: `${ORIGIN}/ja/metro`,
    ko: `${ORIGIN}/ko/metro`,
    "x-default": `${ORIGIN}/metro`,
  });

  // Metro station 5-way symmetry
  const zhStationMeta = zhGuideContent.guideMetadata("t", "d", "/metro/shuanglian", "/en/metro/shuanglian");
  assert.deepEqual(zhStationMeta.alternates.languages, {
    "zh-Hant": `${ORIGIN}/metro/shuanglian`,
    "zh-Hans": `${ORIGIN}/zh-cn/metro/shuanglian`,
    en: `${ORIGIN}/en/metro/shuanglian`,
    ja: `${ORIGIN}/ja/metro/shuanglian`,
    ko: `${ORIGIN}/ko/metro/shuanglian`,
    "x-default": `${ORIGIN}/metro/shuanglian`,
  });

  // Guides index 5-way symmetry across zh-tw, en, zh-cn/ja/ko
  const zhGuidesMeta = zhGuideContent.guideMetadata("t", "d", "/zh-tw/guides", "/en/guides");
  const enGuidesMeta = enGuideContent.enGuideMetadata("t", "d", "/en/guides", "/zh-tw/guides");
  assert.deepEqual(zhGuidesMeta.alternates.languages, zhCnGuideContent.GUIDES_INDEX_LANGUAGES);
  assert.deepEqual(enGuidesMeta.alternates.languages, zhCnGuideContent.GUIDES_INDEX_LANGUAGES);

  // Guides article reciprocal hreflang (zh-Hant <-> zh-Hans <-> en)
  const zhCompMeta = zhGuideContent.guideMetadata(
    "t",
    "d",
    "/zh-tw/guides/food-map-apps-comparison-2026",
    "/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map",
  );
  const enCompMeta = enGuideContent.enGuideMetadata(
    "t",
    "d",
    "/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map",
    "/zh-tw/guides/food-map-apps-comparison-2026",
  );
  assert.deepEqual(
    zhCompMeta.alternates.languages,
    zhCnGuideContent.guideArticleHreflang(
      "food-map-apps-comparison-2026",
      "best-apps-save-restaurants-from-instagram-reels-to-map",
    ),
  );
  assert.deepEqual(enCompMeta.alternates.languages, zhCompMeta.alternates.languages);
});

test("zh-Hant -> zh-Hans conversion produces natural Simplified Chinese across guides and travel", () => {
  const sample = zhConvert.toZhHans("台北捷運美食攻略：整理繁體中文、計程車、飯店、餐廳與無業配口碑，著名景點沿著河邊走著。");
  assert.equal(
    sample,
    "台北捷运美食攻略：整理繁体中文、出租车、酒店、餐厅与无广口碑，著名景点沿着河边走着。",
  );

  // Every zh-cn organizing guide is genuinely converted to Simplified Chinese
  assert.equal(zhCnGuideContent.zhCnGuides.length, zhGuideContent.guides.length);
  for (const guide of zhCnGuideContent.zhCnGuides) {
    assert.doesNotMatch(
      guide.title,
      /[體運飯廳計車無業隱權圖貼學導覽點線]/,
      `unconverted Traditional in ${guide.slug}: ${guide.title}`,
    );
  }
});

test("SiteChrome 5-language switcher resolves clean locale paths across travel, metro, and guides", () => {
  // localeFromPathname
  assert.equal(siteLang.localeFromPathname("/zh-tw/travel"), "zh-Hant");
  assert.equal(siteLang.localeFromPathname("/zh-cn/travel/shanghai-bib-gourmand"), "zh-Hans");
  assert.equal(siteLang.localeFromPathname("/en/metro/shuanglian"), "en");
  assert.equal(siteLang.localeFromPathname("/ja/guides"), "ja");
  assert.equal(siteLang.localeFromPathname("/ko/metro"), "ko");
  assert.equal(siteLang.localeFromPathname("/metro"), null);
  assert.equal(siteLang.localeFromPathname("/explore"), null);

  // Non-prefixed interactive pages stay in-place (return null)
  assert.equal(siteLang.resolveLocaleNavigationPath("/metro", "ja"), null);
  assert.equal(siteLang.resolveLocaleNavigationPath("/explore", "ko"), null);

  // Locale-prefixed pages navigate cleanly via hreflang alternates or prefix mapping
  assert.equal(
    siteLang.resolveLocaleNavigationPath("/zh-tw/travel/shanghai-bib-gourmand", "en", {
      en: "/en/travel/shanghai-bib-gourmand",
      "zh-Hans": "/zh-cn/travel/shanghai-bib-gourmand",
    }),
    "/en/travel/shanghai-bib-gourmand",
  );
  assert.equal(
    siteLang.resolveLocaleNavigationPath("/zh-tw/travel/shanghai-bib-gourmand", "zh-Hans"),
    "/zh-cn/travel/shanghai-bib-gourmand",
  );
  assert.equal(
    siteLang.resolveLocaleNavigationPath("/zh-tw/travel/shanghai-bib-gourmand", "ja"),
    "/ja/travel",
  );
  assert.equal(
    siteLang.resolveLocaleNavigationPath("/en/metro/shuanglian", "zh-Hant"),
    "/metro/shuanglian",
  );
  assert.equal(
    siteLang.resolveLocaleNavigationPath("/en/metro/shuanglian", "zh-Hans"),
    "/zh-cn/metro/shuanglian",
  );
  assert.equal(
    siteLang.resolveLocaleNavigationPath("/en/metro/shuanglian", "ja"),
    "/ja/metro/shuanglian",
  );
  assert.equal(
    siteLang.resolveLocaleNavigationPath("/en/metro/shuanglian", "ko"),
    "/ko/metro/shuanglian",
  );
  assert.equal(
    siteLang.resolveLocaleNavigationPath("/zh-cn/guides/food-map-apps-comparison-2026", "zh-Hant"),
    "/zh-tw/guides/food-map-apps-comparison-2026",
  );
  assert.equal(
    siteLang.resolveLocaleNavigationPath("/ja/guides", "ko"),
    "/ko/guides",
  );
  assert.equal(siteLang.resolveLocaleNavigationPath("/", "zh-Hant"), "/");
  assert.equal(siteLang.resolveLocaleNavigationPath("/", "zh-Hans"), "/zh-cn");
  assert.equal(siteLang.resolveLocaleNavigationPath("/", "en"), "/en");
  assert.equal(siteLang.resolveLocaleNavigationPath("/", "ja"), "/ja");
  assert.equal(siteLang.resolveLocaleNavigationPath("/", "ko"), "/ko");
  assert.equal(siteLang.resolveLocaleNavigationPath("/en", "zh-Hant"), "/");
  assert.equal(siteLang.resolveLocaleNavigationPath("/en", "ja"), "/ja");
  assert.equal(siteLang.resolveLocaleNavigationPath("/ko/app", "zh-Hant"), "/app");
  assert.equal(siteLang.resolveLocaleNavigationPath("/ko/app", "zh-Hans"), "/zh-cn/app");
});

test("sitemap, proxy x-savvy-locale, .md mirrors, affiliate localization, and /llms.txt <= 12 KB hold across all 5 locales", async () => {
  const entries = sitemapMod.default();
  const urls = new Set(entries.map((e) => e.url));

  // All 5-language indexable hubs exist in sitemap
  for (const path of [
    "/zh-cn",
    "/en",
    "/ja",
    "/ko",
    "/metro",
    "/zh-cn/metro",
    "/en/metro",
    "/ja/metro",
    "/ko/metro",
    "/zh-tw/travel",
    "/zh-cn/travel",
    "/en/travel",
    "/ja/travel",
    "/ko/travel",
    "/zh-tw/guides",
    "/zh-cn/guides",
    "/en/guides",
    "/zh-cn/metro/shanghai-yuyuan",
    "/ja/metro/shuanglian",
    "/ko/metro/shuanglian",
    "/zh-cn/travel/shanghai-bib-gourmand",
    "/zh-cn/guides/food-map-apps-comparison-2026",
  ]) {
    assert.ok(urls.has(`${ORIGIN}${path}`), `sitemap missing ${path}`);
    assert.equal(proxyMod.isPublicCacheableHtmlPath(path), true, `proxy must cache HTML for ${path}`);

    // Matching .md mirror works with 200 + X-Robots-Tag + canonical Link
    const mdRes = proxyMod.proxy(makeReq(`${path}.md`));
    assert.equal(mdRes.status, 200, `${path}.md must return 200`);
    const body = await mdRes.text();
    assert.match(body, /^# .+/, `${path}.md must start with H1`);
    assert.ok(body.length > 100, `${path}.md body too short (${body.length})`);
  }

  // Empty guide shells (/ja/guides, /ko/guides) and Taiwan /zh-cn/metro/* are excluded from sitemap
  for (const noindexPath of ["/ja/guides", "/ko/guides", "/zh-cn/metro/shuanglian"]) {
    assert.equal(urls.has(`${ORIGIN}${noindexPath}`), false, `sitemap must exclude ${noindexPath}`);
    assert.equal(proxyMod.proxy(makeReq(`${noindexPath}.md`)).status, 200);
  }

  // /app and /<locale>/app remain HTTP-cacheable with .md mirrors but are excluded from sitemap (canonicalized to / and /<locale>)
  for (const appPath of ["/app", "/zh-cn/app", "/en/app", "/ja/app", "/ko/app"]) {
    assert.equal(urls.has(`${ORIGIN}${appPath}`), false, `sitemap must exclude duplicate ${appPath}`);
    assert.equal(proxyMod.isPublicCacheableHtmlPath(appPath), true, `proxy must cache HTML for ${appPath}`);
    const mdRes = proxyMod.proxy(makeReq(`${appPath}.md`));
    assert.equal(mdRes.status, 200, `${appPath}.md must return 200`);
  }

  // Anti-thin-content: untranslated ja/ko travel slugs are NOT in sitemap
  assert.equal(urls.has(`${ORIGIN}/ja/travel/shanghai-bib-gourmand`), false);
  assert.equal(urls.has(`${ORIGIN}/ko/travel/shanghai-bib-gourmand`), false);

  // proxy sets x-savvy-locale accurately for all 5 locales
  for (const [path, expectedLocale] of [
    ["/", "zh-Hant"],
    ["/zh-cn", "zh-Hans"],
    ["/en", "en"],
    ["/ja", "ja"],
    ["/ko", "ko"],
    ["/app", "zh-Hant"],
    ["/zh-cn/app", "zh-Hans"],
    ["/en/app", "en"],
    ["/ja/app", "ja"],
    ["/ko/app", "ko"],
    ["/zh-tw/travel", "zh-Hant"],
    ["/zh-cn/travel", "zh-Hans"],
    ["/en/travel", "en"],
    ["/ja/travel", "ja"],
    ["/ko/travel", "ko"],
  ]) {
    const res = proxyMod.proxy(makeReq(path, { accept: "text/html" }));
    assert.equal(res.headers.get("x-middleware-request-x-savvy-locale"), expectedLocale, path);
  }

  // /llms.txt notes 5-language support and stays <= 12 KB
  const llms = markdownMod.getLlmsText();
  const llmsBytes = Buffer.byteLength(llms, "utf8");
  assert.ok(llmsBytes <= 12 * 1024, `/llms.txt exceeded 12 KB (${llmsBytes} bytes)`);
  assert.match(llms, /5-Language/);
  assert.match(llms, /\/zh-cn\/travel\.md/);
  assert.match(llms, /\/ja\/metro\.md/);
  assert.match(llms, /\/ko\/metro\.md/);

  // Affiliate links localize across all 5 locales
  for (const [locale, tripHost] of [
    ["zh-Hant", "tw.trip.com"],
    ["zh-Hans", "cn.trip.com"],
    ["en", "www.trip.com"],
    ["ja", "jp.trip.com"],
    ["ko", "kr.trip.com"],
  ]) {
    const resolved = affiliatesCore.resolveAffiliateParagraphLink("https://tw.trip.com/hotels/list?city=2", {
      slug: "shanghai-bib-gourmand",
      index: 1,
      locale,
    });
    assert.ok(resolved);
    assert.equal(new URL(resolved.href).hostname, tripHost, `Trip.com host mismatch for ${locale}`);
  }
});

test("Store-Review Substance indexation gate indexes rich single-review places, excludes thin/boilerplate stubs, and maintains 0% BFS crawl orphans", () => {
  const indexable = socialPlaces.getIndexableVerifiedSocialPlaces();
  const eligible = socialPlaces.getVerifiedEligibleSocialPlaces();

  // Synthetic Store-Review Substance checks (not gated on author/creator count)
  const richSingleReviewPlace = {
    savvy_place_id: "svp_taipei_rich_single_01",
    canonical_name: "富錦樹台菜香檳",
    city: "taipei",
    address: "台北市松山區敦化北路199巷17號",
    canonical_wgs84: { lat: 25.056, lng: 121.549 },
    unbiased_consensus: {
      creator_count: 1,
      source_count: 1,
      summary: "主打細緻台菜搭配香檳的台北指標餐廳，老皮嫩肉與蒼蠅頭口碑穩定。",
      summary_en:
        "Refined Taiwanese dining in Songshan pairing classic dishes with champagne and attentive service.",
      highlights_en: [
        "Signature crispy egg tofu and fragrant chive flower stir-fry",
        "Bright tree-lined Minsheng Community dining room suited for small groups",
      ],
      must_order: [
        { local: "老皮嫩肉", en: "Crispy Egg Tofu" },
        { local: "松花蒼蠅頭", en: "Chive Flower Pork" },
      ],
      caveats_en: ["Book dinner tables ahead on weekends as walk-in seats fill quickly"],
      anti_ad_badge: { zero_paid_ads: true },
    },
    links: [{ trust_tier: "verified_creator", anti_shill_flags: [], canonical_url: "https://www.threads.com/@u/post/1" }],
  };
  assert.equal(placeSeo.isVerifiedPlaceIndexable(richSingleReviewPlace), true);

  // Single-review stub with only 1 dish or boilerplate caveats must stay noindex
  const thinSingleDishStub = {
    ...richSingleReviewPlace,
    savvy_place_id: "svp_taipei_thin_single_dish_01",
    unbiased_consensus: {
      ...richSingleReviewPlace.unbiased_consensus,
      must_order: [{ local: "老皮嫩肉", en: "Crispy Egg Tofu" }],
    },
  };
  assert.equal(placeSeo.isVerifiedPlaceIndexable(thinSingleDishStub), false);

  const missingAddressStub = { ...richSingleReviewPlace, savvy_place_id: "svp_taipei_no_addr_01", address: "" };
  assert.equal(placeSeo.isVerifiedPlaceIndexable(missingAddressStub), false);

  const invalidGeoStub = {
    ...richSingleReviewPlace,
    savvy_place_id: "svp_taipei_bad_geo_01",
    canonical_wgs84: { lat: 0, lng: 0 },
  };
  assert.equal(placeSeo.isVerifiedPlaceIndexable(invalidGeoStub), false);

  const ultraThinStub = {
    ...richSingleReviewPlace,
    savvy_place_id: "svp_taipei_thin_01",
    unbiased_consensus: {
      creator_count: 1,
      source_count: 1,
      summary: "台北某餐廳推薦",
      must_order: [],
      caveats: [],
      anti_ad_badge: { zero_paid_ads: true },
    },
  };
  assert.equal(placeSeo.isVerifiedPlaceIndexable(ultraThinStub), false);

  // Full live catalog BFS orphan proof across ALL store-review indexed places
  assert.ok(indexable.length >= 500 && indexable.length <= 1400 && indexable.length < eligible.length);
  const indexableByCity = new Map();
  for (const p of indexable) {
    const arr = indexableByCity.get(p.city) ?? [];
    arr.push(p);
    indexableByCity.set(p.city, arr);
  }
  let orphans = 0;
  for (const [cityId, cityIndexed] of indexableByCity.entries()) {
    const seeds = socialPlaces.getVerifiedSocialPlaces({ city: cityId }).slice(0, exploreSeo.CITY_HUB_SSR_LIMIT);
    const visited = new Set(seeds.map((s) => s.savvy_place_id));
    const queue = [...seeds];
    while (queue.length > 0) {
      const curr = queue.shift();
      for (const nxt of socialPlaces.getRelatedVerifiedPlacesInCity(curr, 6)) {
        if (!visited.has(nxt.savvy_place_id)) {
          visited.add(nxt.savvy_place_id);
          queue.push(nxt);
        }
      }
    }
    for (const p of cityIndexed) {
      if (!visited.has(p.savvy_place_id)) orphans += 1;
    }
  }
  assert.equal(orphans, 0, `expected 0 crawl orphans across ${indexable.length} Place-First places`);
});

test("Option A home-curated auto-scores seasonal guides, respects featured overrides, and populates all 5 locales", () => {
  const plainGuide = {
    slug: "taipei-normal-food",
    title: "台北日常小吃",
    description: "日常街頭美食",
    city: "台北",
    region: "台灣",
    date: "2026-06-01",
  };
  const seasonalGuide = {
    slug: "taipei-nye-2027-guide",
    title: "2027 台北跨年攻略",
    description: "跨年煙火與住宿",
    city: "台北",
    region: "台灣",
    date: "2026-12-01",
  };
  const featuredGuide = {
    ...plainGuide,
    slug: "pinned-campaign",
    featured: true,
    featuredPriority: 5,
  };
  assert.ok(
    homeCuratedMod.scoreSeasonalGuide(seasonalGuide).score >
      homeCuratedMod.scoreSeasonalGuide(plainGuide).score,
    "seasonal event guide must outrank plain older guide",
  );
  assert.ok(
    homeCuratedMod.scoreSeasonalGuide(featuredGuide).score >
      homeCuratedMod.scoreSeasonalGuide(seasonalGuide).score,
    "explicit featured: true guide must outrank unflagged guides",
  );

  for (const locale of ["zh-Hant", "zh-Hans", "en", "ja", "ko"]) {
    const data = homeCuratedMod.getCuratedHomeData(locale);
    assert.equal(data.seasonalGuides.length, 6, `${locale} seasonalGuides count`);
    assert.equal(data.flagshipCities.length, 4, `${locale} flagshipCities count`);
    assert.equal(data.moreCities.length, 8, `${locale} moreCities count`);
    assert.ok(data.metroPicks.length >= 6, `${locale} metroPicks count`);
    assert.equal(data.verifiedPlaces.length, 8, `${locale} verifiedPlaces count`);
    for (const g of data.seasonalGuides) {
      assert.notEqual(g.slug, "taipei-mrt-zhongxiao-xinsheng", "must exclude redirected duplicate travel slug");
    }
  }
});
