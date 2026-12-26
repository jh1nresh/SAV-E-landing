import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

registerHooks({
  resolve(specifier, context, nextResolve) {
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

const ORIGIN = "https://savvy.jeezlabs.io";
const { guides, guidePath } = await import("../../app/zh-tw/guides/content.ts");
const { zhCnGuides, zhCnGuidePath } = await import("../../app/zh-cn/guides/content.ts");
const { organizingGuideSchema } = await import("../../lib/organizing-guide-schema.mjs");
const { getAffiliatesForPage } = await import("../../lib/affiliates-core.mjs");
const markdownMod = await import("../../lib/markdown.ts");
const socialMod = await import("../../lib/social-places.ts");
const engineMod = await import("../../lib/clean-review-engine.ts");
const sitemapMod = await import("../../app/sitemap.ts");

const BATCH2_ZH_SLUGS = [
  {
    slug: "verevel-vs-savvy",
    competitor: "Verevel",
    lowBiasNeedle: "什麼情況選 Verevel 更適合你",
    minTables: 2,
    minFaqs: 5,
  },
  {
    slug: "cunchilai-vs-savvy",
    competitor: "存起來",
    lowBiasNeedle: "什麼情況選「存起來」更適合你",
    minTables: 2,
    minFaqs: 5,
  },
];

test("P1 BoFu Batch 2 zh-TW + zh-CN guides emit complete AEO structure, live catalog stats, canonical pricing, JSON-LD, Markdown, sitemap, llms.txt & dedicated affiliates", async () => {
  const socialSummary = socialMod.getSocialPlaceSummary();
  const catalogStats = engineMod.getCatalogStats();
  const livePlaces = socialSummary.summary.total_places.toLocaleString("en-US");
  const liveCities = String(catalogStats.cities_covered);
  const llmsTxt = markdownMod.getLlmsText();
  const sitemapEntries = await sitemapMod.default();
  const sitemapUrls = new Set(sitemapEntries.map((entry) => entry.url));

  assert.ok(
    Buffer.byteLength(llmsTxt, "utf8") <= 12 * 1024,
    `/llms.txt must stay <= 12 KB after adding Batch 2 zh links (got ${Buffer.byteLength(llmsTxt, "utf8")} bytes)`,
  );

  for (const target of BATCH2_ZH_SLUGS) {
    const guide = guides.find((g) => g.slug === target.slug);
    assert.ok(guide, `missing zh-TW BoFu guide ${target.slug}`);
    assert.ok(guide.publishedAt && guide.updatedAt, `${target.slug} must have publishedAt and updatedAt`);
    assert.ok(Array.isArray(guide.tldr) && guide.tldr.length >= 4, `${target.slug} must have >= 4 TL;DR bullets`);

    const zhCnGuide = zhCnGuides.find((g) => g.slug === target.slug);
    assert.ok(zhCnGuide, `missing zh-CN auto-mirrored guide ${target.slug}`);
    assert.ok(Array.isArray(zhCnGuide.tldr) && zhCnGuide.tldr.length >= 4, `zh-CN ${target.slug} must preserve TL;DR`);

    const blob = JSON.stringify(guide);
    assert.ok(blob.includes(target.competitor), `${target.slug} must name ${target.competitor}`);
    assert.ok(blob.includes("利益揭露"), `${target.slug} must include explicit bias disclosure`);
    assert.ok(blob.includes(target.lowBiasNeedle), `${target.slug} must include low-bias section "${target.lowBiasNeedle}"`);
    assert.ok(blob.includes(livePlaces), `${target.slug} must cite live verified places (${livePlaces})`);
    assert.ok(blob.includes(liveCities), `${target.slug} must cite live cities (${liveCities})`);
    assert.ok(blob.includes("$6.99") && blob.includes("$39.99"), `${target.slug} must cite canonical Pro pricing`);
    assert.ok(blob.includes("50") && blob.includes("10"), `${target.slug} must cite canonical Free tier limits`);
    assert.doesNotMatch(blob, /5,127|73\s*座城市|15\s*個地點/i, `${target.slug} must never cite stale stats/limits`);
    assert.doesNotMatch(blob, /https:\/\/savvy\.jeezlabs\.io\/explore\?tab=planner/, `${target.slug} must not embed query-string full URL that fails markdownFor checks`);

    const tables = guide.sections.flatMap((s) => s.blocks.filter((b) => b.type === "table"));
    assert.ok(tables.length >= target.minTables, `${target.slug} expected >= ${target.minTables} HTML tables`);
    for (const tbl of tables) {
      assert.ok(Array.isArray(tbl.rows) && tbl.rows.length >= 5, `${target.slug} table must have header + >= 4 rows`);
      assert.ok(tbl.rows[0].length <= 4, `${target.slug} table should stay <= 4 columns for readable mobile & desktop layout`);
    }

    // Connected JSON-LD: Article + Person + BreadcrumbList + HowTo + FAQPage
    const schema = organizingGuideSchema(guide, ORIGIN);
    const graph = schema["@graph"];
    const article = graph.find((n) => n["@type"] === "Article");
    const howTo = graph.find((n) => n["@type"] === "HowTo");
    const faq = graph.find((n) => n["@type"] === "FAQPage");
    assert.ok(article && article.author?.["@type"] === "Person", `${target.slug} missing Article/Person schema`);
    assert.ok(howTo && howTo.step.length >= 1, `${target.slug} missing HowTo schema`);
    assert.ok(faq && faq.mainEntity.length >= target.minFaqs, `${target.slug} expected >= ${target.minFaqs} FAQPage entries`);

    // Markdown mirrors (zh-TW & zh-CN), /llms.txt, and /sitemap.xml
    const zhTwCanonical = guidePath(target.slug);
    const zhCnCanonical = zhCnGuidePath(target.slug);
    const mdTw = markdownMod.markdownFor(zhTwCanonical);
    const mdCn = markdownMod.markdownFor(zhCnCanonical);
    assert.ok(mdTw && mdTw.startsWith("# ") && mdTw.includes("## TL;DR 核心數據摘要"), `${target.slug} missing zh-TW Markdown mirror`);
    assert.ok(mdCn && mdCn.startsWith("# ") && mdCn.includes("## TL;DR 核心数据摘要"), `${target.slug} missing zh-CN Markdown mirror`);
    assert.ok(llmsTxt.includes(`${zhTwCanonical}.md`), `/llms.txt must link ${zhTwCanonical}.md`);
    assert.ok(sitemapUrls.has(`${ORIGIN}${zhTwCanonical}`), `sitemap.xml must include ${ORIGIN}${zhTwCanonical}`);
    assert.ok(sitemapUrls.has(`${ORIGIN}${zhCnCanonical}`), `sitemap.xml must include ${ORIGIN}${zhCnCanonical}`);

    // Dedicated non-generic affiliate seeds
    const offers = getAffiliatesForPage("guide", target.slug, { locale: "zh-Hant" });
    assert.ok(offers.length >= 4, `${target.slug} expected >= 4 dedicated zh-TW affiliate offers`);
    assert.equal(offers[0].merchant, "tripcom");
    assert.equal(offers[0].primary, true);
  }
});
