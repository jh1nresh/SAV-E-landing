export type AffiliateSurface = "travel" | "guide" | "post" | "metro" | "explore";

export type AffiliateLocale = "zh-Hant" | "en" | "zh-Hans" | "ja" | "ko";

export type AffiliateMerchant =
  | "klook"
  | "tripcom"
  | "kkday"
  | "tiqets"
  | "gocity"
  | "radicalstorage"
  | "welcomepickups"
  | "getyourguide"
  | "airalo"
  | "agoda";

export type PostAffiliateCity = "shanghai" | "china" | "kaohsiung" | "taipei";

export type AffiliateItem = {
  merchant: AffiliateMerchant;
  merchantLabel: string;
  label: string;
  sublabel?: string;
  href: string;
  subId: string;
  badge?: string;
  primary?: boolean;
  ctaText?: string;
};

export type AffiliateOffer = AffiliateItem;

export type TravelMerchantLink = {
  merchant: AffiliateMerchant;
  merchantLabel: string;
  href: string;
  subId: string;
};

export type AffiliateResolveOptions = {
  tripcomActive?: boolean;
  tripcomAllianceId?: string;
  tripcomSid?: string;
  locale?: AffiliateLocale;
  subIdPrefix?: string;
  placeId?: string;
};

export const AIRALO_ESIM_URLS: Readonly<Record<string, string>>;
export const TRAVELPAYOUTS_MARKER: string;
export const TRAVELPAYOUTS_TRS: string;
export const TRIPCOM_ALLIANCE_ID: string;
export const TRIPCOM_SID: string;

export const TRAVELPAYOUTS_PROGRAMS: Record<
  AffiliateMerchant,
  { id: string; active: boolean; directFallback: boolean }
>;

export type AffiliateParagraphLink = {
  isAffiliate: true;
  merchant: AffiliateMerchant;
  href: string;
  subId: string;
};

export function resolveAffiliateParagraphLink(
  rawHref: string,
  options?: {
    slug?: string;
    index?: number;
    slot?: string;
    locale?: AffiliateLocale;
    tripcomAllianceId?: string;
    tripcomSid?: string;
  },
): AffiliateParagraphLink | null;

export function normalizeAffiliateUrlForWeb(
  rawHref: string,
  options?: {
    slug?: string;
    index?: number;
    slot?: string;
    locale?: AffiliateLocale;
    tripcomAllianceId?: string;
    tripcomSid?: string;
  },
): string;

export function shouldShowMetroAffiliateCta(
  stationOrSlug: string | { slug?: string } | null | undefined,
  locale?: AffiliateLocale,
): boolean;

export function buildTravelpayoutsLink(args: {
  programId: string;
  targetUrl: string;
  subId: string;
}): string;

export function localizeAffiliateTargetUrl(
  targetUrl: string,
  locale?: AffiliateLocale,
): string;

export function detectPostCity(slug: string): PostAffiliateCity;

export function getTravelMerchantLink(
  slug: string,
  cellText: string,
  options?: AffiliateResolveOptions,
): TravelMerchantLink | null;

export function hasCustomPostAffiliates(slug: string): boolean;

export const EXPLORE_AFFILIATE_BUCKETS: readonly string[];

export function resolveExploreAffiliateBucket(city: string): string;

export function getActiveMerchants(): AffiliateMerchant[];

export function getExploreAffiliatesForCity(
  city: string,
  options?: AffiliateResolveOptions,
): AffiliateItem[];

export function getExploreTopAffiliatesForCity(
  city: string,
  options?: AffiliateResolveOptions,
): AffiliateItem[];

export function getAffiliatesForPage(
  surface: AffiliateSurface,
  slug: string,
  options?: AffiliateResolveOptions,
): AffiliateItem[];
