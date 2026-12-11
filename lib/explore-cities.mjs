/**
 * Single source of truth for all 81 Savvy Explore cities across 7 global regions:
 *   - 20 Taiwan cities (TW)
 *   - 18 Mainland China cities (CN_MAINLAND)
 *   - 7 Japan cities (GLOBAL / JP)
 *   - 3 South Korea cities (GLOBAL / KR)
 *   - 2 Hong Kong & Macau cities (HK_MO / HK, MO)
 *   - 6 Australia cities (GLOBAL / AU)
 *   - 25 United States metro areas (GLOBAL / US)
 *
 * Pure ES module with zero imports so Server Components, Client Components,
 * proxy/markdown handlers, affiliates, and Node unit tests share one registry.
 */

export const EXPLORE_REGIONS = Object.freeze([
  Object.freeze({
    id: "tw",
    labelEn: "Taiwan",
    labelZh: "台灣",
    countryCode: "TW",
    jurisdiction: "TW",
  }),
  Object.freeze({
    id: "cn",
    labelEn: "Mainland China",
    labelZh: "中國大陸",
    countryCode: "CN",
    jurisdiction: "CN_MAINLAND",
  }),
  Object.freeze({
    id: "hk_mo",
    labelEn: "Hong Kong & Macau",
    labelZh: "港澳",
    countryCode: "HK",
    jurisdiction: "HK_MO",
  }),
  Object.freeze({
    id: "jp",
    labelEn: "Japan",
    labelZh: "日本",
    countryCode: "JP",
    jurisdiction: "GLOBAL",
  }),
  Object.freeze({
    id: "kr",
    labelEn: "South Korea",
    labelZh: "韓國",
    countryCode: "KR",
    jurisdiction: "GLOBAL",
  }),
  Object.freeze({
    id: "au",
    labelEn: "Australia",
    labelZh: "澳洲",
    countryCode: "AU",
    jurisdiction: "GLOBAL",
  }),
  Object.freeze({
    id: "us",
    labelEn: "United States",
    labelZh: "美國",
    countryCode: "US",
    jurisdiction: "GLOBAL",
  }),
]);

export const EXPLORE_REGION_BY_ID = new Map(
  EXPLORE_REGIONS.map((region, idx) => [region.id, { ...region, order: idx }]),
);

// Canonical priority order (exact array index = priority).
// Format: [id, labelZh, labelEn, regionId, countryCodeOverride?]
const RAW_CITY_TUPLES = [
  // Existing 30 Taiwan & Mainland China cities (preserving exact priority order)
  ["taipei", "台北", "Taipei", "tw"],
  ["new_taipei", "新北", "New Taipei", "tw"],
  ["shanghai", "上海", "Shanghai", "cn"],
  ["beijing", "北京", "Beijing", "cn"],
  ["shenzhen", "深圳", "Shenzhen", "cn"],
  ["chengdu", "成都", "Chengdu", "cn"],
  ["guangzhou", "廣州", "Guangzhou", "cn"],
  ["hangzhou", "杭州", "Hangzhou", "cn"],
  ["chongqing", "重慶", "Chongqing", "cn"],
  ["xian", "西安", "Xi'an", "cn"],
  ["suzhou", "蘇州", "Suzhou", "cn"],
  ["xiamen", "廈門", "Xiamen", "cn"],
  ["tainan", "台南", "Tainan", "tw"],
  ["taichung", "台中", "Taichung", "tw"],
  ["kaohsiung", "高雄", "Kaohsiung", "tw"],
  ["chiayi", "嘉義", "Chiayi", "tw"],
  ["keelung", "基隆", "Keelung", "tw"],
  ["yilan", "宜蘭", "Yilan", "tw"],
  ["taoyuan", "桃園", "Taoyuan", "tw"],
  ["hsinchu", "新竹", "Hsinchu", "tw"],
  ["miaoli", "苗栗", "Miaoli", "tw"],
  ["changhua", "彰化", "Changhua", "tw"],
  ["nantou", "南投", "Nantou", "tw"],
  ["yunlin", "雲林", "Yunlin", "tw"],
  ["pingtung", "屏東", "Pingtung", "tw"],
  ["hualien", "花蓮", "Hualien", "tw"],
  ["taitung", "台東", "Taitung", "tw"],
  ["penghu", "澎湖", "Penghu", "tw"],
  ["kinmen", "金門", "Kinmen", "tw"],
  ["lienchiang", "馬祖", "Matsu", "tw"],

  // Wave 1: APAC + Australia (18 cities)
  ["tokyo", "東京", "Tokyo", "jp"],
  ["osaka", "大阪", "Osaka", "jp"],
  ["kyoto", "京都", "Kyoto", "jp"],
  ["fukuoka", "福岡", "Fukuoka", "jp"],
  ["sapporo", "札幌", "Sapporo", "jp"],
  ["okinawa", "沖繩", "Okinawa", "jp"],
  ["nagoya", "名古屋", "Nagoya", "jp"],
  ["seoul", "首爾", "Seoul", "kr"],
  ["busan", "釜山", "Busan", "kr"],
  ["jeju", "濟州", "Jeju", "kr"],
  ["hong_kong", "香港", "Hong Kong", "hk_mo", "HK"],
  ["macau", "澳門", "Macau", "hk_mo", "MO"],
  ["sydney", "雪梨", "Sydney", "au"],
  ["melbourne", "墨爾本", "Melbourne", "au"],
  ["brisbane", "布里斯本", "Brisbane", "au"],
  ["gold_coast", "黃金海岸", "Gold Coast", "au"],
  ["cairns", "凱恩斯", "Cairns", "au"],
  ["perth", "伯斯", "Perth", "au"],

  // Wave 2: United States Top 25 Metro Areas
  ["new_york", "紐約", "New York", "us"],
  ["los_angeles", "洛杉磯", "Los Angeles", "us"],
  ["san_francisco", "舊金山", "San Francisco", "us"],
  ["chicago", "芝加哥", "Chicago", "us"],
  ["seattle", "西雅圖", "Seattle", "us"],
  ["las_vegas", "拉斯維加斯", "Las Vegas", "us"],
  ["miami", "邁阿密", "Miami", "us"],
  ["austin", "奧斯汀", "Austin", "us"],
  ["boston", "波士頓", "Boston", "us"],
  ["honolulu", "檀香山", "Honolulu", "us"],
  ["washington_dc", "華盛頓特區", "Washington, D.C.", "us"],
  ["san_diego", "聖地牙哥", "San Diego", "us"],
  ["portland", "波特蘭", "Portland", "us"],
  ["denver", "丹佛", "Denver", "us"],
  ["new_orleans", "紐奧良", "New Orleans", "us"],
  ["philadelphia", "費城", "Philadelphia", "us"],
  ["atlanta", "亞特蘭大", "Atlanta", "us"],
  ["dallas", "達拉斯", "Dallas", "us"],
  ["houston", "休士頓", "Houston", "us"],
  ["nashville", "納許維爾", "Nashville", "us"],
  ["phoenix", "鳳凰城", "Phoenix", "us"],
  ["orlando", "奧蘭多", "Orlando", "us"],
  ["san_jose", "聖荷西", "San Jose", "us"],
  ["minneapolis", "明尼阿波利斯", "Minneapolis", "us"],
  ["salt_lake_city", "鹽湖城", "Salt Lake City", "us"],

  // Wave 2: Additional Mainland China tourist cities (8 cities -> 18 CN cities, 81 total)
  ["nanjing", "南京", "Nanjing", "cn"],
  ["changsha", "長沙", "Changsha", "cn"],
  ["wuhan", "武漢", "Wuhan", "cn"],
  ["qingdao", "青島", "Qingdao", "cn"],
  ["sanya", "三亞", "Sanya", "cn"],
  ["lijiang", "麗江", "Lijiang", "cn"],
  ["harbin", "哈爾濱", "Harbin", "cn"],
  ["kunming", "昆明", "Kunming", "cn"],
];

