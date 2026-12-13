import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import {
  getCityRegistryEntry,
  getExploreCityLabel,
  normalizeExploreCitySlug,
} from "./explore-cities.mjs";
import { getFoodStations, getShanghaiFoodStations, type FoodShop, type FoodStation } from "./metro";
import { sanitizeSocialPlacePack } from "./social-places-filter.mjs";
import {
  getSocialPlaceSummary,
  getVerifiedSocialPlaces,
  joinPlacesWithLinks,
  type SocialPlaceWithLinks,
} from "./social-places";
import { APP_STORE_URL, parseSiteLang, type SiteLang } from "../app/site";
import { SITE_ORIGIN } from "./site-content";

export type TrustTierLevel =
  | "multi_creator_consensus"
  | "single_external_verified"
  | "catalog_directory";

export interface TrustSignals {
  creator_count: number;
  source_count: number;
  sponsored_filtered: number;
  ad_free_verified: boolean;
  trust_tier_level: TrustTierLevel;
  noise_policy: "stripped_pr_and_five_star_incentives";
}

export interface ChinaSurvivalInfo {
  driver_card: string;
  address: string | null;
  nearest_metro_exit: string | null;
  amap_url: string | null;
  tips: string[];
}

export interface CreatorReceipt {
  platform: string;
  creator: string;
  url: string;
  excerpt: string;
}

export interface MetroStationRef {
  name: string;
  name_en: string | null;
  slug: string;
  city: "taipei" | "shanghai";
  lines: string[];
  guide_url: string;
}

export interface CleanReviewVerdict {
  slug: string;
  name: string;
  name_en: string | null;
  city: string;
  city_label: { zh: string; en: string };
  district: string | null;
  category: string;
  transit_exit: string | null;
  metro_station: MetroStationRef | null;
  coordinates: { lat: number; lng: number } | null;
  cover_image: string | null;
  verdict: string;
  trust_signals: TrustSignals;
  must_order: string[];
  highlights: string[];
  watch_outs: string[];
  china_survival: ChinaSurvivalInfo | null;
  receipts: CreatorReceipt[];
  savvy_url: string;
  source_catalog:
    | "social_consensus"
    | "metro_guide"
    | "hybrid"
    | "live_upstream"
    | "catalog_directory";
}

export interface CatalogStats {
  verified_places: number;
  directory_places: number;
  total_catalog_places: number;
  metro_stations: number;
  verified_sources: number;
  sponsored_filtered_total: number;
  cities_covered: number;
}

export interface CleanReviewSearchOptions {
  q?: string;
  city?: string;
  metro?: string;
  china_ready?: boolean;
  limit?: number;
  lang?: string;
  allowUpstreamFallback?: boolean;
}

export interface CleanReviewSearchResponse {
  status: "verified" | "directory_only" | "unverified_query";
  query: string;
  filters: {
    city: string | null;
    metro: string | null;
    china_ready: boolean;
    limit: number;
    lang: SiteLang;
  };
  catalog_stats: CatalogStats;
  total_matches: number;
  results: CleanReviewVerdict[];
  suggestions: CleanReviewVerdict[];
  can_verify_in_app: boolean;
  verify_hint: string | null;
  verify_app_url: string;
  latency_ms: number;
}

export interface MetroFoodStationResult {
  status: "verified" | "unverified_query";
  query: string;
  station: MetroStationRef | null;
  tagline: string | null;
  places: CleanReviewVerdict[];
  suggestions: MetroStationRef[];
  latency_ms: number;
}

// Compact Traditional -> Simplified fold map for bilingual CJK search matching.
const TRAD_TO_SIMP_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["麵", "面"], ["臺", "台"], ["靜", "静"], ["雙", "双"], ["連", "连"],
  ["館", "馆"], ["東", "东"], ["門", "门"], ["區", "区"], ["鐵", "铁"],
  ["運", "运"], ["滷", "卤"], ["籠", "笼"], ["漿", "浆"], ["燒", "烧"],
  ["餅", "饼"], ["寧", "宁"], ["廣", "广"], ["廈", "厦"], ["蘇", "苏"],
  ["慶", "庆"], ["灣", "湾"], ["國", "国"], ["湯", "汤"], ["鍋", "锅"],
  ["飯", "饭"], ["豬", "猪"], ["雞", "鸡"], ["鴨", "鸭"], ["魚", "鱼"],
  ["蝦", "虾"], ["蔥", "葱"], ["薑", "姜"], ["醬", "酱"], ["鹽", "盐"],
  ["點", "点"], ["攤", "摊"], ["樓", "楼"], ["橋", "桥"], ["園", "园"],
  ["廟", "庙"], ["場", "场"], ["號", "号"], ["萬", "万"], ["華", "华"],
  ["鳳", "凤"], ["龍", "龙"], ["興", "兴"], ["義", "义"], ["陽", "阳"],
  ["陰", "阴"], ["雲", "云"], ["蘭", "兰"], ["蓮", "莲"], ["圓", "圆"],
  ["環", "环"], ["銀", "银"], ["銅", "铜"], ["頭", "头"], ["漢", "汉"],
  ["紅", "红"], ["綠", "绿"], ["藍", "蓝"], ["黃", "黄"], ["鮮", "鲜"],
  ["鹹", "咸"], ["燉", "炖"], ["醃", "腌"], ["乾", "干"], ["濕", "湿"],
  ["軟", "软"], ["濃", "浓"], ["純", "纯"], ["飽", "饱"], ["餓", "饿"],
  ["隊", "队"], ["預", "预"], ["訂", "订"], ["約", "约"], ["現", "现"],
  ["賣", "卖"], ["買", "买"], ["價", "价"], ["錢", "钱"], ["塊", "块"],
  ["實", "实"], ["誠", "诚"], ["話", "话"], ["業", "业"], ["評", "评"],
  ["論", "论"], ["薦", "荐"], ["選", "选"], ["優", "优"], ["質", "质"],
  ["歡", "欢"], ["開", "开"], ["關", "关"], ["閉", "闭"], ["營", "营"],
  ["時", "时"], ["間", "间"], ["週", "周"], ["節", "节"], ["鎮", "镇"],
  ["鄉", "乡"], ["鄰", "邻"], ["線", "线"], ["車", "车"], ["機", "机"],
  ["飛", "飞"], ["島", "岛"], ["樹", "树"], ["葉", "叶"], ["條", "条"],
  ["絲", "丝"], ["顆", "颗"], ["個", "个"], ["隻", "只"], ["盤", "盘"],
  ["壺", "壶"], ["餃", "饺"], ["餛", "馄"], ["飩", "饨"], ["饅", "馒"],
  ["潤", "润"], ["捲", "卷"], ["腸", "肠"], ["愛", "爱"], ["烏", "乌"],
  ["觀", "观"], ["沖", "冲"], ["鬆", "松"], ["頌", "颂"], ["貝", "贝"],
  ["薩", "萨"], ["壽", "寿"], ["蕎", "荞"], ["麥", "麦"], ["婦", "妇"],
  ["羅", "罗"], ["臘", "腊"], ["韓", "韩"], ["樂", "乐"], ["豐", "丰"],
  ["饒", "饶"], ["臨", "临"], ["劍", "剑"], ["導", "导"], ["復", "复"],
  ["紀", "纪"], ["師", "师"], ["町", "町"], ["內", "内"], ["權", "权"],
  ["後", "后"], ["勢", "势"], ["輔", "辅"], ["迴", "回"], ["嗇", "啬"],
  ["莊", "庄"], ["蘆", "芦"], ["圍", "围"], ["崗", "岗"], ["醫", "医"],
  ["電", "电"], ["廳", "厅"], ["廚", "厨"], ["層", "层"], ["鐘", "钟"],
  ["藥", "药"], ["鵝", "鹅"], ["爐", "炉"], ["產", "产"], ["魷", "鱿"],
  ["魯", "鲁"], ["擔", "担"], ["輪", "轮"], ["蘆", "芦"], ["檸", "柠"],
  ["禮", "礼"], ["陸", "陆"], ["灘", "滩"], ["匯", "汇"], ["長", "长"],
  ["楊", "杨"], ["寶", "宝"], ["閔", "闵"], ["飲", "饮"], ["館", "馆"],
  ["鳳", "凤"], ["鹹", "咸"], ["鴨", "鸭"], ["龜", "龟"], ["雞", "鸡"],
  ["麵", "面"], ["館", "馆"], ["匯", "汇"], ["匯", "汇"], ["滬", "沪"],
];

