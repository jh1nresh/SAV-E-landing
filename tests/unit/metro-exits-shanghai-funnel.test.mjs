import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  groupShopsByExit,
  guideDescription,
  guideHeading,
  guideTitle,
  parseWalkMinutes,
  shopAnchor,
} from "../../lib/metro-guide.mjs";
import {
  getShanghaiFunnelLinks,
  isShanghaiPost,
  isShanghaiTravelGuide,
} from "../../lib/shanghai-funnel.mjs";
import { getCityRegistryEntry } from "../../lib/explore-cities.mjs";

const metroPublic = JSON.parse(
  readFileSync(new URL("../../app/metro/metro.public.json", import.meta.url), "utf8"),
);
const editorialPublic = JSON.parse(
  readFileSync(new URL("../../lib/editorial.public.json", import.meta.url), "utf8"),
);
const taipeiSocialPack = JSON.parse(
  readFileSync(new URL("../../public/assets/explore/taipei.json", import.meta.url), "utf8"),
);

const taipeiStations = metroPublic.foodStations ?? [];
const shanghaiStations = metroPublic.shanghaiFoodStations ?? [];
const allStations = [...taipeiStations, ...shanghaiStations];
const stationBySlug = new Map(allStations.map((s) => [s.slug, s]));
const travelBySlug = new Map((editorialPublic.travel ?? []).map((g) => [g.slug, g]));
const taipeiPlaceIds = new Set(
  (taipeiSocialPack.places ?? taipeiSocialPack).map((p) => p.savvy_place_id),
);

const PRIORITY_EXIT_STATIONS = [
  {
    slug: "ximen",
    expectedHeading: "西門站6號出口美食｜步行5分鐘內必吃、價格與地圖",
    titleMustMatch: [/西門站6號出口美食攻略/, /台北/, /步行5分鐘內必吃/],
    descMustMatch: [/5家店/, /6號出口/],
    expectedExitIds: ["exit-6"],
  },
  {
    slug: "shilin",
    expectedHeading: "士林捷運站2號出口美食｜早餐、小吃與步行路線",
    titleMustMatch: [/士林捷運站2號出口美食攻略/, /台北/, /早餐、小吃與步行路線/],
    descMustMatch: [/5家店/, /2號出口/],
    expectedExitIds: ["exit-2", "exit-1"],
  },
  {
    slug: "shuanglian",
    expectedHeading: "雙連站美食地圖｜1號、2號出口必吃清單",
    titleMustMatch: [/雙連站美食攻略/, /台北/, /1號、2號出口必吃清單/],
    descMustMatch: [/5家店/, /1號、2號出口/],
    expectedExitIds: ["exit-1", "exit-2", "exit-nearby"],
  },
  {
    slug: "taipei-main-station",
    expectedHeading: "台北車站美食｜依出口分類，不用繞路",
    titleMustMatch: [/台北車站美食攻略/, /依出口分類/, /Z6・M8/],
    descMustMatch: [/5家店/, /Z6/, /M8/],
    expectedExitIds: ["exit-z6", "exit-m8", "exit-underground", "exit-nearby"],
  },
];

test("priority Taipei Metro stations expose exit-targeted titles, descriptions, and H1s", () => {
  for (const spec of PRIORITY_EXIT_STATIONS) {
    const station = stationBySlug.get(spec.slug);
    assert.ok(station, `missing station ${spec.slug} in metro.public.json`);

    const heading = guideHeading(station);
    const title = guideTitle(station);
    const desc = guideDescription(station);

    assert.equal(heading, spec.expectedHeading, `${spec.slug} H1 mismatch`);
    for (const pattern of spec.titleMustMatch) {
      assert.match(title, pattern, `${spec.slug} title "${title}" did not match ${pattern}`);
    }
    for (const pattern of spec.descMustMatch) {
      assert.match(desc, pattern, `${spec.slug} description "${desc}" did not match ${pattern}`);
    }
  }

  // Guandu (10.96% CTR winning benchmark) stays intact
  const guandu = stationBySlug.get("guandu");
  assert.ok(guandu, "expected guandu station in metro.public.json");
  assert.match(guideTitle(guandu), /關渡站美食攻略/);
  assert.match(guideTitle(guandu), /1號出口/);
  const guanduGroups = groupShopsByExit(guandu);
  assert.deepEqual(
    guanduGroups.map((g) => g.id),
    ["exit-1"],
  );
  assert.equal(guanduGroups[0].shops.length, guandu.shops.length);
});

