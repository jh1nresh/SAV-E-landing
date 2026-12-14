import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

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
const networkMod = await import("../../lib/metro-lines-network.mjs");
const metroMod = await import("../../lib/metro.ts");
const editorialMod = await import("../../lib/metro-editorial.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const markdownMod = await import("../../lib/markdown.ts");
const proxyMod = await import("../../proxy.ts");
const travelContentMod = await import("../../app/zh-tw/travel/content.ts");

const EXPECTED_LINE_SLUGS = {
  R: "red-line",
  BL: "blue-line",
  G: "green-line",
  O: "orange-line",
  BR: "brown-line",
  Y: "circular-line",
};

const CJK_RE = /[\u4e00-\u9fff]/;
const ORIGIN = "https://savvy.jeezlabs.io";
const EXPECTED_DOC_CACHE = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";

function makeReq(path, { method = "GET", accept = "*/*" } = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method,
    headers: accept ? { Accept: accept } : {},
  });
}

test("deterministic line slug mapping from TAIPEI_LINES rejects unknown and prototype-key slugs", () => {
  assert.equal(networkMod.TAIPEI_LINES.length, 6);
  assert.deepEqual(
    networkMod.TAIPEI_LINE_SLUGS,
    Object.values(EXPECTED_LINE_SLUGS),
  );

  for (const [code, slug] of Object.entries(EXPECTED_LINE_SLUGS)) {
    const line = networkMod.getTaipeiLineBySlug(slug);
    assert.ok(line, `missing line for slug ${slug}`);
    assert.equal(line.code, code);
    assert.equal(line.slug, slug);
    assert.equal(networkMod.taipeiLineHubPath(code), `/en/metro/lines/${slug}`);
    assert.equal(networkMod.taipeiLineHubPath(slug), `/en/metro/lines/${slug}`);
  }

  // Adversarial & prototype-key counterexamples
  for (const bad of ["", "RED-LINE", "purple-line", "__proto__", "constructor", "toString", "valueOf", null, undefined, 42]) {
    assert.equal(networkMod.getTaipeiLineBySlug(bad), undefined, `unexpected hit for ${String(bad)}`);
    assert.equal(networkMod.taipeiLineHubPath(bad), null, `unexpected path for ${String(bad)}`);
  }

  // Official Taipei MRT station code formatting (including branches + boundary rejections)
  assert.equal(networkMod.formatTaipeiStationCode("R", 1), "R01");
  assert.equal(networkMod.formatTaipeiStationCode("R", 22.5), "R22A");
  assert.equal(networkMod.formatTaipeiStationCode("G", 3.5), "G03A");
  assert.equal(networkMod.formatTaipeiStationCode("O", 50), "O50");
  assert.equal(networkMod.formatTaipeiStationCode("Y", 16), "Y16");
  assert.equal(networkMod.formatTaipeiStationCode("R", 0), "");
  assert.equal(networkMod.formatTaipeiStationCode("R", -5), "");
  assert.equal(networkMod.formatTaipeiStationCode("R", Number.NaN), "");
  assert.equal(networkMod.formatTaipeiStationCode("constructor", 1), "");
});

