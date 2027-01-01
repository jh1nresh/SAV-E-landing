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
const { enGuides, enGuidePath } = await import("../../app/en/guides/content.ts");
const { organizingGuideSchema } = await import("../../lib/organizing-guide-schema.mjs");
const { getAffiliatesForPage } = await import("../../lib/affiliates-core.mjs");
const markdownMod = await import("../../lib/markdown.ts");
const socialMod = await import("../../lib/social-places.ts");
const engineMod = await import("../../lib/clean-review-engine.ts");
const sitemapMod = await import("../../app/sitemap.ts");

const BATCH1_SLUGS = [
  {
    slug: "mapstr-alternatives",
    competitor: "Mapstr",
    minTables: 1,
    minFaqs: 5,
    lowBiasNeedle: "Where Mapstr Still Beats Savvy",
  },
  {
    slug: "google-maps-saved-places-alternatives",
    competitor: "Google Maps",
    minTables: 1,
    minFaqs: 5,
    lowBiasNeedle: "Where Google Maps Still Wins",
  },
  {
    slug: "triply-vs-savvy",
    competitor: "Triply",
    minTables: 2,
    minFaqs: 5,
    lowBiasNeedle: "Choose Triply Over Savvy",
  },
];

test("P1 BoFu Batch 1 guides emit complete AEO structure, live catalog stats, canonical pricing, JSON-LD, Markdown, sitemap, llms.txt & dedicated affiliates", async () => {
  const socialSummary = socialMod.getSocialPlaceSummary();
  const catalogStats = engineMod.getCatalogStats();
  const livePlaces = socialSummary.summary.total_places.toLocaleString("en-US");
  const liveCities = String(catalogStats.cities_covered);
  const llmsTxt = markdownMod.getLlmsText();
  const sitemapEntries = await sitemapMod.default();
  const sitemapUrls = new Set(sitemapEntries.map((entry) => entry.url));

  assert.ok(
    Buffer.byteLength(llmsTxt, "utf8") <= 12 * 1024,
    `/llms.txt must stay <= 12 KB after adding BoFu links (got ${Buffer.byteLength(llmsTxt, "utf8")} bytes)`,
  );

  for (const target of BATCH1_SLUGS) {
    const guide = enGuides.find((g) => g.slug === target.slug);
    assert.ok(guide, `missing EN BoFu guide ${target.slug}`);
    assert.ok(guide.publishedAt && guide.updatedAt, `${target.slug} must have publishedAt and updatedAt`);
    assert.ok(Array.isArray(guide.tldr) && guide.tldr.length >= 4, `${target.slug} must have >= 4 TL;DR bullets`);
    assert.ok(guide.disclosure.toLowerCase().includes("full disclosure"), `${target.slug} must include bias disclosure`);

    const blob = JSON.stringify(guide);
    assert.ok(blob.includes(target.competitor), `${target.slug} must name ${target.competitor}`);
    assert.ok(blob.includes(target.lowBiasNeedle), `${target.slug} must include explicit low-bias section "${target.lowBiasNeedle}"`);
    assert.ok(blob.includes(livePlaces), `${target.slug} must cite live verified places (${livePlaces})`);
    assert.ok(blob.includes(`${liveCities} cities`), `${target.slug} must cite live cities (${liveCities} cities)`);
    assert.ok(blob.includes("$6.99") && blob.includes("$39.99"), `${target.slug} must cite canonical Pro pricing`);
    assert.ok(blob.includes("50") && blob.includes("10 daily"), `${target.slug} must cite canonical Free tier limits`);
    assert.doesNotMatch(blob, /5,127|\b73\s*cities|15 saved places/i, `${target.slug} must never cite stale stats/limits`);

    const tables = guide.sections.flatMap((s) => s.blocks.filter((b) => b.type === "table"));
    assert.ok(tables.length >= target.minTables, `${target.slug} expected >= ${target.minTables} HTML tables`);
    for (const tbl of tables) {
      assert.ok(Array.isArray(tbl.rows) && tbl.rows.length >= 4, `${target.slug} table must have header + >= 3 rows`);
    }

    // Connected JSON-LD: Article + Person + BreadcrumbList + HowTo + FAQPage
    const schema = organizingGuideSchema(guide, ORIGIN, { locale: "en" });
    const graph = schema["@graph"];
    const article = graph.find((n) => n["@type"] === "Article");
    const howTo = graph.find((n) => n["@type"] === "HowTo");
    const faq = graph.find((n) => n["@type"] === "FAQPage");
    assert.ok(article && article.author?.["@type"] === "Person", `${target.slug} missing Article/Person schema`);
    assert.ok(howTo && howTo.step.length >= 1, `${target.slug} missing HowTo schema`);
    assert.ok(faq && faq.mainEntity.length >= target.minFaqs, `${target.slug} expected >= ${target.minFaqs} FAQPage entries`);

    // Markdown mirror, /llms.txt, and /sitemap.xml
    const canonicalPath = enGuidePath(target.slug);
    const md = markdownMod.markdownFor(canonicalPath);
    assert.ok(md && md.startsWith("# ") && md.includes("## TL;DR Key Findings"), `${target.slug} missing Markdown mirror`);
    assert.ok(llmsTxt.includes(`${canonicalPath}.md`), `/llms.txt must link ${canonicalPath}.md`);
    assert.ok(sitemapUrls.has(`${ORIGIN}${canonicalPath}`), `sitemap.xml must include ${ORIGIN}${canonicalPath}`);

    // Dedicated non-generic affiliate seeds
    const offers = getAffiliatesForPage("guide", target.slug, { locale: "en" });
    assert.ok(offers.length >= 4, `${target.slug} expected >= 4 dedicated EN affiliate offers`);
    assert.equal(offers[0].merchant, "tripcom");
    assert.equal(offers[0].primary, true);
  }
});
