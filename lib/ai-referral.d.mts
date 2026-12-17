export type AiAssistantId =
  | "chatgpt"
  | "claude"
  | "perplexity"
  | "gemini"
  | "copilot"
  | "meta_ai"
  | "grok"
  | "poe"
  | "you"
  | "kagi"
  | "deepseek"
  | "phind"
  | "kimi"
  | "doubao"
  | "yuanbao"
  | "qwen";

export type AiReferralMatchType = "referrer" | "utm" | "both";

export type AiReferralClassification = {
  assistant: AiAssistantId;
  matchType: AiReferralMatchType;
  sourceHost?: string;
};

export type AiReferralDetail = {
  event: "ai_referral_landing";
  ai_assistant: AiAssistantId;
  match_type: AiReferralMatchType;
  surface: string;
  page: string;
  locale: string;
  ts: number;
  referrer_host?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  session_id?: string;
};

export type NormalizedAiReferralEvent = {
  ai_assistant: AiAssistantId;
  match_type: AiReferralMatchType;
  surface: string;
  page: string;
  locale: string;
  referrer_host: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  session_id: string | null;
  device_type: "desktop" | "mobile" | "tablet" | "unknown";
  country: string | null;
  occurred_at: string;
};

export const AI_REFERRAL_STORAGE_KEY: string;
export const ALLOWED_AI_ASSISTANTS: readonly AiAssistantId[];

export function classifyAiReferral(params?: {
  referrerHost?: string;
  utmSource?: string;
}): AiReferralClassification | null;

export function resolveSessionAiAttribution<
  T extends {
    referrer_host?: string;
    ai_assistant?: AiAssistantId;
    ai_referral_match?: AiReferralMatchType;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_content?: string;
  },
>(stored?: T, current?: Partial<T>): T;

export function inferAiLandingSurface(pathname: string): string;

export function claimAiReferralLandingOnce(
  readStorage: (key: string) => string | null,
  writeStorage: (key: string, value: string) => void,
  assistant: string,
): boolean;

export function buildAiReferralEventPayload(params: {
  assistant: AiAssistantId;
  matchType: AiReferralMatchType;
  page: string;
  locale: string;
  attribution?: {
    referrer_host?: string;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_content?: string;
  };
  sessionId?: string;
  ts?: number;
}): {
  detail: AiReferralDetail;
  distinctId: string;
  timestamp: string;
};

export function normalizeAiReferralEvent(
  input: unknown,
  meta?: { country?: string | null; userAgent?: string | null },
  now?: () => number,
): NormalizedAiReferralEvent | null;