test("groupShopsByExit groups priority Taipei stations cleanly without fabricating exits or losing shops", () => {
  for (const spec of PRIORITY_EXIT_STATIONS) {
    const station = stationBySlug.get(spec.slug);
    assert.ok(station, `missing station ${spec.slug}`);

    const groups = groupShopsByExit(station);
    assert.deepEqual(
      groups.map((g) => g.id),
      spec.expectedExitIds,
      `${spec.slug} exit group ids mismatch`,
    );

    // Every shop in the station appears in exactly one exit group
    const seenAnchors = new Set();
    for (const group of groups) {
      assert.ok(group.shops.length > 0, `${spec.slug} empty group ${group.id}`);
      let prevMin = -1;
      for (const item of group.shops) {
        assert.equal(seenAnchors.has(item.anchor), false, `duplicate shop anchor ${item.anchor}`);
        seenAnchors.add(item.anchor);
        assert.ok(item.name.length > 0);
        assert.ok(item.dish.length > 0, `${spec.slug} ${item.name} missing dish`);
        assert.ok(item.price.length > 0, `${spec.slug} ${item.name} missing verified price`);
        const curMin = item.walkMinutes ?? Number.POSITIVE_INFINITY;
        assert.ok(curMin >= prevMin, `${spec.slug} ${group.id} not sorted by walking time`);
        prevMin = curMin;
      }
    }

    const expectedAnchors = new Set(station.shops.map((shop, idx) => shopAnchor(shop, idx)));
    assert.deepEqual(seenAnchors, expectedAnchors, `${spec.slug} grouped shops must match station.shops 1:1`);
  }
});

test("parseWalkMinutes parses ranges, single values, and exit-adjacent cues accurately", () => {
  assert.deepEqual(parseWalkMinutes("6號出口約2–3分鐘"), { min: 2, max: 3 });
  assert.deepEqual(parseWalkMinutes("地下街Z6出口走路不到5分鐘"), { min: 5, max: 5 });
  assert.deepEqual(parseWalkMinutes("1 號出口右手邊"), { min: 1, max: 1 });
  assert.deepEqual(parseWalkMinutes("M8出口"), { min: null, max: null });
});

test("all 117 published stations group without throwing and have zero broken nearby_hubs slugs", () => {
  for (const station of allStations) {
    const groups = groupShopsByExit(station);
    const totalGrouped = groups.reduce((sum, g) => sum + g.shops.length, 0);
    const namedShops = station.shops.filter((s) => Boolean(s?.name)).length;
    assert.equal(totalGrouped, namedShops, `${station.slug} lost shops during exit grouping`);

    for (const hubSlug of station.nearby_hubs ?? []) {
      assert.ok(
        stationBySlug.has(hubSlug),
        `${station.slug} references nonexistent nearby_hubs slug "${hubSlug}"`,
      );
    }
  }
});

test("priority Taipei station shop names map cleanly to verified Taipei place slugs when present", () => {
  const editorialSrc = readFileSync(
    new URL("../../lib/metro-editorial.ts", import.meta.url),
    "utf8",
  );
  // Every curated STATION_EXIT_GUIDE_META key must resolve to a live station in metro.public.json
  const blockMatch = editorialSrc.match(/STATION_EXIT_GUIDE_META[^=]*=\s*\{([\s\S]*?)\n\};/);
  assert.ok(blockMatch, "expected STATION_EXIT_GUIDE_META in lib/metro-editorial.ts");
  for (const slug of ["ximen", "shilin", "shuanglian", "taipei-main-station"]) {
    assert.ok(stationBySlug.has(slug), `missing station ${slug}`);
    assert.ok(blockMatch[1].includes(slug), `missing exit guide meta for ${slug}`);
  }

  // Verify taipei.json contains real place IDs for Ximen, Shilin, Shuanglian shops (zero stale IDs)
  const expectedPlaceIds = [
    "svp_taipei_poi_8e8b5254", // 阿宗麵線
    "svp_taipei_poi_95533e20", // 天天利美食坊
    "svp_taipei_poi_e11580c3", // 双胞胎手工蛋餅捲ㄦ
    "svp_taipei_poi_4cabcdcf", // 阿田麵
    "svp_taipei_poi_b5c9da39", // 雙連蚵仔麵線
  ];
  for (const id of expectedPlaceIds) {
    assert.equal(taipeiPlaceIds.has(id), true, `expected verified place ID ${id} in taipei.json`);
  }
});

