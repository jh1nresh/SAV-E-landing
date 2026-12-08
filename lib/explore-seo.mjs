/**
 * Shared SEO / AEO / GEO metadata, Schema.org JSON-LD, FAQ, and Markdown builders
 * for `/explore` and `/explore/[city]` static city hub pages.
 *
 * Pure ES module (no Node fs imports) so Server Components, proxy/markdown handlers,
 * and `node --test` unit tests share the exact same canonical output.
 */

import {
  getCityRegistryEntry,
  groupCitiesByRegion,
} from "./explore-cities.mjs";
import { safeTruncate } from "./social-places-filter.mjs";

export const CITY_HUB_SSR_LIMIT = 16;

const CATEGORY_SCHEMA_TYPES = Object.assign(Object.create(null), {
  restaurant: "Restaurant",
  cafe: "CafeOrCoffeeShop",
  dessert: "FoodEstablishment",
  bar: "BarOrPub",
  night_market: "FoodEstablishment",
  attraction: "TouristAttraction",
  hotel: "Hotel",
  shopping: "Store",
  street_walk: "TouristAttraction",
  other: "LocalBusiness",
});

export const EXPLORE_CATEGORY_LABELS = {
  restaurant: { zh: "餐廳", zhHans: "餐厅", en: "Restaurant", ja: "レストラン", ko: "식당" },
  cafe: { zh: "咖啡", zhHans: "咖啡", en: "Cafe", ja: "カフェ", ko: "카페" },
  dessert: { zh: "甜點", zhHans: "甜点", en: "Dessert", ja: "スイーツ", ko: "디저트" },
  bar: { zh: "酒吧", zhHans: "酒吧", en: "Bar", ja: "バー", ko: "바" },
  night_market: { zh: "夜市", zhHans: "夜市", en: "Night Market", ja: "夜市", ko: "야시장" },
  attraction: { zh: "景點", zhHans: "景点", en: "Attraction", ja: "観光スポット", ko: "명소" },
  hotel: { zh: "住宿", zhHans: "住宿", en: "Hotel", ja: "ホテル", ko: "숙소" },
  shopping: { zh: "逛街", zhHans: "逛街", en: "Shopping", ja: "ショッピング", ko: "쇼핑" },
  street_walk: { zh: "散步", zhHans: "散步", en: "Street Walk", ja: "街歩き", ko: "산책" },
  other: { zh: "地點", zhHans: "地点", en: "Place", ja: "スポット", ko: "장소" },
};

export const EXPLORE_PRECISION_LABELS = {
  rooftop: { zh: "精準座標", zhHans: "精准坐标", en: "Rooftop pin", ja: "建物ピン", ko: "정확한 위치" },
  street: { zh: "街道座標", zhHans: "街道坐标", en: "Street pin", ja: "通りピン", ko: "도로 위치" },
  station_anchor: { zh: "地鐵站周邊座標", zhHans: "地铁站周边坐标", en: "Transit-area pin", ja: "駅周辺ピン", ko: "지하철역 인근" },
  city_centroid: { zh: "城市參考點", zhHans: "城市参考点", en: "City anchor", ja: "都市エリア", ko: "도시 기준점" },
};

const PAYMENT_LABELS_EN = Object.assign(Object.create(null), {
  alipay_foreign_card: "Alipay (foreign card)",
  wechat_pay_foreign_card: "WeChat Pay (foreign card)",
  cash_cny: "Cash CNY",
  unionpay: "UnionPay",
  visa_mastercard: "Visa / Mastercard",
});

const ORDERING_LABELS_EN = Object.assign(Object.create(null), {
  wechat_mini_program: "WeChat Mini-Program",
  alipay_mini_program: "Alipay Mini-Program",
  qr_table_order: "Table QR Order",
  counter_verbal: "Counter Order",
  paper_menu: "Paper Menu",
});

function trimText(value, maxLen = 260) {
  if (typeof value !== "string") return "";
  return safeTruncate(value.replace(/\s+/g, " ").trim(), maxLen);
}

export function schemaTypeForCategory(category) {
  return typeof category === "string" && Object.hasOwn(CATEGORY_SCHEMA_TYPES, category)
    ? CATEGORY_SCHEMA_TYPES[category]
    : "LocalBusiness";
}

function formatPlaceDisplayName(place) {
  const en = place.localized_names?.en?.trim();
  if (en && en.toLowerCase() !== place.canonical_name.trim().toLowerCase()) {
    return `${place.canonical_name} (${en})`;
  }
  return place.canonical_name;
}