const TRAD_TO_SIMP = new Map<string, string>(TRAD_TO_SIMP_PAIRS);

export function normalizeSearchText(raw: string | null | undefined): string {
  if (!raw) return "";
  const lowered = raw.normalize("NFKC").toLowerCase();
  let folded = "";
  for (let i = 0; i < lowered.length; i += 1) {
    const ch = lowered[i];
    folded += TRAD_TO_SIMP.get(ch) ?? ch;
  }
  return folded.replace(/[\u2018\u2019'`".,!?;:()\[\]{}（）【】「」『』、，。！？：；·•\-_/\\]+/g, " ").replace(/\s+/g, " ").trim();
}

function compactSearchText(raw: string | null | undefined): string {
  return normalizeSearchText(raw).replace(/\s+/g, "");
}

function tokenizeQuery(raw: string): string[] {
  const norm = normalizeSearchText(raw);
  if (!norm) return [];
  const rawTokens = norm.split(" ").filter((t) => t.length > 0);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const tok of rawTokens) {
    if (!seen.has(tok)) {
      seen.add(tok);
      out.push(tok);
    }
  }
  return out;
}

const CITY_NAME_TO_SLUG = new Map<string, string>();
function ensureCityNameLookup(): Map<string, string> {
  if (CITY_NAME_TO_SLUG.size > 0) return CITY_NAME_TO_SLUG;
  const summary = getSocialPlaceSummary();
  for (const facet of summary.city_facets) {
    CITY_NAME_TO_SLUG.set(facet.id, facet.id);
    CITY_NAME_TO_SLUG.set(compactSearchText(facet.id), facet.id);
    CITY_NAME_TO_SLUG.set(compactSearchText(facet.labelZh), facet.id);
    CITY_NAME_TO_SLUG.set(compactSearchText(facet.labelEn), facet.id);
  }
  // Common bilingual aliases
  const extra: ReadonlyArray<readonly [string, string]> = [
    ["台北市", "taipei"],
    ["臺北市", "taipei"],
    ["新北市", "new_taipei"],
    ["上海市", "shanghai"],
    ["北京市", "beijing"],
    ["深圳市", "shenzhen"],
    ["成都市", "chengdu"],
    ["廣州市", "guangzhou"],
    ["广州市", "guangzhou"],
    ["杭州市", "hangzhou"],
    ["台南市", "tainan"],
    ["臺南市", "tainan"],
    ["台中市", "taichung"],
    ["臺中市", "taichung"],
    ["高雄市", "kaohsiung"],
    ["東京都", "tokyo"],
    ["大阪市", "osaka"],
    ["京都市", "kyoto"],
    ["首爾市", "seoul"],
    ["首尔市", "seoul"],
    ["nyc", "new_york"],
    ["sf", "san_francisco"],
    ["la", "los_angeles"],
    ["hk", "hong_kong"],
  ];
  for (const [alias, slug] of extra) {
    CITY_NAME_TO_SLUG.set(compactSearchText(alias), slug);
  }
  return CITY_NAME_TO_SLUG;
}

export function resolveCityFilter(rawCity: string | null | undefined): string | null {
  if (!rawCity) return null;
  const trimmed = rawCity.trim();
  if (!trimmed || trimmed.toLowerCase() === "all") return null;
  const slugDirect = normalizeExploreCitySlug(trimmed);
  const map = ensureCityNameLookup();
  if (map.has(slugDirect)) return map.get(slugDirect) ?? null;
  const compact = compactSearchText(trimmed);
  if (map.has(compact)) return map.get(compact) ?? null;
  if (getCityRegistryEntry(slugDirect)) return slugDirect;
  return slugDirect;
}

const RAW_SOCIAL_NOISE_RE =
  /^\d+\s*(?:likes?|comments?|replies?|views?)\b|座標已對齊|已透過\s*Overture|未驗證欄位標示為\s*unknown|View all \d+|#\S+\s+#\S+/i;

function isCleanHighlightLine(text: string): boolean {
  if (!text) return false;
  if (RAW_SOCIAL_NOISE_RE.test(text)) return false;
  if (text.length > 150) return false;
  return true;
}

function stripHighlightPrefix(text: string): string {
  return text
    .replace(/^(?:推薦重點|推荐重点|參考價位|参考价位|交通便利)[:：]\s*/, "")
    .trim();
}

function extractMustOrderFromPlace(place: SocialPlaceWithLinks, lang: SiteLang): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (item: string) => {
    const cleaned = item
      .replace(/（[^）]*食記[^）]*）/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned || cleaned.length > 64) return;
    if (/經典必訪|经典必访|散步/.test(cleaned) && out.length > 0) return;
    const key = compactSearchText(cleaned);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(cleaned);
  };

  if (Array.isArray(place.unbiased_consensus.must_order)) {
    for (const dish of place.unbiased_consensus.must_order) {
      if (lang === "en") {
        add(dish.en && dish.local && dish.en !== dish.local ? `${dish.en} (${dish.local})` : dish.en || dish.local);
      } else {
        add(dish.local || dish.en);
      }
      if (out.length >= 5) return out;
    }
  }

  for (const h of place.unbiased_consensus.highlights) {
    if (/^(?:推薦重點|推荐重点)[:：]/.test(h)) {
      const body = stripHighlightPrefix(h);
      for (const part of body.split(/[、,，/／]/)) {
        add(part);
        if (out.length >= 5) return out;
      }
    }
  }

  for (const link of place.links) {
    const items = link.extracted_facts?.signature_items ?? [];
    for (const item of items) {
      add(item);
      if (out.length >= 5) return out;
    }
  }

  return out;
}

function extractCleanHighlights(place: SocialPlaceWithLinks, lang: SiteLang): string[] {
  const source =
    lang === "en" && place.unbiased_consensus.highlights_en?.length
      ? place.unbiased_consensus.highlights_en
      : place.unbiased_consensus.highlights;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of source) {
    if (!isCleanHighlightLine(raw)) continue;
    const cleaned = stripHighlightPrefix(raw);
    if (!cleaned) continue;
    const key = compactSearchText(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 4) break;
  }
  if (out.length === 0 && place.unbiased_consensus.highlights_en?.length) {
    return place.unbiased_consensus.highlights_en.slice(0, 3);
  }
  return out;
}

function extractCleanWatchOuts(place: SocialPlaceWithLinks, lang: SiteLang): string[] {
  const source =
    lang === "en" && place.unbiased_consensus.caveats_en?.length
      ? place.unbiased_consensus.caveats_en
      : place.unbiased_consensus.caveats;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of source) {
    const cleaned = raw.trim();
    if (!cleaned) continue;
    if (/未驗證欄位標示為\s*unknown/.test(cleaned) && source.length > 1) continue;
    const key = compactSearchText(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 4) break;
  }
  if (out.length === 0) {
    return [
      lang === "en"
        ? "Verify current hours and queue status before visiting."
        : "尖峰時段建議錯開排隊，出發前確認最新營業時間。",
    ];
  }
  return out;
}

function buildPlaceVerdictText(
  place: SocialPlaceWithLinks,
  mustOrder: string[],
  highlights: string[],
  lang: SiteLang,
): string {
  const creators = place.unbiased_consensus.creator_count;
  const sources = place.unbiased_consensus.source_count;
  const filtered = place.unbiased_consensus.anti_ad_badge.quarantined_count;

  if (lang === "en") {
    if (place.unbiased_consensus.summary_en) {
      return place.unbiased_consensus.summary_en;
    }
    const nameEn = place.localized_names?.en || place.canonical_name;
    const dishNote = mustOrder.length > 0 ? ` Standouts: ${mustOrder.slice(0, 2).join(", ")}.` : "";
    const filteredNote = filtered > 0 ? ` (${filtered} sponsored/PR posts stripped)` : "";
    return `${nameEn} is verified by ${creators} independent creator${creators === 1 ? "" : "s"} across ${sources} ad-free post${sources === 1 ? "" : "s"}${filteredNote}.${dishNote}`;
  }

  const rawSummary = place.unbiased_consensus.summary?.trim() ?? "";
  const isBoilerplate = /^彙整\s*\d+\s*位創作者|^彙整\s*\d+\s*則無業配/.test(rawSummary);
  if (rawSummary && !isBoilerplate) {
    return rawSummary;
  }

  const dishPart = mustOrder.length > 0 ? `必點聚焦${mustOrder.slice(0, 2).join("、")}。` : "";
  const highlightPart =
    !dishPart && highlights.length > 0 ? `${highlights[0]}。` : "";
  const filterPart =
    filtered > 0 ? `已濾除 ${filtered} 則疑似業配／公關文，` : "零業配核實，";
  return `${filterPart}由 ${creators} 位獨立創作者共 ${sources} 則真實口碑驗證。${dishPart || highlightPart}`.trim();
}