function assertValidInternalRoute(href, contextLabel) {
  assert.ok(href.startsWith("/"), `${contextLabel}: expected relative internal href, got ${href}`);
  assert.equal(href.includes(" "), false, `${contextLabel}: href has whitespace: ${href}`);

  if (href === "/shanghai" || href === "/metro" || /^\/(?:zh-cn|en|ja|ko)\/metro$/.test(href)) {
    return;
  }

  const exploreMatch = href.match(/^\/explore\/([a-z0-9-]+)(?:\?lang=(zh-Hans|en|ja|ko))?$/);
  if (exploreMatch) {
    assert.ok(
      getCityRegistryEntry(exploreMatch[1]),
      `${contextLabel}: unknown explore city route ${href}`,
    );
    return;
  }

  const metroMatch = href.match(/^(?:\/(?:zh-cn|en|ja|ko))?\/metro\/([a-z0-9-]+)$/);
  if (metroMatch) {
    assert.ok(
      stationBySlug.has(metroMatch[1]),
      `${contextLabel}: broken metro station slug in ${href}`,
    );
    return;
  }

  const travelMatch = href.match(/^\/(zh-tw|zh-cn|en|ja|ko)\/travel\/([a-z0-9-]+)$/);
  if (travelMatch) {
    const [, prefix, slug] = travelMatch;
    const guide = travelBySlug.get(slug);
    assert.ok(guide, `${contextLabel}: broken travel guide slug in ${href}`);
    if (prefix === "en") {
      assert.ok(guide.en, `${contextLabel}: ${href} emitted English route for guide without en translation`);
    }
    return;
  }

  assert.fail(`${contextLabel}: unrecognized or unverified internal route ${href}`);
}

test("Shanghai internal-linking funnel routes discovery pages into Disney hotels, tickets/transfer, walk/food, and eSIM with zero broken links", () => {
  const discoveryPages = [
    { path: "/shanghai", slug: "shanghai-metro-hub", locale: "zh-Hant" },
    { path: "/metro/shanghai-xujiahui", slug: "shanghai-xujiahui", locale: "zh-Hant" },
    { path: "/metro/shanghai-yuyuan", slug: "shanghai-yuyuan", locale: "zh-Hant" },
    { path: "/zh-tw/travel/shanghai-wukang-walk", slug: "shanghai-wukang-walk", locale: "zh-Hant" },
    { path: "/zh-tw/travel/shanghai-streets-disney", slug: "shanghai-streets-disney", locale: "zh-Hant" },
    { path: "/zh-tw/travel/shanghai-benbang", slug: "shanghai-benbang", locale: "zh-Hant" },
    { path: "/zh-tw/posts/shanghai-benbang-restaurants-top-7", slug: "shanghai-benbang-restaurants-top-7", locale: "zh-Hant" },
    { path: "/zh-tw/posts/shanghai-photogenic-streets-top-6", slug: "shanghai-photogenic-streets-top-6", locale: "zh-Hant" },
    { path: "/en/travel/shanghai-wukang-walk", slug: "shanghai-wukang-walk", locale: "en" },
    { path: "/en/metro/shanghai-xujiahui", slug: "shanghai-xujiahui", locale: "en" },
    { path: "/zh-cn/travel/shanghai-wukang-walk", slug: "shanghai-wukang-walk", locale: "zh-Hans" },
    { path: "/ja/metro/shanghai-xujiahui", slug: "shanghai-xujiahui", locale: "ja" },
    { path: "/ko/metro/shanghai-xujiahui", slug: "shanghai-xujiahui", locale: "ko" },
  ];

  for (const page of discoveryPages) {
    const { primaryCards, quickLinks } = getShanghaiFunnelLinks({
      currentPath: page.path,
      currentSlug: page.slug,
      locale: page.locale,
    });

    assert.equal(primaryCards.length, 4, `${page.path} should expose all 4 funnel pillars`);
    const allHrefs = [...primaryCards.map((c) => c.href), ...quickLinks.map((q) => q.href)];

    // Zero self-links
    assert.equal(allHrefs.includes(page.path), false, `${page.path} must not self-link`);

    // Every discovery page funnels into Disney hotels, Disney tickets/transfer, and China eSIM/survival kit
    const expectedHotelHref =
      page.locale === "en" || page.locale === "ja" || page.locale === "ko"
        ? "/en/travel/shanghai-disney-hotels"
        : page.locale === "zh-Hans"
          ? "/zh-cn/travel/shanghai-disney-hotels"
          : "/zh-tw/travel/shanghai-disney-hotels";
    assert.ok(
      primaryCards.some((c) => c.href === expectedHotelHref),
      `${page.path} must link directly to ${expectedHotelHref}`,
    );
    assert.ok(
      primaryCards.some((c) => c.pillar === "disney-transfer"),
      `${page.path} must include Disney ticket / transfer pillar`,
    );
    const expectedExploreHref =
      page.locale === "zh-Hant" ? "/explore/shanghai" : `/explore/shanghai?lang=${page.locale}`;
    assert.ok(
      primaryCards.some((c) => c.href === expectedExploreHref),
      `${page.path} must link to ${expectedExploreHref} (eSIM + China survival kit preserving locale)`,
    );

    // Every emitted link resolves to a real live route
    for (const href of allHrefs) {
      assertValidInternalRoute(href, page.path);
    }

    // Shanghai funnel copy must never leak Taiwan currency ("NT$") onto Shanghai station/hub pages
    const allCopy = [
      ...primaryCards.flatMap((c) => [c.tag, c.title, c.summary]),
      ...quickLinks.map((q) => q.label),
    ].join(" ");
    assert.doesNotMatch(allCopy, /NT\$/i, `Shanghai funnel leaked NT$ on ${page.path}: ${allCopy}`);

    // English locale emits zero CJK characters in card/quick-link copy
    if (page.locale === "en") {
      assert.doesNotMatch(allCopy, /[\u4e00-\u9fff]/u, `EN funnel leaked CJK on ${page.path}: ${allCopy}`);
    }
  }
});