const COUNTRY_NAMES_BY_CODE = Object.assign(Object.create(null), {
  TW: { en: "Taiwan", zh: "台灣" },
  CN: { en: "Mainland China", zh: "中國大陸" },
  HK: { en: "Hong Kong", zh: "香港" },
  MO: { en: "Macau", zh: "澳門" },
  JP: { en: "Japan", zh: "日本" },
  KR: { en: "South Korea", zh: "韓國" },
  AU: { en: "Australia", zh: "澳洲" },
  US: { en: "United States", zh: "美國" },
});

const CITY_SLUG_ALIASES = Object.assign(Object.create(null), {
  hongkong: "hong_kong",
});

export const EXPLORE_CITY_REGISTRY = Object.freeze(
  RAW_CITY_TUPLES.map(([id, labelZh, labelEn, regionId, countryOverride], priority) => {
    const region = EXPLORE_REGION_BY_ID.get(regionId);
    const countryCode = countryOverride ?? region.countryCode;
    const countryNames = COUNTRY_NAMES_BY_CODE[countryCode];
    return Object.freeze({
      id,
      labelZh,
      labelEn,
      regionId,
      countryCode,
      countryNameEn: countryNames.en,
      countryNameZh: countryNames.zh,
      jurisdiction: region.jurisdiction,
      isMainland: region.jurisdiction === "CN_MAINLAND",
      isEnglishSpeaking: regionId === "au" || regionId === "us",
      priority,
    });
  }),
);

export const EXPLORE_CITY_BY_ID = new Map(
  EXPLORE_CITY_REGISTRY.map((entry) => [entry.id, entry]),
);

export function normalizeExploreCitySlug(rawCity) {
  const key = String(rawCity ?? "").trim().toLowerCase();
  return CITY_SLUG_ALIASES[key] ?? key;
}

export function getCityRegistryEntry(rawCity) {
  return EXPLORE_CITY_BY_ID.get(normalizeExploreCitySlug(rawCity)) ?? null;
}

export function formatUnknownCityLabel(rawCity) {
  const key = normalizeExploreCitySlug(rawCity);
  const en = key
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return { zh: key || "unknown", en: en || "Unknown" };
}

export function getExploreCityLabel(rawCity) {
  const entry = getCityRegistryEntry(rawCity);
  if (entry) return { zh: entry.labelZh, en: entry.labelEn };
  return formatUnknownCityLabel(rawCity);
}

export function groupCitiesByRegion(cities) {
  const buckets = new Map();
  for (const city of cities) {
    const entry = getCityRegistryEntry(city.id);
    const regionId = city.regionId ?? entry?.regionId ?? (city.isMainland ? "cn" : "tw");
    let list = buckets.get(regionId);
    if (!list) {
      list = [];
      buckets.set(regionId, list);
    }
    list.push(city);
  }
  const groups = [];
  for (const region of EXPLORE_REGIONS) {
    const list = buckets.get(region.id);
    if (list && list.length > 0) {
      groups.push({ region, cities: list });
    }
  }
  for (const [regionId, list] of buckets.entries()) {
    if (!EXPLORE_REGION_BY_ID.has(regionId) && list.length > 0) {
      groups.push({
        region: {
          id: regionId,
          labelEn: "Other Cities",
          labelZh: "其他城市",
          countryCode: "GLOBAL",
          jurisdiction: "GLOBAL",
        },
        cities: list,
      });
    }
  }
  return groups;
}