export function computeCityHubStats(places) {
  const creatorHandles = new Set();
  const districtCounts = new Map();
  const seenDishes = new Set();
  const topDishes = [];

  let verifiedLinks = 0;
  let quarantinedLinks = 0;
  let withEnglishConsensus = 0;
  let withMustOrder = 0;
  let withChinaKit = 0;
  let mainlandCount = 0;

  for (const place of places) {
    const links = Array.isArray(place.links) ? place.links : [];
    verifiedLinks += links.length;
    for (const link of links) {
      if (link?.creator_handle) creatorHandles.add(link.creator_handle);
    }
    const q = place.unbiased_consensus?.anti_ad_badge?.quarantined_count;
    if (typeof q === "number" && Number.isFinite(q) && q > 0) {
      quarantinedLinks += q;
    }
    if (place.unbiased_consensus?.summary_en) {
      withEnglishConsensus += 1;
    }
    const dishes = place.unbiased_consensus?.must_order ?? [];
    if (dishes.length > 0) {
      withMustOrder += 1;
      for (const dish of dishes) {
        if (topDishes.length >= 8) break;
        const local = dish?.local?.trim();
        const en = dish?.en?.trim();
        if (!local || !en) continue;
        const key = `${en.toLowerCase()}|${local}`;
        if (seenDishes.has(key)) continue;
        seenDishes.add(key);
        topDishes.push({ en, local, placeName: place.canonical_name });
      }
    }
    if (place.region_jurisdiction === "CN_MAINLAND") {
      mainlandCount += 1;
      if (place.inbound_china_kit) {
        withChinaKit += 1;
      }
    }
    if (place.district) {
      districtCounts.set(place.district, (districtCounts.get(place.district) ?? 0) + 1);
    }
  }

  const topDistricts = [...districtCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name]) => name);

  return {
    totalPlaces: places.length,
    verifiedLinks,
    uniqueCreators: creatorHandles.size,
    quarantinedLinks,
    withEnglishConsensus,
    withMustOrder,
    withChinaKit,
    isMainland: mainlandCount > 0 && mainlandCount >= places.length / 2,
    topDishes,
    topDistricts,
  };
}

export function buildCityHubMeta({ origin, city, topPlaces = [], stats }) {
  const canonicalPath = `/explore/${city.id}`;
  const canonicalUrl = `${origin}${canonicalPath}`;
  const entry = getCityRegistryEntry(city.id);
  const isMainland = entry ? entry.isMainland : stats.isMainland;
  const regionId = entry?.regionId ?? (isMainland ? "cn" : "tw");
  const countryCode = entry?.countryCode ?? (isMainland ? "CN" : "TW");
  const countryNameEn = entry?.countryNameEn ?? (isMainland ? "Mainland China" : "Taiwan");
  const countryNameZh = entry?.countryNameZh ?? (isMainland ? "中國大陸" : "台灣");
  const isEnglishSpeaking = entry?.isEnglishSpeaking ?? false;

  const title = `Best ${city.labelEn} Food & Local Reviews (2025–2026) — ${city.labelZh}無業配美食 | Savvy`;

  const featuredNames = topPlaces
    .slice(0, 3)
    .map((p) => p.localized_names?.en || p.canonical_name)
    .filter(Boolean)
    .join(", ");

  const regionExtraEn = isMainland
    ? "Includes Simplified Chinese taxi cards, Amap links, metro exits & Alipay/WeChat Pay tips."
    : isEnglishSpeaking
      ? "Includes English & Traditional Chinese consensus, must-order dishes, honest watch-outs & verified coordinates."
      : "Includes bilingual Point & Order dishes, honest watch-outs & verified coordinates.";

  const description = trimText(
    `Ad-free ${city.labelEn} (${city.labelZh}) food & local review map: ${stats.totalPlaces} verified spots distilled from ${stats.verifiedLinks} real 2025–2026 reviews (${stats.quarantinedLinks} suspected ads filtered)${featuredNames ? `, featuring ${featuredNames}` : ""}. ${regionExtraEn}`,
    240,
  );

  return {
    title,
    description,
    h1En: `Best ${city.labelEn} Food & Local Reviews (2025–2026)`,
    h1Zh: `${city.labelZh}無業配創作者美食地圖`,
    canonicalPath,
    canonicalUrl,
    regionId,
    countryCode,
    countryNameEn,
    countryNameZh,
    isMainland,
    isEnglishSpeaking,
  };
}

