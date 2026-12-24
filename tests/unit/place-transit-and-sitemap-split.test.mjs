import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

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

const transitMod = await import("../../lib/place-transit.mjs");
const placeSeoMod = await import("../../lib/place-seo.mjs");
const socialPlacesMod = await import("../../lib/social-places.ts");
const placesDirMod = await import("../../lib/places-directory.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const sitemapIndexRoute = await import("../../app/sitemap-index.xml/route.ts");
const sitemapCoreRoute = await import("../../app/sitemap-core.xml/route.ts");
const sitemapTravelRoute = await import("../../app/sitemap-travel.xml/route.ts");
const sitemapMetroRoute = await import("../../app/sitemap-metro.xml/route.ts");
const sitemapPostsRoute = await import("../../app/sitemap-posts.xml/route.ts");
const sitemapPlacesRoute = await import("../../app/sitemap-places.xml/route.ts");

test("haversine & walk-time consistency invariants enforce realistic walking bounds across parameterized distance/minute matrix", () => {
  // Known Taiwan reference distance: Yilan City (福春堡) -> Luodong Station (~8 km) vs Yilan Station (~1 km)
  const dToLuodong = transitMod.haversineMeters(24.747095, 121.752312, 24.6778, 121.7745);
  const dToYilan = transitMod.haversineMeters(24.747095, 121.752312, 24.7544, 121.7582);
  assert.ok(dToLuodong > 7500 && dToLuodong < 8500, `expected ~8km to Luodong, got ${dToLuodong}`);
  assert.ok(dToYilan > 900 && dToYilan < 1150, `expected ~1km to Yilan, got ${dToYilan}`);

  // Invalid coordinates safely return Infinity
  for (const [a, b, c, d] of [
    [Number.NaN, 121.5, 25.0, 121.5],
    [95, 121.5, 25.0, 121.5],
    [25.0, 185, 25.0, 121.5],
    [null, 121.5, 25.0, 121.5],
  ]) {
    assert.equal(transitMod.haversineMeters(a, b, c, d), Number.POSITIVE_INFINITY);
  }

  // Parameterized distance-to-walk-time truth table
  const cases = [
    // [claimedMinutes, distanceMeters, expectedConsistent]
    [3, 220, true],
    [5, 380, true],
    [5, 600, true],
    [5, 651, false], // "步行約 5 分鐘" MUST fail beyond 650m
    [5, 1007, false],
    [5, 8000, false],
    [5, 21400, false],
    [9, 21600, false],
    [10, 780, true],
    [13, 1007, true],
    [15, 1200, true],
    [16, 1201, false], // > MAX_WALK_CLAIM_METERS (1,200m) must NEVER claim walk time
    [2, 1500, false],
    [null, 1100, true],
    [null, 1201, false],
  ];
  for (const [mins, dist, expected] of cases) {
    assert.equal(
      transitMod.isWalkClaimConsistentWithDistance(mins, dist),
      expected,
      `isWalkClaimConsistentWithDistance(${mins}, ${dist}) expected ${expected}`,
    );
  }
});

test("parameterized bug-class suite eliminates wrong-city stations, bogus/defunct POIs, stationless exits, and malformed suffixes", () => {
  const bugClassCases = [
    {
      label: "Yilan City 福春堡 wrongly claiming Luodong 5 min walk",
      place: {
        city: "yilan",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 24.747095, lng: 121.752312 },
        nearest_transit: "羅東車站 Luodong Train Station站步行約 5 分鐘",
      },
      forbid: /羅東|Station站|步行約\s*5\s*分鐘/,
      expectMatch: /^宜蘭車站步行約\s*13\s*分鐘/,
    },
    {
      label: "Taitung City 阿興小吃 wrongly claiming Taimali 5 min walk",
      place: {
        city: "taitung",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 22.758995, lng: 121.14798 },
        nearest_transit: "太麻裡火車站步行約 5 分鐘",
      },
      forbid: /太麻|步行/,
      expectMatch: /^距台東車站約\s*4\.\d\s*公里/,
    },
    {
      label: "Taitung City 陶坊咖啡 wrongly claiming Taimali 9 min walk",
      place: {
        city: "taitung",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 22.764513, lng: 121.143822 },
        nearest_transit: "太麻裡火車站步行約 9 分鐘",
      },
      forbid: /太麻|步行/,
      expectMatch: /^距台東車站約\s*3\.\d\s*公里/,
    },
    {
      label: "Tainan West Central wrongly claiming Tainan HSR 5 min walk",
      place: {
        city: "tainan",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 22.9931, lng: 120.2001 },
        nearest_transit: "台南市高鐵站步行約 5 分鐘",
      },
      forbid: /高鐵|步行/,
      expectMatch: /^距台南車站約\s*1\.\d\s*公里/,
    },
    {
      label: "Tainan wrongly claiming Taipei Main Station",
      place: {
        city: "tainan",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 22.9955, lng: 120.2073 },
        nearest_transit: "台北火車站步行約 3 分鐘",
      },
      forbid: /台北/,
      expectMatch: /^台南車站步行約\s*\d+\s*分鐘/,
    },
    {
      label: "Chiayi City wrongly claiming Tainan Station",
      place: {
        city: "chiayi",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 23.4789, lng: 120.443 },
        nearest_transit: "台南車站步行約 12 分鐘",
      },
      forbid: /台南/,
      expectMatch: /^嘉義車站步行約/,
    },
    {
      label: "Changhua City sock shop 張ㄏ襪車站",
      place: {
        city: "changhua",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 24.0778, lng: 120.5428 },
        nearest_transit: "張ㄏ襪車站步行約 4 分鐘",
      },
      forbid: /張ㄏ襪/,
      expectMatch: /^彰化車站步行約/,
    },
    {
      label: "Hualien non-existent HSR & waffle shop 鬆餅站",
      place: {
        city: "hualien",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 23.9894, lng: 121.5964 },
        nearest_transit: "花蓮高鐵站步行約 7 分鐘",
      },
      forbid: /高鐵/,
      expectMatch: /^花蓮車站步行約/,
    },
    {
      label: "Lukang defunct station >8km from Changhua TRA strips cleanly to null",
      place: {
        city: "changhua",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 24.0545, lng: 120.4354 },
        nearest_transit: "鹿港車站步行約 1 分鐘",
      },
      expectNull: true,
    },
    {
      label: "Taipei Ningxia Night Market bogus office building 新幹線大樓站 -> 捷運雙連站",
      place: {
        city: "taipei",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 25.0559, lng: 121.5153 },
        nearest_transit: "新幹線大樓站步行約 2 分鐘",
      },
      forbid: /新幹線大樓/,
      expectMatch: /^捷運雙連站步行約/,
      expectMetroSlug: "shuanglian",
    },
    {
      label: "Mainland China stationless bare exit stripped cleanly",
      place: {
        city: "chengdu",
        region_jurisdiction: "CN_MAINLAND",
        canonical_wgs84: { lat: 30.658, lng: 104.065 },
        nearest_transit: "地鐵 D口（步行約 12 分鐘）",
      },
      expectNull: true,
    },
    {
      label: "Mainland China explicit >1200m walk claim converted to honest distance",
      place: {
        city: "xiamen",
        region_jurisdiction: "CN_MAINLAND",
        canonical_wgs84: { lat: 24.455, lng: 118.081 },
        nearest_transit: "镇海路地铁站-1口（步行约17分钟 / 1307m）",
      },
      forbid: /步行/,
      expectMatch: /1\.3\s*公里/,
    },
    {
      label: "Genuine close MRT station preserves exit info & resolves metroSlug",
      place: {
        city: "new_taipei",
        region_jurisdiction: "TW",
        canonical_wgs84: { lat: 25.076941, lng: 121.486786 },
        nearest_transit: "捷運三和國中站1號出口步行約4分鐘",
      },
      expectExact: "捷運三和國中站1號出口步行約4分鐘",
      expectMetroSlug: "sanhe-junior-high-school",
    },
  ];

  for (const tc of bugClassCases) {
    const res = transitMod.validateAndResolvePlaceTransit(tc.place);
    if (tc.expectNull) {
      assert.equal(res.transit, null, `${tc.label}: expected null, got ${res.transit}`);
    } else if (tc.expectExact) {
      assert.equal(res.transit, tc.expectExact, `${tc.label}`);
    } else if (tc.expectMatch) {
      assert.ok(res.transit && tc.expectMatch.test(res.transit), `${tc.label}: got ${res.transit}`);
    }
    if (tc.forbid && res.transit) {
      assert.equal(tc.forbid.test(res.transit), false, `${tc.label}: forbidden pattern in ${res.transit}`);
    }
    if (tc.expectMetroSlug) {
      assert.equal(res.metroSlug, tc.expectMetroSlug, `${tc.label}: metroSlug mismatch`);
    }
    // Strict idempotence: running validator twice always produces the identical result
    const secondPass = transitMod.validateAndResolvePlaceTransit({
      ...tc.place,
      nearest_transit: res.transit,
    });
    assert.equal(secondPass.transit, res.transit, `${tc.label}: non-idempotent transit resolution`);
  }
});

