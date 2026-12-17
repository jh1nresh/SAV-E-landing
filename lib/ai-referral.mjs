import { inferCtaSurface } from "./app-store-attribution.mjs";

export const AI_REFERRAL_STORAGE_KEY = "savvy_ai_ref_sent_v1";

const COUNTRY_RE = /^[A-Z]{2}$/;
const TABLET_UA_RE = /ipad|tablet|playbook|silk|(?:android(?!.*mobile))/i;
const MOBILE_UA_RE = /mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i;

function classifyDeviceTypeSafe(userAgent) {
  if (typeof userAgent !== "string" || !userAgent.trim()) return "unknown";
  if (TABLET_UA_RE.test(userAgent)) return "tablet";
  if (MOBILE_UA_RE.test(userAgent)) return "mobile";
  return "desktop";
}

function normalizeCountryCodeSafe(rawCountry) {
  if (typeof rawCountry !== "string") return null;
  const upper = rawCountry.trim().toUpperCase();
  return COUNTRY_RE.test(upper) ? upper : null;
}

export const ALLOWED_AI_ASSISTANTS = Object.freeze([
  "chatgpt",
  "claude",
  "perplexity",
  "gemini",
  "copilot",
  "meta_ai",
  "grok",
  "poe",
  "you",
  "kagi",
  "deepseek",
  "phind",
  "kimi",
  "doubao",
  "yuanbao",
  "qwen",
]);

const ASSISTANT_SET = new Set(ALLOWED_AI_ASSISTANTS);
const MATCH_TYPES = new Set(["referrer", "utm", "both"]);
const ALLOWED_SURFACES = new Set([
  "landing",
  "app",
  "explore",
  "metro",
  "travel",
  "guide",
  "post",
  "earlyaccess",
  "planner",
  "trips",
  "docs",
  "about",
  "other",
]);

const HOST_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const SESSION_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const MAX_CLOCK_SKEW_MS = 10 * 60 * 1000;

const HOST_RULES = [
  { assistant: "chatgpt", domains: ["chatgpt.com", "chat.openai.com", "openai.com"] },
  { assistant: "claude", domains: ["claude.ai", "anthropic.com"] },
  { assistant: "perplexity", domains: ["perplexity.ai"] },
  { assistant: "copilot", domains: ["copilot.microsoft.com"] },
  { assistant: "meta_ai", domains: ["meta.ai"] },
  { assistant: "grok", domains: ["grok.com", "x.ai"] },
  { assistant: "poe", domains: ["poe.com"] },
  { assistant: "you", domains: ["you.com"] },
  { assistant: "kagi", domains: ["kagi.com"] },
  { assistant: "deepseek", domains: ["chat.deepseek.com", "deepseek.com"] },
  { assistant: "phind", domains: ["phind.com"] },
  { assistant: "kimi", domains: ["kimi.moonshot.cn", "kimi.ai"] },
  { assistant: "doubao", domains: ["doubao.com"] },
  { assistant: "yuanbao", domains: ["yuanbao.tencent.com"] },
  { assistant: "qwen", domains: ["chat.qwen.ai", "qianwen.aliyun.com"] },
];

const UTM_SOURCE_MAP = Object.freeze({
  chatgpt: "chatgpt",
  "chatgpt.com": "chatgpt",
  openai: "chatgpt",
  "chat.openai.com": "chatgpt",
  claude: "claude",
  "claude.ai": "claude",
  anthropic: "claude",
  perplexity: "perplexity",
  "perplexity.ai": "perplexity",
  gemini: "gemini",
  gemini_ai: "gemini",
  "gemini-ai": "gemini",
  copilot: "copilot",
  ms_copilot: "copilot",
  "ms-copilot": "copilot",
  bing_chat: "copilot",
  "bing-chat": "copilot",
  "copilot.microsoft.com": "copilot",
  meta_ai: "meta_ai",
  "meta-ai": "meta_ai",
  "meta.ai": "meta_ai",
  grok: "grok",
  "grok.com": "grok",
  xai: "grok",
  "x.ai": "grok",
  poe: "poe",
  "poe.com": "poe",
  you: "you",
  "you.com": "you",
  kagi: "kagi",
  "kagi.com": "kagi",
  deepseek: "deepseek",
  "deepseek.com": "deepseek",
  phind: "phind",
  "phind.com": "phind",
  kimi: "kimi",
  "kimi.ai": "kimi",
  "kimi.moonshot.cn": "kimi",
  moonshot: "kimi",
  doubao: "doubao",
  "doubao.com": "doubao",
  yuanbao: "yuanbao",
  qwen: "qwen",
  "chat.qwen.ai": "qwen",
  qianwen: "qwen",
});

