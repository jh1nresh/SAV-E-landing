import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { resolve } from "node:path";

const editorial = JSON.parse(
  readFileSync(resolve("lib/editorial.public.json"), "utf8"),
);
const publicMetro = JSON.parse(
  readFileSync(resolve("app/metro/metro.public.json"), "utf8"),
);

async function loadAffiliatesModule() {
  const sourcePath = resolve("lib/affiliates.ts");
  const source = readFileSync(sourcePath, "utf8");
  const stripped = stripTypeScriptTypes(source)
    .replace(
      /import editorial from "\.\/editorial\.public\.json";/,
      `const editorial = ${JSON.stringify(editorial)};`,
    )
    .replace(
      /import \{ getShanghaiFoodStations \} from "\.\/metro";/,
      `const getShanghaiFoodStations = () => ${JSON.stringify(publicMetro.shanghaiFoodStations ?? [])};`,
    );

  const encoded = Buffer.from(stripped, "utf8").toString("base64");
  return import(`data:text/javascript;base64,${encoded}`);
}

const affiliates = await loadAffiliatesModule();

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
  assert.equal(url.searchParams.get("marker"), affiliates.TRAVELPAYOUTS_MARKER);
  assert.equal(url.searchParams.get("trs"), affiliates.TRAVELPAYOUTS_TRS);
  assert.equal(
    url.searchParams.get("p"),
    affiliates.TRAVELPAYOUTS_PROGRAMS[item.merchant].id,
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
    const config = affiliates.TRAVELPAYOUTS_PROGRAMS[merchant];
    assert.ok(config, `missing program config for ${merchant}`);
    assert.equal(config.id, programId, `unexpected program ID for ${merchant}`);
    assert.equal(config.active, true, `${merchant} should be active`);
  }
});

test("buildTravelpayoutsLink encodes marker, trs, p, sanitized sub_id, and u", () => {
  const link = affiliates.buildTravelpayoutsLink({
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

test("china-hot-pot-top-10 routes to China offers (eSIM + China passes) instead of Taipei", () => {
  assert.equal(affiliates.detectPostCity("china-hot-pot-top-10"), "china");
  const items = affiliates.getAffiliatesForPage("post", "china-hot-pot-top-10");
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
      affiliates.hasCustomPostAffiliates(slug),
      true,
      `expected custom affiliates for ${slug}`,
    );
    const items = affiliates.getAffiliatesForPage("post", slug);
    assert.ok(items.length > 0, `expected non-empty offers for ${slug}`);
    for (const item of items) {
      assertValidAffiliateHref(item, {
        allowDirectKlookShort: slug === "taipei-coffee-festival-top-10",
      });
    }
  }
});

test("all 7 travel guides have valid, non-duplicate offers and clickable merchant table links", () => {
  assert.equal(editorial.travel.length, 7);

  for (const guide of editorial.travel) {
    const items = affiliates.getAffiliatesForPage("travel", guide.slug);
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
        const tableLink = affiliates.getTravelMerchantLink(guide.slug, firstCell);
        if (["Klook", "Trip.com", "KKday", "GetYourGuide"].includes(firstCell)) {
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

test("all 51 posts generate valid, non-duplicate affiliate offers with zero broken URLs", () => {
  assert.equal(editorial.threads.length, 51);

  for (const post of editorial.threads) {
    const items = affiliates.getAffiliatesForPage("post", post.slug);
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
