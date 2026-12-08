import { getExploreCityLabel } from "./explore-cities.mjs";
import type {
  CanonicalPlacePublic,
  CreatorProfilePublic,
  PlaceSocialLinkPublic,
  SocialPlacePackPublic,
} from "./social-places-filter.mjs";

export type {
  AntiAdBadge,
  BookingFriction,
  CanonicalPlacePublic,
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
  regionId: string;
  countryCode: string;
}

export interface SocialPlaceSummaryPublic {
  generated_at: string;
  summary: SocialPlacePackPublic["summary"];
  city_facets: CityFacet[];
  top_creators: CreatorProfilePublic[];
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

export function getCityDisplayLabel(city: string): { zh: string; en: string } {
  return getExploreCityLabel(city);
}

export function buildAppleMapsLink(place: CanonicalPlacePublic): string {
  const query = [place.canonical_name, place.address ?? place.district ?? place.city]
    .filter(Boolean)
    .join(" ");
  const lat = place.canonical_wgs84?.lat;
  const lng = place.canonical_wgs84?.lng;
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://maps.apple.com/?q=${encodeURIComponent(query)}&ll=${lat},${lng}`;
  }
  return `https://maps.apple.com/?q=${encodeURIComponent(query)}`;
}

/**
 * Fast-path hydrator for build-time pre-sanitized, pre-joined slim per-city JSON shards.
 * Re-attaches omitted constant fields (`anti_shill_flags: []`, `savvy_place_id`) in O(N)
 * without re-running URL parsing or regex sanitization on the browser main thread.
 */
export function hydrateCityShardPlaces(rawPlaces: unknown): SocialPlaceWithLinks[] {
  if (!Array.isArray(rawPlaces) || rawPlaces.length === 0) return [];
  const out: SocialPlaceWithLinks[] = [];
  for (let i = 0; i < rawPlaces.length; i++) {
    const raw = rawPlaces[i];
    if (!raw || typeof raw !== "object") continue;
    const place = raw as SocialPlaceWithLinks;
    if (typeof place.savvy_place_id !== "string" || !place.savvy_place_id) continue;
    const rawLinks = Array.isArray(place.links) ? place.links : [];
    if (rawLinks.length === 0) continue;
    const links: PlaceSocialLinkPublic[] = new Array(rawLinks.length);
    for (let j = 0; j < rawLinks.length; j++) {
      const link = rawLinks[j] as PlaceSocialLinkPublic;
      links[j] = {
        ...link,
        savvy_place_id: link.savvy_place_id || place.savvy_place_id,
        anti_shill_flags: Array.isArray(link.anti_shill_flags) ? link.anti_shill_flags : [],
      };
    }
    out.push({
      ...place,
      links,
    });
  }
  return out;
}