test("full-pack & gazetteer invariants: all 7,166 places have 0 invalid transit claims, 100% idempotence, and every gazetteer metroSlug resolves to a live metro page", () => {
  const pack = socialPlacesMod.getSocialPlacePack();
  const byId = new Map(pack.places.map((p) => [p.savvy_place_id, p]));

  for (const place of pack.places) {
    const res = transitMod.validateAndResolvePlaceTransit(place);
    assert.equal(
      place.nearest_transit ?? null,
      res.transit,
      `${place.savvy_place_id} (${place.canonical_name}) failed transit idempotence: stored=${place.nearest_transit} vs resolved=${res.transit}`,
    );
    for (const h of place.unbiased_consensus?.highlights ?? []) {
      assert.equal(
        transitMod.isInvalidTransitClaimForPlace(h, place),
        false,
        `${place.savvy_place_id} retained invalid transit highlight: ${h}`,
      );
    }
  }

  for (const link of pack.social_links) {
    const place = byId.get(link.savvy_place_id);
    if (place && link.extracted_facts?.transit_note) {
      assert.equal(
        transitMod.isInvalidTransitClaimForPlace(link.extracted_facts.transit_note, place),
        false,
        `link ${link.link_id} on ${place.savvy_place_id} retained invalid transit_note: ${link.extracted_facts.transit_note}`,
      );
    }
  }

  // Every non-null metroSlug in TAIWAN_VERIFIED_STATIONS must exist in app/metro/metro.public.json,
  // and NO verified operating station name or alias may ever be false-flagged by isBogusOrDefunctTransitText.
  const metroJson = JSON.parse(readFileSync(join(repoRoot, "app/metro/metro.public.json"), "utf8"));
  const validMetroSlugs = new Set(metroJson.foodStations.map((s) => s.slug));
  for (const st of transitMod.TAIWAN_VERIFIED_STATIONS) {
    assert.equal(
      transitMod.isBogusOrDefunctTransitText(`${st.nameZh}步行約 3 分鐘`),
      false,
      `verified station ${st.id} (${st.nameZh}) was false-flagged by isBogusOrDefunctTransitText`,
    );
    for (const alias of st.aliases) {
      assert.equal(
        transitMod.isBogusOrDefunctTransitText(`${alias}步行約 3 分鐘`),
        false,
        `verified station alias ${st.id} (${alias}) was false-flagged by isBogusOrDefunctTransitText`,
      );
    }
    if (st.metroSlug) {
      assert.ok(
        validMetroSlugs.has(st.metroSlug),
        `gazetteer station ${st.id} (${st.nameZh}) points to non-existent metroSlug "${st.metroSlug}"`,
      );
    }
  }

  // Metro link label parity: whenever metroSlug is emitted, metroStation.metroSlug MUST match it (Codex P2)
  for (const place of pack.places) {
    const res = transitMod.validateAndResolvePlaceTransit(place);
    if (res.metroSlug) {
      assert.equal(
        res.metroStation?.metroSlug,
        res.metroSlug,
        `${place.savvy_place_id}: metroStation (${res.metroStation?.nameZh}) does not match metroSlug "${res.metroSlug}"`,
      );
    }
  }
  const badong = socialPlacesMod.getVerifiedSocialPlaceBySlug("svp_taipei_poi_4b3677da");
  if (badong) {
    const badongRes = transitMod.validateAndResolvePlaceTransit(badong);
    assert.equal(badongRes.metroSlug, "xiaonanmen");
    assert.equal(badongRes.metroStation?.nameZh, "捷運小南門站");
  }

  // Tier-3 directory hydration strips bogus stations while preserving real stations like 三多商圈站 & 科技大樓站 (Codex P2)
  const changhuaSearch = placesDirMod.searchPlacesDirectory({ q: "彰化", city: "changhua", limit: 20 });
  for (const dirPlace of changhuaSearch.places) {
    assert.equal(
      /張ㄏ襪車站|鹿港車站/.test(dirPlace.nearest_transit ?? ""),
      false,
      `directory place ${dirPlace.savvy_place_id} leaked bogus transit: ${dirPlace.nearest_transit}`,
    );
  }
  const sanduoEntry = placesDirMod.getDirectoryEntryById("svp_kaohsiung_cat_33da211793");
  assert.ok(sanduoEntry, "expected Cold Stone Sanduo directory entry");
  assert.match(sanduoEntry.transit ?? "", /三多商圈站/);
  assert.equal(transitMod.isBogusOrDefunctTransitText("捷運科技大樓站步行約 3 分鐘"), false);
  assert.equal(transitMod.isBogusOrDefunctTransitText("捷運台電大樓站步行約 4 分鐘"), false);
  assert.equal(transitMod.isBogusOrDefunctTransitText("捷運三多商圈站步行約 1 分鐘"), false);
});

