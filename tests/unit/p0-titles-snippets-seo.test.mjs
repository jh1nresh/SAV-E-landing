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

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/navigation" || specifier === "next/dynamic" || specifier === "next/server") {
      return nextResolve(`${specifier}.js`, context);
    }
    let base = null;
    if (specifier.startsWith("@/")) {
      base = resolve(repoRoot, specifier.slice(2));
    } else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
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
      if (filePath.endsWith(".json")) {
        return { format: "json", source: readFileSync(filePath, "utf8"), shortCircuit: true };
      }
      if (filePath.endsWith(".css")) {
        return { format: "module", source: "export default {};", shortCircuit: true };
      }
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

const { guideTitle, STATION_SEO_TITLES } = await import("../../lib/metro-guide.mjs");
const ReaderTitle = (await import("../../app/components/ReaderTitle.tsx")).default;
const travelContent = await import("../../app/zh-tw/travel/content.ts");
const postsContent = await import("../../app/zh-tw/posts/content.ts");
const zhGuidesContent = await import("../../app/zh-tw/guides/content.ts");
const { TravelGuideView } = await import("../../app/components/TravelGuideViews.tsx");
const { getLocalizedMetroIndexMetadata } = await import("../../app/components/LocalizedMetroViews.tsx");
const metroHubPage = await import("../../app/metro/page.tsx");
const shanghaiHubPage = await import("../../app/shanghai/page.tsx");
const enMetroHubPage = await import("../../app/en/metro/page.tsx");
const PostPageMod = await import("../../app/zh-tw/posts/[slug]/page.tsx");

const metroPublic = JSON.parse(readFileSync(resolve(repoRoot, "app/metro/metro.public.json"), "utf8"));
const allStations = [...(metroPublic.foodStations ?? []), ...(metroPublic.shanghaiFoodStations ?? [])];

test("117/117 metro station titles include 2027, 0 include 2026, and priority stations carry exit/count/CTR hooks", () => {
  assert.equal(allStations.length, 117);
  const seenTitles = new Set();
  for (const station of allStations) {
    const title = guideTitle(station);
    assert.match(title, /2027/, `${station.slug} missing 2027: ${title}`);
    assert.doesNotMatch(title, /2026/, `${station.slug} has 2026: ${title}`);
    assert.match(title, new RegExp(`${station.station}.*美食攻略`), `${station.slug} station/美食攻略 order: ${title}`);
    assert.match(title, /\d+家/, `${station.slug} missing spot count: ${title}`);
    assert.equal(seenTitles.has(title), false, `duplicate title: ${title}`);
    seenTitles.add(title);
  }
  const guangci = allStations.find((s) => s.slug === "guangci-fengtian-temple");
  assert.ok(guangci);
  const guangciTitle = guideTitle(guangci);
  for (const pat of [/2027/, /1號出口/, /福德街/, /水煎包/]) assert.match(guangciTitle, pat);
  assert.match(STATION_SEO_TITLES.ximen(5), /2027/);
  assert.doesNotMatch(STATION_SEO_TITLES.ximen(5), /2026/);
});

test("all 6 metro overview hubs, zh-TW comparison/report guides, and winter hotpot / coffee posts upgrade 2026 -> 2027", () => {
  const hubTitles = [
    ["/metro", String(metroHubPage.metadata.title)],
    ["/shanghai", String(shanghaiHubPage.metadata.title)],
    ["/en/metro", String(enMetroHubPage.metadata.title)],
    ["/zh-cn/metro", String(getLocalizedMetroIndexMetadata("zh-Hans").title)],
    ["/ja/metro", String(getLocalizedMetroIndexMetadata("ja").title)],
    ["/ko/metro", String(getLocalizedMetroIndexMetadata("ko").title)],
  ];
  for (const [route, title] of hubTitles) {
    assert.match(title, /2027/, `${route} missing 2027`);
    assert.doesNotMatch(title, /2026/, `${route} has 2026`);
  }
  for (const slug of [
    "food-map-apps-comparison-2026",
    "food-creator-consensus-data-report-2026",
    "verevel-vs-savvy",
    "cunchilai-vs-savvy",
  ]) {
    const guide = zhGuidesContent.guides.find((g) => g.slug === slug);
    assert.ok(guide, `missing ${slug}`);
    assert.match(guide.title, /2027/, `${slug} missing 2027`);
    assert.doesNotMatch(guide.title, /2026/, `${slug} has 2026`);
  }
  for (const slug of [
    "taipei-lamb-hot-pot-top-6",
    "taipei-sesame-oil-chicken-top-6",
    "taipei-ginger-duck-hot-pot-top-6",
    "taipei-coffee-festival-top-10",
  ]) {
    const override = postsContent.POST_SEO_OVERRIDES[slug];
    assert.ok(override, `missing ${slug}`);
    assert.match(override.title, /2027/);
    assert.doesNotMatch(override.title, /2026/);
    assert.match(override.description, /2027/);
  }
});

