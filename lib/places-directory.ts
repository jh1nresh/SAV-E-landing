import { closeSync, existsSync, openSync, readFileSync, readSync } from "node:fs";
import { join } from "node:path";
import { constants as zlibConstants, gunzipSync } from "node:zlib";
import { normalizeExploreCitySlug } from "./explore-cities.mjs";
import {
  isBogusOrDefunctTransitText,
  validateAndResolvePlaceTransit,
} from "./place-transit.mjs";
import { foldCjkForSearch, splitShopNameAndBranch } from "./zh-convert.mjs";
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
  baseNameCompact: string;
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
  rawById: Map<string, RawDirectoryTuple> | null;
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

const PUNCT_RE = /[\u2018\u2019'`".,!?;:()\[\]{}（）【】「」『』、，。！？：；·•\-_/\\]+/g;
const SPACE_RE = /\s+/g;
const HAS_PUNCT_OR_SPACE_RE = /[\s\u2018\u2019'`".,!?;:()\[\]{}（）【】「」『』、，。！？：；·•\-_/\\]/;

export function normalizeDirectorySearchText(raw: string | null | undefined): string {
  if (!raw) return "";
  const folded = foldCjkForSearch(raw);
  if (!HAS_PUNCT_OR_SPACE_RE.test(folded)) return folded;
  return folded.replace(PUNCT_RE, " ").replace(SPACE_RE, " ").trim();
}

function compactDirectoryText(raw: string | null | undefined): string {
  if (!raw) return "";
  const folded = foldCjkForSearch(raw);
  if (!HAS_PUNCT_OR_SPACE_RE.test(folded)) return folded;
  return folded.replace(PUNCT_RE, "").replace(SPACE_RE, "");
}

const DIRECTORY_GZ_PATH = join(process.cwd(), "lib", "places-directory.public.json.gz");
const ENTRY_NAME_COLLATOR = new Intl.Collator();
let cachedIndex: DirectoryIndex | null = null;
let cachedFastStats: DirectoryStats | null = null;

function readDirectoryCountsFast(): DirectoryStats {
  if (cachedIndex) {
    return {
      total_catalog_places: cachedIndex.totalCatalogPlaces,
      directory_only_count: cachedIndex.directoryOnlyCount,
      cities_covered: cachedIndex.citiesCovered,
      generated_at: cachedIndex.generatedAt,
    };
  }
  if (cachedFastStats) return cachedFastStats;
  if (!existsSync(DIRECTORY_GZ_PATH)) {
    cachedFastStats = {
      total_catalog_places: 0,
      directory_only_count: 0,
      cities_covered: 0,
      generated_at: "1970-01-01T00:00:00Z",
    };
    return cachedFastStats;
  }

  try {
    const fd = openSync(DIRECTORY_GZ_PATH, "r");
    const chunk = Buffer.alloc(4096);
    let bytesRead = 0;
    try {
      bytesRead = readSync(fd, chunk, 0, 4096, 0);
    } finally {
      closeSync(fd);
    }
    const header = gunzipSync(chunk.subarray(0, bytesRead), {
      finishFlush: zlibConstants.Z_SYNC_FLUSH,
    }).toString("utf8");
    const totalMatch = header.match(/"total_catalog_places"\s*:\s*(\d+)/);
    const dirOnlyMatch = header.match(/"directory_only_count"\s*:\s*(\d+)/);
    const citiesMatch = header.match(/"cities_covered"\s*:\s*(\d+)/);
    const genMatch = header.match(/"generated_at"\s*:\s*"([^"]+)"/);
    if (totalMatch && dirOnlyMatch && citiesMatch) {
      cachedFastStats = {
        total_catalog_places: Number.parseInt(totalMatch[1], 10),
        directory_only_count: Number.parseInt(dirOnlyMatch[1], 10),
        cities_covered: Number.parseInt(citiesMatch[1], 10),
        generated_at: genMatch ? genMatch[1] : "2026-12-12T00:00:00Z",
      };
      return cachedFastStats;
    }
  } catch {
    // Fall back to full gzip parse if the 4 KB header chunk is truncated or malformed.
  }

  const idx = ensureDirectoryIndex();
  cachedFastStats = {
    total_catalog_places: idx.totalCatalogPlaces,
    directory_only_count: idx.directoryOnlyCount,
    cities_covered: idx.citiesCovered,
    generated_at: idx.generatedAt,
  };
  return cachedFastStats;
}

const MEANINGFUL_QUERY_RE = /[\p{L}\p{N}]/u;

function hydrateTuple(t: RawDirectoryTuple): DirectoryEntry {
  const jur: RegionJurisdiction = VALID_JURISDICTIONS.has(t[6] as RegionJurisdiction)
    ? (t[6] as RegionJurisdiction)
    : "GLOBAL";
  const cat: PlaceCategory = VALID_CATEGORIES.has(t[5] as PlaceCategory)
    ? (t[5] as PlaceCategory)
    : "other";
  const nameCompact = compactDirectoryText(t[1]);
  const rawTransit = t[12] && !isBogusOrDefunctTransitText(t[12]) ? t[12] : null;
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
    transit: rawTransit,
    nameCompact,
    baseNameCompact: nameCompact,
    enCompact: t[2] ? compactDirectoryText(t[2]) : "",
    districtNorm: t[4] ? normalizeDirectorySearchText(t[4]) : "",
    addressNorm: t[11] ? normalizeDirectorySearchText(t[11]) : "",
    transitCompact: rawTransit ? compactDirectoryText(rawTransit) : "",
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
      rawById: new Map(),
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
    rawById: null,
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
    const all: DirectoryEntry[] = [];
    for (const [cityKey, tuples] of idx.rawByCity.entries()) {
      let hydrated = idx.normalizedByCity.get(cityKey);
      if (!hydrated) {
        hydrated = tuples.map(hydrateTuple);
        idx.normalizedByCity.set(cityKey, hydrated);
      }
      for (let i = 0; i < hydrated.length; i += 1) {
        all.push(hydrated[i]);
      }
    }
    idx.allNormalized = all;
  }
  return idx.allNormalized;
}

