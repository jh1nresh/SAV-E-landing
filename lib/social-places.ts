import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  getCityRegistryEntry,
  getExploreCityLabel,
  normalizeExploreCitySlug,
} from "./explore-cities.mjs";
import {
  matchSocialPlaceForShop,
  sanitizeSocialPlacePack,
  type CreatorProfilePublic,
  type ShopIdentityInput,
  type SocialPlacePackPublic,
} from "./social-places-filter.mjs";
import {
  PLACE_STATIC_LIMIT,
  isValidPlaceSlug,
  isVerifiedPlaceEligible,
  isVerifiedPlaceIndexable,
  rankPlacesForStaticGen,
} from "./place-seo.mjs";
import {
  buildAppleMapsLink,
  getCityDisplayLabel,
  hydrateCityShardPlaces,
  joinPlacesWithLinks,
  type CityFacet,
  type SocialPlaceSummaryPublic,
  type SocialPlaceWithLinks,
} from "./social-places-utils";

export type {
  AntiAdBadge,
  BookingFriction,
  CanonicalPlacePublic,
  CityFacet,
  CoordPrecision,
  Coordinate,
  CoverImage,
  CreatorProfilePublic,
  InboundChinaKit,
  MustOrderDish,
  OrderingMode,
  PaymentSupportMethod,
  PlaceCategory,
  PlaceInfo,
  PlaceSocialLinkPublic,
  RegionJurisdiction,
  SocialOwnership,
  SocialPlacePackPublic,
  SocialPlaceSummaryPublic,
  SocialPlaceWithLinks,
  SocialPlatform,
  SocialRelation,
  UnbiasedConsensusData,
  VerifiedTrustTier,
} from "./social-places-utils";

export {
  buildAppleMapsLink,
  getCityDisplayLabel,
  hydrateCityShardPlaces,
  joinPlacesWithLinks,
};

const PACK_PATH = join(process.cwd(), "lib", "social-places.public.json");
const SUMMARY_PATH = join(process.cwd(), "lib", "social-places-summary.public.json");

let cachedPack: SocialPlacePackPublic | null = null;
let cachedSummary: SocialPlaceSummaryPublic | null = null;
let cachedPlacesWithLinks: SocialPlaceWithLinks[] | null = null;
let cachedEligiblePlaces: SocialPlaceWithLinks[] | null = null;
let cachedIndexablePlaces: SocialPlaceWithLinks[] | null = null;
let cachedPlacesByCity: Map<string, SocialPlaceWithLinks[]> | null = null;
let cachedIndexableByCity: Map<string, SocialPlaceWithLinks[]> | null = null;
let cachedPlacesBySlug: Map<string, SocialPlaceWithLinks> | null = null;
let cachedRankedPlaces: SocialPlaceWithLinks[] | null = null;
let cachedCities: CityFacet[] | null = null;
let cachedCityById: Map<string, CityFacet> | null = null;
let cachedCreators: CreatorProfilePublic[] | null = null;

function isPreSanitizedPublicPack(value: unknown): value is SocialPlacePackPublic {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SocialPlacePackPublic>;
  return (
    candidate.policy?.zero_paid_ads === true &&
    candidate.policy?.quarantine_excluded_from_public === true &&
    candidate.policy?.non_mainland_gcj02_strictly_null === true &&
    Array.isArray(candidate.places) &&
    Array.isArray(candidate.social_links) &&
    Array.isArray(candidate.creators) &&
    Boolean(candidate.summary && typeof candidate.summary.total_places === "number")
  );
}

export function getSocialPlacePack(): SocialPlacePackPublic {
  if (!cachedPack) {
    const raw = JSON.parse(readFileSync(PACK_PATH, "utf8")) as unknown;
    // Build-time `scripts/build-social-pack.mjs` already runs `sanitizeSocialPlacePack`.
    // Trust verified public packs to avoid 10,944+ redundant `new URL()` calls per cold worker.
    cachedPack = isPreSanitizedPublicPack(raw) ? raw : sanitizeSocialPlacePack(raw);
  }
  return cachedPack;
}

