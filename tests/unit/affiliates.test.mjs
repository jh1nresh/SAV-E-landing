import assert from "node:assert/strict";
import test from "node:test";
import {
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_PROGRAMS,
  TRAVELPAYOUTS_TRS,
  buildTravelpayoutsLink,
  getAffiliatesForPage,
  hasCustomPostAffiliates,
  localizeAffiliateTargetUrl,
} from "../../lib/affiliates-core.mjs";

function assertValidHttpsUrl(href) {
  const url = new URL(href);
  assert.equal(url.protocol, "https:");
  assert.ok(url.hostname.length > 0);
  return url;
}

test("Shanghai and Taipei travel guides materialize Trip.com booking CTAs with direct Trip.com URLs by default", () => {
  for (const slug of ["shanghai-benbang", "shanghai-wukang-walk"]) {
    const items = getAffiliatesForPage("travel", slug);
    const tripcom = items.find((item) => item.merchant === "tripcom");
    assert.ok(tripcom, `expected tripcom CTA on travel/${slug}`);
    assert.equal(tripcom.merchantLabel, "Trip.com");
    assert.equal(tripcom.subId, `travel_${slug}_tripcom`);
    const url = assertValidHttpsUrl(tripcom.href);
    assert.equal(url.hostname, "tw.trip.com");
    assert.equal(url.pathname, "/hotels/list");
    assert.equal(url.searchParams.get("city"), "2");
  }

  const taipeiItems = getAffiliatesForPage("travel", "taipei-zoo-penguin-walk");
  const taipeiTripcom = taipeiItems.find((item) => item.merchant === "tripcom");
  assert.ok(taipeiTripcom, "expected tripcom CTA on travel/taipei-zoo-penguin-walk");
  const taipeiUrl = assertValidHttpsUrl(taipeiTripcom.href);
  assert.equal(taipeiUrl.hostname, "tw.trip.com");
  assert.equal(taipeiUrl.searchParams.get("city"), "617");
});

test("Shanghai and Taipei metro, post, and organizing guide surfaces materialize Trip.com CTAs", () => {
  const shanghaiMetro = getAffiliatesForPage("metro", "shanghai-yuyuan");
  const shanghaiMetroTripcom = shanghaiMetro.find((item) => item.merchant === "tripcom");
  assert.ok(shanghaiMetroTripcom, "expected tripcom CTA on Shanghai metro station");
  assert.equal(shanghaiMetroTripcom.href, "https://tw.trip.com/hotels/list?city=2");

  const taipeiMetro = getAffiliatesForPage("metro", "shuanglian");
  const taipeiMetroTripcom = taipeiMetro.find((item) => item.merchant === "tripcom");
  assert.ok(taipeiMetroTripcom, "expected tripcom CTA on Taipei metro station");
  assert.equal(taipeiMetroTripcom.href, "https://tw.trip.com/hotels/list?city=617");

  const shanghaiPost = getAffiliatesForPage("post", "shanghai-food-roundup");
  assert.ok(
    shanghaiPost.some(
      (item) => item.merchant === "tripcom" && item.href === "https://tw.trip.com/hotels/list?city=2",
    ),
  );

  const taipeiPost = getAffiliatesForPage("post", "taipei-hot-pot-top-10");
  assert.ok(
    taipeiPost.some(
      (item) => item.merchant === "tripcom" && item.href === "https://tw.trip.com/hotels/list?city=617",
    ),
  );

  const guideItems = getAffiliatesForPage("guide", "instagram-restaurants-to-map");
  const guideTripcom = guideItems.find((item) => item.merchant === "tripcom");
  assert.ok(guideTripcom, "expected tripcom CTA on organizing guide");
  assert.equal(guideTripcom.href, "https://tw.trip.com/");
});

test("Trip.com seeds switch cleanly to Travelpayouts tp.media redirect when campaign is active", () => {
  const items = getAffiliatesForPage("travel", "shanghai-benbang", { tripcomActive: true });
  const tripcom = items.find((item) => item.merchant === "tripcom");
  assert.ok(tripcom);

  const expected = buildTravelpayoutsLink({
    programId: TRAVELPAYOUTS_PROGRAMS.tripcom.id,
    targetUrl: "https://tw.trip.com/hotels/list?city=2",
    subId: "travel_shanghai-benbang_tripcom",
  });
  assert.equal(tripcom.href, expected);

  const parsed = assertValidHttpsUrl(tripcom.href);
  assert.equal(parsed.hostname, "tp.media");
  assert.equal(parsed.pathname, "/r");
  assert.equal(parsed.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
  assert.equal(parsed.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
  assert.equal(parsed.searchParams.get("p"), "3778");
  assert.equal(parsed.searchParams.get("sub_id"), "travel_shanghai-benbang_tripcom");
  assert.equal(parsed.searchParams.get("u"), "https://tw.trip.com/hotels/list?city=2");
});

test("NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE=true enables tp.media links and non-fallback inactive merchants stay hidden", () => {
  const prev = process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE;
  try {
    process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE = "true";
    const items = getAffiliatesForPage("metro", "shanghai-yuyuan");
    const tripcom = items.find((item) => item.merchant === "tripcom");
    assert.ok(tripcom);
    assert.match(tripcom.href, /^https:\/\/tp\.media\/r\?/);
    assert.equal(items.some((item) => item.merchant === "agoda" || item.merchant === "getyourguide"), false);
  } finally {
    if (prev === undefined) {
      delete process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE;
    } else {
      process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE = prev;
    }
  }

  assert.equal(hasCustomPostAffiliates("taipei-coffee-festival-top-10"), true);
  const custom = getAffiliatesForPage("post", "taipei-coffee-festival-top-10");
  assert.equal(custom.length, 1);
  assert.equal(custom[0].href, "https://klook.tpx.lu/jyRTO0sf");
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
    assert.equal(new URL(zhTrip.href).hostname, "tw.trip.com");
    assert.equal(new URL(enTrip.href).hostname, "www.trip.com");
    assert.match(enTrip.label, /^Trip\.com — /);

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
