export type AffiliateClickRow = {
  clicked_at: string;
  sub_id: string;
  merchant:
    | "klook"
    | "tripcom"
    | "kkday"
    | "tiqets"
    | "gocity"
    | "radicalstorage"
    | "welcomepickups"
    | "airalo"
    | "getyourguide"
    | "agoda";
  surface: "travel" | "guide" | "post" | "metro" | "explore";
  slug: string;
  variant: string;
  position: number;
  label: string;
  locale: string;
  href: string;
  page: string;
  referrer_host: string | null;
  ai_assistant: string | null;
  ai_referral_match: "referrer" | "utm" | "both" | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  country: string | null;
  device_type: "mobile" | "tablet" | "desktop" | "unknown";
  session_id: string | null;
};

export type AffiliateClickSupabaseConfig = {
  url: string;
  serviceRoleKey: string;
};

export function isBotUserAgent(userAgent?: string | null): boolean;
export function isSuspiciousClickHeaders(headers?: {
  userAgent?: string | null;
  purpose?: string | null;
  secPurpose?: string | null;
  secFetchSite?: string | null;
}): "cross_site" | "prefetch" | "bot_ua" | null;
export function isSuspiciousOutboundHeaders(headers?: {
  userAgent?: string | null;
  purpose?: string | null;
  secPurpose?: string | null;
  xMoz?: string | null;
  secFetchSite?: string | null;
  secFetchMode?: string | null;
  secFetchDest?: string | null;
}): "cross_site" | "prefetch" | "bot_ua" | "non_navigate" | "non_document" | null;
export function classifyDeviceType(
  userAgent?: string | null,
): "mobile" | "tablet" | "desktop" | "unknown";
export function normalizeCountryCode(rawCountry?: string | null): string | null;
export function normalizeAffiliateClick(
  input: unknown,
  meta?: { country?: string | null; userAgent?: string | null },
  now?: () => number,
): AffiliateClickRow | null;
export function affiliateClickSupabaseConfig(
  env?: Record<string, string | undefined>,
): AffiliateClickSupabaseConfig | null;
export function createClickRateLimiter(options?: {
  maxPerWindow?: number;
  windowMs?: number;
  maxEntries?: number;
}): (ip: string, now?: number) => boolean;
export function insertAffiliateClick(
  row: AffiliateClickRow,
  config: AffiliateClickSupabaseConfig,
  fetchImpl?: typeof fetch,
): Promise<{ ok: boolean; status: number }>;
