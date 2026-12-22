import {
  EXPLORE_CITY_REGISTRY,
  getCityRegistryEntry,
  getExploreCityLabel,
  normalizeExploreCitySlug,
} from "./explore-cities.mjs";
import { DUPLICATE_TRAVEL_CANONICAL_REDIRECTS } from "./canonical-redirects.mjs";
import editorial from "./editorial.public.json";
import { getFoodStations, getShanghaiFoodStations, type FoodShop, type FoodStation } from "./metro";
import {
  areSamePhysicalPlace,
  getDirectoryEntryById,
  getDirectoryStats,
  searchDirectoryRows,
  type DirectoryEntry,
  type TrustTierLevel,
  type VerifiedDedupCandidate,
} from "./places-directory";
import { sanitizeSocialPlacePack } from "./social-places-filter.mjs";
import {
  getSocialPlaceSummary,
  getVerifiedSocialPlaces,
  joinPlacesWithLinks,
  type SocialPlaceWithLinks,
} from "./social-places";
import { foldCjkForSearch, splitShopNameAndBranch } from "./zh-convert.mjs";
import { APP_STORE_URL } from "./release-state.mjs";
import { parseSiteLang, type SiteLang } from "./site-lang.mjs";
import { SITE_ORIGIN } from "./site-content";

export type { TrustTierLevel };

export type FallbackScope = "city" | "region_tw" | "global";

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
    | "editorial_guide"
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
  fallback_scope?: FallbackScope;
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

