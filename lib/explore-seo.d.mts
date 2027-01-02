import type {
  CityFacet,
  InboundChinaKit,
  PlaceCategory,
  SocialPlacePackPublic,
  SocialPlaceWithLinks,
} from "./social-places";

export const CITY_HUB_SSR_LIMIT: number;

export const EXPLORE_CATEGORY_LABELS: Record<
  PlaceCategory,
  { zh: string; zhHans: string; en: string; ja: string; ko: string }
>;

export const EXPLORE_PRECISION_LABELS: Record<
  string,
  { zh: string; zhHans: string; en: string; ja: string; ko: string }
>;

export interface CityHubDishHighlight {
  en: string;
  local: string;
  placeName: string;
}

export interface CityHubStats {
  totalPlaces: number;
  verifiedLinks: number;
  uniqueCreators: number;
  quarantinedLinks: number;
  withEnglishConsensus: number;
  withMustOrder: number;
  withChinaKit: number;
  isMainland: boolean;
  topDishes: CityHubDishHighlight[];
  topDistricts: string[];
}

export interface CityHubMeta {
  title: string;
  description: string;
  h1En: string;
  h1Zh: string;
  canonicalPath: string;
  canonicalUrl: string;
  regionId: string;
  countryCode: string;
  countryNameEn: string;
  countryNameZh: string;
  isMainland: boolean;
  isEnglishSpeaking: boolean;
}

export interface ExploreFaqItem {
  question: string;
  answer: string;
}

export interface LocalizedCityHubSeo {
  title: string;
  description: string;
  ogLocale: string;
  alternateLocale: string[];
}

export function schemaTypeForCategory(category: PlaceCategory): string;

export function computeCityHubStats(
  places: readonly SocialPlaceWithLinks[],
): CityHubStats;

export function buildCityHubMeta(input: {
  origin: string;
  city: CityFacet;
  topPlaces?: readonly SocialPlaceWithLinks[];
  stats: CityHubStats;
}): CityHubMeta;

export function buildLocalizedCityHubSeo(input: {
  city: CityFacet;
  topPlaces?: readonly SocialPlaceWithLinks[];
  stats: CityHubStats;
  meta: CityHubMeta;
  lang?: string;
}): LocalizedCityHubSeo;

export function buildCityHubFaq(input: {
  city: CityFacet;
  topPlaces: readonly SocialPlaceWithLinks[];
  stats: CityHubStats;
  lang?: string;
}): ExploreFaqItem[];

export function buildCityHubSchema(input: {
  origin: string;
  city: CityFacet;
  topPlaces: readonly SocialPlaceWithLinks[];
  stats: CityHubStats;
  meta: CityHubMeta;
  faqs: readonly ExploreFaqItem[];
  generatedAt: string;
  lang?: string;
}): Record<string, unknown>;

export function buildExploreIndexFaq(input: {
  summary: SocialPlacePackPublic["summary"];
  cities: readonly CityFacet[];
}): ExploreFaqItem[];

export function buildExploreIndexSchema(input: {
  origin: string;
  title: string;
  description: string;
  generatedAt: string;
  summary: SocialPlacePackPublic["summary"];
  initialPlaces: readonly SocialPlaceWithLinks[];
  cityLabelsById?: Record<string, { labelEn?: string; en?: string }>;
  faqs: readonly ExploreFaqItem[];
}): Record<string, unknown>;

export function formatChinaKitInlineSummary(kit: InboundChinaKit | null): string | null;

export function buildCityHubMarkdown(input: {
  origin: string;
  city: CityFacet;
  topPlaces: readonly SocialPlaceWithLinks[];
  stats: CityHubStats;
  meta: CityHubMeta;
  faqs: readonly ExploreFaqItem[];
  allCities: readonly CityFacet[];
  generatedAt: string;
  resourcesBlock?: string;
}): string;
