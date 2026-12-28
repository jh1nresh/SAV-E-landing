const APPLE_CAMPAIGN_TOKEN_MAX_LEN = 30;
const PROVIDER_TOKEN_RE = /^\d{4,16}$/;
const IDEA_ID_RE = /^[a-z0-9][a-z0-9_-]{2,29}$/i;

export function normalizeIdeaId(raw) {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().toLowerCase();
  return IDEA_ID_RE.test(trimmed) ? trimmed : undefined;
}

// Only public editorial routes. Never copy query values or private list IDs to Apple.
export function organicLandingCampaign(host, pathname, search) {
  if (!/^(?:www\.)?go{2}gle\.(?:com|com\.tw|com\.hk|com\.sg|com\.au|ca|co\.jp|co\.kr|co\.uk|de|fr)$/i.test(host)) return undefined;
  for (const key of new URLSearchParams(search).keys()) {
    if (/^(?:utm_.*|gclid|dclid|wbraid|gbraid|gad_source|gad_campaignid)$/i.test(key)) return undefined;
  }
  const path = pathname.replace(/^\/(?:zh-tw|zh-cn|en|ja|ko)\//, "/");
  const place = /^\/place\/svp_[a-z0-9_]+_([a-f0-9]{8,20})\/?$/.exec(path);
  if (place) return fitCampaignToken("gseo_place_" + place[1]);
  const match = /^\/(metro|posts|travel|guides)\/([a-z0-9_-]+)\/?$/.exec(path);
  if (!match) return undefined;
  return fitCampaignToken(`gseo_${match[1]}_${match[2]}`);
}

function fitCampaignToken(token) {
  if (token.length <= APPLE_CAMPAIGN_TOKEN_MAX_LEN) return token;
  // Keep long campaigns with the same prefix distinguishable within Apple's limit.
  let hash = 2166136261;
  for (const char of token) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return `${token.slice(0, APPLE_CAMPAIGN_TOKEN_MAX_LEN - 9)}_${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function sanitizeTokenSegment(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Classifies an outbound anchor href as an Apple App Store or TestFlight CTA.
 * Strictly requires HTTPS, no embedded credentials, and exact Apple hostnames.
 */
export function classifyAppleCtaHref(rawHref) {
  if (typeof rawHref !== "string") return null;
  const trimmed = rawHref.trim();
  if (trimmed.length < 12 || trimmed.length > 1000) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  if (host === "apps.apple.com") return "app_store";
  if (host === "testflight.apple.com") return "testflight";
  return null;
}

/**
 * Builds an Apple App Analytics `ct` campaign token (<= 30 chars) from session UTM params,
 * falling back to `ai_<assistant>` when an AI referral was detected without an explicit `utm_source`.
 * Returns undefined when neither `utm_source` nor `ai_assistant` is present so direct clicks stay unpolluted.
 */
export function buildAppleCampaignToken(attribution) {
  const utmSource = sanitizeTokenSegment(attribution?.utm_source);
  const aiAssistant = sanitizeTokenSegment(attribution?.ai_assistant);
  const source = utmSource || (aiAssistant ? `ai_${aiAssistant}` : "");
  if (!source) return undefined;

  const campaign = sanitizeTokenSegment(attribution?.utm_campaign);
  const content = sanitizeTokenSegment(attribution?.utm_content);
  const parts = [source];
  if (campaign && campaign !== source) parts.push(campaign);
  if (content && content !== campaign && content !== source) parts.push(content);

  const joined = parts.join("_").replace(/[_-]+$/g, "");
  return fitCampaignToken(joined || source);
}

/**
 * Appends Apple App Analytics `pt` (when configured), `ct`, and `mt=8` query params
 * onto App Store URLs. Explicit UTM/AI campaigns and organic search landings precede
 * the per-page ideaId fallback (used when no session campaign is present).
 * Existing `pt`/`ct`/`mt` parameters on the URL are preserved.
 */
export function appendAppleCampaignParams(rawHref, attribution, providerToken, organicCampaign, ideaId) {
  const destination = classifyAppleCtaHref(rawHref);
  if (destination !== "app_store") {
    return { href: rawHref, ct: undefined, pt: undefined, mt: undefined, modified: false };
  }

  // Older tabs can still carry a 40-character organic token in session storage.
  const safeIdeaId = normalizeIdeaId(ideaId);
  const campaignToken = buildAppleCampaignToken(attribution) ||
    (/^gseo_[a-z0-9_-]{1,35}$/.test(organicCampaign) ? fitCampaignToken(organicCampaign) : undefined) ||
    safeIdeaId;
  if (!campaignToken) {
    return { href: rawHref, ct: undefined, pt: undefined, mt: undefined, modified: false };
  }

  const parsed = new URL(rawHref);
  let modified = false;

  const cleanProviderToken =
    typeof providerToken === "string" && PROVIDER_TOKEN_RE.test(providerToken.trim())
      ? providerToken.trim()
      : undefined;

  if (!parsed.searchParams.get("pt") && cleanProviderToken) {
    parsed.searchParams.set("pt", cleanProviderToken);
    modified = true;
  }
  if (!parsed.searchParams.get("ct")) {
    parsed.searchParams.set("ct", campaignToken);
    modified = true;
  }
  if (!parsed.searchParams.get("mt")) {
    parsed.searchParams.set("mt", "8");
    modified = true;
  }

  return {
    href: parsed.toString(),
    ct: parsed.searchParams.get("ct") ?? undefined,
    pt: parsed.searchParams.get("pt") ?? undefined,
    mt: parsed.searchParams.get("mt") ?? undefined,
    modified,
  };
}

export function inferCtaSurface(pathname) {
  if (typeof pathname !== "string") return "landing";
  const normalized = pathname.replace(/^\/(?:en|zh-tw|zh-cn|ja|ko)(?=\/|$)/i, "") || "/";
  if (normalized === "/") return "landing";
  if (normalized === "/app" || normalized.startsWith("/app/")) return "app";
  if (normalized.startsWith("/explore")) return "explore";
  if (normalized.startsWith("/metro")) return "metro";
  if (normalized.startsWith("/travel")) return "travel";
  if (normalized.startsWith("/guides") || normalized.startsWith("/guide")) return "guide";
  if (normalized.startsWith("/posts") || normalized.startsWith("/post")) return "post";
  if (normalized.startsWith("/earlyaccess")) return "earlyaccess";
  if (normalized.startsWith("/planner")) return "planner";
  if (normalized.startsWith("/trips")) return "trips";
  return "other";
}

export function buildAppStoreClickEventPayload({
  destination,
  href,
  page,
  locale,
  label,
  surface,
  attribution,
  sessionId,
  appleCt,
  applePt,
  ideaId,
  ts = Date.now(),
}) {
  const event = destination === "testflight" ? "testflight_cta_click" : "app_store_cta_click";
  const resolvedSurface = (surface || "").trim() || inferCtaSurface(page);
  const safePage = typeof page === "string" && page.startsWith("/") ? page.split(/[?#]/)[0].slice(0, 200) : "/";
  const safeLabel = typeof label === "string" ? label.replace(/\s+/g, " ").trim().slice(0, 128) : "";
  const safeLocale = typeof locale === "string" ? locale.trim().slice(0, 16) : "";
  const safeIdeaId = normalizeIdeaId(ideaId);

  const detail = {
    event,
    destination,
    surface: resolvedSurface,
    label: safeLabel,
    locale: safeLocale,
    href,
    page: safePage,
    ts,
    ...(attribution?.referrer_host ? { referrer_host: attribution.referrer_host } : {}),
    ...(attribution?.ai_assistant ? { ai_assistant: attribution.ai_assistant } : {}),
    ...(attribution?.ai_referral_match ? { ai_referral_match: attribution.ai_referral_match } : {}),
    ...(attribution?.utm_source ? { utm_source: attribution.utm_source } : {}),
    ...(attribution?.utm_medium ? { utm_medium: attribution.utm_medium } : {}),
    ...(attribution?.utm_campaign ? { utm_campaign: attribution.utm_campaign } : {}),
    ...(attribution?.utm_content ? { utm_content: attribution.utm_content } : {}),
    ...(sessionId ? { session_id: sessionId } : {}),
    ...(safeIdeaId ? { idea_id: safeIdeaId } : {}),
    ...(appleCt ? { apple_ct: appleCt } : {}),
    ...(applePt ? { apple_pt: applePt } : {}),
  };

  const distinctId = sessionId ? `web_${sessionId}` : `web_anon_${String(ts)}`;
  const properties = {
    platform: "web",
    destination,
    surface: resolvedSurface,
    page: safePage,
    ...(safeLocale ? { locale: safeLocale } : {}),
    ...(safeLabel ? { label: safeLabel } : {}),
    ...(attribution?.referrer_host ? { referrer_host: attribution.referrer_host } : {}),
    ...(attribution?.ai_assistant ? { ai_assistant: attribution.ai_assistant } : {}),
    ...(attribution?.ai_referral_match ? { ai_referral_match: attribution.ai_referral_match } : {}),
    ...(attribution?.utm_source ? { utm_source: attribution.utm_source } : {}),
    ...(attribution?.utm_medium ? { utm_medium: attribution.utm_medium } : {}),
    ...(attribution?.utm_campaign ? { utm_campaign: attribution.utm_campaign } : {}),
    ...(attribution?.utm_content ? { utm_content: attribution.utm_content } : {}),
    ...(safeIdeaId ? { idea_id: safeIdeaId } : {}),
    ...(appleCt ? { apple_ct: appleCt } : {}),
    ...(applePt ? { apple_pt: applePt } : {}),
  };

  const analyticsBody = {
    event,
    distinct_id: distinctId,
    timestamp: new Date(ts).toISOString(),
    properties,
  };

  return { detail, analyticsBody };
}