test("high-impression Place SEO enrichment surfaces real verified hours/price/dishes/transit without fabricating missing fields", () => {
  const fuchunbao = socialPlacesMod.getVerifiedSocialPlaceBySlug("svp_yilan_poi_70fc20bb");
  const axing = socialPlacesMod.getVerifiedSocialPlaceBySlug("svp_taitung_poi_01cb2116");
  const taofang = socialPlacesMod.getVerifiedSocialPlaceBySlug("svp_taitung_poi_a3278b8f");
  const lambPot = socialPlacesMod.getVerifiedSocialPlaceBySlug("svp_newtaipei_poi_01875e33");
  assert.ok(fuchunbao && axing && taofang && lambPot, "all 4 audit target places must resolve");

  // 福春堡: Yilan station (not Luodong!), real hours recovered from verified hours_note, no fabricated price
  const fcCity = socialPlacesMod.getSocialCityById(fuchunbao.city);
  const fcFacts = placeSeoMod.extractPlaceStructuredFacts(fuchunbao);
  assert.match(fcFacts.transitInfo.transit ?? "", /^宜蘭車站步行約\s*13\s*分鐘/);
  assert.equal(/羅東/.test(fcFacts.transitInfo.transit ?? ""), false);
  assert.equal(fcFacts.openingHours, "07:00–13:30（週一公休）");
  assert.equal(fcFacts.priceNote, null, "must NOT fabricate priceNote when not structured");
  const fcMeta = placeSeoMod.buildPlaceMeta({ origin: ORIGIN, place: fuchunbao, city: fcCity });
  const fcSeo = placeSeoMod.buildLocalizedPlaceSeo({ place: fuchunbao, city: fcCity, meta: fcMeta, lang: "zh-Hant", facts: fcFacts });
  assert.ok(fcSeo.title.includes("福春堡") && fcSeo.title.includes("菜單必點") && fcSeo.title.length <= 60);
  assert.ok(fcSeo.description.includes("漢堡") && fcSeo.description.includes("07:00–13:30") && fcSeo.description.length <= 155);
  assert.equal(/羅東/.test(fcSeo.description), false);

  // 阿興小吃 & 陶坊咖啡: Taitung distance guidance (not Taimali walk!), real hours preserved
  for (const spot of [axing, taofang]) {
    const c = socialPlacesMod.getSocialCityById(spot.city);
    const facts = placeSeoMod.extractPlaceStructuredFacts(spot);
    assert.match(facts.transitInfo.transit ?? "", /^距台東車站約\s*[34]\.\d\s*公里/);
    assert.equal(/太麻/.test(facts.transitInfo.transit ?? ""), false);
    const meta = placeSeoMod.buildPlaceMeta({ origin: ORIGIN, place: spot, city: c });
    const seo = placeSeoMod.buildLocalizedPlaceSeo({ place: spot, city: c, meta, lang: "zh-Hant", facts });
    assert.ok(seo.title.includes("菜單必點") && seo.title.length <= 60);
    assert.equal(/太麻/.test(seo.description), false);
    assert.ok(seo.description.length <= 155);
  }

  // 長疆炭燒羊肉爐: surfaces verified priceNote ($350–$400起) and nearby Taipei MRT guide link
  const lambFacts = placeSeoMod.extractPlaceStructuredFacts(lambPot);
  assert.equal(lambFacts.priceNote, "$350–$400起");
  assert.equal(lambFacts.transitInfo.metroSlug, "sanhe-junior-high-school");

  // Distance label helper
  assert.match(placeSeoMod.formatPlaceDistanceLabel(axing, taofang, "zh-Hant") ?? "", /約\s*\d+\s*公尺/);
  assert.equal(placeSeoMod.formatPlaceDistanceLabel(axing, axing, "zh-Hant"), null);
});

