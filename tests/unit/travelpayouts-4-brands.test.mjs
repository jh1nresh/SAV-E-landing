import assert from "node:assert/strict";
import test from "node:test";
import {
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_PROGRAMS,
  TRAVELPAYOUTS_TRS,
  buildTravelpayoutsLink,
  getActiveMerchants,
  getAffiliatesForPage,
  getExploreAffiliatesForCity,
  getExploreTopAffiliatesForCity,
  getTravelMerchantLink,
  normalizeAffiliateUrlForWeb,
  resolveAffiliateParagraphLink,
  resolveExploreAffiliateBucket,
} from "../../lib/affiliates-core.mjs";
import { normalizeAffiliateClick } from "../../lib/affiliate-clicks.mjs";
import { auditTravelContentJson } from "../../scripts/check-seo-affiliate-guards.mjs";

const NEW_BRANDS = {
  tiqets: {
    id: "2074",
    label: "Tiqets",
    sampleUrl: "https://www.tiqets.com/en/paris-attractions-c66746/",
    shortUrl: "https://tiqets.tpx.lu/abc123",
  },
  gocity: {
    id: "1942",
    label: "Go City",
    sampleUrl: "https://gocity.com/en/london",
    shortUrl: "https://gocity.tpx.lu/xyz456",
  },
  radicalstorage: {
    id: "5867",
    label: "Radical Storage",
    sampleUrl: "https://radicalstorage.com/luggage-storage/taipei",
    shortUrl: "https://radicalstorage.tpx.lu/bag789",
  },
  welcomepickups: {
    id: "8919",
    label: "Welcome Pickups",
    sampleUrl: "https://www.welcomepickups.com/tokyo/airport-transfer-book/",
    shortUrl: "https://welcomepickups.tpx.lu/car001",
  },
};

const ALL_LOCALES = ["zh-Hant", "en", "zh-Hans", "ja", "ko"];
const PLATFORM_FIRST_RE =
  /^(Klook|Trip\.com|KKday|Airalo|Agoda|GetYourGuide|Tiqets|Go City|Radical Storage|Welcome Pickups)\b/i;