function buildChinaSurvival(place: SocialPlaceWithLinks, lang: SiteLang): ChinaSurvivalInfo | null {
  if (place.region_jurisdiction !== "CN_MAINLAND" && !place.inbound_china_kit) {
    return null;
  }
  const kit = place.inbound_china_kit;
  const localName = place.localized_names?.zh_hans || place.canonical_name;
  const addr = place.address ?? null;
  const rawCard = kit?.zh_taxi_card && kit.zh_taxi_card !== "unknown" ? kit.zh_taxi_card : null;
  const driverCard =
    rawCard ??
    `师傅，请带我去：${localName}${addr ? `（${addr}）` : ""}`;
  const exit =
    (kit?.nearest_metro_exit && kit.nearest_metro_exit !== "unknown"
      ? kit.nearest_metro_exit
      : null) ??
    place.nearest_transit ??
    null;

  const tips: string[] = [];
  if (kit?.payment_support?.length && !kit.payment_support.every((p) => p === "unknown")) {
    tips.push(
      lang === "en"
        ? `Payments: ${kit.payment_support.join(", ")}`
        : `支付方式：${kit.payment_support.join("、")}`,
    );
  } else {
    tips.push(
      lang === "en"
        ? "Link a foreign card in Alipay or WeChat Pay before ordering."
        : "建議提前綁定支付寶或微信支付海外信用卡。",
    );
  }
  if (kit?.ordering_mode && kit.ordering_mode !== "unknown") {
    tips.push(
      lang === "en"
        ? `Ordering: ${kit.ordering_mode.replaceAll("_", " ")}`
        : `點餐方式：${kit.ordering_mode.replaceAll("_", " ")}`,
    );
  }
  if (kit?.booking_friction && kit.booking_friction !== "unknown") {
    tips.push(
      lang === "en"
        ? `Queue/Booking: ${kit.booking_friction.replaceAll("_", " ")}`
        : `候位與預約：${kit.booking_friction.replaceAll("_", " ")}`,
    );
  }
  if (exit) {
    tips.push(lang === "en" ? `Nearest Metro: ${exit}` : `鄰近地鐵：${exit}`);
  }

  return {
    driver_card: driverCard,
    address: addr,
    nearest_metro_exit: exit,
    amap_url: kit?.amap_map_url ?? null,
    tips,
  };
}

interface IndexedPlaceEntry {
  slug: string;
  city: string;
  chinaReady: boolean;
  creatorCount: number;
  sourceCount: number;
  sponsoredFiltered: number;
  // Pre-normalized search fields
  nameNorm: string;
  nameCompact: string;
  aliasesNorm: string[];
  aliasesCompact: string[];
  dishesNorm: string;
  stationNorm: string;
  stationCompact: string;
  stationSlug: string | null;
  districtNorm: string;
  cityNorm: string;
  bodyNorm: string;
  creatorsNorm: string;
  // Backing payload
  socialPlace: SocialPlaceWithLinks | null;
  metroStation: MetroStationRef | null;
  metroShop: FoodShop | null;
  metroPhoto: string | null;
  metroTagline: string | null;
  metroPostUrls: Array<{ platform: string; url: string }>;
}

interface IndexedMetroStation {
  ref: MetroStationRef;
  stationNorm: string;
  stationCompact: string;
  tagline: string | null;
  entries: IndexedPlaceEntry[];
}

interface EngineIndex {
  entries: IndexedPlaceEntry[];
  bySlug: Map<string, IndexedPlaceEntry>;
  byCity: Map<string, IndexedPlaceEntry[]>;
  stations: IndexedMetroStation[];
  stationBySlug: Map<string, IndexedMetroStation>;
  stats: CatalogStats;
}

let cachedIndex: EngineIndex | null = null;

function makeStationRef(station: FoodStation): MetroStationRef {
  return {
    name: station.station,
    name_en: station.name_en ?? null,
    slug: station.slug,
    city: station.city,
    lines: Array.isArray(station.metro_lines) ? station.metro_lines : [],
    guide_url: `${SITE_ORIGIN}/metro/${station.slug}`,
  };
}

function buildMetroPostUrls(station: FoodStation): Array<{ platform: string; url: string }> {
  const out: Array<{ platform: string; url: string }> = [];
  if (station.posts?.threads) out.push({ platform: "threads", url: station.posts.threads });
  if (station.posts?.instagram) out.push({ platform: "instagram", url: station.posts.instagram });
  if (station.posts?.xiaohongshu) out.push({ platform: "xiaohongshu", url: station.posts.xiaohongshu });
  return out;
}

function makeSafeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 96);
}

function findShopPhoto(station: FoodStation, shop: FoodShop): string | null {
  const photos = station.images?.photos ?? [];
  if (photos.length === 0) return null;
  const key = shop.key ? shop.key.toLowerCase() : "";
  if (key) {
    const matched = photos.find((p) => p.toLowerCase().includes(key));
    if (matched) return matched;
  }
  return photos[0] ?? null;
}

function buildSocialEntry(place: SocialPlaceWithLinks): IndexedPlaceEntry {
  const cityLabel = getExploreCityLabel(place.city);
  const aliases = [
    place.localized_names?.zh_hant,
    place.localized_names?.zh_hans,
    place.localized_names?.en,
    ...(place.aliases ?? []),
  ].filter((x): x is string => typeof x === "string" && x.trim().length > 0);

  const dishesParts: string[] = [];
  if (Array.isArray(place.unbiased_consensus.must_order)) {
    for (const d of place.unbiased_consensus.must_order) {
      if (d.local) dishesParts.push(d.local);
      if (d.en) dishesParts.push(d.en);
    }
  }
  for (const link of place.links) {
    for (const sig of link.extracted_facts?.signature_items ?? []) {
      dishesParts.push(sig);
    }
  }

  const bodyParts = [
    place.address ?? "",
    place.unbiased_consensus.summary ?? "",
    place.unbiased_consensus.summary_en ?? "",
    ...place.unbiased_consensus.highlights,
    ...(place.unbiased_consensus.highlights_en ?? []),
    ...place.unbiased_consensus.caveats,
    ...(place.unbiased_consensus.caveats_en ?? []),
    ...place.links.slice(0, 6).map((l) => l.evidence_quote),
  ];

  const creatorsParts = place.links.map(
    (l) => `${l.creator_handle} ${l.creator_display_name ?? ""}`,
  );

  const stationText = [
    place.nearest_transit ?? "",
    place.inbound_china_kit?.nearest_metro_exit && place.inbound_china_kit.nearest_metro_exit !== "unknown"
      ? place.inbound_china_kit.nearest_metro_exit
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    slug: place.savvy_place_id,
    city: place.city,
    chinaReady: place.region_jurisdiction === "CN_MAINLAND" || Boolean(place.inbound_china_kit),
    creatorCount: place.unbiased_consensus.creator_count,
    sourceCount: place.unbiased_consensus.source_count,
    sponsoredFiltered: place.unbiased_consensus.anti_ad_badge.quarantined_count,
    nameNorm: normalizeSearchText(place.canonical_name),
    nameCompact: compactSearchText(place.canonical_name),
    aliasesNorm: aliases.map((a) => normalizeSearchText(a)).filter(Boolean),
    aliasesCompact: aliases.map((a) => compactSearchText(a)).filter(Boolean),
    dishesNorm: normalizeSearchText(dishesParts.join(" ")),
    stationNorm: normalizeSearchText(stationText),
    stationCompact: compactSearchText(stationText),
    stationSlug: null,
    districtNorm: normalizeSearchText(place.district ?? ""),
    cityNorm: normalizeSearchText(`${place.city} ${cityLabel.zh} ${cityLabel.en}`),
    bodyNorm: normalizeSearchText(bodyParts.join(" ")),
    creatorsNorm: normalizeSearchText(creatorsParts.join(" ")),
    socialPlace: place,
    metroStation: null,
    metroShop: null,
    metroPhoto: null,
    metroTagline: null,
    metroPostUrls: [],
  };
}