test("4-way sitemap split (+ core) serves valid XML across all 6 route handlers with 0 duplicates and strict page-type partitioning", async () => {
  const routes = [
    ["sitemap-index.xml", sitemapIndexRoute],
    ["sitemap-core.xml", sitemapCoreRoute],
    ["sitemap-travel.xml", sitemapTravelRoute],
    ["sitemap-metro.xml", sitemapMetroRoute],
    ["sitemap-posts.xml", sitemapPostsRoute],
    ["sitemap-places.xml", sitemapPlacesRoute],
  ];

  for (const [name, mod] of routes) {
    assert.equal(mod.dynamic, "force-static", `${name} must export dynamic="force-static"`);
    const res = mod.GET();
    assert.equal(res.status, 200, `${name} status`);
    assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8", `${name} content-type`);
    const xml = await res.text();
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), `${name} XML declaration`);
    if (name === "sitemap-index.xml") {
      assert.ok(xml.includes("<sitemapindex") && xml.includes("</sitemapindex>"));
    } else {
      assert.ok(xml.includes("<urlset") && xml.includes("</urlset>"));
    }
  }

  const core = sitemapMod.getCoreSitemapEntries();
  const travel = sitemapMod.getTravelSitemapEntries();
  const metro = sitemapMod.getMetroSitemapEntries();
  const posts = sitemapMod.getPostsSitemapEntries();
  const places = sitemapMod.getPlaceSitemapEntries();

  // Page-type purity assertions
  assert.ok(travel.every((e) => /^https:\/\/savvy\.jeezlabs\.io\/(?:zh-tw|en|zh-cn|ja|ko)\/travel(?:\/|$)/.test(e.url)));
  assert.ok(
    metro.every((e) =>
      /^https:\/\/savvy\.jeezlabs\.io\/(?:shanghai$|metro(?:\/|$)|(?:en|zh-cn|ja|ko)\/metro(?:\/|$))/.test(e.url),
    ),
  );
  assert.ok(posts.every((e) => /^https:\/\/savvy\.jeezlabs\.io\/zh-tw\/posts(?:\/|$)/.test(e.url)));
  assert.ok(places.every((e) => e.url.startsWith(`${ORIGIN}/place/`)));
  assert.ok(
    core.every(
      (e) =>
        !e.url.startsWith(`${ORIGIN}/place/`) &&
        !e.url.startsWith(`${ORIGIN}/metro`) &&
        !e.url.startsWith(`${ORIGIN}/shanghai`) &&
        !/\/(?:en|zh-cn|ja|ko)\/metro(?:\/|$)/.test(e.url) &&
        !/\/(?:zh-tw|en|zh-cn|ja|ko)\/travel(?:\/|$)/.test(e.url) &&
        !e.url.startsWith(`${ORIGIN}/zh-tw/posts`),
    ),
  );

  // Zero duplicates & exact 1:1 union with /sitemap.xml
  const allFromSplit = [...core, ...travel, ...metro, ...posts, ...places];
  const allFromDefault = sitemapMod.default();
  assert.equal(allFromSplit.length, allFromDefault.length);
  const uniq = new Set(allFromSplit.map((e) => e.url));
  assert.equal(uniq.size, allFromSplit.length, "zero duplicate URLs across all 5 split sitemaps");
  for (const e of allFromDefault) {
    assert.ok(uniq.has(e.url), `URL ${e.url} from default sitemap missing from split sitemaps`);
  }
});

