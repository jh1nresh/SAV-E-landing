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

const [directAnswersMod, metroPageMod, localizedMetroMod, travelViewsMod, postPageMod, designTokenMod] =
  await Promise.all([
    import("../../lib/seo-direct-answers.ts"),
    import("../../app/metro/[slug]/page.tsx"),
    import("../../app/components/LocalizedMetroViews.tsx"),
    import("../../app/components/TravelGuideViews.tsx"),
    import("../../app/zh-tw/posts/[slug]/page.tsx"),
    import("../../scripts/check-design-tokens.mjs"),
  ]);

const renderMetro = async (slug) =>
  renderToStaticMarkup(await metroPageMod.default({ params: Promise.resolve({ slug }) }));
const renderLocalizedMetro = (slug, locale) =>
  renderToStaticMarkup(React.createElement(localizedMetroMod.LocalizedMetroStationView, { slug, locale }));
const renderTravel = (slug, locale) =>
  renderToStaticMarkup(React.createElement(travelViewsMod.TravelGuideView, { slug, locale }));
const renderPost = async (slug, searchParams = {}) =>
  renderToStaticMarkup(await postPageMod.default({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(searchParams) }));

const TARGETS = [
  {
    route: "/metro/luzhou", surface: "metro", slug: "luzhou", locale: "zh-Hant",
    heading: "蘆洲長榮路餐廳推薦哪幾家？",
    terms: ["豐雞號（蘆洲店）", "和正農作（蘆洲長榮店）", "甘釜京韓日燒肉料理專門店", "Grasso胖肚子小餐館", "幽默廚房"],
    render: () => renderMetro("luzhou"),
  },
  {
    route: "/metro/st-ignatius-high-school", surface: "metro", slug: "st-ignatius-high-school", locale: "zh-Hant",
    heading: "徐匯廣場有什麼好吃的？附近推薦餐廳整理",
    terms: ["瀨戶老阿伯甜不辣專賣店（蘆洲總店）", "香草與塩", "黑邦廚房", "合之屋", "老屋咖啡"],
    render: () => renderMetro("st-ignatius-high-school"),
  },
  {
    route: "/metro/nanshijiao", surface: "metro", slug: "nanshijiao", locale: "zh-Hant",
    heading: "南勢角捷運站 4 號出口有哪些必吃美食？",
    terms: ["阿薇緬甸小吃店", "786 李園清真小吃", "祥鈺港式茶樓", "豆司苑", "南勢角陽春麵"],
    render: () => renderMetro("nanshijiao"),
  },
  {
    route: "/ja/metro/songshan-airport", surface: "metro", slug: "songshan-airport", locale: "ja",
    heading: "台北松山空港の国際線レストラン・フードコート（保安検査前・後）おすすめは？",
    terms: ["品川蘭 松山機場店", "貓下去敦北俱樂部", "十二籃粥火鍋 敦北店"],
    render: () => renderLocalizedMetro("songshan-airport", "ja"),
  },
  {
    route: "/en/travel/shanghai-bib-gourmand", surface: "travel", slug: "shanghai-bib-gourmand", locale: "en",
    heading: "What are the best Michelin Bib Gourmand restaurants in Shanghai (2027)?",
    terms: ["Da Hu Chun", "Lai Lai Xiao Long", "Lan Xin Restaurant", "Chun Restaurant", "Hao Sheng Restaurant", "Godly Vegetarian"],
    render: () => renderTravel("shanghai-bib-gourmand", "en"),
  },
  {
    route: "/zh-tw/travel/busan-haeundae-capsule-or-beach-train", surface: "travel", slug: "busan-haeundae-capsule-or-beach-train", locale: "zh-Hant",
    heading: "海雲台藍線公園尾浦站怎麼搭？海岸列車需要預約嗎？",
    terms: ["中洞站 7 號出口", "青沙浦", "松亭", "Visit Busan Pass"],
    render: () => renderTravel("busan-haeundae-capsule-or-beach-train", "zh-Hant"),
  },
  {
    route: "/zh-tw/travel/kaohsiung-mundo-pixar", surface: "travel", slug: "kaohsiung-mundo-pixar", locale: "zh-Hant",
    heading: "高雄皮克斯展門票怎麼買？需要實名制與預約時段嗎？",
    terms: ["輕軌 C8 高雄展覽館站", "NT$890", "NT$930", "不採實名制"],
    render: () => renderTravel("kaohsiung-mundo-pixar", "zh-Hant"),
  },
  {
    route: "/zh-tw/posts/taipei-lamb-hot-pot-top-6", surface: "post", slug: "taipei-lamb-hot-pot-top-6", locale: "zh-Hant",
    heading: "台北羊肉爐推薦哪幾家？紅燒與清燉名店怎麼選？",
    terms: ["下港吔", "林家", "車庫", "莫宰羊", "阿財", "義村"],
    render: () => renderPost("taipei-lamb-hot-pot-top-6"),
  },
  {
    route: "/zh-tw/posts/taipei-sesame-oil-chicken-top-6", surface: "post", slug: "taipei-sesame-oil-chicken-top-6", locale: "zh-Hant",
    heading: "台北麻油雞推薦哪一家？正宗風味與湯頭怎麼比較？",
    terms: ["阿男麻油雞", "阿圖麻油雞", "環記麻油雞", "麗姐麻油雞", "全記麻油雞", "阿柱麻油雞"],
    render: () => renderPost("taipei-sesame-oil-chicken-top-6"),
  },
];