function buildMetroOnlyEntry(
  station: FoodStation,
  stationRef: MetroStationRef,
  shop: FoodShop,
  shopIdx: number,
  metroPostUrls: Array<{ platform: string; url: string }>,
): IndexedPlaceEntry {
  const name = (shop.name ?? "").trim() || `${station.station}站店家 ${shopIdx + 1}`;
  const slugBase = makeSafeSlug(`metro_${station.slug}_${shop.key || shopIdx + 1}`);
  const cityLabel = getExploreCityLabel(station.city);
  const stationLabel = `${station.station} ${station.station}站 ${station.name_en ?? ""} ${station.slug} ${shop.exit_walk ?? ""}`;
  const dishes = shop.dish ?? "";
  const body = [shop.dish ?? "", shop.price ?? "", shop.address ?? "", shop.hours ?? "", station.tagline ?? ""].join(" ");
  const sourceUrls = (shop.sources ?? []).filter((u) => typeof u === "string" && u.startsWith("http"));

  return {
    slug: slugBase,
    city: station.city,
    chinaReady: station.city === "shanghai",
    creatorCount: 1,
    sourceCount: Math.max(1, sourceUrls.length + metroPostUrls.length),
    sponsoredFiltered: 0,
    nameNorm: normalizeSearchText(name),
    nameCompact: compactSearchText(name),
    aliasesNorm: [],
    aliasesCompact: [],
    dishesNorm: normalizeSearchText(dishes),
    stationNorm: normalizeSearchText(stationLabel),
    stationCompact: compactSearchText(stationLabel),
    stationSlug: station.slug,
    districtNorm: normalizeSearchText(shop.address ?? ""),
    cityNorm: normalizeSearchText(`${station.city} ${cityLabel.zh} ${cityLabel.en}`),
    bodyNorm: normalizeSearchText(body),
    creatorsNorm: "savvysave_ savvy",
    socialPlace: null,
    metroStation: stationRef,
    metroShop: shop,
    metroPhoto: findShopPhoto(station, shop),
    metroTagline: station.tagline ?? null,
    metroPostUrls,
  };
}

function ensureIndex(): EngineIndex {
  if (cachedIndex) return cachedIndex;

  const socialSummary = getSocialPlaceSummary();
  const socialPlaces = getVerifiedSocialPlaces();
  const entries: IndexedPlaceEntry[] = [];
  const bySlug = new Map<string, IndexedPlaceEntry>();
  const byCity = new Map<string, IndexedPlaceEntry[]>();
  const socialByCityAndCompactName = new Map<string, IndexedPlaceEntry>();

  const pushToCity = (entry: IndexedPlaceEntry) => {
    let bucket = byCity.get(entry.city);
    if (!bucket) {
      bucket = [];
      byCity.set(entry.city, bucket);
    }
    bucket.push(entry);
  };

  for (const place of socialPlaces) {
    const entry = buildSocialEntry(place);
    entries.push(entry);
    bySlug.set(entry.slug, entry);
    pushToCity(entry);
    if (entry.nameCompact) {
      const key = `${entry.city}\0${entry.nameCompact}`;
      if (!socialByCityAndCompactName.has(key)) {
        socialByCityAndCompactName.set(key, entry);
      }
    }
  }

  const allMetroStations: FoodStation[] = [
    ...getFoodStations(),
    ...getShanghaiFoodStations(),
  ];

  const stations: IndexedMetroStation[] = [];
  const stationBySlug = new Map<string, IndexedMetroStation>();
  let extraMetroSources = 0;

  for (const station of allMetroStations) {
    const ref = makeStationRef(station);
    const postUrls = buildMetroPostUrls(station);
    const stationEntries: IndexedPlaceEntry[] = [];
    const stationNorm = normalizeSearchText(
      `${station.station} ${station.station}站 ${station.name_en ?? ""} ${station.slug}`,
    );
    const stationCompact = compactSearchText(
      `${station.station} ${station.name_en ?? ""} ${station.slug}`,
    );

    for (let i = 0; i < (station.shops?.length ?? 0); i += 1) {
      const shop = station.shops[i];
      if (!shop || !shop.name?.trim()) continue;
      const shopCompact = compactSearchText(shop.name);
      const existing = socialByCityAndCompactName.get(`${station.city}\0${shopCompact}`);

      if (existing) {
        // Enrich existing social consensus place with metro exit/station context.
        if (!existing.metroStation) {
          existing.metroStation = ref;
          existing.stationSlug = station.slug;
          existing.metroShop = shop;
          existing.metroPhoto = existing.metroPhoto ?? findShopPhoto(station, shop);
          existing.metroTagline = station.tagline ?? null;
          existing.metroPostUrls = postUrls;
          existing.stationNorm = normalizeSearchText(
            `${existing.stationNorm} ${station.station} ${station.station}站 ${station.name_en ?? ""} ${station.slug} ${shop.exit_walk ?? ""}`,
          );
          existing.stationCompact = compactSearchText(existing.stationNorm);
          if (shop.dish) {
            existing.dishesNorm = normalizeSearchText(`${existing.dishesNorm} ${shop.dish}`);
          }
        }
        stationEntries.push(existing);
      } else {
        const metroEntry = buildMetroOnlyEntry(station, ref, shop, i, postUrls);
        // Ensure unique slug
        let uniqueSlug = metroEntry.slug;
        let suffix = 2;
        while (bySlug.has(uniqueSlug)) {
          uniqueSlug = `${metroEntry.slug}_${suffix}`;
          suffix += 1;
        }
        metroEntry.slug = uniqueSlug;
        entries.push(metroEntry);
        bySlug.set(metroEntry.slug, metroEntry);
        pushToCity(metroEntry);
        stationEntries.push(metroEntry);
        extraMetroSources += metroEntry.sourceCount;
      }
    }

    const indexedStation: IndexedMetroStation = {
      ref,
      stationNorm,
      stationCompact,
      tagline: station.tagline ?? null,
      entries: stationEntries,
    };
    stations.push(indexedStation);
    stationBySlug.set(station.slug, indexedStation);
  }

  let totalQuarantinedFromPlaces = 0;
  for (const place of socialPlaces) {
    totalQuarantinedFromPlaces += place.unbiased_consensus.anti_ad_badge.quarantined_count;
  }

  const dirSummary = readDirectoryCountsFast();
  const stats: CatalogStats = {
    verified_places: entries.length,
    directory_places: dirSummary.directoryOnlyCount,
    total_catalog_places: Math.max(entries.length, dirSummary.totalCatalogPlaces),
    metro_stations: allMetroStations.length,
    verified_sources: socialSummary.summary.total_verified_links + extraMetroSources,
    sponsored_filtered_total: Math.max(
      socialSummary.summary.total_quarantined_links,
      totalQuarantinedFromPlaces,
    ),
    cities_covered: socialSummary.city_facets.length,
  };

  cachedIndex = {
    entries,
    bySlug,
    byCity,
    stations,
    stationBySlug,
    stats,
  };
  return cachedIndex;
}

type RawDirectoryTuple = [
  string, // id
  string, // name
  string | null, // en
  string, // city
  string | null, // district
  string, // cat
  string, // jur
  number, // lat
  number, // lng
  number | null, // gLat
  number | null, // gLng
  string | null, // addr
  string | null, // transit
];

interface DirectoryEntry {
  id: string;
  name: string;
  nameEn: string | null;
  city: string;
  district: string | null;
  category: string;
  jurisdiction: string;
  lat: number;
  lng: number;
  gcjLat: number | null;
  gcjLng: number | null;
  address: string | null;
  transit: string | null;
  nameCompact: string;
  enCompact: string;
  districtNorm: string;
  addressNorm: string;
  transitCompact: string;
}

interface DirectoryIndex {
  totalCatalogPlaces: number;
  directoryOnlyCount: number;
  rawRows: RawDirectoryTuple[];
  rawByCity: Map<string, RawDirectoryTuple[]>;
  rawBySlug: Map<string, RawDirectoryTuple>;
  normalizedByCity: Map<string, DirectoryEntry[]>;
  allNormalized: DirectoryEntry[] | null;
}

const DIRECTORY_GZ_PATH = join(process.cwd(), "lib", "places-directory.public.json.gz");
let cachedDirectory: DirectoryIndex | null = null;

