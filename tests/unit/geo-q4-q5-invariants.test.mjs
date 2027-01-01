import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") return nextResolve("next/server.js", context);
    let base = null;
    if (specifier.startsWith("@/")) base = resolve(repoRoot, specifier.slice(2));
    else if (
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

const markdownMod = await import("../../lib/markdown.ts");

function readJson(relPath) {
  return JSON.parse(readFileSync(resolve(repoRoot, relPath), "utf8"));
}

test("taipei-101-food bilingual travel guide covers verified Q4 consensus tiers and cross-links", () => {
  const guide = readJson("content/travel/taipei-101-food.json");
  assert.equal(guide.slug, "taipei-101-food");
  assert.equal(guide.stationSlug, "taipei-101-world-trade-center");
  assert.match(guide.date, ISO_DATE_RE);
  assert.ok(Array.isArray(guide.tldr) && guide.tldr.length >= 3);
  assert.ok(Array.isArray(guide.places) && guide.places.length >= 6);
  assert.ok(Array.isArray(guide.sections) && guide.sections.length >= 3);
  assert.ok(Array.isArray(guide.faqs) && guide.faqs.length >= 3);

  for (const p of guide.places) {
    assert.ok(p.name && p.nameEn, "place missing bilingual name");
    assert.ok(p.localAddress, `place ${p.name} missing localAddress`);
    assert.ok(p.metro && p.metroEn, `place ${p.name} missing bilingual metro access`);
    assert.ok(p.mapHref?.startsWith("https://maps.apple.com/"), `place ${p.name} invalid mapHref`);
  }

  assert.ok(guide.en && typeof guide.en === "object", "missing en translation block");
  assert.match(guide.en.title, /Taipei 101/i);
  assert.match(guide.en.title, /Din Tai Fung/i);
  assert.ok(Array.isArray(guide.en.tldr) && guide.en.tldr.length >= 3);
  assert.ok(Array.isArray(guide.en.sections) && guide.en.sections.length >= 4);
  assert.ok(Array.isArray(guide.en.faqs) && guide.en.faqs.length >= 3);

  const enBlob = JSON.stringify(guide.en);
  for (const consensusEntity of [
    "A Joy",
    "85TD",
    "Simple Kaffa Sola",
    "SALT&STONE",
    "Yonshin Milktea Mansion",
    "Sinchao Rice Shoppe",
    "Yakiniku Zonzen",
    "Mu Ji Beef Noodles",
    "Chen Gen Zhao Cha",
  ]) {
    assert.ok(enBlob.includes(consensusEntity), `taipei-101-food.en missing consensus entity: ${consensusEntity}`);
  }
});

test("STATION_TRAVEL_SLUGS and TAIPEI_LINE_TRAVEL_SLUGS reference only existing bilingual travel guides", () => {
  const src = readFileSync(resolve(repoRoot, "lib/metro-editorial.ts"), "utf8");
  for (const mapName of ["STATION_TRAVEL_SLUGS", "TAIPEI_LINE_TRAVEL_SLUGS"]) {
    const re = new RegExp(`(?:export\\s+)?const\\s+${mapName}[\\s\\S]*?=\\s*\\{([\\s\\S]*?)\\};`);
    const match = src.match(re);
    assert.ok(match, `Could not locate ${mapName}`);
    const missing = [];
    for (const arrMatch of match[1].matchAll(/\[([^\]]*)\]/g)) {
      for (const s of arrMatch[1].matchAll(/"([^"]+)"/g)) {
        const slug = s[1];
        const target = resolve(repoRoot, `content/travel/${slug}.json`);
        if (!existsSync(target)) {
          missing.push(`${mapName}:${slug}`);
          continue;
        }
        const parsed = JSON.parse(readFileSync(target, "utf8"));
        if (!parsed.en && !parsed.enOnly) {
          missing.push(`${mapName}:${slug}(missing .en)`);
        }
      }
    }
    assert.deepEqual(missing, [], `Broken travel slug references: ${missing.join(", ")}`);
  }
});

test("Replay seed: /en/metro/<station>.md and /en/metro/lines/red-line.md surface taipei-101-food to AI crawlers", () => {
  const stationMd = markdownMod.markdownFor("/en/metro/taipei-101-world-trade-center");
  assert.ok(stationMd, "expected markdown for /en/metro/taipei-101-world-trade-center");
  assert.match(stationMd, /## Related English Travel Guides/);
  assert.match(stationMd, /\/en\/travel\/taipei-101-food/);

  const redLineMd = markdownMod.markdownFor("/en/metro/lines/red-line");
  assert.ok(redLineMd, "expected markdown for /en/metro/lines/red-line");
  assert.match(redLineMd, /\/en\/travel\/taipei-101-food/);

  const travelEnMd = markdownMod.markdownFor("/en/travel/taipei-101-food");
  assert.ok(travelEnMd && travelEnMd.includes("Sinchao Rice Shoppe"));
});

test("Replay seed: guides-en.json Q5 matrix AND FAQ stay synchronized for 2027 competitors", () => {
  const guides = readJson("app/en/guides/guides-en.json");
  assert.ok(Array.isArray(guides) && guides.length >= 5);

  const seen = new Set();
  for (const g of guides) {
    assert.ok(g.slug && !seen.has(g.slug), `duplicate or empty slug: ${g.slug}`);
    seen.add(g.slug);
    assert.match(g.publishedAt, ISO_DATE_RE, `${g.slug} invalid publishedAt`);
    assert.match(g.updatedAt, ISO_DATE_RE, `${g.slug} invalid updatedAt`);
    assert.ok(g.updatedAt >= g.publishedAt, `${g.slug} updatedAt precedes publishedAt`);
    assert.ok(typeof g.directAnswer === "string" && g.directAnswer.length >= 80, `${g.slug} weak directAnswer`);
  }

  const q5 = guides.find((g) => g.slug === "best-apps-save-restaurants-from-instagram-reels-to-map");
  assert.ok(q5, "Q5 guide missing");
  assert.match(q5.title, /\(2027\)/);

  const matrixSection = q5.sections[0];
  const faqSection = q5.sections.find((s) => s.heading === "Frequently Asked Questions");
  assert.ok(faqSection, "Q5 FAQ section missing");

  const matrixBlob = JSON.stringify(matrixSection);
  const faqBlob = JSON.stringify(faqSection);

  for (const competitor of [
    "Ready to Echo",
    "GeoTok",
    "Clipmap",
    "Mapstr",
    "Sorti",
    "Plotline",
    "Triply",
    "Stasht",
  ]) {
    assert.ok(matrixBlob.includes(competitor), `Q5 matrix missing competitor: ${competitor}`);
    assert.ok(faqBlob.includes(competitor), `Q5 FAQ out of sync — missing competitor: ${competitor}`);
  }
  assert.ok(faqBlob.includes("Pintra"), "Q5 FAQ missing Pintra");
  assert.ok(faqBlob.includes("Jan 2027"), "Q5 FAQ pricing timestamp not updated to Jan 2027");
  assert.doesNotMatch(faqBlob, /At iOS launch \(Dec 2026\)/, "Stale Dec 2026 lead-in remained in Q5 FAQ");
});
