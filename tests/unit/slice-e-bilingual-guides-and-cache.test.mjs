import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("editorial bundle includes all 3 bilingual launch guides with preserved local Chinese taxi addresses", () => {
  const editorial = JSON.parse(readFileSync("lib/editorial.public.json", "utf8"));
  const slugs = new Map(editorial.travel.map((guide) => [guide.slug, guide]));

  for (const [slug, expectedCityZh, expectedCityEn] of [
    ["shanghai-bib-gourmand", "上海", "Shanghai"],
    ["shanghai-streets-disney", "上海", "Shanghai"],
    ["taipei-traditional-breakfast", "台北", "Taipei"],
    ["taipei-dec-2026-exhibitions", "台北", "Taipei"],
  ]) {
    const guide = slugs.get(slug);
    assert.ok(guide, `missing launch guide ${slug}`);
    assert.equal(guide.city, expectedCityZh);
    assert.ok(guide.en, `missing English translation for ${slug}`);
    assert.equal(guide.en.city, expectedCityEn);
    assert.ok(Array.isArray(guide.places) && guide.places.length >= 6, `expected >= 6 curated places in ${slug}`);
    for (const place of guide.places) {
      assert.match(place.localName, /[\u4e00-\u9fff]/);
      assert.match(place.localAddress, /[\u4e00-\u9fff]/);
      assert.ok(place.curation.length > 10);
      assert.ok(place.curationEn.length > 10);
      assert.equal(new URL(place.mapHref).protocol, "https:");
    }
  }
});

test("proxy.ts, next.config.ts, and vercel.json preserve CDN HTML caching, Edge Vary: Accept, and /.well-known/* bypass", () => {
  const proxySource = readFileSync("proxy.ts", "utf8");
  const nextConfigSource = readFileSync("next.config.ts", "utf8");
  const vercelConfig = JSON.parse(readFileSync("vercel.json", "utf8"));
  assert.match(proxySource, /path === "\/.well-known" \|\| path\.startsWith\("\/\.well-known\/"\)/);
  assert.match(proxySource, /path === "\/explore"/);
  assert.match(proxySource, /path\.startsWith\("\/zh-tw\/"\)/);
  assert.match(proxySource, /path\.startsWith\("\/en\/"\)/);
  assert.match(proxySource, /if \(!isPublicCacheableHtmlPath\(path\)\)/);
  assert.match(nextConfigSource, /s-maxage=3600,\s*stale-while-revalidate=86400/);
  assert.match(nextConfigSource, /source:\s*"\/"/);
  assert.match(nextConfigSource, /source:\s*"\/explore"/);
  assert.match(nextConfigSource, /source:\s*"\/en\/:path\*"/);
  assert.ok(Array.isArray(vercelConfig.headers) && vercelConfig.headers.length >= 2);
  const varyRule = vercelConfig.headers[0];
  assert.match(varyRule.source, /\bexplore\b/);
  assert.match(varyRule.source, /zh-tw\|en/);
  assert.ok(
    varyRule.headers.some(
      (h) => h.key === "Vary" && h.value.split(/,\s*/).includes("Accept"),
    ),
  );
  const rootVaryRule = vercelConfig.headers.find((r) => r.source === "/");
  assert.ok(
    rootVaryRule &&
      rootVaryRule.headers.some(
        (h) => h.key === "Vary" && h.value.split(/,\s*/).includes("Accept"),
      ),
    "vercel.json must apply Edge Vary: Accept to /",
  );
});
