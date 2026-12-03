import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  isVerifiedPublicLink,
  sanitizeSocialPlacePack,
} from "../../lib/social-places-filter.mjs";
import {
  ALLOWED_FEEDBACK_SIGNALS,
  buildFeedbackPayload,
  scrubFeedbackReason,
  submitPlaceFeedback,
} from "../../lib/place-feedback.mjs";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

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
        canonical_url: "https://www.threads.com/@savvysave_/post/example1",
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
        canonical_url: "https://www.threads.com/@zeke_6973/post/example2",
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
        canonical_url: "https://www.threads.com/@savvysave_/post/shuanglian",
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

test("bundled social-places.public.json passes quarantine, jurisdiction, and vendor guards", () => {
  const pubPath = join(repoRoot, "lib/social-places.public.json");
  if (!existsSync(pubPath)) return;
  const raw = readFileSync(pubPath, "utf8");
  const pack = JSON.parse(raw);

  assert.equal(pack.policy?.quarantine_excluded_from_public, true);
  assert.ok(pack.places.length > 0, "expected verified places in public pack");
  assert.ok(pack.social_links.length > 0, "expected verified links in public pack");

  for (const link of pack.social_links) {
    assert.ok(
      link.trust_tier === "verified_creator" || link.trust_tier === "verified_viral",
      `unexpected trust_tier: ${link.trust_tier}`,
    );
    assert.equal(link.anti_shill_flags.length, 0);
    if (link.ownership !== "owned") {
      assert.equal(link.media_rehosted, false);
      assert.equal(link.attribution_required, true);
      assert.ok(link.evidence_quote.length <= 160);
    }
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

test("explore affiliates strictly render only active Travelpayouts programs", () => {
  const affSrc = readFileSync(join(repoRoot, "lib/affiliates-core.mjs"), "utf8");
  assert.match(affSrc, /klook:\s*\{\s*id:\s*"4110",\s*active:\s*true/);
  assert.match(affSrc, /airalo:\s*\{\s*id:\s*"8310",\s*active:\s*true/);
  assert.match(affSrc, /kkday:\s*\{\s*id:\s*"9074",\s*active:\s*true/);
  assert.match(affSrc, /tripcom:\s*\{\s*id:\s*"3778",\s*active:\s*false/);
  // EXPLORE_CITY_SEEDS must only reference active merchants
  const exploreBlock = affSrc.slice(affSrc.indexOf("const EXPLORE_CITY_SEEDS"), affSrc.indexOf("export function getActiveMerchants"));
  assert.ok(exploreBlock.length > 0);
  assert.equal(/merchant:\s*"(tripcom|agoda|getyourguide)"/.test(exploreBlock), false);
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
