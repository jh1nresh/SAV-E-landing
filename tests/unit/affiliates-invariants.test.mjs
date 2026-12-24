import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import test from "node:test";
import {
  AIRALO_ESIM_URLS,
  EXPLORE_AFFILIATE_BUCKETS,
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_TRS,
  TRIPCOM_ALLIANCE_ID,
  TRIPCOM_SID,
  getAffiliatesForPage,
  getExploreAffiliatesForCity,
  getTravelMerchantLink,
  normalizeAffiliateUrlForWeb,
  resolveAffiliateParagraphLink,
  shouldShowMetroAffiliateCta,
} from "../../lib/affiliates-core.mjs";

const REPO_ROOT = resolve(".");
const TRAVEL_DIR = join(REPO_ROOT, "content", "travel");
const TRAVEL_FILES = readdirSync(TRAVEL_DIR)
  .filter((name) => name.endsWith(".json"))
  .sort();

const RAW_UNWRAPPED_MERCHANT_RE =
  /^https:\/\/(?:www\.)?(?:klook|kkday|airalo|tiqets|gocity|radicalstorage|welcomepickups)\.com\//i;
const THREADS_SUBID_RE = /\bthreads_[a-zA-Z0-9_-]+/i;
const KLOOK_ZERO_COMMISSION_EXCLUSION_RE =
  /展覽|特展|餐券|18104|16902|貓空纜車|台北\s*101|dining\s+voucher|exhibition/i;
const GENERIC_HOMEPAGE_TARGETS = new Set([
  "https://www.klook.com/",
  "https://www.klook.com/zh-TW/",
  "https://www.klook.com/en-US/",
  "https://tw.trip.com/",
  "https://www.trip.com/",
  "https://www.kkday.com/",
  "https://www.kkday.com/zh-tw",
  "https://www.kkday.com/zh-tw/",
  "https://www.kkday.com/en",
  "https://www.kkday.com/en/",
]);

function collectHrefFields(node, out = [], path = "") {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    node.forEach((item, idx) => collectHrefFields(item, out, `${path}[${idx}]`));
    return out;
  }
  for (const [key, value] of Object.entries(node)) {
    if ((key === "href" || key === "ticketHref") && typeof value === "string") {
      out.push({ path: `${path}.${key}`, value });
    } else if (value && typeof value === "object") {
      collectHrefFields(value, out, path ? `${path}.${key}` : key);
    }
  }
  return out;
}

function unwrapTargetUrl(href) {
  const parsed = new URL(href);
  if (parsed.hostname === "tp.media" && parsed.pathname === "/r") {
    const inner = parsed.searchParams.get("u");
    return inner ? new URL(inner) : parsed;
  }
  return parsed;
}

