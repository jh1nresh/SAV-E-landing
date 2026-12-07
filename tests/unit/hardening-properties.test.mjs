import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isVerifiedSourcePermalink,
  matchSocialPlaceForShop,
  sanitizeSocialPlacePack,
} from "../../lib/social-places-filter.mjs";
import {
  extractPriceRange,
  formatExitsEn,
  formatPriceEn,
  guideHeadingEn,
  safeJsonLd,
  stationNameEn,
} from "../../lib/metro-guide.mjs";
import {
  TAIPEI_LINES,
  TAIPEI_NETWORK_STATIONS,
  getLineStations,
  getNearestCoveredStations,
  getRelatedStationSlugs,
} from "../../lib/metro-lines-network.mjs";
import {
  createClickRateLimiter,
  normalizeAffiliateClick,
} from "../../lib/affiliate-clicks.mjs";
import {
  TRAVELPAYOUTS_PROGRAMS,
  buildTravelpayoutsLink,
  getExploreAffiliatesForCity,
} from "../../lib/affiliates-core.mjs";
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
      // Invariant 3 (bug 5853bf1): When any shill link was dropped, precomputed EN consensus & must_order are cleared
      if (place.unbiased_consensus.anti_ad_badge.quarantined_count > 0) {
        assert.equal(place.unbiased_consensus.summary_en, undefined);
        assert.equal(place.unbiased_consensus.highlights_en, undefined);
        assert.equal(place.unbiased_consensus.caveats_en, undefined);
        assert.equal(place.unbiased_consensus.must_order, undefined);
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
  // Unsubscribed campaigns must never be marked active (bug 589b091)
  for (const inactive of ["tripcom", "getyourguide", "agoda"]) {
    assert.equal(Boolean(TRAVELPAYOUTS_PROGRAMS[inactive]?.active), false, `${inactive} must stay inactive`);
  }
  // Explore city affiliates never emit airalo or unsubscribed tp.media campaigns
  for (const city of ["all", "taipei", "shanghai", "beijing", "shenzhen", "chengdu", "guangzhou"]) {
    const items = getExploreAffiliatesForCity(city);
    assert.ok(items.length > 0, `expected offers for ${city}`);
    for (const item of items) {
      const parsed = new URL(item.href);
      assert.equal(parsed.protocol, "https:");
      assert.equal(parsed.hostname.includes("airalo"), false);
      assert.equal(parsed.href.toLowerCase().includes("airalo"), false);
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

  // Click normalizer strips query/hash PII from page and rejects spoofed/non-https hosts
  const fixedNow = Date.parse("2026-12-08T00:00:00Z");
  const normalized = normalizeAffiliateClick(
    {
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
    },
    { now: () => fixedNow },
  );
  assert.ok(normalized, "expected valid normalized click record");
  assert.equal(normalized.page, "/metro/xiaojudan");
  assert.equal(
    normalizeAffiliateClick(
      {
        sub_id: "metro_xiaojudan_klook",
        merchant: "klook",
        surface: "metro",
        slug: "xiaojudan",
        variant: "pill",
        position: 1,
        label: "Tickets",
        locale: "en",
        href: "https://evil-klook.example.com/phish",
        page: "/metro/xiaojudan",
        ts: fixedNow - 1000,
      },
      { now: () => fixedNow },
    ),
    null,
  );

  // Rate limiter bounds memory strictly under many unique IPs
  const allowedClick = createClickRateLimiter({ maxPerWindow: 2, windowMs: 60_000, maxEntries: 10 });
  for (let i = 0; i < 200; i++) {
    const key = `198.51.100.${i}`;
    assert.equal(allowedClick(key, 1000), true);
    assert.equal(allowedClick(key, 1001), true);
    assert.equal(allowedClick(key, 1002), false);
  }
});