function buildRegionSpecificFaq({ city, stats, regionId }) {
  if (regionId === "cn" || stats.isMainland) {
    return {
      question: `How do foreign travelers pay, order, and take taxis in ${city.labelEn} (${city.labelZh})?`,
      answer: `Most restaurants and cafes in ${city.labelEn} accept Alipay and WeChat Pay linked to international Visa or Mastercard cards, often with QR table ordering or mini-programs. All ${stats.withChinaKit} Mainland China listings on this ${city.labelEn} hub include a Mainland China Survival Kit with Simplified Chinese taxi cards (中文打車卡), nearest metro exits, ordering & queue expectations, and direct Amap navigation links.`,
    };
  }
  if (regionId === "jp") {
    return {
      question: `How can visitors pay and order at local restaurants in ${city.labelEn} (${city.labelZh})?`,
      answer: `Every ${city.labelEn} spot on Savvy includes verified WGS-84 coordinates, Apple Maps deep links, bilingual Point & Order dish names, and honest watch-outs (such as ticket-machine counters, lunch sell-outs, or reservations). While major venues take credit cards and Suica/PASMO/ICOCA IC cards, keep some JPY cash for small ramen counters, izakayas, and neighborhood bakeries.`,
    };
  }
  if (regionId === "kr") {
    return {
      question: `How can visitors pay and navigate local eateries in ${city.labelEn} (${city.labelZh})?`,
      answer: `International Visa and Mastercard payments are widely accepted across ${city.labelEn}, alongside T-money or WOWPASS for transit. Every Savvy listing includes verified WGS-84 coordinates, local storefront names, bilingual Point & Order dishes, and honest watch-outs for peak queues or break times.`,
    };
  }
  if (regionId === "hk_mo") {
    return {
      question: `How can visitors pay and order at local restaurants in ${city.labelEn} (${city.labelZh})?`,
      answer: `Every ${city.labelEn} listing on Savvy includes verified WGS-84 coordinates, Traditional Chinese & English names, Point & Order signature dishes, and honest watch-outs. Carry an Octopus card and some local cash alongside credit cards for classic cha chaan tengs, dim sum halls, and street stalls.`,
    };
  }
  if (regionId === "au") {
    return {
      question: `How can travelers navigate and dine in ${city.labelEn} (${city.labelZh})?`,
      answer: `Contactless Visa, Mastercard, and Apple Pay work almost everywhere across ${city.labelEn}. Each Savvy listing pairs verified WGS-84 coordinates and Apple Maps links with bilingual English & Traditional Chinese consensus, must-order dishes, and practical watch-outs (such as weekend surcharges, peak brunch lines, or early kitchen closes).`,
    };
  }
  if (regionId === "us") {
    return {
      question: `How can travelers navigate and dine in ${city.labelEn} (${city.labelZh})?`,
      answer: `Contactless credit cards and Apple Pay are widely accepted across ${city.labelEn}. Every Savvy listing includes verified WGS-84 coordinates, Apple Maps deep links, must-order signature dishes, and honest watch-outs distilled from real 2025–2026 local reviews (including reservation tips, wait times, and parking or transit access).`,
    };
  }
  return {
    question: `How can visitors navigate local eateries in ${city.labelEn} (${city.labelZh})?`,
    answer: `Every ${city.labelEn} spot on Savvy includes verified WGS-84 coordinates, local Traditional Chinese address, nearest MRT or transit guidance when available, Apple Maps deep links, and honest watch-outs (such as peak queues, cash-only stalls, or early sell-outs). Bring an EasyCard or cash for traditional street stalls and night markets alongside cards at sit-down restaurants.`,
  };
}

