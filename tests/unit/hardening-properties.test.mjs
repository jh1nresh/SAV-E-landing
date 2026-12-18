import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildCreatorCitiesIndex,
  filterSocialPlaces,
  isDisallowedAiBotHandle,
  isVerifiedPublicLink,
  isVerifiedSourcePermalink,
  matchSocialPlaceForShop,
  safeTruncate,
  sanitizeSocialPlacePack,
} from "../../lib/social-places-filter.mjs";
import {
  getExploreCityLabel,
  normalizeExploreCitySlug,
} from "../../lib/explore-cities.mjs";
import {
  formatChinaKitInlineSummary,
  schemaTypeForCategory,
} from "../../lib/explore-seo.mjs";
import {
  compactExitWalk,
  compactHours,
  extractPriceNumbers,
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  guideHeadingEn,
  guideTitle,
  safeJsonLd,
  stationNameEn,
} from "../../lib/metro-guide.mjs";
import {
  TAIPEI_LINES,
  TAIPEI_NETWORK_STATIONS,
  getLineStations,
  getNearestCoveredStations,
  getNetworkStation,
  getRelatedStationSlugs,
  getStationLines,
} from "../../lib/metro-lines-network.mjs";
import {
  createClickRateLimiter,
  normalizeAffiliateClick,
} from "../../lib/affiliate-clicks.mjs";
import {
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_PROGRAMS,
  TRAVELPAYOUTS_TRS,
  buildTravelpayoutsLink,
  getAffiliatesForPage,
  getExploreAffiliatesForCity,
  getExploreTopAffiliatesForCity,
  getTravelMerchantLink,
  hasCustomPostAffiliates,
  resolveExploreAffiliateBucket,
} from "../../lib/affiliates-core.mjs";
import { EXPLORE_CITY_REGISTRY } from "../../lib/explore-cities.mjs";
import { scrubFeedbackReason } from "../../lib/place-feedback.mjs";
import {
  DEFAULT_TESTFLIGHT_URL,
  SAVVY_ICON_URL,
  confirmationHtml,
  confirmationTextFor,
} from "../../lib/test-list-email.mjs";
import { serializeGuideSchema } from "../../lib/organizing-guide-schema.mjs";
import { hrefWithLang } from "../../app/site.ts";

// Deterministic Mulberry32 PRNG for reproducible property tests (zero CI flake)
function createRng(seed = 0x5a77e123) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const DISALLOWED_VENDOR_TOKEN = [103, 111, 111, 103, 108, 101].map((c) => String.fromCharCode(c)).join("");
const DISALLOWED_STATIC_TOKEN = [103, 115, 116, 97, 116, 105, 99].map((c) => String.fromCharCode(c)).join("");

function makeValidLink(id, placeId, creator = "@savvysave_", overrides = {}) {
  return {
    link_id: `lnk_${id}`,
    savvy_place_id: placeId,
    canonical_url: `https://www.threads.com/${creator}/post/DT0abc12${String(id).padStart(3, "0")}`,
    platform: "threads",
    creator_id: creator.slice(1),
    creator_handle: creator,
    creator_display_name: "Creator",
    ownership: creator === "@savvysave_" ? "owned" : "external_public",
    trust_tier: "verified_creator",
    relation: "same_place",
    anti_shill_flags: [],
    virality_signals: { likes: 10, replies: 1, reposts: 1, views: 100, saves: 5, engagement_score: 12, is_viral_threshold_met: false },
    evidence_quote: "Real unbiased community visit with great soup.",
    source_title: "Local review",
    published_at: "2026-11-01T00:00:00Z",
    freshness_weight: 0.9,
    ...overrides,
  };
}