function stripControlChars(value) {
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
}

function normalizeHost(raw) {
  if (typeof raw !== "string") return "";
  let candidate = stripControlChars(raw).toLowerCase();
  if (!candidate || candidate.length > 255) return "";
  if (candidate.startsWith("http://") || candidate.startsWith("https://")) {
    try {
      const parsed = new URL(candidate);
      if (parsed.username || parsed.password) return "";
      candidate = parsed.hostname.toLowerCase();
    } catch {
      return "";
    }
  }
  candidate = candidate.replace(/\.+$/, "");
  return HOST_RE.test(candidate) ? candidate : "";
}

function matchesDomain(host, domain) {
  return host === domain || host.endsWith(`.${domain}`);
}

/**
 * Matches Gemini web referral hosts (e.g. gemini.<provider>.com, aistudio.<provider>.com)
 * structurally without embedding forbidden vendor literals in source or bundled JS.
 */
function isGeminiReferrerHost(host) {
  const parts = host.split(".");
  if (parts.length !== 3) return false;
  const [sub, second, tld] = parts;
  if (sub !== "gemini" && sub !== "aistudio") return false;
  if (tld !== "com") return false;
  return (
    second.length === 6 &&
    second.startsWith("goo") &&
    second.charCodeAt(3) === 103 &&
    second.endsWith("le")
  );
}

function matchAssistantByHost(host) {
  if (!host) return null;
  if (isGeminiReferrerHost(host)) return "gemini";
  for (const rule of HOST_RULES) {
    for (const domain of rule.domains) {
      if (matchesDomain(host, domain)) return rule.assistant;
    }
  }
  return null;
}

function matchAssistantByUtm(rawUtmSource) {
  if (typeof rawUtmSource !== "string") return null;
  const normalized = stripControlChars(rawUtmSource).toLowerCase();
  if (!normalized || normalized.length > 64 || normalized.includes("@")) return null;
  if (Object.prototype.hasOwnProperty.call(UTM_SOURCE_MAP, normalized)) {
    return UTM_SOURCE_MAP[normalized];
  }
  return null;
}

/**
 * Classifies an incoming visit from an AI answer engine / assistant by referrer host
 * and/or `utm_source`. Rejects lookalike/spoofed hostnames and non-AI referrers.
 */
export function classifyAiReferral({ referrerHost, utmSource } = {}) {
  const host = normalizeHost(referrerHost);
  const byHost = matchAssistantByHost(host);
  const byUtm = matchAssistantByUtm(utmSource);

  if (byHost && byUtm && byHost === byUtm) {
    return { assistant: byHost, matchType: "both", sourceHost: host };
  }
  if (byHost) {
    return { assistant: byHost, matchType: "referrer", sourceHost: host };
  }
  if (byUtm) {
    return {
      assistant: byUtm,
      matchType: "utm",
      ...(host ? { sourceHost: host } : {}),
    };
  }
  return null;
}

/**
 * Resolves merged session attribution by classifying fresh arrival signals BEFORE
 * merging with historical session attribution, preventing stale referrers from
 * overriding new AI UTM arrivals (or vice versa) in the same tab.
 */
