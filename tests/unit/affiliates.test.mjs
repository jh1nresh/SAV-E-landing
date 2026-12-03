import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_PROGRAMS,
  TRAVELPAYOUTS_TRS,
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

function assertValidAffiliateHref(item, { allowDirectKlookShort = false } = {}) {
  const url = new URL(item.href);
  assert.equal(url.protocol, "https:", `non-https href for ${item.subId}`);

  if (allowDirectKlookShort && url.hostname === "klook.tpx.lu") {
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
  const parsedTarget = new URL(target);
  assert.equal(
    parsedTarget.protocol,
    "https:",
    `non-https target URL for ${item.subId}: ${target}`,
  );
}

test("all six approved Travelpayouts merchants are active with verified program IDs", () => {
  const expected = {
    klook: "4110",
    airalo: "8310",
    kkday: "9074",
    tripcom: "3778",
    getyourguide: "3965",
    agoda: "2854",
  };

  for (const [merchant, programId] of Object.entries(expected)) {
    const config = TRAVELPAYOUTS_PROGRAMS[merchant];
    assert.ok(config, `missing program config for ${merchant}`);
    assert.equal(config.id, programId, `unexpected program ID for ${merchant}`);
    assert.equal(config.active, true, `${merchant} should be active`);
  }
  assert.equal(TRAVELPAYOUTS_PROGRAMS.tripcom.directFallback, true);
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

test("Shanghai and Taipei travel, metro, post, and guide surfaces materialize active Trip.com CTAs and support direct fallback", () => {
  for (const slug of ["shanghai-benbang", "shanghai-wukang-walk"]) {
    const items = getAffiliatesForPage("travel", slug);
    const tripcom = items.find((item) => item.merchant === "tripcom");
    assert.ok(tripcom, `expected tripcom CTA on travel/${slug}`);
    assert.equal(tripcom.merchantLabel, "Trip.com");
    assert.equal(tripcom.subId, `travel_${slug}_tripcom`);
    assertValidAffiliateHref(tripcom);
    const targetUrl = assertValidHttpsUrl(new URL(tripcom.href).searchParams.get("u"));
    assert.equal(targetUrl.hostname, "tw.trip.com");
    assert.equal(targetUrl.pathname, "/hotels/list");
    assert.equal(targetUrl.searchParams.get("city"), "2");

    const fallbackItems = getAffiliatesForPage("travel", slug, { tripcomActive: false });
    const fallbackTripcom = fallbackItems.find((item) => item.merchant === "tripcom");
    assert.ok(fallbackTripcom);
    assert.equal(fallbackTripcom.href, "https://tw.trip.com/hotels/list?city=2");
  }

  const taipeiItems = getAffiliatesForPage("travel", "taipei-zoo-penguin-walk");
  const taipeiTripcom = taipeiItems.find((item) => item.merchant === "tripcom");
  assert.ok(taipeiTripcom, "expected tripcom CTA on travel/taipei-zoo-penguin-walk");
  assertValidAffiliateHref(taipeiTripcom);
  const taipeiTarget = assertValidHttpsUrl(new URL(taipeiTripcom.href).searchParams.get("u"));
  assert.equal(taipeiTarget.hostname, "tw.trip.com");
  assert.equal(taipeiTarget.searchParams.get("city"), "617");

  const shanghaiMetro = getAffiliatesForPage("metro", "shanghai-yuyuan");
  const shanghaiMetroTripcom = shanghaiMetro.find((item) => item.merchant === "tripcom");
  assert.ok(shanghaiMetroTripcom, "expected tripcom CTA on Shanghai metro station");
  assertValidAffiliateHref(shanghaiMetroTripcom);
  assert.equal(
    new URL(shanghaiMetroTripcom.href).searchParams.get("u"),
    "https://tw.trip.com/hotels/list?city=2",
  );

  const taipeiMetro = getAffiliatesForPage("metro", "shuanglian");
  const taipeiMetroTripcom = taipeiMetro.find((item) => item.merchant === "tripcom");
  assert.ok(taipeiMetroTripcom, "expected tripcom CTA on Taipei metro station");
  assertValidAffiliateHref(taipeiMetroTripcom);
  assert.equal(
    new URL(taipeiMetroTripcom.href).searchParams.get("u"),
    "https://tw.trip.com/hotels/list?city=617",
  );

  const shanghaiPost = getAffiliatesForPage("post", "shanghai-food-roundup");
  const shanghaiPostTripcom = shanghaiPost.find((item) => item.merchant === "tripcom");
  assert.ok(shanghaiPostTripcom);
  assertValidAffiliateHref(shanghaiPostTripcom);
  assert.equal(
    new URL(shanghaiPostTripcom.href).searchParams.get("u"),
    "https://tw.trip.com/hotels/list?city=2",
  );

  const taipeiPost = getAffiliatesForPage("post", "taipei-hot-pot-top-10");
  const taipeiPostTripcom = taipeiPost.find((item) => item.merchant === "tripcom");
  assert.ok(taipeiPostTripcom);
  assertValidAffiliateHref(taipeiPostTripcom);
  assert.equal(
    new URL(taipeiPostTripcom.href).searchParams.get("u"),
    "https://tw.trip.com/hotels/list?city=617",
  );

  const guideItems = getAffiliatesForPage("guide", "instagram-restaurants-to-map");
  const guideTripcom = guideItems.find((item) => item.merchant === "tripcom");
  assert.ok(guideTripcom, "expected tripcom CTA on organizing guide");
  assertValidAffiliateHref(guideTripcom);
  assert.equal(
    new URL(guideTripcom.href).searchParams.get("u"),
    "https://tw.trip.com/",
  );
});

test("NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE overrides Trip.com redirect vs direct fallback", () => {
  const prev = process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE;
  try {
    process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE = "false";
    const directItems = getAffiliatesForPage("metro", "shanghai-yuyuan");
    const directTripcom = directItems.find((item) => item.merchant === "tripcom");
    assert.ok(directTripcom);
    assert.equal(directTripcom.href, "https://tw.trip.com/hotels/list?city=2");

    process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE = "true";
    const activeItems = getAffiliatesForPage("metro", "shanghai-yuyuan");
    const activeTripcom = activeItems.find((item) => item.merchant === "tripcom");
    assert.ok(activeTripcom);
    assertValidAffiliateHref(activeTripcom);
  } finally {
    if (prev === undefined) {
      delete process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE;
    } else {
      process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE = prev;
    }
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
    assertValidAffiliateHref(item);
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
      assertValidAffiliateHref(item, {
        allowDirectKlookShort: slug === "taipei-coffee-festival-top-10",
      });
    }
  }
});

test("all 11 travel guides have valid, non-duplicate offers and clickable merchant table links", () => {
  assert.equal(editorial.travel.length, 11);

  for (const guide of editorial.travel) {
    const items = getAffiliatesForPage("travel", guide.slug);
    assert.ok(items.length >= 4, `expected >= 4 offers for travel/${guide.slug}`);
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
      assertValidAffiliateHref(item);
    }

    let linkedMerchantRows = 0;
    for (const section of guide.sections) {
      if (!section.table) continue;
      for (const [firstCell] of section.table.rows) {
        const tableLink = getTravelMerchantLink(guide.slug, firstCell);
        if (["Klook", "Trip.com", "KKday", "GetYourGuide", "Airalo"].includes(firstCell)) {
          assert.ok(
            tableLink,
            `expected table affiliate link for ${firstCell} in ${guide.slug}`,
          );
          assertValidAffiliateHref(tableLink);
          linkedMerchantRows += 1;
        } else {
          assert.equal(
            tableLink,
            null,
            `non-merchant row "${firstCell}" in ${guide.slug} should not link`,
          );
        }
      }
    }
    assert.equal(
      linkedMerchantRows,
      4,
      `expected 4 linked merchant rows in ${guide.slug} comparison table`,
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
    assertValidAffiliateHref(link);
    const targetUrl = assertValidHttpsUrl(new URL(link.href).searchParams.get("u"));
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
    assertValidAffiliateHref(link);
    const targetUrl = assertValidHttpsUrl(new URL(link.href).searchParams.get("u"));
    assert.equal(targetUrl.hostname, "tw.trip.com");
    assert.equal(targetUrl.pathname, "/hotels/list");
  }
});

test("all 51 posts generate valid, non-duplicate affiliate offers with zero broken URLs", () => {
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
      assertValidAffiliateHref(item, {
        allowDirectKlookShort: post.slug === "taipei-coffee-festival-top-10",
      });
    }
  }
});

