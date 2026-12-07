import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  CITY_HUB_SSR_LIMIT,
  buildCityHubFaq,
  buildCityHubMarkdown,
  buildCityHubMeta,
  buildCityHubSchema,
  buildExploreIndexFaq,
  buildExploreIndexSchema,
  computeCityHubStats,
  schemaTypeForCategory,
} from "../../lib/explore-seo.mjs";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { sanitizeSocialPlacePack } from "../../lib/social-places-filter.mjs";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGIN = "https://savvy.jeezlabs.io";

const CITY_LABELS = {
  taipei: { zh: "台北", en: "Taipei" },
  new_taipei: { zh: "新北", en: "New Taipei" },
  shanghai: { zh: "上海", en: "Shanghai" },
  beijing: { zh: "北京", en: "Beijing" },
  shenzhen: { zh: "深圳", en: "Shenzhen" },
  chengdu: { zh: "成都", en: "Chengdu" },
  guangzhou: { zh: "廣州", en: "Guangzhou" },
  hangzhou: { zh: "杭州", en: "Hangzhou" },
  chongqing: { zh: "重慶", en: "Chongqing" },
  xian: { zh: "西安", en: "Xi'an" },
  suzhou: { zh: "蘇州", en: "Suzhou" },
  xiamen: { zh: "廈門", en: "Xiamen" },
  kaohsiung: { zh: "高雄", en: "Kaohsiung" },
  taichung: { zh: "台中", en: "Taichung" },
  tainan: { zh: "台南", en: "Tainan" },
  chiayi: { zh: "嘉義", en: "Chiayi" },
  keelung: { zh: "基隆", en: "Keelung" },
  yilan: { zh: "宜蘭", en: "Yilan" },
  taoyuan: { zh: "桃園", en: "Taoyuan" },
  hsinchu: { zh: "新竹", en: "Hsinchu" },
  miaoli: { zh: "苗栗", en: "Miaoli" },
  changhua: { zh: "彰化", en: "Changhua" },
  nantou: { zh: "南投", en: "Nantou" },
  yunlin: { zh: "雲林", en: "Yunlin" },
  pingtung: { zh: "屏東", en: "Pingtung" },
  hualien: { zh: "花蓮", en: "Hualien" },
  taitung: { zh: "台東", en: "Taitung" },
  penghu: { zh: "澎湖", en: "Penghu" },
  kinmen: { zh: "金門", en: "Kinmen" },
  lienchiang: { zh: "馬祖", en: "Matsu" },
};

function loadJoinedPack() {
  const raw = JSON.parse(readFileSync(join(repoRoot, "lib/social-places.public.json"), "utf8"));
  const pack = sanitizeSocialPlacePack(raw);
  const linksByPlace = new Map();
  for (const link of pack.social_links) {
    const bucket = linksByPlace.get(link.savvy_place_id) ?? [];
    bucket.push(link);
    linksByPlace.set(link.savvy_place_id, bucket);
  }
  const places = pack.places
    .map((place) => ({ ...place, links: linksByPlace.get(place.savvy_place_id) ?? [] }))
    .filter((place) => place.links.length > 0);
  const byCity = new Map();
  for (const place of places) {
    const bucket = byCity.get(place.city) ?? [];
    bucket.push(place);
    byCity.set(place.city, bucket);
  }
  const cities = [...byCity.entries()].map(([id, list]) => ({
    id,
    labelZh: CITY_LABELS[id]?.zh ?? id,
    labelEn: CITY_LABELS[id]?.en ?? id,
    count: list.length,
  }));
  return { pack, places, byCity, cities };
}