test("ReaderTitle renders continuous inline text with zero nested separator spans across edge cases", () => {
  for (const sample of [
    "西門站6號出口美食｜步行5分鐘內必吃、價格與地圖",
    "2027 台北羊肉爐推薦 6 家｜下港吔紅燒 vs 林家蔬菜・車庫預約",
    "台北車站美食｜依出口分類｜不用繞路",
    "｜開頭分隔線",
    "結尾分隔線｜",
    "無分隔線純標題",
    "",
  ]) {
    const html = renderToStaticMarkup(React.createElement("h1", null, React.createElement(ReaderTitle, { title: sample })));
    assert.doesNotMatch(html, /<span\b|reader-qualifier|-\s*｜\s*-/i);
    assert.equal(html.replace(/^<h1>|<\/h1>$/g, "").replace(/&amp;/g, "&"), sample);
  }
});

test("taipei-mrt-ximen sets stationSlug='ximen' and kaohsiung-mundo-pixar carries front-loaded 2027 + price/reservation/LRT C8 hooks", () => {
  const ximenGuide = travelContent.travelGuides.find((g) => g.slug === "taipei-mrt-ximen");
  assert.equal(ximenGuide?.stationSlug, "ximen");
  assert.equal(travelContent.getFeaturedTravelGuideForStation("ximen")?.slug, "taipei-mrt-ximen");
  const pixarGuide = travelContent.travelGuides.find((g) => g.slug === "kaohsiung-mundo-pixar");
  assert.ok(pixarGuide);
  for (const pat of [/^2027/, /890/, /預約/, /C8/]) assert.match(pixarGuide.title, pat);
  for (const pat of [/^2027/, /890/, /930/, /預約時段/, /C8/]) assert.match(pixarGuide.description, pat);
});

