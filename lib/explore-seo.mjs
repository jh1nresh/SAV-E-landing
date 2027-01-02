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
import { resolvePublicSourceHref, safeTruncate } from "./social-places-filter.mjs";
import { toZhHans } from "./zh-convert.mjs";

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

const NON_CHINESE_SCRIPT_OR_LATIN_RE =
  /[A-Za-z\u3041-\u309F\u30A1-\u30FA\u30FC-\u30FF\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/;
const TWO_PLUS_HAN_RE = /\p{Script=Han}{2,}/u;

function normalizeZhHantExploreText(value) {
  if (typeof value !== "string" || !value) return "";
  return value
    .replace(/廣子|广子/g, "業配")
    .replace(/(?:無廣|无广)(?![告東东州西])/g, "無業配");
}

function isPureChineseHook(value, cityLabelZh = "") {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 14) return false;
  if (NON_CHINESE_SCRIPT_OR_LATIN_RE.test(trimmed)) return false;
  if (!TWO_PLUS_HAN_RE.test(trimmed)) return false;
  if (cityLabelZh && (trimmed === cityLabelZh || trimmed === `${cityLabelZh}市`)) return false;
  return true;
}

function pickUniquePureChineseHooks(candidates, cityLabelZh, maxCount) {
  const out = [];
  const seenHans = new Set();
  for (let i = 0; i < candidates.length; i += 1) {
    const raw = candidates[i];
    if (!isPureChineseHook(raw, cityLabelZh)) continue;
    const cleaned = normalizeZhHantExploreText(raw.trim());
    const key = toZhHans(cleaned);
    if (seenHans.has(key)) continue;
    seenHans.add(key);
    out.push(cleaned);
    if (out.length >= maxCount) break;
  }
  return out;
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

  const title = `Best ${city.labelEn} Food Reviews (2027) — ${city.labelZh}無業配 | Savvy`;

  const featuredNames = topPlaces
    .slice(0, 2)
    .map((p) => p.localized_names?.en || p.canonical_name)
    .filter(Boolean)
    .join(", ");

  const regionExtraEn = isMainland
    ? "Taxi cards, Amap & Alipay tips."
    : "Must-order dishes & verified pins.";

  const description = trimText(
    `Ad-free ${city.labelEn} (${city.labelZh}) food map: ${stats.totalPlaces} verified spots from ${stats.verifiedLinks} real reviews${featuredNames ? `, incl. ${featuredNames}` : ""}. ${regionExtraEn}`,
    155,
  );

  return {
    title,
    description,
    h1En: `Best ${city.labelEn} Food & Local Reviews (2027)`,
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

/**
 * High-CTR localized metadata (`<title>`, `<meta name="description">`, `og:locale`)
 * for `/explore/[city]`. Emits pure Traditional Chinese on default `zh-Hant` while
 * preserving full English metadata on `lang === "en"`.
 */
export function buildLocalizedCityHubSeo({
  city,
  topPlaces = [],
  stats,
  meta,
  lang = "zh-Hant",
}) {
  if (lang === "en") {
    return {
      title: meta.title,
      description: meta.description,
      ogLocale: "en_US",
      alternateLocale: ["zh_TW"],
    };
  }

  if (lang === "ja") {
    return {
      title: safeTruncate(
        `${city.labelZh}グルメマップ（2027）｜広告なし厳選${stats.totalPlaces}店｜Savvy`,
        60,
        "",
      ),
      description: trimText(
        `${city.labelZh}の広告なしグルメマップ（2027）。独立クリエイター${stats.uniqueCreators}名・${stats.verifiedLinks}件の実食口コミから厳選した${stats.totalPlaces}スポットを収録。`,
        155,
      ),
      ogLocale: "ja_JP",
      alternateLocale: ["zh_TW", "en_US"],
    };
  }

  if (lang === "ko") {
    return {
      title: safeTruncate(
        `${city.labelZh} 맛집 지도 (2027) | 광고 없는 ${stats.totalPlaces}곳 | Savvy`,
        60,
        "",
      ),
      description: trimText(
        `${city.labelZh} 광고 없는 맛집 지도 (2027). 크리에이터 ${stats.uniqueCreators}명의 후기 ${stats.verifiedLinks}건에서 엄선한 ${stats.totalPlaces}곳 수록.`,
        155,
      ),
      ogLocale: "ko_KR",
      alternateLocale: ["zh_TW", "en_US"],
    };
  }

  const cjkDishes = pickUniquePureChineseHooks(
    (stats.topDishes ?? []).map((d) => d.local),
    city.labelZh,
    2,
  );
  const cjkDistricts = pickUniquePureChineseHooks(
    stats.topDistricts ?? [],
    city.labelZh,
    2,
  );
  const cjkSpots = pickUniquePureChineseHooks(
    topPlaces.slice(0, 5).map((p) => p.localized_names?.zh_hant || p.canonical_name),
    city.labelZh,
    3,
  );

  const titleHooks = [...cjkDishes, ...cjkDistricts].slice(0, 2);
  let zhTitle =
    titleHooks.length > 0
      ? `${city.labelZh}美食地圖（2027）｜${stats.totalPlaces} 家無業配必吃・${titleHooks.join("・")}｜Savvy`
      : `${city.labelZh}美食地圖（2027）｜精選 ${stats.totalPlaces} 家無業配必吃與口袋名單｜Savvy`;
  if (zhTitle.length > 52 && titleHooks.length > 0) {
    zhTitle = `${city.labelZh}美食地圖（2027）｜${stats.totalPlaces} 家無業配必吃・${titleHooks[0]}｜Savvy`;
  }
  if (zhTitle.length > 56) {
    zhTitle = `${city.labelZh}美食地圖（2027）｜精選 ${stats.totalPlaces} 家無業配必吃｜Savvy`;
  }

  const spotClause = cjkSpots.length > 0 ? `（含${cjkSpots.slice(0, 2).join("、")}）` : "";
  const dishOrAreaClause =
    cjkDishes.length > 0
      ? `，必點涵蓋${cjkDishes.join("、")}`
      : cjkDistricts.length > 0
        ? `，涵蓋${cjkDistricts.join("、")}等熱門區域`
        : "";
  const regionTail = meta.isMainland
    ? "附打車卡、地鐵出口與行動支付提醒，嚴格過濾疑似業配貼文。"
    : "附招牌必點、老實說避雷提醒與地圖導航定位，嚴格排除疑似業配與公關文。";

  const rawZhDesc = trimText(
    `${city.labelZh}無業配美食地圖（2027 最新整理）：彙整 ${stats.uniqueCreators} 位創作者、${stats.verifiedLinks} 則真實口碑，精選 ${stats.totalPlaces} 家餐廳與在地名店${spotClause}${dishOrAreaClause}。${regionTail}`,
    155,
  );

  const isHans = lang === "zh-Hans";
  return {
    title: isHans ? toZhHans(zhTitle) : normalizeZhHantExploreText(zhTitle),
    description: isHans ? toZhHans(rawZhDesc) : normalizeZhHantExploreText(rawZhDesc),
    ogLocale: isHans ? "zh_CN" : "zh_TW",
    alternateLocale: isHans ? ["zh_TW", "en_US"] : ["en_US"],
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
      answer: `Contactless credit cards and Apple Pay are widely accepted across ${city.labelEn}. Every Savvy listing includes verified WGS-84 coordinates, Apple Maps deep links, must-order signature dishes, and honest watch-outs distilled from real 2027 local reviews (including reservation tips, wait times, and parking or transit access).`,
    };
  }
  return {
    question: `How can visitors navigate local eateries in ${city.labelEn} (${city.labelZh})?`,
    answer: `Every ${city.labelEn} spot on Savvy includes verified WGS-84 coordinates, local Traditional Chinese address, nearest MRT or transit guidance when available, Apple Maps deep links, and honest watch-outs (such as peak queues, cash-only stalls, or early sell-outs). Bring an EasyCard or cash for traditional street stalls and night markets alongside cards at sit-down restaurants.`,
  };
}

function buildRegionSpecificFaqZh({ city, stats, regionId }) {
  if (regionId === "cn" || stats.isMainland) {
    return {
      question: `台灣與海外旅客去${city.labelZh}自由行，餐廳怎麼付款、點餐與叫車？`,
      answer: `${city.labelZh}多數餐廳與咖啡店支援綁定海外信用卡的支付寶與微信支付，並普遍採用桌邊掃碼點餐。本頁收錄的 ${stats.withChinaKit} 家${city.labelZh}地點皆附「進大陸安心條」，包含中文打車卡、鄰近地鐵出口、排隊點餐提醒與高德地圖／Apple 地圖導航連結。`,
    };
  }
  if (regionId === "jp") {
    return {
      question: `去${city.labelZh}旅遊覓食，有哪些點餐、訂位與付款提醒？`,
      answer: `Savvy 收錄的${city.labelZh}店家均附上招牌必點菜名、Apple 地圖一鍵導航與老實說注意事項（如食券機點餐、午間售完即止或預約制提醒）。大型餐廳普遍支援信用卡與交通 IC 卡（Suica／PASMO／ICOCA），前往巷弄拉麵店、居酒屋或老字號小店建議備妥日圓現金。`,
    };
  }
  if (regionId === "kr") {
    return {
      question: `去${city.labelZh}吃在地美食，付款與交通導航怎麼準備？`,
      answer: `${city.labelZh}絕大多數餐廳與咖啡廳皆可刷海外信用卡，大眾運輸可搭配 T-money 或 WOWPASS。Savvy 每筆地點皆整理好店名對照、必點招牌與尖峰排隊／午休時段提醒，並支援開啟 Apple 地圖導航。`,
    };
  }
  if (regionId === "hk_mo") {
    return {
      question: `在${city.labelZh}茶餐廳、點心樓與街邊小店用餐要注意什麼？`,
      answer: `Savvy 為${city.labelZh}每家收錄名店整理了必點招牌菜、交通位置與尖峰候位提醒。除了信用卡與行動支付外，前往傳統茶餐廳、冰室或街市小食店建議同時攜帶八達通卡與適量港幣／澳門幣現金。`,
    };
  }
  if (regionId === "au" || regionId === "us") {
    return {
      question: `在${city.labelZh}旅遊找餐廳，訂位、交通與付款有哪些實用建議？`,
      answer: `${city.labelZh}餐廳與咖啡廳普遍支援感應式信用卡與 Apple Pay。Savvy 每筆${city.labelZh}名單均整理自 2027 最新無業配實測口碑，提供招牌必點、熱門時段訂位與排隊提醒，並附 Apple 地圖一鍵導航。`,
    };
  }
  return {
    question: `在${city.labelZh}找在地小吃與餐廳，交通導航與付款要注意什麼？`,
    answer: `Savvy 收錄的每家${city.labelZh}好店皆附上地址、鄰近捷運或車站步行指引（如有）、Apple 地圖導航連結與老實說避雷提醒（如尖峰排隊、公休日或提早售完）。一般餐廳多支援刷卡或行動支付，造訪傳統市場、老攤與夜市建議備妥現金或悠遊卡。`,
  };
}

export function buildCityHubFaq({ city, topPlaces, stats, lang = "en" }) {
  const entry = getCityRegistryEntry(city.id);
  const regionId = entry?.regionId ?? (stats.isMainland ? "cn" : "tw");

  if (lang === "zh-Hant" || lang === "zh-Hans") {
    const formatZh = (str) =>
      lang === "zh-Hans" ? toZhHans(str) : normalizeZhHantExploreText(str);
    const zhSpots = topPlaces
      .slice(0, 5)
      .map((p) => normalizeZhHantExploreText((p.canonical_name || "").trim()))
      .filter(Boolean);
    const cjkDishes = pickUniquePureChineseHooks(
      (stats.topDishes ?? []).map((d) => d.local),
      city.labelZh,
      5,
    );
    const cjkDistricts = pickUniquePureChineseHooks(
      stats.topDistricts ?? [],
      city.labelZh,
      4,
    );
    const areaSentence =
      cjkDistricts.length > 0 ? `熱門分布區域涵蓋${cjkDistricts.join("、")}。` : "";

    const zhFaqs = [
      {
        question: `${city.labelZh}有哪些無業配必吃餐廳與高口碑名單（2027）？`,
        answer: `Savvy ${city.labelZh}美食地圖（2027 更新）共核實收錄 ${stats.totalPlaces} 家在地餐廳、小吃與咖啡甜點，彙整自 ${stats.uniqueCreators} 位獨立創作者的 ${stats.verifiedLinks} 則真實公開實測，並自動隔離 ${stats.quarantinedLinks} 則疑似業配或公關推廣連結。高共識代表名單包含：${zhSpots.join("、") || `${city.labelZh}在地人氣名店`}。${areaSentence}`,
      },
      {
        question: `去${city.labelZh}必點哪些招牌菜與特色美食？`,
        answer:
          cjkDishes.length > 0
            ? `在 Savvy 收錄的 ${stats.withMustOrder} 家附必點清單的${city.labelZh}名店中，創作者最常推薦的招牌品項包含：${cjkDishes.join("、")}。每張店家卡片皆整理好招牌菜名與出發前提醒，方便點餐不踩雷。`
            : `Savvy 為${city.labelZh}全部 ${stats.totalPlaces} 家收錄地點整理了真實口碑摘要、好評亮點與出發前留意事項，協助快速挑出符合口味的招牌餐點。`,
      },
      {
        question: `Savvy 如何過濾${city.labelZh}美食的業配與公關廣告文？`,
        answer: `每一則進入 Savvy ${city.labelZh}地圖的社群來源皆須通過反業配過濾機制，先隔離帶有商業合作標籤、折扣碼導購或公關互惠特徵的貼文，僅保留 Threads、Instagram、YouTube、小紅書與在地美食論壇的自然實測分享（${city.labelZh}共保留 ${stats.verifiedLinks} 則無業配來源，已攔截 ${stats.quarantinedLinks} 則疑似業配連結）。`,
      },
      buildRegionSpecificFaqZh({ city, stats, regionId }),
    ];

    return zhFaqs.map((item) => ({
      question: formatZh(item.question),
      answer: formatZh(item.answer),
    }));
  }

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
      answer: `Savvy's ${city.labelEn} (${city.labelZh}) guide indexes ${stats.totalPlaces} verified local spots distilled from ${stats.verifiedLinks} real 2027 creator and traveler reviews across ${stats.uniqueCreators} independent contributors, with ${stats.quarantinedLinks} suspected sponsored or shill links filtered out. Highest-consensus spots include ${topSpotNames || `${city.labelEn} local favorites`}.${districtNote}`,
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

function buildPlaceSchemaItem({ place, itemUrl, cityLabelEn, cityLabelZh, countryCode, lang = "en" }) {
  const schemaType = schemaTypeForCategory(place.category);
  const isZh = lang === "zh-Hant" || lang === "zh-Hans";
  const rawSummary = isZh
    ? place.unbiased_consensus?.summary || place.unbiased_consensus?.summary_en || ""
    : place.unbiased_consensus?.summary_en || place.unbiased_consensus?.summary || "";
  const formattedSummary = isZh
    ? lang === "zh-Hans"
      ? toZhHans(rawSummary)
      : normalizeZhHantExploreText(rawSummary)
    : rawSummary;
  const description = trimText(formattedSummary, 220);
  const enName = place.localized_names?.en?.trim();
  const localityLabel = isZh
    ? lang === "zh-Hans"
      ? toZhHans(cityLabelZh || cityLabelEn)
      : cityLabelZh || cityLabelEn
    : cityLabelEn;
  const streetAddress = place.address || place.district || localityLabel;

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
      addressLocality: place.district ? `${place.district}, ${localityLabel}` : localityLabel,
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
  lang = "en",
}) {
  const canonicalUrl = meta.canonicalUrl;
  const isZh = lang === "zh-Hant" || lang === "zh-Hans";
  const schemaLang =
    lang === "zh-Hant"
      ? "zh-Hant"
      : lang === "zh-Hans"
        ? "zh-Hans"
        : lang === "ja"
          ? "ja"
          : lang === "ko"
            ? "ko"
            : ["en", "zh-Hant"];
  const publisher = {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: "Savvy",
    url: origin,
  };
  const exploreCrumbName = isZh
    ? lang === "zh-Hans"
      ? toZhHans("無業配創作者美食地圖")
      : "無業配創作者美食地圖"
    : "Explore Ad-Free Map (無業配創作者地圖)";
  const cityCrumbName = isZh
    ? lang === "zh-Hans"
      ? toZhHans(`${city.labelZh}美食地圖`)
      : `${city.labelZh}美食地圖`
    : `${city.labelEn} (${city.labelZh})`;
  const itemListName = isZh
    ? lang === "zh-Hans"
      ? toZhHans(`${city.labelZh}無業配精選美食名單`)
      : `${city.labelZh}無業配精選美食名單`
    : `${city.labelEn} (${city.labelZh}) Top Ad-Free Places`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonicalUrl}#collection`,
        name: meta.title,
        description: meta.description,
        url: canonicalUrl,
        inLanguage: schemaLang,
        dateModified: generatedAt,
        publisher,
        about: {
          "@type": "City",
          name: isZh ? city.labelZh : city.labelEn,
          alternateName: isZh ? city.labelEn : city.labelZh,
          containedInPlace: {
            "@type": "Country",
            name: isZh ? meta.countryNameZh : meta.countryNameEn,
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
            name: exploreCrumbName,
            item: `${origin}/explore`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: cityCrumbName,
            item: canonicalUrl,
          },
        ],
      },
      {
        "@type": "ItemList",
        "@id": `${canonicalUrl}#itemlist`,
        name: itemListName,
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
              cityLabelZh: city.labelZh,
              countryCode: meta.countryCode,
              lang,
            }),
          };
        }),
      },
      {
        "@type": "FAQPage",
        "@id": `${canonicalUrl}#faq`,
        url: canonicalUrl,
        inLanguage: schemaLang,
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
      answer: `Savvy's /explore directory aggregates ${summary.total_places} real restaurants, cafes, night markets, and local spots across ${cities.length} cities: ${regionSummary}. Every listing distills organic 2027 posts from ${summary.creators_indexed} creators (${summary.total_verified_links} verified links) into bilingual English & Traditional Chinese consensus summaries with zero paid ads.`,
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
        .map((l) => {
          const href = resolvePublicSourceHref(l.canonical_url, l.savvy_place_id || place.savvy_place_id);
          return href ? `[${l.creator_handle} (${l.platform})](${href})` : `${l.creator_handle} (${l.platform})`;
        })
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