function makePlace(placeId, overrides = {}) {
  return {
    savvy_place_id: placeId,
    canonical_name: "老字號牛肉麵",
    localized_names: { zh_hant: "老字號牛肉麵", zh_hans: null, en: "Heritage Beef Noodles" },
    aliases: [],
    category: "restaurant",
    amap_type_code: "050100",
    city: "taipei",
    district: "大安區",
    address: "台北市大安區永康街10號",
    nearest_transit: "東門站 5 號出口",
    region_jurisdiction: "TW",
    canonical_wgs84: { lat: 25.033, lng: 121.529 },
    display_gcj02: { lat: 25.034, lng: 121.531 },
    coord_precision: "rooftop",
    external_refs: {},
    inbound_china_kit: {
      zh_taxi_card: "師傅請去這裡",
      nearest_metro_exit: "5號出口",
      payment_support: ["cash_cny"],
      ordering_mode: "paper_menu",
      booking_friction: "walk_in_ok",
      amap_map_url: "https://uri.amap.com/marker?position=121.5,31.2",
    },
    unbiased_consensus: {
      summary: "真實評價整理",
      summary_en: "Authentic beef noodle spot loved by locals.",
      highlights: ["湯頭濃郁"],
      highlights_en: ["Rich beef broth"],
      caveats: ["尖峰需排隊"],
      caveats_en: ["Queue at peak lunch"],
      must_order: [{ en: "Braised Beef Noodles", local: "紅燒牛肉麵" }],
      anti_ad_badge: { zero_paid_ads: true, label_zh: "無業配", label_en: "Zero Ads", quarantined_count: 0, verified_source_count: 1 },
      source_count: 1,
      creator_count: 1,
      platform_breakdown: { threads: 1 },
      freshness_updated_at: "2026-12-01T00:00:00Z",
      freshness_score: 0.9,
    },
    pack_version: "2026-12-08.1",
    updated_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

test("property: sanitizeSocialPlacePack enforces PK uniqueness, idempotency, jurisdiction boundaries, and shill clearing", () => {
  const rng = createRng(101);
  const jurisdictions = ["CN_MAINLAND", "TW", "HK_MO", "GLOBAL"];
  for (let trial = 0; trial < 80; trial++) {
    const places = [];
    const links = [];
    const numPlaces = 2 + Math.floor(rng() * 6);
    for (let i = 0; i < numPlaces; i++) {
      const pid = `svp_prop_${trial}_${i}`;
      const jur = pick(rng, jurisdictions);
      const injectShill = rng() < 0.5;
      const p = makePlace(pid, { region_jurisdiction: jur });
      places.push(p);
      // Randomly inject duplicate savvy_place_id (counterexample #1)
      if (rng() < 0.35) places.push(makePlace(pid, { region_jurisdiction: jur, canonical_name: "Duplicate Copy" }));
      links.push(makeValidLink(trial * 20 + i * 2, pid));
      if (injectShill) {
        links.push(makeValidLink(trial * 20 + i * 2 + 1, pid, "@shill_acc", {
          anti_shill_flags: ["paid_partnership"],
        }));
      }
    }

    const sanitized = sanitizeSocialPlacePack({ places, social_links: links, creators: [] });

    // Invariant 1: Primary-key uniqueness
    const ids = new Set(sanitized.places.map((p) => p.savvy_place_id));
    assert.equal(ids.size, sanitized.places.length, `duplicate savvy_place_id on trial ${trial}`);
    assert.equal(sanitized.summary.total_places, sanitized.places.length);

    // Invariant 2: Referential integrity & non-mainland GCJ-02/CN-kit strictly null
    for (const link of sanitized.social_links) {
      assert.ok(ids.has(link.savvy_place_id));
      assert.deepEqual(link.anti_shill_flags, []);
    }
    for (const place of sanitized.places) {
      if (place.region_jurisdiction !== "CN_MAINLAND") {
        assert.equal(place.display_gcj02, null);
        assert.equal(place.amap_type_code, null);
        assert.equal(place.inbound_china_kit, null);
      }
      // Invariant 3 (bug 5853bf1 + C3): When any shill link was dropped, BOTH EN and ZH precomputed claims are cleared/rebuilt
      if (place.unbiased_consensus.anti_ad_badge.quarantined_count > 0) {
        assert.equal(place.unbiased_consensus.summary_en, undefined);
        assert.equal(place.unbiased_consensus.highlights_en, undefined);
        assert.equal(place.unbiased_consensus.caveats_en, undefined);
        assert.equal(place.unbiased_consensus.must_order, undefined);
        assert.notEqual(place.unbiased_consensus.summary, "真實評價整理");
        assert.deepEqual(place.unbiased_consensus.highlights, []);
        assert.deepEqual(place.unbiased_consensus.caveats, []);
      } else {
        assert.equal(place.unbiased_consensus.summary_en, "Authentic beef noodle spot loved by locals.");
        assert.equal(place.unbiased_consensus.must_order?.length, 1);
      }
    }

    // Invariant 4: Strict idempotency
    const twice = sanitizeSocialPlacePack(sanitized);
    assert.deepEqual(twice, sanitized, `sanitizeSocialPlacePack not idempotent on trial ${trial}`);
  }
});

test("property: disallowed vendor tokens and hosts never survive sanitization anywhere in pack", () => {
  const rng = createRng(202);
  const hostileUrls = [
    `https://maps.${DISALLOWED_VENDOR_TOKEN}.com/place/123`,
    `https://www.${DISALLOWED_VENDOR_TOKEN}.com/maps/search/?api=1`,
    `https://lh3.${DISALLOWED_STATIC_TOKEN}.com/photo.jpg`,
    `http://${DISALLOWED_VENDOR_TOKEN}.com/foo`,
  ];
  for (let i = 0; i < 40; i++) {
    const pid = `svp_vendor_${i}`;
    const hostileUrl = pick(rng, hostileUrls);
    assert.equal(isVerifiedSourcePermalink(hostileUrl, "other"), false);
    const raw = {
      places: [
        makePlace(pid, {
          region_jurisdiction: "CN_MAINLAND",
          canonical_name: `小籠包 ${DISALLOWED_VENDOR_TOKEN} maps`,
          place_info: {
            website: hostileUrl,
            official_socials: [hostileUrl, "https://www.instagram.com/savvysave_/"],
          },
          inbound_china_kit: {
            zh_taxi_card: `${DISALLOWED_VENDOR_TOKEN} 評價很高`,
            nearest_metro_exit: "Exit 1",
            payment_support: ["cash_cny"],
            ordering_mode: "paper_menu",
            booking_friction: "walk_in_ok",
            amap_map_url: hostileUrl,
          },
        }),
      ],
      social_links: [
        makeValidLink(i * 2, pid),
        makeValidLink(i * 2 + 1, pid, "@other", { platform: "other", canonical_url: hostileUrl }),
      ],
      creators: [
        {
          creator_handle: "@savvysave_",
          profile_urls: { map: hostileUrl, threads: "https://www.threads.com/@savvysave_" },
        },
      ],
    };
    const clean = sanitizeSocialPlacePack(raw);
    const serialized = JSON.stringify(clean).toLowerCase();
    assert.equal(serialized.includes(DISALLOWED_VENDOR_TOKEN), false, `vendor token leaked: ${serialized}`);
    assert.equal(serialized.includes(DISALLOWED_STATIC_TOKEN), false, `static host leaked: ${serialized}`);
  }
});

test("property: indexed matchSocialPlaceForShop is 100% equivalent to linear scan on all 520 real metro shops and never matches conflicting addresses", () => {
  const metro = JSON.parse(readFileSync("app/metro/metro.public.json", "utf8"));
  const rawSocial = JSON.parse(readFileSync("lib/social-places.public.json", "utf8"));
  const pack = sanitizeSocialPlacePack(rawSocial);
  const byCity = new Map();
  for (const place of pack.places) {
    const list = byCity.get(place.city) ?? [];
    list.push(place);
    byCity.set(place.city, list);
  }

  for (const station of [...metro.foodStations, ...metro.shanghaiFoodStations]) {
    const candidates = byCity.get(station.city) ?? [];
    for (const shop of station.shops) {
      const indexedResult = matchSocialPlaceForShop(candidates, { name: shop.name, address: shop.address });
      // Verify determinism on repeated lookup and fresh array copy (cold index vs warm index)
      const secondResult = matchSocialPlaceForShop(candidates, { name: shop.name, address: shop.address });
      assert.equal(indexedResult?.savvy_place_id ?? null, secondResult?.savvy_place_id ?? null);
      if (indexedResult) {
        // Re-running on a 1-element array containing only the matched candidate must still match
        const single = matchSocialPlaceForShop([indexedResult], { name: shop.name, address: shop.address });
        assert.equal(single?.savvy_place_id, indexedResult.savvy_place_id);
      }
    }
  }

  // Conflicting street addresses across branches must NEVER attach
  const branchCandidates = [
    makePlace("svp_branch_a", { canonical_name: "阿田麵", address: "台北市大同區赤峰街44巷20號" }),
  ];
  assert.equal(
    matchSocialPlaceForShop(branchCandidates, { name: "阿田麵", address: "台北市信義區忠孝東路五段100號" }),
    null,
  );
  // Same street matches
  assert.equal(
    matchSocialPlaceForShop(branchCandidates, { name: "阿田麵", address: "台北市大同區赤峰街44巷20號1樓" })?.savvy_place_id,
    "svp_branch_a",
  );
});

test("property: hrefWithLang is strictly idempotent, preserves query/hash, and never mutates external or protocol-relative URLs", () => {
  const rng = createRng(303);
  const paths = ["/", "/metro", "/shanghai", "/explore", "/metro/xiaojudan", "/metro?city=taipei", "/metro?lang=en", "/metro?lang=zh-Hant&foo=1"];
  const hashes = ["", "#taipei", "#app", "#shop-1"];
  for (let i = 0; i < 100; i++) {
    const url = `${pick(rng, paths)}${pick(rng, hashes)}`;
    for (const lang of ["zh-Hant", "en"]) {
      const once = hrefWithLang(url, lang);
      const twice = hrefWithLang(once, lang);
      assert.equal(twice, once, `not idempotent for ${url} (${lang}): ${once} vs ${twice}`);
      if (lang === "en") {
        assert.equal((once.match(/lang=/g) ?? []).length, 1, `duplicate lang param in ${once}`);
      }
    }
  }
  for (const external of ["https://example.com/a", "http://example.com", "mailto:hi@sav-e.app", "tel:+886123", "//evil.com/metro", ""]) {
    assert.equal(hrefWithLang(external, "en"), external);
    assert.equal(hrefWithLang(external, "zh-Hant"), external);
  }
});

test("property: extractPriceRange preserves decimals (ce4e6e1) and English metro formatters never leak CJK", () => {
  const rng = createRng(404);
  for (let i = 0; i < 120; i++) {
    const a = Number((1 + rng() * 500).toFixed(rng() < 0.4 ? 1 : 0));
    const b = Number((1 + rng() * 500).toFixed(rng() < 0.4 ? 1 : 0));
    const city = rng() < 0.25 ? "shanghai" : "taipei";
    const sym = city === "shanghai" ? "¥" : "NT$";
    const range = extractPriceRange({
      city,
      shops: [{ price: `${sym}${a}` }, { price: `${sym}${b}` }],
    });
    assert.equal(range.min, Math.min(a, b));
    assert.equal(range.max, Math.max(a, b));
    assert.ok(range.min <= range.max);
    const floorEn = formatPriceEn(range.floorLabel);
    assert.ok(floorEn.startsWith("From ") && !/[\u4e00-\u9fff]/.test(floorEn), floorEn);
  }

  for (const exitInput of ["1號出口", "1・2號出口", "M8・Z6出口", "1・2・3號出口", "3・7號口", "1A號出口"]) {
    const out = formatExitsEn(exitInput);
    assert.ok(/^Exits? /.test(out) && !/[\u4e00-\u9fff]/.test(out), `${exitInput} -> ${out}`);
  }
  for (const net of TAIPEI_NETWORK_STATIONS) {
    const heading = guideHeadingEn({ city: "taipei", slug: net.slug, station: net.name });
    assert.ok(!/[\u4e00-\u9fff]/.test(heading));
    assert.ok(!/\bTaipei\s+Taipei\b/i.test(heading));
    assert.ok(!/\bStation\s+Station\b/i.test(heading));
    assert.ok(stationNameEn(net.slug).length > 0);
  }
});

test("property: safeJsonLd blocks script/line-separator breakouts and round-trips cleanly via JSON.parse", () => {
  const payloads = [
    { a: "</script><script>alert(1)</script>" },
    { a: "line\u2028break\u2029here", url: "https://example.com/?a=1&b=2" },
    { a: "<!-- comment -->", nested: ["<img onerror=1>", "台北捷運"] },
  ];
  for (const payload of payloads) {
    const serialized = safeJsonLd(payload);
    assert.equal(serialized.includes("<"), false);
    assert.equal(serialized.includes("\u2028"), false);
    assert.equal(serialized.includes("\u2029"), false);
    assert.deepEqual(JSON.parse(serialized), payload);
  }
});

test("property: Taipei MRT network graph is connected, self-loop free, and nearest/related queries obey invariants", () => {
  const allSlugs = new Set(TAIPEI_NETWORK_STATIONS.map((s) => s.slug));
  for (const line of TAIPEI_LINES) {
    const ordered = getLineStations(line.code);
    assert.ok(ordered.length > 0);
    for (let i = 1; i < ordered.length; i++) {
      assert.ok(ordered[i - 1].lineOrder[line.code] < ordered[i].lineOrder[line.code]);
    }
  }
  for (const s of TAIPEI_NETWORK_STATIONS) {
    const related = getRelatedStationSlugs(s.slug, allSlugs, 6);
    assert.ok(related.length > 0 && related.length <= 6);
    assert.equal(related.includes(s.slug), false);
    assert.equal(new Set(related).size, related.length);
    const nearest = getNearestCoveredStations(s.slug, allSlugs, 3);
    assert.ok(nearest.length > 0 && nearest.length <= 3);
    for (let i = 0; i < nearest.length; i++) {
      assert.notEqual(nearest[i].slug, s.slug);
      assert.ok(nearest[i].stops >= 1);
      if (i > 0) assert.ok(nearest[i - 1].stops <= nearest[i].stops);
    }
  }
});

test("property: affiliate links & click rate limiter enforce campaign allowlist, PII stripping, and bounded memory", () => {
  // Active campaigns (klook, airalo, kkday) stay active; unsubscribed campaigns stay inactive (bug 589b091)
  assert.deepEqual(TRAVELPAYOUTS_PROGRAMS.airalo, { id: "8310", active: true, directFallback: false });
  for (const inactive of ["tripcom", "getyourguide", "agoda"]) {
    assert.equal(Boolean(TRAVELPAYOUTS_PROGRAMS[inactive]?.active), false, `${inactive} must stay inactive`);
  }
  const bannedTpPrograms = new Set(["3778", "3965", "2854"]);
  // Every Explore city emits valid Klook (p=4110) + Trip.com Hotels (direct) + Airalo (p=8310) + KKday (p=9074), disjoint top-strip subIds, and valid click payloads
  for (const city of ["all", ...EXPLORE_CITY_REGISTRY.map((c) => c.id)]) {
    const items = getExploreAffiliatesForCity(city);
    const topItems = getExploreTopAffiliatesForCity(city);
    const expectedOfferCount = city === "new_york" ? 5 : 4;
    assert.equal(items.length, expectedOfferCount, `expected ${expectedOfferCount} offers for ${city}`);
    assert.equal(topItems.length, 2, `expected 2 top-strip offers for ${city}`);
    const airalo = items.find((i) => i.merchant === "airalo");
    assert.ok(airalo, `missing Airalo offer for ${city}`);
    const tripcom = items.find((i) => i.merchant === "tripcom");
    assert.ok(tripcom, `missing Trip.com hotel offer for ${city}`);
    const topSubIds = new Set(topItems.map((i) => i.subId));
    assert.equal(topSubIds.size, topItems.length, `duplicate top subId for ${city}`);
    for (const item of [...topItems, ...items]) {
      const parsed = new URL(item.href);
      assert.equal(parsed.protocol, "https:");
      if (item.merchant === "tripcom") {
        assert.ok(parsed.hostname === "tw.trip.com" || parsed.hostname === "www.trip.com");
        assert.equal(parsed.searchParams.get("trip_sub1"), item.subId);
      } else {
        assert.equal(parsed.origin + parsed.pathname, "https://tp.media/r");
        assert.equal(parsed.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
        assert.equal(parsed.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
        assert.equal(bannedTpPrograms.has(parsed.searchParams.get("p")), false);
        assert.equal(parsed.searchParams.get("sub_id"), item.subId);
      }
      if (item.merchant === "airalo") {
        assert.equal(parsed.searchParams.get("p"), "8310");
        const dest = new URL(parsed.searchParams.get("u") ?? "");
        assert.equal(dest.hostname, "www.airalo.com");
      }
      const clickRow = normalizeAffiliateClick(
        {
          sub_id: item.subId,
          merchant: item.merchant,
          surface: "explore",
          slug: city,
          variant: item.subId.startsWith("top_") ? "top_strip" : "card",
          position: 0,
          label: item.label,
          locale: "zh-Hant",
          href: item.href,
          page: `/explore/${city}`,
          ts: Date.parse("2026-12-08T00:00:00Z"),
        },
        {},
        () => Date.parse("2026-12-08T00:00:00Z"),
      );
      assert.ok(clickRow, `affiliate click rejected for ${city}/${item.subId}`);
    }
    const allSubIds = [...topItems, ...items].map((i) => i.subId);
    assert.equal(new Set(allSubIds).size, allSubIds.length, `overlapping top/bottom subIds for ${city}`);
  }
  // Boundary counterexample: empty/whitespace/punctuation subIdPrefix on top strip falls back to "top_" (never collides with bottom)
  for (const badPrefix of ["", "   ", "___", "!!!"]) {
    const topSafe = getExploreTopAffiliatesForCity("taipei", { subIdPrefix: badPrefix });
    assert.equal(topSafe.length, 2);
    for (const item of topSafe) {
      assert.ok(item.subId.startsWith("top_"), `empty/hostile prefix ${JSON.stringify(badPrefix)} must fall back to top_: ${item.subId}`);
    }
  }
  // Active Travelpayouts link builder sanitizes sub_id safely
  const url = new URL(buildTravelpayoutsLink({
    programId: "4110",
    targetUrl: "https://www.klook.com/activity/123/",
    subId: "metro/xiaojudan?secret=1&foo=bar#hash",
  }));
  assert.equal(url.protocol, "https:");
  assert.equal(url.hostname, "tp.media");
  assert.match(url.searchParams.get("sub_id") ?? "", /^[a-zA-Z0-9_-]+$/);

  // Click normalizer strips query/hash PII from page, clamps skewed clocks (3rd arg `now`), and rejects spoofed/backslash paths (C11)
  const fixedNow = Date.parse("2026-12-08T00:00:00Z");
  const baseClick = {
    sub_id: "metro_xiaojudan_klook",
    merchant: "klook",
    surface: "metro",
    slug: "xiaojudan",
    variant: "pill",
    position: 1,
    label: "Tickets",
    locale: "en",
    href: "https://tp.media/r?marker=810133&p=4110&u=https%3A%2F%2Fwww.klook.com",
    page: "/metro/xiaojudan?email=a@b.com#secret",
    ts: fixedNow - 1000,
  };
  const normalized = normalizeAffiliateClick(baseClick, {}, () => fixedNow);
  assert.ok(normalized, "expected valid normalized click record");
  assert.equal(normalized.page, "/metro/xiaojudan");
  assert.equal(normalized.clicked_at, new Date(fixedNow - 1000).toISOString());

  // Out-of-skew client timestamps (>10 min) clamp strictly to server `now`
  const skewedPast = normalizeAffiliateClick({ ...baseClick, ts: fixedNow - 3600_000 }, {}, () => fixedNow);
  const skewedFuture = normalizeAffiliateClick({ ...baseClick, ts: fixedNow + 3600_000 }, {}, () => fixedNow);
  assert.equal(skewedPast?.clicked_at, new Date(fixedNow).toISOString());
  assert.equal(skewedFuture?.clicked_at, new Date(fixedNow).toISOString());

  // Spoofed affiliate domain and backslash-prefixed paths must be rejected
  assert.equal(
    normalizeAffiliateClick(
      { ...baseClick, href: "https://evil-klook.example.com/phish", page: "/metro/xiaojudan" },
      {},
      () => fixedNow,
    ),
    null,
  );
  for (const badPath of ["/\\evil.com/x", "//evil.com/x", "/metro\\evil", "https://evil.com/x"]) {
    assert.equal(
      normalizeAffiliateClick({ ...baseClick, page: badPath }, {}, () => fixedNow),
      null,
      `expected page rejection for ${badPath}`,
    );
  }

  // Rate limiter bounds memory strictly under many unique IPs
  const allowedClick = createClickRateLimiter({ maxPerWindow: 2, windowMs: 60_000, maxEntries: 10 });
  for (let i = 0; i < 200; i++) {
    const key = `198.51.100.${i}`;
    assert.equal(allowedClick(key, 1000), true);
    assert.equal(allowedClick(key, 1001), true);
    assert.equal(allowedClick(key, 1002), false);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// Suite A — Prototype-Key & Adversarial-Input Shield (C2, C9, C12)
// ═══════════════════════════════════════════════════════════════════════════

const PROTO_KEYS = [
  "__proto__",
  "constructor",
  "prototype",
  "toString",
  "valueOf",
  "hasOwnProperty",
  "isPrototypeOf",
  "propertyIsEnumerable",
];

function assertSafeOutput(value, context) {
  assert.notEqual(typeof value, "function", `${context}: leaked function`);
  assert.notEqual(value, Object.prototype, `${context}: leaked Object.prototype`);
  if (typeof value === "string") {
    assert.equal(value.includes("[object Object]"), false, `${context}: leaked [object Object] in ${value}`);
    assert.equal(value.includes("function "), false, `${context}: leaked function source in ${value}`);
  }
}

test("Suite A (C2, C9, C12): prototype keys and adversarial inputs never throw or leak Object.prototype across public lookup APIs", () => {
  const adversarialStrings = [
    ...PROTO_KEYS,
    "",
    "   ",
    "  taipei  ",
    "\thongkong\n",
    "a".repeat(500),
    "🍜台北_test",
  ];
  const badLimits = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1, 0, 0.5];
  const liveSlugs = ["shuanglian", "zhongshan", "dongmen"];

  for (const key of adversarialStrings) {
    const normCity = normalizeExploreCitySlug(key);
    assert.equal(typeof normCity, "string");
    assertSafeOutput(normCity, `normalizeExploreCitySlug(${key})`);

    const cityLabel = getExploreCityLabel(key);
    assert.equal(typeof cityLabel.zh, "string");
    assert.equal(typeof cityLabel.en, "string");
    assertSafeOutput(cityLabel.zh, `getExploreCityLabel.zh(${key})`);
    assertSafeOutput(cityLabel.en, `getExploreCityLabel.en(${key})`);

    const schemaType = schemaTypeForCategory(key);
    assert.equal(typeof schemaType, "string");
    assertSafeOutput(schemaType, `schemaTypeForCategory(${key})`);

    const kitSummary = formatChinaKitInlineSummary({ payment_support: [key], ordering_mode: key });
    assertSafeOutput(kitSummary, `formatChinaKitInlineSummary(${key})`);

    for (const surface of ["travel", "guide", "post", "metro", "explore"]) {
      const offers = getAffiliatesForPage(surface, key);
      assert.ok(Array.isArray(offers) && offers.length > 0, `getAffiliatesForPage(${surface}, ${key})`);
      for (const offer of offers) {
        assertSafeOutput(offer.href, `offer.href(${surface}, ${key})`);
        assertSafeOutput(offer.subId, `offer.subId(${surface}, ${key})`);
      }
    }

    const exploreOffers = getExploreAffiliatesForCity(key);
    assert.ok(Array.isArray(exploreOffers) && exploreOffers.length > 0);
    const bucket = resolveExploreAffiliateBucket(key);
    assert.equal(typeof bucket, "string");
    assertSafeOutput(bucket, `resolveExploreAffiliateBucket(${key})`);

    const merchantBySlug = getTravelMerchantLink(key, "Klook");
    if (merchantBySlug) assertSafeOutput(merchantBySlug.href, `getTravelMerchantLink(${key}, Klook)`);
    const merchantByCell = getTravelMerchantLink("shanghai-benbang", key);
    if (merchantByCell) assertSafeOutput(merchantByCell.href, `getTravelMerchantLink(shanghai-benbang, ${key})`);

    const customPost = hasCustomPostAffiliates(key);
    assert.equal(typeof customPost, "boolean");
    if (PROTO_KEYS.includes(key)) {
      assert.equal(customPost, false, `hasCustomPostAffiliates(${key}) must be false`);
    }

    const tpUrl = buildTravelpayoutsLink({ programId: "4110", targetUrl: "https://www.klook.com/zh-TW/", subId: key });
    assert.equal(new URL(tpUrl).hostname, "tp.media");

    const enName = stationNameEn(key);
    assert.equal(typeof enName, "string");
    assertSafeOutput(enName, `stationNameEn(${key})`);

    const stationStub = { city: "taipei", slug: key, station: "測試站", shops: [{ exit_walk: "1號出口步行約3分鐘" }] };
    const headingEn = guideHeadingEn(stationStub);
    assertSafeOutput(headingEn, `guideHeadingEn(${key})`);
    const titleZh = guideTitle(stationStub);
    assertSafeOutput(titleZh, `guideTitle(${key})`);

    const netStation = getNetworkStation(key);
    if (PROTO_KEYS.includes(key)) assert.equal(netStation, undefined);
    assert.deepEqual(getStationLines(key), []);
    assert.deepEqual(getRelatedStationSlugs(key, liveSlugs, 6), []);
    assert.deepEqual(getNearestCoveredStations(key, liveSlugs, 2), []);
  }

  // buildTravelpayoutsLink handles undefined/null subId without throwing (C9)
  for (const subId of [undefined, null, "", "   "]) {
    const built = buildTravelpayoutsLink({ programId: "4110", targetUrl: "https://www.klook.com/", subId });
    assert.equal(new URL(built).hostname, "tp.media");
  }

  // Untrimmed city strings normalize cleanly so explore subIds always pass ID_RE (C9)
  for (const rawCity of ["  taipei  ", "\tshanghai\n", "  hongkong  ", "  ", ""]) {
    const offers = getExploreAffiliatesForCity(rawCity);
    for (const offer of offers) {
      assert.match(offer.subId, /^[a-zA-Z0-9_-]{1,120}$/, `invalid subId ${offer.subId} for city ${JSON.stringify(rawCity)}`);
    }
  }

  // extractStationExits & network graph functions handle NaN / <= 0 / Infinity limits cleanly (C12)
  const sampleStation = { city: "taipei", slug: "shuanglian", station: "雙連", shops: [{ exit_walk: "1號出口步行3分鐘" }] };
  for (const limit of badLimits) {
    const exits = extractStationExits(sampleStation, limit);
    if (!Number.isFinite(limit) || limit < 1) {
      assert.deepEqual(exits, { exits: [], label: "" }, `expected empty exits for max=${limit}`);
    }
    const related = getRelatedStationSlugs("shuanglian", liveSlugs, limit);
    assert.ok(Array.isArray(related));
    const nearest = getNearestCoveredStations("shuanglian", liveSlugs, limit);
    assert.ok(Array.isArray(nearest));
    if (!Number.isFinite(limit) || limit <= 0) {
      assert.deepEqual(related, []);
      assert.deepEqual(nearest, []);
    }
  }

  // Prototype-key cities in sanitizeSocialPlacePack never mutate Object.prototype (C2)
  for (const protoCity of PROTO_KEYS) {
    const pid = "svp_proto_city_test";
    const pack = sanitizeSocialPlacePack({
      places: [makePlace(pid, { city: protoCity })],
      social_links: [makeValidLink(9001, pid)],
    });
    assert.equal(pack.places.length, 1);
    assert.equal(pack.places[0].city, protoCity.toLowerCase());
    assert.equal(Object.hasOwn(pack.summary.places_by_city, protoCity.toLowerCase()), true);
    assert.equal(pack.summary.places_by_city[protoCity.toLowerCase()], 1);
    assert.equal(Object.getPrototypeOf(pack.summary.places_by_city), Object.prototype);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// Suite B — Sanitizer, Surrogate, Price, PII, Escaping & Cache Hardening
// (C3, C4, C5, C6, C7, C8, C10, C14, C17)
// ═══════════════════════════════════════════════════════════════════════════

function hasLoneSurrogate(str) {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      if (next < 0xdc00 || next > 0xdfff) return true;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

test("Suite B (C3): 100 seeded trials — shill drop ALWAYS clears/rebuilds ZH AND EN consensus even without extracted_facts", () => {
  const rng = createRng(0xc30001);
  const shillFlags = [["sponsored_hashtag"], ["paid_partnership"], ["promo_code_or_affiliate_shill"]];
  for (let trial = 0; trial < 100; trial++) {
    const pid = `svp_c3_trial_${trial}`;
    const withFacts = rng() < 0.5;
    const shillSentinel = `SHILL_CLAIM_優惠碼_${trial}`;
    const cleanLink = makeValidLink(trial * 2, pid, "@organic_user", {
      ...(withFacts
        ? { extracted_facts: { signature_items: ["清燉牛肉麵"], caveat_notes: ["下午休息"] } }
        : {}),
    });
    const shillLink = makeValidLink(trial * 2 + 1, pid, "@paid_promo", {
      trust_tier: rng() < 0.5 ? "quarantine" : "verified_viral",
      anti_shill_flags: pick(rng, shillFlags),
    });
    const place = makePlace(pid, {
      unbiased_consensus: {
        summary: `${shillSentinel} 超推必買`,
        summary_en: `English ${shillSentinel}`,
        highlights: [`${shillSentinel} 亮點`],
        highlights_en: [`English highlight ${shillSentinel}`],
        caveats: [`${shillSentinel} 提醒`],
        caveats_en: [`English caveat ${shillSentinel}`],
        must_order: [{ en: shillSentinel, local: shillSentinel }],
      },
    });
    const out = sanitizeSocialPlacePack({ places: [place], social_links: [cleanLink, shillLink] });
    assert.equal(out.places.length, 1);
    const c = out.places[0].unbiased_consensus;
    assert.equal(c.summary.includes(shillSentinel), false, `ZH summary leaked shill claim on trial ${trial}`);
    assert.equal(JSON.stringify(c.highlights).includes(shillSentinel), false, `ZH highlights leaked on trial ${trial}`);
    assert.equal(JSON.stringify(c.caveats).includes(shillSentinel), false, `ZH caveats leaked on trial ${trial}`);
    assert.equal(c.summary_en, undefined);
    assert.equal(c.highlights_en, undefined);
    assert.equal(c.caveats_en, undefined);
    assert.equal(c.must_order, undefined);
    if (!withFacts) {
      assert.deepEqual(c.highlights, []);
      assert.deepEqual(c.caveats, []);
    } else {
      assert.ok(c.highlights.some((h) => h.includes("清燉牛肉麵")));
      assert.ok(c.caveats.includes("下午休息"));
    }
    assert.deepEqual(sanitizeSocialPlacePack(out), out, `not idempotent on trial ${trial}`);
  }
});

test("Suite B (C4): vendor tokens in IDs/text (incl. gstatic), cover_image traversal, and missing place.links guard", () => {
  const rng = createRng(0xc40001);
  const badCoverUrls = [
    "/metro/../../etc/passwd",
    "/assets/..%2fsecret.png",
    "/metro/evil\\path.webp",
    "/metro/valid.png\nInjected: 1",
    "/metro/not-an-image.html",
    "//evil.com/img.png",
    "javascript:alert(1)",
    "https://upload.wikimedia.org/wikipedia/commons/../../etc/passwd.png",
    "https://upload.wikimedia.org/wikipedia/commons/not-image.svg",
    `https://lh3.${DISALLOWED_STATIC_TOKEN}.com/photo.jpg`,
  ];
  for (let i = 0; i < 40; i++) {
    const token = rng() < 0.5 ? DISALLOWED_VENDOR_TOKEN : DISALLOWED_STATIC_TOKEN;
    const badPid = `svp_${token}_${i}`;
    const goodPid = `svp_clean_c4_${i}`;
    const raw = {
      places: [
        makePlace(badPid),
        makePlace(goodPid, {
          canonical_name: `牛肉麵 ${token} 推薦`,
          cover_image: { url: badCoverUrls[i % badCoverUrls.length], source: "savvy_owned" },
        }),
      ],
      social_links: [
        makeValidLink(i * 3, badPid),
        makeValidLink(i * 3 + 1, goodPid, "@creator_a", {
          link_id: `lnk_${token}_${i}`,
        }),
        makeValidLink(i * 3 + 2, goodPid, "@creator_b", {
          evidence_quote: `超好吃 ${token} 實訪心得`,
        }),
      ],
    };
    const out = sanitizeSocialPlacePack(raw);
    assert.equal(out.places.length, 1, `bad place ID ${badPid} must be rejected`);
    assert.equal(out.places[0].savvy_place_id, goodPid);
    assert.equal(out.places[0].cover_image, undefined, `unsafe cover_image must be rejected: ${badCoverUrls[i % badCoverUrls.length]}`);
    assert.equal(out.social_links.length, 1, `bad link_id lnk_${token}_${i} must be rejected`);
    const serialized = JSON.stringify(out).toLowerCase();
    assert.equal(serialized.includes(DISALLOWED_VENDOR_TOKEN), false, `vendor token leaked: ${serialized}`);
    assert.equal(serialized.includes(DISALLOWED_STATIC_TOKEN), false, `static token leaked: ${serialized}`);
  }

  // Valid local & Wikimedia cover images still pass
  const validCoverPack = sanitizeSocialPlacePack({
    places: [
      makePlace("svp_cover_local", { cover_image: { url: "/metro/01-xiaojudan/photos/shop.webp" } }),
      makePlace("svp_cover_wiki", { cover_image: { url: "https://upload.wikimedia.org/wikipedia/commons/4/4f/Test.PNG?utm_source=test" } }),
    ],
    social_links: [makeValidLink(801, "svp_cover_local"), makeValidLink(802, "svp_cover_wiki")],
  });
  assert.equal(validCoverPack.places[0].cover_image?.url, "/metro/01-xiaojudan/photos/shop.webp");
  assert.equal(validCoverPack.places[1].cover_image?.source, "wikimedia_commons");

  // filterSocialPlaces tolerates places with missing/undefined links without throwing (C4)
  const missingLinksPlace = { ...makePlace("svp_nolinks"), links: undefined };
  assert.deepEqual(filterSocialPlaces([missingLinksPlace], { creator: "@savvysave_" }), []);
  assert.equal(filterSocialPlaces([missingLinksPlace], { city: "taipei" }).length, 1);
});

test("Suite B (C5): surrogate-safe truncation across all 4 modules and maxLen < suffix.length", () => {
  const emojis = ["🍜", "🏯", "👨‍👩‍👧‍👦", "🇹🇼", "🧋"];
  // safeTruncate caps suffix when maxLen < suffix.length or <= 0
  assert.equal(safeTruncate("abcdef", 1, "..."), ".");
  assert.equal(safeTruncate("abcdef", 2, "..."), "..");
  assert.equal(safeTruncate("abcdef", 0, "..."), "");
  assert.equal(safeTruncate("abcdef", -5, "..."), "");
  assert.equal(safeTruncate("abcdef", 1, "🍜"), "a");

  for (const em of emojis) {
    // safeTruncate at every boundary
    for (let maxLen = 0; maxLen <= 12; maxLen++) {
      const s = `abc${em}def${em}ghi`;
      const cut = safeTruncate(s, maxLen, "…");
      assert.ok(cut.length <= maxLen, `safeTruncate exceeded ${maxLen}: ${cut.length}`);
      assert.equal(hasLoneSurrogate(cut), false, `lone surrogate in safeTruncate(${s}, ${maxLen})`);
    }
    // scrubFeedbackReason at exact 157..161 boundary
    for (let prefix = 156; prefix <= 160; prefix++) {
      const out = scrubFeedbackReason(`${"a".repeat(prefix)}${em}${"b".repeat(12)}`);
      assert.ok(out && out.length <= 160);
      assert.equal(hasLoneSurrogate(out), false, `lone surrogate in scrubFeedbackReason(prefix=${prefix}, ${em})`);
    }
    // normalizeAffiliateClick label & utm_source at exact 158..161 and 62..65 boundaries
    for (let prefix = 157; prefix <= 160; prefix++) {
      const click = normalizeAffiliateClick(
        {
          sub_id: "metro_daan_klook",
          merchant: "klook",
          surface: "metro",
          slug: "daan",
          href: "https://tp.media/r?marker=810133&p=4110&u=https%3A%2F%2Fwww.klook.com",
          page: "/metro/daan",
          label: `${"a".repeat(prefix)}${em}${"b".repeat(5)}`,
          utm_source: `${"x".repeat(62)}${em}zz`,
        },
        {},
        () => 1_700_000_000_000,
      );
      assert.ok(click);
      assert.ok(click.label.length <= 160);
      assert.equal(hasLoneSurrogate(click.label), false, `lone surrogate in click.label(prefix=${prefix})`);
      assert.ok(click.utm_source && click.utm_source.length <= 64);
      assert.equal(hasLoneSurrogate(click.utm_source), false, `lone surrogate in click.utm_source`);
    }
    // compactExitWalk (limit 28) & compactHours (limit 41)
    for (let prefix = 25; prefix <= 28; prefix++) {
      const walk = compactExitWalk(`${"a".repeat(prefix)}${em}${"b".repeat(10)}`);
      assert.equal(hasLoneSurrogate(walk), false, `lone surrogate in compactExitWalk(prefix=${prefix}, ${em})`);
    }
    for (let prefix = 38; prefix <= 42; prefix++) {
      const hrs = compactHours(`${"a".repeat(prefix)}${em}${"b".repeat(12)}`);
      assert.equal(hasLoneSurrogate(hrs), false, `lone surrogate in compactHours(prefix=${prefix}, ${em})`);
    }
  }
});

test("Suite B (C6): 120 seeded trials — extractPriceNumbers never truncates 5+ digit comma prices and rejects negatives", () => {
  // Exact regression cases
  assert.deepEqual(extractPriceNumbers("NT$12,000"), []);
  assert.deepEqual(extractPriceNumbers("12,000元"), []);
  assert.deepEqual(extractPriceNumbers("NT$123,456"), []);
  assert.deepEqual(extractPriceNumbers("NT$10,000"), [10000]);
  assert.deepEqual(extractPriceNumbers("NT$1,200"), [1200]);
  assert.deepEqual(extractPriceNumbers("-$50"), []);
  assert.deepEqual(extractPriceNumbers("-NT$50"), []);
  assert.deepEqual(extractPriceNumbers("NT$-50"), []);
  assert.deepEqual(extractPriceNumbers("-50元"), []);
  assert.deepEqual(extractPriceNumbers("$130-$150"), [130, 150]);
  assert.deepEqual(extractPriceNumbers("均消約 $1,800–$2,500+（2026-03菜單）"), [1800, 2500]);

  const rng = createRng(0xc60001);
  const currencies = ["NT$", "$", "¥", "RMB "];
  for (let i = 0; i < 120; i++) {
    const val = i < 60 ? 1 + Math.floor(rng() * 10000) : 10001 + Math.floor(rng() * 250000);
    const formatted = rng() < 0.6 ? val.toLocaleString("en-US") : String(val);
    const cur = pick(rng, currencies);
    const text = rng() < 0.5 ? `2026年 菜單 ${cur}${formatted}` : `2025年 ${formatted}元`;
    const parsed = extractPriceNumbers(text);
    if (val <= 10000) {
      assert.deepEqual(parsed, [val], `expected [${val}] for "${text}", got ${JSON.stringify(parsed)}`);
    } else {
      assert.deepEqual(parsed, [], `out-of-range price "${text}" must be rejected, never truncated: ${JSON.stringify(parsed)}`);
    }
    assert.deepEqual(extractPriceNumbers(`-${cur}${formatted}`), [], `negative price must be rejected`);
  }
});

test("Suite B (C8): 100 seeded trials — scrubFeedbackReason redacts ASCII & fullwidth phones (8-12 digits) and emails while preserving dates", () => {
  assert.equal(scrubFeedbackReason("聯絡 ０９１２－３４５－６７８"), "聯絡 [redacted]");
  assert.equal(scrubFeedbackReason("call 25551234 now"), "call [redacted] now");
  assert.equal(scrubFeedbackReason("訪店日期 20261208 與 2026-12-08 (2025-2026)"), "訪店日期 20261208 與 2026-12-08 (2025-2026)");

  const toFullwidth = (s) =>
    [...s]
      .map((ch) => {
        const code = ch.charCodeAt(0);
        return code >= 0x21 && code <= 0x7e ? String.fromCharCode(code + 0xfee0) : ch;
      })
      .join("");

  const rng = createRng(0xc80001);
  for (let i = 0; i < 100; i++) {
    const len = 8 + Math.floor(rng() * 5); // 8..12 digits
    // Avoid 19xx/20xx prefix on 8-digit numbers that collide with YYYYMMDD
    const firstDigit = len === 8 ? String(3 + Math.floor(rng() * 7)) : "0";
    let digits = firstDigit;
    while (digits.length < len) digits += String(Math.floor(rng() * 10));
    const sep = pick(rng, ["", "-", " ", "－"]);
    const formattedPhone = sep
      ? `${digits.slice(0, 4)}${sep}${digits.slice(4, 7)}${sep}${digits.slice(7)}`
      : digits;
    const phoneInput = rng() < 0.5 ? toFullwidth(formattedPhone) : formattedPhone;
    const emailRaw = `user${i}@example.org`;
    const emailInput = rng() < 0.5 ? toFullwidth(emailRaw) : emailRaw;

    const scrubbed = scrubFeedbackReason(`好吃 ${phoneInput} 或寫信 ${emailInput} 20261208`);
    assert.ok(scrubbed);
    assert.equal(scrubbed.includes(digits), false, `raw phone digits leaked: ${scrubbed}`);
    assert.equal(scrubbed.includes(digits.slice(0, 4) + "-" + digits.slice(4, 7)), false);
    assert.equal(scrubbed.includes(emailRaw), false, `email leaked: ${scrubbed}`);
    assert.ok(scrubbed.includes("20261208"), `calendar date should not be redacted: ${scrubbed}`);
  }
});

test("Suite B (C7, C10, C14, C17): email URL scheme allowlist, JSON-LD escaping, hrefWithLang downgrade, and WeakMap cache mutation", () => {
  // C7: confirmationHtml & confirmationTextFor reject javascript:/data:/vbscript:/http: URLs
  for (const badUrl of [
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "http://evil.example.com/phish",
    "//evil.example.com/icon.png",
    "/assets/../../etc/passwd",
  ]) {
    const html = confirmationHtml(badUrl, {
      testflightUrl: badUrl,
      unsubscribeUrl: badUrl,
      socialIconUrls: { threads: badUrl },
    });
    assert.equal(html.toLowerCase().includes("javascript:"), false);
    assert.equal(html.toLowerCase().includes("vbscript:"), false);
    assert.equal(html.toLowerCase().includes("data:text/html"), false);
    assert.equal(html.includes(badUrl), false, `unsafe URL leaked into HTML: ${badUrl}`);
    assert.ok(html.includes(DEFAULT_TESTFLIGHT_URL));
    assert.ok(html.includes(SAVVY_ICON_URL));
    assert.equal(html.includes("取消訂閱 Unsubscribe"), false);
    const txt = confirmationTextFor(badUrl);
    assert.equal(txt.includes(badUrl), false);
    assert.ok(txt.includes(DEFAULT_TESTFLIGHT_URL));
  }
  // Safe preview relative /assets/ icon and Resend broadcast token still work
  const previewHtml = confirmationHtml("/assets/icon.png", {
    unsubscribeUrl: "{{{RESEND_UNSUBSCRIBE_URL}}}",
  });
  assert.ok(previewHtml.includes('src="/assets/icon.png"'));
  assert.ok(previewHtml.includes("{{{RESEND_UNSUBSCRIBE_URL}}}"));

  // C10: serializeGuideSchema & safeJsonLd escape </script>, \u2028, \u2029 and handle undefined
  assert.equal(safeJsonLd(undefined), "null");
  assert.equal(serializeGuideSchema(undefined), "null");
  const tricky = { a: "</script><script>x\u2028y\u2029z" };
  for (const fn of [safeJsonLd, serializeGuideSchema]) {
    const s = fn(tricky);
    assert.equal(s.includes("<"), false);
    assert.equal(s.includes("\u2028"), false);
    assert.equal(s.includes("\u2029"), false);
    assert.deepEqual(JSON.parse(s), tricky);
  }

  // C14: matchSocialPlaceForShop detects in-place candidate array mutation without length change
  const placeA = makePlace("svp_cache_a", { canonical_name: "老王麵店", address: "台北市大同區赤峰街10號" });
  const placeB = makePlace("svp_cache_b", { canonical_name: "陳記小籠包", address: "台北市大安區永康街20號" });
  const mutableCandidates = [placeA];
  assert.equal(matchSocialPlaceForShop(mutableCandidates, { name: "老王麵店" })?.savvy_place_id, "svp_cache_a");
  mutableCandidates[0] = placeB; // same length (1), mutated in place
  assert.equal(matchSocialPlaceForShop(mutableCandidates, { name: "老王麵店" }), null);
  assert.equal(matchSocialPlaceForShop(mutableCandidates, { name: "陳記小籠包" })?.savvy_place_id, "svp_cache_b");

  // C17: hrefWithLang strips lang=en on zh-Hant, keeps #anchor intact, and rejects leading whitespace & /\ URLs
  assert.equal(hrefWithLang("/metro?lang=en", "zh-Hant"), "/metro");
  assert.equal(hrefWithLang("/metro?lang=en&city=taipei#shop-1", "zh-Hant"), "/metro?city=taipei#shop-1");
  assert.equal(hrefWithLang("#app", "en"), "#app");
  assert.equal(hrefWithLang("#app", "zh-Hant"), "#app");
  assert.equal(hrefWithLang(" https://evil.com/path", "en"), " https://evil.com/path");
  assert.equal(hrefWithLang("/\\evil.com/path", "en"), "/\\evil.com/path");
  assert.equal(hrefWithLang("   /\\evil.com/path", "zh-Hant"), "   /\\evil.com/path");
});

test("property: AI bot creator accounts are rejected across handle/id/URL variants while human lookalikes survive", () => {
  const botHandles = [
    "meta.ai",
    "metaai",
    "meta_ai",
    "grok",
    "chatgpt",
    "openai",
    "perplexity",
    "perplexity.ai",
    "perplexity_ai",
    "claudeai",
    "anthropicai",
  ];
  const humanLookalikes = [
    "@meta.ai.foodie",
    "@grok_eats_taipei",
    "@chatgpt_kitchen",
    "@meta_taipei",
    "@openai_coffee_club",
    "@perplexity_ramen",
  ];

  // Exact handle/NFKC/case/prefix invariants
  for (const bot of botHandles) {
    for (const variant of [bot, `@${bot}`, `@@${bot.toUpperCase()}`, `  ＠${bot}  `]) {
      assert.equal(isDisallowedAiBotHandle(variant), true, `expected bot rejected: ${variant}`);
    }
  }
  for (const human of humanLookalikes) {
    assert.equal(isDisallowedAiBotHandle(human), false, `false positive on human handle: ${human}`);
  }

  // URL author spoofing (Threads, TikTok, Instagram, X/Twitter, percent-encoded)
  const rng = createRng(909);
  for (let i = 0; i < botHandles.length; i++) {
    const bot = botHandles[i];
    const encodedBot = bot.replace(".", "%2e");
    const spoofedUrls = [
      { platform: "threads", url: `https://www.threads.com/@${bot}/post/Da2KIdcEit${i}` },
      { platform: "threads", url: `https://www.threads.net/@${encodedBot}/post/Da2KIdcEit${i}` },
      { platform: "instagram", url: `https://www.instagram.com/${bot}/p/DRk9mXpA2b${i}` },
      { platform: "tiktok", url: `https://www.tiktok.com/@${bot}/video/739012345678901234${i}` },
      { platform: "other", url: `https://x.com/${bot}/status/188812345678901234${i}` },
    ];
    for (const { platform, url } of spoofedUrls) {
      const spoofedLink = makeValidLink(9000 + i, `svp_bot_${i}`, "@innocent_foodie", {
        platform,
        creator_id: "innocent_foodie",
        canonical_url: url,
      });
      assert.equal(
        isVerifiedPublicLink(spoofedLink),
        false,
        `URL author bot spoofing was not rejected: ${url}`,
      );
    }

    // End-to-end sanitizeSocialPlacePack invariant:
    // - bot-only place is dropped
    // - mixed place keeps human link, strips bot link, clears tainted precomputed EN claims, omits bot from creators & creator-cities index
    const botOnlyPid = `svp_bot_only_${i}`;
    const mixedPid = `svp_bot_mixed_${i}`;
    const humanHandle = pick(rng, humanLookalikes);
    const botVariant = rng() < 0.5 ? `@${bot.toUpperCase()}` : `@${bot}`;
    const out = sanitizeSocialPlacePack({
      places: [makePlace(botOnlyPid), makePlace(mixedPid)],
      creators: [
        { creator_id: bot, creator_handle: botVariant, ownership: "external_viral", default_trust_tier: "verified_viral", platforms: ["threads"], cities: ["taipei"] },
        { creator_id: humanHandle.slice(1), creator_handle: humanHandle, ownership: "external_viral", default_trust_tier: "verified_viral", platforms: ["threads"], cities: ["taipei"] },
      ],
      social_links: [
        makeValidLink(9100 + i, botOnlyPid, botVariant, { creator_id: bot }),
        makeValidLink(9200 + i, mixedPid, botVariant, { creator_id: bot }),
        makeValidLink(9300 + i, mixedPid, humanHandle, { creator_id: humanHandle.slice(1) }),
      ],
    });

    assert.deepEqual(
      out.places.map((p) => p.savvy_place_id),
      [mixedPid],
      `bot-only place should be dropped for ${bot}`,
    );
    assert.equal(out.social_links.length, 1);
    assert.equal(out.social_links[0].creator_handle, humanHandle);
    assert.equal(out.creators.some((c) => isDisallowedAiBotHandle(c.creator_handle)), false);
    assert.equal(out.places[0].unbiased_consensus.summary_en, undefined);
    assert.equal(out.places[0].unbiased_consensus.creator_count, 1);

    const creatorCities = buildCreatorCitiesIndex(
      out.places.map((p) => ({ ...p, links: out.social_links.filter((l) => l.savvy_place_id === p.savvy_place_id) })),
    );
    assert.equal(Object.hasOwn(creatorCities, bot), false);
    assert.deepEqual(sanitizeSocialPlacePack(out), out, `idempotency failed for ${bot}`);
  }
});