function buildCityFacetsFromIndex(byCity: Map<string, SocialPlaceWithLinks[]>): CityFacet[] {
  return [...byCity.entries()]
    .map(([id, list]) => {
      const entry = getCityRegistryEntry(id);
      const labels = entry
        ? { zh: entry.labelZh, en: entry.labelEn }
        : getExploreCityLabel(id);
      let mainlandCount = 0;
      for (const p of list) {
        if (p.region_jurisdiction === "CN_MAINLAND") mainlandCount += 1;
      }
      const isMainland =
        entry?.isMainland ?? (mainlandCount > 0 && mainlandCount >= list.length / 2);
      return {
        id,
        labelZh: labels.zh,
        labelEn: labels.en,
        count: list.length,
        isMainland,
        regionId: entry?.regionId ?? (isMainland ? "cn" : "tw"),
        countryCode: entry?.countryCode ?? (isMainland ? "CN" : "TW"),
      };
    })
    .sort((a, b) => {
      const prioA = getCityRegistryEntry(a.id)?.priority ?? Number.POSITIVE_INFINITY;
      const prioB = getCityRegistryEntry(b.id)?.priority ?? Number.POSITIVE_INFINITY;
      if (prioA !== prioB) return prioA - prioB;
      return b.count - a.count;
    });
}

export function getSocialPlaceSummary(): SocialPlaceSummaryPublic {
  if (!cachedSummary) {
    if (existsSync(SUMMARY_PATH)) {
      const parsed = JSON.parse(readFileSync(SUMMARY_PATH, "utf8")) as SocialPlaceSummaryPublic;
      if (
        parsed &&
        typeof parsed.generated_at === "string" &&
        parsed.summary &&
        Array.isArray(parsed.city_facets) &&
        Array.isArray(parsed.top_creators)
      ) {
        cachedSummary = parsed;
        return cachedSummary;
      }
    }
    const pack = getSocialPlacePack();
    const { byCity } = ensurePlaceIndexes();
    cachedSummary = {
      generated_at: pack.generated_at,
      summary: pack.summary,
      city_facets: buildCityFacetsFromIndex(byCity),
      top_creators: computeAllCreators(pack).slice(0, 24),
    };
  }
  return cachedSummary;
}

function ensurePlaceIndexes(): {
  all: SocialPlaceWithLinks[];
  eligible: SocialPlaceWithLinks[];
  indexable: SocialPlaceWithLinks[];
  byCity: Map<string, SocialPlaceWithLinks[]>;
  indexableByCity: Map<string, SocialPlaceWithLinks[]>;
  bySlug: Map<string, SocialPlaceWithLinks>;
} {
  if (
    !cachedPlacesWithLinks ||
    !cachedEligiblePlaces ||
    !cachedIndexablePlaces ||
    !cachedPlacesByCity ||
    !cachedIndexableByCity ||
    !cachedPlacesBySlug
  ) {
    const all = joinPlacesWithLinks(getSocialPlacePack());
    const eligible: SocialPlaceWithLinks[] = [];
    const indexable: SocialPlaceWithLinks[] = [];
    const byCity = new Map<string, SocialPlaceWithLinks[]>();
    const indexableByCity = new Map<string, SocialPlaceWithLinks[]>();
    const bySlug = new Map<string, SocialPlaceWithLinks>();
    for (const place of all) {
      if (isVerifiedPlaceEligible(place)) {
        eligible.push(place);
        bySlug.set(place.savvy_place_id, place);
        if (isVerifiedPlaceIndexable(place)) {
          indexable.push(place);
          let idxBucket = indexableByCity.get(place.city);
          if (!idxBucket) {
            idxBucket = [];
            indexableByCity.set(place.city, idxBucket);
          }
          idxBucket.push(place);
        }
      }
      let bucket = byCity.get(place.city);
      if (!bucket) {
        bucket = [];
        byCity.set(place.city, bucket);
      }
      bucket.push(place);
    }
    cachedPlacesWithLinks = all;
    cachedEligiblePlaces = eligible;
    cachedIndexablePlaces = indexable;
    cachedPlacesByCity = byCity;
    cachedIndexableByCity = indexableByCity;
    cachedPlacesBySlug = bySlug;
  }
  return {
    all: cachedPlacesWithLinks,
    eligible: cachedEligiblePlaces,
    indexable: cachedIndexablePlaces,
    byCity: cachedPlacesByCity,
    indexableByCity: cachedIndexableByCity,
    bySlug: cachedPlacesBySlug,
  };
}

/**
 * Tier-1 / Tier-2 verified-only place lookup by slug (`savvy_place_id`).
 * O(1) pre-validated Map lookup; strictly never falls back to Tier-3 `places-directory.public.json.gz`.
 */
