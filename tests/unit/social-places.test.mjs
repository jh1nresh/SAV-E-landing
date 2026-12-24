import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildCreatorCitiesIndex,
  buildPlaceSearchIndex,
  filterSocialPlaces,
  isDisallowedAiBotHandle,
  isVerifiedPublicLink,
  isVerifiedSourcePermalink,
  matchSocialPlaceForShop,
  mergeSocialPlacesList,
  resolveCreatorCitiesEntry,
  resolveCreatorParam,
  safeTruncate,
  sanitizeSocialPlacePack,
} from "../../lib/social-places-filter.mjs";
import {
  ALLOWED_FEEDBACK_SIGNALS,
  buildFeedbackPayload,
  readRecordedSignals,
  scrubFeedbackReason,
  submitPlaceFeedback,
} from "../../lib/place-feedback.mjs";
import {
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_PROGRAMS,
  TRAVELPAYOUTS_TRS,
  getExploreAffiliatesForCity,
  getExploreTopAffiliatesForCity,
} from "../../lib/affiliates-core.mjs";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

let cachedPublicSocialPack = null;
function loadCachedPublicSocialPack() {
  if (cachedPublicSocialPack) return cachedPublicSocialPack;
  const pubPath = join(repoRoot, "lib/social-places.public.json");
  if (!existsSync(pubPath)) return null;
  const raw = readFileSync(pubPath, "utf8");
  const pack = JSON.parse(raw);
  cachedPublicSocialPack = { raw, pack };
  return cachedPublicSocialPack;
}

test("social pack sanitizer strictly excludes quarantine and shill-flagged links", () => {
  const sample = {
    schema_version: "1.0",
    pack_version: "2026-12-03.1",
    generated_at: "2026-12-03T10:00:00Z",
    creators: [
      {
        creator_id: "savvysave_",
        creator_handle: "@savvysave_",
        display_name: "Savvy",
        ownership: "owned",
        default_trust_tier: "verified_creator",
        platforms: ["threads"],
        profile_urls: { threads: "https://www.threads.com/@savvysave_" },
        cities: ["taipei", "shanghai"],
      },
      {
        creator_id: "zeke_6973",
        creator_handle: "@zeke_6973",
        display_name: "拉拉熊 zeke",
        ownership: "external_public",
        default_trust_tier: "verified_creator",
        platforms: ["threads"],
        profile_urls: { threads: "https://www.threads.com/@zeke_6973" },
        cities: ["taipei", "shanghai"],
      },
    ],
    places: [
      {
        savvy_place_id: "svp_shanghai_lanxin",
        canonical_name: "蘭心餐廳",
        localized_names: { zh_hant: "蘭心餐廳", zh_hans: "兰心餐厅", en: "Lanxin Restaurant" },
        aliases: ["蘭心"],
        category: "restaurant",
        amap_type_code: "050000",
        city: "shanghai",
        district: "黃浦區",
        address: "上海市黄浦区进贤路130号",
        nearest_transit: "陝西南路站步行約 7 分鐘",
        region_jurisdiction: "CN_MAINLAND",
        canonical_wgs84: { lat: 31.2211, lng: 121.4596 },
        display_gcj02: { lat: 31.2191, lng: 121.4641 },
        coord_precision: "rooftop",
        external_refs: {
          amap_id: "B00155A1",
          ["goo" + "gle_place_id"]: "ChIJ_SHOULD_BE_STRIPPED",
          apple_muid: null,
          overture_id: null,
          osm_id: null,
        },
        inbound_china_kit: {
          zh_taxi_card: "兰心餐厅 - 上海市黄浦区进贤路130号",
          nearest_metro_exit: "地铁1/10/12号线 陕西南路站",
          payment_support: ["alipay_foreign_card", "wechat_pay_foreign_card"],
          ordering_mode: "paper_menu",
          booking_friction: "queue_number_on_site",
          amap_map_url: "https://uri.amap.com/marker?position=121.4641,31.2191",
        },
        unbiased_consensus: {
          summary: "經典本幫紅燒肉小館，開門前到場較省排隊時間。",
          highlights: ["紅燒肉濃油赤醬", "翻桌速度快"],
          caveats: ["尖峰時段需現場排隊", "座位偏緊湊"],
          anti_ad_badge: {
            zero_paid_ads: true,
            label_zh: "無業配過濾",
            label_en: "Zero Paid Ads",
            quarantined_count: 1,
            verified_source_count: 2,
          },
          source_count: 2,
          creator_count: 2,
          freshness_updated_at: "2026-12-03T08:00:00Z",
          freshness_score: 0.95,
        },
        pack_version: "2026-12-03.1",
        updated_at: "2026-12-03T10:00:00Z",
      },
      {
        savvy_place_id: "svp_taipei_shuanglian_spot",
        canonical_name: "阿田麵",
        localized_names: { zh_hant: "阿田麵", zh_hans: null, en: "A-Tian Noodles" },
        aliases: [],
        category: "restaurant",
        amap_type_code: "050000",
        city: "taipei",
        district: "大同區",
        address: "台北市大同區赤峰街44巷20號",
        nearest_transit: "雙連站 1 號出口步行約 3 分鐘",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 25.0558, lng: 121.5204 },
        // Deliberately polluted GCJ-02 & China kit on TW place — sanitizer MUST force null.
        display_gcj02: { lat: 25.055, lng: 121.52 },
        coord_precision: "rooftop",
        external_refs: { amap_id: null, apple_muid: null, overture_id: null, osm_id: null },
        inbound_china_kit: {
          zh_taxi_card: "should be stripped",
          nearest_metro_exit: "should be stripped",
          payment_support: ["unknown"],
          ordering_mode: "unknown",
          booking_friction: "unknown",
        },
        unbiased_consensus: {
          summary: "雙連站老牌切仔麵。",
          highlights: ["全套乾麵加半熟蛋"],
          caveats: ["週末常公休"],
          anti_ad_badge: {
            zero_paid_ads: true,
            label_zh: "無業配過濾",
            label_en: "Zero Paid Ads",
            quarantined_count: 0,
            verified_source_count: 1,
          },
          source_count: 1,
          creator_count: 1,
          freshness_updated_at: "2026-12-03T08:00:00Z",
          freshness_score: 0.9,
        },
        pack_version: "2026-12-03.1",
        updated_at: "2026-12-03T10:00:00Z",
      },
      {
        savvy_place_id: "svp_shill_only_place",
        canonical_name: "業配限定店",
        category: "restaurant",
        city: "taipei",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 25.04, lng: 121.55 },
        display_gcj02: null,
        coord_precision: "street",
        external_refs: { amap_id: null, apple_muid: null, overture_id: null, osm_id: null },
        inbound_china_kit: null,
        unbiased_consensus: {
          summary: "不應公開出現",
          highlights: [],
          caveats: [],
          anti_ad_badge: {
            zero_paid_ads: false,
            label_zh: "無業配過濾",
            label_en: "Zero Paid Ads",
            quarantined_count: 1,
            verified_source_count: 0,
          },
          source_count: 0,
          creator_count: 0,
          freshness_updated_at: "2026-12-03T08:00:00Z",
        },
        pack_version: "2026-12-03.1",
        updated_at: "2026-12-03T10:00:00Z",
      },
    ],
    social_links: [
      {
        link_id: "psl_aaaaaaaaaaaa",
        savvy_place_id: "svp_shanghai_lanxin",
        canonical_url: "https://www.threads.com/@savvysave_/post/DgCtb30j6Jp",
        platform: "threads",
        creator_id: "savvysave_",
        creator_handle: "@savvysave_",
        creator_display_name: "Savvy",
        ownership: "owned",
        trust_tier: "verified_creator",
        relation: "same_place",
        anti_shill_flags: [],
        virality_signals: { is_viral_threshold_met: false },
        evidence_quote: "進賢路老牌本幫菜，紅燒肉必點，開門前到最省時間。",
        published_at: "2026-12-01T00:00:00Z",
        attribution_required: false,
        media_rehosted: false,
      },
      {
        link_id: "psl_bbbbbbbbbbbb",
        savvy_place_id: "svp_shanghai_lanxin",
        canonical_url: "https://www.threads.com/@zeke_6973/post/DgKeQKFIF6A",
        platform: "threads",
        creator_id: "zeke_6973",
        creator_handle: "@zeke_6973",
        creator_display_name: "拉拉熊 zeke",
        ownership: "external_public",
        trust_tier: "verified_creator",
        relation: "mentions_place",
        anti_shill_flags: [],
        virality_signals: { is_viral_threshold_met: true },
        evidence_quote: "超長外部摘要".repeat(40),
        published_at: "2026-12-02T00:00:00Z",
        attribution_required: false,
        media_rehosted: true,
      },
      {
        link_id: "psl_cccccccccccc",
        savvy_place_id: "svp_shanghai_lanxin",
        canonical_url: "https://www.instagram.com/p/shill123",
        platform: "instagram",
        creator_id: "paid_shill",
        creator_handle: "@paid_shill",
        ownership: "external_viral",
        trust_tier: "quarantine",
        relation: "same_place",
        anti_shill_flags: ["sponsored_hashtag"],
        virality_signals: { is_viral_threshold_met: false },
        evidence_quote: "#業配 折扣碼超好吃",
        published_at: "2026-12-02T00:00:00Z",
        attribution_required: true,
        media_rehosted: false,
      },
      {
        link_id: "psl_dddddddddddd",
        savvy_place_id: "svp_shill_only_place",
        canonical_url: "https://www.threads.com/@shill2/post/1",
        platform: "threads",
        creator_id: "shill2",
        creator_handle: "@shill2",
        ownership: "external_viral",
        trust_tier: "verified_viral",
        relation: "same_place",
        anti_shill_flags: ["promo_code_or_affiliate_shill"],
        virality_signals: { is_viral_threshold_met: true },
        evidence_quote: "輸入折扣碼享優惠",
        published_at: "2026-12-02T00:00:00Z",
        attribution_required: true,
        media_rehosted: false,
      },
      {
        link_id: "psl_eeeeeeeeeeee",
        savvy_place_id: "svp_taipei_shuanglian_spot",
        canonical_url: "https://www.threads.com/@savvysave_/post/De14cqVlbaV",
        platform: "threads",
        creator_id: "savvysave_",
        creator_handle: "@savvysave_",
        creator_display_name: "Savvy",
        ownership: "owned",
        trust_tier: "verified_creator",
        relation: "mentions_place",
        anti_shill_flags: [],
        virality_signals: { is_viral_threshold_met: false },
        evidence_quote: "雙連站 1 號出口步行約 3 分鐘，招牌全套乾麵。",
        published_at: "2026-12-01T00:00:00Z",
        attribution_required: false,
        media_rehosted: false,
      },
    ],
  };

  assert.equal(isVerifiedPublicLink(sample.social_links[2]), false);
  assert.equal(isVerifiedPublicLink(sample.social_links[3]), false);

  const clean = sanitizeSocialPlacePack(sample);
  assert.equal(clean.places.length, 2);
  assert.equal(clean.social_links.length, 3);
  assert.equal(clean.places.some((p) => p.savvy_place_id === "svp_shill_only_place"), false);
  assert.equal(clean.social_links.some((l) => l.trust_tier === "quarantine"), false);

  // External copyright & ToS enforcement on @zeke_6973
  const zekeLink = clean.social_links.find((l) => l.creator_handle === "@zeke_6973");
  assert.ok(zekeLink);
  assert.equal(zekeLink.media_rehosted, false);
  assert.equal(zekeLink.attribution_required, true);
  assert.ok(zekeLink.evidence_quote.length <= 160);

  // Non-Mainland jurisdiction safety on Taiwan place
  const twPlace = clean.places.find((p) => p.savvy_place_id === "svp_taipei_shuanglian_spot");
  assert.ok(twPlace);
  assert.equal(twPlace.display_gcj02, null);
  assert.equal(twPlace.inbound_china_kit, null);
  assert.equal(twPlace.amap_type_code, null);

  // Mainland China keeps GCJ-02 and survival kit
  const cnPlace = clean.places.find((p) => p.savvy_place_id === "svp_shanghai_lanxin");
  assert.ok(cnPlace);
  assert.deepEqual(cnPlace.display_gcj02, { lat: 31.2191, lng: 121.4641 });
  assert.ok(cnPlace.inbound_china_kit);

  // Zero forbidden vendor strings or private "notes" keys
  const serialized = JSON.stringify(clean);
  assert.equal(hasUnapprovedVendorMention(serialized), false);
  assert.equal(serialized.includes('"not' + 'es"'), false);
});

