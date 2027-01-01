export type RegionJurisdiction = "CN_MAINLAND" | "TW" | "HK_MO" | "GLOBAL";

export type PlaceCategory =
  | "restaurant"
  | "cafe"
  | "dessert"
  | "bar"
  | "night_market"
  | "attraction"
  | "hotel"
  | "shopping"
  | "street_walk"
  | "other";

export type CoordPrecision =
  | "rooftop"
  | "street"
  | "station_anchor"
  | "city_centroid";

export type SocialPlatform =
  | "threads"
  | "instagram"
  | "youtube"
  | "xiaohongshu"
  | "douyin"
  | "tiktok"
  | "reddit"
  | "blog"
  | "other";

export type SocialOwnership = "owned" | "external_public" | "external_viral";
export type VerifiedTrustTier = "verified_creator" | "verified_viral";
export type SocialRelation = "same_place" | "mentions_place";

export type PaymentSupportMethod =
  | "alipay_foreign_card"
  | "wechat_pay_foreign_card"
  | "cash_cny"
  | "unionpay"
  | "visa_mastercard"
  | "unknown";

export type OrderingMode =
  | "wechat_mini_program"
  | "alipay_mini_program"
  | "qr_table_order"
  | "counter_verbal"
  | "paper_menu"
  | "unknown";

export type BookingFriction =
  | "walk_in_ok"
  | "queue_number_on_site"
  | "wechat_queue_needed"
  | "china_phone_required"
  | "passport_online_booking"
  | "unknown";

export interface Coordinate {
  lat: number;
  lng: number;
}

export interface InboundChinaKit {
  zh_taxi_card: string;
  nearest_metro_exit: string;
  payment_support: PaymentSupportMethod[];
  ordering_mode: OrderingMode;
  booking_friction: BookingFriction;
  amap_map_url: string | null;
}

export interface AntiAdBadge {
  zero_paid_ads: boolean;
  label_zh: string;
  label_en: string;
  quarantined_count: number;
  verified_source_count: number;
}

export interface MustOrderDish {
  en: string;
  local: string;
}

export interface UnbiasedConsensusData {
  summary: string;
  summary_en?: string | null;
  highlights: string[];
  highlights_en?: string[];
  caveats: string[];
  caveats_en?: string[];
  must_order?: MustOrderDish[];
  anti_ad_badge: AntiAdBadge;
  source_count: number;
  creator_count: number;
  platform_breakdown: Partial<Record<SocialPlatform, number>>;
  freshness_updated_at: string;
  freshness_score: number;
}

export interface CoverImage {
  url: string;
  source: "savvy_owned" | "wikimedia_commons";
  license: string | null;
  attribution: string | null;
}

export interface PlaceInfo {
  opening_hours: string | null;
  phone: string | null;
  website: string | null;
  official_socials: string[];
}

export interface CanonicalPlacePublic {
  savvy_place_id: string;
  canonical_name: string;
  localized_names: {
    zh_hant: string | null;
    zh_hans: string | null;
    en: string | null;
  };
  aliases: string[];
  category: PlaceCategory;
  amap_type_code: string | null;
  city: string;
  district: string | null;
  address: string | null;
  nearest_transit: string | null;
  region_jurisdiction: RegionJurisdiction;
  canonical_wgs84: Coordinate;
  display_gcj02: Coordinate | null;
  coord_precision: CoordPrecision;
  external_refs: {
    amap_id: string | null;
    apple_muid: string | null;
    overture_id: string | null;
    osm_id: string | null;
  };
  inbound_china_kit: InboundChinaKit | null;
  cover_image?: CoverImage | null;
  place_info?: PlaceInfo | null;
  unbiased_consensus: UnbiasedConsensusData;
  pack_version: string;
  updated_at: string;
}

