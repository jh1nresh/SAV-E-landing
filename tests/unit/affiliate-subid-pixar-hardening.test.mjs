import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  KNOWN_TPX_SHORTLINK_TARGETS,
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_PROGRAMS,
  TRAVELPAYOUTS_TRS,
  TRIPCOM_ALLIANCE_ID,
  TRIPCOM_SID,
  normalizeAffiliateUrlForWeb,
  resolveAffiliateParagraphLink,
  resolveKnownTpxShortlinkTarget,
} from "../../lib/affiliates-url.mjs";
import {
  getAffiliatesForPage,
  getTravelMerchantLink,
} from "../../lib/affiliates-core.mjs";
import {
  isBotUserAgent,
  isSuspiciousClickHeaders,
} from "../../lib/affiliate-clicks.mjs";
import {
  auditTravelContentJson,
  checkAffiliateLinkRelAttributes,
  checkKlookPrimaryExclusions,
  checkTravelContentAffiliates,
  findKlookPrimaryExclusionsInSource,
} from "../../scripts/check-seo-affiliate-guards.mjs";

const REPO_ROOT = resolve(".");

test("Parameterized: raw merchant URLs wrap into deterministic SubIDs across all active Travelpayouts programs and Trip.com", () => {
  const cases = [
    ["klook", "https://www.klook.com/zh-TW/activity/228488-mundo-pixar-experience/", "en", "4110", "/en-US/activity/228488-mundo-pixar-experience/"],
    ["kkday", "https://www.kkday.com/zh-tw/product/12345", "en", "9074", "/en/product/12345"],
    ["airalo", "https://www.airalo.com/taiwan-esim", "zh-Hant", "8310", "/taiwan-esim"],
    ["tiqets", "https://www.tiqets.com/en/paris-attractions-c66746/", "en", "2074", "/en/paris-attractions-c66746/"],
    ["gocity", "https://gocity.com/en/london", "en", "1942", "/en/london"],
    ["radicalstorage", "https://radicalstorage.com/luggage-storage/taipei", "en", "5867", "/luggage-storage/taipei"],
    ["welcomepickups", "https://www.welcomepickups.com/fukuoka/airport-transfer-book/", "en", "8919", "/fukuoka/airport-transfer-book/"],
  ];

  for (const [merchant, rawUrl, locale, programId, expectedPath] of cases) {
    const resolved = resolveAffiliateParagraphLink(rawUrl, {
      slug: "kaohsiung_mundo_pixar",
      slot: "ticket_top",
      locale,
    });
    assert.ok(resolved, `expected ${merchant} URL to resolve`);
    assert.equal(resolved.isAffiliate, true);
    assert.equal(resolved.merchant, merchant);
    assert.equal(resolved.subId, "web_kaohsiung_mundo_pixar_ticket_top");

    const tp = new URL(resolved.href);
    assert.equal(tp.origin + tp.pathname, "https://tp.media/r");
    assert.equal(tp.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
    assert.equal(tp.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
    assert.equal(tp.searchParams.get("p"), programId);
    assert.equal(tp.searchParams.get("sub_id"), "web_kaohsiung_mundo_pixar_ticket_top");
    assert.ok((tp.searchParams.get("u") ?? "").includes(expectedPath));

    // Idempotency property
    assert.deepEqual(
      resolveAffiliateParagraphLink(resolved.href, {
        slug: "kaohsiung_mundo_pixar",
        slot: "ticket_top",
        locale,
      }),
      resolved,
    );
  }

  // Trip.com direct decoration with deterministic trip_sub1
  const trip = resolveAffiliateParagraphLink(
    "https://tw.trip.com/hotels/list?city=619&locale=zh-TW",
    { slug: "kaohsiung_mundo_pixar", slot: "hotel_tripcom", locale: "en" },
  );
  assert.ok(trip);
  assert.equal(trip.merchant, "tripcom");
  assert.equal(trip.subId, "web_kaohsiung_mundo_pixar_hotel_tripcom");
  const tripUrl = new URL(trip.href);
  assert.equal(tripUrl.hostname, "www.trip.com");
  assert.equal(tripUrl.searchParams.get("locale"), "en-US");
  assert.equal(tripUrl.searchParams.get("Allianceid"), TRIPCOM_ALLIANCE_ID);
  assert.equal(tripUrl.searchParams.get("SID"), TRIPCOM_SID);
  assert.equal(tripUrl.searchParams.get("trip_sub1"), "web_kaohsiung_mundo_pixar_hotel_tripcom");
});

test("Property: tp.media/r with empty sub_id, missing p=, or threads_* sub_id is repaired deterministically", () => {
  const dirtyInputs = [
    "https://tp.media/r?marker=810133&trs=605221&p=4110&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F228488-mundo-pixar-experience%2F",
    "https://tp.media/r?marker=810133&trs=605221&p=4110&sub_id=&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F228488-mundo-pixar-experience%2F",
    "https://tp.media/r?marker=810133&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F228488-mundo-pixar-experience%2F",
    "https://tp.media/r?marker=810133&trs=605221&p=4110&sub_id=threads_pixar_01&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F228488-mundo-pixar-experience%2F",
    "https://tp.media/r?marker=810133&trs=605221&p=4110&SUB_ID=THREADS_UPPER&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F228488-mundo-pixar-experience%2F",
  ];

  for (const href of dirtyInputs) {
    const resolved = resolveAffiliateParagraphLink(href, {
      slug: "kaohsiung_mundo_pixar",
      slot: "ticket_body",
      locale: "zh-Hant",
    });
    assert.ok(resolved);
    assert.equal(resolved.merchant, "klook");
    assert.equal(resolved.subId, "web_kaohsiung_mundo_pixar_ticket_body");
    const parsed = new URL(resolved.href);
    assert.equal(parsed.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
    assert.equal(parsed.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
    assert.equal(parsed.searchParams.get("p"), TRAVELPAYOUTS_PROGRAMS.klook.id);
    assert.equal(parsed.searchParams.get("sub_id"), "web_kaohsiung_mundo_pixar_ticket_body");
    assert.equal(/^threads_/i.test(parsed.searchParams.get("sub_id") ?? ""), false);
  }
});

test("All 8 verified *.tpx.lu shortlinks canonicalize to tp.media/r with deterministic sub_id; zero *.tpx.lu remain in content/lib", () => {
  const entries = Object.entries(KNOWN_TPX_SHORTLINK_TARGETS);
  assert.equal(entries.length, 8);

  for (const [shortUrl, expectedTarget] of entries) {
    assert.equal(resolveKnownTpxShortlinkTarget(shortUrl), expectedTarget);
    const resolved = resolveAffiliateParagraphLink(shortUrl, {
      slug: "kaohsiung_mundo_pixar",
      slot: "ticket_body",
      locale: "en",
    });
    assert.ok(resolved);
    assert.equal(resolved.merchant, "klook");
    assert.equal(resolved.subId, "web_kaohsiung_mundo_pixar_ticket_body");
    const tp = new URL(resolved.href);
    assert.equal(tp.origin + tp.pathname, "https://tp.media/r");
    assert.equal(tp.searchParams.get("p"), "4110");
    assert.equal(tp.searchParams.get("sub_id"), "web_kaohsiung_mundo_pixar_ticket_body");
    assert.equal(
      tp.searchParams.get("u"),
      expectedTarget.replace("/zh-TW/", "/en-US/"),
    );
    assert.equal(
      normalizeAffiliateUrlForWeb(shortUrl, {
        slug: "kaohsiung_mundo_pixar",
        slot: "ticket_body",
        locale: "en",
      }),
      resolved.href,
    );
  }

  // Unknown shortlink is recognized without fabricating a destination URL
  assert.equal(resolveKnownTpxShortlinkTarget("https://klook.tpx.lu/UNKNOWN1"), null);
  const unknown = resolveAffiliateParagraphLink("https://klook.tpx.lu/UNKNOWN1", {
    slug: "sample",
    index: 1,
  });
  assert.ok(unknown);
  assert.equal(unknown.merchant, "klook");
  assert.equal(unknown.href, "https://klook.tpx.lu/UNKNOWN1");

  // Zero *.tpx.lu links remain in repo content/travel/*.json, lib/affiliates-core.mjs, or built lib/editorial.public.json
  assert.deepEqual(checkTravelContentAffiliates(REPO_ROOT), []);
  assert.deepEqual(checkKlookPrimaryExclusions(REPO_ROOT), []);
  const editorialRaw = readFileSync(resolve(REPO_ROOT, "lib/editorial.public.json"), "utf8");
  assert.equal(/\.tpx\.lu\//i.test(editorialRaw), false, "lib/editorial.public.json must contain zero *.tpx.lu links");
});

test("kaohsiung-mundo-pixar conversion order puts Suzuka first and the excluded ticket last with distinct placement SubIDs", () => {
  for (const locale of ["zh-Hant", "zh-Hans", "en", "ja", "ko"]) {
    const topItems = getAffiliatesForPage("travel", "kaohsiung-mundo-pixar", {
      locale,
      subIdPrefix: "top",
    });
    const bottomItems = getAffiliatesForPage("travel", "kaohsiung-mundo-pixar", {
      locale,
      subIdPrefix: "bottom",
    });

    assert.equal(topItems.length, 5);
    assert.equal(topItems[0].primary, true);
    assert.equal(topItems[0].merchant, "klook");
    assert.equal(topItems[0].subId, "top_travel_kaohsiung-mundo-pixar_klook_suzuka");
    assert.match(
      new URL(topItems[0].href).searchParams.get("u") ?? "",
      /\/activity\/8302-suzuka-circuit-park-ticket-kaohsiung\/$/,
    );

    assert.equal(topItems[1].merchant, "tripcom");
    assert.equal(topItems[1].primary, undefined);
    assert.equal(topItems[1].subId, "top_travel_kaohsiung-mundo-pixar_tripcom_hotel_tripcom");
    assert.equal(new URL(topItems[1].href).searchParams.get("city"), "619");
    assert.equal(
      new URL(topItems[1].href).searchParams.get("trip_sub1"),
      "top_travel_kaohsiung-mundo-pixar_tripcom_hotel_tripcom",
    );

    assert.deepEqual(
      topItems.slice(2).map((i) => i.subId),
      [
        "top_travel_kaohsiung-mundo-pixar_klook_eda",
        "top_travel_kaohsiung-mundo-pixar_airalo_esim",
        "top_travel_kaohsiung-mundo-pixar_klook_ticket_top",
      ],
    );

    // Bottom placement carries distinct SubIDs from top placement
    assert.equal(bottomItems[0].subId, "bottom_travel_kaohsiung-mundo-pixar_klook_suzuka");
    for (const items of [topItems, bottomItems]) {
      assert.equal(items.filter(item => item.primary).length, 1);
      assert.equal(items[0].primary, true);
      assert.match(new URL(items.at(-1).href).searchParams.get("u"), /228488-mundo-pixar/);
    }
    assert.equal(bottomItems.at(-1).subId, "bottom_travel_kaohsiung-mundo-pixar_klook_ticket_top");
    assert.notEqual(topItems[0].subId, bottomItems[0].subId);
    assert.notEqual(topItems[1].subId, bottomItems[1].subId);

    // Table Klook link also points to Mundo Pixar ticket with distinct table SubID
    const tableKlook = getTravelMerchantLink("kaohsiung-mundo-pixar", "Klook", { locale });
    assert.ok(tableKlook);
    assert.equal(tableKlook.subId, "travel_kaohsiung-mundo-pixar_table_klook");
    assert.match(
      new URL(tableKlook.href).searchParams.get("u") ?? "",
      /\/activity\/228488-mundo-pixar-experience\/$/,
    );
  }

  // Check content/travel/kaohsiung-mundo-pixar.json place card order + distinct SubIDs across all placements
  const pixarJson = JSON.parse(
    readFileSync(resolve(REPO_ROOT, "content/travel/kaohsiung-mundo-pixar.json"), "utf8"),
  );
  assert.match(pixarJson.places[0].name, /皮克斯/);
  assert.match(pixarJson.places[1].name, /飯店/);
  const placeTicketSub = new URL(pixarJson.places[0].ticketHref).searchParams.get("sub_id");
  const bodyTicketLink = pixarJson.sections
    .flatMap((s) => s.paragraphs)
    .flatMap((p) => p.links ?? [])
    .find((l) => l.href.includes("228488-mundo-pixar-experience"));
  assert.ok(bodyTicketLink, "expected body Mundo Pixar ticket link");
  const bodyTicketSub = new URL(bodyTicketLink.href).searchParams.get("sub_id");

  const allPixarTicketSubIds = [
    "top_travel_kaohsiung-mundo-pixar_klook_ticket_top",
    placeTicketSub,
    bodyTicketSub,
    "travel_kaohsiung-mundo-pixar_table_klook",
    "bottom_travel_kaohsiung-mundo-pixar_klook_ticket_top",
  ];
  assert.equal(
    new Set(allPixarTicketSubIds).size,
    allPixarTicketSubIds.length,
    `Expected all 5 Pixar ticket placements to have distinct SubIDs: ${allPixarTicketSubIds.join(", ")}`,
  );
});

test("SEO guards enforce nofollow+sponsored on all outbound affiliate links and reject all Klook exhibition primaries", () => {
  assert.deepEqual(checkAffiliateLinkRelAttributes(REPO_ROOT), []);

  const pixar = '[{ merchant: "klook", primary: true, label: "皮克斯", targetUrl: "https://www.klook.com/zh-TW/activity/228488-mundo-pixar-experience/" }]';
  assert.equal(findKlookPrimaryExclusionsInSource(pixar).length, 1);
  const nonPixarExhibition = `
    const SEEDS = {
      "other-exhibition": [{
        merchant: "klook",
        primary: true,
        label: "台北特展門票",
        targetUrl: "https://www.klook.com/zh-TW/activity/242781-monet/",
      }],
    };
  `;
  const errs = findKlookPrimaryExclusionsInSource(nonPixarExhibition);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /Events\/Exhibitions/);

  // auditTravelContentJson blocks any reintroduced *.tpx.lu or empty sub_id
  const badJsonErrors = auditTravelContentJson(
    {
      places: [
        { ticketHref: "https://klook.tpx.lu/V5esWfXw" },
        { ticketHref: "https://tp.media/r?marker=810133&p=4110&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F242781-monet%2F" },
      ],
    },
    "content/travel/regression.json",
  );
  assert.equal(badJsonErrors.length, 2);

  // Client tracker drops untrusted synthetic clicks
  const trackerSrc = readFileSync(
    resolve(REPO_ROOT, "app/components/AffiliateClickTracker.tsx"),
    "utf8",
  );
  assert.match(trackerSrc, /if\s*\(\s*event\.isTrusted\s*===\s*false\s*\)\s*return;/);

  // Bot classifier catches prefixed crawlers while allowing mobile social WebViews
  assert.equal(isBotUserAgent("Googlebot/2.1"), true);
  assert.equal(isBotUserAgent("GPTBot/1.0"), true);
  assert.equal(isBotUserAgent("Bytespider"), true);
  assert.equal(
    isSuspiciousClickHeaders({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
      secFetchSite: "same-origin",
    }),
    null,
  );
});