function hydrateDirectoryTuple(t: RawDirectoryTuple): DirectoryEntry {
  return {
    id: t[0],
    name: t[1],
    nameEn: t[2],
    city: t[3],
    district: t[4],
    category: t[5],
    jurisdiction: t[6],
    lat: t[7],
    lng: t[8],
    gcjLat: t[6] === "CN_MAINLAND" ? t[9] : null,
    gcjLng: t[6] === "CN_MAINLAND" ? t[10] : null,
    address: t[11],
    transit: t[12],
    nameCompact: compactSearchText(t[1]),
    enCompact: t[2] ? compactSearchText(t[2]) : "",
    districtNorm: t[4] ? normalizeSearchText(t[4]) : "",
    addressNorm: t[11] ? normalizeSearchText(t[11]) : "",
    transitCompact: t[12] ? compactSearchText(t[12]) : "",
  };
}

function ensureDirectoryIndex(): DirectoryIndex {
  if (cachedDirectory) return cachedDirectory;
  if (!existsSync(DIRECTORY_GZ_PATH)) {
    cachedDirectory = {
      totalCatalogPlaces: 0,
      directoryOnlyCount: 0,
      rawRows: [],
      rawByCity: new Map(),
      rawBySlug: new Map(),
      normalizedByCity: new Map(),
      allNormalized: [],
    };
    return cachedDirectory;
  }

  const raw = JSON.parse(gunzipSync(readFileSync(DIRECTORY_GZ_PATH)).toString("utf8")) as {
    total_catalog_places?: number;
    directory_only_count?: number;
    rows?: RawDirectoryTuple[];
  };
  const rawRows = Array.isArray(raw.rows) ? raw.rows : [];
  const rawByCity = new Map<string, RawDirectoryTuple[]>();
  const rawBySlug = new Map<string, RawDirectoryTuple>();

  for (let i = 0; i < rawRows.length; i += 1) {
    const t = rawRows[i];
    rawBySlug.set(t[0], t);
    let bucket = rawByCity.get(t[3]);
    if (!bucket) {
      bucket = [];
      rawByCity.set(t[3], bucket);
    }
    bucket.push(t);
  }

  cachedDirectory = {
    totalCatalogPlaces:
      typeof raw.total_catalog_places === "number" ? raw.total_catalog_places : rawRows.length,
    directoryOnlyCount:
      typeof raw.directory_only_count === "number" ? raw.directory_only_count : rawRows.length,
    rawRows,
    rawByCity,
    rawBySlug,
    normalizedByCity: new Map(),
    allNormalized: null,
  };
  return cachedDirectory;
}

function getNormalizedDirectoryPool(city: string | null): DirectoryEntry[] {
  const dir = ensureDirectoryIndex();
  if (city) {
    let entries = dir.normalizedByCity.get(city);
    if (!entries) {
      const tuples = dir.rawByCity.get(city) ?? [];
      entries = tuples.map(hydrateDirectoryTuple);
      dir.normalizedByCity.set(city, entries);
    }
    return entries;
  }
  if (!dir.allNormalized) {
    dir.allNormalized = dir.rawRows.map(hydrateDirectoryTuple);
  }
  return dir.allNormalized;
}

function readDirectoryCountsFast(): { totalCatalogPlaces: number; directoryOnlyCount: number } {
  const dir = ensureDirectoryIndex();
  return {
    totalCatalogPlaces: dir.totalCatalogPlaces,
    directoryOnlyCount: dir.directoryOnlyCount,
  };
}

function resolveTrustTierLevel(creatorCount: number, sourceCount: number): TrustTierLevel {
  if (creatorCount >= 2) return "multi_creator_consensus";
  if (sourceCount >= 1) return "single_external_verified";
  return "catalog_directory";
}

function directoryEntryToVerdict(entry: DirectoryEntry, lang: SiteLang): CleanReviewVerdict {
  const cityLabel = getExploreCityLabel(entry.city);
  const verdict =
    lang === "en"
      ? `Listed on Savvy's 98k map directory (${cityLabel.en}${entry.district ? ` · ${entry.district}` : ""}) — no verified reviews yet. Visit or paste a social link in Savvy to be the first to verify.`
      : lang === "zh-Hans"
        ? `已收录于 Savvy 全量地图目录（${cityLabel.zh}${entry.district ? `・${entry.district}` : ""}），目前尚无实测口碑。欢迎点下方按钮或在 Savvy App 成为第一位实测者。`
        : lang === "ja"
          ? `Savvy マップディレクトリ収録済み（${cityLabel.en}）— まだ認証済み口コミはありません。最初の実体験レビューを投稿できます。`
          : lang === "ko"
            ? `Savvy 지도 디렉토리 수록 장소(${cityLabel.en}) — 아직 검증된 후기가 없습니다. 첫 실방문 후기를 남겨보세요.`
            : `已收錄於 Savvy 全量地圖目錄（${cityLabel.zh}${entry.district ? `・${entry.district}` : ""}），目前尚無實測口碑。歡迎點擊下方回饋或在 Savvy App 成為第一位實測者。`;

  const isChina = entry.jurisdiction === "CN_MAINLAND";
  const chinaSurvival: ChinaSurvivalInfo | null = isChina
    ? {
        driver_card: `师傅，请带我去：${entry.name}${entry.address ? `（${entry.address}）` : ""}`,
        address: entry.address,
        nearest_metro_exit: entry.transit,
        amap_url:
          entry.gcjLat !== null && entry.gcjLng !== null
            ? `https://uri.amap.com/marker?position=${entry.gcjLng},${entry.gcjLat}&name=${encodeURIComponent(entry.name)}`
            : null,
        tips: [
          lang === "en"
            ? "Directory coordinates verified; payment & hours await first visitor report."
            : "已對齊地圖座標；支付與營業時間待第一位實測者補充。",
        ],
      }
    : null;

  return {
    slug: entry.id,
    name: entry.name,
    name_en: entry.nameEn,
    city: entry.city,
    city_label: cityLabel,
    district: entry.district,
    category: entry.category,
    transit_exit: entry.transit,
    metro_station: null,
    coordinates: { lat: entry.lat, lng: entry.lng },
    cover_image: null,
    verdict,
    trust_signals: {
      creator_count: 0,
      source_count: 0,
      sponsored_filtered: 0,
      ad_free_verified: false,
      trust_tier_level: "catalog_directory",
      noise_policy: "stripped_pr_and_five_star_incentives",
    },
    must_order: [],
    highlights: [],
    watch_outs: [],
    china_survival: chinaSurvival,
    receipts: [],
    savvy_url: `${SITE_ORIGIN}/explore?city=${encodeURIComponent(entry.city)}&q=${encodeURIComponent(entry.name)}`,
    source_catalog: "catalog_directory",
  };
}

function scoreDirectoryEntry(
  entry: DirectoryEntry,
  qNorm: string,
  qCompact: string,
  tokens: string[],
  metroCompact: string,
): number {
  if (metroCompact && !entry.transitCompact.includes(metroCompact)) return 0;
  if (!qCompact) return 0;

  let score = 0;
  if (entry.nameCompact === qCompact || (entry.enCompact && entry.enCompact === qCompact)) {
    score = 135;
  } else if (
    entry.nameCompact.startsWith(qCompact) ||
    (entry.enCompact && entry.enCompact.startsWith(qCompact))
  ) {
    score = 100;
  } else if (
    entry.nameCompact.includes(qCompact) ||
    (entry.enCompact && entry.enCompact.includes(qCompact))
  ) {
    score = 76;
  } else if (entry.districtNorm && entry.districtNorm.includes(qNorm)) {
    score = 30;
  } else if (entry.addressNorm && entry.addressNorm.includes(qNorm)) {
    score = 26;
  } else if (entry.transitCompact && entry.transitCompact.includes(qCompact)) {
    score = 24;
  } else if (tokens.length > 1) {
    let matched = 0;
    let tokScore = 0;
    for (const tok of tokens) {
      const tc = tok.replace(/\s+/g, "");
      if (entry.nameCompact.includes(tc) || (entry.enCompact && entry.enCompact.includes(tc))) {
        matched += 1;
        tokScore += 30;
      } else if (entry.districtNorm.includes(tok) || entry.addressNorm.includes(tok)) {
        matched += 1;
        tokScore += 14;
      }
    }
    if (matched === tokens.length) {
      score = tokScore + 12;
    }
  }
  return score;
}

