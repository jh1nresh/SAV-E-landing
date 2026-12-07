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
    const bucket = linksByPlace.get(link.savvy_place_id) ?? [];
    bucket.push(link);
    linksByPlace.set(link.savvy_place_id, bucket);
  }
  return pack.places
    .map((place) => ({
      ...place,
      links: linksByPlace.get(place.savvy_place_id) ?? [],
    }))
    .filter((place) => place.links.length > 0)
    .sort((a, b) => {
      const byCreators = b.unbiased_consensus.creator_count - a.unbiased_consensus.creator_count;
      if (byCreators !== 0) return byCreators;
      const bySources = b.unbiased_consensus.source_count - a.unbiased_consensus.source_count;
      if (bySources !== 0) return bySources;
      const aExternal = a.links.some((l) => l.ownership !== "owned") ? 1 : 0;
      const bExternal = b.links.some((l) => l.ownership !== "owned") ? 1 : 0;
      if (bExternal !== aExternal) return bExternal - aExternal;
      const aRooftop = a.coord_precision === "rooftop" ? 1 : 0;
      const bRooftop = b.coord_precision === "rooftop" ? 1 : 0;
      if (bRooftop !== aRooftop) return bRooftop - aRooftop;
      return b.updated_at.localeCompare(a.updated_at);
    });
}

export function getVerifiedSocialPlaces(filters?: {
  city?: string;
  creator?: string;
}): SocialPlaceWithLinks[] {
  if (!cachedPlacesWithLinks) {
    cachedPlacesWithLinks = joinPlacesWithLinks(getSocialPlacePack());
  }

  let result = cachedPlacesWithLinks;
  const city = filters?.city?.trim().toLowerCase();
  if (city && city !== "all") {
    result = result.filter((place) => place.city === city);
  }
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
  const all = getVerifiedSocialPlaces();
  if (all.length <= limit) return all;

  const picked = new Map<string, SocialPlaceWithLinks>();
  // 1. Prioritize multi-creator consensus places first (bounded by limit).
  for (const place of all) {
    if (picked.size >= Math.min(limit, 14)) break;
    if (place.unbiased_consensus.creator_count > 1) {
      picked.set(place.savvy_place_id, place);
    }
  }
  // 2. Ensure every Mainland China & newly added Taiwan city has at least 1 SSR card.
  for (const city of ["shanghai", "beijing", "shenzhen", "chengdu", "guangzhou", "taipei", "tainan", "keelung", "yilan", "taoyuan"]) {
    if (picked.size >= limit) break;
    const candidate = all.find((p) => p.city === city && !picked.has(p.savvy_place_id));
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
  const pack = getSocialPlacePack();
  const counts = new Map<string, number>();
  for (const link of pack.social_links) {
    counts.set(link.creator_handle, (counts.get(link.creator_handle) ?? 0) + 1);
  }
  const active = pack.creators
    .filter((creator) => (counts.get(creator.creator_handle) ?? 0) > 0)
    .sort((a, b) => (counts.get(b.creator_handle) ?? 0) - (counts.get(a.creator_handle) ?? 0));
  return typeof limit === "number" ? active.slice(0, limit) : active;
}

export function getCityDisplayLabel(city: string): { zh: string; en: string } {
  const key = city.toLowerCase();
  return CITY_LABELS[key] ?? { zh: city, en: city.charAt(0).toUpperCase() + city.slice(1) };
}

export function getSocialCities(): CityFacet[] {
  const places = getVerifiedSocialPlaces();
  const counts = new Map<string, number>();
  for (const place of places) {
    counts.set(place.city, (counts.get(place.city) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([id, count]) => {
      const labels = getCityDisplayLabel(id);
      return { id, labelZh: labels.zh, labelEn: labels.en, count };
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
