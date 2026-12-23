export const TRAVELPAYOUTS_MARKER: string;
export const TRAVELPAYOUTS_TRS: string;
export const TRIPCOM_ALLIANCE_ID: string;
export const TRIPCOM_SID: string;
export const KNOWN_TPX_SHORTLINK_TARGETS: Readonly<Record<string, string>>;

export function resolveKnownTpxShortlinkTarget(rawHref: string): string | null;

export interface TravelpayoutsProgramConfig {
  id: string;
  active: boolean;
  directFallback: boolean;
}

export type AffiliateMerchant =
  | "klook"
  | "airalo"
  | "kkday"
  | "tiqets"
  | "gocity"
  | "radicalstorage"
  | "welcomepickups"
  | "tripcom"
  | "getyourguide"
  | "agoda";

export const TRAVELPAYOUTS_PROGRAMS: Record<AffiliateMerchant, TravelpayoutsProgramConfig>;

export interface BuildTravelpayoutsLinkInput {
  programId: string | number;
  targetUrl: string;
  subId?: string;
}

export function buildTravelpayoutsLink(input: BuildTravelpayoutsLinkInput): string;

export function isProgramActive(
  merchant: string,
  options?: { tripcomActive?: boolean },
): boolean;

export function localizeAffiliateTargetUrl(targetUrl: string, locale?: string): string;

export function decorateTripcomDirectUrl(
  targetUrl: string,
  subId?: string,
  options?: { tripcomAllianceId?: string; tripcomSid?: string },
): string;

export interface ResolveAffiliateLinkOptions {
  slug?: string;
  index?: number;
  slot?: string;
  locale?: string;
  tripcomAllianceId?: string;
  tripcomSid?: string;
}

export interface ResolvedAffiliateParagraphLink {
  isAffiliate: true;
  merchant: string;
  href: string;
  subId: string;
}

export function resolveAffiliateParagraphLink(
  rawHref: string,
  options?: ResolveAffiliateLinkOptions,
): ResolvedAffiliateParagraphLink | null;

export function normalizeAffiliateUrlForWeb(
  rawHref: string,
  options?: ResolveAffiliateLinkOptions,
): string;