test("all 6 line hubs preserve strict lineOrder sorting, factual coverage, zero CJK leakage, and valid JSON-LD", () => {
  const taipeiStations = metroMod.getFoodStations();
  const validSlugs = new Set(taipeiStations.map((s) => s.slug));
  const titles = new Set();

  for (const line of networkMod.TAIPEI_LINES) {
    const data = editorialMod.getTaipeiLineHubData(line, taipeiStations);
    assert.ok(data.covered.length > 0, `${line.slug} should have covered stations`);
    assert.ok(data.totalShops > 0, `${line.slug} should have verified shops`);

    // Strictly ascending lineOrder[code], zero duplicates, zero fabricated stations
    const seenSlugs = new Set();
    for (let i = 0; i < data.covered.length; i += 1) {
      const entry = data.covered[i];
      assert.ok(validSlugs.has(entry.station.slug), `${line.slug} fabricated station ${entry.station.slug}`);
      assert.equal(seenSlugs.has(entry.station.slug), false, `${line.slug} duplicate station ${entry.station.slug}`);
      seenSlugs.add(entry.station.slug);
      assert.equal(entry.order, entry.network.lineOrder[line.code], `${line.slug} order mismatch`);
      if (i > 0) {
        assert.ok(
          data.covered[i - 1].order < entry.order,
          `${line.slug} station order not strictly ascending at ${entry.station.slug}`,
        );
      }
      assert.ok(entry.stationCode.startsWith(line.code), `${line.slug} bad station code ${entry.stationCode}`);
    }

    // Pure English metadata & unique titles
    const title = editorialMod.enLineHubTitle(line);
    const desc = editorialMod.enLineHubDescription(line, data);
    const intro = editorialMod.enLineHubIntro(line, data);
    const faqs = editorialMod.enLineHubFaq(line, data);

    assert.equal(titles.has(title), false, `duplicate line hub title: ${title}`);
    titles.add(title);
    assert.match(title, /^Best Local Food Along Taipei .+ \(.+ Line MRT\) \| Savvy$/);
    assert.equal(CJK_RE.test(title), false, `CJK leaked in title for ${line.slug}: ${title}`);
    assert.equal(CJK_RE.test(desc), false, `CJK leaked in description for ${line.slug}: ${desc}`);
    assert.equal(CJK_RE.test(intro), false, `CJK leaked in intro for ${line.slug}: ${intro}`);
    assert.ok(desc.length >= 80 && desc.length <= 180, `${line.slug} description length out of bounds: ${desc.length}`);
    assert.ok(faqs.length >= 3 && faqs.length <= 4, `${line.slug} expected 3-4 FAQs, got ${faqs.length}`);
    for (const faq of faqs) {
      assert.equal(CJK_RE.test(faq.question), false, `CJK leaked in FAQ question on ${line.slug}`);
      assert.equal(CJK_RE.test(faq.answer), false, `CJK leaked in FAQ answer on ${line.slug}`);
    }

    // JSON-LD: CollectionPage + ItemList (matching station order) + BreadcrumbList + FAQPage (1:1)
    const schema = editorialMod.enLineHubSchema({
      origin: ORIGIN,
      line,
      title,
      description: desc,
      entries: data.covered,
      faqs,
    });
    const graph = schema["@graph"];
    const collection = graph.find((n) => n["@type"] === "CollectionPage");
    const itemList = graph.find((n) => n["@type"] === "ItemList");
    const breadcrumb = graph.find((n) => n["@type"] === "BreadcrumbList");
    const faqNode = graph.find((n) => n["@type"] === "FAQPage");

    assert.ok(collection && collection.inLanguage === "en");
    assert.equal(collection.url, `${ORIGIN}/en/metro/lines/${line.slug}`);
    assert.ok(itemList && itemList.numberOfItems === data.covered.length);
    assert.deepEqual(
      itemList.itemListElement.map((el) => el.url),
      data.covered.map((e) => `${ORIGIN}/en/metro/${e.station.slug}`),
      `${line.slug} ItemList JSON-LD must match ordered covered stations 1:1`,
    );
    assert.ok(breadcrumb && breadcrumb.itemListElement.length === 3);
    assert.equal(breadcrumb.itemListElement[1].item, `${ORIGIN}/en/metro`);
    assert.equal(breadcrumb.itemListElement[2].item, `${ORIGIN}/en/metro/lines/${line.slug}`);
    assert.ok(faqNode && faqNode.inLanguage === "en");
    assert.equal(faqNode.mainEntity.length, faqs.length);

    const serialized = JSON.stringify(schema);
    assert.equal(CJK_RE.test(serialized), false, `CJK leaked in JSON-LD for ${line.slug}`);
    assert.equal(hasUnapprovedVendorMention(serialized), false, `unapproved vendor in JSON-LD for ${line.slug}`);

    // All mapped travel guide slugs exist in enTravelGuides
    const enTravelSlugs = new Set(travelContentMod.enTravelGuides.map((g) => g.slug));
    const mappedGuides = editorialMod.TAIPEI_LINE_TRAVEL_SLUGS[line.code] ?? [];
    assert.ok(mappedGuides.length >= 2, `${line.slug} should map >= 2 English travel guides`);
    for (const guideSlug of mappedGuides) {
      assert.ok(enTravelSlugs.has(guideSlug), `${line.slug} references missing travel guide ${guideSlug}`);
    }
  }

  // Circular Line (Y) factual accuracy: 4 covered transfer hubs out of 14, zero fabricated stops
  const yData = editorialMod.getTaipeiLineHubData(networkMod.getTaipeiLineBySlug("circular-line"), taipeiStations);
  assert.equal(yData.totalNetworkStations, 14);
  assert.deepEqual(
    yData.covered.map((e) => e.station.slug),
    ["dapinglin", "jingan", "banqiao", "touqianzhuang"],
  );
  assert.equal(yData.uncoveredCount, 10);

  // Boundary counterexample: empty station array never produces malformed strings
  const emptyData = editorialMod.getTaipeiLineHubData(networkMod.getTaipeiLineBySlug("red-line"), []);
  assert.equal(emptyData.covered.length, 0);
  assert.deepEqual(editorialMod.enLineHubFaq(emptyData.line, emptyData), []);
  assert.doesNotMatch(editorialMod.enLineHubIntro(emptyData.line, emptyData), /\(\)|undefined|NaN/);
});

