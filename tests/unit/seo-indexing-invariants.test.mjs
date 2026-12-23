import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGIN = "https://savvy.jeezlabs.io";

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

const { NextRequest } = await import("next/server");
const placeSeoMod = await import("../../lib/place-seo.mjs");
const exploreSeoMod = await import("../../lib/explore-seo.mjs");
const socialPlacesMod = await import("../../lib/social-places.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const robotsMod = await import("../../app/robots.ts");
const proxyMod = await import("../../proxy.ts");
const siteMod = await import("../../app/site.ts");

function makeReq(path, { method = "GET", accept = "*/*" } = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method,
    headers: accept ? { Accept: accept } : {},
  });
}

test("SEO invariant (a): Store-Review Substance /place/* gate indexes rich store reviews (including rich single-review spots) while noindexing thin boilerplate stubs (incl. GSC-rejected URLs) and preserving HTTP 200 resolution for all eligible places", () => {
  const eligible = socialPlacesMod.getVerifiedEligibleSocialPlaces();
  const indexable = socialPlacesMod.getIndexableVerifiedSocialPlaces();
  const sitemapEntries = sitemapMod.default();
  const sitemapPlaces = sitemapEntries.filter((e) => e.url.startsWith(`${ORIGIN}/place/`));

  assert.ok(eligible.length >= 7000, `expected >= 7,000 eligible places, got ${eligible.length}`);
  assert.ok(
    indexable.length >= 1800 && indexable.length <= 3200 && indexable.length < eligible.length,
    `expected Store-Review indexable /place/* between 1,800 and 3,200, got ${indexable.length}`,
  );
  assert.equal(sitemapPlaces.length, indexable.length);

  // Store-Review Substance proof: rich single-review store pages stay indexable (not author-count-only)
  const singleReviewIndexed = indexable.filter((p) => p.unbiased_consensus.source_count === 1);
  assert.ok(
    singleReviewIndexed.length >= 300,
    `expected >= 300 rich single-review places indexed under Store-Review gate, got ${singleReviewIndexed.length}`,
  );

  // Every GSC click-getter whitelist ID is present in the indexable set and sitemap
  const indexableIds = new Set(indexable.map((p) => p.savvy_place_id));
  for (const id of placeSeoMod.GSC_INDEXABLE_PLACE_WHITELIST) {
    assert.ok(indexableIds.has(id), `GSC whitelist place ${id} missing from indexable set`);
  }

  // Real GSC "Crawled - currently not indexed" boilerplate stubs stay noindex & out of sitemap while resolving HTTP 200
  const gscRejectedStubs = [
    "svp_beijing_mai_bar_7ae6ad70",
    "svp_hsinchu_poi_26642a4e",
    "svp_beijing_poi_f51672c6",
  ];
  for (const id of gscRejectedStubs) {
    const resolved = socialPlacesMod.getVerifiedSocialPlaceBySlug(id);
    assert.ok(resolved, `GSC-rejected stub ${id} must still resolve HTTP 200`);
    assert.equal(placeSeoMod.isVerifiedPlaceIndexable(resolved), false, `${id} must be noindex`);
    assert.equal(indexableIds.has(id), false, `${id} must be excluded from sitemap`);
  }

  // Every indexed place either is whitelisted or strictly satisfies Store-Review richness gate
  for (const place of indexable) {
    assert.equal(placeSeoMod.isVerifiedPlaceIndexable(place), true);
    if (placeSeoMod.GSC_INDEXABLE_PLACE_WHITELIST.has(place.savvy_place_id)) continue;
    const addr = typeof place.address === "string" ? place.address.trim() : "";
    assert.ok(addr.length >= 4, `${place.savvy_place_id} failed address >= 4 gate (${addr})`);
    assert.ok(
      typeof place.canonical_wgs84?.lat === "number" &&
        typeof place.canonical_wgs84?.lng === "number" &&
        Number.isFinite(place.canonical_wgs84.lat) &&
        Number.isFinite(place.canonical_wgs84.lng),
      `${place.savvy_place_id} failed valid geo gate`,
    );
    assert.ok(typeof place.city === "string" && place.city.trim().length > 0, `${place.savvy_place_id} failed city gate`);
    const c = place.unbiased_consensus;
    const summaryEn = c.summary_en?.trim() || "";
    const summaryZh = c.summary?.trim() || "";
    const dishCount = Array.isArray(c.must_order) ? c.must_order.length : 0;
    const isMultiReview = c.source_count >= 2 && (summaryEn.length >= 60 || summaryZh.length >= 40);
    const isRichSingleReview = dishCount >= 2 && summaryEn.length >= 80;
    assert.ok(
      isMultiReview || isRichSingleReview,
      `${place.savvy_place_id} failed Store-Review substance gate`,
    );
  }

  // Incomplete stubs (no address or thin boilerplate) are excluded from sitemap but remain resolvable
  const nonIndexableSample = eligible
    .filter((p) => !indexableIds.has(p.savvy_place_id))
    .slice(0, 50);
  assert.ok(nonIndexableSample.length === 50);
  for (const place of nonIndexableSample) {
    assert.equal(placeSeoMod.isVerifiedPlaceIndexable(place), false);
    assert.ok(
      socialPlacesMod.getVerifiedSocialPlaceBySlug(place.savvy_place_id),
      `non-indexable stub ${place.savvy_place_id} must still resolve (never 404)`,
    );
  }
});