const decodeHtml = (s) =>
  s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
const countSentences = (text, locale) =>
  locale === "en" ? text.split(/\.(?:\s+|$)/).filter((p) => p.trim()).length : (text.match(/。/g) ?? []).length;
const ALLOWED_LATIN_NON_EN = new Set(["Grasso", "NT", "MRT", "QR", "Code", "Klook", "KKday", "Visit", "Busan", "Pass", "C8"]);

test("all 9 GSC target routes render exact-match <h2> + 2-sentence direct answer in SSR HTML with single FAQPage and zero duplicate <h2>s", async () => {
  assert.equal(directAnswersMod.SEO_DIRECT_ANSWERS.length, 9);
  for (const t of TARGETS) {
    const entry = directAnswersMod.getDirectAnswer(t.surface, t.slug, t.locale);
    assert.ok(entry && entry.heading === t.heading, `entry mismatch on ${t.route}`);
    assert.equal(countSentences(entry.answer, t.locale), 2, `expected 2 sentences on ${t.route}`);
    if (t.locale !== "en") {
      const unexpected = (`${entry.heading} ${entry.answer}`.match(/[A-Za-z][A-Za-z0-9]*/g) ?? []).filter(
        (tok) => !ALLOWED_LATIN_NON_EN.has(tok),
      );
      assert.deepEqual(unexpected, [], `English leakage on ${t.route}: ${unexpected.join(", ")}`);
    }

    const html = await t.render();
    const h2 = html.match(/<h2[^>]*id="direct-answer-heading"[^>]*>([\s\S]*?)<\/h2>/);
    const p = html.match(/<p[^>]*class="guide-direct-answer-copy"[^>]*>([\s\S]*?)<\/p>/);
    assert.ok(h2 && decodeHtml(h2[1]) === t.heading, `${t.route} missing exact <h2>`);
    assert.ok(p && decodeHtml(p[1]) === entry.answer, `${t.route} missing exact answer <p>`);
    for (const term of t.terms) assert.ok(entry.answer.includes(term), `${t.route} missing term "${term}"`);

    const allH2s = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => decodeHtml(m[1]));
    assert.equal(new Set(allH2s).size, allH2s.length, `${t.route} duplicate <h2> detected`);

    const faqNodes = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .flatMap((m) => { const g = JSON.parse(m[1]); return Array.isArray(g["@graph"]) ? g["@graph"] : [g]; })
      .filter((n) => n?.["@type"] === "FAQPage");
    assert.equal(faqNodes.length, 1, `${t.route} must emit exactly 1 FAQPage`);
    assert.equal(faqNodes[0].mainEntity[0]?.name, t.heading);
    assert.equal(faqNodes[0].mainEntity[0]?.acceptedAnswer?.text, entry.answer);
  }
});

test("locale isolation & counterexamples: non-targeted locales/routes omit direct-answer block", async () => {
  const negatives = [
    ["/metro/songshan-airport", () => renderMetro("songshan-airport")],
    ["/ko/metro/songshan-airport", () => renderLocalizedMetro("songshan-airport", "ko")],
    ["/zh-tw/travel/shanghai-bib-gourmand", () => renderTravel("shanghai-bib-gourmand", "zh-Hant")],
    ["/en/travel/busan-haeundae-capsule-or-beach-train", () => renderTravel("busan-haeundae-capsule-or-beach-train", "en")],
    ["/zh-tw/posts/taipei-lamb-hot-pot-top-6?lang=en", () => renderPost("taipei-lamb-hot-pot-top-6", { lang: "en" })],
  ];
  for (const [label, render] of negatives) {
    assert.doesNotMatch(await render(), /id="direct-answer"/, `unexpected direct-answer on ${label}`);
  }
});

test("zero fabrication & design tokens: every grounded term exists verbatim in repo datasets and passes token checks", () => {
  const metroPub = JSON.parse(readFileSync(resolve(repoRoot, "app/metro/metro.public.json"), "utf8"));
  const metroBySlug = new Map([...(metroPub.foodStations ?? []), ...(metroPub.shanghaiFoodStations ?? [])].map((s) => [s.slug, s]));
  const postBySlug = new Map((JSON.parse(readFileSync(resolve(repoRoot, "lib/editorial.public.json"), "utf8")).threads ?? []).map((p) => [p.slug, p]));

  for (const t of TARGETS) {
    const blob =
      t.surface === "metro"
        ? JSON.stringify(metroBySlug.get(t.slug))
        : t.surface === "travel"
          ? readFileSync(resolve(repoRoot, `content/travel/${t.slug}.json`), "utf8")
          : JSON.stringify(postBySlug.get(t.slug));
    for (const term of t.terms) assert.ok(blob.includes(term), `${t.route} dataset missing "${term}"`);
  }

  const tokenResult = designTokenMod.runDesignTokenChecks(repoRoot);
  assert.equal(tokenResult.ok, true, `design-token violations:\n${tokenResult.violations.join("\n")}`);
});
