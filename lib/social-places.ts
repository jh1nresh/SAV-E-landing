import rawPack from "./social-places.public.json";
import {
  matchSocialPlaceForShop,
  sanitizeSocialPlacePack,
  type CanonicalPlacePublic,
  type CreatorProfilePublic,
  type PlaceSocialLinkPublic,
  type ShopIdentityInput,
  type SocialPlacePackPublic,
} from "./social-places-filter.mjs";

export type {
  AntiAdBadge,
  BookingFriction,
  CanonicalPlacePublic,
  CoordPrecision,
  Coordinate,
  CreatorProfilePublic,
  InboundChinaKit,
  OrderingMode,
  PaymentSupportMethod,
  PlaceCategory,
  PlaceSocialLinkPublic,
  RegionJurisdiction,
  SocialOwnership,
  SocialPlacePackPublic,
  SocialPlatform,
  SocialRelation,
  UnbiasedConsensusData,
  VerifiedTrustTier,
} from "./social-places-filter.mjs";

export interface SocialPlaceWithLinks extends CanonicalPlacePublic {
  links: PlaceSocialLinkPublic[];
}

export interface CityFacet {
  id: string;
  labelZh: string;
  labelEn: string;
  count: number;
  isMainland: boolean;
}

const CITY_LABELS: Record<string, { zh: string; en: string }> = {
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
  tokyo: { zh: "東京", en: "Tokyo" },
  hongkong: { zh: "香港", en: "Hong Kong" },
};

const PRIORITY_CITY_ORDER = [
  "taipei",
  "new_taipei",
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
  "tainan",
  "taichung",
  "kaohsiung",
  "chiayi",
  "keelung",
  "yilan",
  "taoyuan",
  "hsinchu",
  "miaoli",
  "changhua",
  "nantou",
  "yunlin",
  "pingtung",
  "hualien",
  "taitung",
  "penghu",
  "kinmen",
  "lienchiang",
];

let cachedPack: SocialPlacePackPublic | null = null;
let cachedPlacesWithLinks: SocialPlaceWithLinks[] | null = null;
let cachedPlacesByCity: Map<string, SocialPlaceWithLinks[]> | null = null;
let cachedCities: CityFacet[] | null = null;
let cachedCreators: CreatorProfilePublic[] | null = null;

export function getSocialPlacePack(): SocialPlacePackPublic {
  if (!cachedPack) {
    cachedPack = sanitizeSocialPlacePack(rawPack);
  }
  return cachedPack;
}

export function joinPlacesWithLinks(
  pack: SocialPlacePackPublic,
): SocialPlaceWithLinks[] {
  const linksByPlace = new Map<string, PlaceSocialLinkPublic[]>();
  for (const link of pack.social_links) {
    let bucket = linksByPlace.get(link.savvy_place_id);
    if (!bucket) {
      bucket = [];
      linksByPlace.set(link.savvy_place_id, bucket);
    }
    bucket.push(link);
  }
  const decorated: Array<{
    place: SocialPlaceWithLinks;
    hasExternal: number;
    isRooftop: number;
  }> = [];
  for (const place of pack.places) {
    const links = linksByPlace.get(place.savvy_place_id);
    if (!links || links.length === 0) continue;
    let hasExternal = 0;
    for (const l of links) {
      if (l.ownership !== "owned") {
        hasExternal = 1;
        break;
      }
    }
    decorated.push({
      place: { ...place, links },
      hasExternal,
      isRooftop: place.coord_precision === "rooftop" ? 1 : 0,
    });
  }
  decorated.sort((a, b) => {
    const byCreators =
      b.place.unbiased_consensus.creator_count -
      a.place.unbiased_consensus.creator_count;
    if (byCreators !== 0) return byCreators;
    const bySources =
      b.place.unbiased_consensus.source_count -
      a.place.unbiased_consensus.source_count;
    if (bySources !== 0) return bySources;
    if (b.hasExternal !== a.hasExternal) return b.hasExternal - a.hasExternal;
    if (b.isRooftop !== a.isRooftop) return b.isRooftop - a.isRooftop;
    const ua = a.place.updated_at;
    const ub = b.place.updated_at;
    return ua < ub ? 1 : ua > ub ? -1 : 0;
  });
  return decorated.map((d) => d.place);
}

function ensurePlaceIndexes(): {
  all: SocialPlaceWithLinks[];
  byCity: Map<string, SocialPlaceWithLinks[]>;
} {
  if (!cachedPlacesWithLinks || !cachedPlacesByCity) {
    const all = joinPlacesWithLinks(getSocialPlacePack());
    const byCity = new Map<string, SocialPlaceWithLinks[]>();
    for (const place of all) {
      let bucket = byCity.get(place.city);
      if (!bucket) {
        bucket = [];
        byCity.set(place.city, bucket);
      }
      bucket.push(place);
    }
    cachedPlacesWithLinks = all;
    cachedPlacesByCity = byCity;
  }
  return { all: cachedPlacesWithLinks, byCity: cachedPlacesByCity };
}