test("Three cross-strait launch guides materialize Trip.com and Klook CTAs in both zh-Hant and English storefronts", () => {
  for (const slug of [
    "shanghai-bib-gourmand",
    "shanghai-streets-disney",
    "taipei-traditional-breakfast",
  ]) {
    const zhItems = getAffiliatesForPage("travel", slug, { locale: "zh-Hant" });
    const enItems = getAffiliatesForPage("travel", slug, { locale: "en" });
    assert.ok(zhItems.length >= 4, `expected >= 4 zh-Hant CTAs for ${slug}`);
    assert.equal(enItems.length, zhItems.length);

    const zhTrip = zhItems.find((item) => item.merchant === "tripcom");
    const enTrip = enItems.find((item) => item.merchant === "tripcom");
    assert.ok(zhTrip && enTrip);
    assertValidAffiliateHref(zhTrip);
    assertValidAffiliateHref(enTrip);
    assert.equal(new URL(new URL(zhTrip.href).searchParams.get("u")).hostname, "tw.trip.com");
    assert.equal(new URL(new URL(enTrip.href).searchParams.get("u")).hostname, "www.trip.com");
    assert.match(enTrip.label, /^Trip\.com — /);

    const enFallbackTrip = getAffiliatesForPage("travel", slug, {
      locale: "en",
      tripcomActive: false,
    }).find((item) => item.merchant === "tripcom");
    assert.ok(enFallbackTrip);
    assert.equal(new URL(enFallbackTrip.href).hostname, "www.trip.com");

    const enTableTrip = getTravelMerchantLink(slug, "Trip.com", { locale: "en" });
    assert.ok(enTableTrip);
    assertValidAffiliateHref(enTableTrip);
    assert.equal(new URL(new URL(enTableTrip.href).searchParams.get("u")).hostname, "www.trip.com");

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

  const enActiveTrip = getAffiliatesForPage("travel", "shanghai-streets-disney", {
    locale: "en",
    tripcomActive: true,
  }).find((item) => item.merchant === "tripcom");
  assert.ok(enActiveTrip);
  assert.equal(
    new URL(enActiveTrip.href).searchParams.get("u"),
    "https://www.trip.com/hotels/list?city=2",
  );
  assert.equal(
    localizeAffiliateTargetUrl("https://www.kkday.com/zh-tw/city/shanghai", "en"),
    "https://www.kkday.com/en/city/shanghai",
  );
});