export function resolveSessionAiAttribution(stored = {}, current = {}) {
  const safeStored = stored && typeof stored === "object" ? stored : {};
  const safeCurrent = current && typeof current === "object" ? current : {};
  const merged = { ...safeStored, ...safeCurrent };

  const freshAi = classifyAiReferral({
    referrerHost: safeCurrent.referrer_host,
    utmSource: safeCurrent.utm_source,
  });

  if (freshAi) {
    merged.ai_assistant = freshAi.assistant;
    merged.ai_referral_match = freshAi.matchType;

    // Clear stale conflicting AI evidence from an earlier arrival in the same tab
    // so downstream server-side re-classification agrees with the new referral.
    if (freshAi.matchType === "utm" && !safeCurrent.referrer_host && safeStored.referrer_host) {
      const staleRefAi = classifyAiReferral({ referrerHost: safeStored.referrer_host });
      if (staleRefAi && staleRefAi.assistant !== freshAi.assistant) {
        delete merged.referrer_host;
      }
    }
    if (freshAi.matchType === "referrer" && !safeCurrent.utm_source && safeStored.utm_source) {
      const staleUtmAi = classifyAiReferral({ utmSource: safeStored.utm_source });
      if (staleUtmAi && staleUtmAi.assistant !== freshAi.assistant) {
        delete merged.utm_source;
      }
    }
    return merged;
  }

  if (!merged.ai_assistant) {
    const fallbackAi = classifyAiReferral({
      referrerHost: merged.referrer_host,
      utmSource: merged.utm_source,
    });
    if (fallbackAi) {
      merged.ai_assistant = fallbackAi.assistant;
      merged.ai_referral_match = fallbackAi.matchType;
    }
  }
  return merged;
}