function searchDirectoryEntries(
  qNorm: string,
  qCompact: string,
  tokens: string[],
  city: string | null,
  metroCompact: string,
  chinaReady: boolean,
  maxResults: number,
  excludeSlugs: Set<string>,
): { totalMatches: number; top: DirectoryEntry[] } {
  if (!qCompact || maxResults < 0) return { totalMatches: 0, top: [] };
  const pool = getNormalizedDirectoryPool(city);
  if (pool.length === 0) return { totalMatches: 0, top: [] };

  let totalMatches = 0;
  const top: Array<{ entry: DirectoryEntry; score: number }> = [];
  let minTopScore = -1;

  for (let i = 0; i < pool.length; i += 1) {
    const entry = pool[i];
    if (chinaReady && entry.jurisdiction !== "CN_MAINLAND") continue;
    if (excludeSlugs.has(entry.id)) continue;
    const score = scoreDirectoryEntry(entry, qNorm, qCompact, tokens, metroCompact);
    if (score <= 0) continue;
    totalMatches += 1;
    if (maxResults > 0 && (top.length < maxResults || score > minTopScore)) {
      top.push({ entry, score });
      if (top.length > maxResults * 2) {
        top.sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name));
        top.length = maxResults;
        minTopScore = top[top.length - 1].score;
      }
    }
  }

  if (maxResults === 0) return { totalMatches, top: [] };
  top.sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name));
  return { totalMatches, top: top.slice(0, maxResults).map((x) => x.entry) };
}

function toVerdict(
  entry: IndexedPlaceEntry,
  lang: SiteLang,
  overrideSourceCatalog?: CleanReviewVerdict["source_catalog"],
): CleanReviewVerdict {
  const cityLabel = getExploreCityLabel(entry.city);

  if (entry.socialPlace) {
    const p = entry.socialPlace;
    const mustOrder = extractMustOrderFromPlace(p, lang);
    if (mustOrder.length === 0 && entry.metroShop?.dish) {
      for (const d of entry.metroShop.dish.split(/[、,，/／]/)) {
        const t = d.trim();
        if (t) mustOrder.push(t);
        if (mustOrder.length >= 4) break;
      }
    }
    const highlights = extractCleanHighlights(p, lang);
    const watchOuts = extractCleanWatchOuts(p, lang);
    const transitExit =
      entry.metroShop?.exit_walk?.trim() ||
      p.nearest_transit ||
      (p.inbound_china_kit?.nearest_metro_exit && p.inbound_china_kit.nearest_metro_exit !== "unknown"
        ? p.inbound_china_kit.nearest_metro_exit
        : null);

    const receipts: CreatorReceipt[] = p.links.slice(0, 5).map((link) => ({
      platform: link.platform,
      creator: link.creator_handle,
      url: link.canonical_url,
      excerpt: link.evidence_quote,
    }));

    const coverImage = p.cover_image?.url ?? entry.metroPhoto ?? null;
    const sourceCatalog =
      overrideSourceCatalog ?? (entry.metroStation ? "hybrid" : "social_consensus");

    return {
      slug: entry.slug,
      name: p.canonical_name,
      name_en: p.localized_names?.en ?? null,
      city: p.city,
      city_label: cityLabel,
      district: p.district ?? null,
      category: p.category,
      transit_exit: transitExit,
      metro_station: entry.metroStation,
      coordinates: p.canonical_wgs84
        ? { lat: p.canonical_wgs84.lat, lng: p.canonical_wgs84.lng }
        : null,
      cover_image: coverImage,
      verdict: buildPlaceVerdictText(p, mustOrder, highlights, lang),
      trust_signals: {
        creator_count: p.unbiased_consensus.creator_count,
        source_count: p.unbiased_consensus.source_count,
        sponsored_filtered: p.unbiased_consensus.anti_ad_badge.quarantined_count,
        ad_free_verified: p.unbiased_consensus.anti_ad_badge.zero_paid_ads !== false,
        trust_tier_level: resolveTrustTierLevel(
          p.unbiased_consensus.creator_count,
          p.unbiased_consensus.source_count,
        ),
        noise_policy: "stripped_pr_and_five_star_incentives",
      },
      must_order: mustOrder,
      highlights,
      watch_outs: watchOuts,
      china_survival: buildChinaSurvival(p, lang),
      receipts,
      savvy_url: `${SITE_ORIGIN}/explore?city=${encodeURIComponent(p.city)}&place=${encodeURIComponent(p.savvy_place_id)}`,
      source_catalog: sourceCatalog,
    };
  }

  // Metro-guide curated shop entry
  const shop = entry.metroShop!;
  const station = entry.metroStation!;
  const shopName = (shop.name ?? "").trim();
  const mustOrder = (shop.dish ?? "")
    .split(/[、,，/／]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);

  const highlights: string[] = [];
  if (shop.dish) highlights.push(lang === "en" ? `Signature: ${shop.dish}` : `招牌必點：${shop.dish}`);
  if (shop.price) highlights.push(lang === "en" ? `Reference price: ${shop.price}` : `參考價位：${shop.price}`);
  if (shop.exit_walk) {
    highlights.push(
      lang === "en"
        ? `Transit: ${station.name} (${shop.exit_walk})`
        : `捷運出口：${station.name}站 ${shop.exit_walk}`,
    );
  }
  if (shop.hours) highlights.push(lang === "en" ? `Hours: ${shop.hours}` : `參考時間：${shop.hours}`);

  const watchOuts = [
    lang === "en"
      ? "Menu prices and daily hours come from field logs; confirm on site before going."
      : "價格與營業時間採公開實訪與來源整理，出發前建議確認當日公告。",
  ];

  const receipts: CreatorReceipt[] = [];
  for (const post of entry.metroPostUrls.slice(0, 2)) {
    receipts.push({
      platform: post.platform,
      creator: "@savvysave_",
      url: post.url,
      excerpt: entry.metroTagline || `${station.name}站實訪整理：${shopName}`,
    });
  }
  for (const srcUrl of (shop.sources ?? []).slice(0, 3)) {
    if (typeof srcUrl === "string" && srcUrl.startsWith("http")) {
      receipts.push({
        platform: "blog",
        creator: "source_reference",
        url: srcUrl,
        excerpt: `${shopName}${shop.dish ? ` — ${shop.dish}` : ""}`,
      });
    }
  }

  const chinaSurvival: ChinaSurvivalInfo | null =
    station.city === "shanghai"
      ? {
          driver_card: `师傅，请带我去：${shopName}${shop.address ? `（${shop.address}）` : ""}`,
          address: shop.address ?? null,
          nearest_metro_exit: `${station.name}站${shop.exit_walk ? ` ${shop.exit_walk}` : ""}`,
          amap_url: null,
          tips: [
            lang === "en"
              ? `Near Shanghai Metro ${station.name_en || station.name} station.`
              : `鄰近上海地鐵${station.name}站。`,
          ],
        }
      : null;

  const verdict =
    lang === "en"
      ? `Curated ad-free local spot right outside ${station.name_en || station.name} Station (${cityLabel.en}).${mustOrder.length ? ` Must-order: ${mustOrder.slice(0, 2).join(", ")}.` : ""}`
      : `零業配實訪整理，鄰近${station.name}站${shop.exit_walk ? `（${shop.exit_walk}）` : ""}。${mustOrder.length ? `招牌推薦：${mustOrder.slice(0, 2).join("、")}。` : ""}`;

  return {
    slug: entry.slug,
    name: shopName,
    name_en: null,
    city: station.city,
    city_label: cityLabel,
    district: shop.address ?? null,
    category: "restaurant",
    transit_exit: shop.exit_walk
      ? `${station.name}站 ${shop.exit_walk}`
      : `${station.name}站`,
    metro_station: station,
    coordinates:
      typeof shop.lat === "number" && typeof shop.lng === "number"
        ? { lat: shop.lat, lng: shop.lng }
        : null,
    cover_image: entry.metroPhoto,
    verdict,
    trust_signals: {
      creator_count: entry.creatorCount,
      source_count: entry.sourceCount,
      sponsored_filtered: 0,
      ad_free_verified: true,
      trust_tier_level: resolveTrustTierLevel(entry.creatorCount, entry.sourceCount),
      noise_policy: "stripped_pr_and_five_star_incentives",
    },
    must_order: mustOrder,
    highlights,
    watch_outs: watchOuts,
    china_survival: chinaSurvival,
    receipts,
    savvy_url: station.guide_url,
    source_catalog: overrideSourceCatalog ?? "metro_guide",
  };
}