export function getDirectoryStats(): DirectoryStats {
  return readDirectoryCountsFast();
}

export function getDirectoryEntryById(id: string): DirectoryEntry | null {
  const trimmed = id.trim();
  if (!trimmed) return null;
  const idx = ensureDirectoryIndex();
  if (!idx.rawById) {
    const byId = new Map<string, RawDirectoryTuple>();
    for (let i = 0; i < idx.rawRows.length; i += 1) {
      byId.set(idx.rawRows[i][0], idx.rawRows[i]);
    }
    idx.rawById = byId;
  }
  const tuple = idx.rawById.get(trimmed);
  if (!tuple) return null;
  const entry = hydrateTuple(tuple);
  if (entry.transit) {
    entry.transit = validateAndResolvePlaceTransit({
      city: entry.city,
      region_jurisdiction: entry.jurisdiction,
      canonical_wgs84: { lat: entry.lat, lng: entry.lng },
      nearest_transit: entry.transit,
    }).transit;
    entry.transitCompact = entry.transit ? compactDirectoryText(entry.transit) : "";
  }
  return entry;
}

export function toDirectorySocialPlace(entry: DirectoryEntry, generatedAt: string): SocialPlaceWithLinks {
  const isChina = entry.jurisdiction === "CN_MAINLAND";
  const verifiedTransit = entry.transit
    ? validateAndResolvePlaceTransit({
        city: entry.city,
        region_jurisdiction: entry.jurisdiction,
        canonical_wgs84: { lat: entry.lat, lng: entry.lng },
        nearest_transit: entry.transit,
      }).transit
    : null;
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
    nearest_transit: verifiedTransit,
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
          nearest_metro_exit: verifiedTransit ?? "unknown",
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

export interface VerifiedDedupCandidate {
  nameCompact: string;
  baseNameCompact: string;
  branchCompact: string;
  addressCompact: string;
}

const BRANCH_SUFFIX_RE = /(?:分店|总店|本店|门市|店|馆)$/;
const ROAD_TOKEN_RE = /[\u4e00-\u9fff]{2,6}(?:路|街|大道|巷)/g;

function extractRoadTokens(compactAddr: string): string[] {
  if (!compactAddr) return [];
  const matches = compactAddr.match(ROAD_TOKEN_RE);
  return matches ? Array.from(new Set(matches)) : [];
}

export function areSamePhysicalPlace(
  a: VerifiedDedupCandidate,
  b: VerifiedDedupCandidate,
): boolean {
  // Exact full-name match with identical (or both empty) branch
  if (a.nameCompact === b.nameCompact) {
    if (a.branchCompact || b.branchCompact || !a.addressCompact || !b.addressCompact) {
      return true;
    }
    const aRoads = extractRoadTokens(a.addressCompact);
    const bRoads = extractRoadTokens(b.addressCompact);
    if (aRoads.length === 0 || bRoads.length === 0) return true;
    return aRoads.some((r) => bRoads.includes(r));
  }

  if (!a.baseNameCompact || a.baseNameCompact !== b.baseNameCompact) {
    return false;
  }

  // Both specify a branch: only same place if branch matches
  if (a.branchCompact && b.branchCompact) {
    return a.branchCompact === b.branchCompact;
  }

  // Only one side specifies a branch: require branch-stem or road-level location evidence
  const specificBranch = a.branchCompact || b.branchCompact;
  const otherAddr = a.branchCompact ? b.addressCompact : a.addressCompact;
  const branchStem = specificBranch.replace(BRANCH_SUFFIX_RE, "");
  if (branchStem.length >= 2 && otherAddr && otherAddr.includes(branchStem)) {
    return true;
  }
  if (a.addressCompact && b.addressCompact) {
    const aRoads = extractRoadTokens(a.addressCompact);
    const bRoads = extractRoadTokens(b.addressCompact);
    if (aRoads.length > 0 && bRoads.length > 0) {
      return aRoads.some((r) => bRoads.includes(r));
    }
  }
  return false;
}

export interface DirectoryRowSearchOptions {
  qNorm: string;
  qCompact: string;
  tokens: string[];
  city?: string | null;
  chinaOnly?: boolean;
  metroCompact?: string;
  limit: number;
  excludeSlugs?: ReadonlySet<string>;
  excludeBaseNameKeys?: ReadonlySet<string>;
  excludeVerifiedByBase?: ReadonlyMap<string, ReadonlyArray<VerifiedDedupCandidate>>;
}

export interface DirectoryRowSearchResult {
  totalMatches: number;
  entries: DirectoryEntry[];
  stats: DirectoryStats;
}

export function searchDirectoryRows(options: DirectoryRowSearchOptions): DirectoryRowSearchResult {
  const { qNorm, qCompact, tokens } = options;
  const limit = Math.max(0, Math.floor(options.limit));
  if (!qCompact || !MEANINGFUL_QUERY_RE.test(qCompact)) {
    return { totalMatches: 0, entries: [], stats: getDirectoryStats() };
  }

  const city = options.city ?? null;
  const chinaOnly = Boolean(options.chinaOnly);
  const metroCompact = options.metroCompact ?? "";
  const excludeSlugs = options.excludeSlugs;
  const excludeBaseNameKeys = options.excludeBaseNameKeys;
  const excludeVerifiedByBase = options.excludeVerifiedByBase;

  const idx = ensureDirectoryIndex();
  const pool = getNormalizedPool(city, chinaOnly);
  let totalMatches = 0;
  const scored: Array<{ entry: DirectoryEntry; score: number }> = [];
  let cutoff: { entry: DirectoryEntry; score: number } | null = null;

  const qHasCjk = /[\u3400-\u9fff]/.test(qCompact);
  const qLen = qCompact.length;
  const tokCompacts = tokens.length > 1 ? tokens.map((t) => t.replace(/\s+/g, "")) : null;

  for (let i = 0; i < pool.length; i += 1) {
    const entry = pool[i];
    if (chinaOnly && entry.jurisdiction !== "CN_MAINLAND") continue;
    if (excludeSlugs?.has(entry.id)) continue;
    if (metroCompact && !entry.transitCompact.includes(metroCompact)) continue;

    let score = 0;
    const namePos = entry.nameCompact.indexOf(qCompact);
    if (namePos !== -1) {
      if (namePos === 0 && entry.nameCompact.length === qLen) score = 135;
      else if (namePos === 0) score = 100;
      else score = 76;
    } else if (!qHasCjk && entry.enCompact) {
      const enPos = entry.enCompact.indexOf(qCompact);
      if (enPos !== -1) {
        if (enPos === 0 && entry.enCompact.length === qLen) score = 135;
        else if (enPos === 0) score = 100;
        else score = 76;
      }
    }

    if (score === 0) {
      if (entry.districtNorm && entry.districtNorm.includes(qNorm)) {
        score = 30;
      } else if (entry.addressNorm && entry.addressNorm.includes(qNorm)) {
        score = 26;
      } else if (entry.transitCompact && entry.transitCompact.includes(qCompact)) {
        score = 24;
      } else if (tokCompacts) {
        let matched = 0;
        let tokScore = 0;
        for (let tIdx = 0; tIdx < tokens.length; tIdx += 1) {
          const tok = tokens[tIdx];
          const tc = tokCompacts[tIdx];
          if (
            entry.nameCompact.includes(tc) ||
            (!qHasCjk && entry.enCompact && entry.enCompact.includes(tc))
          ) {
            matched += 1;
            tokScore += 30;
          } else if (entry.districtNorm.includes(tok) || entry.addressNorm.includes(tok)) {
            matched += 1;
            tokScore += 14;
          }
        }
        if (matched === tokens.length) score = tokScore + 12;
      }
    }

    if (score <= 0) continue;
    if (excludeVerifiedByBase && excludeVerifiedByBase.size > 0) {
      const { base, branch } = splitShopNameAndBranch(entry.name);
      const entryBaseCompact = base !== entry.name ? compactDirectoryText(base) : entry.nameCompact;
      const entryBranchCompact = branch ? compactDirectoryText(branch) : "";
      const candidates =
        excludeVerifiedByBase.get(`${entry.city}\0${entryBaseCompact}`) ??
        (entryBaseCompact !== entry.nameCompact
          ? excludeVerifiedByBase.get(`${entry.city}\0${entry.nameCompact}`)
          : undefined);
      if (candidates && candidates.length > 0) {
        const entryAddrCompact = compactDirectoryText(`${entry.district ?? ""} ${entry.address ?? ""}`);
        const entryCandidate: VerifiedDedupCandidate = {
          nameCompact: entry.nameCompact,
          baseNameCompact: entryBaseCompact,
          branchCompact: entryBranchCompact,
          addressCompact: entryAddrCompact,
        };
        if (candidates.some((cand) => areSamePhysicalPlace(entryCandidate, cand))) {
          continue;
        }
      }
    } else if (excludeBaseNameKeys) {
      if (excludeBaseNameKeys.has(`${entry.city}\0${entry.nameCompact}`)) continue;
      const { base } = splitShopNameAndBranch(entry.name);
      const baseCompact = base !== entry.name ? compactDirectoryText(base) : entry.nameCompact;
      if (baseCompact && excludeBaseNameKeys.has(`${entry.city}\0${baseCompact}`)) continue;
    }
    totalMatches += 1;
    if (
      limit > 0 &&
      (scored.length < limit ||
        cutoff === null ||
        score > cutoff.score ||
        (score === cutoff.score &&
          (ENTRY_NAME_COLLATOR.compare(entry.name, cutoff.entry.name) < 0 ||
            (entry.name === cutoff.entry.name && entry.id < cutoff.entry.id))))
    ) {
      scored.push({ entry, score });
      if (scored.length > limit * 2) {
        scored.sort(compareScoredDirectory);
        scored.length = limit;
        cutoff = scored[limit - 1];
      }
    }
  }

  const stats: DirectoryStats = {
    total_catalog_places: idx.totalCatalogPlaces,
    directory_only_count: idx.directoryOnlyCount,
    cities_covered: idx.citiesCovered,
    generated_at: idx.generatedAt,
  };
  if (limit === 0) return { totalMatches, entries: [], stats };

  scored.sort(compareScoredDirectory);
  return {
    totalMatches,
    entries: scored.slice(0, limit).map((x) => x.entry),
    stats,
  };
}

export function searchPlacesDirectory(options: DirectorySearchOptions): DirectorySearchResult {
  const rawQ = (options.q ?? "").trim();
  const qNorm = normalizeDirectorySearchText(rawQ);
  const qCompact = qNorm.replace(/\s+/g, "");
  const rawCity = (options.city ?? "").trim();
  const city =
    rawCity && rawCity.toLowerCase() !== "all" ? normalizeExploreCitySlug(rawCity) : null;
  const chinaOnly = Boolean(options.chinaOnly);
  const limit = Math.max(1, Math.min(30, Math.floor(options.limit ?? 12)));

  if (!qCompact || !MEANINGFUL_QUERY_RE.test(rawQ)) {
    const stats = getDirectoryStats();
    return {
      query: rawQ,
      city,
      total_catalog_places: stats.total_catalog_places,
      directory_only_count: stats.directory_only_count,
      total_matches: 0,
      places: [],
      latency_ms: 1,
    };
  }

  ensureDirectoryIndex();
  const t0 = performance.now();
  const tokens = qNorm.split(" ").filter(Boolean);
  const res = searchDirectoryRows({
    qNorm,
    qCompact,
    tokens,
    city,
    chinaOnly,
    limit,
  });
  const places = res.entries.map((entry) => toDirectorySocialPlace(entry, res.stats.generated_at));

  return {
    query: rawQ,
    city,
    total_catalog_places: res.stats.total_catalog_places,
    directory_only_count: res.stats.directory_only_count,
    total_matches: res.totalMatches,
    places,
    latency_ms: Math.max(1, Math.round(performance.now() - t0)),
  };
}