function assertValidTpLink(href, expectedProgramId, expectedSubId) {
  const url = new URL(href);
  assert.equal(url.origin + url.pathname, "https://tp.media/r", `expected tp.media/r, got ${href}`);
  assert.equal(url.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
  assert.equal(url.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
  assert.equal(url.searchParams.get("p"), expectedProgramId);
  if (expectedSubId) {
    assert.equal(
      url.searchParams.get("sub_id"),
      expectedSubId.replace(/[^a-zA-Z0-9_-]/g, "_"),
    );
  }
  const target = url.searchParams.get("u");
  assert.ok(target, `missing u param in ${href}`);
  const parsedTarget = new URL(target);
  assert.equal(parsedTarget.protocol, "https:");
  return parsedTarget;
}

test("4 unlocked Travelpayouts brands are active with verified program IDs while unsubscribed programs stay inactive", () => {
  const activeMerchants = getActiveMerchants();
  for (const [merchant, meta] of Object.entries(NEW_BRANDS)) {
    assert.deepEqual(
      TRAVELPAYOUTS_PROGRAMS[merchant],
      { id: meta.id, active: true, directFallback: false },
      `unexpected TRAVELPAYOUTS_PROGRAMS config for ${merchant}`,
    );
    assert.ok(activeMerchants.includes(merchant), `${merchant} missing from getActiveMerchants()`);

    const built = buildTravelpayoutsLink({
      programId: meta.id,
      targetUrl: meta.sampleUrl,
      subId: `unit_${merchant}_check`,
    });
    const dest = assertValidTpLink(built, meta.id, `unit_${merchant}_check`);
    assert.equal(dest.href, meta.sampleUrl);
  }

  for (const inactive of ["tripcom", "getyourguide", "agoda"]) {
    assert.equal(TRAVELPAYOUTS_PROGRAMS[inactive].active, false, `${inactive} must stay inactive`);
    assert.equal(activeMerchants.includes(inactive), false);
  }
});

test("resolveAffiliateParagraphLink wraps raw URLs, recognizes *.tpx.lu shorteners, rewrites threads_* sub-IDs, and is idempotent", () => {
  for (const [merchant, meta] of Object.entries(NEW_BRANDS)) {
    const wrapped = resolveAffiliateParagraphLink(meta.sampleUrl, {
      slug: "eu-guide",
      index: 2,
      locale: "en",
    });
    assert.ok(wrapped, `expected ${merchant} raw URL to resolve`);
    assert.equal(wrapped.isAffiliate, true);
    assert.equal(wrapped.merchant, merchant);
    assert.equal(wrapped.subId, "web_eu-guide_p2");
    assertValidTpLink(wrapped.href, meta.id, "web_eu-guide_p2");

    // Idempotency: wrapping an already-wrapped tp.media link returns identical output
    const secondPass = resolveAffiliateParagraphLink(wrapped.href, {
      slug: "eu-guide",
      index: 2,
      locale: "en",
    });
    assert.deepEqual(secondPass, wrapped, `${merchant} wrapping must be idempotent`);

    // normalizeAffiliateUrlForWeb mirrors resolveAffiliateParagraphLink
    assert.equal(
      normalizeAffiliateUrlForWeb(meta.sampleUrl, { slug: "eu-guide", index: 2, locale: "en" }),
      wrapped.href,
    );

    // Rewrites threads_* sub_id on tp.media links
    const threadsHref = buildTravelpayoutsLink({
      programId: meta.id,
      targetUrl: meta.sampleUrl,
      subId: `threads_${merchant}_01`,
    });
    const fixed = resolveAffiliateParagraphLink(threadsHref, {
      slug: "eu-guide",
      index: 5,
    });
    assert.ok(fixed);
    assert.equal(fixed.merchant, merchant);
    assert.equal(fixed.subId, "web_eu-guide_p5");
    assertValidTpLink(fixed.href, meta.id, "web_eu-guide_p5");

    // *.tpx.lu shortener recognized without double-wrapping
    const shortResolved = resolveAffiliateParagraphLink(meta.shortUrl, {
      slug: "eu-guide",
      index: 3,
    });
    assert.ok(shortResolved, `expected ${meta.shortUrl} to resolve`);
    assert.equal(shortResolved.merchant, merchant);
    assert.equal(shortResolved.href, meta.shortUrl);
  }
});

test("Western/EU/US travel guides promote Tiqets + Go City + Welcome Pickups, replace dead GetYourGuide, and localize across all 5 locales", () => {
  const westernGuides = [
    { slug: "paris-eiffel-tower-tickets", expectedPrimary: "tiqets" },
    { slug: "paris-le-marais-vs-canal-saint-martin-food", expectedPrimary: "tiqets" },
    { slug: "london-borough-vs-maltby-street-market", expectedPrimary: "gocity" },
    { slug: "rome-trastevere-vs-testaccio-food", expectedPrimary: "tiqets" },
    { slug: "barcelona-boqueria-vs-santa-caterina-sant-antoni", expectedPrimary: "tiqets" },
    { slug: "nyc-flushing-vs-manhattan-chinatown-food-crawl", expectedPrimary: "gocity" },
  ];

  for (const { slug, expectedPrimary } of westernGuides) {
    for (const locale of ALL_LOCALES) {
      const items = getAffiliatesForPage("travel", slug, { locale });
      assert.equal(items[0].merchant, expectedPrimary, `${slug} (${locale}) primary mismatch`);
      assert.equal(items[0].primary, true);
      assert.equal(
        items.some((item) => item.merchant === "getyourguide"),
        false,
        `${slug} must never emit inactive getyourguide`,
      );

      for (const requiredMerchant of ["tiqets", "gocity", "welcomepickups", "tripcom", "airalo"]) {
        const offer = items.find((item) => item.merchant === requiredMerchant);
        assert.ok(offer, `${slug} (${locale}) missing ${requiredMerchant}`);
        assert.equal(
          PLATFORM_FIRST_RE.test(offer.label.trim()),
          false,
          `${slug} (${locale}) platform-first label: "${offer.label}"`,
        );
        assert.ok(
          offer.ctaText && offer.ctaText.trim().length >= 2 && offer.ctaText.trim().length <= 28,
          `${slug} (${locale}) invalid ctaText for ${requiredMerchant}: "${offer.ctaText}"`,
        );
        if (requiredMerchant in NEW_BRANDS) {
          assert.equal(offer.merchantLabel, NEW_BRANDS[requiredMerchant].label);
          assertValidTpLink(offer.href, NEW_BRANDS[requiredMerchant].id, offer.subId);
        }
      }
    }

    // Comparison table cells resolve both new brands and existing Klook/KKday/Trip.com rows
    for (const [cell, merchant] of [
      ["Tiqets", "tiqets"],
      ["Go City", "gocity"],
      ["Welcome Pickups", "welcomepickups"],
    ]) {
      const link = getTravelMerchantLink(slug, cell, { locale: "en" });
      assert.ok(link, `expected table link for ${cell} on ${slug}`);
      assert.equal(link.merchant, merchant);
      assert.equal(link.merchantLabel, NEW_BRANDS[merchant].label);
      assertValidTpLink(link.href, NEW_BRANDS[merchant].id, `travel_${slug}_table_${merchant}`);
    }
    assert.ok(getTravelMerchantLink(slug, "Klook"));
    assert.ok(getTravelMerchantLink(slug, "KKday"));
    assert.ok(getTravelMerchantLink(slug, "Trip.com"));
    assert.equal(getTravelMerchantLink(slug, "GetYourGuide"), null);
  }
});

test("Radical Storage (p=5867, 10%) is wired on major Taipei/Shanghai transit metro hubs and Shanghai/JP/EU explore buckets", () => {
  const taipeiHubs = [
    "taipei-main-station",
    "ximen",
    "zhongshan",
    "shilin",
    "taipei-101-world-trade-center",
    "dongmen",
  ];

  for (const slug of taipeiHubs) {
    for (const locale of ALL_LOCALES) {
      const items = getAffiliatesForPage("metro", slug, { locale });
      const luggage = items.find((item) => item.merchant === "radicalstorage");
      assert.ok(luggage, `expected Radical Storage on metro/${slug} (${locale})`);
      assert.equal(luggage.merchantLabel, "Radical Storage");
      assert.equal(PLATFORM_FIRST_RE.test(luggage.label.trim()), false);
      assert.ok(luggage.ctaText && luggage.ctaText.trim().length >= 2 && luggage.ctaText.trim().length <= 28);
      const dest = assertValidTpLink(luggage.href, "5867", `metro_${slug}_radicalstorage`);
      assert.equal(dest.hostname, "radicalstorage.com");
      assert.equal(dest.pathname, "/luggage-storage/taipei");
    }
  }

  // Non-hub residential Taipei station stays lean without Radical Storage
  assert.equal(
    getAffiliatesForPage("metro", "shuanglian", { locale: "zh-Hant" }).some(
      (item) => item.merchant === "radicalstorage",
    ),
    false,
  );

  // Shanghai metro hubs get Radical Storage too
  const shanghaiMetro = getAffiliatesForPage("metro", "shanghai-yuyuan", { locale: "en" });
  const shanghaiLuggage = shanghaiMetro.find((item) => item.merchant === "radicalstorage");
  assert.ok(shanghaiLuggage, "expected Radical Storage on Shanghai metro hub");
  assertValidTpLink(shanghaiLuggage.href, "5867", "metro_shanghai-yuyuan_radicalstorage");

  // Explore buckets: Shanghai, Japan (e.g. kyoto/japan), and EU buckets carry Radical Storage
  for (const city of ["shanghai", "japan", "kyoto", "eu", "europe", "paris", "london", "rome", "barcelona"]) {
    const items = getExploreAffiliatesForCity(city, { locale: "en" });
    const luggage = items.find((item) => item.merchant === "radicalstorage");
    assert.ok(luggage, `expected Radical Storage on explore/${city}`);
    assertValidTpLink(luggage.href, "5867", `explore_${city}_radicalstorage`);
  }
});

test("Welcome Pickups (p=8919, 8–9%) is wired on Fukuoka airport guide and international city explore buckets", () => {
  for (const locale of ALL_LOCALES) {
    const items = getAffiliatesForPage("travel", "fukuoka-airport-to-hakata", { locale });
    const transfer = items.find((item) => item.merchant === "welcomepickups");
    assert.ok(transfer, `expected Welcome Pickups on fukuoka-airport-to-hakata (${locale})`);
    assert.equal(transfer.merchantLabel, "Welcome Pickups");
    assert.equal(PLATFORM_FIRST_RE.test(transfer.label.trim()), false);
    const dest = assertValidTpLink(transfer.href, "8919", "travel_fukuoka-airport-to-hakata_welcomepickups");
    assert.equal(dest.hostname, "www.welcomepickups.com");
    assert.match(dest.pathname, /^\/fukuoka\//);
  }

  const intlCities = [
    "tokyo",
    "osaka",
    "seoul",
    "bangkok",
    "paris",
    "london",
    "rome",
    "barcelona",
    "new_york",
    "nyc",
  ];
  for (const city of intlCities) {
    for (const locale of ALL_LOCALES) {
      const items = getExploreAffiliatesForCity(city, { locale });
      const transfer = items.find((item) => item.merchant === "welcomepickups");
      assert.ok(transfer, `expected Welcome Pickups on explore/${city} (${locale})`);
      assert.equal(transfer.merchantLabel, "Welcome Pickups");
      assert.equal(PLATFORM_FIRST_RE.test(transfer.label.trim()), false);
      assert.ok(transfer.ctaText && transfer.ctaText.trim().length >= 2 && transfer.ctaText.trim().length <= 28);
      assertValidTpLink(transfer.href, "8919", `explore_${city}_welcomepickups`);
    }
  }

  // Bucket aliases, registered new_york mapping, and destination-neutral US fallback
  assert.equal(resolveExploreAffiliateBucket("us"), "usa");
  assert.equal(resolveExploreAffiliateBucket("europe"), "eu");
  assert.equal(resolveExploreAffiliateBucket("new_york"), "new_york");
  assert.equal(resolveExploreAffiliateBucket("nyc"), "new_york");

  for (const nyCity of ["new_york", "nyc"]) {
    const nyItems = getExploreAffiliatesForCity(nyCity, { locale: "en" });
    const gocity = nyItems.find((i) => i.merchant === "gocity");
    const tiqets = nyItems.find((i) => i.merchant === "tiqets");
    const pickup = nyItems.find((i) => i.merchant === "welcomepickups");
    assert.ok(gocity && tiqets && pickup, `expected dedicated NYC offers on explore/${nyCity}`);
    assert.equal(assertValidTpLink(gocity.href, "1942", `explore_${nyCity}_gocity`).pathname, "/en/new-york");
    assert.match(assertValidTpLink(tiqets.href, "2074", `explore_${nyCity}_tiqets`).pathname, /new-york-attractions/);
    assert.match(assertValidTpLink(pickup.href, "8919", `explore_${nyCity}_welcomepickups`).pathname, /^\/new-york\//);
  }

  for (const usCity of ["los_angeles", "san_francisco", "chicago", "usa"]) {
    assert.equal(resolveExploreAffiliateBucket(usCity), "usa");
    const usItems = getExploreAffiliatesForCity(usCity, { locale: "en" });
    const gocity = usItems.find((i) => i.merchant === "gocity");
    assert.ok(gocity, `expected Go City offer on explore/${usCity}`);
    const dest = assertValidTpLink(gocity.href, "1942", `explore_${usCity}_gocity`);
    assert.equal(dest.pathname, "/en/destinations", `US fallback for ${usCity} must stay destination-neutral`);
  }

  for (const city of ["paris", "london", "rome", "barcelona", "new_york", "nyc", "eu", "usa"]) {
    const items = getExploreAffiliatesForCity(city, { locale: "en" });
    const top = getExploreTopAffiliatesForCity(city, { locale: "en" });
    assert.equal(top.length, 2, `expected 2 top offers for explore/${city}`);
    assert.equal(top[0].primary, true);
    const allSubIds = [...items, ...top].map((i) => i.subId);
    assert.equal(new Set(allSubIds).size, allSubIds.length, `overlapping subIds on explore/${city}`);
  }
});

test("click telemetry accepts all 4 new brands and SEO affiliate guard flags raw unwrapped URLs", () => {
  const fixedNow = Date.parse("2026-12-16T00:00:00.000Z");
  for (const [merchant, meta] of Object.entries(NEW_BRANDS)) {
    const tpHref = buildTravelpayoutsLink({
      programId: meta.id,
      targetUrl: meta.sampleUrl,
      subId: `explore_paris_${merchant}`,
    });
    for (const href of [tpHref, meta.shortUrl, meta.sampleUrl]) {
      const row = normalizeAffiliateClick(
        {
          sub_id: `explore_paris_${merchant}`,
          merchant,
          surface: "explore",
          slug: "paris",
          variant: "card",
          position: 0,
          label: "Mobile Tickets",
          locale: "en",
          href,
          page: "/explore/paris",
          ts: fixedNow,
        },
        { country: "US", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
        () => fixedNow,
      );
      assert.ok(row, `normalizeAffiliateClick rejected ${merchant} (${href})`);
      assert.equal(row.merchant, merchant);
    }

    const errors = auditTravelContentJson(
      { places: [{ ticketHref: meta.sampleUrl }] },
      "content/travel/synthetic.json",
    );
    assert.ok(
      errors.some((e) => e.includes("raw unwrapped affiliate URL")),
      `SEO guard failed to catch raw unwrapped ${merchant} URL: ${meta.sampleUrl}`,
    );
  }
});
