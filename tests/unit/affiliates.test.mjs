import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_PROGRAMS,
  TRAVELPAYOUTS_TRS,
  TRIPCOM_ALLIANCE_ID,
  TRIPCOM_SID,
  buildTravelpayoutsLink,
  detectPostCity,
  getAffiliatesForPage,
  getTravelMerchantLink,
  hasCustomPostAffiliates,
  localizeAffiliateTargetUrl,
} from "../../lib/affiliates-core.mjs";

const editorial = JSON.parse(
  readFileSync(resolve("lib/editorial.public.json"), "utf8"),
);

function assertValidHttpsUrl(href) {
  const url = new URL(href);
  assert.equal(url.protocol, "https:");
  assert.ok(url.hostname.length > 0);
  return url;
}

function assertValidOfferHref(
  item,
  { allowDirectKlookShort = false, tripcomActive = false } = {},
) {
  const url = assertValidHttpsUrl(item.href);

  if (allowDirectKlookShort && url.hostname === "klook.tpx.lu") {
    return;
  }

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

  const surfaces = [
    ["travel", "taipei-zoo-penguin-walk", "tw.trip.com", "617"],
    ["metro", "shanghai-yuyuan", "tw.trip.com", "2"],
    ["metro", "shuanglian", "tw.trip.com", "617"],
    ["post", "shanghai-food-roundup", "tw.trip.com", "2"],
    ["post", "taipei-hot-pot-top-10", "tw.trip.com", "617"],
  ];
  for (const [surface, slug, host, city] of surfaces) {
    const item = getAffiliatesForPage(surface, slug).find((i) => i.merchant === "tripcom");
    assert.ok(item, `expected tripcom CTA on ${surface}/${slug}`);
    assertValidOfferHref(item);
    const parsed = new URL(item.href);
    assert.equal(parsed.hostname, host);
    assert.equal(parsed.searchParams.get("city"), city);
  }

  const guideTripcom = getAffiliatesForPage("guide", "instagram-restaurants-to-map").find(
    (item) => item.merchant === "tripcom",
  );
  assert.ok(guideTripcom, "expected tripcom CTA on organizing guide");
  assertValidOfferHref(guideTripcom);
  assert.equal(new URL(guideTripcom.href).hostname, "tw.trip.com");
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

test("china-hot-pot-top-10 routes to China offers (eSIM + China passes) instead of Taipei", () => {
  assert.equal(detectPostCity("china-hot-pot-top-10"), "china");
  const items = getAffiliatesForPage("post", "china-hot-pot-top-10");
  assert.ok(items.length >= 3, "expected at least 3 China offers");
  assert.ok(
    items.some((item) => item.merchant === "airalo" && item.href.includes("china-esim")),
    "expected China eSIM offer on china-hot-pot-top-10",
  );
  assert.ok(
    items.every((item) => !item.label.includes("台北") && !item.href.includes("taipei")),
    "china-hot-pot-top-10 must not receive Taipei offers",
  );
  for (const item of items) {
    assertValidOfferHref(item);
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
    assert.ok(items.length > 0, `expected non-empty offers for ${slug}`);
    for (const item of items) {
      assertValidOfferHref(item, {
        allowDirectKlookShort: slug === "taipei-coffee-festival-top-10",
      });
    }
  }
});

test("all 11 travel guides emit zero unsubscribed tp.media links and keep valid non-duplicate offers", () => {
  assert.equal(editorial.travel.length, 11);
  const inactiveProgramIds = new Set(
    Object.values(TRAVELPAYOUTS_PROGRAMS)
      .filter((p) => !p.active)
      .map((p) => p.id),
  );

  for (const guide of editorial.travel) {
    const items = getAffiliatesForPage("travel", guide.slug);
    assert.ok(items.length >= 3, `expected >= 3 offers for travel/${guide.slug}`);
    assert.equal(
      new Set(items.map((item) => item.subId)).size,
      items.length,
      `duplicate subId in travel/${guide.slug}`,
    );
    assert.equal(
      new Set(items.map((item) => item.href)).size,
      items.length,
      `duplicate href in travel/${guide.slug}`,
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

    let linkedMerchantRows = 0;
    for (const section of guide.sections) {
      if (!section.table) continue;
      for (const [firstCell] of section.table.rows) {
        const tableLink = getTravelMerchantLink(guide.slug, firstCell);
        if (["Klook", "Trip.com", "KKday", "Airalo"].includes(firstCell)) {
          assert.ok(
            tableLink,
            `expected table link for ${firstCell} in ${guide.slug}`,
          );
          assertValidOfferHref(tableLink);
          linkedMerchantRows += 1;
        } else {
          assert.equal(
            tableLink,
            null,
            `inactive/non-merchant row "${firstCell}" in ${guide.slug} must not link`,
          );
        }
      }
    }
    assert.ok(
      linkedMerchantRows >= 3,
      `expected >= 3 linked merchant rows in ${guide.slug} comparison table, got ${linkedMerchantRows}`,
    );
  }
});

test("Trip.com comparison-table links use attraction/ticket destinations on ticket guides instead of /hotels/", () => {
  for (const slug of [
    "paris-eiffel-tower-tickets",
    "busan-haeundae-capsule-or-beach-train",
    "fukuoka-airport-to-hakata",
    "taipei-zoo-penguin-walk",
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

test("all 51 posts generate valid, non-duplicate offers with zero unsubscribed tp.media URLs", () => {
  assert.equal(editorial.threads.length, 51);

  for (const post of editorial.threads) {
    const items = getAffiliatesForPage("post", post.slug);
    assert.ok(items.length > 0, `expected offers for post/${post.slug}`);
    assert.equal(
      new Set(items.map((item) => item.subId)).size,
      items.length,
      `duplicate subId in post/${post.slug}`,
    );
    assert.equal(
      new Set(items.map((item) => item.href)).size,
      items.length,
      `duplicate href in post/${post.slug}`,
    );
    for (const item of items) {
      assertValidOfferHref(item, {
        allowDirectKlookShort: post.slug === "taipei-coffee-festival-top-10",
      });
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
    assert.ok(zhItems.length >= 4, `expected >= 4 zh-Hant CTAs for ${slug}`);
    assert.equal(enItems.length, zhItems.length);

    const zhTrip = zhItems.find((item) => item.merchant === "tripcom");
    const enTrip = enItems.find((item) => item.merchant === "tripcom");
    assert.ok(zhTrip && enTrip);
    assertValidOfferHref(zhTrip);
    assertValidOfferHref(enTrip);
    assert.equal(new URL(zhTrip.href).hostname, "tw.trip.com");
    assert.equal(new URL(enTrip.href).hostname, "www.trip.com");
    assert.match(enTrip.label, /^Trip\.com — /);

    const enTableTrip = getTravelMerchantLink(slug, "Trip.com", { locale: "en" });
    assert.ok(enTableTrip);
    assertValidOfferHref(enTableTrip);
    assert.equal(new URL(enTableTrip.href).hostname, "www.trip.com");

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
