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

const ALL_LOCALES = ["zh-Hant", "en", "zh-Hans", "ja", "ko"];
const PLATFORM_FIRST_RE =
  /^(Klook|Trip\.com|KKday|Airalo|Agoda|GetYourGuide|Tiqets|Go City|Radical Storage|Welcome Pickups)\b/i;

const EXCLUDED_OR_SPECIAL_KLOOK_AIDS = new Set([
  "18104",
  "16902",
  "1410",
  "39",
  "117",
  "23",
  "598",
]);

const WAVE3_4BRANDS_GUIDES = [
  {
    slug: "europe-city-pass-comparison-2027",
    coverCode: "EUR",
    primaryMerchant: "gocity",
    requiredPrograms: ["1942", "2074", "8919", "5867", "8310"],
    requiredMerchants: ["gocity", "tiqets", "welcomepickups", "radicalstorage", "airalo"],
    tableCells: [
      ["Go City", "gocity", "1942"],
      ["Tiqets", "tiqets", "2074"],
      ["Welcome Pickups", "welcomepickups", "8919"],
      ["Radical Storage", "radicalstorage", "5867"],
      ["Airalo", "airalo", "8310"],
    ],
    expectedEsimUrl: AIRALO_ESIM_URLS.europe,
    minPlaces: 12,
    requiredCrossLinks: [
      "/zh-tw/travel/paris-eiffel-tower-tickets",
      "/en/travel/paris-le-marais-vs-canal-saint-martin-food",
      "/en/travel/london-borough-vs-maltby-street-market",
      "/en/travel/rome-trastevere-vs-testaccio-food",
    ],
  },
  {
    slug: "asia-luggage-storage-airport-transfers-guide",
    coverCode: "ASI",
    primaryMerchant: "radicalstorage",
    requiredPrograms: ["5867", "8919", "4110", "8310"],
    requiredMerchants: ["radicalstorage", "welcomepickups", "klook", "airalo"],
    tableCells: [
      ["Radical Storage", "radicalstorage", "5867"],
      ["Welcome Pickups", "welcomepickups", "8919"],
      ["Klook", "klook", "4110"],
      ["Airalo", "airalo", "8310"],
    ],
    expectedEsimUrl: AIRALO_ESIM_URLS.asia,
    minPlaces: 14,
    requiredKlookAids: ["11346", "2274", "1163"],
    requiredCrossLinks: [
      "/metro/taipei-main-station",
      "/metro/ximen",
      "/en/travel/where-to-stay-in-taipei-by-mrt",
      "/en/travel/fukuoka-airport-to-hakata",
    ],
  },
];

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

test("Wave-3 4-brand flagship guides exist in content/travel, editorial bundle, sitemap(), and editorial-covers", () => {
  const zhBySlug = new Map(travelContentMod.travelGuides.map((g) => [g.slug, g]));
  const enBySlug = new Map(travelContentMod.enTravelGuides.map((g) => [g.slug, g]));
  const sitemapUrls = new Set(sitemapMod.default().map((entry) => entry.url));

  for (const spec of WAVE3_4BRANDS_GUIDES) {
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
    assert.equal(cover.code, spec.coverCode, `unexpected cover code for ${spec.slug}`);
  }
});

