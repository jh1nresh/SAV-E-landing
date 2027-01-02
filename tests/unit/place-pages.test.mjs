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

function hasLoneSurrogate(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = str.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function makeReq(path, { method = "GET", accept = "*/*" } = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method,
    headers: accept ? { Accept: accept } : {},
  });
}

test("verified-only guardrail: Tier-1/Tier-2 places resolve, while unknown, adversarial, mixed-case, and Tier-3 directory_only slugs strictly return null / 404", async () => {
  const topPlaces = socialPlacesMod.getTopVerifiedSocialPlacesForStaticGen(180);
  assert.equal(topPlaces.length, 180, "expected 180 pre-built high-signal verified places");

  // Ranking must be monotonically non-increasing in signal score
  for (let i = 1; i < topPlaces.length; i += 1) {
    assert.ok(
      placeSeoMod.scorePlaceSignal(topPlaces[i - 1]) >= placeSeoMod.scorePlaceSignal(topPlaces[i]),
      `non-monotonic ranking at index ${i}`,
    );
  }

  for (const place of topPlaces.slice(0, 20)) {
    const resolved = socialPlacesMod.getVerifiedSocialPlaceBySlug(place.savvy_place_id);
    assert.ok(resolved, `expected verified slug ${place.savvy_place_id} to resolve`);
    assert.equal(resolved.savvy_place_id, place.savvy_place_id);
    assert.ok(resolved.links.length > 0);
    assert.ok(resolved.unbiased_consensus.source_count > 0);
  }

  const realSlug = topPlaces[0].savvy_place_id;
  const adversarialSlugs = [
    "",
    "does-not-exist",
    "svp_taipei_nonexistent_999999",
    // Prototype keys
    "__proto__",
    "constructor",
    "toString",
    "valueOf",
    "hasOwnProperty",
    "prototype",
    // Traversal / encoded / control chars
    "../etc/passwd",
    "..%2f..%2fetc%2fpasswd",
    "%2e%2e",
    `${realSlug}%00`,
    `${realSlug}%2f..`,
    "foo/bar",
    "a".repeat(200),
    // Mixed-case duplicates of a real canonical slug must 404 (no SEO duplicate URLs)
    realSlug.toUpperCase(),
    realSlug.charAt(0).toUpperCase() + realSlug.slice(1),
  ];

  for (const badSlug of adversarialSlugs) {
    assert.equal(
      socialPlacesMod.getVerifiedSocialPlaceBySlug(badSlug),
      null,
      `bad slug ${JSON.stringify(badSlug)} must return null`,
    );
    assert.equal(
      markdownMod.markdownFor(`/place/${badSlug}`),
      null,
      `markdownFor(/place/${badSlug}) must return null`,
    );
  }

  // Proxy boundary edge cases for /place/
  for (const badPath of [
    "/place/.md",
    `/place/${realSlug}/.md`,
    "/place/%2e%2e.md",
    `/place/${realSlug.toUpperCase()}.md`,
    "/place/__proto__.md",
    "/place/constructor.md",
  ]) {
    const res = proxyMod.proxy(makeReq(badPath));
    assert.equal(res.status, 404, `${badPath} must return 404`);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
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
    assert.equal(
      negotiatedRes.status,
      404,
      `Accept: text/markdown on Tier-3 /place/${dirSlug} must 404`,
    );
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
    assert.equal(hasLoneSurrogate(meta.description), false);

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

    const serialized = metroGuideMod.safeJsonLd(schema);
    assert.equal(serialized.includes("aggregateRating"), false, "must NEVER emit aggregateRating");
    assert.equal(serialized.includes("ratingValue"), false, "must NEVER emit ratingValue");
    assert.equal(serialized.includes("reviewCount"), false, "must NEVER emit reviewCount");
    assert.equal(serialized.includes("<"), false, "safeJsonLd must escape <");

    assert.equal(breadcrumb.itemListElement.length, 4);
    assert.equal(breadcrumb.itemListElement[1].item, `${ORIGIN}/explore`);
    assert.equal(breadcrumb.itemListElement[2].item, `${ORIGIN}/explore/${city.id}`);
    assert.equal(breadcrumb.itemListElement[3].item, meta.canonicalUrl);

    assert.equal(faqNode.mainEntity.length, faqs.length);
    for (let i = 0; i < faqs.length; i += 1) {
      assert.equal(faqNode.mainEntity[i].name, faqs[i].question);
      assert.equal(faqNode.mainEntity[i].acceptedAnswer.text, faqs[i].answer);
    }

    assert.match(md, /^# .+/);
    assert.ok(md.includes(meta.canonicalUrl));
    assert.ok(md.includes(`${ORIGIN}/explore/${city.id}`));
    assert.ok(md.includes("## Frequently Asked Questions"));
    if (place.region_jurisdiction === "CN_MAINLAND" && place.inbound_china_kit) {
      assert.ok(md.includes("## Mainland China Survival Kit"));
    }

    assert.equal(hasUnapprovedVendorMention(`${meta.title} ${meta.description}`), false);
    assert.equal(hasUnapprovedVendorMention(serialized), false);
    assert.equal(hasUnapprovedVendorMention(md), false);
  }
});

test("sitemap <-> getIndexableVerifiedSocialPlaces exact 1:1 parity, all 7,167 eligible places resolve without 404, zero Tier-3 leaks, and strict non-mainland GCJ-02 isolation", () => {
  const entries = sitemapMod.default();
  const placeUrls = entries.filter((e) => e.url.startsWith(`${ORIGIN}/place/`));
  const eligiblePlaces = socialPlacesMod.getVerifiedEligibleSocialPlaces();
  const indexablePlaces = socialPlacesMod.getIndexableVerifiedSocialPlaces();

  assert.equal(
    placeUrls.length,
    indexablePlaces.length,
    `expected sitemap /place/ count (${placeUrls.length}) === indexable verified count (${indexablePlaces.length})`,
  );
  assert.ok(
    indexablePlaces.length >= 500 && indexablePlaces.length <= 1400 && indexablePlaces.length < eligiblePlaces.length,
    `expected Option A Store-Review indexable /place/ count (${indexablePlaces.length}) in [500, 1,400] and < eligible (${eligiblePlaces.length})`,
  );

  // Exact 1:1 parity & zero duplicate slugs across ALL indexable verified places
  const sitemapSlugSet = new Set();
  for (const entry of placeUrls) {
    const slug = entry.url.slice(`${ORIGIN}/place/`.length);
    assert.equal(sitemapSlugSet.has(slug), false, `duplicate /place/${slug} in sitemap`);
    sitemapSlugSet.add(slug);
    const resolved = socialPlacesMod.getVerifiedSocialPlaceBySlug(slug);
    assert.ok(resolved, `sitemap entry /place/${slug} failed to resolve via getVerifiedSocialPlaceBySlug`);
    assert.equal(resolved.savvy_place_id, slug);
    assert.equal(placeSeoMod.isVerifiedPlaceIndexable(resolved), true);
    if (resolved.region_jurisdiction !== "CN_MAINLAND") {
      assert.equal(
        resolved.display_gcj02,
        null,
        `non-mainland place ${slug} must keep display_gcj02 strictly null`,
      );
    }
  }

  for (const place of indexablePlaces) {
    assert.ok(
      sitemapSlugSet.has(place.savvy_place_id),
      `indexable verified place ${place.savvy_place_id} missing from sitemap`,
    );
  }

  // Non-indexed eligible places MUST still resolve cleanly (never 404)
  for (const place of eligiblePlaces) {
    const resolved = socialPlacesMod.getVerifiedSocialPlaceBySlug(place.savvy_place_id);
    assert.ok(resolved, `eligible place ${place.savvy_place_id} must remain resolvable (HTTP 200)`);
  }

  // Tier-3 directory places strictly excluded
  const tier3Slugs = loadSampleTier3DirectorySlugs(50);
  for (const dirSlug of tier3Slugs) {
    assert.equal(
      sitemapSlugSet.has(dirSlug),
      false,
      `sitemap must NEVER include Tier-3 directory place ${dirSlug}`,
    );
  }
});

test("property (120 seeded boundary & adversarial cases): empty fields, emoji truncation, invalid geo, unsafe URLs, jurisdiction isolation, and Tier-3 rejection", () => {
  const xssAndEmojiPayloads = [
    `</script><script>alert(1)</script>${"🍜".repeat(80)}`,
    `${"🥟".repeat(95)} & <b>Hot</b>`,
    "Cafe <!-- </SCRIPT> --> ☕️✨",
    "Plain Local Spot",
  ];
  const badCoords = [
    { lat: Number.NaN, lng: 121.5 },
    { lat: 25.0, lng: Number.POSITIVE_INFINITY },
    { lat: 95, lng: 121.5 },
    { lat: -95, lng: 121.5 },
    { lat: 25.0, lng: 185 },
    { lat: 25.0, lng: -185 },
  ];
  const unsafeUrls = [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "//evil.example/cover.png",
    "ftp://files.example/item",
  ];
  const cities = [
    { id: "taipei", labelZh: "台北", labelEn: "Taipei", count: 10, isMainland: false, regionId: "tw", countryCode: "TW" },
    { id: "shanghai", labelZh: "上海", labelEn: "Shanghai", count: 10, isMainland: true, regionId: "cn", countryCode: "CN" },
    { id: "tokyo", labelZh: "東京", labelEn: "Tokyo", count: 10, isMainland: false, regionId: "jp", countryCode: "JP" },
  ];

  // Official social host spoofing counterexamples
  assert.equal(
    placeSeoMod.formatOfficialSocialLabel("https://evil-instagram.com.attacker.test/u"),
    "Official Social ↗",
  );
  assert.equal(
    placeSeoMod.formatOfficialSocialLabel("https://notthreads.com/@fake"),
    "Official Social ↗",
  );
  assert.equal(
    placeSeoMod.formatOfficialSocialLabel("https://www.instagram.com/realshop/"),
    "Official Instagram ↗",
  );
  assert.equal(
    placeSeoMod.formatOfficialSocialLabel("https://www.threads.com/@realshop"),
    "Official Threads ↗",
  );

  for (let i = 0; i < 120; i += 1) {
    const city = cities[i % cities.length];
    const isMainland = city.id === "shanghai";
    const emptyFields = i % 3 === 0;
    const useBadCoord = i % 2 === 0;
    const hasAmap = isMainland && i % 4 === 1;
    const payload = xssAndEmojiPayloads[i % xssAndEmojiPayloads.length];
    const unsafeUrl = unsafeUrls[i % unsafeUrls.length];

    const place = {
      savvy_place_id: `svp_${city.id}_prop_${i}`,
      canonical_name: `${payload} #${i}`,
      localized_names: {
        zh_hant: payload,
        zh_hans: null,
        en: emptyFields ? null : `En ${payload}`,
      },
      aliases: [],
      category: i % 5 === 0 ? "unknown_cat" : "restaurant",
      amap_type_code: null,
      city: city.id,
      district: emptyFields ? null : "Central",
      address: emptyFields ? null : `100 Road ${payload}`,
      nearest_transit: emptyFields ? null : "Exit 1",
      region_jurisdiction: isMainland ? "CN_MAINLAND" : "TW",
      canonical_wgs84: useBadCoord
        ? badCoords[i % badCoords.length]
        : { lat: 25.04 + (i % 10) * 0.001, lng: 121.52 },
      display_gcj02: isMainland ? { lat: 31.23, lng: 121.47 } : null,
      coord_precision: "street",
      external_refs: { amap_id: null, apple_muid: null, overture_id: null, osm_id: null },
      // Deliberately attach inbound_china_kit even on some non-mainland places to verify strict isolation
      inbound_china_kit:
        isMainland || i % 7 === 0
          ? {
              zh_taxi_card: emptyFields ? "unknown" : `师傅，请带我去 ${i}`,
              nearest_metro_exit: emptyFields ? "unknown" : "地铁1号线",
              payment_support: emptyFields ? ["unknown"] : ["alipay_foreign_card"],
              ordering_mode: emptyFields ? "unknown" : "qr_table_order",
              booking_friction: "walk_in_ok",
              amap_map_url: hasAmap
                ? "https://uri.amap.com/marker?position=121.47,31.23"
                : i % 2 === 0
                  ? unsafeUrl
                  : null,
            }
          : null,
      cover_image: { url: unsafeUrl, source: "test", license: null, attribution: null },
      place_info: emptyFields
        ? null
        : {
            opening_hours: "11:00-21:00",
            phone: null,
            website: unsafeUrl,
            official_socials: [unsafeUrl, "https://www.instagram.com/savvysave_/"],
          },
      unbiased_consensus: {
        summary: emptyFields ? "" : payload,
        summary_en: emptyFields ? null : payload,
        highlights: emptyFields ? [] : [payload, "12 likes 3 comments"],
        highlights_en: emptyFields ? [] : [payload],
        caveats: emptyFields ? [] : [payload],
        caveats_en: emptyFields ? [] : [payload],
        must_order: emptyFields ? [] : [{ en: `Dish ${payload}`, local: "招牌麵" }],
        anti_ad_badge: {
          zero_paid_ads: true,
          label_zh: "無業配",
          label_en: "Ad-Free",
          quarantined_count: i % 4,
          verified_source_count: 2,
        },
        source_count: 2,
        creator_count: 1,
        platform_breakdown: { threads: 2 },
        freshness_updated_at: "2026-12-08T00:00:00Z",
        freshness_score: 1,
      },
      pack_version: "2026-12-08.1",
      updated_at: emptyFields ? "" : "2026-12-08T00:00:00Z",
      links: [
        {
          link_id: `l_bad_${i}`,
          savvy_place_id: `svp_${city.id}_prop_${i}`,
          canonical_url: unsafeUrl,
          platform: "threads",
          creator_id: "bad",
          creator_handle: "@bad",
          creator_display_name: null,
          ownership: "external_public",
          trust_tier: "verified_creator",
          relation: "same_place",
          anti_shill_flags: [],
          virality_signals: { is_viral_threshold_met: false, engagement_score: null },
          evidence_quote: payload,
        },
        {
          link_id: `l_ok_${i}`,
          savvy_place_id: `svp_${city.id}_prop_${i}`,
          canonical_url: "https://www.threads.com/@savvysave_/post/DRk9mXpA2bC",
          platform: "threads",
          creator_id: "savvysave_",
          creator_handle: "@savvysave_",
          creator_display_name: "Savvy",
          ownership: "owned",
          trust_tier: "verified_creator",
          relation: "same_place",
          anti_shill_flags: [],
          virality_signals: { is_viral_threshold_met: false, engagement_score: 42 },
          evidence_quote: payload,
        },
      ],
    };

    assert.equal(placeSeoMod.isVerifiedPlaceEligible(place), true);
    const verifiedLinks = placeSeoMod.getVerifiedPlaceLinks(place);
    assert.equal(verifiedLinks.length, 1, "unsafe canonical_url link must be filtered out");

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
      generatedAt: "2026-12-08T00:00:00Z",
    });
    const md = placeSeoMod.buildPlaceMarkdown({
      origin: ORIGIN,
      place,
      city,
      meta,
      faqs,
      highlights,
      caveats,
      generatedAt: "2026-12-08T00:00:00Z",
    });

    // UTF-16 surrogate integrity
    assert.equal(hasLoneSurrogate(meta.description), false, `lone surrogate in meta.description #${i}`);
    assert.equal(hasLoneSurrogate(md), false, `lone surrogate in markdown #${i}`);

    // Geo & unsafe URL sanitization in JSON-LD
    const placeNode = schema["@graph"].find((n) => n["@id"] === `${meta.canonicalUrl}#place`);
    if (useBadCoord) {
      assert.equal(placeNode.geo, undefined, `invalid coord must be omitted from geo #${i}`);
      assert.doesNotMatch(md, /Coordinates \(WGS-84\):/, `invalid coord must be omitted from markdown #${i}`);
    } else {
      assert.equal(placeNode.geo?.["@type"], "GeoCoordinates");
    }
    assert.equal(
      placeNode.image,
      `${ORIGIN}/assets/savvy-share-monochrome.png`,
      `unsafe cover image URL must fall back to safe OG image #${i}`,
    );
    if (placeNode.sameAs) {
      for (const u of placeNode.sameAs) {
        assert.match(u, /^https?:\/\//);
      }
    }

    // Strict CN_MAINLAND vs non-mainland isolation & truthful Amap FAQ claim
    if (!isMainland) {
      assert.equal(meta.isMainland, false);
      assert.equal(md.includes("## Mainland China Survival Kit"), false);
      assert.equal(faqs.some((f) => /Alipay|WeChat Pay|Amap/.test(f.answer)), false);
    } else if (!hasAmap) {
      assert.equal(faqs.some((f) => /Direct Amap/.test(f.answer)), false);
      assert.equal(md.includes("Open in Amap"), false);
    }

    // Safe JSON-LD & zero fabricated ratings & zero unapproved vendor mentions
    const serialized = metroGuideMod.safeJsonLd(schema);
    assert.equal(serialized.includes("<"), false);
    assert.equal(serialized.includes("aggregateRating"), false);
    assert.doesNotThrow(() => JSON.parse(serialized));
    assert.equal(hasUnapprovedVendorMention(serialized), false);
    assert.equal(hasUnapprovedVendorMention(md), false);
    assert.equal(faqs.every((f) => f.question.length > 10 && f.answer.length > 10), true);
  }

  // Invalid / Tier-3 / quarantined / shill-flagged synthetic places must all be rejected
  const invalidPlaces = [
    null,
    {},
    { savvy_place_id: "svp_taipei_empty_name", canonical_name: "   ", links: [], unbiased_consensus: { source_count: 1 } },
    {
      savvy_place_id: "svp_taipei_dir_fake",
      canonical_name: "Directory Spot",
      pack_version: "directory-98k-v1",
      unbiased_consensus: { source_count: 1, anti_ad_badge: { zero_paid_ads: true } },
      links: [{ trust_tier: "verified_creator", anti_shill_flags: [], canonical_url: "https://www.threads.com/@a/post/1" }],
    },
    {
      savvy_place_id: "svp_taipei_shill",
      canonical_name: "Shill Spot",
      unbiased_consensus: { source_count: 1, anti_ad_badge: { zero_paid_ads: true } },
      links: [{ trust_tier: "verified_creator", anti_shill_flags: ["sponsored"], canonical_url: "https://www.threads.com/@a/post/1" }],
    },
    {
      savvy_place_id: "svp_taipei_unreviewed",
      canonical_name: "Unreviewed Spot",
      unbiased_consensus: { source_count: 1, anti_ad_badge: { zero_paid_ads: false } },
      links: [{ trust_tier: "verified_creator", anti_shill_flags: [], canonical_url: "https://www.threads.com/@a/post/1" }],
    },
    {
      savvy_place_id: "svp_taipei_js_link",
      canonical_name: "Unsafe Link Spot",
      unbiased_consensus: { source_count: 1, anti_ad_badge: { zero_paid_ads: true } },
      links: [{ trust_tier: "verified_creator", anti_shill_flags: [], canonical_url: "javascript:alert(1)" }],
    },
  ];
  for (const bad of invalidPlaces) {
    assert.equal(placeSeoMod.isVerifiedPlaceEligible(bad), false);
    assert.equal(placeSeoMod.scorePlaceSignal(bad), -1);
  }
  assert.deepEqual(placeSeoMod.rankPlacesForStaticGen(invalidPlaces, 10), []);
});

