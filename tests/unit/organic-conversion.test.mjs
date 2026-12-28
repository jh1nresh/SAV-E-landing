import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  appendAppleCampaignParams,
  buildAppStoreClickEventPayload,
  normalizeIdeaId,
  organicLandingCampaign,
} from "../../lib/app-store-attribution.mjs";
import { guideUpdatedAt } from "../../lib/metro-guide.mjs";
import { getExploreAffiliatesForCity } from "../../lib/affiliates-core.mjs";
import { normalizeAffiliateClick } from "../../lib/affiliate-clicks.mjs";

const places = JSON.parse(readFileSync("lib/social-places.public.json", "utf8")).places;
const store = "https://apps.apple.com/app/id6769216556";

test("Google campaigns identify public landings without sending queries, ad clicks or private IDs", () => {
  for (const host of ["www.google.com", "google.com.tw", "www.google.co.jp"]) {
    assert.equal(organicLandingCampaign(host, "/metro/ximen", "?q=private"), "gseo_metro_ximen");
    assert.match(organicLandingCampaign(host, "/zh-tw/travel/kaohsiung-mundo-pixar", ""), /^gseo_travel_kaohsiung_[a-f0-9]{8}$/);
    assert.match(organicLandingCampaign(host, "/zh-tw/posts/taipei-lamb-hot-pot-top-6", ""), /^gseo_posts_taipei-lam_[a-f0-9]{8}$/);
    for (const flag of ["gclid", "wbraid", "gbraid", "gad_source", "utm_source", "utm_medium", "utm_campaign", "utm_content"]) {
      assert.equal(organicLandingCampaign(host, "/metro/ximen", "?" + flag + "=ad"), undefined);
    }
  }
  for (const host of ["google.com.evil.com", "foo.google.com", "notgoogle.com", "google.zz", undefined]) {
    assert.equal(organicLandingCampaign(host, "/metro/ximen", ""), undefined);
  }
  for (const path of ["/list/private", "/account", "/metro/ximen/token", "/place/not-an-id"]) {
    assert.equal(organicLandingCampaign("google.com", path, ""), undefined);
  }
  const long = "/zh-tw/travel/" + "same-prefix-".repeat(5);
  const a = organicLandingCampaign("google.com", long + "a", "");
  assert.ok(a && a.length === 30);
  assert.notEqual(a, organicLandingCampaign("google.com", long + "b", ""));
});

test("long place IDs and legacy organic session tokens stay within the Apple limit", () => {
  const place = organicLandingCampaign("google.com", "/place/svp_city_0123456789abcdef0123", "");
  assert.equal(place.length, 30);
  const previous = "gseo_travel_kaohsiung-mundo-pixar";
  const link = appendAppleCampaignParams(store, {}, "123456", previous);
  assert.equal(link.ct, organicLandingCampaign("google.com", "/travel/kaohsiung-mundo-pixar", ""));
  assert.equal(new URL(link.href).searchParams.get("ct"), link.ct);
});

test("organic fallback respects manual links, UTM, AI, direct and TestFlight precedence", () => {
  const token = "gseo_metro_ximen";
  const link = (attr, url = store, ideaId = undefined) => appendAppleCampaignParams(url, attr, "123456", token, ideaId);
  assert.equal(link({}).href, store + "?pt=123456&ct=gseo_metro_ximen&mt=8");
  assert.equal(link({ utm_source: "threads" }, store, "gsc2612_ximen").ct, "threads");
  assert.equal(link({ ai_assistant: "chatgpt" }, store, "gsc2612_ximen").ct, "ai_chatgpt");
  assert.equal(link({}, store, "gsc2612_ximen").ct, "gseo_metro_ximen");
  assert.equal(appendAppleCampaignParams(store, {}, "123456", undefined, "gsc2612_lamb_pot").href, store + "?pt=123456&ct=gsc2612_lamb_pot&mt=8");
  assert.equal(link({}, store + "?ct=custom", "gsc2612_ximen").ct, "custom");
  assert.equal(link({}, "https://testflight.apple.com/join/test", "gsc2612_ximen").modified, false);
  assert.equal(appendAppleCampaignParams(store, {}, "123456").href, store);
  assert.equal(appendAppleCampaignParams(store, {}, "123456", undefined, "bad id!").modified, false);
});