test("sitemap(), markdownFor(), proxy.ts, /llms.txt, and /llms-full.txt cover all 6 MRT line hubs cleanly", async () => {
  const entries = sitemapMod.default();
  const byUrl = new Map(entries.map((e) => [e.url, e]));
  const llms = markdownMod.getLlmsText();
  const llmsFull = markdownMod.getLlmsFullText();
  const enMetroMd = markdownMod.markdownFor("/en/metro");
  const taipeiStations = metroMod.getFoodStations();

  for (const line of networkMod.TAIPEI_LINES) {
    const hubPath = `/en/metro/lines/${line.slug}`;
    const fullUrl = `${ORIGIN}${hubPath}`;

    // 1. Sitemap includes line hub with YYYY-MM-DD lastModified
    const sitemapEntry = byUrl.get(fullUrl);
    assert.ok(sitemapEntry, `sitemap.ts missing ${fullUrl}`);
    assert.match(String(sitemapEntry.lastModified), /^\d{4}-\d{2}-\d{2}$/, `invalid lastModified for ${fullUrl}`);

    // 2. markdownFor() returns valid English Markdown with station links & memoizes
    const mdA = markdownMod.markdownFor(hubPath);
    const mdB = markdownMod.markdownFor(hubPath);
    assert.ok(mdA && mdA.startsWith(`# ${editorialMod.enLineHubTitle(line)}`), `${hubPath} bad markdown header`);
    assert.equal(mdA, mdB, `${hubPath} markdown must memoize`);
    assert.equal(hasUnapprovedVendorMention(mdA), false, `${hubPath} markdown triggered vendor check`);

    const data = editorialMod.getTaipeiLineHubData(line, taipeiStations);
    for (const entry of data.covered) {
      assert.ok(
        mdA.includes(`${ORIGIN}/en/metro/${entry.station.slug}`),
        `${hubPath} markdown missing station link /en/metro/${entry.station.slug}`,
      );
    }

    // 3. Explicit .md and negotiated Accept: text/markdown via proxy.ts
    const explicitRes = proxyMod.proxy(makeReq(`${hubPath}.md`));
    assert.equal(explicitRes.status, 200, `${hubPath}.md status`);
    assert.equal(explicitRes.headers.get("content-type"), "text/markdown; charset=utf-8");
    assert.equal(explicitRes.headers.get("cache-control"), EXPECTED_DOC_CACHE);
    assert.equal(explicitRes.headers.get("vary"), "Accept");

    const negotiatedRes = proxyMod.proxy(makeReq(hubPath, { accept: "text/markdown" }));
    assert.equal(negotiatedRes.status, 200, `Accept: text/markdown on ${hubPath}`);
    assert.equal(negotiatedRes.headers.get("cache-control"), "private, no-store");
    assert.equal(negotiatedRes.headers.get("vary"), "Accept");

    // 4. Cross-links in /llms.txt, /llms-full.txt, and /en/metro markdown
    assert.ok(llms.includes(`${hubPath}.md`), `/llms.txt missing ${hubPath}.md`);
    assert.ok(llmsFull.includes(`${hubPath}.md`), `/llms-full.txt missing ${hubPath}.md`);
    assert.ok(enMetroMd && enMetroMd.includes(hubPath), `/en/metro markdown missing ${hubPath}`);
  }

  // Unknown line slugs must return null in markdownFor() and 404 in proxy.ts
  for (const badPath of [
    "/en/metro/lines/not-a-line",
    "/en/metro/lines/constructor",
    "/en/metro/lines/red-line/extra",
    "/en/metro/lines/",
  ]) {
    assert.equal(markdownMod.markdownFor(badPath), null, `expected null markdown for ${badPath}`);
  }
  const missingLineMd = proxyMod.proxy(makeReq("/en/metro/lines/not-a-line.md"));
  assert.equal(missingLineMd.status, 404);
  assert.equal(missingLineMd.headers.get("cache-control"), "private, no-store");
});

