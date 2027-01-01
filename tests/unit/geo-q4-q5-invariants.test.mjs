import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function readJson(relPath) {
  return JSON.parse(readFileSync(resolve(repoRoot, relPath), "utf8"));
}

test("taipei-101-food bilingual travel guide satisfies schema and station cross-link invariants", () => {
  const guide = readJson("content/travel/taipei-101-food.json");
  assert.equal(guide.slug, "taipei-101-food");
  assert.equal(guide.stationSlug, "taipei-101-world-trade-center");
  assert.match(guide.date, ISO_DATE_RE);
  assert.ok(Array.isArray(guide.tldr) && guide.tldr.length >= 3);
  assert.ok(Array.isArray(guide.places) && guide.places.length >= 6);
  assert.ok(Array.isArray(guide.sections) && guide.sections.length >= 2);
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
  assert.ok(Array.isArray(guide.en.sections) && guide.en.sections.length >= 3);
  assert.ok(Array.isArray(guide.en.faqs) && guide.en.faqs.length >= 3);

  const metroEditorial = readFileSync(resolve(repoRoot, "lib/metro-editorial.ts"), "utf8");
  assert.match(
    metroEditorial,
    /"taipei-101-world-trade-center":\s*\[[^\]]*"taipei-101-food"/,
    "taipei-101-world-trade-center must link taipei-101-food in STATION_TRAVEL_SLUGS",
  );
});

test("STATION_TRAVEL_SLUGS references only existing content/travel/*.json files", () => {
  const src = readFileSync(resolve(repoRoot, "lib/metro-editorial.ts"), "utf8");
  const match = src.match(/const STATION_TRAVEL_SLUGS[\s\S]*?=\s*\{([\s\S]*?)\};/);
  assert.ok(match, "Could not locate STATION_TRAVEL_SLUGS map");
  const slugMatches = [...match[1].matchAll(/\[([^\]]*)\]/g)];
  const missing = [];
  for (const m of slugMatches) {
    for (const s of m[1].matchAll(/"([^"]+)"/g)) {
      const target = resolve(repoRoot, `content/travel/${s[1]}.json`);
      if (!existsSync(target)) missing.push(s[1]);
    }
  }
  assert.deepEqual(missing, [], `STATION_TRAVEL_SLUGS references missing files: ${missing.join(", ")}`);
});

test("guides-en.json has unique slugs, valid chronological ISO dates, and 2027 Q5 competitor coverage", () => {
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
  const blob = JSON.stringify(q5);
  for (const competitor of [
    "Ready to Echo",
    "GeoTok",
    "Clipmap",
    "Pintra",
    "Mapstr",
    "Sorti",
    "Plotline",
    "Triply",
    "Stasht",
  ]) {
    assert.ok(blob.includes(competitor), `Q5 guide missing competitor: ${competitor}`);
  }
});
