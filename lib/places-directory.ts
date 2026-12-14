import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { normalizeExploreCitySlug } from "./explore-cities.mjs";
import type {
  PlaceCategory,
  RegionJurisdiction,
  SocialPlaceWithLinks,
} from "./social-places-utils";

export type TrustTierLevel =
  | "multi_creator_consensus"
  | "single_external_verified"
  | "catalog_directory";

type RawDirectoryTuple = [
  string, // 0: savvy_place_id
  string, // 1: canonical_name
  string | null, // 2: en name
  string, // 3: city
  string | null, // 4: district
  string, // 5: category
  string, // 6: region_jurisdiction
  number, // 7: wgs84 lat
  number, // 8: wgs84 lng
  number | null, // 9: gcj02 lat (CN_MAINLAND only, strictly null elsewhere)
  number | null, // 10: gcj02 lng (CN_MAINLAND only, strictly null elsewhere)
  string | null, // 11: address
  string | null, // 12: nearest_transit
];

export interface DirectoryEntry {
  id: string;
  name: string;
  nameEn: string | null;
  city: string;
  district: string | null;
  category: PlaceCategory;
  jurisdiction: RegionJurisdiction;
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
  generatedAt: string;
  totalCatalogPlaces: number;
  directoryOnlyCount: number;
  citiesCovered: number;
  rawRows: RawDirectoryTuple[];
  rawByCity: Map<string, RawDirectoryTuple[]>;
  normalizedByCity: Map<string, DirectoryEntry[]>;
  allNormalized: DirectoryEntry[] | null;
  cnNormalized: DirectoryEntry[] | null;
}

export interface DirectoryStats {
  total_catalog_places: number;
  directory_only_count: number;
  cities_covered: number;
  generated_at: string;
}

const VALID_CATEGORIES = new Set<PlaceCategory>([
  "restaurant",
  "cafe",
  "dessert",
  "bar",
  "night_market",
  "attraction",
  "hotel",
  "shopping",
  "street_walk",
  "other",
]);

const VALID_JURISDICTIONS = new Set<RegionJurisdiction>([
  "CN_MAINLAND",
  "TW",
  "HK_MO",
  "GLOBAL",
]);

const TRAD_TO_SIMP = new Map<string, string>([
  ["臺", "台"], ["灣", "湾"], ["東", "东"], ["廣", "广"], ["車", "车"],
  ["站", "站"], ["麵", "面"], ["館", "馆"], ["雞", "鸡"], ["鴨", "鸭"],
  ["魚", "鱼"], ["燒", "烧"], ["鍋", "锅"], ["湯", "汤"], ["飯", "饭"],
  ["餃", "饺"], ["點", "点"], ["廳", "厅"], ["區", "区"], ["街", "街"],
  ["門", "门"], ["橋", "桥"], ["園", "园"], ["場", "场"], ["樓", "楼"],
  ["國", "国"], ["華", "华"], ["萬", "万"], ["雙", "双"], ["連", "连"],
  ["寧", "宁"], ["廈", "厦"], ["蘇", "苏"], ["慶", "庆"], ["漢", "汉"],
  ["龍", "龙"], ["鳳", "凤"], ["鹹", "咸"], ["滷", "卤"], ["鐵", "铁"],
]);