test("travelMetadata & formatTravelSeoTitle enforce <=32-char CJK and display-width bounds idempotently without duplicate titles", () => {
  assert.equal(travelContent.formatTravelSeoTitle("旅行攻略", "zh-Hant"), "旅行攻略｜Savvy");
  assert.equal(travelContent.formatTravelSeoTitle("Travel Guides", "en"), "Travel Guides | Savvy");
  const formattedMedium = travelContent.formatTravelSeoTitle(
    "釜山海雲台一個人怎麼搭？尾浦、青沙浦的膠囊列車與海岸列車選票",
    "zh-Hant",
  );
  assert.ok(Array.from(formattedMedium).length <= travelContent.MAX_CJK_TRAVEL_TITLE_CHARS);
  assert.doesNotMatch(formattedMedium, /｜Savvy$/);

  const localeConfigs = [
    { locale: "zh-Hant", list: travelContent.travelGuides, pick: (g) => g.title, cjk: true },
    { locale: "zh-Hans", list: travelContent.zhCnTravelGuides, pick: (g) => g.zhHans.title, cjk: true },
    { locale: "en", list: travelContent.enTravelGuides, pick: (g) => g.en.title, cjk: false },
    { locale: "ja", list: travelContent.jaTravelGuides, pick: (g) => g.ja.title, cjk: true },
    { locale: "ko", list: travelContent.koTravelGuides, pick: (g) => g.ko.title, cjk: false },
  ];
  for (const { locale, list, pick, cjk } of localeConfigs) {
    const seen = new Map();
    for (const guide of list) {
      const meta = travelContent.travelMetadata(
        pick(guide),
        guide.description,
        travelContent.travelPathForLocale(guide.slug, locale),
        { locale },
      );
      const seoTitle = String(meta.title);
      const width = travelContent.travelTitleDisplayWidth(seoTitle);
      if (cjk) {
        assert.ok(Array.from(seoTitle).length <= travelContent.MAX_CJK_TRAVEL_TITLE_CHARS, `[${locale}] ${guide.slug}: ${seoTitle}`);
        assert.ok(width <= travelContent.MAX_CJK_TRAVEL_TITLE_WIDTH, `[${locale}] ${guide.slug}: ${seoTitle}`);
      } else {
        assert.ok(width <= travelContent.MAX_INTL_TRAVEL_TITLE_WIDTH, `[${locale}] ${guide.slug}: ${seoTitle}`);
      }
      assert.equal(seen.has(seoTitle), false, `[${locale}] duplicate title "${seoTitle}" on ${guide.slug}`);
      seen.set(seoTitle, guide.slug);
      assert.equal(travelContent.formatTravelSeoTitle(seoTitle, locale), seoTitle);
      assert.doesNotMatch(seoTitle, /[｜|:：,，、・／/+＋&＆\-–—（(]$/u);
    }
  }
  for (const sample of [
    "🍜".repeat(40),
    "A".repeat(120),
    "超長無標點連續標題測試".repeat(10),
    "北台灣冬季泡湯 6 選：北投／烏來／礁溪湯屋怎麼訂最省（附順住溫泉飯店 3 選",
    "   ｜Savvy   ",
  ]) {
    const zh = travelContent.formatTravelSeoTitle(sample, "zh-Hant");
    assert.ok(Array.from(zh).length <= travelContent.MAX_CJK_TRAVEL_TITLE_CHARS);
    assert.ok(travelContent.travelTitleDisplayWidth(zh) <= travelContent.MAX_CJK_TRAVEL_TITLE_WIDTH);
    assert.equal(travelContent.formatTravelSeoTitle(zh, "zh-Hant"), zh);
  }
});

test("TravelGuideViews renders SSR <img> thumbnails inside .guide-place-card and emits ItemList JSON-LD image + geo", () => {
  const ximenHtml = renderToStaticMarkup(React.createElement(TravelGuideView, { slug: "taipei-mrt-ximen", locale: "zh-Hant" }));
  const thumbMatches = [...ximenHtml.matchAll(/<img\b[^>]*class="[^"]*guide-place-thumb[^"]*"[^>]*>/g)];
  assert.equal(thumbMatches.length, 6);
  for (let i = 0; i < thumbMatches.length; i += 1) {
    const tag = thumbMatches[i][0];
    assert.ok(tag.includes(`src="/posts/taipei-mrt-ximen/pin-0${i + 1}.webp"`));
    assert.match(tag, /\bloading="lazy"/);
    assert.match(tag, /\bwidth="320"/);
    assert.match(tag, /\bheight="427"/);
    assert.match(tag, /\balt="[^"]+"/);
  }
  const ldJsonRaw = ximenHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(ldJsonRaw);
  const itemList = JSON.parse(ldJsonRaw)["@graph"].find((n) => n["@type"] === "ItemList");
  assert.equal(itemList.itemListElement.length, 6);
  for (let i = 0; i < 6; i += 1) {
    const entity = itemList.itemListElement[i].item;
    assert.equal(entity.image, `https://savvy.jeezlabs.io/posts/taipei-mrt-ximen/pin-0${i + 1}.webp`);
    assert.equal(entity.geo?.["@type"], "GeoCoordinates");
    assert.equal(typeof entity.geo?.latitude, "number");
    assert.equal(typeof entity.geo?.longitude, "number");
  }
  const pixarHtml = renderToStaticMarkup(React.createElement(TravelGuideView, { slug: "kaohsiung-mundo-pixar", locale: "zh-Hant" }));
  assert.doesNotMatch(pixarHtml, /guide-place-thumb/);
});

test("winter lamb hotpot and disk-backed /zh-tw/posts/[slug] surface real photo in og:image, Article.image, and SSR hero <img>", async () => {
  for (const [slug, expectedSrc] of [
    ["taipei-lamb-hot-pot-top-6", "/posts/taipei-minquan-west-road-food/pin-09.webp"],
    ["taipei-coffee-festival-top-10", "/posts/taipei-coffee-festival-top-10/01.webp"],
  ]) {
    const meta = await PostPageMod.generateMetadata({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });
    const ogImages = Array.isArray(meta.openGraph?.images) ? meta.openGraph.images : [];
    assert.ok(ogImages.some((img) => (typeof img === "string" ? img : String(img.url)).endsWith(expectedSrc)));
    const html = renderToStaticMarkup(await PostPageMod.default({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) }));
    assert.ok(html.includes(`src="${expectedSrc}"`) || html.includes("/trips/news-assets/taipei-coffee-festival-hero.webp"));
    const ldRaw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    const article = JSON.parse(ldRaw)["@graph"].find((n) => n["@type"] === "Article");
    assert.ok(article.image.some((u) => String(u).endsWith(expectedSrc)));
  }
});