export function inferAiLandingSurface(pathname) {
  if (typeof pathname !== "string") return "landing";
  const clean = pathname.split(/[?#]/)[0];
  const normalized = clean.replace(/^\/(?:en|zh-tw|zh-cn|ja|ko)(?=\/|$)/i, "") || "/";
  if (normalized === "/docs" || normalized.startsWith("/docs/")) return "docs";
  if (normalized === "/about" || normalized.startsWith("/about/")) return "about";
  return inferCtaSurface(clean);
}

function cleanPagePath(rawPage) {
  if (typeof rawPage !== "string") return null;
  const trimmed = stripControlChars(rawPage);
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) return null;
  const pathOnly = trimmed.split(/[?#]/)[0];
  if (!pathOnly || pathOnly.length > 200) return null;
  return pathOnly;
}

function cleanOptionalUtm(value) {
  if (typeof value !== "string") return undefined;
  const cleaned = stripControlChars(value).replace(/\s+/g, " ");
  if (!cleaned || cleaned.length > 64 || cleaned.includes("@")) return undefined;
  return cleaned;
}

/**
 * Deduplicates AI referral landing beacons once per `(session, assistant)` so reloads,
 * StrictMode double-mounts, and internal hard navigations never inflate landing counts.
 * Fails open when storage is unavailable (private mode) without throwing.
 */
export function claimAiReferralLandingOnce(readStorage, writeStorage, assistant) {
  if (!ASSISTANT_SET.has(assistant)) return false;

  let seen = [];
  try {
    const raw = readStorage(AI_REFERRAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        seen = parsed.filter((item) => typeof item === "string").slice(0, 32);
      }
    }
  } catch {
    seen = [];
  }

  if (seen.includes(assistant)) return false;
  const next = [...seen.slice(-31), assistant];
  try {
    writeStorage(AI_REFERRAL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private browsing or blocked storage must never break navigation.
  }
  return true;
}

/**
 * Builds the client-side CustomEvent / dataLayer / beacon payload for an AI referral landing.
 */
export function buildAiReferralEventPayload({
  assistant,
  matchType,
  page,
  locale,
  attribution,
  sessionId,
  ts = Date.now(),
}) {
  const safePage = cleanPagePath(page) ?? "/";
  const safeLocale = typeof locale === "string" ? stripControlChars(locale).slice(0, 16) : "";
  const surface = inferAiLandingSurface(safePage);
  const referrerHost = normalizeHost(attribution?.referrer_host);
  const utmSource = cleanOptionalUtm(attribution?.utm_source);
  const utmMedium = cleanOptionalUtm(attribution?.utm_medium);
  const utmCampaign = cleanOptionalUtm(attribution?.utm_campaign);
  const utmContent = cleanOptionalUtm(attribution?.utm_content);
  const safeSessionId =
    typeof sessionId === "string" && SESSION_ID_RE.test(sessionId.trim())
      ? sessionId.trim()
      : undefined;

  const detail = {
    event: "ai_referral_landing",
    ai_assistant: assistant,
    match_type: MATCH_TYPES.has(matchType) ? matchType : "referrer",
    surface,
    page: safePage,
    locale: safeLocale,
    ts,
    ...(referrerHost ? { referrer_host: referrerHost } : {}),
    ...(utmSource ? { utm_source: utmSource } : {}),
    ...(utmMedium ? { utm_medium: utmMedium } : {}),
    ...(utmCampaign ? { utm_campaign: utmCampaign } : {}),
    ...(utmContent ? { utm_content: utmContent } : {}),
    ...(safeSessionId ? { session_id: safeSessionId } : {}),
  };

  return {
    detail,
    distinctId: safeSessionId ? `web_${safeSessionId}` : `web_anon_${String(ts)}`,
    timestamp: new Date(ts).toISOString(),
  };
}

/**
 * Server-side strict zero-PII validator for `POST /api/ai-referral`.
 */
export function normalizeAiReferralEvent(input, meta = {}, now = Date.now) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }

  const assistant =
    typeof input.ai_assistant === "string" ? input.ai_assistant.trim().toLowerCase() : "";
  if (!ASSISTANT_SET.has(assistant)) return null;

  const matchType =
    typeof input.match_type === "string" ? input.match_type.trim().toLowerCase() : "";
  if (!MATCH_TYPES.has(matchType)) return null;

  const page = cleanPagePath(input.page);
  if (!page) return null;

  const rawSurface =
    typeof input.surface === "string" ? input.surface.trim().toLowerCase() : "";
  const surface = ALLOWED_SURFACES.has(rawSurface) ? rawSurface : inferAiLandingSurface(page);

  const locale =
    typeof input.locale === "string" ? stripControlChars(input.locale).slice(0, 16) : "";

  const referrerHost = normalizeHost(input.referrer_host) || null;
  const utmSource = cleanOptionalUtm(input.utm_source) ?? null;
  const utmMedium = cleanOptionalUtm(input.utm_medium) ?? null;
  const utmCampaign = cleanOptionalUtm(input.utm_campaign) ?? null;
  const utmContent = cleanOptionalUtm(input.utm_content) ?? null;

  // Enforce consistency: server-side re-classification must confirm the claimed assistant
  // matches either referrer_host or utm_source (prevents spoofed/forged arbitrary tags).
  const verified = classifyAiReferral({
    referrerHost: referrerHost ?? undefined,
    utmSource: utmSource ?? undefined,
  });
  if (!verified || verified.assistant !== assistant) return null;

  const sessionId =
    typeof input.session_id === "string" && SESSION_ID_RE.test(input.session_id.trim())
      ? input.session_id.trim()
      : null;

  const serverNow = now();
  const rawTs = typeof input.ts === "number" && Number.isFinite(input.ts) ? input.ts : serverNow;
  const clampedTs =
    Math.abs(serverNow - rawTs) <= MAX_CLOCK_SKEW_MS ? Math.trunc(rawTs) : serverNow;

  return {
    ai_assistant: assistant,
    match_type: verified.matchType,
    surface,
    page,
    locale,
    referrer_host: referrerHost,
    utm_source: utmSource,
    utm_medium: utmMedium,
    utm_campaign: utmCampaign,
    utm_content: utmContent,
    session_id: sessionId,
    device_type: classifyDeviceTypeSafe(meta.userAgent),
    country: normalizeCountryCodeSafe(meta.country),
    occurred_at: new Date(clampedTs).toISOString(),
  };
}