test("bundled metro sources point directly to published stations with matching link IDs", () => {
  const { pack } = loadCachedPublicSocialPack();
  const metro = JSON.parse(readFileSync(join(repoRoot, "app/metro/metro.public.json"), "utf8"));
  const prefix = "https://savvy.jeezlabs.io/metro/";
  const stations = new Set([...metro.foodStations, ...metro.shanghaiFoodStations].map(s => prefix + s.slug));
  const sources = pack.social_links.filter(link => link.canonical_url.startsWith(prefix));
  assert.ok(sources.length > 0);
  for (const { savvy_place_id, canonical_url, link_id } of sources) {
    assert.ok(stations.has(canonical_url), canonical_url);
    const digest = createHash("sha256").update(`${savvy_place_id}|${canonical_url}`).digest("hex");
    assert.equal(link_id, `psl_${digest.slice(0, 16)}`, canonical_url);
  }
});

test("bundled social-places.public.json passes quarantine, jurisdiction, and vendor guards", () => {
  const loaded = loadCachedPublicSocialPack();
  if (!loaded) return;
  const { raw, pack } = loaded;

  assert.equal(pack.policy?.quarantine_excluded_from_public, true);
  assert.ok(pack.places.length > 0, "expected verified places in public pack");
  assert.ok(pack.social_links.length > 0, "expected verified links in public pack");

  for (const link of pack.social_links) {
    assert.ok(
      link.trust_tier === "verified_creator" || link.trust_tier === "verified_viral",
      `unexpected trust_tier: ${link.trust_tier}`,
    );
    assert.equal(link.anti_shill_flags.length, 0);
    assert.equal(
      isVerifiedPublicLink(link),
      true,
      `bundled link failed isVerifiedPublicLink (e.g. disallowed AI bot or invalid permalink): ${link.creator_handle} ${link.canonical_url}`,
    );
    assert.equal(
      isVerifiedSourcePermalink(link.canonical_url, link.platform),
      true,
      `placeholder or invalid source permalink in public snapshot: ${link.canonical_url}`,
    );
    if (link.ownership !== "owned") {
      assert.equal(link.media_rehosted, false);
      assert.equal(link.attribution_required, true);
      assert.ok(link.evidence_quote.length <= 160);
    }
  }

  for (const creator of pack.creators) {
    assert.equal(
      isDisallowedAiBotHandle(creator.creator_handle) || isDisallowedAiBotHandle(creator.creator_id),
      false,
      `disallowed AI bot creator leaked into public pack: ${creator.creator_handle}`,
    );
  }

  for (const place of pack.places) {
    if (place.region_jurisdiction !== "CN_MAINLAND") {
      assert.equal(place.display_gcj02, null, `non-CN place must have null display_gcj02: ${place.savvy_place_id}`);
      assert.equal(place.inbound_china_kit, null, `non-CN place must have null inbound_china_kit: ${place.savvy_place_id}`);
    } else {
      assert.ok(place.display_gcj02, `CN_MAINLAND place missing display_gcj02: ${place.savvy_place_id}`);
      assert.ok(place.inbound_china_kit, `CN_MAINLAND place missing inbound_china_kit: ${place.savvy_place_id}`);
    }
  }

  assert.equal(hasUnapprovedVendorMention(raw), false);
  assert.equal(raw.includes('"not' + 'es"'), false);
});

