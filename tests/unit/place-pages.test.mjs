import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGIN = "https://savvy.jeezlabs.io";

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
const socialPlacesMod = await import("../../lib/social-places.ts");
const placeSeoMod = await import("../../lib/place-seo.mjs");
const metroGuideMod = await import("../../lib/metro-guide.mjs");
const markdownMod = await import("../../lib/markdown.ts");
const proxyMod = await import("../../proxy.ts");
const sitemapMod = await import("../../app/sitemap.ts");

function loadSampleTier3DirectorySlugs(count = 20) {
  const gzPath = join(repoRoot, "lib/places-directory.public.json.gz");
  const parsed = JSON.parse(gunzipSync(readFileSync(gzPath)).toString("utf8"));
  const rows = Array.isArray(parsed.rows) ? parsed.rows : [];
  assert.ok(rows.length > 50_000, `expected >50k Tier-3 directory rows, got ${rows.length}`);
  const out = [];
  const step = Math.max(1, Math.floor(rows.length / count));
  for (let i = 0; i < rows.length && out.length < count; i += step) {
    out.push(rows[i][0]);
  }
  return out;
}

function makeReq(path, { method = "GET", accept = "*/*" } = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method,
    headers: accept ? { Accept: accept } : {},
  });
}

test("verified-only guardrail: Tier-1/Tier-2 places resolve, while unknown and Tier-3 directory_only slugs strictly return null / 404", async () => {
  const topPlaces = socialPlacesMod.getTopVerifiedSocialPlacesForStaticGen(180);
  assert.equal(topPlaces.length, 180, "expected 180 pre-built high-signal verified places");

  // Every ranked place must resolve by slug and have >=1 verified link
  for (const place of topPlaces.slice(0, 20)) {
    const resolved = socialPlacesMod.getVerifiedSocialPlaceBySlug(place.savvy_place_id);
    assert.ok(resolved, `expected verified slug ${place.savvy_place_id} to resolve`);
    assert.equal(resolved.savvy_place_id, place.savvy_place_id);
    assert.ok(resolved.links.length > 0);
    assert.ok(resolved.unbiased_consensus.source_count > 0);
  }

  // Unknown slugs and malformed slugs must return null and 404 in markdown/proxy
  for (const badSlug of [
    "",
    "does-not-exist",
    "svp_taipei_nonexistent_999999",
    "../etc/passwd",
    "foo/bar",
    "a".repeat(200),
  ]) {
    assert.equal(
      socialPlacesMod.getVerifiedSocialPlaceBySlug(badSlug),
      null,
      `bad slug ${badSlug} must return null`,
    );
    assert.equal(
      markdownMod.markdownFor(`/place/${badSlug}`),
      null,
      `markdownFor(/place/${badSlug}) must return null`,
    );
  }

  // Real Tier-3 directory_only slugs (92,550 zero-review places) MUST return null & 404
  const tier3Slugs = loadSampleTier3DirectorySlugs(25);
  for (const dirSlug of tier3Slugs) {
    assert.equal(
      socialPlacesMod.getVerifiedSocialPlaceBySlug(dirSlug),
      null,
      `Tier-3 directory slug ${dirSlug} must NEVER resolve on /place/[slug]`,
    );
    assert.equal(
      markdownMod.markdownFor(`/place/${dirSlug}`),
      null,
      `Tier-3 directory slug ${dirSlug} must return null markdown`,
    );
    const mdRes = proxyMod.proxy(makeReq(`/place/${dirSlug}.md`));
    assert.equal(mdRes.status, 404, `GET /place/${dirSlug}.md must return 404`);
    assert.equal(mdRes.headers.get("cache-control"), "private, no-store");

    const negotiatedRes = proxyMod.proxy(makeReq(`/place/${dirSlug}`, { accept: "text/markdown" }));
    assert.equal(negotiatedRes.status, 404, `Accept: text/markdown on Tier-3 /place/${dirSlug} must 404`);
  }
});