export function getVerifiedSocialPlaceBySlug(slug: string): SocialPlaceWithLinks | null {
  if (!isValidPlaceSlug(slug)) return null;
  return ensurePlaceIndexes().bySlug.get(slug) ?? null;
}

export function getVerifiedEligibleSocialPlaces(): SocialPlaceWithLinks[] {
  return ensurePlaceIndexes().eligible;
}

export function getIndexableVerifiedSocialPlaces(): SocialPlaceWithLinks[] {
  return ensurePlaceIndexes().indexable;
}

export function getTopVerifiedSocialPlacesForStaticGen(
  limit = PLACE_STATIC_LIMIT,
): SocialPlaceWithLinks[] {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : PLACE_STATIC_LIMIT;
  if (!cachedRankedPlaces) {
    const { indexable, eligible } = ensurePlaceIndexes();
    const source = indexable.length >= safeLimit ? indexable : eligible;
    cachedRankedPlaces = rankPlacesForStaticGen(source, source.length);
  }
  return cachedRankedPlaces.slice(0, safeLimit);
}

/**
 * Deterministic ring/stride neighbor linker across indexed places in the same city.
 * Guarantees strong connectivity (0% crawl orphans among indexed /place/* pages)
 * while keeping crawl depth shallow via forward/backward strides and district affinity.
 */
export function getRelatedVerifiedPlacesInCity(
  place: SocialPlaceWithLinks,
  limit = 6,
): SocialPlaceWithLinks[] {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 6;
  const { byCity, indexableByCity, bySlug } = ensurePlaceIndexes();
  const indexedPool = indexableByCity.get(place.city) ?? [];
  const cityPlaces = byCity.get(place.city) ?? [];
  const pool =
    indexedPool.length > 1 || (indexedPool.length === 1 && indexedPool[0].savvy_place_id !== place.savvy_place_id)
      ? indexedPool
      : cityPlaces.filter((c) => bySlug.has(c.savvy_place_id));

  const n = pool.length;
  if (n === 0) return [];

  const picked: SocialPlaceWithLinks[] = [];
  const seen = new Set<string>([place.savvy_place_id]);
  const addCandidate = (cand: SocialPlaceWithLinks | undefined) => {
    if (!cand || seen.has(cand.savvy_place_id)) return;
    seen.add(cand.savvy_place_id);
    picked.push(cand);
  };

  const idx = pool.findIndex((c) => c.savvy_place_id === place.savvy_place_id);
  if (idx >= 0) {
    // Always include immediate ring neighbors (+1, -1) first so the directed city graph
    // is strongly connected from any single /explore/[city] seed, plus logarithmic chords.
    const offsets = [1, -1, 2, 5, 11, -3];
    for (const offset of offsets) {
      if (picked.length >= safeLimit) break;
      const targetIdx = ((idx + offset) % n + n) % n;
      addCandidate(pool[targetIdx]);
    }
  } else {
    // Non-indexed (thin) place: point into the indexed consensus pool at a deterministic offset
    // so link equity flows into the indexed ring.
    const rawIdx = cityPlaces.findIndex((c) => c.savvy_place_id === place.savvy_place_id);
    const start = rawIdx >= 0 ? rawIdx % n : 0;
    const targetDistrict = place.district?.trim().toLowerCase() ?? "";
    if (targetDistrict) {
      for (let step = 0; step < n && picked.length < Math.min(2, safeLimit); step += 1) {
        const cand = pool[(start + step) % n];
        if (cand.district?.trim().toLowerCase() === targetDistrict) {
          addCandidate(cand);
        }
      }
    }
    for (let step = 0; step < n && picked.length < safeLimit; step += 1) {
      addCandidate(pool[(start + step) % n]);
    }
  }

  // Fill any remaining slots if n <= offsets coverage
  for (let i = 0; i < n && picked.length < safeLimit; i += 1) {
    addCandidate(pool[(Math.max(idx, 0) + i + 1) % n]);
  }

  return picked;
}

export function getVerifiedSocialPlaces(filters?: {
  city?: string;
  creator?: string;
}): SocialPlaceWithLinks[] {
  const { all, byCity } = ensurePlaceIndexes();
  const city = filters?.city ? normalizeExploreCitySlug(filters.city) : "";
  let result = city && city !== "all" ? (byCity.get(city) ?? []) : all;
  const creator = filters?.creator?.trim().toLowerCase();
  if (creator && creator !== "all") {
    const bare = creator.replace(/^@/, "").replace(/_+$/, "");
    result = result.filter((place) =>
      place.links.some((link) => {
        const handleBare = link.creator_handle.toLowerCase().replace(/^@/, "").replace(/_+$/, "");
        const idBare = link.creator_id.toLowerCase().replace(/^@/, "").replace(/_+$/, "");
        return handleBare === bare || idBare === bare;
      }),
    );
  }
  return result;
}