export function normalizeDirectorySearchText(raw: string | null | undefined): string {
  if (!raw) return "";
  const lowered = raw.normalize("NFKC").toLowerCase();
  let folded = "";
  for (let i = 0; i < lowered.length; i += 1) {
    const ch = lowered[i];
    folded += TRAD_TO_SIMP.get(ch) ?? ch;
  }
  return folded
    .replace(/[\u2018\u2019'`".,!?;:()\[\]{}（）【】「」『』、，。！？：；·•\-_/\\]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactDirectoryText(raw: string | null | undefined): string {
  return normalizeDirectorySearchText(raw).replace(/\s+/g, "");
}

const DIRECTORY_GZ_PATH = join(process.cwd(), "lib", "places-directory.public.json.gz");
const ENTRY_NAME_COLLATOR = new Intl.Collator();
let cachedIndex: DirectoryIndex | null = null;

function hydrateTuple(t: RawDirectoryTuple): DirectoryEntry {
  const jur: RegionJurisdiction = VALID_JURISDICTIONS.has(t[6] as RegionJurisdiction)
    ? (t[6] as RegionJurisdiction)
    : "GLOBAL";
  const cat: PlaceCategory = VALID_CATEGORIES.has(t[5] as PlaceCategory)
    ? (t[5] as PlaceCategory)
    : "other";
  return {
    id: t[0],
    name: t[1],
    nameEn: t[2],
    city: t[3],
    district: t[4],
    category: cat,
    jurisdiction: jur,
    lat: t[7],
    lng: t[8],
    gcjLat: jur === "CN_MAINLAND" ? t[9] : null,
    gcjLng: jur === "CN_MAINLAND" ? t[10] : null,
    address: t[11],
    transit: t[12],
    nameCompact: compactDirectoryText(t[1]),
    enCompact: t[2] ? compactDirectoryText(t[2]) : "",
    districtNorm: t[4] ? normalizeDirectorySearchText(t[4]) : "",
    addressNorm: t[11] ? normalizeDirectorySearchText(t[11]) : "",
    transitCompact: t[12] ? compactDirectoryText(t[12]) : "",
  };
}

function ensureDirectoryIndex(): DirectoryIndex {
  if (cachedIndex) return cachedIndex;
  if (!existsSync(DIRECTORY_GZ_PATH)) {
    cachedIndex = {
      generatedAt: "1970-01-01T00:00:00Z",
      totalCatalogPlaces: 0,
      directoryOnlyCount: 0,
      citiesCovered: 0,
      rawRows: [],
      rawByCity: new Map(),
      normalizedByCity: new Map(),
      allNormalized: [],
      cnNormalized: [],
    };
    return cachedIndex;
  }

  const parsed = JSON.parse(gunzipSync(readFileSync(DIRECTORY_GZ_PATH)).toString("utf8")) as {
    generated_at?: string;
    total_catalog_places?: number;
    directory_only_count?: number;
    cities_covered?: number;
    rows?: RawDirectoryTuple[];
  };
  const rawRows = Array.isArray(parsed.rows) ? parsed.rows : [];
  const rawByCity = new Map<string, RawDirectoryTuple[]>();

  for (let i = 0; i < rawRows.length; i += 1) {
    const t = rawRows[i];
    let bucket = rawByCity.get(t[3]);
    if (!bucket) {
      bucket = [];
      rawByCity.set(t[3], bucket);
    }
    bucket.push(t);
  }

  cachedIndex = {
    generatedAt: typeof parsed.generated_at === "string" ? parsed.generated_at : "2026-12-12T00:00:00Z",
    totalCatalogPlaces:
      typeof parsed.total_catalog_places === "number" ? parsed.total_catalog_places : rawRows.length,
    directoryOnlyCount:
      typeof parsed.directory_only_count === "number" ? parsed.directory_only_count : rawRows.length,
    citiesCovered:
      typeof parsed.cities_covered === "number" ? parsed.cities_covered : rawByCity.size,
    rawRows,
    rawByCity,
    normalizedByCity: new Map(),
    allNormalized: null,
    cnNormalized: null,
  };
  return cachedIndex;
}

function getNormalizedPool(city: string | null, chinaOnly: boolean): DirectoryEntry[] {
  const idx = ensureDirectoryIndex();
  if (city) {
    let entries = idx.normalizedByCity.get(city);
    if (!entries) {
      const tuples = idx.rawByCity.get(city) ?? [];
      entries = tuples.map(hydrateTuple);
      idx.normalizedByCity.set(city, entries);
    }
    return entries;
  }
  if (chinaOnly) {
    if (!idx.cnNormalized) {
      if (idx.allNormalized) {
        idx.cnNormalized = idx.allNormalized.filter((e) => e.jurisdiction === "CN_MAINLAND");
      } else {
        const cn: DirectoryEntry[] = [];
        for (let i = 0; i < idx.rawRows.length; i += 1) {
          if (idx.rawRows[i][6] === "CN_MAINLAND") cn.push(hydrateTuple(idx.rawRows[i]));
        }
        idx.cnNormalized = cn;
      }
    }
    return idx.cnNormalized;
  }
  if (!idx.allNormalized) {
    idx.allNormalized = idx.rawRows.map(hydrateTuple);
  }
  return idx.allNormalized;
}

export function getDirectoryStats(): DirectoryStats {
  const idx = ensureDirectoryIndex();
  return {
    total_catalog_places: idx.totalCatalogPlaces,
    directory_only_count: idx.directoryOnlyCount,
    cities_covered: idx.citiesCovered,
    generated_at: idx.generatedAt,
  };
}

export function toDirectorySocialPlace(entry: DirectoryEntry, generatedAt: string): SocialPlaceWithLinks {
  const isChina = entry.jurisdiction === "CN_MAINLAND";
  return {
    savvy_place_id: entry.id,
    canonical_name: entry.name,
    localized_names: {
      zh_hant: entry.name,
      zh_hans: null,
      en: entry.nameEn,
    },
    aliases: [],
    category: entry.category,
    amap_type_code: null,
    city: entry.city,
    district: entry.district,
    address: entry.address,
    nearest_transit: entry.transit,
    region_jurisdiction: entry.jurisdiction,
    canonical_wgs84: { lat: entry.lat, lng: entry.lng },
    display_gcj02:
      isChina && entry.gcjLat !== null && entry.gcjLng !== null
        ? { lat: entry.gcjLat, lng: entry.gcjLng }
        : null,
    coord_precision: "rooftop",
    external_refs: {
      amap_id: null,
      apple_muid: null,
      overture_id: null,
      osm_id: null,
    },
    inbound_china_kit: isChina
      ? {
          zh_taxi_card: `师傅，请带我去：${entry.name}${entry.address ? `（${entry.address}）` : ""}`,
          nearest_metro_exit: entry.transit ?? "unknown",
          payment_support: ["unknown"],
          ordering_mode: "unknown",
          booking_friction: "unknown",
          amap_map_url:
            entry.gcjLat !== null && entry.gcjLng !== null
              ? `https://uri.amap.com/marker?position=${entry.gcjLng},${entry.gcjLat}&name=${encodeURIComponent(entry.name)}`
              : null,
        }
      : null,
    cover_image: null,
    place_info: null,
    unbiased_consensus: {
      summary: "已收錄於 Savvy 全量地圖目錄，目前尚無實測口碑。歡迎點擊下方回饋成為第一位實測者。",
      summary_en:
        "Listed on Savvy's 98k map directory — no verified reviews yet. Be the first visitor to share an honest report.",
      highlights: [],
      highlights_en: [],
      caveats: [],
      caveats_en: [],
      must_order: [],
      anti_ad_badge: {
        zero_paid_ads: false,
        label_zh: "地圖收錄 · 尚無實測",
        label_en: "Directory · unreviewed",
        quarantined_count: 0,
        verified_source_count: 0,
      },
      source_count: 0,
      creator_count: 0,
      platform_breakdown: {},
      freshness_updated_at: generatedAt,
      freshness_score: 0,
    },
    pack_version: "directory-98k-v1",
    updated_at: generatedAt,
    links: [],
  };
}

export interface DirectorySearchOptions {
  q: string;
  city?: string | null;
  chinaOnly?: boolean;
  limit?: number;
}

export interface DirectorySearchResult {
  query: string;
  city: string | null;
  total_catalog_places: number;
  directory_only_count: number;
  total_matches: number;
  places: SocialPlaceWithLinks[];
  latency_ms: number;
}

function compareScoredDirectory(
  a: { entry: DirectoryEntry; score: number },
  b: { entry: DirectoryEntry; score: number },
): number {
  return (
    b.score - a.score ||
    ENTRY_NAME_COLLATOR.compare(a.entry.name, b.entry.name) ||
    (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0)
  );
}

export function searchPlacesDirectory(options: DirectorySearchOptions): DirectorySearchResult {
  const t0 = performance.now();
  const rawQ = (options.q ?? "").trim();
  const qNorm = normalizeDirectorySearchText(rawQ);
  const qCompact = qNorm.replace(/\s+/g, "");
  const rawCity = (options.city ?? "").trim();
  const city =
    rawCity && rawCity.toLowerCase() !== "all" ? normalizeExploreCitySlug(rawCity) : null;
  const chinaOnly = Boolean(options.chinaOnly);
  const limit = Math.max(1, Math.min(30, Math.floor(options.limit ?? 12)));

  if (!qCompact) {
    const stats = getDirectoryStats();
    return {
      query: rawQ,
      city,
      total_catalog_places: stats.total_catalog_places,
      directory_only_count: stats.directory_only_count,
      total_matches: 0,
      places: [],
      latency_ms: Math.max(1, Math.round(performance.now() - t0)),
    };
  }

  const idx = ensureDirectoryIndex();
  const tokens = qNorm.split(" ").filter(Boolean);
  const pool = getNormalizedPool(city, chinaOnly);
  let totalMatches = 0;
  const scored: Array<{ entry: DirectoryEntry; score: number }> = [];
  let cutoff: { entry: DirectoryEntry; score: number } | null = null;

  for (let i = 0; i < pool.length; i += 1) {
    const entry = pool[i];
    if (chinaOnly && entry.jurisdiction !== "CN_MAINLAND") continue;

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
        if (entry.nameCompact.includes(tok) || (entry.enCompact && entry.enCompact.includes(tok))) {
          matched += 1;
          tokScore += 30;
        } else if (entry.districtNorm.includes(tok) || entry.addressNorm.includes(tok)) {
          matched += 1;
          tokScore += 14;
        }
      }
      if (matched === tokens.length) score = tokScore + 12;
    }

    if (score <= 0) continue;
    totalMatches += 1;
    if (
      scored.length < limit ||
      cutoff === null ||
      score > cutoff.score ||
      (score === cutoff.score &&
        (ENTRY_NAME_COLLATOR.compare(entry.name, cutoff.entry.name) < 0 ||
          (entry.name === cutoff.entry.name && entry.id < cutoff.entry.id)))
    ) {
      scored.push({ entry, score });
      if (scored.length > limit * 2) {
        scored.sort(compareScoredDirectory);
        scored.length = limit;
        cutoff = scored[limit - 1];
      }
    }
  }

  scored.sort(compareScoredDirectory);
  const places = scored
    .slice(0, limit)
    .map((x) => toDirectorySocialPlace(x.entry, idx.generatedAt));

  return {
    query: rawQ,
    city,
    total_catalog_places: idx.totalCatalogPlaces,
    directory_only_count: idx.directoryOnlyCount,
    total_matches: totalMatches,
    places,
    latency_ms: Math.max(1, Math.round(performance.now() - t0)),
  };
}