test("featured place results answer menu or access queries in the visible lead and stay discoverable", async () => {
  const xml = await sitemapPlacesRoute.GET().text();
  for (const [id, query, answer] of [
    ["svp_yilan_poi_70fc20bb", "福春堡菜單", "白板"],
    ["svp_taitung_poi_01cb2116", "阿興小吃菜單", "什錦蛋炒飯"],
    ["svp_taitung_poi_a3278b8f", "陶坊咖啡菜單", "簡餐"],
    ["svp_taipei_55_brunch_e74c1507", "55號早餐", "葫洲站"],
    ["svp_taipei_poi_7aad8729", "益全便當", "明德站"],
    ["svp_pingtung_poi_fdab8a87", "林森路小叮噹", "21之6號"],
  ]) {
    const place = socialPlacesMod.getVerifiedSocialPlaceBySlug(id);
    const city = socialPlacesMod.getSocialCityById(place.city);
    const meta = placeSeoMod.buildPlaceMeta({ origin: ORIGIN, place, city });
    const seo = placeSeoMod.buildLocalizedPlaceSeo({ place, city, meta });
    assert.ok(seo.title.includes(query) && seo.title.length <= 60, id);
    assert.ok(seo.description.includes(answer) && seo.description.length <= 155, id);
    assert.ok(seo.zhLead.includes(answer), id);
    assert.equal(new URL(seo.reference.href).protocol, "https:");
    assert.equal(placeSeoMod.buildLocalizedPlaceSeo({ place, city, meta, lang: "en" }).title, meta.title);
    assert.ok(xml.includes(`<loc>${ORIGIN}/place/${id}</loc>`), id);
    for (const missing of [{ address: "" }, { canonical_wgs84: null }, { city: "" }]) {
      assert.equal(placeSeoMod.isVerifiedPlaceIndexable({ ...place, ...missing }), false, id);
    }
  }
});