test("all 30 active cities generate valid AEO/SEO/GEO JSON-LD with GeoCoordinates, FAQPage, and zero forbidden mentions", () => {
  const { pack, byCity, cities } = loadJoinedPack();
  assert.equal(cities.length, 30, `expected 30 active cities, found ${cities.length}`);

  const mainlandCities = new Set([
    "shanghai",
    "beijing",
    "shenzhen",
    "chengdu",
    "guangzhou",
    "hangzhou",
    "chongqing",
    "xian",
    "suzhou",
    "xiamen",
  ]);
  for (const expectedCity of ["taipei", "tainan", "taichung", "kaohsiung", ...mainlandCities]) {
    assert.ok(byCity.has(expectedCity), `missing expected city ${expectedCity}`);
  }

  for (const city of cities) {
    const cityPlaces = byCity.get(city.id);
    const topPlaces = cityPlaces.slice(0, CITY_HUB_SSR_LIMIT);
    const stats = computeCityHubStats(cityPlaces);
    const meta = buildCityHubMeta({ origin: ORIGIN, city, topPlaces, stats });
    const faqs = buildCityHubFaq({ city, topPlaces, stats });
    const schema = buildCityHubSchema({
      origin: ORIGIN,
      city,
      topPlaces,
      stats,
      meta,
      faqs,
      generatedAt: pack.generated_at,
    });

    assert.equal(meta.canonicalPath, `/explore/${city.id}`);
    assert.equal(meta.canonicalUrl, `${ORIGIN}/explore/${city.id}`);
    assert.match(meta.title, new RegExp(city.labelEn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(meta.title, /Savvy$/);
    assert.ok(meta.description.length >= 80 && meta.description.length <= 240, `${city.id} description length out of range`);

    assert.equal(schema["@context"], "https://schema.org");
    const graph = schema["@graph"];
    assert.ok(Array.isArray(graph), `${city.id} missing @graph`);

    const collection = graph.find((n) => n["@type"] === "CollectionPage");
    const breadcrumb = graph.find((n) => n["@type"] === "BreadcrumbList");
    const itemList = graph.find((n) => n["@type"] === "ItemList");
    const faqPage = graph.find((n) => n["@type"] === "FAQPage");

    assert.ok(collection, `${city.id} missing CollectionPage`);
    assert.ok(breadcrumb, `${city.id} missing BreadcrumbList`);
    assert.ok(itemList, `${city.id} missing ItemList`);
    assert.ok(faqPage, `${city.id} missing FAQPage`);

    assert.equal(breadcrumb.itemListElement.length, 3);
    assert.equal(breadcrumb.itemListElement[1].item, `${ORIGIN}/explore`);
    assert.equal(breadcrumb.itemListElement[2].item, `${ORIGIN}/explore/${city.id}`);

    assert.equal(itemList.numberOfItems, cityPlaces.length);
    assert.equal(itemList.itemListElement.length, topPlaces.length);
    assert.ok(itemList.itemListElement.length >= 1 && itemList.itemListElement.length <= CITY_HUB_SSR_LIMIT);

    for (const entry of itemList.itemListElement) {
      assert.equal(entry["@type"], "ListItem");
      assert.ok(entry.item, `${city.id} ListItem missing item`);
      assert.ok(
        [
          "Restaurant",
          "CafeOrCoffeeShop",
          "FoodEstablishment",
          "BarOrPub",
          "TouristAttraction",
          "Hotel",
          "Store",
          "LocalBusiness",
        ].includes(entry.item["@type"]),
        `${city.id} unexpected schema @type ${entry.item["@type"]}`,
      );
      assert.equal(entry.item.geo?.["@type"], "GeoCoordinates");
      assert.equal(typeof entry.item.geo.latitude, "number");
      assert.equal(typeof entry.item.geo.longitude, "number");
      assert.equal(entry.item.address?.["@type"], "PostalAddress");
      assert.equal(entry.item.address.addressCountry, mainlandCities.has(city.id) ? "CN" : "TW");
      assert.ok(typeof entry.item.description === "string" && entry.item.description.length > 0);
    }

    assert.ok(faqPage.mainEntity.length >= 4, `${city.id} expected >= 4 FAQ items`);
    if (mainlandCities.has(city.id)) {
      assert.equal(stats.isMainland, true, `${city.id} expected isMainland=true`);
      assert.ok(
        faqPage.mainEntity.some((q) => /Alipay|WeChat Pay/i.test(q.acceptedAnswer.text)),
        `${city.id} FAQ missing Mainland China payment/taxi guidance`,
      );
    } else {
      assert.equal(stats.isMainland, false, `${city.id} expected isMainland=false`);
    }

    const serializedSchema = safeJsonLd(schema);
    assert.equal(
      hasUnapprovedVendorMention(serializedSchema),
      false,
      `${city.id} JSON-LD leaked unapproved vendor mention`,
    );
    assert.equal(
      hasUnapprovedVendorMention(`${meta.title} ${meta.description}`),
      false,
      `${city.id} metadata leaked unapproved vendor mention`,
    );

    const md = buildCityHubMarkdown({
      origin: ORIGIN,
      city,
      topPlaces,
      stats,
      meta,
      faqs,
      allCities: cities,
      generatedAt: pack.generated_at,
    });
    assert.match(md, /^# Best /);
    assert.ok(md.length > 400, `${city.id} markdown unexpectedly short`);
    assert.equal(hasUnapprovedVendorMention(md), false, `${city.id} markdown leaked vendor mention`);
  }
});

test("/explore index JSON-LD includes FAQPage, GeoCoordinates ItemList, and zero forbidden mentions", () => {
  const { pack, places, cities } = loadJoinedPack();
  const cityLabelsById = Object.fromEntries(cities.map((c) => [c.id, { labelEn: c.labelEn }]));
  const faqs = buildExploreIndexFaq({ summary: pack.summary, cities });
  const schema = buildExploreIndexSchema({
    origin: ORIGIN,
    title: "無業配創作者美食地圖｜Savvy",
    description: "過濾業配與公關文的真實社群美食地圖。",
    generatedAt: pack.generated_at,
    summary: pack.summary,
    initialPlaces: places.slice(0, 16),
    cityLabelsById,
    faqs,
  });

  const graph = schema["@graph"];
  const faqPage = graph.find((n) => n["@type"] === "FAQPage");
  const itemList = graph.find((n) => n["@type"] === "ItemList");
  assert.ok(faqPage && faqPage.mainEntity.length >= 4);
  assert.ok(itemList && itemList.itemListElement.length === 16);
  for (const li of itemList.itemListElement) {
    assert.equal(li.item.geo?.["@type"], "GeoCoordinates");
    assert.equal(typeof li.item.geo.latitude, "number");
    assert.equal(typeof li.item.geo.longitude, "number");
  }
  const json = safeJsonLd(schema);
  assert.equal(hasUnapprovedVendorMention(json), false);
});

test("schemaTypeForCategory maps all known categories to valid Schema.org types", () => {
  assert.equal(schemaTypeForCategory("restaurant"), "Restaurant");
  assert.equal(schemaTypeForCategory("cafe"), "CafeOrCoffeeShop");
  assert.equal(schemaTypeForCategory("dessert"), "FoodEstablishment");
  assert.equal(schemaTypeForCategory("bar"), "BarOrPub");
  assert.equal(schemaTypeForCategory("night_market"), "FoodEstablishment");
  assert.equal(schemaTypeForCategory("attraction"), "TouristAttraction");
  assert.equal(schemaTypeForCategory("hotel"), "Hotel");
  assert.equal(schemaTypeForCategory("shopping"), "Store");
  assert.equal(schemaTypeForCategory("other"), "LocalBusiness");
});

test("wiring check: sitemap, city hub route, explore page, markdown/llms.txt, and cache headers cover /explore/[city]", () => {
  const sitemapSrc = readFileSync(join(repoRoot, "app/sitemap.ts"), "utf8");
  const cityPageSrc = readFileSync(join(repoRoot, "app/explore/[city]/page.tsx"), "utf8");
  const explorePageSrc = readFileSync(join(repoRoot, "app/explore/page.tsx"), "utf8");
  const markdownSrc = readFileSync(join(repoRoot, "lib/markdown.ts"), "utf8");
  const nextConfigSrc = readFileSync(join(repoRoot, "next.config.ts"), "utf8");

  assert.match(sitemapSrc, /\/explore\/\$\{city\.id\}/);
  assert.match(cityPageSrc, /export const dynamicParams = false/);
  assert.match(cityPageSrc, /export function generateStaticParams/);
  assert.match(cityPageSrc, /buildCityHubSchema/);
  assert.match(explorePageSrc, /buildExploreIndexSchema/);
  assert.match(explorePageSrc, /href=\{`\/explore\/\$\{city\.id\}`\}/);
  assert.match(markdownSrc, /if \(path\.startsWith\("\/explore\/"\)\)/);
  assert.match(markdownSrc, /\/explore\/\$\{city\.id\}\.md/);
  assert.match(nextConfigSrc, /source:\s*"\/explore\/:path\*"/);
});

test("property (100+ seeded cases): safeJsonLd blocks script breakout & GeoCoordinates rejects NaN/out-of-range coords", () => {
  const xssPayloads = [
    "</script><script>alert(1)</script>",
    "</SCRIPT><img src=x onerror=alert(1)>",
    "<!-- </script> -->",
    "Best <ramen> & </script> Spot 🍜",
  ];
  const badCoords = [
    { lat: Number.NaN, lng: 121.5 },
    { lat: 25.0, lng: Number.POSITIVE_INFINITY },
    { lat: 95, lng: 121.5 },
    { lat: -95, lng: 121.5 },
    { lat: 25.0, lng: 185 },
    { lat: 25.0, lng: -185 },
  ];
  const city = { id: "taipei", labelZh: "台北", labelEn: "Taipei", count: 1, isMainland: false };

  for (let i = 0; i < 100; i++) {
    const payload = xssPayloads[i % xssPayloads.length];
    const useBadCoord = i % 2 === 0;
    const coord = useBadCoord ? badCoords[i % badCoords.length] : { lat: 25.04 + (i % 10) * 0.001, lng: 121.52 };
    const place = {
      savvy_place_id: `svp_taipei_xss_${i}`,
      canonical_name: `${payload} #${i}`,
      localized_names: { zh_hant: payload, zh_hans: null, en: `En ${payload}` },
      category: "restaurant",
      city: "taipei",
      district: "大安區",
      address: `台北市 ${payload}`,
      region_jurisdiction: "TW",
      canonical_wgs84: coord,
      unbiased_consensus: {
        summary: payload,
        summary_en: `${"🍜".repeat(90)}${payload}`,
        highlights: [payload],
        caveats: [payload],
        must_order: [{ en: `Dish ${payload}`, local: "招牌麵" }],
        anti_ad_badge: { quarantined_count: 1, verified_source_count: 1, zero_paid_ads: true, label_zh: "無業配", label_en: "Ad-Free" },
        source_count: 1,
        creator_count: 1,
      },
      links: [{ creator_handle: "@savvysave_", platform: "threads", canonical_url: "https://www.threads.com/@savvysave_/post/DRk9mXpA2bC" }],
    };

    const stats = computeCityHubStats([place]);
    const meta = buildCityHubMeta({ origin: ORIGIN, city, topPlaces: [place], stats });
    const faqs = buildCityHubFaq({ city, topPlaces: [place], stats });
    const schema = buildCityHubSchema({
      origin: ORIGIN,
      city,
      topPlaces: [place],
      stats,
      meta,
      faqs,
      generatedAt: "2026-12-07T00:00:00Z",
    });

    const item = schema["@graph"].find((n) => n["@type"] === "ItemList").itemListElement[0].item;
    if (useBadCoord) {
      assert.equal(item.geo, undefined, `invalid coord ${JSON.stringify(coord)} must NOT emit GeoCoordinates`);
    } else {
      assert.equal(item.geo["@type"], "GeoCoordinates");
      assert.ok(item.geo.latitude >= -90 && item.geo.latitude <= 90);
      assert.ok(item.geo.longitude >= -180 && item.geo.longitude <= 180);
    }

    const serialized = safeJsonLd(schema);
    assert.equal(/<\/script/i.test(serialized), false, "safeJsonLd must never contain raw </script");
    assert.equal(serialized.includes("<"), false, "safeJsonLd must escape every < character");
    assert.doesNotThrow(() => JSON.parse(serialized), "safeJsonLd output must remain valid JSON");
    assert.equal(hasUnapprovedVendorMention(serialized), false);
  }
});

test("Turbopack-safe vendor token invariant: zero literal disallowed vendor words in explore source files", () => {
  const files = [
    "lib/social-places-filter.mjs",
    "lib/social-places.ts",
    "lib/explore-seo.mjs",
    "app/explore/page.tsx",
    "app/explore/ExploreClient.tsx",
    "app/explore/[city]/page.tsx",
  ];
  for (const rel of files) {
    const src = readFileSync(join(repoRoot, rel), "utf8");
    assert.equal(
      hasUnapprovedVendorMention(src),
      false,
      `${rel} must never contain literal disallowed vendor mentions`,
    );
  }
});
