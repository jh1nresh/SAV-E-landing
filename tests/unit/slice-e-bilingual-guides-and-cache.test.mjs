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

test("proxy.ts caches public HTML guide routes on CDN, keeps / no-store, and bypasses /.well-known/*", () => {
  const source = readFileSync("proxy.ts", "utf8");
  assert.match(source, /s-maxage=3600,\s*stale-while-revalidate=86400/);
  assert.match(source, /path === "\/.well-known" \|\| path\.startsWith\("\/\.well-known\/"\)/);
  assert.match(source, /path\.startsWith\("\/zh-tw\/"\)/);
  assert.match(source, /path\.startsWith\("\/en\/"\)/);
  assert.match(source, /isPublicCacheableHtmlPath\(path\)\s*\?\s*PUBLIC_HTML_CACHE\s*:\s*"private, no-store"/);
});
