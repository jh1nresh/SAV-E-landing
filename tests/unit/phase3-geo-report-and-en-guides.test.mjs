import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { organizingGuideSchema } from "../../lib/organizing-guide-schema.mjs";
import { getAffiliatesForPage } from "../../lib/affiliates-core.mjs";

const REPO_ROOT = resolve(".");
const ORIGIN = "https://savvy.jeezlabs.io";
const REPORT_SLUG = "food-creator-consensus-data-report-2026";

test("primary-data GEO report (ZH + EN) matches exact live stats from lib/social-places.public.json and emits Article + Dataset JSON-LD", () => {
  const social = JSON.parse(readFileSync(resolve(REPO_ROOT, "lib/social-places.public.json"), "utf8"));
  const places = social.places;
  const totalPlaces = places.length;
  const totalLinks = social.summary.total_verified_links;
  const totalCreators = social.summary.creators_indexed;
  const totalCities = Object.keys(social.summary.places_by_city).length;
  const singleCreator = places.filter((p) => Number(p.unbiased_consensus?.creator_count ?? 0) === 1).length;
  const multiCreator = places.filter((p) => Number(p.unbiased_consensus?.creator_count ?? 0) >= 2).length;
  const quarantinedSum = places.reduce(
    (sum, p) => sum + Number(p.unbiased_consensus?.anti_ad_badge?.quarantined_count ?? 0),
    0,
  );
  const taipeiCount = social.summary.places_by_city.taipei;
  const shanghaiCount = social.summary.places_by_city.shanghai;

  const zhGuides = JSON.parse(readFileSync(resolve(REPO_ROOT, "data/guides.json"), "utf8"));
  const enGuides = JSON.parse(readFileSync(resolve(REPO_ROOT, "app/en/guides/guides-en.json"), "utf8"));
  const zhReport = zhGuides.find((g) => g.slug === REPORT_SLUG);
  const enReport = enGuides.find((g) => g.slug === REPORT_SLUG);
  assert.ok(zhReport, "missing ZH primary-data GEO report");
  assert.ok(enReport, "missing EN primary-data GEO report");
  assert.equal(enReport.zhSlug, REPORT_SLUG);
  assert.equal(zhReport.publishedAt, "2026-12-16");
  assert.equal(enReport.publishedAt, "2026-12-16");
  assert.ok(Array.isArray(zhReport.tldr) && zhReport.tldr.length >= 4);
  assert.ok(Array.isArray(enReport.tldr) && enReport.tldr.length >= 4);

  for (const [label, report] of [["ZH", zhReport], ["EN", enReport]]) {
    const blob = JSON.stringify(report);
    for (const expected of [
      totalPlaces.toLocaleString("en-US"),
      totalLinks.toLocaleString("en-US"),
      totalCreators.toLocaleString("en-US"),
      String(totalCities),
      singleCreator.toLocaleString("en-US"),
      multiCreator.toLocaleString("en-US"),
      quarantinedSum.toLocaleString("en-US"),
      String(taipeiCount),
      String(shanghaiCount),
      "/api/mcp",
      "2026-12-16",
    ]) {
      assert.ok(blob.includes(expected), `${label} report missing verified stat "${expected}"`);
    }
  }

  for (const [locale, report] of [["zh-Hant", zhReport], ["en", enReport]]) {
    const schema = organizingGuideSchema(report, ORIGIN, locale === "en" ? { locale: "en" } : {});
    const graph = schema["@graph"];
    const article = graph.find((n) => n["@type"] === "Article");
    const dataset = graph.find((n) => n["@type"] === "Dataset");
    const faq = graph.find((n) => n["@type"] === "FAQPage");
    assert.ok(article, `${locale} missing Article node`);
    assert.equal(article.author["@type"], "Person");
    assert.equal(article.datePublished, "2026-12-16");
    assert.ok(Array.isArray(article.image) && article.image.length >= 1);
    assert.ok(dataset, `${locale} missing Dataset node`);
    assert.equal(article.about?.["@id"], dataset["@id"]);
    assert.equal(dataset.isAccessibleForFree, true);
    assert.ok(
      dataset.distribution?.some((d) => d.contentUrl === `${ORIGIN}/api/mcp`),
      `${locale} Dataset distribution must include /api/mcp`,
    );
    assert.ok(faq && faq.mainEntity.length >= 4, `${locale} missing FAQPage questions`);
  }

  // Dedicated guide affiliate seeds (no generic homepage fallback)
  for (const locale of ["zh-Hant", "en"]) {
    const offers = getAffiliatesForPage("guide", REPORT_SLUG, { locale });
    assert.ok(offers.length >= 4);
    assert.equal(offers[0].merchant, "tripcom");
    assert.equal(offers[0].primary, true);
  }
});

test("3 high-EPC English travel decision guides have structured places[].ticketHref, dedicated EN affiliates, and proper bilingual parity", () => {
  const targets = [
    { slug: "where-to-stay-in-taipei-by-mrt", enOnly: true, primaryMerchant: "tripcom", minPlaces: 6 },
    { slug: "busan-haeundae-capsule-or-beach-train", enOnly: false, primaryMerchant: "klook", minPlaces: 5 },
    { slug: "fukuoka-airport-to-hakata", enOnly: false, primaryMerchant: "klook", minPlaces: 5 },
  ];

  for (const { slug, enOnly, primaryMerchant, minPlaces } of targets) {
    const data = JSON.parse(readFileSync(resolve(REPO_ROOT, `content/travel/${slug}.json`), "utf8"));
    assert.equal(Boolean(data.enOnly), enOnly, `unexpected enOnly flag on ${slug}`);
    assert.ok(data.en && data.en.title && data.en.description, `missing en translation on ${slug}`);
    assert.ok(Array.isArray(data.en.tldr) && data.en.tldr.length >= 3, `missing en.tldr on ${slug}`);
    assert.ok(Array.isArray(data.en.faqs) && data.en.faqs.length >= 4, `missing en.faqs on ${slug}`);
    const ticketPlaces = (data.places ?? []).filter((p) => Boolean(p.ticketHref));
    assert.ok(
      ticketPlaces.length >= minPlaces,
      `expected >= ${minPlaces} places with ticketHref on ${slug}, got ${ticketPlaces.length}`,
    );

    const enOffers = getAffiliatesForPage("travel", slug, { locale: "en" });
    assert.ok(enOffers.length >= 4, `expected >= 4 EN affiliate offers on ${slug}`);
    assert.equal(enOffers[0].merchant, primaryMerchant, `unexpected primary merchant on ${slug}`);
    assert.equal(enOffers[0].primary, true);
    assert.ok(
      enOffers.some((o) => o.merchant === "airalo" && o.subId.endsWith("_esim")),
      `${slug} missing Airalo eSIM offer`,
    );
    assert.ok(
      enOffers.some((o) => o.merchant === "tripcom"),
      `${slug} missing Trip.com hotel offer`,
    );
  }
});