export interface PlaceSocialLinkPublic {
  link_id: string;
  savvy_place_id: string;
  canonical_url: string;
  platform: SocialPlatform;
  creator_id: string;
  creator_handle: string;
  creator_display_name: string | null;
  ownership: SocialOwnership;
  trust_tier: VerifiedTrustTier;
  relation: SocialRelation;
  anti_shill_flags: never[];
  virality_signals: {
    likes: number | null;
    replies: number | null;
    reposts: number | null;
    views: number | null;
    saves: number | null;
    engagement_score: number | null;
    is_viral_threshold_met: boolean;
  };
  evidence_quote: string;
  extracted_facts?: {
    signature_items: string[];
    price_note: string | null;
    hours_note: string | null;
    transit_note: string | null;
    caveat_notes: string[];
  };
  source_title: string | null;
  published_at: string;
  freshness_weight: number;
  attribution_required: boolean;
  media_rehosted: boolean;
}

export interface CreatorProfilePublic {
  creator_id: string;
  creator_handle: string;
  display_name: string;
  ownership: SocialOwnership;
  default_trust_tier: VerifiedTrustTier;
  platforms: string[];
  profile_urls: Record<string, string>;
  cities: string[];
}

export interface SocialPlacePackPublic {
  schema_version: string;
  pack_version: string;
  generated_at: string;
  policy: {
    zero_paid_ads: true;
    quarantine_excluded_from_public: true;
    external_copyright_mode: "facts_and_attribution_only";
    non_mainland_gcj02_strictly_null: true;
  };
  creators: CreatorProfilePublic[];
  summary: {
    total_places: number;
    places_by_jurisdiction: Record<string, number>;
    places_by_city: Record<string, number>;
    total_verified_links: number;
    total_quarantined_links: number;
    creators_indexed: number;
  };
  places: CanonicalPlacePublic[];
  social_links: PlaceSocialLinkPublic[];
}

export interface ShopIdentityInput {
  name?: string | null;
  address?: string | null;
  savvy_place_id?: string | null;
}

export function safeTruncate(value: string, maxLen: number, suffix?: string): string;
export function isDisallowedAiBotHandle(value: unknown): boolean;
export function isVerifiedSourcePermalink(value: unknown, platform?: string): boolean;
export function isVerifiedPublicLink(link: unknown): boolean;
export function resolvePublicSourceHref(
  canonicalUrl: string | null | undefined,
  savvyPlaceId?: string | null,
  currentPlaceId?: string | null,
): string | null;
export function sanitizeSocialPlacePack(raw: unknown): SocialPlacePackPublic;
export function matchSocialPlaceForShop<T extends CanonicalPlacePublic>(
  candidates: readonly T[],
  shopInput: string | ShopIdentityInput | null | undefined,
): T | null;
export function buildPlaceSearchHaystack(
  place: CanonicalPlacePublic & { links?: readonly PlaceSocialLinkPublic[] },
): string;
export function mergeSocialPlacesList<
  T extends CanonicalPlacePublic & { links: readonly PlaceSocialLinkPublic[] },
>(prev: readonly T[], incoming: readonly T[], overwrite?: boolean): T[];
export function resolveCreatorParam(
  creatorParam: string | null | undefined,
  creatorDirectory: readonly CreatorProfilePublic[],
): string | null;

export interface CreatorCitiesEntry {
  h: string;
  c: string[];
}

export type CreatorCitiesIndex = Record<string, CreatorCitiesEntry>;

export interface ResolvedCreatorCitiesEntry {
  handle: string;
  cities: string[];
}

export function buildCreatorCitiesIndex(
  joinedPlaces: readonly (CanonicalPlacePublic & {
    links?: readonly PlaceSocialLinkPublic[];
  })[],
): CreatorCitiesIndex;

export function resolveCreatorCitiesEntry(
  creatorParam: string | null | undefined,
  creatorCitiesIndex: CreatorCitiesIndex | null | undefined,
): ResolvedCreatorCitiesEntry | null;
export interface PlaceSearchIndex {
  haystacks: string[];
  byCity: Map<string, number[]>;
}

export function buildPlaceSearchIndex(
  places: readonly (CanonicalPlacePublic & { links?: readonly PlaceSocialLinkPublic[] })[],
): PlaceSearchIndex;
export function filterSocialPlaces<
  T extends CanonicalPlacePublic & { links: readonly PlaceSocialLinkPublic[] },
>(
  places: readonly T[],
  filters?: {
    city?: string;
    creator?: string;
    onlyChinaKit?: boolean;
    query?: string;
  },
  searchIndex?: PlaceSearchIndex | null,
): T[];
