export type AppleCtaDestination = "app_store" | "testflight";

export type SessionUtmAttribution = {
  referrer_host?: string;
  ai_assistant?: string;
  ai_referral_match?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
};

export type AppendAppleCampaignResult = {
  href: string;
  ct: string | undefined;
  pt: string | undefined;
  mt: string | undefined;
  modified: boolean;
};

export type AppStoreClickDetail = {
  event: "app_store_cta_click" | "testflight_cta_click";
  destination: AppleCtaDestination;
  surface: string;
  label: string;
  locale: string;
  href: string;
  page: string;
  ts: number;
  referrer_host?: string;
  ai_assistant?: string;
  ai_referral_match?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  session_id?: string;
  idea_id?: string;
  apple_ct?: string;
  apple_pt?: string;
};

export type FunnelAnalyticsBody = {
  event: "app_store_cta_click" | "testflight_cta_click";
  distinct_id: string;
  timestamp: string;
  properties: Record<string, string>;
};

export function normalizeIdeaId(raw: string | undefined | null): string | undefined;
export function classifyAppleCtaHref(rawHref: string): AppleCtaDestination | null;
export function buildAppleCampaignToken(attribution?: SessionUtmAttribution): string | undefined;
export function organicLandingCampaign(host: string | undefined, pathname: string, search: string): string | undefined;
export function appendAppleCampaignParams(
  rawHref: string,
  attribution?: SessionUtmAttribution,
  providerToken?: string,
  organicCampaign?: string,
  ideaId?: string,
): AppendAppleCampaignResult;
export function inferCtaSurface(pathname: string): string;
export function buildAppStoreClickEventPayload(params: {
  destination: AppleCtaDestination;
  href: string;
  page: string;
  locale: string;
  label: string;
  surface?: string;
  attribution?: SessionUtmAttribution;
  sessionId?: string;
  ideaId?: string;
  appleCt?: string;
  applePt?: string;
  ts?: number;
}): {
  detail: AppStoreClickDetail;
  analyticsBody: FunnelAnalyticsBody;
};