export function buildCityHubFaq({ city, topPlaces, stats }) {
  const entry = getCityRegistryEntry(city.id);
  const regionId = entry?.regionId ?? (stats.isMainland ? "cn" : "tw");
  const topSpotNames = topPlaces
    .slice(0, 5)
    .map((p) => formatPlaceDisplayName(p))
    .join(", ");

  const dishList = stats.topDishes
    .slice(0, 5)
    .map((d) => `${d.en} (${d.local})`)
    .join(", ");

  const districtNote = stats.topDistricts.length
    ? ` Key neighborhoods covered include ${stats.topDistricts.slice(0, 4).join(", ")}.`
    : "";

  return [
    {
      question: `What are the top ad-free restaurants and local spots in ${city.labelEn} (${city.labelZh})?`,
      answer: `Savvy's ${city.labelEn} (${city.labelZh}) guide indexes ${stats.totalPlaces} verified local spots distilled from ${stats.verifiedLinks} real 2025–2026 creator and traveler reviews across ${stats.uniqueCreators} independent contributors, with ${stats.quarantinedLinks} suspected sponsored or shill links filtered out. Highest-consensus spots include ${topSpotNames || `${city.labelEn} local favorites`}.${districtNote}`,
    },
    {
      question: `What signature dishes should I order in ${city.labelEn} (Point & Order)?`,
      answer: dishList
        ? `Across ${stats.withMustOrder} ${city.labelEn} spots with bilingual Point & Order dish cards, frequently recommended local dishes include ${dishList}. Each Savvy listing pairs the English explanation with the local dish name so travelers can order confidently.`
        : `Savvy pairs local restaurant names and menu highlights with bilingual consensus summaries across ${stats.totalPlaces} ${city.labelEn} spots so travelers can order like locals.`,
    },
    {
      question: `How does Savvy filter paid ads and sponsored reviews for ${city.labelEn}?`,
      answer: `Every link in Savvy's ${city.labelEn} catalog passes an anti-shill filter that quarantines sponsored hashtags, promo-code posts, and paid PR before computing consensus. Only verified organic posts from Threads, Instagram, YouTube, Xiaohongshu, Reddit, and local food forums remain (${stats.verifiedLinks} verified links kept; ${stats.quarantinedLinks} quarantined for ${city.labelEn}).`,
    },
    buildRegionSpecificFaq({ city, stats, regionId }),
  ];
}

function buildPlaceSchemaItem({ place, itemUrl, cityLabelEn, countryCode }) {
  const schemaType = schemaTypeForCategory(place.category);
  const description = trimText(
    place.unbiased_consensus?.summary_en || place.unbiased_consensus?.summary || "",
    220,
  );
  const enName = place.localized_names?.en?.trim();
  const streetAddress = place.address || place.district || cityLabelEn;

  const lat = place.canonical_wgs84?.lat;
  const lng = place.canonical_wgs84?.lng;
  const hasValidGeo =
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  const item = {
    "@type": schemaType,
    "@id": itemUrl,
    name: place.canonical_name,
    url: itemUrl,
    description,
    address: {
      "@type": "PostalAddress",
      streetAddress,
      addressLocality: place.district ? `${place.district}, ${cityLabelEn}` : cityLabelEn,
      addressCountry: countryCode,
    },
    ...(hasValidGeo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: lat,
            longitude: lng,
          },
        }
      : {}),
  };

  if (enName && enName.toLowerCase() !== place.canonical_name.trim().toLowerCase()) {
    item.alternateName = enName;
  }

  if (place.place_info?.telephone || place.place_info?.phone) {
    item.telephone = place.place_info.telephone || place.place_info.phone;
  }

  return item;
}

export function buildCityHubSchema({
  origin,
  city,
  topPlaces,
  stats,
  meta,
  faqs,
  generatedAt,
}) {
  const canonicalUrl = meta.canonicalUrl;
  const publisher = {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: "Savvy",
    url: origin,
  };

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonicalUrl}#collection`,
        name: meta.title,
        description: meta.description,
        url: canonicalUrl,
        inLanguage: ["en", "zh-Hant"],
        dateModified: generatedAt,
        publisher,
        about: {
          "@type": "City",
          name: city.labelEn,
          alternateName: city.labelZh,
          containedInPlace: {
            "@type": "Country",
            name: meta.countryNameEn,
          },
        },
        mainEntity: { "@id": `${canonicalUrl}#itemlist` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${origin}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Explore Ad-Free Map (無業配創作者地圖)",
            item: `${origin}/explore`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `${city.labelEn} (${city.labelZh})`,
            item: canonicalUrl,
          },
        ],
      },
      {
        "@type": "ItemList",
        "@id": `${canonicalUrl}#itemlist`,
        name: `${city.labelEn} (${city.labelZh}) Top Ad-Free Places`,
        numberOfItems: stats.totalPlaces,
        itemListElement: topPlaces.map((place, index) => {
          const itemUrl = `${canonicalUrl}#${place.savvy_place_id}`;
          return {
            "@type": "ListItem",
            position: index + 1,
            url: itemUrl,
            item: buildPlaceSchemaItem({
              place,
              itemUrl,
              cityLabelEn: city.labelEn,
              countryCode: meta.countryCode,
            }),
          };
        }),
      },
      {
        "@type": "FAQPage",
        "@id": `${canonicalUrl}#faq`,
        url: canonicalUrl,
        inLanguage: ["en", "zh-Hant"],
        mainEntity: faqs.map((entry) => ({
          "@type": "Question",
          name: entry.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: entry.answer,
          },
        })),
      },
    ],
  };
}