export function getInitialFeaturedSocialPlaces(limit = 28): SocialPlaceWithLinks[] {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 28;
  const { all, byCity } = ensurePlaceIndexes();
  if (all.length <= safeLimit) return all;

  const picked = new Map<string, SocialPlaceWithLinks>();
  // 1. Prioritize multi-creator consensus places first (bounded by safeLimit).
  for (const place of all) {
    if (picked.size >= Math.min(safeLimit, 14)) break;
    if (place.unbiased_consensus.creator_count > 1) {
      picked.set(place.savvy_place_id, place);
    }
  }
  // 2. Ensure flagship Mainland China, Taiwan, APAC/AU & US hubs have SSR representation in O(1).
  for (const city of [
    "shanghai",
    "beijing",
    "shenzhen",
    "chengdu",
    "guangzhou",
    "taipei",
    "tainan",
    "tokyo",
    "osaka",
    "seoul",
    "hong_kong",
    "sydney",
    "new_york",
    "los_angeles",
    "san_francisco",
    "keelung",
    "yilan",
    "taoyuan",
  ]) {
    if (picked.size >= safeLimit) break;
    const list = byCity.get(city);
    if (!list) continue;
    const candidate = list.find((p) => !picked.has(p.savvy_place_id));
    if (candidate) picked.set(candidate.savvy_place_id, candidate);
  }
  // 3. Ensure @zeke_6973 and other external creators remain well-represented within safeLimit.
  for (const place of all) {
    if (picked.size >= safeLimit) break;
    if (place.links.some((link) => link.ownership !== "owned") && !picked.has(place.savvy_place_id)) {
      picked.set(place.savvy_place_id, place);
    }
  }
  // 4. Fill remaining slots by default ranking.
  for (const place of all) {
    if (picked.size >= safeLimit) break;
    if (!picked.has(place.savvy_place_id)) {
      picked.set(place.savvy_place_id, place);
    }
  }
  return [...picked.values()];
}

function computeAllCreators(pack: SocialPlacePackPublic): CreatorProfilePublic[] {
  const counts = new Map<string, number>();
  for (const link of pack.social_links) {
    counts.set(link.creator_handle, (counts.get(link.creator_handle) ?? 0) + 1);
  }
  return pack.creators
    .filter((creator) => (counts.get(creator.creator_handle) ?? 0) > 0)
    .sort((a, b) => (counts.get(b.creator_handle) ?? 0) - (counts.get(a.creator_handle) ?? 0));
}

export function getSocialCreators(limit?: number): CreatorProfilePublic[] {
  if (typeof limit === "number" && Number.isFinite(limit) && limit >= 0) {
    const n = Math.floor(limit);
    if (n === 0) return [];
    const summaryCreators = getSocialPlaceSummary().top_creators;
    if (n <= summaryCreators.length) {
      return summaryCreators.slice(0, n);
    }
  }
  if (!cachedCreators) {
    cachedCreators = computeAllCreators(getSocialPlacePack());
  }
  return typeof limit === "number" && Number.isFinite(limit) && limit >= 0
    ? cachedCreators.slice(0, Math.floor(limit))
    : cachedCreators;
}

export function getSocialCities(): CityFacet[] {
  if (!cachedCities) {
    cachedCities = getSocialPlaceSummary().city_facets;
    cachedCityById = new Map(cachedCities.map((city) => [city.id, city]));
  }
  return cachedCities;
}

export function getSocialCityById(city: string): CityFacet | null {
  if (!cachedCityById) {
    getSocialCities();
  }
  const slug = normalizeExploreCitySlug(city);
  if (typeof slug !== "string" || !slug) return null;
  return cachedCityById?.get(slug) ?? null;
}

export function findSocialPlaceForMetroShop(
  city: string,
  shop: string | ShopIdentityInput | null | undefined,
): SocialPlaceWithLinks | null {
  if (!shop) return null;
  const candidates = getVerifiedSocialPlaces({ city });
  return matchSocialPlaceForShop(candidates, shop);
}