test("GSC rank 11-20 top-5 idea IDs are unique across source registries, clean, and satisfy property invariants", () => {
  const postsSrc = readFileSync("app/zh-tw/posts/content.ts", "utf8");
  const metroSrc = readFileSync("app/metro/[slug]/page.tsx", "utf8");
  const foundIds = [
    ...Array.from(postsSrc.matchAll(/ideaId:\s*["']([^"']+)["']/g), m => m[1]),
    ...Array.from(metroSrc.matchAll(/ideaId:\s*["']([^"']+)["']/g), m => m[1]),
  ];
  assert.equal(foundIds.length, 5);
  assert.equal(new Set(foundIds).size, 5, `duplicate ideaIds: ${foundIds.join(", ")}`);
  for (const banned of ["在地", "先篩掉", "先刷掉"]) {
    const overridesBlock = postsSrc.slice(postsSrc.indexOf("POST_SEO_OVERRIDES"), postsSrc.indexOf("export function sanitizePostMetaText"));
    assert.equal(overridesBlock.includes(banned), false, `banned phrase '${banned}' in POST_SEO_OVERRIDES`);
  }

  for (const id of foundIds) {
    assert.equal(normalizeIdeaId(id), id);
    assert.ok(id.length <= 30);
    // Direct landing with ideaId -> attaches ct, pt, mt and is idempotent on repeat click
    const first = appendAppleCampaignParams(store, {}, "123456", undefined, id);
    assert.equal(first.ct, id);
    assert.equal(first.modified, true);
    const second = appendAppleCampaignParams(first.href, {}, "123456", undefined, id);
    assert.equal(second.href, first.href);
    assert.equal(second.modified, false);
    const { detail, analyticsBody } = buildAppStoreClickEventPayload({
      destination: "app_store",
      href: first.href,
      page: "/metro/ximen",
      locale: "zh-Hant",
      label: "save_map",
      ideaId: id,
      appleCt: first.ct,
    });
    assert.equal(detail.idea_id, id);
    assert.equal(analyticsBody.properties.idea_id, id);
  }

  // Hostile & boundary fuzz over normalizeIdeaId + appendAppleCampaignParams
  const hostile = [
    "", " ", "ab", "a".repeat(31), "-bad", "_bad", "bad id", "gsc\u200b123",
    "gsc<script>", "gsc/../../etc", "中文id", "id🚀", "a\nb", "__proto__", "constructor",
    null, undefined, 12345,
  ];
  for (const bad of hostile) {
    if (bad === "constructor") {
      // Valid alphanumeric token, must never throw or pollute prototype
      assert.equal(normalizeIdeaId(bad), "constructor");
      continue;
    }
    assert.equal(normalizeIdeaId(bad), undefined, `expected reject for ${JSON.stringify(bad)}`);
    const res = appendAppleCampaignParams(store, {}, "123456", undefined, bad);
    assert.equal(res.modified, false);
    const payload = buildAppStoreClickEventPayload({
      destination: "app_store",
      href: store,
      page: "/metro/ximen",
      locale: "zh-Hant",
      label: "save_map",
      ideaId: bad,
    });
    assert.equal("idea_id" in payload.detail, false);
    assert.equal("idea_id" in payload.analyticsBody.properties, false);
  }

  // Deterministic seeded fuzz (100 random valid/invalid tokens + precedence combinations)
  let seed = 20261228;
  const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed; };
  const alpha = "abcdefghijklmnopqrstuvwxyz0123456789_-";
  for (let i = 0; i < 100; i += 1) {
    const len = 3 + (next() % 28);
    let raw = alpha[next() % 36];
    for (let j = 1; j < len; j += 1) raw += alpha[next() % alpha.length];
    const upper = i % 2 === 0 ? raw.toUpperCase() : ` ${raw} `;
    const norm = normalizeIdeaId(upper);
    assert.equal(norm, raw);
    assert.ok(norm.length >= 3 && norm.length <= 30);
    // Precedence: UTM > organic > ideaId
    assert.equal(appendAppleCampaignParams(store, { utm_source: "ig" }, "123456", "gseo_metro_ximen", upper).ct, "ig");
    assert.equal(appendAppleCampaignParams(store, {}, "123456", "gseo_metro_ximen", upper).ct, "gseo_metro_ximen");
    assert.equal(appendAppleCampaignParams(store, {}, "123456", undefined, upper).ct, raw);
  }
});