export function buildExploreIndexFaq({ summary, cities }) {
  const mainlandCount = summary.places_by_jurisdiction?.CN_MAINLAND ?? 0;
  const regionGroups = groupCitiesByRegion(cities);
  const regionSummary = regionGroups
    .map(({ region, cities: list }) => {
      const total = list.reduce((sum, c) => sum + (c.count ?? 0), 0);
      return `${region.labelEn} (${list.length} cities, ${total} places)`;
    })
    .join(", ");
  const topCityNames = cities
    .slice(0, 8)
    .map((c) => `${c.labelEn} (${c.labelZh})`)
    .join(", ");

  return [
    {
      question: "What is Savvy's Ad-Free Social Food Map (/explore)?",
      answer: `Savvy's /explore directory aggregates ${summary.total_places} real restaurants, cafes, night markets, and local spots across ${cities.length} cities: ${regionSummary}. Every listing distills organic 2025–2026 posts from ${summary.creators_indexed} creators (${summary.total_verified_links} verified links) into bilingual English & Traditional Chinese consensus summaries with zero paid ads.`,
    },
    {
      question: "Which cities have dedicated ad-free guides?",
      answer: `Savvy publishes dedicated static city guides for all ${cities.length} active cities, including ${topCityNames}, and more across ${regionGroups.map((g) => g.region.labelEn).join(", ")}. Each /explore/[city] hub includes top local spots, bilingual Point & Order dish names, verified coordinates, and direct interactive filtering.`,
    },
    {
      question: "How does Savvy remove sponsored posts and shill reviews?",
      answer: `Before building place consensus, Savvy quarantines links with sponsored hashtags, affiliate discount codes, or promotional shill signals (${summary.total_quarantined_links} suspected ad links excluded from the public catalog). Every remaining highlight and honest watch-out links back to original public creator posts.`,
    },
    {
      question: "Does Savvy help foreign travelers eat and navigate in Mainland China?",
      answer: `Yes. All ${mainlandCount} Mainland China listings include a Mainland China Survival Kit with full-screen Simplified Chinese taxi cards, nearest metro exit directions, Amap map links, and foreign-card payment notes (Alipay and WeChat Pay with international Visa/Mastercard) plus QR table-ordering expectations.`,
    },
  ];
}

export function buildExploreIndexSchema({
  origin,
  title,
  description,
  generatedAt,
  summary,
  initialPlaces,
  cityLabelsById,
  faqs,
}) {
  const canonicalUrl = `${origin}/explore`;
  const publisher = {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: "Savvy",
    url: origin,
  };

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonicalUrl}#collection`,
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: ["zh-Hant", "en"],
        dateModified: generatedAt,
        publisher,
        mainEntity: { "@id": `${canonicalUrl}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${canonicalUrl}#itemlist`,
        name: "Savvy Ad-Free Featured Places Worldwide",
        numberOfItems: summary.total_places,
        itemListElement: initialPlaces.slice(0, 20).map((place, index) => {
          const itemUrl = `${canonicalUrl}#${place.savvy_place_id}`;
          const entry = getCityRegistryEntry(place.city);
          const cityMeta =
            cityLabelsById && Object.hasOwn(cityLabelsById, place.city)
              ? cityLabelsById[place.city]
              : undefined;
          const cityLabelEn = entry?.labelEn ?? cityMeta?.labelEn ?? cityMeta?.en ?? place.city;
          const countryCode =
            entry?.countryCode ??
            (place.region_jurisdiction === "CN_MAINLAND"
              ? "CN"
              : place.region_jurisdiction === "HK_MO"
                ? "HK"
                : "TW");
          return {
            "@type": "ListItem",
            position: index + 1,
            url: itemUrl,
            item: buildPlaceSchemaItem({
              place,
              itemUrl,
              cityLabelEn,
              countryCode,
            }),
          };
        }),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${origin}/` },
          { "@type": "ListItem", position: 2, name: "無業配創作者地圖", item: canonicalUrl },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${canonicalUrl}#faq`,
        url: canonicalUrl,
        inLanguage: ["en", "zh-Hant"],
        mainEntity: faqs.map((entry) => ({
          "@type": "Question",
          name: entry.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: entry.answer,
          },
        })),
      },
    ],
  };
}