test("SEO invariant (a2): sitemap.xml orders core/travel/metro/posts hubs before /place/*, splits cleanly into 5 disjoint sitemaps in /sitemap-index.xml, escapes XML, and homepage links /zh-tw/travel & /en/metro", () => {
  const coreEntries = sitemapMod.getCoreSitemapEntries();
  const travelEntries = sitemapMod.getTravelSitemapEntries();
  const metroEntries = sitemapMod.getMetroSitemapEntries();
  const postsEntries = sitemapMod.getPostsSitemapEntries();
  const placeEntries = sitemapMod.getPlaceSitemapEntries();
  const allEntries = sitemapMod.default();

  // Exact 5-way disjoint partition: core + travel + metro + posts + places === full sitemap (0 duplicates)
  const splitBuckets = [coreEntries, travelEntries, metroEntries, postsEntries, placeEntries];
  const combinedCount = splitBuckets.reduce((sum, list) => sum + list.length, 0);
  assert.equal(allEntries.length, combinedCount);
  const seenUrls = new Set();
  for (const list of splitBuckets) {
    assert.ok(list.length > 0, "every split sitemap must be non-empty");
    for (const entry of list) {
      assert.equal(seenUrls.has(entry.url), false, `duplicate URL across split sitemaps: ${entry.url}`);
      seenUrls.add(entry.url);
    }
  }
  assert.equal(seenUrls.size, allEntries.length);

  assert.equal(
    coreEntries.some((e) => e.url.startsWith(`${ORIGIN}/place/`)),
    false,
    "sitemap-core.xml must contain zero /place/* URLs",
  );
  assert.equal(
    placeEntries.every((e) => e.url.startsWith(`${ORIGIN}/place/`)),
    true,
    "sitemap-places.xml must contain only /place/* URLs",
  );

  // Ordering invariant: EVERY non-place URL appears strictly before the first /place/* URL
  const nonPlaceCount =
    coreEntries.length + travelEntries.length + metroEntries.length + postsEntries.length;
  const firstPlaceIdx = allEntries.findIndex((e) => e.url.startsWith(`${ORIGIN}/place/`));
  assert.equal(
    firstPlaceIdx,
    nonPlaceCount,
    `expected first /place/* at index ${nonPlaceCount}, got ${firstPlaceIdx}`,
  );
  for (const coreUrl of [
    `${ORIGIN}/`,
    `${ORIGIN}/zh-tw/travel`,
    `${ORIGIN}/en/travel`,
    `${ORIGIN}/metro`,
    `${ORIGIN}/en/metro`,
    `${ORIGIN}/explore`,
    `${ORIGIN}/zh-tw/posts`,
  ]) {
    const idx = allEntries.findIndex((e) => e.url === coreUrl);
    assert.ok(idx >= 0 && idx < firstPlaceIdx, `${coreUrl} must appear before /place/* (idx=${idx}, firstPlace=${firstPlaceIdx})`);
  }

  // Place entries are ranked highest-signal first (monotonically non-increasing)
  for (let i = 1; i < Math.min(placeEntries.length, 200); i += 1) {
    const prevSlug = placeEntries[i - 1].url.slice(`${ORIGIN}/place/`.length);
    const currSlug = placeEntries[i].url.slice(`${ORIGIN}/place/`.length);
    const prevScore = placeSeoMod.scorePlaceSignal(socialPlacesMod.getVerifiedSocialPlaceBySlug(prevSlug));
    const currScore = placeSeoMod.scorePlaceSignal(socialPlacesMod.getVerifiedSocialPlaceBySlug(currSlug));
    assert.ok(prevScore >= currScore, `non-monotonic place sitemap rank at ${i}: ${prevSlug} (${prevScore}) < ${currSlug} (${currScore})`);
  }

  // XML renderer properly escapes special characters & omits invalid Date lastmod
  const escapedXml = sitemapMod.renderSitemapXml([
    { url: `${ORIGIN}/test?a=1&b=<tag>"'`, lastModified: "2026-12-17" },
    { url: `${ORIGIN}/no-date`, lastModified: new Date("invalid") },
  ]);
  assert.ok(escapedXml.includes("&amp;b=&lt;tag&gt;&quot;&apos;"));
  assert.equal(escapedXml.includes("Invalid Date"), false);

  // Split sitemap responses carry XML headers & pass straight through proxy.ts
  const coreRes = sitemapMod.buildSitemapXmlResponse(coreEntries);
  assert.equal(coreRes.status, 200);
  assert.equal(coreRes.headers.get("content-type"), "application/xml; charset=utf-8");
  const indexRes = sitemapMod.buildSitemapIndexXmlResponse();
  assert.equal(indexRes.status, 200);
  assert.equal(indexRes.headers.get("content-type"), "application/xml; charset=utf-8");
  const indexXml = sitemapMod.renderSitemapIndexXml(sitemapMod.getSitemapIndexEntries());
  assert.match(indexXml, /<sitemapindex xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const expectedChildSitemaps = [
    "/sitemap-core.xml",
    "/sitemap-travel.xml",
    "/sitemap-metro.xml",
    "/sitemap-posts.xml",
    "/sitemap-places.xml",
  ];
  for (const childPath of expectedChildSitemaps) {
    assert.ok(indexXml.includes(`<loc>${ORIGIN}${childPath}</loc>`), `sitemap-index.xml missing ${childPath}`);
  }
  for (const path of ["/sitemap-index.xml", ...expectedChildSitemaps]) {
    const proxyRes = proxyMod.proxy(makeReq(path, { accept: "application/xml" }));
    assert.equal(proxyRes.status, 200, `proxy must pass through ${path} cleanly`);
  }

  // BoFu comparison & GEO data report guides are promoted near the top of sitemap-core.xml (top 50)
  const firstMetroIdx = allEntries.findIndex((e) => e.url === `${ORIGIN}/metro`);
  for (const bofuUrl of [
    `${ORIGIN}/zh-tw/guides/food-map-apps-comparison-2026`,
    `${ORIGIN}/en/guides/mapstr-alternatives`,
    `${ORIGIN}/en/guides/triply-vs-savvy`,
    `${ORIGIN}/en/guides/food-creator-consensus-data-report-2026`,
  ]) {
    const idx = coreEntries.findIndex((e) => e.url === bofuUrl);
    const allIdx = allEntries.findIndex((e) => e.url === bofuUrl);
    assert.ok(
      idx >= 0 && idx < 50 && allIdx < firstMetroIdx,
      `${bofuUrl} must be prioritized in top 50 before /metro (coreIdx=${idx}, allIdx=${allIdx}, firstMetro=${firstMetroIdx})`,
    );
  }

  // Homepage and global SiteFooter wire getFeaturedBofuGuideLinks() from app/site.ts,
  // and every returned href across all 5 locales resolves to a live sitemap URL
  const homeSrc = readFileSync(join(repoRoot, "app/components/ExploreHomeView.tsx"), "utf8");
  const chromeSrc = readFileSync(join(repoRoot, "app/SiteChrome.tsx"), "utf8");
  assert.match(homeSrc, /href="\/zh-tw\/travel"/);
  assert.match(homeSrc, /href="\/en\/metro"/);
  assert.match(homeSrc, /href="\/metro"/);
  assert.match(homeSrc, /getFeaturedBofuGuideLinks\(/);
  assert.match(chromeSrc, /getFeaturedBofuGuideLinks\(/);

  const coreUrlSet = new Set(coreEntries.map((e) => e.url));
  const featuredHrefs = new Set();
  for (const locale of siteMod.SITE_LANGS) {
    const links = siteMod.getFeaturedBofuGuideLinks(locale);
    assert.ok(links.length >= 2, `expected >= 2 BoFu links for ${locale}`);
    for (const link of links) {
      assert.ok(
        coreUrlSet.has(`${ORIGIN}${link.href}`),
        `featured BoFu link ${link.href} (${locale}) missing from sitemap-core.xml`,
      );
      featuredHrefs.add(link.href);
    }
  }
  for (const requiredHref of [
    "/zh-tw/guides/food-map-apps-comparison-2026",
    "/zh-tw/guides/food-creator-consensus-data-report-2026",
    "/en/guides/mapstr-alternatives",
    "/en/guides/triply-vs-savvy",
    "/en/guides/food-creator-consensus-data-report-2026",
  ]) {
    assert.ok(featuredHrefs.has(requiredHref), `getFeaturedBofuGuideLinks missing ${requiredHref}`);
  }

  // Sitemap index XML escaping & invalid-date boundary guard + never references /sitemap.xml
  const idxEntries = sitemapMod.getSitemapIndexEntries();
  assert.equal(idxEntries.some((e) => e.url.endsWith("/sitemap.xml")), false);
  const escapedIndexXml = sitemapMod.renderSitemapIndexXml([
    { url: `${ORIGIN}/s?a=1&b=<x>`, lastModified: new Date("invalid") },
  ]);
  assert.ok(escapedIndexXml.includes("&amp;b=&lt;x&gt;"));
  assert.equal(escapedIndexXml.includes("Invalid Date"), false);
});

test("SEO invariant (b): BFS from /explore/[city] top-16 seeds + getRelatedVerifiedPlacesInCity reaches 100% (0 orphans) of all indexed /place/* pages", () => {
  const indexable = socialPlacesMod.getIndexableVerifiedSocialPlaces();
  const cities = socialPlacesMod.getSocialCities();

  const indexableByCity = new Map();
  for (const p of indexable) {
    const bucket = indexableByCity.get(p.city) ?? [];
    bucket.push(p);
    indexableByCity.set(p.city, bucket);
  }

  let totalReachable = 0;
  let totalOrphans = 0;
  const orphanExamples = [];

  for (const city of cities) {
    const cityIndexed = indexableByCity.get(city.id) ?? [];
    if (cityIndexed.length === 0) continue;

    const cityTop = socialPlacesMod
      .getVerifiedSocialPlaces({ city: city.id })
      .slice(0, exploreSeoMod.CITY_HUB_SSR_LIMIT);

    // Seed BFS from every /place/* linked on /explore/[city] (including non-indexable cards that link into the indexed ring)
    const visited = new Set();
    const queue = [];
    for (const seed of cityTop) {
      if (!visited.has(seed.savvy_place_id)) {
        visited.add(seed.savvy_place_id);
        queue.push(seed);
      }
    }

    while (queue.length > 0) {
      const curr = queue.shift();
      const neighbors = socialPlacesMod.getRelatedVerifiedPlacesInCity(curr, 6);
      for (const nxt of neighbors) {
        assert.notEqual(nxt.savvy_place_id, curr.savvy_place_id, `self-loop on ${curr.savvy_place_id}`);
        if (!visited.has(nxt.savvy_place_id)) {
          visited.add(nxt.savvy_place_id);
          queue.push(nxt);
        }
      }
    }

    for (const place of cityIndexed) {
      if (visited.has(place.savvy_place_id)) {
        totalReachable += 1;
      } else {
        totalOrphans += 1;
        if (orphanExamples.length < 10) orphanExamples.push(`${city.id}/${place.savvy_place_id}`);
      }
    }
  }

  assert.equal(
    totalOrphans,
    0,
    `expected 0 crawl orphans among ${indexable.length} indexed /place/* pages, found ${totalOrphans}: ${orphanExamples.join(", ")}`,
  );
  assert.equal(totalReachable, indexable.length);
});

test("SEO invariant (c): sitemap.ts excludes duplicate travel guide & 25 station-mirror posts while keeping all 26 thematic posts and root trailing-slash parity", () => {
  const entries = sitemapMod.default();
  const urls = new Set(entries.map((e) => e.url));

  assert.ok(urls.has(`${ORIGIN}/`), "root URL must have trailing-slash parity");
  assert.equal(
    urls.has(`${ORIGIN}/zh-tw/travel/taipei-mrt-zhongxiao-xinsheng`),
    false,
    "duplicate travel guide taipei-mrt-zhongxiao-xinsheng must be excluded from sitemap",
  );
  assert.ok(
    urls.has(`${ORIGIN}/zh-tw/travel/taipei-zhongxiao-xinsheng-food`),
    "canonical taipei-zhongxiao-xinsheng-food must remain in sitemap",
  );

  // All 25 station-mirror posts excluded
  assert.equal(sitemapMod.EXCLUDED_STATION_MIRROR_POST_SLUGS.size, 25);
  for (const slug of sitemapMod.EXCLUDED_STATION_MIRROR_POST_SLUGS) {
    assert.equal(
      urls.has(`${ORIGIN}/zh-tw/posts/${slug}`),
      false,
      `station-mirror post /zh-tw/posts/${slug} must be excluded from sitemap`,
    );
  }

  // Protected thematic winners & non-station posts remain in sitemap
  const protectedPosts = [
    "taipei-coffee-festival-top-10",
    "taipei-lamb-hot-pot-top-6",
    "taipei-sesame-oil-chicken-top-6",
    "taipei-ginger-duck-hot-pot-top-6",
    "jensen-huang-taiwan-night-market-food-part-1",
    "taipei-hot-pot-top-10",
    "taiwan-beef-noodles-top-10",
    "shanghai-east-nanjing-road-bund-food-guide",
    "shanghai-peoples-square-food-guide",
  ];
  for (const slug of protectedPosts) {
    assert.ok(
      urls.has(`${ORIGIN}/zh-tw/posts/${slug}`),
      `protected thematic post /zh-tw/posts/${slug} must stay in sitemap`,
    );
  }

  const sitemapPosts = entries.filter((e) => e.url.startsWith(`${ORIGIN}/zh-tw/posts/`));
  assert.equal(sitemapPosts.length, 26, `expected exactly 26 /zh-tw/posts/* in sitemap, got ${sitemapPosts.length}`);
});

test("SEO invariant (d): robots.ts blocks parameterized duplicates and explicitly allows all AI crawlers", () => {
  const config = robotsMod.default();
  const byAgent = new Map(config.rules.map((r) => [r.userAgent, r]));

  const requiredAiAgents = [
    "*",
    "OAI-SearchBot",
    "ChatGPT-User",
    "GPTBot",
    "Claude-SearchBot",
    "Claude-User",
    "ClaudeBot",
    "PerplexityBot",
    "Perplexity-User",
    "Bravebot",
    "Applebot",
    "Applebot-Extended",
    "Meta-ExternalAgent",
    "DuckAssistBot",
  ];

  for (const agent of requiredAiAgents) {
    const rule = byAgent.get(agent);
    assert.ok(rule, `robots.ts missing rule for ${agent}`);
    assert.equal(rule.allow, "/");
    for (const paramRule of ["/*?*place=", "/*?*city=", "/*?*lang="]) {
      assert.ok(
        rule.disallow.includes(paramRule),
        `robots.ts must disallow ${paramRule} for ${agent}`,
      );
    }
  }
});

test("SEO invariant (e): proxy.ts sets X-Robots-Tag: noindex, follow + canonical Link header on .md responses and forwards x-savvy-locale", () => {
  const mdCases = [
    ["/index.md", `${ORIGIN}/`],
    ["/metro/shuanglian.md", `${ORIGIN}/metro/shuanglian`],
    ["/en/metro/shuanglian.md", `${ORIGIN}/en/metro/shuanglian`],
    ["/explore/taipei.md", `${ORIGIN}/explore/taipei`],
  ];

  for (const [path, expectedCanonical] of mdCases) {
    const res = proxyMod.proxy(makeReq(path));
    assert.equal(res.status, 200, path);
    assert.equal(res.headers.get("X-Robots-Tag"), "noindex, follow", `${path} missing X-Robots-Tag`);
    const link = res.headers.get("Link") ?? "";
    assert.ok(link.includes('</llms.txt>; rel="describedby"'), `${path} missing describedby Link`);
    assert.ok(
      link.includes(`<${expectedCanonical}>; rel="canonical"`),
      `${path} missing canonical Link to ${expectedCanonical}; got ${link}`,
    );
  }

  // Negotiated markdown also carries X-Robots-Tag + canonical Link
  const neg = proxyMod.proxy(makeReq("/metro/shuanglian", { accept: "text/markdown" }));
  assert.equal(neg.status, 200);
  assert.equal(neg.headers.get("X-Robots-Tag"), "noindex, follow");
  assert.ok((neg.headers.get("Link") ?? "").includes(`<${ORIGIN}/metro/shuanglian>; rel="canonical"`));

  // HTML pass-through forwards x-savvy-locale request header override across all 5 locales without breaking caching
  const enHtml = proxyMod.proxy(makeReq("/en/metro/shuanglian", { accept: "text/html" }));
  assert.equal(enHtml.headers.get("x-middleware-request-x-savvy-locale"), "en");
  const zhHtml = proxyMod.proxy(makeReq("/metro/shuanglian", { accept: "text/html" }));
  assert.equal(zhHtml.headers.get("x-middleware-request-x-savvy-locale"), "zh-Hant");
  const zhCnHtml = proxyMod.proxy(makeReq("/zh-cn/metro/shuanglian", { accept: "text/html" }));
  assert.equal(zhCnHtml.headers.get("x-middleware-request-x-savvy-locale"), "zh-Hans");
  const jaHtml = proxyMod.proxy(makeReq("/ja/metro/shuanglian", { accept: "text/html" }));
  assert.equal(jaHtml.headers.get("x-middleware-request-x-savvy-locale"), "ja");
  const koHtml = proxyMod.proxy(makeReq("/ko/metro/shuanglian", { accept: "text/html" }));
  assert.equal(koHtml.headers.get("x-middleware-request-x-savvy-locale"), "ko");
});

test("SEO invariant (f): meta descriptions <=155 chars & concise titles across all indexable /place/* and all 81 /explore/[city] hubs + food schema enrichment", () => {
  const summary = socialPlacesMod.getSocialPlaceSummary();
  const cities = socialPlacesMod.getSocialCities();

  for (const city of cities) {
    const cityPlaces = socialPlacesMod.getVerifiedSocialPlaces({ city: city.id });
    const topPlaces = cityPlaces.slice(0, exploreSeoMod.CITY_HUB_SSR_LIMIT);
    const stats = exploreSeoMod.computeCityHubStats(cityPlaces);
    const meta = exploreSeoMod.buildCityHubMeta({ origin: ORIGIN, city, topPlaces, stats });
    assert.ok(
      meta.description.length >= 80 && meta.description.length <= 155,
      `/explore/${city.id} description length ${meta.description.length} outside [80, 155]: ${meta.description}`,
    );
  }

  const indexable = socialPlacesMod.getIndexableVerifiedSocialPlaces();
  for (const place of indexable) {
    const city = placeSeoMod.resolvePlaceCityFacet(place, socialPlacesMod.getSocialCityById(place.city));
    const meta = placeSeoMod.buildPlaceMeta({ origin: ORIGIN, place, city });
    assert.ok(
      meta.description.length >= 55 && meta.description.length <= 155,
      `/place/${place.savvy_place_id} description length ${meta.description.length} outside [55, 155]: ${meta.description}`,
    );
    assert.ok(
      meta.title.length <= 65,
      `/place/${place.savvy_place_id} title too long (${meta.title.length}): ${meta.title}`,
    );
  }

  // Enriched Restaurant JSON-LD carries image, servesCuisine, and priceRange
  const sampleRestaurant = indexable.find((p) => p.category === "restaurant");
  assert.ok(sampleRestaurant);
  const city = socialPlacesMod.getSocialCityById(sampleRestaurant.city);
  const meta = placeSeoMod.buildPlaceMeta({ origin: ORIGIN, place: sampleRestaurant, city });
  const faqs = placeSeoMod.buildPlaceFaq({
    place: sampleRestaurant,
    city,
    meta,
    highlights: placeSeoMod.cleanPlaceHighlights(sampleRestaurant),
    caveats: placeSeoMod.cleanPlaceCaveats(sampleRestaurant),
  });
  const schema = placeSeoMod.buildPlaceSchema({
    origin: ORIGIN,
    place: sampleRestaurant,
    city,
    meta,
    faqs,
    generatedAt: summary.generated_at,
  });
  const placeNode = schema["@graph"].find((n) => n["@id"] === `${meta.canonicalUrl}#place`);
  assert.ok(typeof placeNode.image === "string" && placeNode.image.startsWith("https://"));
  assert.ok(placeNode.servesCuisine, "Restaurant schema must include servesCuisine");
  assert.ok(placeNode.priceRange, "Restaurant schema must include priceRange");
});

test("SEO invariant (g): app/layout.tsx emits sitewide Organization JSON-LD, drops global VFX scripts, stays static-safe, and app/place/[slug]/page.tsx wires noindex + BookingCta without crawlable .md anchor", () => {
  const layoutSrc = readFileSync(join(repoRoot, "app/layout.tsx"), "utf8");
  assert.match(layoutSrc, /"@type":\s*"Organization"/);
  assert.match(layoutSrc, /#organization/);
  assert.match(layoutSrc, /https:\/\/jeezlabs\.io/);
  assert.match(layoutSrc, /https:\/\/sav-e\.app/);
  assert.match(layoutSrc, /https:\/\/www\.threads\.com\/@savvysave_/);
  assert.match(layoutSrc, /APP_STORE_URL/);
  assert.equal(layoutSrc.includes("/trips/vendor/sakuga-vfx/core.js"), false, "sakuga-vfx must be removed from RootLayout");
  assert.equal(layoutSrc.includes("/assets/sakura-effects.js"), false, "sakura-effects must be removed from RootLayout");
  assert.equal(/from\s+["']next\/headers["']/.test(layoutSrc), false, "RootLayout must stay static-safe (no next/headers call)");

  const placePageSrc = readFileSync(join(repoRoot, "app/place/[slug]/page.tsx"), "utf8");
  assert.match(placePageSrc, /isVerifiedPlaceIndexable/);
  assert.match(placePageSrc, /robots:\s*\{\s*index:\s*false,\s*follow:\s*true\s*\}/);
  assert.match(placePageSrc, /<BookingCta/);
  assert.match(placePageSrc, /getExploreAffiliatesForCity/);
  assert.equal(
    placePageSrc.includes('href={`${meta.canonicalPath}.md`}'),
    false,
    "place page must not render crawlable raw .md <a> links",
  );
});