test("guideUpdatedAt respects refreshed station overrides monotonically and rejects non-ISO dates", () => {
  assert.equal(guideUpdatedAt({ slug: "ximen", date: "2026-10-30" }), "2026-12-28");
  assert.equal(guideUpdatedAt({ slug: "xiangshan", date: "2026-11-11" }), "2026-12-28");
  assert.equal(guideUpdatedAt({ slug: "ximen", date: "2027-02-01" }), "2027-02-01");
  // Replay seeds for non-ISO date poisoning
  for (const badDate of ["not-a-date", "2026/12/31", "9999-99", "", null, undefined]) {
    assert.equal(guideUpdatedAt({ slug: "ximen", date: badDate }), "2026-12-28");
    assert.equal(guideUpdatedAt({ slug: "other", date: badDate }), "2026-12-03");
  }
});

test("place campaign keys are unique across the catalog and SubIDs round-trip on both outbound channels", () => {
  const seen = new Set();
  for (const { savvy_place_id: id, city } of places) {
    const token = organicLandingCampaign("google.com", "/place/" + id, "");
    assert.ok(token.length <= 30);
    assert.match(token, /^gseo_place_(?:[a-f0-9]{8,19}|[a-f0-9]{10}_[a-f0-9]{8})$/);
    assert.ok(!seen.has(token), id);
    seen.add(token);
    const offers = getExploreAffiliatesForCity(city, { placeId: id });
    for (const offer of offers) {
      assert.ok(offer.subId.startsWith(id + "_explore_"), id);
      assert.match(offer.subId, /^[A-Za-z0-9_]{1,120}$/);
      const url = new URL(offer.href);
      const key = url.hostname === "tp.media" ? "sub_id" : "trip_sub1";
      assert.equal(url.searchParams.get(key), offer.subId);
      assert.ok(normalizeAffiliateClick({
        surface: "explore", slug: city, page: "/place/" + id, merchant: offer.merchant,
        sub_id: offer.subId, href: offer.href, ts: Date.now(),
      }), offer.subId);
    }
  }
});

test("local food pages promote the selected regional activity without changing the city hub", () => {
  for (const [city, placeId, activity] of [
    ["taitung", "svp_taitung_poi_01cb2116", "43657"],
    ["taitung", "svp_taitung_poi_a3278b8f", "43657"],
    ["taipei", "svp_taipei_55_brunch_e74c1507", "99416"],
    ["taipei", "svp_taipei_poi_7aad8729", "99416"],
    ["yilan", "svp_yilan_poi_70fc20bb", "76408"],
    ["pingtung", "svp_pingtung_poi_fdab8a87", "4738"],
  ]) {
    const hub = getExploreAffiliatesForCity(city);
    const [first, ...rest] = getExploreAffiliatesForCity(city, { placeId, locale: "zh-Hant" });
    assert.equal(first.primary, true);
    assert.match(new URL(first.href).searchParams.get("u"), new RegExp("/activity/" + activity + "-"));
    assert.ok(first.subId.startsWith(placeId + "_"));
    assert.deepEqual(rest.map(x => x.merchant), hub.slice(1).map(x => x.merchant));
    assert.deepEqual(getExploreAffiliatesForCity(city), hub);
  }
});