export function formatChinaKitInlineSummary(kit) {
  if (!kit || typeof kit !== "object") return null;
  const payments = (Array.isArray(kit.payment_support) ? kit.payment_support : [])
    .map((m) => (typeof m === "string" && Object.hasOwn(PAYMENT_LABELS_EN, m) ? PAYMENT_LABELS_EN[m] : null))
    .filter(Boolean);
  const ordering =
    typeof kit.ordering_mode === "string" && Object.hasOwn(ORDERING_LABELS_EN, kit.ordering_mode)
      ? ORDERING_LABELS_EN[kit.ordering_mode]
      : null;
  const parts = [];
  if (payments.length) parts.push(`Payments: ${payments.join(", ")}`);
  if (ordering) parts.push(`Ordering: ${ordering}`);
  return parts.length ? parts.join(" · ") : null;
}

export function buildCityHubMarkdown({
  origin,
  city,
  topPlaces,
  stats,
  meta,
  faqs,
  allCities,
  generatedAt,
  resourcesBlock = "",
}) {
  const lines = [
    `# ${meta.h1En} (${meta.h1Zh}) | Savvy`,
    meta.description,
    [
      `Region: ${meta.countryNameEn} (${meta.countryNameZh})`,
      `Verified places: ${stats.totalPlaces}`,
      `Verified links: ${stats.verifiedLinks}`,
      `Independent creators: ${stats.uniqueCreators}`,
      `Suspected ads filtered: ${stats.quarantinedLinks}`,
      `Updated: ${generatedAt.slice(0, 10)}`,
    ].join(" · "),
    `Interactive search & map filter: [Explore all ${stats.totalPlaces} ${city.labelEn} places](${origin}/explore?city=${city.id}) · [All ${allCities.length} cities](${origin}/explore)`,
    "## Top Verified Local Places",
    ...topPlaces.map((place, index) => {
      const displayName = formatPlaceDisplayName(place);
      const summary =
        place.unbiased_consensus.summary_en || place.unbiased_consensus.summary;
      const dishes = (place.unbiased_consensus.must_order ?? [])
        .slice(0, 4)
        .map((d) => `${d.en} (${d.local})`)
        .join(" · ");
      const highlights = (
        place.unbiased_consensus.highlights_en?.length
          ? place.unbiased_consensus.highlights_en
          : place.unbiased_consensus.highlights
      ).slice(0, 3);
      const caveats = (
        place.unbiased_consensus.caveats_en?.length
          ? place.unbiased_consensus.caveats_en
          : place.unbiased_consensus.caveats
      ).slice(0, 2);
      const kitSummary = formatChinaKitInlineSummary(place.inbound_china_kit);
      const sourceLinks = (place.links ?? [])
        .slice(0, 3)
        .map((l) => `[${l.creator_handle} (${l.platform})](${l.canonical_url})`)
        .join(" · ");

      return [
        `### ${index + 1}. ${displayName}`,
        summary,
        place.address ? `- Address: ${place.address}` : null,
        place.nearest_transit ? `- Transit: ${place.nearest_transit}` : null,
        `- Coordinates (WGS-84): ${place.canonical_wgs84.lat}, ${place.canonical_wgs84.lng}`,
        dishes ? `- Point & Order: ${dishes}` : null,
        highlights.length ? `- Highlights: ${highlights.join("; ")}` : null,
        caveats.length ? `- Watch-outs: ${caveats.join("; ")}` : null,
        place.inbound_china_kit?.zh_taxi_card &&
        place.inbound_china_kit.zh_taxi_card !== "unknown"
          ? `- Taxi card (zh-Hans): ${place.inbound_china_kit.zh_taxi_card}`
          : null,
        kitSummary ? `- China Survival Kit: ${kitSummary}` : null,
        sourceLinks ? `- Verified sources: ${sourceLinks}` : null,
      ]
        .filter(Boolean)
        .join("\n");
    }),
    "## Frequently Asked Questions",
    ...faqs.map((faq) => `### ${faq.question}\n\n${faq.answer}`),
    "## Other Ad-Free City Guides",
    allCities
      .filter((other) => other.id !== city.id)
      .map(
        (other) =>
          `- [${other.labelEn} (${other.labelZh}) — ${other.count} spots](${origin}/explore/${other.id})`,
      )
      .join("\n"),
    resourcesBlock,
  ].filter(Boolean);

  return lines.join("\n\n") + "\n";
}