test("bidirectional cross-links exist across /en/metro, /en/metro/[slug], and /en/metro/lines/[line]", () => {
  // 1. Every Taipei station badge carries a valid hubPath; Shanghai badges do not
  for (const station of metroMod.getFoodStations()) {
    const badges = editorialMod.stationLineBadges(station);
    assert.ok(badges.length >= 1, `${station.slug} missing line badges`);
    for (const badge of badges) {
      assert.match(badge.hubPath ?? "", /^\/en\/metro\/lines\/(?:red|blue|green|orange|brown|circular)-line$/);
    }
    const stationMd = markdownMod.markdownFor(`/en/metro/${station.slug}`);
    assert.ok(stationMd && stationMd.includes(badges[0].hubPath), `/en/metro/${station.slug} markdown missing line hub link`);
  }
  for (const station of metroMod.getShanghaiFoodStations()) {
    for (const badge of editorialMod.stationLineBadges(station)) {
      assert.equal(badge.hubPath, undefined, `Shanghai station ${station.slug} should not link to Taipei line hubs`);
    }
  }

  // 2. Source route wiring checks
  const enMetroPage = readFileSync(resolve(repoRoot, "app/en/metro/page.tsx"), "utf8");
  const enStationPage = readFileSync(resolve(repoRoot, "app/en/metro/[slug]/page.tsx"), "utf8");
  const lineHubPage = readFileSync(resolve(repoRoot, "app/en/metro/lines/[line]/page.tsx"), "utf8");

  assert.match(enMetroPage, /Browse by Taipei MRT Line/);
  assert.match(enMetroPage, /\/en\/metro\/lines\/\$\{line\.slug\}/);
  assert.match(enStationPage, /badge\.hubPath/);
  assert.match(enStationPage, /line\.hubPath/);
  assert.match(lineHubPage, /export const dynamicParams = false/);
  assert.match(lineHubPage, /TAIPEI_LINE_SLUGS/);
  assert.match(lineHubPage, /<main className="guide-shell/);
});
