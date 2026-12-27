import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  AIRALO_ESIM_URLS,
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_PROGRAMS,
  TRAVELPAYOUTS_TRS,
  TRIPCOM_ALLIANCE_ID,
  TRIPCOM_SID,
  buildTravelpayoutsLink,
  detectPostCity,
  getAffiliatesForPage,
  getExploreAffiliatesForCity,
  getExploreTopAffiliatesForCity,
  getTravelMerchantLink,
  hasCustomPostAffiliates,
  localizeAffiliateTargetUrl,
} from "../../lib/affiliates-core.mjs";

const editorial = JSON.parse(
  readFileSync(resolve("lib/editorial.public.json"), "utf8"),
);
const publicMetro = JSON.parse(
  readFileSync(resolve("app/metro/metro.public.json"), "utf8"),
);
const guidesData = JSON.parse(
  readFileSync(resolve("data/guides.json"), "utf8"),
);

const PLATFORM_FIRST_RE = /^(Klook|Trip\.com|KKday|Airalo|Agoda|GetYourGuide)\b/i;

function assertValidHttpsUrl(href) {
  const url = new URL(href);
  assert.equal(url.protocol, "https:");
  assert.ok(url.hostname.length > 0);
  return url;
}

function assertValidOfferHref(
  item,
  { tripcomActive = false } = {},
) {
  const url = assertValidHttpsUrl(item.href);

  const isTripcomDirect = item.merchant === "tripcom" && !tripcomActive;
  if (isTripcomDirect) {
    assert.ok(
      url.hostname === "tw.trip.com" || url.hostname === "www.trip.com",
      `expected direct Trip.com URL for ${item.subId}, got ${item.href}`,
    );
    assert.notEqual(
      url.hostname,
      "tp.media",
      `inactive Trip.com campaign must never emit tp.media/r: ${item.href}`,
    );
    assert.equal(url.searchParams.get("Allianceid"), TRIPCOM_ALLIANCE_ID);
    assert.equal(url.searchParams.get("SID"), TRIPCOM_SID);
    assert.equal(
      url.searchParams.get("trip_sub1"),
      item.subId.replace(/[^a-zA-Z0-9_-]/g, "_"),
    );
    return;
  }

  assert.equal(
    url.origin + url.pathname,
    "https://tp.media/r",
    `expected tp.media/r link for ${item.subId}, got ${item.href}`,
  );
  assert.equal(url.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
  assert.equal(url.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
  assert.equal(
    url.searchParams.get("p"),
    TRAVELPAYOUTS_PROGRAMS[item.merchant].id,
  );
  assert.equal(
    url.searchParams.get("sub_id"),
    item.subId.replace(/[^a-zA-Z0-9_-]/g, "_"),
  );
  const target = url.searchParams.get("u");
  assert.ok(target, `missing u param for ${item.subId}`);
  assertValidHttpsUrl(target);
}

function assertOfferQualityInvariants(items, contextLabel, { checkPlatformFirst = true } = {}) {
  assert.ok(items.length > 0, `expected non-empty offers for ${contextLabel}`);
  assert.equal(
    new Set(items.map((item) => item.subId)).size,
    items.length,
    `duplicate subId in ${contextLabel}: ${items.map((item) => item.subId).join(", ")}`,
  );
  assert.equal(
    new Set(items.map((item) => item.href)).size,
    items.length,
    `duplicate href in ${contextLabel}`,
  );
  const primaryOffers = items.filter((item) => item.primary === true);
  assert.equal(
    primaryOffers.length,
    1,
    `expected exactly 1 primary offer for ${contextLabel}, got ${primaryOffers.length}`,
  );
  assert.equal(
    items[0].primary,
    true,
    `expected primary offer first for ${contextLabel}`,
  );

  for (const item of items) {
    assert.equal(
      typeof item.label === "string" && item.label.trim().length > 0,
      true,
      `missing label for ${item.subId} in ${contextLabel}`,
    );
    if (checkPlatformFirst) {
      assert.equal(
        PLATFORM_FIRST_RE.test(item.label.trim()),
        false,
        `label must be benefit-driven instead of platform-first (${item.subId}): "${item.label}"`,
      );
    }
    assert.equal(
      typeof item.ctaText === "string" && item.ctaText.trim().length >= 2 && item.ctaText.trim().length <= 28,
      true,
      `expected concise action-verb ctaText for ${item.subId}, got "${item.ctaText}"`,
    );
    if (item.subId.endsWith("_esim")) {
      assert.equal(item.merchant, "airalo", `eSIM offer must use active Airalo program: ${item.subId}`);
      assert.match(item.ctaText, /eSIM/i, `eSIM offer ctaText must mention eSIM: ${item.subId}`);
      assert.notEqual(item.ctaText, "查周邊空房", `eSIM offer fell back to hotel ctaText: ${item.subId}`);
      const tpUrl = new URL(item.href);
      assert.equal(tpUrl.origin + tpUrl.pathname, "https://tp.media/r");
      assert.equal(tpUrl.searchParams.get("p"), TRAVELPAYOUTS_PROGRAMS.airalo.id);
      const destUrl = new URL(tpUrl.searchParams.get("u") ?? "");
      assert.equal(destUrl.hostname, "www.airalo.com");
      assert.match(destUrl.pathname, /^\/[a-z-]+-esim$/);
    }
  }
}

test("only live-subscribed Travelpayouts campaigns (klook, airalo, kkday) are active; unsubscribed campaigns stay inactive to prevent tp.media HTTP 400", () => {
  const expected = {
    klook: { id: "4110", active: true, directFallback: false },
    airalo: { id: "8310", active: true, directFallback: false },
    kkday: { id: "9074", active: true, directFallback: false },
    tripcom: { id: "3778", active: false, directFallback: true },
    getyourguide: { id: "3965", active: false, directFallback: false },
    agoda: { id: "2854", active: false, directFallback: false },
  };

  for (const [merchant, exp] of Object.entries(expected)) {
    const config = TRAVELPAYOUTS_PROGRAMS[merchant];
    assert.ok(config, `missing program config for ${merchant}`);
    assert.deepEqual(config, exp, `unexpected program config for ${merchant}`);
  }
});

test("buildTravelpayoutsLink encodes marker, trs, p, sanitized sub_id, and u", () => {
  const link = buildTravelpayoutsLink({
    programId: "3778",
    targetUrl: "https://tw.trip.com/hotels/list?city=2&checkin=2026-12-01",
    subId: "travel_shanghai/benbang:tripcom",
  });
  const url = new URL(link);
  assert.equal(url.origin + url.pathname, "https://tp.media/r");
  assert.equal(url.searchParams.get("marker"), "810133");
  assert.equal(url.searchParams.get("trs"), "605221");
  assert.equal(url.searchParams.get("p"), "3778");
  assert.equal(url.searchParams.get("sub_id"), "travel_shanghai_benbang_tripcom");
  assert.equal(
    url.searchParams.get("u"),
    "https://tw.trip.com/hotels/list?city=2&checkin=2026-12-01",
  );
});

test("Trip.com defaults to native Allianceid/SID/trip_sub1 URLs across all surfaces and honors overrides", () => {
  for (const slug of ["shanghai-benbang", "shanghai-wukang-walk"]) {
    const items = getAffiliatesForPage("travel", slug);
    const tripcom = items.find((item) => item.merchant === "tripcom");
    assert.ok(tripcom, `expected tripcom CTA on travel/${slug}`);
    assert.equal(tripcom.merchantLabel, "Trip.com");
    assert.equal(tripcom.subId, `travel_${slug}_tripcom`);
    assertValidOfferHref(tripcom);
    const parsedDefault = new URL(tripcom.href);
    assert.equal(parsedDefault.hostname, "tw.trip.com");
    assert.equal(parsedDefault.pathname, "/hotels/list");
    assert.equal(parsedDefault.searchParams.get("city"), "2");
    assert.equal(parsedDefault.searchParams.get("Allianceid"), "11467744");
    assert.equal(parsedDefault.searchParams.get("SID"), "336761006");
    assert.equal(parsedDefault.searchParams.get("trip_sub1"), `travel_${slug}_tripcom`);

    const customAffiliate = getAffiliatesForPage("travel", slug, {
      tripcomAllianceId: "1234567",
      tripcomSid: "8901234",
    }).find((item) => item.merchant === "tripcom");
    assert.ok(customAffiliate);
    const nativeUrl = new URL(customAffiliate.href);
    assert.equal(nativeUrl.hostname, "tw.trip.com");
    assert.equal(nativeUrl.searchParams.get("city"), "2");
    assert.equal(nativeUrl.searchParams.get("Allianceid"), "1234567");
    assert.equal(nativeUrl.searchParams.get("SID"), "8901234");

    const activeItems = getAffiliatesForPage("travel", slug, { tripcomActive: true });
    const activeTripcom = activeItems.find((item) => item.merchant === "tripcom");
    assert.ok(activeTripcom);
    assertValidOfferHref(activeTripcom, { tripcomActive: true });
  }

  const cityBoundSurfaces = [
    ["travel", "taipei-zoo-penguin-walk", "tw.trip.com", "617", undefined],
    ["travel", "cairns-reef-terminal-stay-dinner", "tw.trip.com", "1246", undefined],
    ["metro", "shanghai-yuyuan", "tw.trip.com", "2", undefined],
    ["metro", "shuanglian", "www.trip.com", "617", { locale: "en" }],
    ["post", "shanghai-food-roundup", "tw.trip.com", "2", undefined],
    ["post", "taipei-hot-pot-top-10", "www.trip.com", "617", { locale: "en" }],
  ];
  for (const [surface, slug, host, city, opts] of cityBoundSurfaces) {
    const item = getAffiliatesForPage(surface, slug, opts).find(
      (i) => i.merchant === "tripcom",
    );
    assert.ok(item, `expected tripcom CTA on ${surface}/${slug}`);
    assertValidOfferHref(item);
    const parsed = new URL(item.href);
    assert.equal(parsed.hostname, host);
    assert.equal(parsed.searchParams.get("city"), city);
  }

  for (const [surface, slug] of [
    ["metro", "shuanglian"],
    ["post", "taipei-hot-pot-top-10"],
    ["guide", "instagram-restaurants-to-map"],
  ]) {
    const item = getAffiliatesForPage(surface, slug).find(
      (i) => i.merchant === "tripcom",
    );
    assert.ok(item, `expected tripcom CTA on ${surface}/${slug}`);
    assertValidOfferHref(item);
    assert.equal(new URL(item.href).hostname, "tw.trip.com");
  }
});

test("Cairns travel guide includes Trip.com Reef Fleet Terminal hotels in top/footer CTAs (zh-Hant and en)", () => {
  for (const [locale, expectedHost] of [
    ["zh-Hant", "tw.trip.com"],
    ["en", "www.trip.com"],
  ]) {
    const items = getAffiliatesForPage("travel", "cairns-reef-terminal-stay-dinner", {
      locale,
    });
    assertOfferQualityInvariants(items, `cairns/${locale}`);
    const tripcom = items.find((item) => item.merchant === "tripcom");
    assert.ok(tripcom, `expected tripcom hotel offer on Cairns (${locale})`);
    assertValidOfferHref(tripcom);
    const parsed = new URL(tripcom.href);
    assert.equal(parsed.hostname, expectedHost);
    assert.equal(parsed.pathname, "/hotels/list");
    assert.equal(parsed.searchParams.get("city"), "1246");
  }
});

test("zh-Hant Taipei local posts and Taipei metro pages pitch Klook 12% hot springs/day tours + KKday + outbound travel instead of Taipei hotels or 0% events", () => {
  const taipeiLocalSamples = [
    ["post", "taipei-hot-pot-top-10"],
    ["post", "taipei-sesame-oil-chicken-top-6"],
    ["metro", "shuanglian"],
    ["metro", "dongmen"],
  ];

  for (const [surface, slug] of taipeiLocalSamples) {
    const items = getAffiliatesForPage(surface, slug, { locale: "zh-Hant" });
    assertOfferQualityInvariants(items, `${surface}/${slug}/zh-Hant`);
    assert.ok(items.length >= 3, `expected >= 3 local offers on ${surface}/${slug}`);

    const primary = items[0];
    assert.equal(primary.primary, true);
    assert.equal(primary.merchant, "klook");
    assert.match(primary.label, /溫泉|湯屋|一日遊/);
    assert.equal(/特展|展覽|餐券/.test(primary.label), false);
    assertValidOfferHref(primary);

    for (const item of items) {
      assertValidOfferHref(item);
      assert.equal(
        /台北飯店|台北住宿|台北捷運站周邊住宿/.test(item.label),
        false,
        `zh-Hant Taipei local page ${surface}/${slug} must not pitch Taipei hotels: "${item.label}"`,
      );
      if (item.merchant === "tripcom") {
        const parsed = new URL(item.href);
        assert.notEqual(
          parsed.searchParams.get("city"),
          "617",
          `zh-Hant Taipei local page ${surface}/${slug} Trip.com must not target Taipei hotels (city=617)`,
        );
      }
    }

    assert.ok(
      items.some((item) => item.merchant === "kkday"),
      `expected KKday Taipei dining/experience offer on ${surface}/${slug}`,
    );
    const esimOffer = items.find(
      (item) => item.merchant === "airalo" && item.subId.endsWith("_esim"),
    );
    assert.ok(
      esimOffer,
      `expected Airalo outbound eSIM offer on ${surface}/${slug}`,
    );
    const esimUrl = new URL(esimOffer.href);
    assert.equal(esimUrl.origin + esimUrl.pathname, "https://tp.media/r");
    assert.equal(esimUrl.searchParams.get("p"), "8310");
    assert.equal(esimUrl.searchParams.get("sub_id"), esimOffer.subId);
    assert.equal(esimUrl.searchParams.get("u"), AIRALO_ESIM_URLS.asia);
  }
});

test("env vars control Trip.com native Allianceid/SID and optional Travelpayouts override", () => {
  const prevActive = process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE;
  const prevAlliance = process.env.NEXT_PUBLIC_TRIPCOM_ALLIANCE_ID;
  const prevSid = process.env.NEXT_PUBLIC_TRIPCOM_SID;
  try {
    delete process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE;
    process.env.NEXT_PUBLIC_TRIPCOM_ALLIANCE_ID = "777777";
    process.env.NEXT_PUBLIC_TRIPCOM_SID = "888888";
    const nativeItem = getAffiliatesForPage("metro", "shanghai-yuyuan").find(
      (item) => item.merchant === "tripcom",
    );
    assert.ok(nativeItem);
    const parsed = new URL(nativeItem.href);
    assert.equal(parsed.hostname, "tw.trip.com");
    assert.equal(parsed.searchParams.get("Allianceid"), "777777");
    assert.equal(parsed.searchParams.get("SID"), "888888");

    process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE = "true";
    const activeItem = getAffiliatesForPage("metro", "shanghai-yuyuan").find(
      (item) => item.merchant === "tripcom",
    );
    assert.ok(activeItem);
    assertValidOfferHref(activeItem, { tripcomActive: true });
  } finally {
    if (prevActive === undefined) delete process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE;
    else process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE = prevActive;
    if (prevAlliance === undefined) delete process.env.NEXT_PUBLIC_TRIPCOM_ALLIANCE_ID;
    else process.env.NEXT_PUBLIC_TRIPCOM_ALLIANCE_ID = prevAlliance;
    if (prevSid === undefined) delete process.env.NEXT_PUBLIC_TRIPCOM_SID;
    else process.env.NEXT_PUBLIC_TRIPCOM_SID = prevSid;
  }
});

test("china-hot-pot-top-10 routes to China offers (Airalo China eSIM + China passes) instead of Taipei", () => {
  assert.equal(detectPostCity("china-hot-pot-top-10"), "china");
  for (const locale of ["zh-Hant", "en"]) {
    const items = getAffiliatesForPage("post", "china-hot-pot-top-10", { locale });
    assertOfferQualityInvariants(items, `post/china-hot-pot-top-10/${locale}`);
    assert.ok(items.length >= 3, "expected at least 3 China offers");
    const esimOffer = items.find(
      (item) => item.merchant === "airalo" && item.subId === "post_china-hot-pot-top-10_airalo_esim",
    );
    assert.ok(esimOffer, `expected Airalo China eSIM offer (${locale}) on china-hot-pot-top-10`);
    const esimUrl = new URL(esimOffer.href);
    assert.equal(esimUrl.origin + esimUrl.pathname, "https://tp.media/r");
    assert.equal(esimUrl.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
    assert.equal(esimUrl.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
    assert.equal(esimUrl.searchParams.get("p"), "8310");
    assert.equal(esimUrl.searchParams.get("sub_id"), "post_china-hot-pot-top-10_airalo_esim");
    assert.equal(esimUrl.searchParams.get("u"), AIRALO_ESIM_URLS.china);
    assert.ok(
      items.every((item) => !item.label.includes("台北") && !item.href.includes("taipei")),
      "china-hot-pot-top-10 must not receive Taipei offers",
    );
    for (const item of items) {
      assertValidOfferHref(item);
    }
  }
});

test("high-intent sightseeing posts have custom POST_SEEDS", () => {
  for (const slug of [
    "taipei-coffee-festival-top-10",
    "shanghai-first-visit-top-10-sights",
    "shanghai-qibao-half-day-guide",
    "kaohsiung-bts-food-top-10",
  ]) {
    assert.equal(
      hasCustomPostAffiliates(slug),
      true,
      `expected custom affiliates for ${slug}`,
    );
    const items = getAffiliatesForPage("post", slug);
    assertOfferQualityInvariants(items, `post/${slug}`);
    for (const item of items) {
      assertValidOfferHref(item);
    }
  }
});

test("all published travel guides emit zero unsubscribed tp.media links, exactly 1 primary offer, valid ctaText, and non-duplicate offers", () => {
  assert.ok(editorial.travel.length >= 16, `expected >= 16 travel guides, got ${editorial.travel.length}`);
  const inactiveProgramIds = new Set(
    Object.values(TRAVELPAYOUTS_PROGRAMS)
      .filter((p) => !p.active)
      .map((p) => p.id),
  );

  for (const guide of editorial.travel) {
    for (const locale of ["zh-Hant", "en"]) {
      const items = getAffiliatesForPage("travel", guide.slug, { locale });
      assert.ok(items.length >= 3, `expected >= 3 offers for travel/${guide.slug} (${locale})`);
      assertOfferQualityInvariants(items, `travel/${guide.slug}/${locale}`);
      assert.equal(
        new Set(items.map((item) => item.subId)).size,
        items.length,
        `duplicate subId in travel/${guide.slug} (${locale})`,
      );
      assert.equal(
        new Set(items.map((item) => item.href)).size,
        items.length,
        `duplicate href in travel/${guide.slug} (${locale})`,
      );
      for (const item of items) {
        assertValidOfferHref(item);
        const url = new URL(item.href);
        if (url.hostname === "tp.media") {
          assert.equal(
            inactiveProgramIds.has(url.searchParams.get("p")),
            false,
            `inactive program ID leaked in travel/${guide.slug}: ${item.href}`,
          );
        }
      }
    }

    const airaloTableLink = getTravelMerchantLink(guide.slug, "Airalo");
    if (getAffiliatesForPage("travel", guide.slug).some((item) => item.merchant === "airalo")) {
      assert.ok(
        airaloTableLink,
        `active Airalo program should link Airalo table cell in ${guide.slug}`,
      );
      assertValidOfferHref(airaloTableLink);
      assert.equal(airaloTableLink.subId, `travel_${guide.slug}_table_airalo_esim`);
    }

    const localeTables = [
      ["zh-Hant", guide.sections],
      ...(guide.en?.sections ? [["en", guide.en.sections]] : []),
    ];
    for (const [locale, sections] of localeTables) {
      let linkedMerchantRows = 0;
      const tableSubIds = new Set();
      for (const section of sections) {
        if (!section.table) continue;
        for (const [firstCell] of section.table.rows) {
          const tableLink = getTravelMerchantLink(guide.slug, firstCell, { locale });
          if (
            [
              "Klook",
              "Trip.com",
              "Trip.com eSIM",
              "Airalo",
              "KKday",
              "Go City",
              "Tiqets",
              "Radical Storage",
              "Welcome Pickups",
            ].includes(firstCell)
          ) {
            assert.ok(
              tableLink,
              `expected table link for ${firstCell} in ${guide.slug} (${locale})`,
            );
            assertValidOfferHref(tableLink);
            assert.equal(
              tableSubIds.has(tableLink.subId),
              false,
              `duplicate table subId ${tableLink.subId} in ${guide.slug} (${locale})`,
            );
            tableSubIds.add(tableLink.subId);
            if (firstCell === "Trip.com eSIM" || firstCell === "Airalo") {
              assert.equal(tableLink.merchant, "airalo");
              assert.equal(tableLink.subId, `travel_${guide.slug}_table_airalo_esim`);
              const url = new URL(tableLink.href);
              assert.equal(url.origin + url.pathname, "https://tp.media/r");
              assert.equal(url.searchParams.get("p"), "8310");
              const dest = new URL(url.searchParams.get("u") ?? "");
              assert.equal(dest.hostname, "www.airalo.com");
              assert.match(dest.pathname, /^\/[a-z-]+-esim$/);
            }
            linkedMerchantRows += 1;
          } else {
            assert.equal(
              tableLink,
              null,
              `inactive/non-merchant row "${firstCell}" in ${guide.slug} (${locale}) must not link`,
            );
          }
        }
      }
      assert.ok(
        linkedMerchantRows >= 3,
        `expected >= 3 linked merchant rows in ${guide.slug} (${locale}) comparison table, got ${linkedMerchantRows}`,
      );
    }
  }
});

test("Trip.com comparison-table links use attraction/ticket destinations on ticket guides instead of /hotels/", () => {
  for (const slug of [
    "paris-eiffel-tower-tickets",
    "busan-haeundae-capsule-or-beach-train",
    "fukuoka-airport-to-hakata",
    "taipei-zoo-penguin-walk",
    "shanghai-disneyland-guide",
  ]) {
    const link = getTravelMerchantLink(slug, "Trip.com");
    assert.ok(link, `expected Trip.com table link for ${slug}`);
    assertValidOfferHref(link);
    const targetUrl = assertValidHttpsUrl(link.href);
    assert.equal(targetUrl.hostname, "tw.trip.com");
    assert.equal(
      targetUrl.pathname.includes("/hotels/"),
      false,
      `Trip.com table link on ${slug} must not point to /hotels/: ${targetUrl.href}`,
    );
    assert.equal(targetUrl.pathname, "/things-to-do/list");
    assert.ok(targetUrl.searchParams.get("keyword"), `missing keyword param for ${slug}`);
  }

  for (const slug of [
    "cairns-reef-terminal-stay-dinner",
    "shanghai-benbang",
    "shanghai-wukang-walk",
  ]) {
    const link = getTravelMerchantLink(slug, "Trip.com");
    assert.ok(link, `expected Trip.com table link for ${slug}`);
    assertValidOfferHref(link);
    const targetUrl = assertValidHttpsUrl(link.href);
    assert.equal(targetUrl.hostname, "tw.trip.com");
    assert.equal(targetUrl.pathname, "/hotels/list");
  }
});

test("all published posts, all metro stations, all guides, and all explore cities emit unique subIds, valid Airalo eSIM links (p=8310), and zero banned tp.media URLs in both zh-Hant and en", () => {
  assert.ok(
    editorial.threads.length >= 51,
    `expected >= 51 threads posts, got ${editorial.threads.length}`,
  );
  const bannedPrograms = new Set(["3778", "3965", "2854"]);

  function assertSurfaceOffers(surface, slug, { checkPlatformFirst = true } = {}) {
    for (const locale of ["zh-Hant", "en"]) {
      const items = getAffiliatesForPage(surface, slug, { locale });
      assertOfferQualityInvariants(items, `${surface}/${slug}/${locale}`, {
        checkPlatformFirst,
      });
      for (const item of items) {
        assertValidOfferHref(item);
        const url = new URL(item.href);
        if (url.hostname === "tp.media") {
          assert.equal(bannedPrograms.has(url.searchParams.get("p")), false);
        }
        if (item.subId.endsWith("_esim")) {
          assert.equal(item.merchant, "airalo");
          assert.equal(url.origin + url.pathname, "https://tp.media/r");
          assert.equal(url.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
          assert.equal(url.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
          assert.equal(url.searchParams.get("p"), "8310");
          assert.equal(url.searchParams.get("sub_id"), item.subId);
          const dest = new URL(url.searchParams.get("u") ?? "");
          assert.equal(dest.hostname, "www.airalo.com");
          assert.match(dest.pathname, /^\/[a-z-]+-esim$/);
        }
      }
    }
  }

  for (const post of editorial.threads) {
    assertSurfaceOffers("post", post.slug);
  }

  const allMetroSlugs = [
    ...(publicMetro.foodStations ?? []).map((s) => s.slug),
    ...(publicMetro.shanghaiFoodStations ?? []).map((s) => s.slug),
  ];
  assert.ok(allMetroSlugs.length >= 25, "expected Taipei + Shanghai metro stations");
  for (const slug of allMetroSlugs) {
    assertSurfaceOffers("metro", slug);
  }

  for (const guide of guidesData) {
    assertSurfaceOffers("guide", guide.slug);
  }

  const exploreCities = [
    "all",
    "shanghai",
    "taipei",
    "beijing",
    "shenzhen",
    "chengdu",
    "guangzhou",
    "taiwan",
    "tainan",
    "keelung",
    "yilan",
    "taoyuan",
    "kaohsiung",
    "taichung",
    "hsinchu",
    "macau",
    "hong_kong",
    "tokyo",
    "seoul",
    "sydney",
    "new_york",
    "other-city",
  ];
  for (const city of exploreCities) {
    assertSurfaceOffers("explore", city);
    for (const locale of ["zh-Hant", "en"]) {
      const items = getExploreAffiliatesForCity(city, { locale });
      assert.ok(
        items.some((item) => item.merchant === "airalo" && item.subId === `explore_${city}_airalo_esim`),
        `expected Airalo eSIM offer for explore/${city} (${locale})`,
      );
      const topItems = getExploreTopAffiliatesForCity(city, { locale });
      assert.equal(topItems.length, 2, `expected 2 top-strip offers for explore/${city} (${locale})`);
      const expectedTopMerchants = city === "new_york" ? ["gocity", "airalo"] : ["klook", "airalo"];
      assert.deepEqual(
        topItems.map((i) => i.merchant),
        expectedTopMerchants,
        `expected top strip to prioritize ${expectedTopMerchants.join(" + ")} for explore/${city}`,
      );
      const bottomSubIds = new Set(items.map((i) => i.subId));
      for (const topItem of topItems) {
        assertValidOfferHref(topItem);
        assert.ok(topItem.subId.startsWith("top_"), `top strip subId must have top_ prefix: ${topItem.subId}`);
        assert.equal(bottomSubIds.has(topItem.subId), false, `duplicate subId between top strip and bottom card: ${topItem.subId}`);
      }
    }
  }
});

test("Cross-strait launch guides materialize direct Trip.com and active Klook CTAs in both zh-Hant and English storefronts", () => {
  for (const slug of [
    "shanghai-bib-gourmand",
    "shanghai-streets-disney",
    "taipei-traditional-breakfast",
    "taipei-dec-2026-exhibitions",
  ]) {
    const zhItems = getAffiliatesForPage("travel", slug, { locale: "zh-Hant" });
    const enItems = getAffiliatesForPage("travel", slug, { locale: "en" });
    assert.ok(zhItems.length >= 3, `expected >= 3 zh-Hant CTAs for ${slug}`);
    assert.equal(enItems.length, zhItems.length);
    assertOfferQualityInvariants(zhItems, `travel/${slug}/zh-Hant`);
    assertOfferQualityInvariants(enItems, `travel/${slug}/en`);

    const zhTrip = zhItems.find((item) => item.merchant === "tripcom" && !item.subId.endsWith("_esim"));
    const enTrip = enItems.find((item) => item.merchant === "tripcom" && !item.subId.endsWith("_esim"));
    const zhAiraloEsim = zhItems.find((item) => item.merchant === "airalo" && item.subId.endsWith("_esim"));
    const enAiraloEsim = enItems.find((item) => item.merchant === "airalo" && item.subId.endsWith("_esim"));
    assert.ok(zhTrip && enTrip && zhAiraloEsim && enAiraloEsim);
    assertValidOfferHref(zhTrip);
    assertValidOfferHref(enTrip);
    assertValidOfferHref(zhAiraloEsim);
    assertValidOfferHref(enAiraloEsim);
    assert.equal(new URL(zhTrip.href).hostname, "tw.trip.com");
    assert.equal(new URL(enTrip.href).hostname, "www.trip.com");
    assert.equal(new URL(zhAiraloEsim.href).searchParams.get("p"), "8310");
    assert.equal(new URL(enAiraloEsim.href).searchParams.get("p"), "8310");
    assert.equal(
      new URL(zhAiraloEsim.href).searchParams.get("u"),
      slug.startsWith("shanghai-") ? AIRALO_ESIM_URLS.china : AIRALO_ESIM_URLS.taiwan,
    );
    assert.notEqual(zhTrip.subId, zhAiraloEsim.subId);
    assert.notEqual(enTrip.subId, enAiraloEsim.subId);
    assert.equal(PLATFORM_FIRST_RE.test(enTrip.label), false);
    assert.equal(PLATFORM_FIRST_RE.test(enAiraloEsim.label), false);

    const enTableTrip = getTravelMerchantLink(slug, "Trip.com", { locale: "en" });
    assert.ok(enTableTrip);
    assertValidOfferHref(enTableTrip);
    assert.equal(new URL(enTableTrip.href).hostname, "www.trip.com");

    const zhTableEsim = getTravelMerchantLink(slug, "Trip.com eSIM", { locale: "zh-Hant" });
    const enTableEsim = getTravelMerchantLink(slug, "Trip.com eSIM", { locale: "en" });
    assert.ok(zhTableEsim && enTableEsim);
    assertValidOfferHref(zhTableEsim);
    assertValidOfferHref(enTableEsim);
    assert.equal(zhTableEsim.merchant, "airalo");
    assert.equal(enTableEsim.merchant, "airalo");
    assert.equal(zhTableEsim.subId, `travel_${slug}_table_airalo_esim`);
    assert.equal(enTableEsim.subId, `travel_${slug}_table_airalo_esim`);
    assert.equal(new URL(zhTableEsim.href).searchParams.get("p"), "8310");
    assert.equal(new URL(enTableEsim.href).searchParams.get("p"), "8310");
    assert.equal(
      new URL(zhTableEsim.href).searchParams.get("u"),
      slug.startsWith("shanghai-") ? AIRALO_ESIM_URLS.china : AIRALO_ESIM_URLS.taiwan,
    );

    const zhKlook = zhItems.find((item) => item.merchant === "klook");
    const enKlook = enItems.find((item) => item.merchant === "klook");
    assert.ok(zhKlook && enKlook);
    const zhTarget = new URL(zhKlook.href).searchParams.get("u");
    const enTarget = new URL(enKlook.href).searchParams.get("u");
    assert.ok(zhTarget?.startsWith("https://www.klook.com/zh-TW/"));
    assert.ok(enTarget?.startsWith("https://www.klook.com/en-US/"));
    if (slug.startsWith("shanghai-")) {
      assert.match(zhTarget, /shanghai-disney-resort-ticket-shanghai/);
      assert.match(enTarget, /shanghai-disney-resort-ticket-shanghai/);
    }
  }

  assert.equal(
    localizeAffiliateTargetUrl("https://www.kkday.com/zh-tw/city/shanghai", "en"),
    "https://www.kkday.com/en/city/shanghai",
  );
});

test("5 newly synced travel guides obey merchant routing (Trip.com China + Klook/KKday/Airalo eSIM Taiwan, zero Taipei city=617 on taipei-winter-sweet-soup)", () => {
  const shanghaiZh = getAffiliatesForPage("travel", "shanghai-disneyland-guide", { locale: "zh-Hant" });
  const shanghaiEn = getAffiliatesForPage("travel", "shanghai-disneyland-guide", { locale: "en" });
  assertOfferQualityInvariants(shanghaiZh, "travel/shanghai-disneyland-guide/zh-Hant");
  assertOfferQualityInvariants(shanghaiEn, "travel/shanghai-disneyland-guide/en");
  assert.equal(shanghaiZh[0].merchant, "tripcom");
  assert.equal(new URL(shanghaiZh[0].href).pathname, "/things-to-do/list");
  assert.equal(new URL(shanghaiEn[0].href).hostname, "www.trip.com");
  assert.equal(new URL(shanghaiEn[0].href).pathname, "/things-to-do/list");

  const taipeiWinter = getAffiliatesForPage("travel", "taipei-winter-sweet-soup", { locale: "zh-Hant" });
  assertOfferQualityInvariants(taipeiWinter, "travel/taipei-winter-sweet-soup/zh-Hant");
  for (const item of taipeiWinter) {
    assertValidOfferHref(item);
    assert.equal(
      new URL(item.href).searchParams.get("city") === "617",
      false,
      `taipei-winter-sweet-soup must not emit Taipei hotel city=617: ${item.href}`,
    );
  }

  for (const slug of [
    "taichung-local-food-top-6",
    "taiwan-daoxiaomian-top-6",
    "chiayi-turkey-rice-top-6",
  ]) {
    for (const locale of ["zh-Hant", "en"]) {
      const items = getAffiliatesForPage("travel", slug, { locale });
      assertOfferQualityInvariants(items, `travel/${slug}/${locale}`);
      assert.ok(items.some((item) => item.merchant === "klook"));
      assert.ok(items.some((item) => item.merchant === "kkday"));
      assert.ok(items.some((item) => item.merchant === "airalo" && item.subId.endsWith("_esim")));
    }
  }
});

test("localizeAffiliateTargetUrl rewrites both Trip.com host and locale query param across all supported locales", () => {
  const base =
    "https://tw.trip.com/hotels/detail/?cityEnName=Shanghai&cityId=2&hotelId=135835073&Allianceid=11467744&SID=336761006&trip_sub1=web_sh_dh_01&locale=zh-TW";
  const expected = [
    ["zh-Hant", "tw.trip.com", "zh-TW"],
    ["zh-Hans", "cn.trip.com", "zh-CN"],
    ["en", "www.trip.com", "en-US"],
    ["ja", "jp.trip.com", "ja-JP"],
    ["ko", "kr.trip.com", "ko-KR"],
  ];
  for (const [locale, host, param] of expected) {
    const u = new URL(localizeAffiliateTargetUrl(base, locale));
    assert.equal(u.hostname, host);
    assert.equal(u.searchParams.get("locale"), param);
    assert.equal(u.searchParams.get("hotelId"), "135835073");
    assert.equal(u.searchParams.get("Allianceid"), "11467744");
  }
});

test("getTravelMerchantLink KKday table fallback preserves non-Taiwan destinations (Phu Quoc, Tokyo/Seoul, Chiang Mai, Busan)", () => {
  const cases = [
    ["phu-quoc-cny-2027-resorts-day-tours", "/city/phu-quoc"],
    ["tokyo-seoul-nye-cny-2027-hotels", "/city/tokyo"],
    ["chiang-mai-cny-2027-day-tours-hotels", "/city/chiang-mai"],
    ["busan-cny-2027-hotels-day-tours", "/city/busan"],
  ];
  for (const [slug, expectedPath] of cases) {
    const link = getTravelMerchantLink(slug, "KKday", { locale: "zh-Hant" });
    assert.ok(link, `expected KKday table link for ${slug}`);
    const target = new URL(link.href).searchParams.get("u") ?? "";
    assert.ok(
      target.includes(expectedPath),
      `${slug}: expected KKday table fallback to include ${expectedPath}, got ${target}`,
    );
  }
});

test("contextual Taipei metro station overrides replace Wulai fallback with nearby massage or Beitou hot springs", () => {
  const stationCases = [
    ["fuzhong", "125664-rar-spa-in-banqiao", "metro_fuzhong_klook_rar_massage"],
    ["banqiao", "125664-rar-spa-in-banqiao", "metro_banqiao_klook_rar_massage"],
    ["xinpu", "83305-syuan-wu-massage-in-banqiao", "metro_xinpu_klook_syuanwu_massage"],
    ["beitou", "47700-xiang-hot-spring-spa-beitou", "metro_beitou_klook_xiang_hotspring"],
    ["xinbeitou", "47700-xiang-hot-spring-spa-beitou", "metro_xinbeitou_klook_xiang_hotspring"],
  ];

  for (const [slug, expectedActivity, expectedSubId] of stationCases) {
    const zhItems = getAffiliatesForPage("metro", slug, { locale: "zh-Hant" });
    assertOfferQualityInvariants(zhItems, `metro/${slug}/zh-Hant`);
    const primary = zhItems[0];
    assert.equal(primary.merchant, "klook");
    assert.equal(primary.primary, true);
    assert.equal(primary.subId, expectedSubId);
    assertValidOfferHref(primary);
    const primaryTarget = new URL(primary.href).searchParams.get("u") ?? "";
    assert.ok(
      primaryTarget.includes(expectedActivity),
      `metro/${slug} zh-Hant primary should target ${expectedActivity}, got ${primaryTarget}`,
    );
    for (const item of zhItems) {
      assert.equal(
        item.href.includes("60461-trio-hot-spring-newtaipei"),
        false,
        `metro/${slug} must not fall back to Wulai hot spring: ${item.href}`,
      );
    }

    const enItems = getAffiliatesForPage("metro", slug, { locale: "en" });
    assertOfferQualityInvariants(enItems, `metro/${slug}/en`);
    assert.equal(enItems[0].merchant, "tripcom", `metro/${slug} en keeps Taipei hotels primary`);
    const enKlook = enItems.find((item) => item.merchant === "klook");
    assert.ok(enKlook, `expected Klook offer on metro/${slug} en`);
    assertValidOfferHref(enKlook);
    assert.ok(
      (new URL(enKlook.href).searchParams.get("u") ?? "").includes(expectedActivity),
      `metro/${slug} en Klook should target ${expectedActivity}`,
    );
  }
});

test("taipei-banqiao-foot-spa-massage pitches Banqiao massage booking instead of Wulai fallback", () => {
  for (const locale of ["zh-Hant", "en"]) {
    const items = getAffiliatesForPage("travel", "taipei-banqiao-foot-spa-massage", { locale });
    assertOfferQualityInvariants(items, `travel/taipei-banqiao-foot-spa-massage/${locale}`);
    assert.equal(items[0].merchant, "klook");
    assert.equal(items[0].subId, "travel_taipei-banqiao-foot-spa-massage_klook_rar");
    const target = new URL(items[0].href).searchParams.get("u") ?? "";
    assert.ok(target.includes("125664-rar-spa-in-banqiao"), `expected RAR Spa primary, got ${target}`);
    for (const item of items) {
      assertValidOfferHref(item);
      assert.equal(
        item.href.includes("60461-trio-hot-spring-newtaipei"),
        false,
        `banqiao massage guide must not recommend Wulai: ${item.href}`,
      );
    }
  }
});

test("taipei-dec-2026-exhibitions prioritizes commissionable KKday banner and routes 4 eligible shows to KKday (p=9074)", () => {
  for (const locale of ["zh-Hant", "en"]) {
    const items = getAffiliatesForPage("travel", "taipei-dec-2026-exhibitions", { locale });
    assertOfferQualityInvariants(items, `travel/taipei-dec-2026-exhibitions/${locale}`);
    assert.equal(items[0].merchant, "kkday", `expected KKday primary on exhibitions (${locale})`);
    assert.equal(new URL(items[0].href).searchParams.get("p"), TRAVELPAYOUTS_PROGRAMS.kkday.id);
  }

  const exhibitionsDoc = JSON.parse(
    readFileSync(resolve("content/travel/taipei-dec-2026-exhibitions.json"), "utf8"),
  );
  const expectedKkdayByName = new Map([
    ["莫內到馬諦斯｜富邦美術館", "840924"],
    ["膽大黨海外首展 Animation Works 展｜華山東2A/B館", "927060"],
    ["排球少年!! 動畫 10 週年紀念展｜松山文創園區 2F", "789211"],
    ["國家地理影像方舟 20 週年特展｜華山文創園區", "926769"],
  ]);
  const seenSubIds = new Set();

  for (const place of exhibitionsDoc.places) {
    const parsed = new URL(place.ticketHref);
    assert.equal(parsed.origin + parsed.pathname, "https://tp.media/r");
    const subId = parsed.searchParams.get("sub_id") ?? "";
    assert.match(subId, /^web_[a-z0-9_]+$/);
    assert.equal(seenSubIds.has(subId), false, `duplicate exhibition sub_id: ${subId}`);
    seenSubIds.add(subId);

    const expectedProductId = expectedKkdayByName.get(place.name);
    if (expectedProductId) {
      assert.equal(parsed.searchParams.get("p"), TRAVELPAYOUTS_PROGRAMS.kkday.id);
      assert.equal(
        parsed.searchParams.get("u"),
        `https://www.kkday.com/zh-tw/product/${expectedProductId}`,
      );
      assert.match(place.ticketLabel, /KKday/);
      assert.match(place.ticketLabelEn, /KKday/);
    }
  }
});