test("proxy.ts serves /place/[slug].md, negotiates Markdown, caches HTML publicly, and never collides with /p/[code]", async () => {
  const sample = socialPlacesMod.getTopVerifiedSocialPlacesForStaticGen(1)[0];
  const slug = sample.savvy_place_id;

  assert.equal(proxyMod.isPublicCacheableHtmlPath(`/place/${slug}`), true);
  assert.equal(proxyMod.isAppShareRewritePath(`/place/${slug}`), false);
  assert.equal(proxyMod.isAppShareRewritePath("/p/abc123"), true);
  assert.equal(proxyMod.isPublicCacheableHtmlPath("/p/abc123"), false);

  const explicitMd = proxyMod.proxy(makeReq(`/place/${slug}.md`));
  assert.equal(explicitMd.status, 200);
  assert.equal(explicitMd.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(explicitMd.headers.get("cache-control"), proxyMod.PUBLIC_DOC_CACHE);
  const mdBody = await explicitMd.text();
  assert.match(mdBody, /^# .+/);
  assert.ok(mdBody.includes(sample.canonical_name));

  const negotiated = proxyMod.proxy(makeReq(`/place/${slug}`, { accept: "text/markdown" }));
  assert.equal(negotiated.status, 200);
  assert.equal(negotiated.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(negotiated.headers.get("vary"), "Accept");
  assert.equal(negotiated.headers.get("cache-control"), "private, no-store");
  assert.equal(await negotiated.text(), mdBody);

  // Trailing slash on negotiated markdown resolves cleanly with private, no-store
  const negotiatedSlash = proxyMod.proxy(makeReq(`/place/${slug}/`, { accept: "text/markdown" }));
  assert.equal(negotiatedSlash.status, 200);
  assert.equal(negotiatedSlash.headers.get("cache-control"), "private, no-store");
  assert.equal(await negotiatedSlash.text(), mdBody);

  const htmlPass = proxyMod.proxy(makeReq(`/place/${slug}`, { accept: "text/html" }));
  assert.notEqual(htmlPass.headers.get("cache-control"), "private, no-store");
  assert.equal(htmlPass.headers.get("vary"), "Accept");

  // /p/[code] stays untouched as app share path and never returns /place/ markdown
  const sharePass = proxyMod.proxy(makeReq(`/p/${slug}`, { accept: "text/html" }));
  assert.equal(sharePass.status, 200);
  const shareMd = proxyMod.proxy(makeReq(`/p/${slug}.md`));
  assert.equal(shareMd.status, 404);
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