test("explore affiliates strictly render active Travelpayouts programs (klook, airalo p=8310, kkday; zero agoda/getyourguide) and top strip stays disjoint", () => {
  const affUrlSrc = readFileSync(join(repoRoot, "lib/affiliates-url.mjs"), "utf8");
  const affSrc = readFileSync(join(repoRoot, "lib/affiliates-core.mjs"), "utf8");
  assert.match(affUrlSrc, /klook:\s*\{\s*id:\s*"4110",\s*active:\s*true/);
  assert.match(affUrlSrc, /airalo:\s*\{\s*id:\s*"8310",\s*active:\s*true/);
  assert.match(affUrlSrc, /kkday:\s*\{\s*id:\s*"9074",\s*active:\s*true/);
  assert.match(affUrlSrc, /tripcom:\s*\{\s*id:\s*"3778",\s*active:\s*false,\s*directFallback:\s*true/);
  assert.deepEqual(TRAVELPAYOUTS_PROGRAMS.airalo, { id: "8310", active: true, directFallback: false });

  // EXPLORE_CITY_SEEDS must never reference unsubscribed non-fallback merchants
  const exploreBlock = affSrc.slice(affSrc.indexOf("const EXPLORE_CITY_SEEDS"), affSrc.indexOf("export function getActiveMerchants"));
  assert.ok(exploreBlock.length > 0);
  assert.equal(/merchant:\s*"(agoda|getyourguide)"/.test(exploreBlock), false);

  for (const city of ["all", "shanghai", "taipei", "beijing", "shenzhen", "chengdu", "guangzhou", "tainan", "macau", "tokyo", "seoul", "sydney", "new_york"]) {
    for (const locale of ["zh-Hant", "en"]) {
      const items = getExploreAffiliatesForCity(city, { locale });
      const expectedOfferCount = city === "new_york" ? 5 : 4;
      assert.equal(items.length, expectedOfferCount, `expected ${expectedOfferCount} explore offers for ${city}/${locale}`);
      assert.ok(
        items.some((item) => item.merchant === "tripcom" && item.subId === `explore_${city}_tripcom_hotels`),
        `expected Trip.com hotel offer for explore/${city}/${locale}`,
      );
      assert.equal(
        new Set(items.map((item) => item.subId)).size,
        items.length,
        `duplicate subId in explore/${city}/${locale}`,
      );
      const esim = items.find((item) => item.merchant === "airalo" && item.subId === `explore_${city}_airalo_esim`);
      assert.ok(esim, `expected Airalo eSIM offer for explore/${city}/${locale}`);
      const url = new URL(esim.href);
      assert.equal(url.origin + url.pathname, "https://tp.media/r");
      assert.equal(url.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
      assert.equal(url.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
      assert.equal(url.searchParams.get("p"), "8310");
      assert.equal(url.searchParams.get("sub_id"), `explore_${city}_airalo_esim`);
      const dest = new URL(url.searchParams.get("u") ?? "");
      assert.equal(dest.hostname, "www.airalo.com");
      assert.match(dest.pathname, /^\/[a-z-]+-esim$/);

      const topItems = getExploreTopAffiliatesForCity(city, { locale });
      assert.equal(topItems.length, 2, `expected 2 top-strip offers for explore/${city}/${locale}`);
      const expectedTopMerchants = city === "new_york" ? ["gocity", "airalo"] : ["klook", "airalo"];
      assert.deepEqual(
        topItems.map((i) => i.merchant),
        expectedTopMerchants,
      );
      const combinedSubIds = [...topItems, ...items].map((i) => i.subId);
      assert.equal(
        new Set(combinedSubIds).size,
        combinedSubIds.length,
        `top strip and bottom cards must never share subIds on explore/${city}/${locale}`,
      );
    }
  }

  // Verify /explore/[city]/page.tsx renders above-the-fold booking-strip BEFORE place results
  const cityPageSrc = readFileSync(join(repoRoot, "app/explore/[city]/page.tsx"), "utf8");
  const topStripIdx = cityPageSrc.indexOf('className="booking-strip"');
  const resultsIdx = cityPageSrc.indexOf('className="explore-hub-results"');
  const bottomCtaIdx = cityPageSrc.indexOf('className="booking-cta booking-cta--card"');
  assert.ok(topStripIdx > 0 && resultsIdx > topStripIdx && bottomCtaIdx > resultsIdx);
  assert.match(cityPageSrc, /getExploreTopAffiliatesForCity\(city\.id/);
  assert.match(cityPageSrc, /data-affiliate-variant="top_strip"/);
  assert.match(cityPageSrc, /data-affiliate-surface="explore"/);
});

test("place feedback helper enforces zero-PII contract, allowed enum, and graceful local fallback", async () => {
  assert.deepEqual(ALLOWED_FEEDBACK_SIGNALS, [
    "suspected_ad_shill",
    "place_closed",
    "coord_wrong",
    "foreign_card_ok",
    "foreign_card_failed",
    "english_menu_ok",
    "helpful_consensus",
  ]);

  const payload = buildFeedbackPayload({
    signalType: "foreign_card_ok",
    socialLinkId: "psl_1234567890ab",
    reasonText: "Alipay worked! Contact test@example.com or +886-912-345-678 " + "x".repeat(200),
  });
  assert.equal(payload.signal_type, "foreign_card_ok");
  assert.equal(payload.client_surface, "web_explore");
  assert.equal(payload.social_link_id, "psl_1234567890ab");
  assert.ok(payload.reason_text && payload.reason_text.length <= 160);
  assert.equal(payload.reason_text.includes("test@example.com"), false);
  assert.equal(payload.reason_text.includes("912-345-678"), false);
  assert.equal(JSON.stringify(payload).includes('"not' + 'es"'), false);
  assert.equal(hasUnapprovedVendorMention(JSON.stringify(payload)), false);

  assert.equal(scrubFeedbackReason("   "), null);
  assert.throws(() => buildFeedbackPayload({ signalType: "not_a_signal" }), /Unsupported feedback/);

  // Graceful local fallback when no API URL is configured
  const offlineRes = await submitPlaceFeedback({
    savvyPlaceId: "svp_shanghai_poi_e2989b95",
    signalType: "helpful_consensus",
    apiBaseUrl: "",
  });
  assert.equal(offlineRes.ok, true);
  assert.equal(offlineRes.mode, "local");

  // Rejects invalid place IDs cleanly without throwing
  const badRes = await submitPlaceFeedback({
    savvyPlaceId: "invalid-id",
    signalType: "helpful_consensus",
  });
  assert.equal(badRes.ok, false);
});

test("submitPlaceFeedback only records locally after remote acceptance so failed deliveries can be retried", async () => {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, val) => store.set(key, String(val)),
    },
  };

  const failureModes = [
    { label: "http 500", impl: async () => new Response("err", { status: 500 }) },
    { label: "http 503", impl: async () => new Response("unavailable", { status: 503 }) },
    { label: "http 429", impl: async () => new Response("rate limited", { status: 429 }) },
    { label: "network timeout", impl: async () => { throw new DOMException("Timed out", "TimeoutError"); } },
    { label: "explicit accepted:false", impl: async () => Response.json({ accepted: false, deduplicated: false }, { status: 200 }) },
  ];

  try {
    for (let i = 0; i < ALLOWED_FEEDBACK_SIGNALS.length; i++) {
      const signalType = ALLOWED_FEEDBACK_SIGNALS[i];
      const failure = failureModes[i % failureModes.length];
      const placeId = `svp_retry_test_${i}`;
      store.clear();

      let calls = 0;
      globalThis.fetch = async () => {
        calls += 1;
        return failure.impl();
      };

      const failedRes = await submitPlaceFeedback({
        savvyPlaceId: placeId,
        signalType,
        apiBaseUrl: "https://api.savvy.test",
      });
      assert.equal(failedRes.ok, false, `${signalType} (${failure.label}) must report failure`);
      assert.equal(failedRes.accepted, false, `${signalType} (${failure.label}) must not be accepted`);
      assert.equal(failedRes.mode, "error", `${signalType} (${failure.label}) must use error mode`);
      assert.deepEqual(
        readRecordedSignals(placeId),
        [],
        `${signalType} (${failure.label}) must not persist failed signal in localStorage`,
      );
      assert.equal(calls, 1);

      // Subsequent retry after recovery must contact the API and persist only upon acceptance
      globalThis.fetch = async () => {
        calls += 1;
        return Response.json({ accepted: true, deduplicated: false }, { status: 200 });
      };
      const retryRes = await submitPlaceFeedback({
        savvyPlaceId: placeId,
        signalType,
        apiBaseUrl: "https://api.savvy.test",
      });
      assert.deepEqual(retryRes, { ok: true, accepted: true, deduplicated: false, mode: "remote" });
      assert.deepEqual(readRecordedSignals(placeId), [signalType]);
      assert.equal(calls, 2);

      // Once accepted and recorded, a third attempt deduplicates locally without another fetch
      const dupRes = await submitPlaceFeedback({
        savvyPlaceId: placeId,
        signalType,
        apiBaseUrl: "https://api.savvy.test",
      });
      assert.deepEqual(dupRes, { ok: true, accepted: true, deduplicated: true, mode: "local" });
      assert.equal(calls, 2);
    }
  } finally {
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
    globalThis.fetch = originalFetch;
  }
});

test("permalink validator rejects placeholder URLs and keeps real creator permalinks", () => {
  // Placeholder / synthetic URLs MUST be rejected
  assert.equal(
    isVerifiedSourcePermalink("https://www.youtube.com/watch?v=shanghai_disney_walk_2026", "youtube"),
    false,
  );
  assert.equal(
    isVerifiedSourcePermalink("https://www.threads.com/@zeke_6973/post/zeke_shanghai_disney_07", "threads"),
    false,
  );
  assert.equal(
    isVerifiedSourcePermalink("https://www.instagram.com/p/taipei_yongkang_viral_2026", "instagram"),
    false,
  );
  assert.equal(
    isVerifiedSourcePermalink("https://www.reddit.com/r/travelchina/comments/sh_bund_tips_2026", "reddit"),
    false,
  );
  assert.equal(
    isVerifiedSourcePermalink("https://www.xiaohongshu.com/explore/674a11bb000000001c028811", "xiaohongshu"),
    false,
  );

  // Real platform permalinks MUST be accepted
  assert.equal(
    isVerifiedSourcePermalink("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube"),
    true,
  );
  assert.equal(
    isVerifiedSourcePermalink("https://www.threads.com/@zeke_6973/post/DgKeQKFIF6A", "threads"),
    true,
  );
  assert.equal(
    isVerifiedSourcePermalink("https://www.threads.com/@zeke_6973/post/DdgT__eILNF", "threads"),
    true,
  );
  assert.equal(
    isVerifiedSourcePermalink("https://www.instagram.com/p/DfCR_U1m_Xl", "instagram"),
    true,
  );
  assert.equal(
    isVerifiedSourcePermalink("https://www.reddit.com/r/travelchina/comments/1abc2de/bund_tips/", "reddit"),
    true,
  );
  assert.equal(
    isVerifiedSourcePermalink("https://www.xiaohongshu.com/explore/674a3f8c000000001b027e4a", "xiaohongshu"),
    true,
  );

  // Douyin & TikTok permalinks: accept real permalinks, reject wrong-host / malformed / placeholder URLs
  for (const [url, platform, expected] of [
    ["https://www.douyin.com/video/7456123456789012345", "douyin", true],
    ["https://www.douyin.com/note/7456123456789012345", "douyin", true],
    ["https://www.iesdouyin.com/share/video/7456123456789012345/", "douyin", true],
    ["https://v.douyin.com/iY3k2x9A/", "douyin", true],
    ["https://www.douyin.com/video/example1234567890", "douyin", false],
    ["https://www.douyin.com/video/12345", "douyin", false],
    ["https://evil.example.com/video/7456123456789012345", "douyin", false],
    ["https://www.tiktok.com/@creator/video/7456123456789012345", "tiktok", true],
    ["https://www.tiktok.com/@creator/photo/7456123456789012345", "tiktok", true],
    ["https://www.tiktok.com/t/ZT8AbCdEf/", "tiktok", true],
    ["https://vt.tiktok.com/ZS2xYz123/", "tiktok", true],
    ["https://vm.tiktok.com/ZM2xYz123/", "tiktok", true],
    ["https://www.tiktok.com/@creator/video/placeholder", "tiktok", false],
    ["https://evil.example.com/@creator/video/7456123456789012345", "tiktok", false],
  ]) {
    assert.equal(
      isVerifiedSourcePermalink(url, platform),
      expected,
      `${platform} permalink check failed for ${url}`,
    );
  }
});

test("metro-shop social matching requires place identity and rejects false-positive substring or cross-branch matches", () => {
  const candidates = [
    {
      savvy_place_id: "svp_shanghai_wukang_road",
      canonical_name: "武康路",
      localized_names: { zh_hant: "武康路", zh_hans: "武康路", en: "Wukang Road" },
      aliases: [],
      address: "上海市徐匯區武康路（武康大樓至安福路口）",
    },
    {
      savvy_place_id: "svp_shanghai_huxi_guangdong",
      canonical_name: "滬西老弄堂麵館（廣東路店）",
      localized_names: { zh_hant: "滬西老弄堂麵館（廣東路店）", zh_hans: null, en: null },
      aliases: ["滬西老弄堂麵館"],
      address: "上海市黃浦區廣東路500號",
    },
    {
      savvy_place_id: "svp_shanghai_jiajia_huanghe",
      canonical_name: "佳家湯包",
      localized_names: { zh_hant: "佳家湯包", zh_hans: null, en: null },
      aliases: [],
      address: "上海市黃浦區黃河路90號",
    },
    {
      savvy_place_id: "svp_taipei_tianjin",
      canonical_name: "天津蔥抓餅 永康街本店",
      localized_names: { zh_hant: "天津蔥抓餅 永康街本店", zh_hans: null, en: null },
      aliases: [],
      address: "台北市大安區永康街6巷1號",
    },
    {
      savvy_place_id: "svp_taipei_rose_food",
      canonical_name: "螺螄福 Rose food 赤峰店",
      localized_names: { zh_hant: "螺螄福 Rose food 赤峰店", zh_hans: null, en: null },
      aliases: [],
      address: "台北市大同區赤峰街14-1號",
    },
  ];

  // Must NOT match restaurant to street attraction via branch parenthetical substring
  assert.equal(
    matchSocialPlaceForShop(candidates, {
      name: "咚馨酒家（武康路店）",
      address: "上海市徐匯區武康路98號",
    }),
    null,
  );

  // Must NOT match Jing'an branch to Guangdong Road branch
  assert.equal(
    matchSocialPlaceForShop(candidates, {
      name: "滬西老弄堂麵館（靜安寺店）",
      address: "上海市靜安區北京西路1738號",
    }),
    null,
  );

  // Must NOT match Jing'an Jiajia branch to Huanghe Road branch
  assert.equal(
    matchSocialPlaceForShop(candidates, {
      name: "佳家湯包（晶品店）",
      address: "上海市靜安區愚園路68號晶品B2／LG2",
    }),
    null,
  );

  // Same brand + matching street address MUST match
  assert.equal(
    matchSocialPlaceForShop(candidates, {
      name: "天津蔥抓餅",
      address: "台北市大安區永康街6巷1號",
    })?.savvy_place_id,
    "svp_taipei_tianjin",
  );
  assert.equal(
    matchSocialPlaceForShop(candidates, {
      name: "螺螄福",
      address: "大同區赤峰街14-1號",
    })?.savvy_place_id,
    "svp_taipei_rose_food",
  );

  // Explicit savvy_place_id MUST match directly
  assert.equal(
    matchSocialPlaceForShop(candidates, {
      savvy_place_id: "svp_shanghai_huxi_guangdong",
      name: "Any Display Name",
    })?.savvy_place_id,
    "svp_shanghai_huxi_guangdong",
  );
});

test("ExploreClient clears China-only filter for non-mainland cities and preserves affiliate click tracking", () => {
  const exploreClientSrc = readFileSync(join(repoRoot, "app/explore/ExploreClient.tsx"), "utf8");
  // Clears onlyChinaKit whenever the selected city has no CN_MAINLAND places
  assert.equal(exploreClientSrc.includes('city === "taipei"'), false);
  assert.match(exploreClientSrc, /nextHasMainland/);
  assert.match(exploreClientSrc, /if \(!nextHasMainland\)\s*\{\s*setOnlyChinaKit\(false\);/);
  // Mounts AffiliateClickTracker and sets data-affiliate-* attributes on Explore partner links
  assert.match(exploreClientSrc, /import AffiliateClickTracker from "\.\.\/components\/AffiliateClickTracker"/);
  assert.match(exploreClientSrc, /<AffiliateClickTracker \/>/);
  assert.match(exploreClientSrc, /data-affiliate-subid=\{item\.subId\}/);
  assert.match(exploreClientSrc, /data-affiliate-merchant=\{item\.merchant\}/);
  assert.match(exploreClientSrc, /data-affiliate-surface="explore"/);
  assert.match(exploreClientSrc, /data-affiliate-slug=\{selectedCity\}/);
});

test("sanitizeSocialPlacePack rejects disallowed vendor URLs before display text scrubbing", () => {
  const vendor = [103, 111, 111, 103, 108, 101].map((c) => String.fromCharCode(c)).join("");
  const badUrls = [
    `https://sites.${vendor}.com/view/myrestaurant`,
    `https://docs.${vendor}.com/forms/d/e/123`,
    `https://maps.${vendor}.com/?cid=12345`,
    `https://example.com/${vendor}-redirect`,
  ];
  for (const badUrl of badUrls) {
    const cleaned = sanitizeSocialPlacePack({
      schema_version: "1.0",
      pack_version: "2026-12-07.1",
      generated_at: "2026-12-07T00:00:00Z",
      creators: [
        {
          creator_id: "savvysave_",
          creator_handle: "@savvysave_",
          display_name: "Savvy",
          ownership: "owned",
          default_trust_tier: "verified_creator",
          platforms: ["threads"],
          profile_urls: { threads: "https://www.threads.com/@savvysave_" },
          cities: ["taipei"],
        },
      ],
      social_links: [
        {
          link_id: "lnk_vendor_url_test",
          savvy_place_id: "svp_taipei_vendor_url_test",
          canonical_url: "https://www.threads.com/@savvysave_/post/DRk9mXpA2bC",
          platform: "threads",
          creator_id: "savvysave_",
          creator_handle: "@savvysave_",
          ownership: "owned",
          trust_tier: "verified_creator",
          relation: "featured_in_list",
          anti_shill_flags: [],
          evidence_quote: "實訪推薦",
          extracted_facts: [],
          freshness_weight: 1,
          attribution_required: false,
          media_rehosted: false,
        },
      ],
      places: [
        {
          savvy_place_id: "svp_taipei_vendor_url_test",
          canonical_name: "Test Diner",
          localized_names: { zh_hant: "測試小館" },
          city: "taipei",
          region_jurisdiction: "TW",
          category: "restaurant",
          canonical_wgs84: { lat: 25.05, lng: 121.52 },
          coord_precision: "rooftop",
          updated_at: "2026-12-07T00:00:00Z",
          place_info: {
            opening_hours: "11:00-21:00",
            phone: "02-2555-1234",
            website: badUrl,
            official_socials: [badUrl, "https://www.instagram.com/legitshop/"],
          },
          unbiased_consensus: {
            badge: "unverified",
            summary: "Test",
            highlights: [],
            caveats: [],
            creator_count: 0,
            source_count: 0,
          },
        },
      ],
    });
    const info = cleaned.places[0].place_info;
    assert.ok(info, "expected place_info to remain when valid fields exist");
    assert.equal(info.website, null, `expected disallowed website to be rejected: ${badUrl}`);
    assert.deepEqual(
      info.official_socials,
      ["https://www.instagram.com/legitshop/"],
      `expected disallowed official social to be rejected: ${badUrl}`,
    );
  }
});

test("sanitizeSocialPlacePack preserves English consensus on clean places and clears it when any shill link is dropped", () => {
  const basePlace = {
    savvy_place_id: "svp_taipei_en_consensus_guard",
    canonical_name: "勝王拉麵",
    localized_names: { zh_hant: "勝王拉麵", en: "Katsuo Ramen" },
    city: "taipei",
    region_jurisdiction: "TW",
    category: "restaurant",
    canonical_wgs84: { lat: 25.05, lng: 121.52 },
    coord_precision: "rooftop",
    updated_at: "2026-12-07T00:00:00Z",
    unbiased_consensus: {
      summary: "濃郁雞白湯拉麵",
      summary_en: "Rich chicken paitan ramen loved by Taipei locals.",
      highlights: ["雞白湯濃郁"],
      highlights_en: ["Creamy chicken broth"],
      caveats: ["尖峰排隊"],
      caveats_en: ["Expect a 40-min queue"],
      must_order: [{ en: "Chicken paitan ramen", local: "雞白湯拉麵" }],
      creator_count: 1,
      source_count: 1,
    },
  };
  const validLink = {
    link_id: "psl_1111222233334444",
    savvy_place_id: "svp_taipei_en_consensus_guard",
    canonical_url: "https://www.threads.com/@savvysave_/post/DRk9mXpA2bC",
    platform: "threads",
    creator_id: "savvysave_",
    creator_handle: "@savvysave_",
    ownership: "owned",
    trust_tier: "verified_creator",
    relation: "mentions_place",
    anti_shill_flags: [],
    evidence_quote: "實訪推薦雞白湯拉麵",
    extracted_facts: { signature_items: ["雞白湯拉麵"], caveat_notes: ["尖峰排隊"] },
    freshness_weight: 1,
    attribution_required: false,
    media_rehosted: false,
  };
  const shillLink = {
    ...validLink,
    link_id: "psl_5555666677778888",
    canonical_url: "https://www.threads.com/@adbot/post/DRx9yZpQ2bD",
    creator_id: "adbot",
    creator_handle: "@adbot",
    ownership: "external_viral",
    trust_tier: "quarantine",
    anti_shill_flags: ["sponsored_hashtag"],
  };

  const cleanPack = sanitizeSocialPlacePack({
    schema_version: "1.0",
    pack_version: "2026-12-07.3",
    generated_at: "2026-12-07T00:00:00Z",
    creators: [],
    places: [basePlace],
    social_links: [validLink],
  });
  assert.equal(cleanPack.places[0].unbiased_consensus.summary_en, "Rich chicken paitan ramen loved by Taipei locals.");
  assert.deepEqual(cleanPack.places[0].unbiased_consensus.must_order, [{ en: "Chicken paitan ramen", local: "雞白湯拉麵" }]);

  const taintedPack = sanitizeSocialPlacePack({
    schema_version: "1.0",
    pack_version: "2026-12-07.3",
    generated_at: "2026-12-07T00:00:00Z",
    creators: [],
    places: [basePlace],
    social_links: [validLink, shillLink],
  });
  assert.equal(taintedPack.places[0].unbiased_consensus.summary_en, undefined);
  assert.equal(taintedPack.places[0].unbiased_consensus.highlights_en, undefined);
  assert.equal(taintedPack.places[0].unbiased_consensus.caveats_en, undefined);
  assert.equal(taintedPack.places[0].unbiased_consensus.must_order, undefined);
});

function createMulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

test("property (150 seeded cases): disallowed vendor URLs are rejected BEFORE text scrubbing across every URL slot", () => {
  const rng = createMulberry32(0x5a771e01);
  const vendor = [103, 111, 111, 103, 108, 101].map((c) => String.fromCharCode(c)).join("");
  const staticTok = [103, 115, 116, 97, 116, 105, 99].map((c) => String.fromCharCode(c)).join("");
  const hosts = ["sites", "docs", "maps", "www", "lh3", "forms", "drive", "play"];
  const schemes = ["https://", "http://", "  https://", "HTTPS://"];

  function randCase(word) {
    return [...word].map((ch) => (rng() > 0.5 ? ch.toUpperCase() : ch)).join("");
  }

  for (let i = 0; i < 150; i++) {
    const token = rng() > 0.25 ? randCase(vendor) : randCase(staticTok);
    const sub = hosts[Math.floor(rng() * hosts.length)];
    const scheme = schemes[Math.floor(rng() * schemes.length)];
    const suffix = rng() > 0.5 ? `?ref=${token}&id=${i}` : `/view/shop-${i}`;
    const badUrl =
      i % 3 === 0
        ? `${scheme}${sub}.${token}.com${suffix}`
        : i % 3 === 1
          ? `${scheme}example.org/${token}/place-${i}${suffix}`
          : `${scheme}cdn.${token}.net/img/${i}.jpg`;

    assert.equal(
      isVerifiedSourcePermalink(badUrl, "blog"),
      false,
      `blog permalink must reject vendor URL: ${badUrl}`,
    );

    const cleaned = sanitizeSocialPlacePack({
      schema_version: "1.0",
      pack_version: "2026-12-07.4",
      generated_at: "2026-12-07T00:00:00Z",
      creators: [
        {
          creator_id: "savvysave_",
          creator_handle: "@savvysave_",
          display_name: "Savvy",
          ownership: "owned",
          default_trust_tier: "verified_creator",
          platforms: ["threads"],
          profile_urls: {
            threads: "https://www.threads.com/@savvysave_",
            bad: badUrl,
          },
          cities: ["shanghai"],
        },
      ],
      social_links: [
        {
          link_id: `psl_valid${String(i).padStart(8, "0")}`,
          savvy_place_id: `svp_shanghai_prop_${i}`,
          canonical_url: "https://www.threads.com/@savvysave_/post/DRk9mXpA2bC",
          platform: "threads",
          creator_id: "savvysave_",
          creator_handle: "@savvysave_",
          ownership: "owned",
          trust_tier: "verified_creator",
          relation: "mentions_place",
          anti_shill_flags: [],
          evidence_quote: "實訪推薦小籠包",
          freshness_weight: 1,
          attribution_required: false,
          media_rehosted: false,
        },
        {
          link_id: `psl_badurl${String(i).padStart(7, "0")}`,
          savvy_place_id: `svp_shanghai_prop_${i}`,
          canonical_url: badUrl,
          platform: "blog",
          creator_id: "blog_author",
          creator_handle: "@blog_author",
          ownership: "external_public",
          trust_tier: "verified_creator",
          relation: "mentions_place",
          anti_shill_flags: [],
          evidence_quote: "Blog post",
          freshness_weight: 1,
          attribution_required: true,
          media_rehosted: false,
        },
      ],
      places: [
        {
          savvy_place_id: `svp_shanghai_prop_${i}`,
          canonical_name: `測試名店 ${i}`,
          city: "shanghai",
          region_jurisdiction: "CN_MAINLAND",
          category: "restaurant",
          canonical_wgs84: { lat: 31.23, lng: 121.47 },
          display_gcj02: { lat: 31.228, lng: 121.474 },
          coord_precision: "rooftop",
          inbound_china_kit: {
            zh_taxi_card: "测试名店",
            nearest_metro_exit: "地铁2号线",
            payment_support: ["alipay_foreign_card"],
            ordering_mode: "qr_table_order",
            booking_friction: "walk_in_ok",
            amap_map_url: badUrl,
          },
          place_info: {
            opening_hours: "11:00-21:00",
            phone: null,
            website: badUrl,
            official_socials: [badUrl, "https://www.instagram.com/legitshop/"],
          },
          unbiased_consensus: {
            summary: "在地人推薦",
            highlights: ["湯汁飽滿"],
            caveats: ["尖峰排隊"],
          },
          updated_at: "2026-12-07T00:00:00Z",
        },
      ],
    });

    const place = cleaned.places[0];
    assert.ok(place, `place ${i} should survive via valid Threads link`);
    assert.equal(cleaned.social_links.length, 1, `bad vendor blog link must be dropped (${badUrl})`);
    assert.equal(place.place_info?.website, null, `website must be null, never scrubbed hostname (${badUrl})`);
    assert.deepEqual(place.place_info?.official_socials, ["https://www.instagram.com/legitshop/"]);
    assert.equal(place.inbound_china_kit?.amap_map_url, null, `amap_map_url must reject vendor URL (${badUrl})`);
    assert.equal(cleaned.creators[0].profile_urls.bad, undefined, `creator profile_urls must reject vendor URL (${badUrl})`);
    assert.equal(hasUnapprovedVendorMention(JSON.stringify(cleaned)), false);
  }
});

test("property (120 seeded cases): shill/quarantine link drop ALWAYS clears pre-computed English consensus & never leaks quarantined links", () => {
  const rng = createMulberry32(0x5a771e02);
  const shillFlags = [
    ["sponsored_hashtag"],
    ["promo_code_or_affiliate_shill"],
    ["paid_partnership"],
    ["sponsored_hashtag", "promo_code_or_affiliate_shill"],
  ];
  const badTiers = ["quarantine", "unverified", "rejected", ""];

  for (let i = 0; i < 120; i++) {
    const validCount = 1 + Math.floor(rng() * 3);
    const shillCount = 1 + Math.floor(rng() * 3);
    const links = [];
    for (let v = 0; v < validCount; v++) {
      links.push({
        link_id: `psl_v${i}_${v}_abcdef12`,
        savvy_place_id: `svp_taipei_shill_prop_${i}`,
        canonical_url: `https://www.threads.com/@creator${v}/post/DRk9mXpA2b${v}`,
        platform: "threads",
        creator_id: `creator${v}`,
        creator_handle: `@creator${v}`,
        ownership: v === 0 ? "owned" : "external_public",
        trust_tier: "verified_creator",
        relation: "mentions_place",
        anti_shill_flags: [],
        evidence_quote: `真實實訪推薦招牌料理 ${v}`,
        extracted_facts: { signature_items: ["招牌牛肉麵"], caveat_notes: ["排隊久"] },
        freshness_weight: 1,
      });
    }
    for (let s = 0; s < shillCount; s++) {
      const useBadTier = rng() > 0.5;
      links.push({
        link_id: `psl_s${i}_${s}_99999999`,
        savvy_place_id: `svp_taipei_shill_prop_${i}`,
        canonical_url: `https://www.threads.com/@adshill${s}/post/DRx9yZpQ2b${s}`,
        platform: "threads",
        creator_id: `adshill${s}`,
        creator_handle: `@adshill${s}`,
        ownership: "external_viral",
        trust_tier: useBadTier ? badTiers[Math.floor(rng() * badTiers.length)] : "verified_viral",
        relation: "mentions_place",
        anti_shill_flags: useBadTier ? [] : shillFlags[Math.floor(rng() * shillFlags.length)],
        evidence_quote: "#業配 輸入折扣碼享優惠",
        freshness_weight: 1,
      });
    }
    // Shuffle links deterministically
    for (let j = links.length - 1; j > 0; j--) {
      const k = Math.floor(rng() * (j + 1));
      [links[j], links[k]] = [links[k], links[j]];
    }

    const cleaned = sanitizeSocialPlacePack({
      schema_version: "1.0",
      pack_version: "2026-12-07.4",
      generated_at: "2026-12-07T00:00:00Z",
      creators: [],
      social_links: links,
      places: [
        {
          savvy_place_id: `svp_taipei_shill_prop_${i}`,
          canonical_name: `無業配測試店 ${i}`,
          city: "taipei",
          region_jurisdiction: "TW",
          category: "restaurant",
          canonical_wgs84: { lat: 25.04, lng: 121.53 },
          coord_precision: "rooftop",
          unbiased_consensus: {
            summary: "Precomputed summary",
            summary_en: "Tainted English summary that MUST be cleared",
            highlights: ["Old highlight"],
            highlights_en: ["Tainted highlight"],
            caveats: ["Old caveat"],
            caveats_en: ["Tainted caveat"],
            must_order: [{ en: "Tainted Dish", local: "業配料理" }],
          },
          updated_at: "2026-12-07T00:00:00Z",
        },
      ],
    });

    assert.equal(cleaned.social_links.length, validCount);
    assert.ok(cleaned.social_links.every((l) => !l.creator_handle.startsWith("@adshill")));
    const c = cleaned.places[0].unbiased_consensus;
    assert.equal(c.summary_en, undefined);
    assert.equal(c.highlights_en, undefined);
    assert.equal(c.caveats_en, undefined);
    assert.equal(c.must_order, undefined);
    assert.equal(c.anti_ad_badge.quarantined_count, shillCount);
  }
});

test("invariant counterexamples: UTF-16 emoji truncation never creates lone surrogates, non-finite numbers never leak, and non-mainland isolation holds (120 seeded cases)", () => {
  const rng = createMulberry32(0x5a771e03);
  const emojis = ["🍜", "🧋", "🔥", "🥟", "🌶️", "🇹🇼", "🥢", "🍰"];

  // 1. Surrogate-pair truncation counterexample across exact boundary offsets
  for (let i = 0; i < 120; i++) {
    const prefixLen = 1 + (i % 15);
    const maxLen = prefixLen + 1 + (i % 6);
    const em = emojis[Math.floor(rng() * emojis.length)];
    const rawStr = `${"a".repeat(prefixLen)}${em}${"b".repeat(10)}${em}`;
    const cut = safeTruncate(rawStr, maxLen);
    assert.ok(cut.length <= maxLen, `truncated length ${cut.length} exceeded ${maxLen}`);
    assert.equal(hasLoneSurrogate(cut), false, `lone UTF-16 surrogate in safeTruncate(${rawStr}, ${maxLen})`);

    const cutNoSuffix = safeTruncate(rawStr, maxLen, "");
    assert.ok(cutNoSuffix.length <= maxLen);
    assert.equal(hasLoneSurrogate(cutNoSuffix), false);
  }

  // 2. Non-finite numbers, invalid coordinates, and CN_MAINLAND vs non-mainland isolation
  const badCoords = [
    { lat: Number.NaN, lng: 121.5 },
    { lat: 25.0, lng: Number.POSITIVE_INFINITY },
    { lat: 90.001, lng: 121.5 },
    { lat: -91, lng: 121.5 },
    { lat: 25.0, lng: 180.5 },
    { lat: 25.0, lng: -181 },
  ];
  for (const coord of badCoords) {
    const out = sanitizeSocialPlacePack({
      places: [
        {
          savvy_place_id: "svp_taipei_bad_coord",
          canonical_name: "Bad Coord",
          city: "taipei",
          region_jurisdiction: "TW",
          canonical_wgs84: coord,
        },
      ],
      social_links: [
        {
          link_id: "psl_badcoord1234",
          savvy_place_id: "svp_taipei_bad_coord",
          canonical_url: "https://www.threads.com/@savvysave_/post/DRk9mXpA2bC",
          platform: "threads",
          creator_handle: "@savvysave_",
          trust_tier: "verified_creator",
          evidence_quote: "test",
        },
      ],
    });
    assert.equal(out.places.length, 0, `invalid coord ${JSON.stringify(coord)} must be rejected`);
  }

  const nonMainlandJurisdictions = ["TW", "HK_MO", "GLOBAL"];
  for (const jur of nonMainlandJurisdictions) {
    const longEmojiQuote = `${"🍜".repeat(120)}台北必吃`;
    const out = sanitizeSocialPlacePack({
      summary: { total_quarantined_links: Number.POSITIVE_INFINITY },
      places: [
        {
          savvy_place_id: `svp_iso_${jur.toLowerCase()}`,
          canonical_name: "隔離測試店",
          city: "taipei",
          region_jurisdiction: jur,
          amap_type_code: "050000",
          canonical_wgs84: { lat: 25.05, lng: 121.52 },
          display_gcj02: { lat: 25.04, lng: 121.51 },
          inbound_china_kit: { zh_taxi_card: "must be stripped" },
          unbiased_consensus: {
            summary: "ok",
            must_order: [{ en: `${"🍜".repeat(50)}Beef Noodle`, local: `${"🍜".repeat(40)}牛肉麵` }],
            freshness_score: Number.NaN,
            anti_ad_badge: { quarantined_count: Number.POSITIVE_INFINITY },
          },
        },
      ],
      social_links: [
        {
          link_id: "psl_iso123456789",
          savvy_place_id: `svp_iso_${jur.toLowerCase()}`,
          canonical_url: "  https://www.threads.com/@savvysave_/post/DRk9mXpA2bC  ",
          platform: "threads",
          creator_handle: "@savvysave_",
          ownership: "external_public",
          trust_tier: "verified_creator",
          evidence_quote: longEmojiQuote,
          virality_signals: { likes: Number.NaN, views: Number.POSITIVE_INFINITY, saves: -5 },
          freshness_weight: Number.NEGATIVE_INFINITY,
        },
      ],
    });
    const p = out.places[0];
    const l = out.social_links[0];
    assert.equal(p.display_gcj02, null, `${jur} must strip display_gcj02`);
    assert.equal(p.inbound_china_kit, null, `${jur} must strip inbound_china_kit`);
    assert.equal(p.amap_type_code, null, `${jur} must strip amap_type_code`);
    assert.equal(Number.isFinite(p.unbiased_consensus.freshness_score), true);
    assert.equal(p.unbiased_consensus.anti_ad_badge.quarantined_count, 0);
    assert.equal(Number.isFinite(out.summary.total_quarantined_links), true);
    assert.equal(l.canonical_url, "https://www.threads.com/@savvysave_/post/DRk9mXpA2bC");
    assert.equal(l.virality_signals.likes, null);
    assert.equal(l.virality_signals.views, null);
    assert.equal(l.freshness_weight, 1);
    assert.equal(hasLoneSurrogate(l.evidence_quote), false);
    assert.equal(hasLoneSurrogate(p.unbiased_consensus.must_order[0].en), false);
    assert.equal(hasLoneSurrogate(p.unbiased_consensus.must_order[0].local), false);
  }
});

test("property (120 seeded cases): snapshot merge preserves remote-only places, deep-link creator resolves outside top 24, and indexed search matches brute force 100%", () => {
  const rng = createMulberry32(0x5a771e04);

  // 1. Snapshot merge preserves remote-only places & upgrades richer link lists
  for (let trial = 0; trial < 40; trial++) {
    const remoteOnly = {
      savvy_place_id: `svp_remote_only_${trial}`,
      canonical_name: `Remote Spot ${trial}`,
      city: "taipei",
      region_jurisdiction: "TW",
      links: [{ link_id: "l1", creator_handle: "@remote_creator" }],
    };
    const sharedOld = {
      savvy_place_id: `svp_shared_${trial}`,
      canonical_name: `Shared Old ${trial}`,
      city: "shanghai",
      region_jurisdiction: "CN_MAINLAND",
      links: [{ link_id: "l1", creator_handle: "@a" }],
    };
    const sharedRicher = {
      ...sharedOld,
      canonical_name: `Shared Richer ${trial}`,
      links: [
        { link_id: "l1", creator_handle: "@a" },
        { link_id: "l2", creator_handle: "@b" },
      ],
    };
    const snapshotOnly = {
      savvy_place_id: `svp_snap_${trial}`,
      canonical_name: `Snap Spot ${trial}`,
      city: "chengdu",
      region_jurisdiction: "CN_MAINLAND",
      links: [{ link_id: "l3", creator_handle: "@c" }],
    };

    const merged = mergeSocialPlacesList([remoteOnly, sharedOld], [sharedRicher, snapshotOnly], false);
    const byId = new Map(merged.map((p) => [p.savvy_place_id, p]));
    assert.equal(byId.size, 3);
    assert.ok(byId.has(remoteOnly.savvy_place_id), "merge must never discard remote-only place");
    assert.equal(byId.get(sharedOld.savvy_place_id).canonical_name, sharedRicher.canonical_name);

    // Overwrite mode replaces even when incoming has fewer links
    const overwritten = mergeSocialPlacesList(merged, [sharedOld], true);
    assert.equal(
      overwritten.find((p) => p.savvy_place_id === sharedOld.savvy_place_id).canonical_name,
      sharedOld.canonical_name,
    );
  }

  // 2. Deep-link creator resolution works for creators outside top 24 (e.g. indices 24..79)
  const directory = Array.from({ length: 80 }, (_, idx) => ({
    creator_id: `foodie_${idx}_tw`,
    creator_handle: `@Foodie_${idx}_TW_`,
    display_name: `Foodie ${idx}`,
    ownership: "external_public",
    default_trust_tier: "verified_creator",
    platforms: ["threads"],
    profile_urls: {},
    cities: ["taipei"],
  }));
  for (let idx = 24; idx < 80; idx++) {
    assert.equal(
      resolveCreatorParam(`foodie_${idx}_tw`, directory),
      `@Foodie_${idx}_TW_`,
    );
    assert.equal(
      resolveCreatorParam(`@FOODIE_${idx}_TW___`, directory),
      `@Foodie_${idx}_TW_`,
    );
  }
  assert.equal(resolveCreatorParam("all", directory), null);
  assert.equal(resolveCreatorParam("nonexistent_creator_999", directory), null);

  // 3. Indexed search parity vs brute force across 150 seeded filter combinations on real bundled dataset
  const loaded = loadCachedPublicSocialPack();
  assert.ok(loaded, "expected bundled social-places.public.json");
  const { pack } = loaded;
  const linksByPlace = new Map();
  for (const l of pack.social_links) {
    let b = linksByPlace.get(l.savvy_place_id);
    if (!b) {
      b = [];
      linksByPlace.set(l.savvy_place_id, b);
    }
    b.push(l);
  }
  const places = pack.places
    .map((p) => ({ ...p, links: linksByPlace.get(p.savvy_place_id) ?? [] }))
    .filter((p) => p.links.length > 0);
  const index = buildPlaceSearchIndex(places);
  const cities = ["all", "taipei", "shanghai", "beijing", "tainan", "chengdu", "unknown_city"];
  const queries = ["", " ", "ramen", "RAMEN", "紅燒肉", "雙連", "queue", "Alipay", "savvysave", "拉", "xyz_no_match_999"];
  const creators = ["all", "@savvysave_", "@zeke_6973"];

  for (let i = 0; i < 150; i++) {
    const filters = {
      city: cities[Math.floor(rng() * cities.length)],
      creator: creators[Math.floor(rng() * creators.length)],
      onlyChinaKit: rng() > 0.7,
      query: queries[Math.floor(rng() * queries.length)],
    };
    const fast = filterSocialPlaces(places, filters, index).map((p) => p.savvy_place_id);
    const brute = filterSocialPlaces(places, filters, null).map((p) => p.savvy_place_id);
    assert.deepEqual(fast, brute, `search index diverged for ${JSON.stringify(filters)}`);
  }
});

test("property (100 seeded cases): 1:1 savvy_place_id deduplication & global city normalization across multi-pack merges", () => {
  const rng = createMulberry32(0x5a771e05);
  const globalCities = [
    { raw: "hongkong", norm: "hong_kong", jur: "HK_MO" },
    { raw: "hong_kong", norm: "hong_kong", jur: "HK_MO" },
    { raw: "tokyo", norm: "tokyo", jur: "GLOBAL" },
    { raw: "seoul", norm: "seoul", jur: "GLOBAL" },
    { raw: "sydney", norm: "sydney", jur: "GLOBAL" },
    { raw: "new_york", norm: "new_york", jur: "GLOBAL" },
    { raw: "washington_dc", norm: "washington_dc", jur: "GLOBAL" },
  ];

  for (let i = 0; i < 100; i++) {
    const spec = globalCities[i % globalCities.length];
    const pid = `svp_${spec.norm}_dup_${i}`;
    const olderWithoutEn = {
      savvy_place_id: pid,
      canonical_name: `Old Spot ${i}`,
      city: spec.raw,
      region_jurisdiction: spec.jur,
      category: "restaurant",
      canonical_wgs84: { lat: 35.68, lng: 139.76 },
      display_gcj02: { lat: 35.68, lng: 139.76 },
      inbound_china_kit: { zh_taxi_card: "must be stripped" },
      unbiased_consensus: { summary: "舊摘要" },
      updated_at: "2026-12-01T00:00:00Z",
    };
    const newerWithEn = {
      ...olderWithoutEn,
      canonical_name: `Fresh Spot ${i}`,
      unbiased_consensus: {
        summary: "新摘要",
        summary_en: "Fresh English consensus",
        must_order: [{ en: "Ramen", local: "ラーメン" }],
      },
      updated_at: "2026-12-08T00:00:00Z",
    };
    const placeRows = rng() > 0.5 ? [olderWithoutEn, newerWithEn] : [newerWithEn, olderWithoutEn];
    const dupLink = {
      link_id: `psl_dup${String(i).padStart(9, "0")}`,
      savvy_place_id: pid,
      canonical_url: "https://www.threads.com/@savvysave_/post/DRk9mXpA2bC",
      platform: "threads",
      creator_handle: "@savvysave_",
      trust_tier: "verified_creator",
      evidence_quote: "Real 2026 review",
    };

    const cleaned = sanitizeSocialPlacePack({
      places: placeRows,
      social_links: [dupLink, { ...dupLink, link_id: `psl_dupb${String(i).padStart(8, "0")}` }],
    });

    assert.equal(cleaned.places.length, 1, "duplicate savvy_place_id must collapse 1:1");
    assert.equal(cleaned.social_links.length, 1, "duplicate (place_id, canonical_url) must collapse 1:1");
    const p = cleaned.places[0];
    assert.equal(p.city, spec.norm, `city ${spec.raw} must normalize to ${spec.norm}`);
    assert.equal(p.canonical_name, newerWithEn.canonical_name, "dedup must deterministically prefer summary_en / newer row");
    assert.equal(p.display_gcj02, null, `${spec.jur} must keep display_gcj02 null`);
    assert.equal(p.inbound_china_kit, null, `${spec.jur} must keep inbound_china_kit null`);
  }
});

test("build-social-pack emits public/assets/explore/creator-cities.json covering non-top-24 creators with valid city shards", () => {
  const creatorCitiesPath = join(repoRoot, "public/assets/explore/creator-cities.json");
  const summaryPath = join(repoRoot, "lib/social-places-summary.public.json");
  assert.equal(existsSync(creatorCitiesPath), true, "expected public/assets/explore/creator-cities.json to be generated");
  assert.equal(existsSync(summaryPath), true, "expected lib/social-places-summary.public.json");

  const creatorCities = JSON.parse(readFileSync(creatorCitiesPath, "utf8"));
  const summary = JSON.parse(readFileSync(summaryPath, "utf8"));
  const topHandles = new Set(summary.top_creators.map((c) => c.creator_handle));
  const validCities = new Set(summary.city_facets.map((c) => c.id));

  assert.ok(Object.keys(creatorCities).length > topHandles.size, "creator-cities.json must index creators beyond top 24");

  // Verify real non-top-24 creator (@0106_rose) is indexed with valid existing shard(s)
  assert.equal(topHandles.has("@0106_rose"), false, "expected @0106_rose to be outside top 24");
  const roseEntry = resolveCreatorCitiesEntry("0106_rose", creatorCities);
  assert.ok(roseEntry, "expected @0106_rose to resolve via creator-cities.json");
  assert.equal(roseEntry.handle, "@0106_rose");
  assert.ok(roseEntry.cities.length >= 1, "expected at least one city shard for @0106_rose");
  for (const city of roseEntry.cities) {
    assert.ok(validCities.has(city), `unexpected city slug ${city} for @0106_rose`);
    assert.equal(
      existsSync(join(repoRoot, "public/assets/explore", `${city}.json`)),
      true,
      `missing city shard file for ${city}`,
    );
  }

  // Verify top-24 creator (@savvysave_) also resolves with valid city shards
  const savvyEntry = resolveCreatorCitiesEntry("savvysave", creatorCities);
  assert.ok(savvyEntry, "expected @savvysave_ to resolve without trailing underscore");
  assert.equal(savvyEntry.handle, "@savvysave_");
  assert.ok(savvyEntry.cities.length >= 1);
  for (const city of savvyEntry.cities) {
    assert.ok(validCities.has(city), `unexpected city slug ${city} for @savvysave_`);
  }

  // Every indexed creator must carry a valid @handle and non-empty valid city shard slugs
  let nonTopCount = 0;
  for (const [key, entry] of Object.entries(creatorCities)) {
    assert.ok(key.length > 0 && key === key.toLowerCase() && !key.startsWith("@"));
    assert.equal(typeof entry.h, "string");
    assert.ok(entry.h.startsWith("@"));
    assert.ok(Array.isArray(entry.c) && entry.c.length > 0, `creator ${entry.h} missing cities`);
    for (const city of entry.c) {
      assert.ok(validCities.has(city), `invalid city ${city} for creator ${entry.h}`);
    }
    if (!topHandles.has(entry.h)) nonTopCount += 1;
  }
  assert.ok(nonTopCount > 100, `expected >100 non-top-24 creators indexed, got ${nonTopCount}`);
});

test("creator deep-link resolution handles @handle, bare handle, uppercase/whitespace, trailing underscores, and prototype keys safely", () => {
  const syntheticPlaces = [
    {
      city: "penghu",
      links: [
        { creator_handle: "@0106_rose" },
        { creator_handle: "@savvysave_" },
      ],
    },
    {
      city: "taipei",
      links: [
        { creator_handle: "@savvysave_" },
        { creator_handle: "@MarkWiens" },
      ],
    },
    {
      city: "shanghai",
      links: [
        { creator_handle: "@savvysave_" },
        { creator_handle: "@MarkWiens" },
        { creator_handle: "@markwiens" },
      ],
    },
  ];
  const index = buildCreatorCitiesIndex(syntheticPlaces);
  // Deterministic case-collision tie-break: @MarkWiens (2 links) beats @markwiens (1 link)
  assert.deepEqual(index["markwiens"], { h: "@MarkWiens", c: ["shanghai", "taipei"] });

  // Variants of @handle, handle, uppercase, whitespace, and trailing underscores
  for (const input of ["0106_rose", "@0106_rose", "@@0106_rose", "  0106_ROSE  ", "\t@0106_Rose\n"]) {
    assert.deepEqual(resolveCreatorCitiesEntry(input, index), {
      handle: "@0106_rose",
      cities: ["penghu"],
    });
  }
  for (const input of ["savvysave", "@savvysave", "SAVVYSAVE_", "  @SavvySave___  "]) {
    const res = resolveCreatorCitiesEntry(input, index);
    assert.equal(res?.handle, "@savvysave_");
    assert.deepEqual(res?.cities.slice().sort(), ["penghu", "shanghai", "taipei"]);
  }

  // Prototype keys & adversarial inputs must return null safely without throwing
  const protoKeys = [
    "__proto__",
    "@__proto__",
    "constructor",
    "@constructor",
    "prototype",
    "toString",
    "@toString",
    "valueOf",
    "hasOwnProperty",
    "all",
    "@all",
    "",
    "   ",
    "nonexistent_creator_xyz",
  ];
  const plainIndex = JSON.parse(JSON.stringify(index));
  const sampleDirectory = [
    { creator_id: "savvysave_", creator_handle: "@savvysave_" },
  ];
  for (const key of protoKeys) {
    assert.equal(resolveCreatorCitiesEntry(key, plainIndex), null, `expected null for ${key}`);
    assert.equal(resolveCreatorParam(key, sampleDirectory), null, `expected null for resolveCreatorParam(${key})`);
  }
  assert.equal(resolveCreatorCitiesEntry(null, plainIndex), null);
  assert.equal(resolveCreatorCitiesEntry(undefined, plainIndex), null);
  assert.equal(resolveCreatorCitiesEntry("0106_rose", null), null);

  // Malformed entries and path-traversal city slugs are rejected
  assert.equal(
    resolveCreatorCitiesEntry("bad", { bad: { h: "missing_at", c: ["taipei"] } }),
    null,
  );
  assert.deepEqual(
    resolveCreatorCitiesEntry("safe", {
      safe: { h: "@safe", c: ["../etc/passwd", "taipei", "taipei", ""] },
    }),
    { handle: "@safe", cities: ["taipei"] },
  );
});