export function normalizeSearchText(raw: string | null | undefined): string {
  if (!raw) return "";
  return foldCjkForSearch(raw)
    .replace(/[\u2018\u2019'`".,!?;:()\[\]{}（）【】「」『』、，。！？：；·•\-_/\\]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactSearchText(raw: string | null | undefined): string {
  return normalizeSearchText(raw).replace(/\s+/g, "");
}

function computeBaseAndBranchCompact(rawName: string): {
  nameCompact: string;
  baseNameCompact: string;
  branchCompact: string;
} {
  const nameCompact = compactSearchText(rawName);
  const { base, branch } = splitShopNameAndBranch(rawName);
  const baseNameCompact = compactSearchText(base) || nameCompact;
  const branchCompact = compactSearchText(branch);
  return { nameCompact, baseNameCompact, branchCompact };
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

interface EditorialPlacePayload {
  guideSlug: string;
  guideTitle: string;
  guideDate: string;
  guideEnOnly: boolean;
  guideHasEn: boolean;
  category: string;
  name: string;
  nameEn: string | null;
  address: string | null;
  metro: string | null;
  curation: string | null;
  curationEn: string | null;
  mustOrder: string[];
  highlights: string[];
  watchOuts: string[];
  coverImage: string | null;
  lat: number | null;
  lng: number | null;
  threadsUrl: string | null;
}

interface IndexedPlaceEntry {
  slug: string;
  city: string;
  extraCities: string[];
  chinaReady: boolean;
  creatorCount: number;
  sourceCount: number;
  sponsoredFiltered: number;
  // Pre-normalized search fields
  nameNorm: string;
  nameCompact: string;
  baseNameCompact: string;
  branchCompact: string;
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
  editorialGuideSlug: string | null;
  editorialPhoto: string | null;
  editorialPlace: EditorialPlacePayload | null;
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

  const { nameCompact, baseNameCompact, branchCompact } = computeBaseAndBranchCompact(
    place.canonical_name,
  );

  return {
    slug: place.savvy_place_id,
    city: place.city,
    extraCities: [],
    chinaReady: place.region_jurisdiction === "CN_MAINLAND" || Boolean(place.inbound_china_kit),
    creatorCount: place.unbiased_consensus.creator_count,
    sourceCount: place.unbiased_consensus.source_count,
    sponsoredFiltered: place.unbiased_consensus.anti_ad_badge.quarantined_count,
    nameNorm: normalizeSearchText(place.canonical_name),
    nameCompact,
    baseNameCompact,
    branchCompact,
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
    editorialGuideSlug: null,
    editorialPhoto: null,
    editorialPlace: null,
  };
}

const GREATER_TAIPEI_BORDER_STATIONS = new Set([
  "dingxi",
  "yongan-market",
  "jingan",
  "nanshijiao",
  "banqiao",
  "xinpu",
  "jiangzicui",
  "fuzhong",
  "sanchong",
  "cailiao",
  "taipei-bridge",
  "luzhou",
  "danshui",
  "tamsui",
  "xindian",
  "dapinglin",
  "qizhang",
  "xinzhuang",
  "touqianzhuang",
  "fujen-university",
  "danfeng",
  "huilong",
  "tucheng",
  "yonghe",
  "zhonghe",
]);

const NEW_TAIPEI_KEYWORDS_RE =
  /永和|中和|頂溪|顶溪|永安市場|永安市场|景安|南勢角|南势角|板橋|板桥|新埔|江子翠|府中|三重|菜寮|台北橋|台北桥|蘆洲|芦洲|淡水|新店|大坪林|七張|七张|新莊|新庄|土城|汐止|林口|新北/;

const TAIPEI_TRANSIT_LINE_RE =
  /(?:捷運|捷运)?(?:淡水信義線|淡水信义线|中和新蘆線|中和新芦线|松山新店線|松山新店线|板南線|板南线)/g;

const TAIPEI_DISTRICT_KEYWORDS_RE =
  /大安區|大安区|信義區|信义区|中山區|中山区|萬華|万华|士林|北投|內湖|内湖|南港|松山區|松山区|文山區|文山区|大同區|大同区|中正區|中正区|西門町|西门町|公館|公馆|永康街/;

const NON_PLACE_TABLE_HEADER_RE =
  /平台|預訂管道|预订管道|購票管道|购票管道|platform|最高樓層|最高楼层|票種|票种|比較|比较/i;

const SKIP_PLATFORM_ROW_RE = /^(?:klook|kkday|airalo|trip\.com|agoda|booking\.com|getyourguide)$/i;

const TRAILING_LOCATION_PAREN_RE = /^(.*?)\s*[（(]([^（）()]+)[）)]\s*$/;
const LOCATION_ANNOTATION_HINT_RE = /[·｜|]|路|街|段|巷|號|号|口|站|線|线|區|区|免費|免费|¥|\$|NT/i;

export interface LegacyEditorialPlace {
  name: string;
  nameEn?: string | null;
  category?: string | null;
  localAddress?: string | null;
  metro?: string | null;
  curation?: string | null;
  curationEn?: string | null;
  mustOrder?: string[];
  highlights?: string[];
  watchOuts?: string[];
  photoSrc?: string | null;
  lat?: number | null;
  lng?: number | null;
}

interface RawEditorialGuide {
  slug: string;
  title?: string;
  region?: string;
  city?: string;
  date?: string;
  description?: string;
  enOnly?: boolean;
  en?: Record<string, unknown>;
  stationSlug?: string;
  threadsUrl?: string;
  images?: Array<{ src?: string; alt?: string }>;
  places?: Array<{
    name?: string;
    nameEn?: string;
    localName?: string;
    localAddress?: string;
    formattedAddress?: string;
    metro?: string;
    metroEn?: string;
    category?: string;
    curation?: string;
    curationEn?: string;
    photoSrc?: string;
    lat?: number;
    lng?: number;
    hours?: string[];
  }>;
  sections?: Array<{
    heading?: string;
    table?: {
      caption?: string;
      columns?: string[];
      rows?: string[][];
    };
  }>;
}

/**
 * Deterministically extract structured place rows from older editorial guides that
 * predate `guide.places[]`, skipping affiliate/booking comparison tables safely.
 */
export function extractLegacyTablePlaces(guide: unknown): LegacyEditorialPlace[] {
  if (!guide || typeof guide !== "object") return [];
  const sections = Array.isArray((guide as RawEditorialGuide).sections)
    ? (guide as RawEditorialGuide).sections!
    : [];
  for (const section of sections) {
    const table = section?.table;
    if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) continue;
    const cols = table.columns.map((c) => (typeof c === "string" ? c.trim() : ""));
    if (cols.length < 2 || table.rows.length === 0) continue;
    const headerJoined = cols.join(" ");
    if (NON_PLACE_TABLE_HEADER_RE.test(headerJoined)) continue;

    const firstCol = cols[0] ?? "";
    const hasLeadingIndex = /^(?:編號|编号|no\.?|#)$/i.test(firstCol);
    const nameColIdx = hasLeadingIndex ? 1 : 0;
    const nameColHeader = cols[nameColIdx] ?? "";
    if (!/(?:店名|攤名|摊名|名稱|名称|spot|place|name)/i.test(nameColHeader)) continue;

    const out: LegacyEditorialPlace[] = [];
    for (const rawRow of table.rows) {
      if (!Array.isArray(rawRow) || rawRow.length <= nameColIdx) continue;
      const rawNameCell = typeof rawRow[nameColIdx] === "string" ? rawRow[nameColIdx].trim() : "";
      if (!rawNameCell) continue;

      let name = rawNameCell;
      let areaNote = "";
      if (rawNameCell.includes("｜") || rawNameCell.includes("|")) {
        const parts = rawNameCell.split(/[｜|]/);
        name = (parts[0] ?? "").trim();
        areaNote = parts.slice(1).join(" · ").trim();
      } else {
        const parenMatch = rawNameCell.match(TRAILING_LOCATION_PAREN_RE);
        if (
          parenMatch &&
          parenMatch[1].trim().length >= 2 &&
          LOCATION_ANNOTATION_HINT_RE.test(parenMatch[2])
        ) {
          name = parenMatch[1].trim();
          areaNote = parenMatch[2].trim();
        }
      }

      if (!name || name.length < 2 || SKIP_PLATFORM_ROW_RE.test(name)) continue;

      const highlightCell =
        typeof rawRow[nameColIdx + 1] === "string" ? rawRow[nameColIdx + 1].trim() : "";
      const infoColHeader = cols[nameColIdx + 2] ?? "";
      const infoCell =
        typeof rawRow[nameColIdx + 2] === "string" ? rawRow[nameColIdx + 2].trim() : "";

      const mustOrder = highlightCell
        ? highlightCell
            .split(/[·•・、,，+/／]/)
            .map((s) => s.replace(/\$[\d–\-]+(?:\s*起)?/g, "").replace(/[（(][^）)]*[）)]/g, "").trim())
            .filter((s) => s.length >= 2 && s.length <= 36)
            .slice(0, 4)
        : [];
      const highlights: string[] = [];
      if (highlightCell) highlights.push(highlightCell);
      if (areaNote) highlights.push(areaNote);
      const watchOuts: string[] = [];
      if (infoCell) watchOuts.push(infoCell);

      const infoColIsHoursOrTips =
        /(?:營業|营业|公休|時間|时间|提醒|備註|备注|hours|tips|notes?)/i.test(infoColHeader) &&
        !/(?:地址|位置|地點|地点|address|location)/i.test(infoColHeader);
      const infoFirstSegment = infoCell ? infoCell.split(/[·•‧]/)[0]?.trim() ?? "" : "";
      const infoSegmentLooksLikeHours =
        /^(?:(?:平日|假日|平\/|週[一二三四五六日]|周[一二三四五六日]|每天|每日)|\d{1,2}\/\d{1,2}|\d{1,2}:\d{2})/.test(
          infoFirstSegment,
        );
      const addressPart =
        !infoColIsHoursOrTips && infoFirstSegment && !infoSegmentLooksLikeHours
          ? infoFirstSegment
          : areaNote || null;

      out.push({
        name,
        localAddress: addressPart,
        metro: areaNote || null,
        curation: [areaNote, highlightCell].filter(Boolean).join(" — ") || null,
        mustOrder,
        highlights,
        watchOuts,
      });
    }
    if (out.length > 0) return out;
  }
  return [];
}

const EDITORIAL_CITY_ALIASES: Readonly<Record<string, string>> = {
  信義: "taipei",
  北台灣: "taipei",
  台灣: "taipei",
  台北: "taipei",
  新北: "new_taipei",
  巴黎: "paris",
  倫敦: "london",
  羅馬: "rome",
  巴塞隆納: "barcelona",
  清邁: "chiang_mai",
  富國島: "phu_quoc",
  北海道: "sapporo",
  沖繩: "okinawa",
  那霸: "okinawa",
  箱根: "tokyo",
  河口湖: "tokyo",
};

function resolveEditorialStation(
  guide: RawEditorialGuide,
  stationBySlug: Map<string, IndexedMetroStation>,
): IndexedMetroStation | null {
  if (typeof guide.stationSlug === "string" && guide.stationSlug.trim()) {
    const direct = stationBySlug.get(guide.stationSlug.trim());
    if (direct) return direct;
  }
  const slug = (guide.slug ?? "").toLowerCase();
  const taipeiMatch = slug.match(/^(?:taipei|new-taipei)-(?:mrt-)?([a-z0-9-]+?)(?:-food)?$/);
  if (taipeiMatch) {
    const found = stationBySlug.get(taipeiMatch[1]);
    if (found) return found;
  }
  const shanghaiMatch = slug.match(/^shanghai-(?:metro-)?([a-z0-9-]+?)(?:-food)?$/);
  if (shanghaiMatch) {
    const found = stationBySlug.get(`shanghai-${shanghaiMatch[1]}`) ?? stationBySlug.get(shanghaiMatch[1]);
    if (found) return found;
  }
  return null;
}

function inferEditorialPlaceCategory(
  guide: RawEditorialGuide,
  place: LegacyEditorialPlace,
): string {
  const placeText = `${place.name} ${place.nameEn ?? ""} ${place.category ?? ""} ${place.curation ?? ""}`;
  const guideText = `${guide.slug} ${guide.title ?? ""}`;

  // Place-level signals take precedence for mixed guides (e.g., hotels + day tours)
  if (/飯店|酒店|旅館|旅宿|民宿|住宿|青旅|溫泉會館|溫泉飯店|hotel|hostel|resort|inn\b|ryokan|stay\b/i.test(placeText)) {
    return "hotel";
  }
  if (/機場捷運|直達車|快線|鐵路|高鐵|新幹線|地鐵站|接送|接機|行李寄放|寄包|套票|通票|車票|交通卡|eSIM|airport|transfer|express|luggage|storage|pass\b|shuttle|train\b/i.test(placeText)) {
    return "other";
  }
  if (/一日遊|遊樂園|主題樂園|樂園|觀景台|展望台|美術館|博物館|動物園|水族館|纜車|遊船|門票|入場|倫敦眼|溫泉湯屋|湯屋|泡湯|景點|地標|古蹟|寺廟|教堂|城堡|day\s*tour|theme\s*park|museum|observatory|ticket|attraction|london\s*eye|disney|universal|castle|temple|tower/i.test(placeText)) {
    return "attraction";
  }
  if (/夜市|night\s*market/i.test(placeText)) {
    return "night_market";
  }
  if (/咖啡|烘豆|茶館|茶室|手搖|caf[eé]|coffee|roaster/i.test(placeText)) {
    return "cafe";
  }
  if (/甜點|蛋糕|冰品|刨冰|豆花|湯圓|烘焙|麵包|糕餅|伴手禮|鳳梨酥|dessert|bakery|pastry|gelato|ice\s*cream/i.test(placeText)) {
    return "dessert";
  }
  if (/酒吧|餐酒館|居酒屋|bar\b|pub\b|izakaya|cocktail/i.test(placeText)) {
    return "bar";
  }
  if (/市場|市集|商場|百貨|逛街|購物|market|shopping|mall|boutique/i.test(placeText)) {
    return "shopping";
  }
  if (/老街|步道|散步|半日遊|street\s*walk/i.test(placeText)) {
    return "street_walk";
  }

  // Guide-level fallback for non-food travel guides
  if (/where-to-stay|hotel|hotels|accommodation|住宿|飯店/i.test(guideText)) {
    return "hotel";
  }
  if (/airport|luggage|transfer|esim|sim|pass|交通|寄放|接送|通票|直達車/i.test(guideText)) {
    return "other";
  }
  if (/theme-park|day-tour|day-tours|snow-festival|hot-spring|sights|樂園|一日遊|溫泉|景點|冰雪/i.test(guideText)) {
    return "attraction";
  }
  if (/nightmarket|night-market|夜市/i.test(guideText)) {
    return "night_market";
  }
  if (/coffee|cafe|咖啡/i.test(guideText)) {
    return "cafe";
  }
  if (/tangyuan|souvenir|pastry|dessert|湯圓|伴手禮|糕餅|甜點/i.test(guideText)) {
    return "dessert";
  }
  return "restaurant";
}

const EDITORIAL_LOCATION_CITY_PATTERNS: ReadonlyArray<{ labelFolded: string; city: string }> = (() => {
  const seen = new Map<string, string>();
  for (const reg of EXPLORE_CITY_REGISTRY) {
    const folded = foldCjkForSearch(reg.labelZh).trim();
    if (folded.length >= 2 && !seen.has(folded)) {
      seen.set(folded, reg.id);
    }
  }
  const extraPairs: ReadonlyArray<[string, string]> = [
    ["連江", "lienchiang"],
    ["巴黎", "paris"],
    ["倫敦", "london"],
    ["羅馬", "rome"],
    ["巴塞隆納", "barcelona"],
    ["清邁", "chiang_mai"],
    ["富國島", "phu_quoc"],
    ["那霸", "okinawa"],
    ["箱根", "tokyo"],
    ["河口湖", "tokyo"],
  ];
  for (const [label, city] of extraPairs) {
    const folded = foldCjkForSearch(label).trim();
    if (folded.length >= 2 && !seen.has(folded)) {
      seen.set(folded, city);
    }
  }
  return Array.from(seen.entries())
    .map(([labelFolded, city]) => ({ labelFolded, city }))
    .sort((a, b) => b.labelFolded.length - a.labelFolded.length);
})();

function resolveExplicitCityFromLocation(
  rawLocation: string,
  allowLeadingPrefix: boolean,
): string | null {
  const clean = rawLocation.replace(TAIPEI_TRANSIT_LINE_RE, " ").trim();
  if (!clean) return null;
  const folded = foldCjkForSearch(clean);

  // 1. Explicit administrative city/county suffix (e.g. 彰化縣, 台中市, 台北市, 新北市, 宜蘭縣)
  let bestIdx = Number.POSITIVE_INFINITY;
  let bestLen = 0;
  let bestCity: string | null = null;
  for (const { labelFolded, city } of EDITORIAL_LOCATION_CITY_PATTERNS) {
    for (const suffix of ["市", "县"]) {
      const token = `${labelFolded}${suffix}`;
      const idx = folded.indexOf(token);
      if (idx !== -1 && (idx < bestIdx || (idx === bestIdx && labelFolded.length > bestLen))) {
        bestIdx = idx;
        bestLen = labelFolded.length;
        bestCity = city;
      }
    }
  }
  if (bestCity) return bestCity;

  if (!allowLeadingPrefix) return null;

  // 2. Leading city prefix in location annotation (e.g. "彰化 · 三民路242號", "台中東區 · ...", "首爾・明洞...")
  // Reject street names like "基隆路" / "南京東路" / "杭州南路" via road/street suffix check.
  const lead = folded.replace(/^(?:\d{3,6}\s*)?(?:台湾|日本|韩国|中国)?\s*/, "");
  for (const { labelFolded, city } of EDITORIAL_LOCATION_CITY_PATTERNS) {
    if (!lead.startsWith(labelFolded)) continue;
    const rest = lead.slice(labelFolded.length);
    if (/^(?:[东南西北]?[路街]|段|巷|弄|大道)/.test(rest)) continue;
    return city;
  }
  return null;
}

function resolveEditorialPlaceCities(
  guide: RawEditorialGuide,
  placeText: string,
  station: IndexedMetroStation | null,
  placeAddress = "",
  placeMetro = "",
): { city: string; extraCities: string[] } {
  const isBorderStation = Boolean(station && GREATER_TAIPEI_BORDER_STATIONS.has(station.ref.slug));
  if (isBorderStation) {
    return { city: "new_taipei", extraCities: ["taipei"] };
  }

  // Prefer explicit administrative city in the place's address over loose keywords or transit lines
  const addressClean = placeAddress.replace(TAIPEI_TRANSIT_LINE_RE, " ");
  const explicitAdminAddressCity = resolveExplicitCityFromLocation(addressClean, false);
  if (explicitAdminAddressCity) {
    return {
      city: explicitAdminAddressCity,
      extraCities: explicitAdminAddressCity === "new_taipei" ? ["taipei"] : [],
    };
  }

  if (station) {
    return { city: station.ref.city, extraCities: [] };
  }

  // Resolve explicit city from the place's location annotation (address or metro/area note)
  // before falling back to guide-level metadata, even when guide.city has only one token.
  const explicitLocationCity =
    resolveExplicitCityFromLocation(addressClean, true) ??
    resolveExplicitCityFromLocation(placeMetro, true);
  if (explicitLocationCity) {
    return {
      city: explicitLocationCity,
      extraCities: explicitLocationCity === "new_taipei" ? ["taipei"] : [],
    };
  }

  const cityTokens = (guide.city ?? "")
    .split(/[・、,，/／]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const resolvedGuideCities = cityTokens
    .map((token) =>
      Object.hasOwn(EDITORIAL_CITY_ALIASES, token)
        ? EDITORIAL_CITY_ALIASES[token]
        : resolveCityFilter(token),
    )
    .filter((c): c is string => Boolean(c));
  const canBeGreaterTaipei =
    resolvedGuideCities.length === 0 ||
    resolvedGuideCities.some((c) => c === "taipei" || c === "new_taipei");

  const placeClean = placeText.replace(TAIPEI_TRANSIT_LINE_RE, " ");
  const hasExplicitTaipeiDistrict =
    canBeGreaterTaipei && TAIPEI_DISTRICT_KEYWORDS_RE.test(addressClean || placeClean);

  if (canBeGreaterTaipei && !hasExplicitTaipeiDistrict && NEW_TAIPEI_KEYWORDS_RE.test(placeClean)) {
    return { city: "new_taipei", extraCities: ["taipei"] };
  }

  // Check if place text itself unambiguously names a city (useful for multi-city guides like "台北・台中")
  if (cityTokens.length > 1) {
    for (const token of cityTokens) {
      if (placeClean.includes(token)) {
        const mapped = EDITORIAL_CITY_ALIASES[token] ?? resolveCityFilter(token);
        if (mapped) {
          return {
            city: mapped,
            extraCities: mapped === "new_taipei" ? ["taipei"] : [],
          };
        }
      }
    }
  }

  if (hasExplicitTaipeiDistrict) {
    return { city: "taipei", extraCities: [] };
  }

  const guideMetaClean = `${guide.city ?? ""} ${guide.title ?? ""}`.replace(TAIPEI_TRANSIT_LINE_RE, " ");
  if (canBeGreaterTaipei && cityTokens.length <= 1 && NEW_TAIPEI_KEYWORDS_RE.test(guideMetaClean)) {
    return { city: "new_taipei", extraCities: ["taipei"] };
  }

  if (guide.slug?.startsWith("hsinchu-")) return { city: "hsinchu", extraCities: [] };

  for (const token of cityTokens) {
    if (Object.hasOwn(EDITORIAL_CITY_ALIASES, token)) {
      const mapped = EDITORIAL_CITY_ALIASES[token];
      return { city: mapped, extraCities: mapped === "new_taipei" ? ["taipei"] : [] };
    }
    const resolved = resolveCityFilter(token);
    if (resolved && getCityRegistryEntry(resolved)) {
      return { city: resolved, extraCities: resolved === "new_taipei" ? ["taipei"] : [] };
    }
  }

  const fallback = resolveCityFilter(guide.city);
  return { city: fallback || "taipei", extraCities: [] };
}

function buildEditorialEntry(
  guide: RawEditorialGuide,
  place: LegacyEditorialPlace,
  idx: number,
  city: string,
  extraCities: string[],
  station: IndexedMetroStation | null,
): IndexedPlaceEntry {
  const name = place.name.trim();
  const slugBase = makeSafeSlug(`ed_${guide.slug}_${idx + 1}`);
  const { nameCompact, baseNameCompact, branchCompact } = computeBaseAndBranchCompact(name);
  const aliases = [place.nameEn ?? ""].filter(Boolean);

  const stationParts = [
    station ? `${station.ref.name} ${station.ref.name}站 ${station.ref.name_en ?? ""} ${station.ref.slug}` : "",
    place.metro ?? "",
    guide.title ?? "",
  ].filter(Boolean);
  const stationNorm = normalizeSearchText(stationParts.join(" "));
  const stationCompact = compactSearchText(stationParts.join(" "));

  const mustOrder = (place.mustOrder ?? []).slice(0, 5);
  const highlights = (place.highlights ?? []).slice(0, 4);
  const watchOuts = (place.watchOuts ?? []).slice(0, 3);
  const coverImage =
    place.photoSrc ??
    guide.images?.[idx + 1]?.src ??
    guide.images?.[idx]?.src ??
    guide.images?.[0]?.src ??
    null;

  const bodyParts = [
    guide.title ?? "",
    guide.description ?? "",
    place.localAddress ?? "",
    place.metro ?? "",
    place.curation ?? "",
    place.curationEn ?? "",
    ...highlights,
    ...watchOuts,
  ];
  const regEntry = getCityRegistryEntry(city);
  const chinaReady = regEntry?.jurisdiction === "CN_MAINLAND";
  const allCityLabels = [city, ...extraCities]
    .map((c) => {
      const lbl = getExploreCityLabel(c);
      return `${c} ${lbl.zh} ${lbl.en}`;
    })
    .join(" ");

  return {
    slug: slugBase,
    city,
    extraCities,
    chinaReady,
    creatorCount: 1,
    sourceCount: 1,
    sponsoredFiltered: 0,
    nameNorm: normalizeSearchText(name),
    nameCompact,
    baseNameCompact,
    branchCompact,
    aliasesNorm: aliases.map((a) => normalizeSearchText(a)).filter(Boolean),
    aliasesCompact: aliases.map((a) => compactSearchText(a)).filter(Boolean),
    dishesNorm: normalizeSearchText(mustOrder.join(" ")),
    stationNorm,
    stationCompact,
    stationSlug: station?.ref.slug ?? null,
    districtNorm: normalizeSearchText(`${place.localAddress ?? ""} ${place.metro ?? ""}`),
    cityNorm: normalizeSearchText(allCityLabels),
    bodyNorm: normalizeSearchText(bodyParts.join(" ")),
    creatorsNorm: "savvysave_ savvy",
    socialPlace: null,
    metroStation: station?.ref ?? null,
    metroShop: null,
    metroPhoto: null,
    metroTagline: null,
    metroPostUrls: [],
    editorialGuideSlug: guide.slug,
    editorialPhoto: coverImage,
    editorialPlace: {
      guideSlug: guide.slug,
      guideTitle: guide.title ?? guide.slug,
      guideDate: guide.date ?? "2026-01-01",
      guideEnOnly: Boolean(guide.enOnly),
      guideHasEn: Boolean(guide.en),
      category: inferEditorialPlaceCategory(guide, place),
      name,
      nameEn: place.nameEn ?? null,
      address: place.localAddress ?? null,
      metro: place.metro ?? (station ? `${station.ref.name}站` : null),
      curation: place.curation ?? null,
      curationEn: place.curationEn ?? null,
      mustOrder,
      highlights,
      watchOuts,
      coverImage,
      lat: typeof place.lat === "number" && Number.isFinite(place.lat) ? place.lat : null,
      lng: typeof place.lng === "number" && Number.isFinite(place.lng) ? place.lng : null,
      threadsUrl: typeof guide.threadsUrl === "string" ? guide.threadsUrl : null,
    },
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
  const { nameCompact, baseNameCompact, branchCompact } = computeBaseAndBranchCompact(name);
  const extraCities =
    station.city === "taipei" && GREATER_TAIPEI_BORDER_STATIONS.has(station.slug)
      ? ["new_taipei"]
      : [];

  return {
    slug: slugBase,
    city: station.city,
    extraCities,
    chinaReady: station.city === "shanghai",
    creatorCount: 1,
    sourceCount: Math.max(1, sourceUrls.length + metroPostUrls.length),
    sponsoredFiltered: 0,
    nameNorm: normalizeSearchText(name),
    nameCompact,
    baseNameCompact,
    branchCompact,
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
    editorialGuideSlug: null,
    editorialPhoto: null,
    editorialPlace: null,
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
  const verifiedByCityAndName = new Map<string, IndexedPlaceEntry>();
  const verifiedByCityAndBase = new Map<string, IndexedPlaceEntry>();

  const pushToCityBucket = (cityId: string, entry: IndexedPlaceEntry) => {
    let bucket = byCity.get(cityId);
    if (!bucket) {
      bucket = [];
      byCity.set(cityId, bucket);
    }
    if (!bucket.includes(entry)) {
      bucket.push(entry);
    }
  };

  const pushToCity = (entry: IndexedPlaceEntry) => {
    pushToCityBucket(entry.city, entry);
    for (const extra of entry.extraCities) {
      pushToCityBucket(extra, entry);
    }
  };

  const registerDedupKeys = (entry: IndexedPlaceEntry) => {
    const citiesForDedup = new Set<string>([entry.city, ...entry.extraCities]);
    if (entry.city === "taipei" || entry.city === "new_taipei") {
      citiesForDedup.add("taipei");
      citiesForDedup.add("new_taipei");
    }
    for (const c of citiesForDedup) {
      if (entry.nameCompact) {
        const fullKey = `${c}\0${entry.nameCompact}`;
        if (!verifiedByCityAndName.has(fullKey)) verifiedByCityAndName.set(fullKey, entry);
      }
      if (entry.baseNameCompact && entry.baseNameCompact.length >= 2) {
        const baseKey = `${c}\0${entry.baseNameCompact}`;
        if (!verifiedByCityAndBase.has(baseKey)) verifiedByCityAndBase.set(baseKey, entry);
      }
    }
  };

  for (const place of socialPlaces) {
    const entry = buildSocialEntry(place);
    entries.push(entry);
    bySlug.set(entry.slug, entry);
    pushToCity(entry);
    registerDedupKeys(entry);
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
          if (station.city === "taipei" && GREATER_TAIPEI_BORDER_STATIONS.has(station.slug)) {
            if (!existing.extraCities.includes("new_taipei")) {
              existing.extraCities.push("new_taipei");
              pushToCityBucket("new_taipei", existing);
            }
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
        registerDedupKeys(metroEntry);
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

  // Snapshot the stable social + metro verified count before indexing daily editorial travel guides
  // so daily editorial auto-sync PRs do not drift static OpenAPI catalog counts.
  const baselineVerifiedCount = entries.length;

  // Index editorial travel guides (newest first, excluding duplicate canonical redirects)
  const rawTravelGuides = Array.isArray((editorial as { travel?: RawEditorialGuide[] }).travel)
    ? ((editorial as { travel: RawEditorialGuide[] }).travel)
        .filter(
          (g) =>
            Boolean(g?.slug) &&
            !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, g.slug),
        )
        .slice()
        .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.slug.localeCompare(b.slug))
    : [];

  for (const guide of rawTravelGuides) {
    const station = resolveEditorialStation(guide, stationBySlug);
    const structuredPlaces: LegacyEditorialPlace[] =
      Array.isArray(guide.places) && guide.places.length > 0
        ? guide.places
            .filter((p): p is NonNullable<RawEditorialGuide["places"]>[number] => Boolean(p?.name?.trim()))
            .map((p) => ({
              name: p.name!.trim(),
              nameEn: p.nameEn ?? null,
              category: p.category ?? null,
              localAddress: p.formattedAddress ?? p.localAddress ?? null,
              metro: p.metro ?? null,
              curation: p.curation ?? null,
              curationEn: p.curationEn ?? null,
              mustOrder: [],
              highlights: p.curation ? [p.curation] : [],
              watchOuts: Array.isArray(p.hours) && p.hours.length > 0 ? [p.hours[0]] : [],
              photoSrc: p.photoSrc ?? null,
              lat: typeof p.lat === "number" ? p.lat : null,
              lng: typeof p.lng === "number" ? p.lng : null,
            }))
        : extractLegacyTablePlaces(guide);

    if (structuredPlaces.length === 0) continue;

    for (let idx = 0; idx < structuredPlaces.length; idx += 1) {
      const place = structuredPlaces[idx];
      const placeName = place.name.trim();
      if (!placeName) continue;

      const { city, extraCities } = resolveEditorialPlaceCities(
        guide,
        `${placeName} ${place.localAddress ?? ""} ${place.metro ?? ""}`,
        station,
        place.localAddress ?? "",
        place.metro ?? "",
      );
      const { nameCompact, baseNameCompact, branchCompact } = computeBaseAndBranchCompact(placeName);
      const lookupCities = [city, ...extraCities];

      let existing: IndexedPlaceEntry | undefined;
      for (const c of lookupCities) {
        if (nameCompact) {
          existing = verifiedByCityAndName.get(`${c}\0${nameCompact}`);
          if (existing) break;
        }
      }
      if (!existing && baseNameCompact.length >= 2) {
        const editorialCandidate: VerifiedDedupCandidate = {
          nameCompact,
          baseNameCompact,
          branchCompact,
          addressCompact: compactSearchText(`${place.localAddress ?? ""} ${place.metro ?? ""}`),
        };
        for (const c of lookupCities) {
          const cand = verifiedByCityAndBase.get(`${c}\0${baseNameCompact}`);
          if (!cand) continue;
          const candRawAddr =
            cand.socialPlace?.address ??
            cand.socialPlace?.district ??
            cand.editorialPlace?.address ??
            cand.metroShop?.address ??
            "";
          const existingCandidate: VerifiedDedupCandidate = {
            nameCompact: cand.nameCompact,
            baseNameCompact: cand.baseNameCompact,
            branchCompact: cand.branchCompact,
            addressCompact: compactSearchText(candRawAddr),
          };
          if (areSamePhysicalPlace(editorialCandidate, existingCandidate)) {
            existing = cand;
            break;
          }
        }
      }

      const coverPhoto =
        place.photoSrc ??
        guide.images?.[idx + 1]?.src ??
        guide.images?.[idx]?.src ??
        guide.images?.[0]?.src ??
        null;

      if (existing) {
        if (!existing.editorialGuideSlug) existing.editorialGuideSlug = guide.slug;
        if (!existing.editorialPhoto && coverPhoto) existing.editorialPhoto = coverPhoto;
        if (station) {
          existing.stationNorm = normalizeSearchText(
            `${existing.stationNorm} ${station.ref.name} ${station.ref.name}站 ${station.ref.name_en ?? ""} ${station.ref.slug} ${place.metro ?? ""}`,
          );
          existing.stationCompact = compactSearchText(existing.stationNorm);
          if (!existing.stationSlug) existing.stationSlug = station.ref.slug;
        } else if (place.metro) {
          existing.stationNorm = normalizeSearchText(`${existing.stationNorm} ${place.metro}`);
          existing.stationCompact = compactSearchText(existing.stationNorm);
        }
        if (place.mustOrder?.length) {
          existing.dishesNorm = normalizeSearchText(
            `${existing.dishesNorm} ${place.mustOrder.join(" ")}`,
          );
        }
        if (place.curation) {
          existing.bodyNorm = normalizeSearchText(`${existing.bodyNorm} ${place.curation}`);
        }
        for (const c of lookupCities) {
          if (c !== existing.city && !existing.extraCities.includes(c)) {
            existing.extraCities.push(c);
          }
          pushToCityBucket(c, existing);
        }
        if (station && !station.entries.includes(existing)) {
          station.entries.push(existing);
        }
      } else {
        const editorialEntry = buildEditorialEntry(guide, place, idx, city, extraCities, station);
        let uniqueSlug = editorialEntry.slug;
        let suffix = 2;
        while (bySlug.has(uniqueSlug)) {
          uniqueSlug = `${editorialEntry.slug}_${suffix}`;
          suffix += 1;
        }
        editorialEntry.slug = uniqueSlug;
        entries.push(editorialEntry);
        bySlug.set(editorialEntry.slug, editorialEntry);
        pushToCity(editorialEntry);
        registerDedupKeys(editorialEntry);
        if (station && !station.entries.includes(editorialEntry)) {
          station.entries.push(editorialEntry);
        }
      }
    }
  }

  let totalQuarantinedFromPlaces = 0;
  for (const place of socialPlaces) {
    totalQuarantinedFromPlaces += place.unbiased_consensus.anti_ad_badge.quarantined_count;
  }

  const dirSummary = getDirectoryStats();
  const stats: CatalogStats = {
    verified_places: baselineVerifiedCount,
    directory_places: dirSummary.directory_only_count,
    total_catalog_places: Math.max(baselineVerifiedCount, dirSummary.total_catalog_places),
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

    const coverImage = p.cover_image?.url ?? entry.editorialPhoto ?? entry.metroPhoto ?? null;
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

  if (entry.editorialPlace) {
    const ed = entry.editorialPlace;
    const useEnGuideRoute = ed.guideEnOnly || (lang === "en" && ed.guideHasEn);
    const guideUrl = `${SITE_ORIGIN}/${useEnGuideRoute ? "en" : "zh-tw"}/travel/${ed.guideSlug}`;
    const verdictText =
      lang === "en"
        ? ed.curationEn ||
          `Curated ad-free Savvy editorial pick (${cityLabel.en}) featured in "${ed.guideTitle}".`
        : ed.curation ||
          `Savvy 零業配實拍收錄（${cityLabel.zh}），完整店家實拍與資訊見「${ed.guideTitle}」。`;
    const receipts: CreatorReceipt[] = [
      {
        platform: ed.threadsUrl ? "threads" : "blog",
        creator: "@savvysave_",
        url: ed.threadsUrl || guideUrl,
        excerpt: ed.curation || ed.guideTitle,
      },
    ];
    const chinaSurvival: ChinaSurvivalInfo | null = entry.chinaReady
      ? {
          driver_card: `师傅，请带我去：${ed.name}${ed.address ? `（${ed.address}）` : ""}`,
          address: ed.address,
          nearest_metro_exit: ed.metro,
          amap_url: null,
          tips: [
            lang === "en"
              ? `Featured in Savvy guide: ${ed.guideTitle}.`
              : `收錄於 Savvy 指南：${ed.guideTitle}。`,
          ],
        }
      : null;

    return {
      slug: entry.slug,
      name: ed.name,
      name_en: ed.nameEn,
      city: entry.city,
      city_label: cityLabel,
      district: ed.address,
      category: ed.category,
      transit_exit: ed.metro,
      metro_station: entry.metroStation,
      coordinates:
        ed.lat !== null && ed.lng !== null ? { lat: ed.lat, lng: ed.lng } : null,
      cover_image: ed.coverImage,
      verdict: verdictText,
      trust_signals: {
        creator_count: entry.creatorCount,
        source_count: entry.sourceCount,
        sponsored_filtered: 0,
        ad_free_verified: true,
        trust_tier_level: resolveTrustTierLevel(entry.creatorCount, entry.sourceCount),
        noise_policy: "stripped_pr_and_five_star_incentives",
      },
      must_order: ed.mustOrder,
      highlights: ed.highlights,
      watch_outs:
        ed.watchOuts.length > 0
          ? ed.watchOuts
          : [
              lang === "en"
                ? "Hours and availability are compiled from recent field visits; confirm before going."
                : "營業時間與公休採近期實訪整理，出發前建議確認當日公告。",
            ],
      china_survival: chinaSurvival,
      receipts,
      savvy_url: guideUrl,
      source_catalog: overrideSourceCatalog ?? "editorial_guide",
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
    cover_image: entry.editorialPhoto ?? entry.metroPhoto,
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
  qBaseCompact: string,
  qBranchCompact: string,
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
      (entry.socialPlace?.cover_image || entry.editorialPhoto ? 4 : 0) +
      (entry.metroStation ? 2 : 0)
    );
  }

  let score = 0;
  const branchConflict =
    Boolean(qBranchCompact && entry.branchCompact && qBranchCompact !== entry.branchCompact);

  // 1. Exact, base-name, bidirectional, & prefix name / alias matches (strongest)
  if (entry.nameCompact === qCompact) {
    score += 140;
  } else if (entry.baseNameCompact && entry.baseNameCompact === qCompact) {
    score += 135;
  } else if (
    qBaseCompact.length >= 2 &&
    entry.baseNameCompact &&
    entry.baseNameCompact === qBaseCompact
  ) {
    score += branchConflict ? 95 : 132;
  } else if (entry.aliasesCompact.some((a) => a === qCompact)) {
    score += 130;
  } else if (
    entry.nameCompact.startsWith(qCompact) ||
    (entry.baseNameCompact && entry.baseNameCompact.startsWith(qCompact))
  ) {
    score += 105;
  } else if (entry.aliasesCompact.some((a) => a.startsWith(qCompact))) {
    score += 95;
  } else if (
    entry.baseNameCompact &&
    entry.baseNameCompact.length >= 2 &&
    qCompact.startsWith(entry.baseNameCompact)
  ) {
    score += 92;
  } else if (
    entry.nameCompact.includes(qCompact) ||
    (entry.baseNameCompact && entry.baseNameCompact.includes(qCompact))
  ) {
    score += 80;
  } else if (
    entry.baseNameCompact &&
    entry.baseNameCompact.length >= 3 &&
    qCompact.includes(entry.baseNameCompact)
  ) {
    score += 74;
  } else if (entry.aliasesCompact.some((a) => a.includes(qCompact))) {
    score += 72;
  }

  // 2. Dish / must-order & station matches
  if (entry.dishesNorm && entry.dishesNorm.includes(qNorm)) {
    score += 58;
  }
  const qStationCompact = qCompact.replace(/站$/, "");
  if (
    qStationCompact.length >= 2 &&
    entry.stationCompact &&
    (entry.stationCompact.includes(qCompact) || entry.stationCompact.includes(qStationCompact))
  ) {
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
      if (
        entry.nameCompact.includes(tokCompact) ||
        entry.baseNameCompact.includes(tokCompact) ||
        entry.aliasesCompact.some((a) => a.includes(tokCompact))
      ) {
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
    Math.log2(1 + entry.sponsoredFiltered) * 1.4 +
    (entry.editorialPlace && entry.editorialPhoto ? 1.5 : 0);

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

export interface InferredQueryRegion {
  city: string | null;
  fallbackScope: FallbackScope;
  fallbackCities: string[] | null;
}

export function inferQueryCityOrRegion(
  q: string,
  lang: SiteLang,
  chinaReady: boolean,
  explicitCity: string | null = null,
): InferredQueryRegion {
  if (explicitCity) {
    return {
      city: explicitCity,
      fallbackScope: "city",
      fallbackCities: [explicitCity],
    };
  }

  const trimmed = (q ?? "").trim();
  const qCompact = compactSearchText(trimmed);

  if (qCompact.length >= 2) {
    // Resolve explicit query cities first so station/district substrings (e.g. 南港 in 大阪南港咖啡)
    // never override an explicitly named city.
    const qLower = trimmed.toLowerCase();
    for (const reg of EXPLORE_CITY_REGISTRY) {
      if (chinaReady && !reg.isMainland) continue;
      const zhCompact = compactSearchText(reg.labelZh);
      const enLower = reg.labelEn.toLowerCase();
      const matchedExplicit =
        (zhCompact.length >= 2 && qCompact.includes(zhCompact)) ||
        (enLower.length >= 4 && qLower.includes(enLower));
      if (!matchedExplicit) continue;

      if (reg.id === "new_taipei") {
        return {
          city: "new_taipei",
          fallbackScope: "city",
          fallbackCities: ["new_taipei", "taipei"],
        };
      }
      if (
        reg.id === "taipei" &&
        !chinaReady &&
        (NEW_TAIPEI_KEYWORDS_RE.test(trimmed.replace(TAIPEI_TRANSIT_LINE_RE, " ")) ||
          NEW_TAIPEI_KEYWORDS_RE.test(qCompact))
      ) {
        return {
          city: "new_taipei",
          fallbackScope: "city",
          fallbackCities: ["new_taipei", "taipei"],
        };
      }
      return {
        city: reg.id,
        fallbackScope: "city",
        fallbackCities: [reg.id],
      };
    }

    if (!chinaReady) {
      const trimmedNoLines = trimmed.replace(TAIPEI_TRANSIT_LINE_RE, " ");
      if (NEW_TAIPEI_KEYWORDS_RE.test(trimmedNoLines) || NEW_TAIPEI_KEYWORDS_RE.test(qCompact)) {
        return {
          city: "new_taipei",
          fallbackScope: "city",
          fallbackCities: ["new_taipei", "taipei"],
        };
      }
      if (TAIPEI_DISTRICT_KEYWORDS_RE.test(trimmed)) {
        return {
          city: "taipei",
          fallbackScope: "city",
          fallbackCities: ["taipei"],
        };
      }
    }

    const index = ensureIndex();
    for (const st of index.stations) {
      if (chinaReady && st.ref.city !== "shanghai") continue;
      const stCompact = compactSearchText(st.ref.name);
      if (stCompact.length >= 2 && qCompact.includes(stCompact)) {
        const isBorder = GREATER_TAIPEI_BORDER_STATIONS.has(st.ref.slug);
        return {
          city: isBorder ? "new_taipei" : st.ref.city,
          fallbackScope: "city",
          fallbackCities: isBorder ? ["new_taipei", "taipei"] : [st.ref.city],
        };
      }
    }
  }

  if (lang === "zh-Hant" && !chinaReady) {
    return {
      city: null,
      fallbackScope: "region_tw",
      fallbackCities: null,
    };
  }

  return {
    city: null,
    fallbackScope: "global",
    fallbackCities: null,
  };
}

function selectFallbackSuggestions(
  index: EngineIndex,
  inferred: InferredQueryRegion,
  chinaReady: boolean,
  lang: SiteLang,
  maxCount: number,
): { suggestions: CleanReviewVerdict[]; resolvedScope: FallbackScope; resolvedCity: string | null } {
  let pool: IndexedPlaceEntry[] = [];
  let resolvedScope: FallbackScope = inferred.fallbackScope;
  let resolvedCity: string | null = inferred.city;

  if (inferred.fallbackScope === "city" && inferred.fallbackCities?.length) {
    const seen = new Set<string>();
    for (const c of inferred.fallbackCities) {
      for (const e of index.byCity.get(c) ?? []) {
        if (chinaReady && !e.chinaReady) continue;
        if (seen.has(e.slug)) continue;
        seen.add(e.slug);
        pool.push(e);
      }
    }
    if (pool.length === 0) {
      resolvedCity = null;
      resolvedScope = lang === "zh-Hant" && !chinaReady ? "region_tw" : "global";
    }
  }

  if (pool.length === 0 && resolvedScope === "region_tw") {
    pool = index.entries.filter(
      (e) => (!chinaReady || e.chinaReady) && getCityRegistryEntry(e.city)?.regionId === "tw",
    );
  }

  if (pool.length === 0) {
    pool = index.entries.filter((e) => !chinaReady || e.chinaReady);
  }

  const suggestions = pool
    .slice()
    .sort((a, b) => {
      if (b.creatorCount !== a.creatorCount) return b.creatorCount - a.creatorCount;
      return b.sourceCount - a.sourceCount;
    })
    .slice(0, maxCount)
    .map((e) => toVerdict(e, lang));

  return { suggestions, resolvedScope, resolvedCity };
}

function buildVerifyHint(
  query: string,
  resolvedCity: string | null,
  fallbackScope: FallbackScope,
  lang: SiteLang,
): string {
  const cityLabel =
    fallbackScope === "city" && resolvedCity ? getExploreCityLabel(resolvedCity) : null;
  if (lang === "en") {
    const area = cityLabel
      ? `in ${cityLabel.en}`
      : fallbackScope === "region_tw"
        ? "across Taiwan"
        : "below";
    return `No verified consensus yet for "${query}"${cityLabel ? ` in ${cityLabel.en}` : ""}. Browse popular ad-free verified spots ${area}, or paste any Threads, Instagram, or Xiaohongshu link into the Savvy iOS app to strip sponsored noise on demand.`;
  }
  if (lang === "zh-Hans") {
    const area = cityLabel
      ? `${cityLabel.zh}`
      : fallbackScope === "region_tw"
        ? "台湾热门"
        : "热门";
    return `公开核实库尚未收录「${query}」。先参考${area}无广核实好店，或在 Savvy iOS App 贴上小红书／IG／Threads 链接即时滤除业配。`;
  }
  if (lang === "ja") {
    const area = cityLabel
      ? `${cityLabel.en}の`
      : fallbackScope === "region_tw"
        ? "台湾で人気の"
        : "人気の";
    return `「${query}」はまだ公開検証リストに未収録です。${area}広告なし検証済みスポットを参考に、Savvy iOS アプリでSNSリンクを貼って即時チェックできます。`;
  }
  if (lang === "ko") {
    const area = cityLabel
      ? `${cityLabel.en} `
      : fallbackScope === "region_tw"
        ? "대만 인기 "
        : "인기 ";
    return `"${query}"는 아직 공개 검증 목록에 없습니다. 아래 ${area}무광고 검증 맛집을 확인하거나 Savvy iOS 앱에 SNS 링크를 붙여 즉시 분석해 보세요.`;
  }
  const area = cityLabel
    ? `${cityLabel.zh}`
    : fallbackScope === "region_tw"
      ? "台灣熱門"
      : "熱門";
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
  const dirEntry = getDirectoryEntryById(trimmed);
  if (dirEntry) return directoryEntryToVerdict(dirEntry, lang);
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
  const { baseNameCompact: qBaseCompact, branchCompact: qBranchCompact } =
    computeBaseAndBranchCompact(query);
  const tokens = tokenizeQuery(query);
  const metroCompact = metro ? compactSearchText(metro.replace(/站$/, "")) : "";

const MEANINGFUL_QUERY_RE = /[\p{L}\p{N}]/u;

  const isNonMeaningfulQuery = query.length > 0 && (!qCompact || !MEANINGFUL_QUERY_RE.test(query));
  const isUnfilteredEmptyQuery = !query && !city && !metro && !chinaReady;

  const pool = city ? (index.byCity.get(city) ?? []) : index.entries;
  const scored: Array<{ entry: IndexedPlaceEntry; score: number }> = [];

  if (!isNonMeaningfulQuery && !isUnfilteredEmptyQuery) {
    for (let i = 0; i < pool.length; i += 1) {
      const entry = pool[i];
      if (chinaReady && !entry.chinaReady) continue;
      const score = scoreEntry(
        entry,
        qNorm,
        qCompact,
        qBaseCompact,
        qBranchCompact,
        tokens,
        metroCompact,
      );
      if (score > 0) {
        scored.push({ entry, score });
      }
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
      const seenSlugs = new Set<string>();
      const excludeVerifiedByBase = new Map<string, VerifiedDedupCandidate[]>();
      const pushDedupCandidate = (key: string, cand: VerifiedDedupCandidate) => {
        let bucket = excludeVerifiedByBase.get(key);
        if (!bucket) {
          bucket = [];
          excludeVerifiedByBase.set(key, bucket);
        }
        bucket.push(cand);
      };
      for (const s of scored) {
        seenSlugs.add(s.entry.slug);
        const rawAddr =
          s.entry.socialPlace?.address ??
          s.entry.socialPlace?.district ??
          s.entry.editorialPlace?.address ??
          s.entry.metroShop?.address ??
          "";
        const candidate: VerifiedDedupCandidate = {
          nameCompact: s.entry.nameCompact,
          baseNameCompact: s.entry.baseNameCompact,
          branchCompact: s.entry.branchCompact,
          addressCompact: compactSearchText(rawAddr),
        };
        const citiesForDedup = new Set<string>([s.entry.city, ...s.entry.extraCities]);
        if (s.entry.city === "taipei" || s.entry.city === "new_taipei") {
          citiesForDedup.add("taipei");
          citiesForDedup.add("new_taipei");
        }
        for (const c of citiesForDedup) {
          if (candidate.baseNameCompact.length >= 2) {
            pushDedupCandidate(`${c}\0${candidate.baseNameCompact}`, candidate);
          }
          if (candidate.nameCompact.length >= 2 && candidate.nameCompact !== candidate.baseNameCompact) {
            pushDedupCandidate(`${c}\0${candidate.nameCompact}`, candidate);
          }
        }
      }
      const remainingSlots = Math.max(0, limit - verifiedTop.length);
      const dirRes = searchDirectoryRows({
        qNorm,
        qCompact,
        tokens,
        city,
        metroCompact,
        chinaOnly: chinaReady,
        limit: remainingSlots,
        excludeSlugs: seenSlugs,
        excludeVerifiedByBase,
      });
      totalMatches += dirRes.totalMatches;
      if (dirRes.entries.length > 0) {
        results = [
          ...verifiedTop,
          ...dirRes.entries.map((d) => directoryEntryToVerdict(d, lang)),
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

  const inferredRegion = inferQueryCityOrRegion(query, lang, chinaReady, city);

  // Tier-3 98k map directory fallback (strictly labeled catalog_directory — never inflated as verified)
  if (qCompact && !isNonMeaningfulQuery) {
    const dirRes = searchDirectoryRows({
      qNorm,
      qCompact,
      tokens,
      city,
      metroCompact,
      chinaOnly: chinaReady,
      limit,
    });
    if (dirRes.entries.length > 0) {
      const { suggestions, resolvedScope, resolvedCity } = selectFallbackSuggestions(
        index,
        inferredRegion,
        chinaReady,
        lang,
        Math.min(limit, 4),
      );
      return {
        status: "directory_only",
        query,
        filters: { city, metro, china_ready: chinaReady, limit, lang },
        catalog_stats: index.stats,
        total_matches: dirRes.totalMatches,
        results: dirRes.entries.map((d) => directoryEntryToVerdict(d, lang)),
        suggestions,
        can_verify_in_app: true,
        verify_hint: buildVerifyHint(query, resolvedCity, resolvedScope, lang),
        verify_app_url: APP_STORE_URL,
        fallback_scope: resolvedScope,
        latency_ms: Math.max(1, Math.round(performance.now() - t0)),
      };
    }
  }

  // Optional live upstream fallback when configured and local search has zero matches
  if (qCompact && !isNonMeaningfulQuery && options.allowUpstreamFallback !== false) {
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

  // Build helpful, region-honest fallback suggestions (never a dead end, never mislabeled as "同區")
  const { suggestions, resolvedScope, resolvedCity } = selectFallbackSuggestions(
    index,
    inferredRegion,
    chinaReady,
    lang,
    Math.min(limit, 6),
  );

  return {
    status: "unverified_query",
    query,
    filters: { city, metro, china_ready: chinaReady, limit, lang },
    catalog_stats: index.stats,
    total_matches: 0,
    results: [],
    suggestions,
    can_verify_in_app: true,
    verify_hint: buildVerifyHint(
      query || metro || city || "this place",
      resolvedCity,
      resolvedScope,
      lang,
    ),
    verify_app_url: APP_STORE_URL,
    fallback_scope: resolvedScope,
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
