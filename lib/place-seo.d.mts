import type {
  CityFacet,
  MustOrderDish,
  PlaceSocialLinkPublic,
  SocialPlaceWithLinks,
} from "./social-places";
import type { ExploreFaqItem } from "./explore-seo.mjs";
import type { PlaceTransitResolution } from "./place-transit.mjs";

export const PLACE_STATIC_LIMIT: number;
export const PLACE_SLUG_RE: RegExp;
export const GSC_INDEXABLE_PLACE_WHITELIST: Set<string>;

export interface PlacePageMeta {
  title: string;
  description: string;
  canonicalPath: string;
  canonicalUrl: string;
  displayName: string;
  englishName: string | null;
  hasDistinctEnglishName: boolean;
  bilingualName: string;
  categoryLabelEn: string;
  categoryLabelZh: string;
  regionId: string;
  countryCode: string;
  countryNameEn: string;
  countryNameZh: string;
  isMainland: boolean;
}

export function isValidPlaceSlug(slug: unknown): slug is string;

export function isSafeExternalUrl(url: unknown): url is string;

export function isSafeImageUrl(url: unknown): url is string;

export function formatOfficialSocialLabel(url: string): string;

export function normalizeZhHantPlaceCopy(value: unknown): string;

export function cleanPlaceSourceQuote(quote: unknown, lang?: string): string;

export function formatSchemaOpeningHours(
  rawHours: unknown,
): string | string[] | null;

export function getVerifiedPlaceLinks(
  place: SocialPlaceWithLinks | null | undefined,
): PlaceSocialLinkPublic[];

export function isVerifiedPlaceEligible(
  place: SocialPlaceWithLinks | null | undefined,
): place is SocialPlaceWithLinks;

export function isVerifiedPlaceIndexable(
  place: SocialPlaceWithLinks | null | undefined,
): place is SocialPlaceWithLinks;

export function resolvePlaceCityFacet(
  place: SocialPlaceWithLinks,
  existingCityFacet: CityFacet | null,
): CityFacet;

export function scorePlaceSignal(place: SocialPlaceWithLinks): number;

export function rankPlacesForStaticGen(
  places: readonly SocialPlaceWithLinks[],
  limit?: number,
): SocialPlaceWithLinks[];

export interface PlaceStructuredFacts {
  openingHours: string | null;
  priceNote: string | null;
  transitInfo: PlaceTransitResolution;
  mustOrder: MustOrderDish[];
  specificRecommendation: string | null;
  phone: string | null;
  updatedDate: string | null;
  hasGenericZhSummary: boolean;
}

export interface LocalizedPlaceSeo {
  title: string;
  description: string;
  zhLead: string | null;
  reference?: { href: string; label: string };
}

export function resolveVerifiedPlaceTransit(
  place: SocialPlaceWithLinks | null | undefined,
): PlaceTransitResolution;

export function formatPlaceDistanceLabel(
  placeA: Pick<SocialPlaceWithLinks, "canonical_wgs84"> | null | undefined,
  placeB: Pick<SocialPlaceWithLinks, "canonical_wgs84"> | null | undefined,
  lang?: string,
): string | null;

export function extractPlaceStructuredFacts(
  place: SocialPlaceWithLinks,
  generatedAt?: string,
): PlaceStructuredFacts;

export function buildLocalizedPlaceSeo(input: {
  place: SocialPlaceWithLinks;
  city: CityFacet;
  meta: PlacePageMeta;
  lang?: string;
  facts?: PlaceStructuredFacts;
}): LocalizedPlaceSeo;

export function cleanPlaceHighlights(
  place: SocialPlaceWithLinks,
  maxItems?: number,
  lang?: string,
): string[];

export function cleanPlaceCaveats(
  place: SocialPlaceWithLinks,
  maxItems?: number,
  lang?: string,
): string[];

export function buildPlaceMeta(input: {
  origin: string;
  place: SocialPlaceWithLinks;
  city: CityFacet;
}): PlacePageMeta;

export function buildPlaceFaq(input: {
  place: SocialPlaceWithLinks;
  city: CityFacet;
  meta: PlacePageMeta;
  highlights: readonly string[];
  caveats: readonly string[];
  lang?: string;
}): ExploreFaqItem[];

export function buildPlaceSchema(input: {
  origin: string;
  place: SocialPlaceWithLinks;
  city: CityFacet;
  meta: PlacePageMeta;
  faqs: readonly ExploreFaqItem[];
  generatedAt: string;
  lang?: string;
}): Record<string, unknown>;

export function buildPlaceMarkdown(input: {
  origin: string;
  place: SocialPlaceWithLinks;
  city: CityFacet;
  meta: PlacePageMeta;
  faqs: readonly ExploreFaqItem[];
  highlights: readonly string[];
  caveats: readonly string[];
  generatedAt: string;
  resourcesBlock?: string;
}): string;