test("Wave-3 4-brand guides ship full 5-language content, valid tp.media/r links, structured places[], and required cross-links", () => {
  for (const spec of WAVE3_4BRANDS_GUIDES) {
    const filePath = join(repoRoot, "content/travel", `${spec.slug}.json`);
    const raw = readFileSync(filePath, "utf8");
    const data = JSON.parse(raw);

    assert.equal(Boolean(data.enOnly), false, `${spec.slug} should be full 5-language (not enOnly)`);
    assert.equal(hasUnapprovedVendorMention(raw), false, `unapproved vendor mention in ${spec.slug}`);
    assert.deepEqual(auditTravelContentJson(data, `content/travel/${spec.slug}.json`), []);

    // All 5 native language blocks present with TL;DR, tables, and FAQs
    for (const [langName, block] of [
      ["zh-Hant", data],
      ["en", data.en],
      ["zhHans", data.zhHans],
      ["ja", data.ja],
      ["ko", data.ko],
    ]) {
      assert.ok(block && block.title && block.region && block.city && block.description,
        `${spec.slug} (${langName}) missing core metadata`);
      assert.ok(Array.isArray(block.tldr) && block.tldr.length >= 4,
        `${spec.slug} (${langName}) expected >= 4 TL;DR items`);
      assert.ok(Array.isArray(block.faqs) && block.faqs.length >= 4,
        `${spec.slug} (${langName}) expected >= 4 FAQs`);
      const tables = (block.sections ?? []).filter((s) => Boolean(s.table)).map((s) => s.table);
      assert.ok(tables.length >= 2, `${spec.slug} (${langName}) expected >= 2 comparison tables`);
      for (const tbl of tables) {
        for (const row of tbl.rows) {
          assert.equal(row.length, tbl.columns.length, `${spec.slug} (${langName}) uneven table row`);
        }
      }
    }

    // Structured places[] with wrapped tp.media/r ticketHref for MobileStickyTicketBar + ItemList JSON-LD
    assert.ok(Array.isArray(data.places) && data.places.length >= spec.minPlaces,
      `${spec.slug}: expected >= ${spec.minPlaces} places, got ${data.places?.length}`);
    for (const place of data.places) {
      assert.ok(place.ticketHref, `${spec.slug}: place "${place.name}" missing ticketHref`);
      assert.ok(place.ticketLabel && place.ticketLabelEn, `${spec.slug}: missing bilingual ticketLabel`);
      assert.equal(new URL(place.mapHref).hostname, "maps.apple.com");
      const tp = new URL(place.ticketHref);
      assert.equal(tp.origin + tp.pathname, "https://tp.media/r");
      assert.equal(tp.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
      assert.equal(tp.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
      assert.ok(
        (tp.searchParams.get("sub_id") ?? "").startsWith(`web_${spec.slug}_`),
        `${spec.slug}: bad place sub_id "${tp.searchParams.get("sub_id")}"`,
      );
    }

    // Verify all embedded tp.media/r program IDs, Klook AIDs, and zero threads_* leaks
    const urls = collectAllUrls(data);
    const seenPrograms = new Set();
    const seenKlookAids = new Set();
    for (const rawUrl of urls) {
      const parsed = new URL(rawUrl);
      if (parsed.hostname === "tp.media") {
        assert.equal(parsed.pathname, "/r");
        assert.equal(parsed.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
        assert.equal(parsed.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
        const subId = parsed.searchParams.get("sub_id") ?? "";
        assert.ok(subId.startsWith(`web_${spec.slug}_`), `${spec.slug}: bad sub_id "${subId}"`);
        const p = parsed.searchParams.get("p") ?? "";
        seenPrograms.add(p);
        const inner = new URL(parsed.searchParams.get("u") ?? "");
        assert.equal(inner.protocol, "https:");
        if (p === "4110") {
          assert.match(inner.hostname, /klook\.com$/);
          const m = /\/activity\/(\d+)(?:[-/?#]|$)/.exec(inner.pathname);
          if (m) {
            assert.equal(
              EXCLUDED_OR_SPECIAL_KLOOK_AIDS.has(m[1]),
              false,
              `${spec.slug}: disallowed Klook AID ${m[1]}`,
            );
            seenKlookAids.add(m[1]);
          }
        }
      }
    }

    for (const reqP of spec.requiredPrograms) {
      assert.ok(seenPrograms.has(reqP), `${spec.slug}: missing Travelpayouts program p=${reqP}`);
    }
    for (const aid of spec.requiredKlookAids ?? []) {
      assert.ok(seenKlookAids.has(aid), `${spec.slug}: missing verified Klook AID ${aid}`);
    }
    for (const crossLink of spec.requiredCrossLinks) {
      assert.ok(raw.includes(crossLink), `${spec.slug}: missing required cross-link ${crossLink}`);
    }
  }
});

test("Wave-3 4-brand guides have dedicated TRAVEL_SEEDS across all 5 locales and pass repo SEO + route guards", () => {
  const affiliatesSrc = readFileSync(join(repoRoot, "lib/affiliates-core.mjs"), "utf8");

  for (const spec of WAVE3_4BRANDS_GUIDES) {
    assert.ok(
      affiliatesSrc.includes(`"${spec.slug}": [`),
      `missing dedicated TRAVEL_SEEDS for ${spec.slug} in lib/affiliates-core.mjs`,
    );

    for (const locale of ALL_LOCALES) {
      const offers = getAffiliatesForPage("travel", spec.slug, { locale });
      assert.ok(offers.length >= spec.requiredMerchants.length, `${spec.slug} (${locale}): too few offers`);
      assert.equal(offers[0].merchant, spec.primaryMerchant, `${spec.slug} (${locale}): wrong primary`);
      assert.equal(offers[0].primary, true);

      for (const merchant of spec.requiredMerchants) {
        const offer = offers.find((o) => o.merchant === merchant);
        assert.ok(offer, `${spec.slug} (${locale}): missing ${merchant}`);
        assert.equal(
          PLATFORM_FIRST_RE.test(offer.label.trim()),
          false,
          `${spec.slug} (${locale}): platform-first seed label "${offer.label}"`,
        );
        assert.ok(
          offer.ctaText && offer.ctaText.trim().length >= 2 && offer.ctaText.trim().length <= 28,
          `${spec.slug} (${locale}): invalid ctaText "${offer.ctaText}"`,
        );
      }
    }

    for (const [cellText, expectedMerchant, expectedProgramId] of spec.tableCells) {
      const link = getTravelMerchantLink(spec.slug, cellText, { locale: "en" });
      assert.ok(link, `${spec.slug}: missing table link for "${cellText}"`);
      assert.equal(link.merchant, expectedMerchant);
      const tp = new URL(link.href);
      assert.equal(tp.origin + tp.pathname, "https://tp.media/r");
      assert.equal(tp.searchParams.get("p"), expectedProgramId);
      if (expectedMerchant === "airalo") {
        assert.equal(tp.searchParams.get("u"), spec.expectedEsimUrl);
      }
    }
  }

  const guards = runSeoAffiliateGuards(repoRoot);
  assert.equal(guards.ok, true, `SEO affiliate guards failed: ${guards.errors.join("; ")}`);

  const internalLinks = checkContentInternalLinks(repoRoot);
  assert.equal(internalLinks.ok, true, `Internal link check failed: ${internalLinks.errors.join("; ")}`);
});