test("verified /place/[slug] metadata, Schema.org JSON-LD (zero fabricated ratings, 1:1 FAQ), and Markdown pass SEO/GEO/AEO checks", () => {
  const topPlaces = socialPlacesMod.getTopVerifiedSocialPlacesForStaticGen(40);
  const taipeiPlace = topPlaces.find((p) => p.city === "taipei") ?? topPlaces[0];
  const cnPlace =
    topPlaces.find((p) => p.region_jurisdiction === "CN_MAINLAND" && p.inbound_china_kit) ??
    socialPlacesMod
      .getVerifiedSocialPlaces()
      .find((p) => p.region_jurisdiction === "CN_MAINLAND" && p.inbound_china_kit);

  assert.ok(taipeiPlace, "expected a verified Taipei place");
  assert.ok(cnPlace, "expected a verified Mainland China place with inbound_china_kit");

  const summary = socialPlacesMod.getSocialPlaceSummary();
  const samplePlaces = [taipeiPlace, cnPlace, ...topPlaces.slice(0, 12)];

  for (const place of samplePlaces) {
    const city = socialPlacesMod.getSocialCityById(place.city);
    assert.ok(city, `expected city facet for ${place.city}`);

    const highlights = placeSeoMod.cleanPlaceHighlights(place);
    const caveats = placeSeoMod.cleanPlaceCaveats(place);
    const meta = placeSeoMod.buildPlaceMeta({ origin: ORIGIN, place, city });
    const faqs = placeSeoMod.buildPlaceFaq({ place, city, meta, highlights, caveats });
    const schema = placeSeoMod.buildPlaceSchema({
      origin: ORIGIN,
      place,
      city,
      meta,
      faqs,
      generatedAt: summary.generated_at,
    });
    const md = placeSeoMod.buildPlaceMarkdown({
      origin: ORIGIN,
      place,
      city,
      meta,
      faqs,
      highlights,
      caveats,
      generatedAt: summary.generated_at,
    });

    assert.equal(meta.canonicalPath, `/place/${place.savvy_place_id}`);
    assert.equal(meta.canonicalUrl, `${ORIGIN}/place/${place.savvy_place_id}`);
    assert.match(meta.title, /Savvy$/);
    assert.ok(meta.description.length >= 60 && meta.description.length <= 240);

    // JSON-LD graph structure
    assert.equal(schema["@context"], "https://schema.org");
    const graph = schema["@graph"];
    assert.ok(Array.isArray(graph));

    const placeNode = graph.find((n) => n["@id"] === `${meta.canonicalUrl}#place`);
    const breadcrumb = graph.find((n) => n["@type"] === "BreadcrumbList");
    const faqNode = graph.find((n) => n["@type"] === "FAQPage");
    assert.ok(placeNode, `${place.savvy_place_id} missing primary place entity`);
    assert.ok(breadcrumb, `${place.savvy_place_id} missing BreadcrumbList`);
    assert.ok(faqNode, `${place.savvy_place_id} missing FAQPage`);

    assert.ok(
      [
        "Restaurant",
        "CafeOrCoffeeShop",
        "FoodEstablishment",
        "BarOrPub",
        "TouristAttraction",
        "Hotel",
        "Store",
        "LocalBusiness",
      ].includes(placeNode["@type"]),
      `unexpected Schema.org @type: ${placeNode["@type"]}`,
    );

    // CRITICAL: Zero fabricated aggregateRating / ratingValue / reviewCount
    const serialized = metroGuideMod.safeJsonLd(schema);
    assert.equal(serialized.includes("aggregateRating"), false, "must NEVER emit aggregateRating");
    assert.equal(serialized.includes("ratingValue"), false, "must NEVER emit ratingValue");
    assert.equal(serialized.includes("reviewCount"), false, "must NEVER emit reviewCount");
    assert.equal(serialized.includes("<"), false, "safeJsonLd must escape <");

    // BreadcrumbList points Home -> /explore -> /explore/[city] -> /place/[slug]
    assert.equal(breadcrumb.itemListElement.length, 4);
    assert.equal(breadcrumb.itemListElement[1].item, `${ORIGIN}/explore`);
    assert.equal(breadcrumb.itemListElement[2].item, `${ORIGIN}/explore/${city.id}`);
    assert.equal(breadcrumb.itemListElement[3].item, meta.canonicalUrl);

    // FAQPage matches visible FAQ array 1:1
    assert.equal(faqNode.mainEntity.length, faqs.length);
    for (let i = 0; i < faqs.length; i++) {
      assert.equal(faqNode.mainEntity[i].name, faqs[i].question);
      assert.equal(faqNode.mainEntity[i].acceptedAnswer.text, faqs[i].answer);
    }

    // Markdown sanity
    assert.match(md, /^# .+/);
    assert.ok(md.includes(meta.canonicalUrl));
    assert.ok(md.includes(`${ORIGIN}/explore/${city.id}`));
    assert.ok(md.includes("## Frequently Asked Questions"));
    if (place.region_jurisdiction === "CN_MAINLAND" && place.inbound_china_kit) {
      assert.ok(md.includes("## Mainland China Survival Kit"));
    }

    // Zero forbidden vendor mentions across meta, JSON-LD, and Markdown
    assert.equal(hasUnapprovedVendorMention(`${meta.title} ${meta.description}`), false);
    assert.equal(hasUnapprovedVendorMention(serialized), false);
    assert.equal(hasUnapprovedVendorMention(md), false);
  }
});

test("sitemap.ts includes verified /place/[slug] URLs and strictly excludes all Tier-3 directory places", () => {
  const entries = sitemapMod.default();
  const urls = new Set(entries.map((e) => e.url));
  const verifiedPlaces = socialPlacesMod.getVerifiedSocialPlaces();
  const placeUrls = entries.filter((e) => e.url.startsWith(`${ORIGIN}/place/`));

  assert.equal(
    placeUrls.length,
    verifiedPlaces.length,
    `expected sitemap to include all ${verifiedPlaces.length} verified places, got ${placeUrls.length}`,
  );

  // Sample verified places present
  for (const place of verifiedPlaces.slice(0, 20)) {
    assert.ok(
      urls.has(`${ORIGIN}/place/${place.savvy_place_id}`),
      `sitemap missing verified place ${place.savvy_place_id}`,
    );
  }

  // Tier-3 directory places strictly excluded
  const tier3Slugs = loadSampleTier3DirectorySlugs(50);
  for (const dirSlug of tier3Slugs) {
    assert.equal(
      urls.has(`${ORIGIN}/place/${dirSlug}`),
      false,
      `sitemap must NEVER include Tier-3 directory place ${dirSlug}`,
    );
  }
});

test("proxy.ts serves /place/[slug].md, negotiates Markdown, caches HTML publicly, and never collides with /p/[code]", async () => {
  const sample = socialPlacesMod.getTopVerifiedSocialPlacesForStaticGen(1)[0];
  const slug = sample.savvy_place_id;

  assert.equal(proxyMod.isPublicCacheableHtmlPath(`/place/${slug}`), true);
  assert.equal(proxyMod.isAppShareRewritePath(`/place/${slug}`), false);
  assert.equal(proxyMod.isAppShareRewritePath("/p/abc123"), true);
  assert.equal(proxyMod.isPublicCacheableHtmlPath("/p/abc123"), false);

  // Explicit .md -> 200 with public CDN cache
  const explicitMd = proxyMod.proxy(makeReq(`/place/${slug}.md`));
  assert.equal(explicitMd.status, 200);
  assert.equal(explicitMd.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(explicitMd.headers.get("cache-control"), proxyMod.PUBLIC_DOC_CACHE);
  const mdBody = await explicitMd.text();
  assert.match(mdBody, /^# .+/);
  assert.ok(mdBody.includes(sample.canonical_name));

  // Negotiated Accept: text/markdown -> 200 private, no-store + Vary: Accept
  const negotiated = proxyMod.proxy(makeReq(`/place/${slug}`, { accept: "text/markdown" }));
  assert.equal(negotiated.status, 200);
  assert.equal(negotiated.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(negotiated.headers.get("vary"), "Accept");
  assert.equal(negotiated.headers.get("cache-control"), "private, no-store");
  assert.equal(await negotiated.text(), mdBody);

  // HTML request passes through without private no-store override
  const htmlPass = proxyMod.proxy(makeReq(`/place/${slug}`, { accept: "text/html" }));
  assert.notEqual(htmlPass.headers.get("cache-control"), "private, no-store");
  assert.equal(htmlPass.headers.get("vary"), "Accept");

  // /p/[code] stays untouched as app share path
  const sharePass = proxyMod.proxy(makeReq("/p/demo-code-123", { accept: "text/html" }));
  assert.equal(sharePass.status, 200);
});

test("route wiring check: /place/[slug] uses ISR (dynamicParams=true, revalidate=86400) and explore cards link to /place/[slug]", () => {
  const placePageSrc = readFileSync(join(repoRoot, "app/place/[slug]/page.tsx"), "utf8");
  const cityPageSrc = readFileSync(join(repoRoot, "app/explore/[city]/page.tsx"), "utf8");
  const exploreClientSrc = readFileSync(join(repoRoot, "app/explore/ExploreClient.tsx"), "utf8");
  const nextConfigSrc = readFileSync(join(repoRoot, "next.config.ts"), "utf8");

  assert.match(placePageSrc, /export const dynamicParams = true/);
  assert.match(placePageSrc, /export const revalidate = 86400/);
  assert.match(placePageSrc, /export function generateStaticParams/);
  assert.match(placePageSrc, /"text\/markdown":/);
  assert.match(placePageSrc, /notFound\(\)/);
  assert.match(cityPageSrc, /\/place\/\$\{place\.savvy_place_id\}/);
  assert.match(exploreClientSrc, /\/place\/\$\{place\.savvy_place_id\}/);
  assert.match(nextConfigSrc, /source:\s*"\/place\/:path\*"/);
});