function scoreEntry(
  entry: IndexedPlaceEntry,
  qNorm: string,
  qCompact: string,
  tokens: string[],
  metroCompact: string,
): number {
  if (metroCompact) {
    const stationMatch =
      entry.stationCompact.includes(metroCompact) ||
      (entry.stationSlug ? compactSearchText(entry.stationSlug).includes(metroCompact) : false);
    if (!stationMatch) return 0;
  }

  if (!qCompact) {
    // Ranking when browsing without free-text query
    return (
      10 +
      Math.min(entry.creatorCount, 50) * 3 +
      Math.min(entry.sourceCount, 60) * 1.2 +
      Math.min(entry.sponsoredFiltered, 30) * 0.8 +
      (entry.socialPlace?.cover_image ? 4 : 0) +
      (entry.metroStation ? 2 : 0)
    );
  }

  let score = 0;

  // 1. Exact & prefix name / alias matches (strongest)
  if (entry.nameCompact === qCompact) {
    score += 140;
  } else if (entry.aliasesCompact.some((a) => a === qCompact)) {
    score += 130;
  } else if (entry.nameCompact.startsWith(qCompact)) {
    score += 105;
  } else if (entry.aliasesCompact.some((a) => a.startsWith(qCompact))) {
    score += 95;
  } else if (entry.nameCompact.includes(qCompact)) {
    score += 80;
  } else if (entry.aliasesCompact.some((a) => a.includes(qCompact))) {
    score += 72;
  }

  // 2. Dish / must-order & station matches
  if (entry.dishesNorm && entry.dishesNorm.includes(qNorm)) {
    score += 58;
  }
  if (entry.stationCompact && entry.stationCompact.includes(qCompact)) {
    score += 52;
  }
  if (entry.districtNorm && entry.districtNorm.includes(qNorm)) {
    score += 36;
  }
  if (entry.creatorsNorm && entry.creatorsNorm.includes(qNorm)) {
    score += 40;
  }
  if (entry.bodyNorm && entry.bodyNorm.includes(qNorm)) {
    score += 26;
  }

  // 3. Multi-token AND/partial scoring when full phrase didn't directly hit
  if (score === 0 && tokens.length > 1) {
    let matchedTokens = 0;
    let tokenScore = 0;
    for (const tok of tokens) {
      const tokCompact = tok.replace(/\s+/g, "");
      if (entry.nameCompact.includes(tokCompact) || entry.aliasesCompact.some((a) => a.includes(tokCompact))) {
        matchedTokens += 1;
        tokenScore += 32;
      } else if (entry.dishesNorm.includes(tok)) {
        matchedTokens += 1;
        tokenScore += 24;
      } else if (entry.stationCompact.includes(tokCompact)) {
        matchedTokens += 1;
        tokenScore += 22;
      } else if (entry.cityNorm.includes(tok) || entry.districtNorm.includes(tok)) {
        matchedTokens += 1;
        tokenScore += 14;
      } else if (entry.bodyNorm.includes(tok) || entry.creatorsNorm.includes(tok)) {
        matchedTokens += 1;
        tokenScore += 10;
      }
    }
    if (matchedTokens === tokens.length) {
      score = tokenScore + 18;
    } else if (matchedTokens >= Math.ceil(tokens.length * 0.7)) {
      score = tokenScore;
    }
  }

  if (score === 0) return 0;

  // Boost by independent creator consensus & zero-ad signal (logarithmic so exact match still dominates)
  const trustBoost =
    Math.log2(1 + entry.creatorCount) * 4.5 +
    Math.log2(1 + entry.sourceCount) * 2.2 +
    Math.log2(1 + entry.sponsoredFiltered) * 1.4;

  return score + trustBoost;
}

function isSafeUpstreamOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    // SSRF guard: disallow loopback, private, link-local, metadata endpoints
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("169.254.") ||
      host.startsWith("192.168.") ||
      /^172\.(?:1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80")
    ) {
      return null;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

async function queryOptionalUpstreamBackend(
  q: string,
  city: string | null,
  chinaReady: boolean,
  metroCompact: string,
  limit: number,
  lang: SiteLang,
): Promise<CleanReviewVerdict[]> {
  const configured = process.env.SAVVY_BACKEND_ORIGIN;
  if (!configured) return [];
  const origin = isSafeUpstreamOrigin(configured);
  if (!origin) return [];

  const params = new URLSearchParams();
  params.set("q", q);
  params.set("limit", String(limit));
  if (city) params.set("city", city);
  if (chinaReady) params.set("china_only", "true");

  try {
    const res = await fetch(`${origin}/public/v0/places?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as { places?: unknown[] };
    if (!Array.isArray(payload.places) || payload.places.length === 0) return [];

    const rawPlaces: Record<string, unknown>[] = [];
    const rawLinks: Record<string, unknown>[] = [];
    for (const item of payload.places) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const pid = typeof obj.savvy_place_id === "string" ? obj.savvy_place_id : "";
      if (!pid) continue;
      rawPlaces.push(obj);
      const linksArr = Array.isArray(obj.social_links)
        ? obj.social_links
        : Array.isArray(obj.links)
          ? obj.links
          : [];
      for (const l of linksArr) {
        if (!l || typeof l !== "object") continue;
        const lObj = l as Record<string, unknown>;
        rawLinks.push(
          typeof lObj.savvy_place_id === "string" && lObj.savvy_place_id
            ? lObj
            : { ...lObj, savvy_place_id: pid },
        );
      }
    }
    if (rawPlaces.length === 0 || rawLinks.length === 0) return [];
    const cleanPack = sanitizeSocialPlacePack({
      places: rawPlaces,
      social_links: rawLinks,
      creators: [],
    });
    const joined = joinPlacesWithLinks(cleanPack);
    return joined
      .map((place) => buildSocialEntry(place))
      .filter((entry) => {
        if (chinaReady && !entry.chinaReady) return false;
        if (metroCompact) {
          const stationMatch =
            entry.stationCompact.includes(metroCompact) ||
            (entry.stationSlug ? compactSearchText(entry.stationSlug).includes(metroCompact) : false);
          if (!stationMatch) return false;
        }
        return true;
      })
      .slice(0, limit)
      .map((entry) => toVerdict(entry, lang, "live_upstream"));
  } catch {
    return [];
  }
}

function buildVerifyHint(query: string, city: string | null, lang: SiteLang): string {
  const cityLabel = city ? getExploreCityLabel(city) : null;
  if (lang === "en") {
    const area = cityLabel ? ` in ${cityLabel.en}` : "";
    return `No verified consensus yet for "${query}"${area}. Browse ad-free verified spots nearby below, or paste any Threads, Instagram, or Xiaohongshu link into the Savvy iOS app to strip sponsored noise on demand.`;
  }
  if (lang === "zh-Hans") {
    const area = cityLabel ? `${cityLabel.zh}` : "同区";
    return `公开核实库尚未收录「${query}」。先参考${area}无广核实好店，或在 Savvy iOS App 贴上小红书／IG／Threads 链接即时滤除业配。`;
  }
  if (lang === "ja") {
    const area = cityLabel ? `${cityLabel.en}` : "周辺";
    return `「${query}」はまだ公開検証リストに未収録です。${area}の広告なし検証済みスポットを参考に、Savvy iOS アプリでSNSリンクを貼って即時チェックできます。`;
  }
  if (lang === "ko") {
    const area = cityLabel ? `${cityLabel.en}` : "인근";
    return `"${query}"는 아직 공개 검증 목록에 없습니다. 아래 ${area} 무광고 검증 맛집을 확인하거나 Savvy iOS 앱에 SNS 링크를 붙여 즉시 분석해 보세요.`;
  }
  const area = cityLabel ? `${cityLabel.zh}` : "同區";
  return `尚未在公開核實庫收錄「${query}」。先參考${area}無業配核實好店，或在 Savvy iOS App 貼上 IG／Threads／小紅書連結即時過濾業配。`;
}

export function getCatalogStats(): CatalogStats {
  return ensureIndex().stats;
}

export function getCleanReviewBySlug(
  slug: string,
  rawLang?: string,
): CleanReviewVerdict | null {
  const index = ensureIndex();
  const trimmed = slug.trim();
  if (!trimmed) return null;
  const lang = parseSiteLang(rawLang);
  const entry = index.bySlug.get(trimmed);
  if (entry) return toVerdict(entry, lang);
  const rawTuple = ensureDirectoryIndex().rawBySlug.get(trimmed);
  if (rawTuple) return directoryEntryToVerdict(hydrateDirectoryTuple(rawTuple), lang);
  return null;
}

export async function searchCleanReviews(
  options: CleanReviewSearchOptions = {},
): Promise<CleanReviewSearchResponse> {
  const t0 = performance.now();
  const index = ensureIndex();
  const lang = parseSiteLang(options.lang);
  const query = (options.q ?? "").trim();
  const city = resolveCityFilter(options.city);
  const metro = (options.metro ?? "").trim() || null;
  const chinaReady = Boolean(options.china_ready);
  const rawLimit = typeof options.limit === "number" && Number.isFinite(options.limit)
    ? Math.floor(options.limit)
    : 10;
  const limit = Math.max(1, Math.min(25, rawLimit));

  const qNorm = normalizeSearchText(query);
  const qCompact = compactSearchText(query);
  const tokens = tokenizeQuery(query);
  const metroCompact = metro ? compactSearchText(metro.replace(/站$/, "")) : "";

  const pool = city ? (index.byCity.get(city) ?? []) : index.entries;
  const scored: Array<{ entry: IndexedPlaceEntry; score: number }> = [];

  for (let i = 0; i < pool.length; i += 1) {
    const entry = pool[i];
    if (chinaReady && !entry.chinaReady) continue;
    const score = scoreEntry(entry, qNorm, qCompact, tokens, metroCompact);
    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.entry.creatorCount !== a.entry.creatorCount) {
      return b.entry.creatorCount - a.entry.creatorCount;
    }
    return b.entry.sourceCount - a.entry.sourceCount;
  });

  if (scored.length > 0) {
    const verifiedTop = scored.slice(0, limit).map((s) => toVerdict(s.entry, lang));
    let results = verifiedTop;
    let totalMatches = scored.length;
    if (qCompact) {
      const seenSlugs = new Set(scored.map((s) => s.entry.slug));
      const remainingSlots = Math.max(0, limit - verifiedTop.length);
      const dirRes = searchDirectoryEntries(
        qNorm,
        qCompact,
        tokens,
        city,
        metroCompact,
        chinaReady,
        remainingSlots,
        seenSlugs,
      );
      totalMatches += dirRes.totalMatches;
      if (dirRes.top.length > 0) {
        results = [
          ...verifiedTop,
          ...dirRes.top.map((d) => directoryEntryToVerdict(d, lang)),
        ];
      }
    }
    return {
      status: "verified",
      query,
      filters: { city, metro, china_ready: chinaReady, limit, lang },
      catalog_stats: index.stats,
      total_matches: totalMatches,
      results,
      suggestions: [],
      can_verify_in_app: false,
      verify_hint: null,
      verify_app_url: APP_STORE_URL,
      latency_ms: Math.max(1, Math.round(performance.now() - t0)),
    };
  }

  // Tier-3 98k map directory fallback (strictly labeled catalog_directory — never inflated as verified)
  if (qCompact) {
    const dirRes = searchDirectoryEntries(
      qNorm,
      qCompact,
      tokens,
      city,
      metroCompact,
      chinaReady,
      limit,
      new Set(),
    );
    if (dirRes.top.length > 0) {
      const fallbackPool = (city ? (index.byCity.get(city) ?? index.entries) : index.entries).filter(
        (e) => (!chinaReady || e.chinaReady),
      );
      const suggestions = fallbackPool
        .slice()
        .sort((a, b) => b.creatorCount - a.creatorCount || b.sourceCount - a.sourceCount)
        .slice(0, Math.min(limit, 4))
        .map((e) => toVerdict(e, lang));
      return {
        status: "directory_only",
        query,
        filters: { city, metro, china_ready: chinaReady, limit, lang },
        catalog_stats: index.stats,
        total_matches: dirRes.totalMatches,
        results: dirRes.top.map((d) => directoryEntryToVerdict(d, lang)),
        suggestions,
        can_verify_in_app: true,
        verify_hint: buildVerifyHint(query, city, lang),
        verify_app_url: APP_STORE_URL,
        latency_ms: Math.max(1, Math.round(performance.now() - t0)),
      };
    }
  }

  // Optional live upstream fallback when configured and local search has zero matches
  if (query && options.allowUpstreamFallback !== false) {
    const upstream = await queryOptionalUpstreamBackend(
      query,
      city,
      chinaReady,
      metroCompact,
      limit,
      lang,
    );
    if (upstream.length > 0) {
      return {
        status: "verified",
        query,
        filters: { city, metro, china_ready: chinaReady, limit, lang },
        catalog_stats: index.stats,
        total_matches: upstream.length,
        results: upstream,
        suggestions: [],
        can_verify_in_app: false,
        verify_hint: null,
        verify_app_url: APP_STORE_URL,
        latency_ms: Math.max(1, Math.round(performance.now() - t0)),
      };
    }
  }

  // Build helpful fallback suggestions (never a dead end!)
  const fallbackPool = (city ? (index.byCity.get(city) ?? index.entries) : index.entries).filter(
    (e) => (!chinaReady || e.chinaReady),
  );
  const suggestionCount = Math.min(limit, 6);
  const suggestions = fallbackPool
    .slice()
    .sort((a, b) => {
      if (b.creatorCount !== a.creatorCount) return b.creatorCount - a.creatorCount;
      return b.sourceCount - a.sourceCount;
    })
    .slice(0, suggestionCount)
    .map((e) => toVerdict(e, lang));

  return {
    status: "unverified_query",
    query,
    filters: { city, metro, china_ready: chinaReady, limit, lang },
    catalog_stats: index.stats,
    total_matches: 0,
    results: [],
    suggestions,
    can_verify_in_app: true,
    verify_hint: buildVerifyHint(query || metro || city || "this place", city, lang),
    verify_app_url: APP_STORE_URL,
    latency_ms: Math.max(1, Math.round(performance.now() - t0)),
  };
}

export function searchMetroStationFood(options: {
  station: string;
  city?: string;
  limit?: number;
  lang?: string;
}): MetroFoodStationResult {
  const t0 = performance.now();
  const index = ensureIndex();
  const lang = parseSiteLang(options.lang);
  const query = options.station.trim();
  const rawCity = resolveCityFilter(options.city);
  const cityFilter = rawCity === "taipei" || rawCity === "shanghai" ? rawCity : null;
  const limit = Math.max(1, Math.min(25, Math.floor(options.limit ?? 10)));

  const qClean = compactSearchText(query.replace(/(?:捷運|地铁|站|station|mrt|metro)$/i, ""));
  const qFull = compactSearchText(query);

  const candidateStations = cityFilter
    ? index.stations.filter((s) => s.ref.city === cityFilter)
    : index.stations;

  let bestStation: IndexedMetroStation | null = null;
  let bestScore = 0;

  for (const st of candidateStations) {
    const nameCompact = compactSearchText(st.ref.name);
    const enCompact = compactSearchText(st.ref.name_en ?? "");
    const slugCompact = compactSearchText(st.ref.slug);

    let score = 0;
    if (
      qClean &&
      (nameCompact === qClean || enCompact === qClean || slugCompact === qClean || slugCompact === `shanghai${qClean}`)
    ) {
      score = 120;
    } else if (qFull && (nameCompact === qFull || enCompact === qFull || slugCompact === qFull)) {
      score = 115;
    } else if (
      qClean &&
      (nameCompact.startsWith(qClean) || enCompact.startsWith(qClean) || slugCompact.startsWith(qClean))
    ) {
      score = 85;
    } else if (qClean && st.stationCompact.includes(qClean)) {
      score = 60;
    }

    if (score > bestScore) {
      bestScore = score;
      bestStation = st;
    }
  }

  if (bestStation) {
    const places = bestStation.entries.slice(0, limit).map((e) => toVerdict(e, lang));
    return {
      status: "verified",
      query,
      station: bestStation.ref,
      tagline: bestStation.tagline,
      places,
      suggestions: [],
      latency_ms: Math.max(1, Math.round(performance.now() - t0)),
    };
  }

  const suggestions = candidateStations
    .filter((s) => s.entries.length > 0)
    .slice(0, 6)
    .map((s) => s.ref);

  return {
    status: "unverified_query",
    query,
    station: null,
    tagline: null,
    places: [],
    suggestions,
    latency_ms: Math.max(1, Math.round(performance.now() - t0)),
  };
}
