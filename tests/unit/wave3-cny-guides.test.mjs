import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  AIRALO_ESIM_URLS,
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_TRS,
  TRIPCOM_ALLIANCE_ID,
  TRIPCOM_SID,
  getAffiliatesForPage,
  getTravelMerchantLink,
} from "../../lib/affiliates-core.mjs";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";
import { checkContentInternalLinks } from "../../scripts/check-route-contracts.mjs";
import { auditTravelContentJson, runSeoAffiliateGuards } from "../../scripts/check-seo-affiliate-guards.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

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

const travelContentMod = await import("../../app/zh-tw/travel/content.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const coversMod = await import("../../lib/editorial-covers.ts");

const WAVE3_CNY_GUIDES = [
  {
    slug: "busan-cny-2027-hotels-day-tours",
    primaryMerchant: "klook",
    expectedEsimUrl: AIRALO_ESIM_URLS.southKorea,
    expectedCityId: "262",
    expectedKlookAids: ["167718", "13011", "11062", "155758", "223315"],
    expectedTripHotelIds: ["61927965", "67688375", "689014", "5215454"],
    expectedCoverCode: "PUS",
    minPlaces: 9,
  },
  {
    slug: "phu-quoc-cny-2027-resorts-day-tours",
    primaryMerchant: "klook",
    expectedEsimUrl: AIRALO_ESIM_URLS.vietnam,
    expectedCityId: "5649",
    expectedKlookAids: ["142925", "227932", "20750", "11989", "11990"],
    expectedTripHotelIds: ["92027026", "25873380", "15858542", "4389470"],
    expectedCoverCode: "PQC",
    minPlaces: 9,
  },
  {
    slug: "chiang-mai-cny-2027-day-tours-hotels",
    primaryMerchant: "klook",
    expectedEsimUrl: AIRALO_ESIM_URLS.thailand,
    expectedCityId: "623",
    expectedKlookAids: ["95994", "146921", "15060", "96163", "158612"],
    expectedTripHotelIds: ["6161066", "80449803", "997780", "12839874"],
    expectedCoverCode: "CNX",
    minPlaces: 9,
  },
];

const EXCLUDED_KLOOK_AIDS = new Set([
  "18104",
  "16902",
  "39",
  "117",
  "23",
  "598",
  "8291",
  "8332",
  "8569",
]);

const UNAUTHORIZED_PROMO_RE = /\b(?:TW10APP|APP10TW)\b/i;
const KLOOK_ZERO_CAT_RE = /餐券|展覽|特展|\bdining\s+voucher\b|\bexhibition\b/i;

function collectAllUrls(node, out = []) {
  if (typeof node === "string") {
    for (const match of node.matchAll(/https?:\/\/[^\s"'<>)\]]+/gi)) {
      out.push(match[0].replace(/[.,;:!?]+$/, ""));
    }
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectAllUrls(item, out);
    return out;
  }
  if (node && typeof node === "object") {
    for (const val of Object.values(node)) collectAllUrls(val, out);
  }
  return out;
}

test("all 3 Wave-3 CNY guides exist in content/travel, editorial bundle, sitemap(), and editorial-covers", () => {
  const zhBySlug = new Map(travelContentMod.travelGuides.map((g) => [g.slug, g]));
  const enBySlug = new Map(travelContentMod.enTravelGuides.map((g) => [g.slug, g]));
  const sitemapUrls = new Set(sitemapMod.default().map((entry) => entry.url));

  for (const spec of WAVE3_CNY_GUIDES) {
    const filePath = join(repoRoot, "content/travel", `${spec.slug}.json`);
    assert.ok(existsSync(filePath), `missing content/travel/${spec.slug}.json`);

    const zhGuide = zhBySlug.get(spec.slug);
    const enGuide = enBySlug.get(spec.slug);
    assert.ok(zhGuide, `missing ${spec.slug} in travelGuides`);
    assert.ok(enGuide, `missing ${spec.slug} in enTravelGuides`);

    assert.ok(
      sitemapUrls.has(`https://savvy.jeezlabs.io/zh-tw/travel/${spec.slug}`),
      `missing /zh-tw/travel/${spec.slug} in sitemap()`,
    );
    assert.ok(
      sitemapUrls.has(`https://savvy.jeezlabs.io/en/travel/${spec.slug}`),
      `missing /en/travel/${spec.slug} in sitemap()`,
    );

    const cover = coversMod.getTravelCover(spec.slug, zhGuide.region, zhGuide.city);
    assert.equal(cover.kind, "plate", `expected dedicated plate cover for ${spec.slug}`);
    assert.equal(cover.code, spec.expectedCoverCode, `${spec.slug} cover code mismatch`);
  }
});

test("all 3 Wave-3 CNY guides have 5 native languages, structured places[].ticketHref, strict affiliate hygiene, and Busan cross-links", () => {
  for (const spec of WAVE3_CNY_GUIDES) {
    const filePath = join(repoRoot, "content/travel", `${spec.slug}.json`);
    const raw = readFileSync(filePath, "utf8");
    const data = JSON.parse(raw);

    assert.equal(UNAUTHORIZED_PROMO_RE.test(raw), false, `unauthorized Klook App promo code in ${spec.slug}`);
    assert.equal(hasUnapprovedVendorMention(raw), false, `unapproved vendor mention in ${spec.slug}`);
    assert.equal(raw.includes("小象"), false, `forbidden substring detected in ${spec.slug}`);
    assert.deepEqual(auditTravelContentJson(data, `content/travel/${spec.slug}.json`), []);

    assert.ok(
      Array.isArray(data.places) && data.places.length >= spec.minPlaces,
      `${spec.slug}: expected >= ${spec.minPlaces} places, got ${data.places?.length}`,
    );
    for (const place of data.places) {
      assert.ok(place.ticketHref, `${spec.slug}: place "${place.name}" missing ticketHref`);
      assert.ok(place.ticketLabel && place.ticketLabelEn, `${spec.slug}: missing bilingual ticketLabel`);
      assert.equal(new URL(place.mapHref).hostname, "maps.apple.com");
    }

    const urls = collectAllUrls(data);
    const seenKlookAids = new Set();
    const seenTripHotelIds = new Set();
    const seenAiraloSubIds = new Set();

    for (const rawUrl of urls) {
      const parsed = new URL(rawUrl);
      if (parsed.hostname === "tp.media") {
        assert.equal(parsed.pathname, "/r");
        assert.equal(parsed.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
        assert.equal(parsed.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
        const subId = parsed.searchParams.get("sub_id") ?? "";
        assert.ok(subId.startsWith(`web_${spec.slug}_`), `${spec.slug}: bad sub_id "${subId}"`);
        const p = parsed.searchParams.get("p");
        const innerRaw = parsed.searchParams.get("u") ?? "";
        const inner = new URL(innerRaw);

        assert.notEqual(inner.hostname, "tw.trip.com", `${spec.slug}: Trip.com must never wrap via tp.media/r`);
        assert.notEqual(inner.hostname, "www.trip.com", `${spec.slug}: Trip.com must never wrap via tp.media/r`);

        if (p === "4110") {
          assert.match(inner.hostname, /klook\.com$/);
          const aidMatch = /\/activity\/(\d+)(?:[-/?#]|$)/.exec(inner.pathname);
          assert.ok(aidMatch, `${spec.slug}: Klook URL missing activity ID: ${innerRaw}`);
          const aid = aidMatch[1];
          assert.equal(EXCLUDED_KLOOK_AIDS.has(aid), false, `${spec.slug}: excluded 0% Klook AID ${aid}`);
          seenKlookAids.add(aid);
        } else if (p === "8310") {
          assert.match(inner.hostname, /airalo\.com$/);
          assert.equal(innerRaw, spec.expectedEsimUrl, `${spec.slug}: unexpected Airalo URL ${innerRaw}`);
          seenAiraloSubIds.add(subId);
        }
      } else if (parsed.hostname.endsWith("trip.com")) {
        assert.equal(parsed.hostname, "tw.trip.com");
        assert.equal(parsed.pathname, "/hotels/detail/");
        assert.equal(parsed.searchParams.get("Allianceid"), TRIPCOM_ALLIANCE_ID);
        assert.equal(parsed.searchParams.get("SID"), TRIPCOM_SID);
        assert.equal(parsed.searchParams.get("locale"), "zh-TW");
        assert.equal(parsed.searchParams.get("cityId"), spec.expectedCityId);
        const hotelId = parsed.searchParams.get("hotelId");
        assert.ok(hotelId, `${spec.slug}: Trip.com link missing hotelId`);
        const tripSub1 = parsed.searchParams.get("trip_sub1") ?? "";
        assert.ok(tripSub1.startsWith(`web_${spec.slug}_`), `${spec.slug}: bad trip_sub1 "${tripSub1}"`);
        seenTripHotelIds.add(hotelId);
      }
    }

    assert.ok(seenAiraloSubIds.size >= 5, `${spec.slug}: expected Airalo eSIM links across all 5 languages`);
    for (const aid of spec.expectedKlookAids) {
      assert.ok(seenKlookAids.has(aid), `${spec.slug}: missing verified Klook AID ${aid}`);
    }
    for (const hotelId of spec.expectedTripHotelIds) {
      assert.ok(seenTripHotelIds.has(hotelId), `${spec.slug}: missing verified Trip.com hotelId ${hotelId}`);
    }

    // Verify all 5 native language payloads: zh-Hant (top-level), en, zhHans, ja, ko
    for (const [localeLabel, loc] of [
      ["zh-Hant", data],
      ["en", data.en],
      ["zhHans", data.zhHans],
      ["ja", data.ja],
      ["ko", data.ko],
    ]) {
      assert.ok(loc && typeof loc === "object", `${spec.slug}: missing ${localeLabel} translation`);
      assert.ok(loc.title && loc.region && loc.city && loc.description, `${spec.slug} (${localeLabel}): missing metadata`);
      assert.ok(Array.isArray(loc.tldr) && loc.tldr.length >= 3, `${spec.slug} (${localeLabel}): missing TL;DR`);
      assert.ok(Array.isArray(loc.faqs) && loc.faqs.length >= 4, `${spec.slug} (${localeLabel}): expected >= 4 FAQs`);
      const tables = loc.sections.filter((s) => Boolean(s.table)).map((s) => s.table);
      assert.ok(tables.length >= 2, `${spec.slug} (${localeLabel}): expected >= 2 comparison tables`);
      const tableText = JSON.stringify(tables);
      assert.ok(tableText.includes("Klook"), `${spec.slug} (${localeLabel}): comparison table missing Klook`);
      assert.ok(tableText.includes("Trip.com"), `${spec.slug} (${localeLabel}): comparison table missing Trip.com`);
      assert.ok(tableText.includes("Airalo"), `${spec.slug} (${localeLabel}): comparison table missing Airalo`);
    }
  }

  // Busan CNY guide must cross-link the existing Haeundae capsule/beach train guide in both ZH and EN
  const busanRaw = readFileSync(join(repoRoot, "content/travel/busan-cny-2027-hotels-day-tours.json"), "utf8");
  assert.ok(busanRaw.includes("/zh-tw/travel/busan-haeundae-capsule-or-beach-train"));
  assert.ok(busanRaw.includes("/en/travel/busan-haeundae-capsule-or-beach-train"));
});

test("all 3 Wave-3 CNY guides have dedicated TRAVEL_SEEDS across all 5 locales and pass repo guards", () => {
  const affiliatesSrc = readFileSync(join(repoRoot, "lib/affiliates-core.mjs"), "utf8");

  for (const spec of WAVE3_CNY_GUIDES) {
    assert.ok(
      affiliatesSrc.includes(`"${spec.slug}": [`),
      `missing dedicated TRAVEL_SEEDS entry for ${spec.slug} in lib/affiliates-core.mjs`,
    );

    for (const locale of ["zh-Hant", "zh-Hans", "en", "ja", "ko"]) {
      const offers = getAffiliatesForPage("travel", spec.slug, { locale });
      assert.ok(offers.length >= 3, `${spec.slug} (${locale}): expected >= 3 affiliate offers`);
      assert.equal(
        offers.some((o) => o.merchant === "kkday"),
        false,
        `${spec.slug} (${locale}): Wave-3 CNY Klook/Trip.com guide should not dilute CTA clicks with KKday`,
      );
      const primary = offers.find((o) => o.primary === true);
      assert.ok(primary, `${spec.slug} (${locale}): missing primary offer`);
      assert.equal(primary.merchant, spec.primaryMerchant, `${spec.slug} (${locale}): wrong primary merchant`);

      if (primary.merchant === "klook") {
        assert.equal(
          KLOOK_ZERO_CAT_RE.test(`${primary.label} ${primary.sublabel ?? ""}`),
          false,
          `${spec.slug}: primary Klook seed matched 0%-commission category`,
        );
      }

      const esimOffer = getTravelMerchantLink(spec.slug, "Airalo", { locale });
      assert.ok(esimOffer, `${spec.slug} (${locale}): missing Airalo table link`);
      assert.equal(esimOffer.merchant, "airalo");
      const esimTp = new URL(esimOffer.href);
      assert.equal(esimTp.searchParams.get("p"), "8310");
      assert.equal(esimTp.searchParams.get("u"), spec.expectedEsimUrl);
    }
  }

  const guards = runSeoAffiliateGuards(repoRoot);
  assert.equal(guards.ok, true, `SEO affiliate guards failed: ${guards.errors.join("; ")}`);

  const internalLinks = checkContentInternalLinks(repoRoot);
  assert.equal(internalLinks.ok, true, `Internal content link check failed: ${internalLinks.errors.join("; ")}`);
});