test("(a) 0 raw unwrapped klook.com/kkday.com/airalo.com links in content/travel/*.json", () => {
  assert.ok(TRAVEL_FILES.length >= 60, `expected >= 60 travel guides, got ${TRAVEL_FILES.length}`);
  const violations = [];
  for (const file of TRAVEL_FILES) {
    const data = JSON.parse(readFileSync(join(TRAVEL_DIR, file), "utf8"));
    for (const { path, value } of collectHrefFields(data)) {
      if (RAW_UNWRAPPED_MERCHANT_RE.test(value)) {
        violations.push(`${file} (${path}): ${value}`);
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Found raw unwrapped affiliate URLs in content/travel/*.json:\n${violations.join("\n")}`,
  );
});

test("(b) 0 threads_ sub-IDs anywhere in content/travel/*.json", () => {
  const violations = [];
  for (const file of TRAVEL_FILES) {
    const raw = readFileSync(join(TRAVEL_DIR, file), "utf8");
    const match = raw.match(THREADS_SUBID_RE);
    if (match) {
      violations.push(`${file}: ${match[0]}`);
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Found Threads sub-IDs leaking into web travel guides:\n${violations.join("\n")}`,
  );
});

test("(c) 0 Klook 0%-commission exclusions (展覽/餐券/18104/16902/貓空/101) marked primary: true across all surfaces", () => {
  const checks = [];
  for (const file of TRAVEL_FILES) {
    const slug = file.replace(/\.json$/, "");
    checks.push(["travel", slug]);
  }
  checks.push(
    ["post", "taipei-coffee-festival-top-10"],
    ["post", "taipei-hot-pot-top-10"],
    ["post", "shanghai-first-visit-top-10-sights"],
    ["metro", "dongmen"],
    ["metro", "shuanglian"],
    ["metro", "taipei-101-world-trade-center"],
    ["metro", "line-red-line"],
    ["metro", "shanghai-yuyuan"],
  );
  for (const bucket of EXPLORE_AFFILIATE_BUCKETS) {
    checks.push(["explore", bucket]);
  }

  const violations = [];
  for (const [surface, slug] of checks) {
    for (const locale of ["zh-Hant", "en"]) {
      const items = getAffiliatesForPage(surface, slug, { locale });
      const primary = items.find((i) => i.primary === true);
      assert.ok(primary, `missing primary offer for ${surface}/${slug} (${locale})`);
      if (primary.merchant === "klook") {
        const target = unwrapTargetUrl(primary.href).href;
        if (/\/activity\/228488-mundo-pixar-experience\/?/i.test(target)) {
          continue;
        }
        const combined = `${primary.label} ${primary.sublabel ?? ""} ${decodeURIComponent(target)}`;
        if (KLOOK_ZERO_COMMISSION_EXCLUSION_RE.test(combined)) {
          violations.push(`${surface}/${slug} (${locale}): "${primary.label}" -> ${target}`);
        }
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Found Klook 0%-commission exclusions marked primary: true:\n${violations.join("\n")}`,
  );
});

test("(d) 0 generic homepage fallbacks across all 68 travel guides and all 15 explore buckets", () => {
  const violations = [];
  for (const file of TRAVEL_FILES) {
    const slug = file.replace(/\.json$/, "");
    for (const locale of ["zh-Hant", "en"]) {
      const items = getAffiliatesForPage("travel", slug, { locale });
      for (const item of items) {
        const targetUrl = unwrapTargetUrl(item.href);
        const stripped = `${targetUrl.origin}${targetUrl.pathname}`;
        if (GENERIC_HOMEPAGE_TARGETS.has(stripped) && !targetUrl.searchParams.has("keyword") && !targetUrl.searchParams.has("city")) {
          violations.push(`travel/${slug} (${locale}) [${item.subId}]: ${targetUrl.href}`);
        }
      }
    }
  }
  for (const bucket of EXPLORE_AFFILIATE_BUCKETS) {
    for (const locale of ["zh-Hant", "en"]) {
      const items = getExploreAffiliatesForCity(bucket, { locale });
      assert.ok(
        items.some((i) => i.merchant === "tripcom" && i.subId.endsWith("_hotels")),
        `explore/${bucket} (${locale}) missing Trip.com hotel offer`,
      );
      for (const item of items) {
        const targetUrl = unwrapTargetUrl(item.href);
        const stripped = `${targetUrl.origin}${targetUrl.pathname}`;
        if (GENERIC_HOMEPAGE_TARGETS.has(stripped) && !targetUrl.searchParams.has("keyword") && !targetUrl.searchParams.has("city")) {
          violations.push(`explore/${bucket} (${locale}) [${item.subId}]: ${targetUrl.href}`);
        }
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Found generic homepage affiliate fallbacks:\n${violations.join("\n")}`,
  );
});

test("(e) TravelGuideViews.tsx wraps paragraph affiliates with rel=\"nofollow sponsored noopener noreferrer\", target=\"_blank\", data-affiliate-subid, and emits ItemList JSON-LD", () => {
  const src = readFileSync(join(REPO_ROOT, "app", "components", "TravelGuideViews.tsx"), "utf8");
  assert.match(src, /resolveAffiliateParagraphLink/);
  assert.match(src, /data-affiliate-variant="paragraph"/);
  assert.match(src, /rel="nofollow sponsored noopener noreferrer"/);
  assert.equal(src.includes('rel="sponsored noopener noreferrer"'), false);
  assert.match(src, /data-affiliate-subid=\{resolved\.subId\}/);
  assert.match(src, /"@type":\s*"ItemList"/);
  assert.match(src, /"@id":\s*`\$\{canonical\}#places-list`/);
  // No bare unattributed paragraph link `<a href={href}>{label}</a>` for external affiliates
  assert.equal(src.includes('<a href={href}>{label}</a></span>'), false);

  // Property tests for resolveAffiliateParagraphLink & normalizeAffiliateUrlForWeb
  const rawKlook = "https://www.klook.com/zh-TW/activity/3328-leofoo-village-theme-park-taipei/";
  const wrapped = resolveAffiliateParagraphLink(rawKlook, {
    slug: "taiwan-theme-parks",
    index: 1,
    locale: "en",
  });
  assert.ok(wrapped);
  assert.equal(wrapped.merchant, "klook");
  assert.equal(wrapped.subId, "web_taiwan-theme-parks_p1");
  const klookTp = new URL(wrapped.href);
  assert.equal(klookTp.origin + klookTp.pathname, "https://tp.media/r");
  assert.equal(klookTp.searchParams.get("marker"), TRAVELPAYOUTS_MARKER);
  assert.equal(klookTp.searchParams.get("trs"), TRAVELPAYOUTS_TRS);
  assert.equal(klookTp.searchParams.get("p"), "4110");
  assert.equal(klookTp.searchParams.get("sub_id"), "web_taiwan-theme-parks_p1");
  assert.match(klookTp.searchParams.get("u") ?? "", /^https:\/\/www\.klook\.com\/en-US\/activity\/3328/);

  // Rewrites threads_* sub_id on tp.media and trip.com
  const threadsTp =
    "https://tp.media/r?marker=810133&trs=605221&p=4110&sub_id=threads_tp_01&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F3328%2F";
  const fixedTp = resolveAffiliateParagraphLink(threadsTp, { slug: "taiwan-theme-parks", index: 6 });
  assert.ok(fixedTp);
  assert.equal(fixedTp.subId, "web_taiwan-theme-parks_p6");
  assert.equal(new URL(fixedTp.href).searchParams.get("sub_id"), "web_taiwan-theme-parks_p6");

  const threadsTrip =
    "https://tw.trip.com/hotels/detail/?cityId=617&hotelId=700965&trip_sub1=threads_tp_nye_united&locale=zh-TW";
  const fixedTrip = resolveAffiliateParagraphLink(threadsTrip, {
    slug: "taipei-nye-101-hotels",
    index: 2,
    locale: "en",
  });
  assert.ok(fixedTrip);
  assert.equal(fixedTrip.merchant, "tripcom");
  assert.equal(fixedTrip.subId, "web_taipei-nye-101-hotels_p2");
  const tripUrl = new URL(fixedTrip.href);
  assert.equal(tripUrl.hostname, "www.trip.com");
  assert.equal(tripUrl.searchParams.get("locale"), "en-US");
  assert.equal(tripUrl.searchParams.get("Allianceid"), TRIPCOM_ALLIANCE_ID);
  assert.equal(tripUrl.searchParams.get("SID"), TRIPCOM_SID);
  assert.equal(tripUrl.searchParams.get("trip_sub1"), "web_taipei-nye-101-hotels_p2");

  // Non-affiliate & non-HTTPS URLs return null and pass through unchanged
  assert.equal(resolveAffiliateParagraphLink("https://maps.apple.com/?q=Taipei"), null);
  assert.equal(resolveAffiliateParagraphLink("http://www.klook.com/zh-TW/"), null);
  assert.equal(resolveAffiliateParagraphLink("javascript:alert(1)"), null);
  assert.equal(
    normalizeAffiliateUrlForWeb("https://savvy.jeezlabs.io/metro/dongmen"),
    "https://savvy.jeezlabs.io/metro/dongmen",
  );
});

test("(f) Flagship commercial guides populate places[].ticketHref & kaohsiung-mundo-pixar prioritizes Mundo Pixar Ticket -> Trip.com hotels -> Klook parks", () => {
  for (const slug of [
    "taiwan-theme-parks",
    "taipei-nye-101-hotels",
    "shanghai-nye-hotels",
    "harbin-ice-snow-world",
    "kaohsiung-mundo-pixar",
    "north-taiwan-hot-springs",
    "shanghai-disney-hotels",
  ]) {
    const data = JSON.parse(readFileSync(join(TRAVEL_DIR, `${slug}.json`), "utf8"));
    const ticketPlaces = (data.places ?? []).filter((p) => Boolean(p.ticketHref));
    assert.ok(
      ticketPlaces.length >= 4,
      `expected >= 4 places with ticketHref on ${slug} for MobileStickyTicketBar, got ${ticketPlaces.length}`,
    );
  }

  const pixarOffers = getAffiliatesForPage("travel", "kaohsiung-mundo-pixar", { locale: "zh-Hant" });
  assert.equal(pixarOffers[0].merchant, "klook");
  assert.equal(pixarOffers[0].primary, true);
  assert.equal(pixarOffers[0].subId, "travel_kaohsiung-mundo-pixar_klook_ticket_top");
  assert.match(
    new URL(pixarOffers[0].href).searchParams.get("u") ?? "",
    /\/activity\/228488-mundo-pixar-experience\/$/,
  );
  assert.equal(pixarOffers[1].merchant, "tripcom");
  assert.equal(pixarOffers[1].subId, "travel_kaohsiung-mundo-pixar_tripcom_hotel_tripcom");
  assert.equal(new URL(pixarOffers[1].href).searchParams.get("city"), "619");
  const klookUrls = pixarOffers
    .filter((o) => o.merchant === "klook")
    .map((o) => new URL(o.href).searchParams.get("u") ?? "");
  assert.ok(klookUrls.some((u) => u.includes("/activity/8302-")), "expected Klook 12% Suzuka 8302");
  assert.ok(klookUrls.some((u) => u.includes("/activity/3911-")), "expected Klook 12% E-DA 3911");

  // Table eSIM cell routes cleanly to Airalo (p=8310)
  for (const cell of ["Airalo", "Trip.com eSIM", "eSIM"]) {
    const link = getTravelMerchantLink("taiwan-theme-parks", cell);
    assert.ok(link, `expected link for table cell "${cell}"`);
    assert.equal(link.merchant, "airalo");
    assert.equal(new URL(link.href).searchParams.get("p"), "8310");
    assert.equal(new URL(link.href).searchParams.get("u"), AIRALO_ESIM_URLS.taiwan);
  }
});

test("(g) /explore/[city] resolves affiliate locale dynamically & /en/metro/lines/[line] renders BookingCta", () => {
  const exploreCitySrc = readFileSync(
    join(REPO_ROOT, "app", "explore", "[city]", "page.tsx"),
    "utf8",
  );
  assert.equal(exploreCitySrc.includes('data-affiliate-locale="zh-Hant"'), false);
  assert.match(exploreCitySrc, /data-affiliate-locale=\{affiliateLocale\}/);
  assert.match(exploreCitySrc, /getExploreAffiliatesForCity\(city\.id,\s*\{\s*locale:\s*affiliateLocale\s*\}\)/);

  const lineHubSrc = readFileSync(
    join(REPO_ROOT, "app", "en", "metro", "lines", "[line]", "page.tsx"),
    "utf8",
  );
  assert.match(lineHubSrc, /import BookingCta from/);
  assert.match(lineHubSrc, /<BookingCta[\s\S]*surface="metro"[\s\S]*locale="en"/);

  assert.equal(shouldShowMetroAffiliateCta("shuanglian", "en"), true);
  assert.equal(shouldShowMetroAffiliateCta("guandu", "zh-Hant"), true);
  assert.equal(shouldShowMetroAffiliateCta("", "zh-Hant"), false);
});
