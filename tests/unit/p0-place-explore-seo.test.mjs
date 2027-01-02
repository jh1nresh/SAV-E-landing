import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGIN = "https://savvy.jeezlabs.io";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
    }
    if (specifier === "next/navigation") {
      return nextResolve("next/navigation.js", context);
    }
    let base = null;
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      specifier.endsWith(".css")
    ) {
      return {
        url: "data:text/javascript,export default {};",
        shortCircuit: true,
      };
    }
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
    if (url.startsWith("file:") && url.endsWith(".tsx")) {
      const filePath = fileURLToPath(url);
      const raw = readFileSync(filePath, "utf8");
      const transpiled = ts.transpileModule(raw, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      });
      return {
        format: "module",
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const placeSeoMod = await import("../../lib/place-seo.mjs");
const exploreSeoMod = await import("../../lib/explore-seo.mjs");
const socialPlacesMod = await import("../../lib/social-places.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const exploreCityPageMod = await import("../../app/explore/[city]/page.tsx");
const placePageMod = await import("../../app/place/[slug]/page.tsx");

const TOP_GSC_HIGH_IMPRESSION_PLACES = [
  ["svp_yilan_poi_70fc20bb", "福春堡"], // 917 imp
  ["svp_taitung_poi_01cb2116", "阿興小吃"], // 435 imp
  ["svp_taitung_poi_a3278b8f", "陶坊咖啡"], // 274 imp, 1 click
  ["svp_taipei_55_brunch_e74c1507", "55號早餐"], // 236 imp
  ["svp_taipei_poi_7aad8729", "益全便當"], // 221 imp
  ["svp_pingtung_poi_fdab8a87", "林森路小叮噹"], // 206 imp
  ["svp_nantou_poi_0cb9cdbc", "種子茶語"], // 199 imp
  ["svp_changhua_poi_0ea0fd42", "烏金雞山中奇景餐廳"], // 163 imp
  ["svp_taipei_poi_bd46d5d8", "西紅柿麵食店"], // 163 imp
  ["svp_hualien_poi_fc12aca9", "唯美包子專賣店"], // 145 imp, 1 click
  ["svp_taipei_poi_58a94b8b", "昆陽鍋貼專賣店"], // 128 imp, 1 click
  ["svp_nantou_poi_4140a8ff", "天下牛排"], // 127 imp, 1 click
  ["svp_taipei_poi_9d6b8f2e", "晴光紅豆餅士林店"], // 118 imp, 1 click
  ["svp_taipei_poi_31efe0d4", "吳師父東北大餅"], // 114 imp
  ["svp_taipei_poi_6e497569", "關渡鵝肉"], // 109 imp, 1 click
  ["svp_newtaipei_poi_e3b7d6cc", "旭達豆漿店"], // 103 imp, 1 click
];

const TOP_GSC_MULTI_CLICK_PLACES = [
  "svp_shanghai_poi_3844f8c3", // 3 clicks
  "svp_taipei_poi_09845316", // 2 clicks
  "svp_miaoli_poi_97c3ebb9", // 2 clicks
  "svp_taipei_poi_61da42f0", // 2 clicks
  "svp_taipei_poi_fa2448b6", // 2 clicks
  "svp_taipei_poi_c4b865ce", // 2 clicks
  "svp_taitung_hatt_coffee_a3fb3538", // 2 clicks
];

test("P0 Task 1 (Option A): isVerifiedPlaceIndexable cuts thin photo-less bloat substantially from 2,288 into [500, 1,100], preserves 100% of GSC demand places, and enriches top high-impression stores", () => {
  const eligible = socialPlacesMod.getVerifiedEligibleSocialPlaces();
  const indexable = socialPlacesMod.getIndexableVerifiedSocialPlaces();
  const placeSitemap = sitemapMod.getPlaceSitemapEntries();

  // Substantial reduction from old 2,288 bloated set down to genuinely high-substance stores
  assert.ok(
    indexable.length >= 500 && indexable.length <= 1100,
    `expected Option A indexable /place/* count in [500, 1,100], got ${indexable.length}`,
  );
  assert.equal(placeSitemap.length, indexable.length);
  assert.ok(
    placeSeoMod.GSC_INDEXABLE_PLACE_WHITELIST.size >= 118,
    `expected >= 118 GSC 90d demand places whitelisted, got ${placeSeoMod.GSC_INDEXABLE_PLACE_WHITELIST.size}`,
  );

  const indexableIds = new Set(indexable.map((p) => p.savvy_place_id));
  const sitemapUrls = new Set(placeSitemap.map((e) => e.url));

  // Every whitelisted GSC place resolves and stays indexable in /sitemap-places.xml
  for (const id of placeSeoMod.GSC_INDEXABLE_PLACE_WHITELIST) {
    assert.ok(indexableIds.has(id), `GSC whitelisted place ${id} missing from indexable set`);
    assert.ok(sitemapUrls.has(`${ORIGIN}/place/${id}`), `GSC place ${id} missing from sitemap-places.xml`);
  }

  for (const id of TOP_GSC_MULTI_CLICK_PLACES) {
    assert.ok(indexableIds.has(id), `top multi-click GSC place ${id} must stay indexable`);
  }

  // Top 16 >=100-impression GSC stores all stay indexable AND emit rich, non-generic Chinese SEO overrides
  for (const [id, expectedName] of TOP_GSC_HIGH_IMPRESSION_PLACES) {
    const place = socialPlacesMod.getVerifiedSocialPlaceBySlug(id);
    assert.ok(place, `expected ${id} to resolve`);
    assert.equal(placeSeoMod.isVerifiedPlaceIndexable(place), true, `${id} must stay indexable`);

    const city = placeSeoMod.resolvePlaceCityFacet(place, socialPlacesMod.getSocialCityById(place.city));
    const meta = placeSeoMod.buildPlaceMeta({ origin: ORIGIN, place, city });
    const seo = placeSeoMod.buildLocalizedPlaceSeo({ place, city, meta, lang: "zh-Hant" });

    assert.ok(seo.title.includes(expectedName), `${id} title missing ${expectedName}: ${seo.title}`);
    assert.ok(seo.title.endsWith("｜Savvy") && seo.title.length <= 60, `${id} title invalid: ${seo.title}`);
    assert.ok(
      seo.description.length >= 45 && seo.description.length <= 155,
      `${id} description out of range (${seo.description.length}): ${seo.description}`,
    );
    assert.ok(seo.zhLead && seo.zhLead.length >= 40, `${id} zhLead too short: ${seo.zhLead}`);
    assert.doesNotMatch(
      seo.zhLead,
      /^根據\s*\d+\s*則無業配公開實測整理/,
      `${id} must replace generic boilerplate zhLead with editorial copy`,
    );
    assert.equal(hasUnapprovedVendorMention(`${seo.title} ${seo.description} ${seo.zhLead}`), false, id);
  }

  // Non-indexed eligible places remain live (resolvable for HTTP 200 + noindex, follow)
  const nonIndexed = eligible.filter((p) => !indexableIds.has(p.savvy_place_id));
  assert.ok(nonIndexed.length >= 6000, `expected >= 6,000 non-indexed thin places, got ${nonIndexed.length}`);
  for (const sample of nonIndexed.slice(0, 40)) {
    assert.ok(socialPlacesMod.getVerifiedSocialPlaceBySlug(sample.savvy_place_id));
  }
});

test("P0 Task 2: default zh-TW /place/[slug] cleans out English FAQ, WGS-84 coordinates, date/missing price noise, and Mainland 廣子 slang", async () => {
  const indexable = socialPlacesMod.getIndexableVerifiedSocialPlaces();
  const summary = socialPlacesMod.getSocialPlaceSummary();

  // Mainland slang normalizer property check
  assert.equal(
    placeSeoMod.normalizeZhHantPlaceCopy("外灘：聚合小紅書共 12 則推薦，已濾除廣子與无广黑榜（廣州無廣告）。"),
    "外灘：聚合小紅書共 12 則推薦，已濾除業配與無業配黑榜（廣州無廣告）。",
  );

  // Check晴光紅豆餅士林店: skips "價格未取得" on Link 1 and picks up real "2025 食記 NT$15／個" on Link 2
  const chingKuang = socialPlacesMod.getVerifiedSocialPlaceBySlug("svp_taipei_poi_9d6b8f2e");
  assert.ok(chingKuang);
  const ckFacts = placeSeoMod.extractPlaceStructuredFacts(chingKuang);
  assert.equal(ckFacts.priceNote, "2025 食記 NT$15／個");

  const forbiddenZhFaqRe =
    /\bWhere is\b|\bIs .+ worth visiting\b|\bWhat are the must-order\b|\bWhat should visitors watch out\b|Verified WGS-84 coordinates|WGS-84|廣子|广子/i;

  for (const place of indexable) {
    const city = placeSeoMod.resolvePlaceCityFacet(place, socialPlacesMod.getSocialCityById(place.city));
    const meta = placeSeoMod.buildPlaceMeta({ origin: ORIGIN, place, city });
    const facts = placeSeoMod.extractPlaceStructuredFacts(place, summary.generated_at);
    const localizedSeo = placeSeoMod.buildLocalizedPlaceSeo({
      place,
      city,
      meta,
      lang: "zh-Hant",
      facts,
    });
    const highlights = placeSeoMod.cleanPlaceHighlights(place, 5, "zh-Hant");
    const caveats = placeSeoMod.cleanPlaceCaveats(place, 5, "zh-Hant");
    const faqs = placeSeoMod.buildPlaceFaq({
      place,
      city,
      meta,
      highlights,
      caveats,
      lang: "zh-Hant",
    });
    const schema = placeSeoMod.buildPlaceSchema({
      origin: ORIGIN,
      place,
      city,
      meta: { ...meta, title: localizedSeo.title, description: localizedSeo.description },
      faqs,
      generatedAt: summary.generated_at,
      lang: "zh-Hant",
    });

    assert.equal(faqs.length, 4, `${place.savvy_place_id} expected 4 zh-Hant FAQs`);
    for (const faq of faqs) {
      assert.doesNotMatch(
        `${faq.question} ${faq.answer}`,
        forbiddenZhFaqRe,
        `${place.savvy_place_id} leaked English FAQ / WGS-84 / 廣子 in zh-Hant: ${faq.question} -> ${faq.answer}`,
      );
      assert.match(faq.question, /\p{Script=Han}/u, `${place.savvy_place_id} zh-Hant FAQ must be Chinese`);
    }

    for (const item of [...highlights, ...caveats]) {
      assert.doesNotMatch(
        item,
        /廣子|广子|WGS-84|已透過\s*Overture|價格未取得/,
        `${place.savvy_place_id} leaked noisy/Mainland highlight or caveat: ${item}`,
      );
    }

    const placeNode = schema["@graph"].find((n) => n["@id"] === `${meta.canonicalUrl}#place`);
    const webPageNode = schema["@graph"].find((n) => n["@type"] === "WebPage");
    const faqNode = schema["@graph"].find((n) => n["@type"] === "FAQPage");
    assert.equal(webPageNode.inLanguage, "zh-Hant");
    assert.equal(faqNode.inLanguage, "zh-Hant");
    assert.equal(webPageNode.name, localizedSeo.title);
    assert.equal(webPageNode.description, localizedSeo.description);
    assert.equal(placeNode.description, localizedSeo.description);

    // Schema.org openingHours invariant across all 831+ indexed places
    if (placeNode.openingHours !== undefined) {
      assert.notEqual(
        placeSeoMod.formatSchemaOpeningHours(
          Array.isArray(placeNode.openingHours)
            ? placeNode.openingHours.join("; ")
            : placeNode.openingHours,
        ),
        null,
        `${place.savvy_place_id} emitted invalid Schema.org openingHours: ${JSON.stringify(placeNode.openingHours)}`,
      );
    }
  }

  // English mode (?lang=en) still preserves English FAQs cleanly
  const sample = indexable[0];
  const sampleCity = placeSeoMod.resolvePlaceCityFacet(sample, socialPlacesMod.getSocialCityById(sample.city));
  const sampleMeta = placeSeoMod.buildPlaceMeta({ origin: ORIGIN, place: sample, city: sampleCity });
  const enFaqs = placeSeoMod.buildPlaceFaq({
    place: sample,
    city: sampleCity,
    meta: sampleMeta,
    highlights: placeSeoMod.cleanPlaceHighlights(sample, 5, "en"),
    caveats: placeSeoMod.cleanPlaceCaveats(sample, 5, "en"),
    lang: "en",
  });
  assert.match(enFaqs[0].question, /^Is .+ worth visiting/);

  // Wiring & SSR render check on app/place/[slug]/page.tsx (default zh-TW vs ?lang=en)
  const placePageSrc = readFileSync(join(repoRoot, "app/place/[slug]/page.tsx"), "utf8");
  assert.equal(placePageSrc.includes("常見問題（英文）"), false);
  assert.equal(placePageSrc.includes("WGS-84 座標"), false);
  assert.equal(placePageSrc.includes("<summary>English summary</summary>"), false);

  const fuchunZhEl = await placePageMod.default({
    params: Promise.resolve({ slug: "svp_yilan_poi_70fc20bb" }),
    searchParams: Promise.resolve({}),
  });
  const fuchunZhHtml = renderToStaticMarkup(fuchunZhEl);
  assert.ok(fuchunZhHtml.includes("福春堡常見問題"));
  assert.equal(fuchunZhHtml.includes("Where is "), false);
  assert.equal(fuchunZhHtml.includes("Verified WGS-84 coordinates"), false);
  assert.equal(fuchunZhHtml.includes("WGS-84"), false);
  assert.equal(fuchunZhHtml.includes(" sources · "), false);
  // Traditional Chinese dish name ("漢堡") renders primary before secondary English ("Breakfast Burger")
  assert.ok(
    fuchunZhHtml.indexOf('<span class="place-dish-card__en">漢堡</span>') > 0 &&
      fuchunZhHtml.indexOf('<span class="place-dish-card__en">漢堡</span>') <
        fuchunZhHtml.indexOf("Breakfast Burger"),
    "default zh-TW must render Traditional Chinese dish name primary",
  );
});

test("P0 Task 2b (Property): formatSchemaOpeningHours accepts valid Schema.org intervals and rejects Chinese prose or malformed hours", () => {
  const validCases = [
    ["Mo-Su 09:00-21:00", "Mo-Su 09:00-21:00"],
    ["Tu-Su 05:15-12:30", "Tu-Su 05:15-12:30"],
    ["Mo-Su 11:00-14:00, 16:00-21:00", "Mo-Su 11:00-14:00, 16:00-21:00"],
    ["Mo-Fr 10:00-21:00; Sa-Su 09:00-21:00", ["Mo-Fr 10:00-21:00", "Sa-Su 09:00-21:00"]],
    [
      "Mo,Tu,Th,Fr 11:00-14:30,17:00-21:00; Sa,Su 11:00-21:00",
      ["Mo,Tu,Th,Fr 11:00-14:30,17:00-21:00", "Sa,Su 11:00-21:00"],
    ],
    ["Mo-Su 00:00-24:00", "Mo-Su 00:00-24:00"],
  ];
  for (const [input, expected] of validCases) {
    assert.deepEqual(placeSeoMod.formatSchemaOpeningHours(input), expected, `expected valid: ${input}`);
  }

  const invalidCases = [
    null,
    undefined,
    "",
    "   ",
    "週一休、售完為止",
    "07:00–13:30（週一公休）",
    "11:00-21:00",
    "24小時營業",
    "Tu-Su 07:30-12:00+",
    "Mo-Sa 09:00-19:00; Su off",
    "Tu-Sa 21:30-28:30",
    "Mo-Su 09:00-25:00",
    "Do-Mo 11:30-14:00",
    "Mo-Fr 11:30-15:00; Sa-Su PH 11:30-14:00",
    "午餐11:30~14:00，晚餐17:30~20:45",
  ];
  for (const bad of invalidCases) {
    assert.equal(placeSeoMod.formatSchemaOpeningHours(bad), null, `expected null for invalid: ${bad}`);
  }
});

test("P0 Task 3: all 81 /explore/[city] hubs emit rich 2027 Traditional Chinese <title>, Chinese description, zh_TW og:locale, and Chinese FAQ/JSON-LD by default while preserving English on ?lang=en", async () => {
  const cities = socialPlacesMod.getSocialCities();
  const summary = socialPlacesMod.getSocialPlaceSummary();
  assert.equal(cities.length, 81);

  const nonChineseScriptRe = /[\u3041-\u309F\u30A1-\u30FA\u30FC-\u30FF\uAC00-\uD7AF]/; // zero Kana or Hangul letters in zh-Hant title

  for (const city of cities) {
    const cityPlaces = socialPlacesMod.getVerifiedSocialPlaces({ city: city.id });
    const topPlaces = cityPlaces.slice(0, exploreSeoMod.CITY_HUB_SSR_LIMIT);
    const stats = exploreSeoMod.computeCityHubStats(cityPlaces);
    const baseMeta = exploreSeoMod.buildCityHubMeta({
      origin: ORIGIN,
      city,
      topPlaces,
      stats,
    });

    // 2025–2026 -> 2027 upgrade check
    assert.match(baseMeta.title, /\(2027\)/, `${city.id} base title must carry (2027)`);
    assert.match(baseMeta.h1En, /\(2027\)/, `${city.id} h1En must carry (2027)`);
    assert.equal(baseMeta.title.includes("2026"), false);
    assert.equal(baseMeta.h1En.includes("2026"), false);

    // Default zh-Hant localized metadata
    const zhSeo = exploreSeoMod.buildLocalizedCityHubSeo({
      city,
      topPlaces,
      stats,
      meta: baseMeta,
      lang: "zh-Hant",
    });
    assert.equal(zhSeo.ogLocale, "zh_TW");
    assert.ok(zhSeo.title.includes(`${city.labelZh}美食地圖（2027）`), `${city.id} zh title: ${zhSeo.title}`);
    assert.ok(zhSeo.title.includes(String(stats.totalPlaces)), `${city.id} zh title missing count: ${zhSeo.title}`);
    assert.ok(zhSeo.title.endsWith("｜Savvy") && zhSeo.title.length <= 58, `${city.id} zh title length: ${zhSeo.title}`);
    assert.doesNotMatch(zhSeo.title, nonChineseScriptRe, `${city.id} zh title leaked Kana/Hangul: ${zhSeo.title}`);
    // Title must contain zero English words other than trailing brand "Savvy"
    const titleWithoutBrand = zhSeo.title.replace(/｜Savvy$/, "");
    assert.doesNotMatch(titleWithoutBrand, /[A-Za-z]/, `${city.id} zh title leaked English: ${zhSeo.title}`);

    assert.ok(
      zhSeo.description.length >= 80 && zhSeo.description.length <= 155,
      `${city.id} zh description length (${zhSeo.description.length}): ${zhSeo.description}`,
    );
    assert.doesNotMatch(
      zhSeo.description,
      /^Ad-free\b|\bverified spots\b|\breal reviews\b|廣子|广子/i,
      `${city.id} zh description leaked English or Mainland slang: ${zhSeo.description}`,
    );

    // Default zh-Hant FAQs & JSON-LD
    const zhFaqs = exploreSeoMod.buildCityHubFaq({ city, topPlaces, stats, lang: "zh-Hant" });
    assert.equal(zhFaqs.length, 4);
    for (const faq of zhFaqs) {
      assert.doesNotMatch(
        `${faq.question} ${faq.answer}`,
        /\bWhat are the top\b|\bHow does Savvy\b|WGS-84|廣子|广子/i,
        `${city.id} zh FAQ leaked English/WGS-84/廣子: ${faq.question}`,
      );
    }

    const zhSchema = exploreSeoMod.buildCityHubSchema({
      origin: ORIGIN,
      city,
      topPlaces,
      stats,
      meta: { ...baseMeta, title: zhSeo.title, description: zhSeo.description },
      faqs: zhFaqs,
      generatedAt: summary.generated_at,
      lang: "zh-Hant",
    });
    const collection = zhSchema["@graph"].find((n) => n["@type"] === "CollectionPage");
    const faqNode = zhSchema["@graph"].find((n) => n["@type"] === "FAQPage");
    assert.equal(collection.name, zhSeo.title);
    assert.equal(collection.description, zhSeo.description);
    assert.equal(collection.inLanguage, "zh-Hant");
    assert.equal(faqNode.inLanguage, "zh-Hant");
    assert.equal(hasUnapprovedVendorMention(JSON.stringify(zhSchema)), false);
  }

  // Real Next.js generateMetadata & SSR render verification on /explore/taipei (default zh-TW vs ?lang=en)
  const defaultMeta = await exploreCityPageMod.generateMetadata({
    params: Promise.resolve({ city: "taipei" }),
    searchParams: Promise.resolve({}),
  });
  assert.ok(String(defaultMeta.title).includes("台北美食地圖（2027）"));
  assert.notEqual(defaultMeta.title, "台北美食地圖 · Savvy");
  assert.doesNotMatch(String(defaultMeta.description), /^Ad-free /);
  assert.equal(defaultMeta.openGraph?.locale, "zh_TW");

  const enMeta = await exploreCityPageMod.generateMetadata({
    params: Promise.resolve({ city: "taipei" }),
    searchParams: Promise.resolve({ lang: "en" }),
  });
  assert.match(String(enMeta.title), /^Best Taipei Food Reviews \(2027\)/);
  assert.match(String(enMeta.description), /^Ad-free Taipei/);
  assert.equal(enMeta.openGraph?.locale, "en_US");

  const zhCityElement = await exploreCityPageMod.default({
    params: Promise.resolve({ city: "taipei" }),
    searchParams: Promise.resolve({}),
  });
  const zhCityHtml = renderToStaticMarkup(zhCityElement);
  assert.equal(zhCityHtml.includes("常見問題（英文）"), false);
  assert.equal(zhCityHtml.includes("台北常見問題"), true);
  assert.equal(zhCityHtml.includes("What are the top ad-free restaurants"), false);
  assert.equal(zhCityHtml.includes("WGS-84"), false);
  assert.equal(zhCityHtml.includes("廣子"), false);
});
