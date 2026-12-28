import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  appendAppleCampaignParams,
  buildAppStoreClickEventPayload,
  normalizeIdeaId,
  organicLandingCampaign,
} from "../../lib/app-store-attribution.mjs";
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

test("GSC rank 11-20 top-5 idea IDs are valid, unique, and round-trip into click telemetry", () => {
  const top5Ids = [
    "gsc2612_ximen",
    "gsc2612_lamb_pot",
    "gsc2612_sesame_chk",
    "gsc2612_xiangshan",
    "gsc2612_ginger_duck",
  ];
  assert.equal(new Set(top5Ids).size, 5);
  for (const id of top5Ids) {
    assert.equal(normalizeIdeaId(id), id);
    assert.ok(id.length <= 30);
    const { detail, analyticsBody } = buildAppStoreClickEventPayload({
      destination: "app_store",
      href: `${store}?ct=${id}&mt=8`,
      page: "/metro/ximen",
      locale: "zh-Hant",
      label: "save_map",
      ideaId: id,
      appleCt: id,
    });
    assert.equal(detail.idea_id, id);
    assert.equal(analyticsBody.properties.idea_id, id);
  }
  const withoutId = buildAppStoreClickEventPayload({
    destination: "app_store",
    href: store,
    page: "/metro/ximen",
    locale: "zh-Hant",
    label: "save_map",
  });
  assert.equal("idea_id" in withoutId.detail, false);
  assert.equal("idea_id" in withoutId.analyticsBody.properties, false);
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