test("Shanghai monetization pages cross-link cleanly back to city hotels, food, walk, and metro hub without self-linking", () => {
  const conversionPages = [
    { path: "/zh-tw/travel/shanghai-disney-hotels", slug: "shanghai-disney-hotels", locale: "zh-Hant" },
    { path: "/zh-tw/travel/shanghai-disneyland-guide", slug: "shanghai-disneyland-guide", locale: "zh-Hant" },
    { path: "/zh-tw/travel/shanghai-nye-hotels", slug: "shanghai-nye-hotels", locale: "zh-Hant" },
    { path: "/en/travel/shanghai-disney-hotels", slug: "shanghai-disney-hotels", locale: "en" },
  ];

  for (const page of conversionPages) {
    const { primaryCards, quickLinks } = getShanghaiFunnelLinks({
      currentPath: page.path,
      currentSlug: page.slug,
      locale: page.locale,
    });
    assert.ok(primaryCards.length >= 3, `${page.path} should have >= 3 funnel cards`);
    const allHrefs = [...primaryCards.map((c) => c.href), ...quickLinks.map((q) => q.href)];
    assert.equal(allHrefs.includes(page.path), false, `${page.path} must not self-link`);
    for (const href of allHrefs) {
      assertValidInternalRoute(href, page.path);
    }
  }

  // Classifier coverage across all editorial Shanghai travel guides & posts
  const shanghaiTravel = (editorialPublic.travel ?? []).filter((g) => isShanghaiTravelGuide(g));
  assert.ok(shanghaiTravel.length >= 8, `expected >= 8 Shanghai travel guides, got ${shanghaiTravel.length}`);
  assert.equal(isShanghaiTravelGuide("taipei-beef-noodle-soup-by-mrt"), false);

  const shanghaiPosts = (editorialPublic.threads ?? []).filter((p) => isShanghaiPost(p));
  assert.ok(shanghaiPosts.length >= 10, `expected >= 10 Shanghai posts, got ${shanghaiPosts.length}`);
  assert.equal(isShanghaiPost("taipei-lamb-hot-pot-top-6"), false);
});