export function getVerifiedSocialPlaces(filters?: {
  city?: string;
  creator?: string;
}): SocialPlaceWithLinks[] {
  const { all, byCity } = ensurePlaceIndexes();
  const city = filters?.city?.trim().toLowerCase();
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
  const { all, byCity } = ensurePlaceIndexes();
  if (all.length <= limit) return all;

  const picked = new Map<string, SocialPlaceWithLinks>();
  // 1. Prioritize multi-creator consensus places first (bounded by limit).
  for (const place of all) {
    if (picked.size >= Math.min(limit, 14)) break;
    if (place.unbiased_consensus.creator_count > 1) {
      picked.set(place.savvy_place_id, place);
    }
  }
  // 2. Ensure every Mainland China & key Taiwan city has at least 1 SSR card in O(1) per city.
  for (const city of ["shanghai", "beijing", "shenzhen", "chengdu", "guangzhou", "taipei", "tainan", "keelung", "yilan", "taoyuan"]) {
    if (picked.size >= limit) break;
    const list = byCity.get(city);
    if (!list) continue;
    const candidate = list.find((p) => !picked.has(p.savvy_place_id));
    if (candidate) picked.set(candidate.savvy_place_id, candidate);
  }
  // 3. Ensure @zeke_6973 and other external creators remain well-represented within limit.
  for (const place of all) {
    if (picked.size >= limit) break;
    if (place.links.some((link) => link.ownership !== "owned") && !picked.has(place.savvy_place_id)) {
      picked.set(place.savvy_place_id, place);
    }
  }
  // 4. Fill remaining slots by default ranking.
  for (const place of all) {
    if (picked.size >= limit) break;
    if (!picked.has(place.savvy_place_id)) {
      picked.set(place.savvy_place_id, place);
    }
  }
  return [...picked.values()];
}

export function getSocialCreators(limit?: number): CreatorProfilePublic[] {
  if (!cachedCreators) {
    const pack = getSocialPlacePack();
    const counts = new Map<string, number>();
    for (const link of pack.social_links) {
      counts.set(link.creator_handle, (counts.get(link.creator_handle) ?? 0) + 1);
    }
    cachedCreators = pack.creators
      .filter((creator) => (counts.get(creator.creator_handle) ?? 0) > 0)
      .sort((a, b) => (counts.get(b.creator_handle) ?? 0) - (counts.get(a.creator_handle) ?? 0));
  }
  return typeof limit === "number" ? cachedCreators.slice(0, limit) : cachedCreators;
}

export function getCityDisplayLabel(city: string): { zh: string; en: string } {
  const key = city.toLowerCase();
  return CITY_LABELS[key] ?? { zh: city, en: city.charAt(0).toUpperCase() + city.slice(1) };
}

export function getSocialCities(): CityFacet[] {
  if (!cachedCities) {
    const { byCity } = ensurePlaceIndexes();
    cachedCities = [...byCity.entries()]
      .map(([id, list]) => {
        const labels = getCityDisplayLabel(id);
        let mainlandCount = 0;
        for (const p of list) {
          if (p.region_jurisdiction === "CN_MAINLAND") mainlandCount += 1;
        }
        return {
          id,
          labelZh: labels.zh,
          labelEn: labels.en,
          count: list.length,
          isMainland: mainlandCount > 0 && mainlandCount >= list.length / 2,
        };
      })
      .sort((a, b) => {
        const idxA = PRIORITY_CITY_ORDER.indexOf(a.id);
        const idxB = PRIORITY_CITY_ORDER.indexOf(b.id);
        if (idxA !== -1 || idxB !== -1) {
          if (idxA === -1) return 1;
          if (idxB === -1) return -1;
          return idxA - idxB;
        }
        return b.count - a.count;
      });
  }
  return cachedCities;
}

export function findSocialPlaceForMetroShop(
  city: string,
  shop: string | ShopIdentityInput | null | undefined,
): SocialPlaceWithLinks | null {
  if (!shop) return null;
  const candidates = getVerifiedSocialPlaces({ city });
  return matchSocialPlaceForShop(candidates, shop);
}

export function buildAppleMapsLink(place: CanonicalPlacePublic): string {
  const query = [place.canonical_name, place.address ?? place.district ?? place.city]
    .filter(Boolean)
    .join(" ");
  return `https://maps.apple.com/?q=${encodeURIComponent(query)}&ll=${place.canonical_wgs84.lat},${place.canonical_wgs84.lng}`;
}
