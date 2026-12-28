import { resolveOutboundHrefIfLocal } from "./affiliate-outbound.mjs";
import { TRAVELPAYOUTS_MARKER, TRAVELPAYOUTS_PROGRAMS, TRAVELPAYOUTS_TRS } from "./affiliates-url.mjs";
import { classifyAiReferral } from "./ai-referral.mjs";
import { safeTruncate } from "./social-places-filter.mjs";

const ALLOWED_MERCHANTS = new Set([
  "klook",
  "tripcom",
  "kkday",
  "tiqets",
  "gocity",
  "radicalstorage",
  "welcomepickups",
  "airalo",
  "getyourguide",
  "agoda",
]);

const ALLOWED_SURFACES = new Set([
  "travel",
  "guide",
  "post",
  "metro",
  "explore",
]);

const ALLOWED_AFFILIATE_DOMAINS = [
  "tp.media",
  "trip.com",
  "klook.com",
  "tpx.lu",
  "kkday.com",
  "tiqets.com",
  "gocity.com",
  "radicalstorage.com",
  "welcomepickups.com",
  "airalo.com",
  "getyourguide.com",
  "agoda.com",
];

const ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;
const VARIANT_RE = /^[a-zA-Z0-9_-]{0,32}$/;
const SESSION_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const HOST_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
const BOT_UA_RE =
  /(?:bot|crawler|spider|scraper)(?:[\s/;),+-]|$)|\b(?:slurp|mediapartners|headlesschrome|chrome-lighthouse|lighthouse|pagespeed|pingdom|uptime|gtmetrix|playwright|puppeteer|phantomjs|selenium|webdriver|bingpreview|facebookexternalhit|meta-external(?:agent|fetcher)|meta-webindexer|inspectiontool|read-aloud|semrush|ahrefs|mj12|blex|dataforseo|screaming\s*frog|datadog|site24x7|statuscake|checkly|censys|shodan|zgrab|masscan|nuclei|scrapy|undici|node-fetch|go-http-client|libwww-perl|apache-httpclient|chatgpt-user|claude-user|perplexity-user|yandex|ia_archiver|linkchecker)\b|(?:curl|wget|python-requests|python-urllib|httpx|aiohttp|axios|okhttp|whatsapp|pinterest|java)\//i;
const PREFETCH_PURPOSE_RE = /\b(?:prefetch|prerender|preview)\b/i;
const TABLET_UA_RE = /ipad|tablet|playbook|silk|(?:android(?!.*mobile))/i;
const MOBILE_UA_RE = /mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i;

const MAX_CLOCK_SKEW_MS = 10 * 60 * 1000;

function stripControlChars(value) {
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
}

function cleanOptionalText(value, maxLen) {
  if (typeof value !== "string") return null;
  const cleaned = stripControlChars(value).replace(/\s+/g, " ");
  if (!cleaned) return null;
  return safeTruncate(cleaned, maxLen, "");
}

function isAllowedAffiliateHref(rawHref, merchant, subId) {
  if (typeof rawHref !== "string") return null;
  const trimmed = rawHref.trim();
  if (trimmed.length < 8 || trimmed.length > 1200) return null;
  const resolvedLocal = resolveOutboundHrefIfLocal(trimmed, merchant, subId);
  if (resolvedLocal) {
    return safeTruncate(resolvedLocal, 1000, "");
  }
  if (trimmed.length > 1000) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  // Drive can rewrite tp.media/r after hydration. Accept only the observed
  // redirect and keep its campaign and placement in sync with the click.
  if (parsed.origin === "https://tp-em.com" && parsed.pathname === "/re") {
    const expected = {
      marker: TRAVELPAYOUTS_MARKER,
      trs: TRAVELPAYOUTS_TRS,
      p: TRAVELPAYOUTS_PROGRAMS[merchant].id,
      sub_id: subId,
    };
    for (const [name, value] of Object.entries(expected)) {
      const values = parsed.searchParams.getAll(name);
      if (values.length !== 1 || values[0] !== value) return null;
    }
    return parsed.href.length <= 1000 ? parsed.href : null;
  }
  const host = parsed.hostname.toLowerCase();
  const allowed = ALLOWED_AFFILIATE_DOMAINS.some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
  return allowed ? safeTruncate(parsed.toString(), 1000, "") : null;
}

function normalizePagePath(rawPage) {
  if (typeof rawPage !== "string") return null;
  const trimmed = stripControlChars(rawPage);
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) return null;
  const pathOnly = trimmed.split(/[?#]/)[0];
  if (!pathOnly || pathOnly.length > 200) return null;
  return pathOnly;
}

function normalizeReferrerHost(rawHost) {
  if (typeof rawHost !== "string") return null;
  const lower = stripControlChars(rawHost).toLowerCase();
  if (!lower || lower.length > 120) return null;
  return HOST_RE.test(lower) ? lower : null;
}

export function isBotUserAgent(userAgent) {
  if (typeof userAgent !== "string" || !userAgent.trim()) return false;
  return BOT_UA_RE.test(userAgent);
}

/**
 * Classifies server-side request headers on `/api/affiliate-click` so automated
 * crawlers, link-preview fetchers, browser prefetches, and cross-site probes
 * never inflate click telemetry.
 */
export function isSuspiciousClickHeaders({
  userAgent,
  purpose,
  secPurpose,
  secFetchSite,
} = {}) {
  if (typeof secFetchSite === "string" && secFetchSite.trim().toLowerCase() === "cross-site") {
    return "cross_site";
  }
  if (
    (typeof purpose === "string" && PREFETCH_PURPOSE_RE.test(purpose)) ||
    (typeof secPurpose === "string" && PREFETCH_PURPOSE_RE.test(secPurpose))
  ) {
    return "prefetch";
  }
  if (typeof userAgent !== "string" || !userAgent.trim() || isBotUserAgent(userAgent)) {
    return "bot_ua";
  }
  return null;
}

/**
 * Stricter request gate for `/api/out` outbound affiliate redirects: in addition
 * to bot UA / prefetch / cross-site checks, blocks `X-Moz: prefetch` and
 * non-navigation fetch probes (`Sec-Fetch-Mode` != `navigate`, `Sec-Fetch-Dest`
 * != `document`) so automated link checkers never trigger Travelpayouts clicks.
 */
const BROWSER_ENGINE_UA_RE = /\b(?:mozilla|applewebkit|gecko|chrome|safari|firefox|edg|opera|crios|fxios)\b/i;

export function isSuspiciousOutboundHeaders({
  userAgent,
  purpose,
  secPurpose,
  xMoz,
  secFetchSite,
  secFetchMode,
  secFetchDest,
} = {}) {
  const base = isSuspiciousClickHeaders({
    userAgent,
    purpose,
    secPurpose,
    secFetchSite,
  });
  if (base) return base;
  const trimmedUa = typeof userAgent === "string" ? userAgent.trim() : "";
  if (trimmedUa.length < 15 || !BROWSER_ENGINE_UA_RE.test(trimmedUa)) {
    return "bot_ua";
  }
  if (typeof xMoz === "string" && PREFETCH_PURPOSE_RE.test(xMoz)) {
    return "prefetch";
  }
  if (typeof secFetchMode === "string" && secFetchMode.trim()) {
    const mode = secFetchMode.trim().toLowerCase();
    if (mode !== "navigate") {
      return "non_navigate";
    }
  }
  if (typeof secFetchDest === "string" && secFetchDest.trim()) {
    const dest = secFetchDest.trim().toLowerCase();
    if (dest !== "document" && dest !== "empty") {
      return "non_document";
    }
  }
  return null;
}

export function classifyDeviceType(userAgent) {
  if (typeof userAgent !== "string" || !userAgent.trim()) return "unknown";
  if (TABLET_UA_RE.test(userAgent)) return "tablet";
  if (MOBILE_UA_RE.test(userAgent)) return "mobile";
  return "desktop";
}

export function normalizeCountryCode(rawCountry) {
  if (typeof rawCountry !== "string") return null;
  const upper = rawCountry.trim().toUpperCase();
  return COUNTRY_RE.test(upper) ? upper : null;
}

export function normalizeAffiliateClick(input, meta = {}, now = Date.now) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }

  const subId = typeof input.sub_id === "string" ? input.sub_id.trim() : "";
  if (!ID_RE.test(subId)) return null;

  const merchant =
    typeof input.merchant === "string" ? input.merchant.trim().toLowerCase() : "";
  if (!ALLOWED_MERCHANTS.has(merchant)) return null;

  const surface =
    typeof input.surface === "string" ? input.surface.trim().toLowerCase() : "";
  if (!ALLOWED_SURFACES.has(surface)) return null;

  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  if (!ID_RE.test(slug)) return null;

  const variant = typeof input.variant === "string" ? input.variant.trim() : "";
  if (!VARIANT_RE.test(variant)) return null;

  let position = 0;
  if (input.position !== undefined && input.position !== null) {
    if (
      typeof input.position !== "number" ||
      !Number.isInteger(input.position) ||
      input.position < 0 ||
      input.position > 100
    ) {
      return null;
    }
    position = input.position;
  }

  const href = isAllowedAffiliateHref(input.href, merchant, subId);
  if (!href) return null;

  const page = normalizePagePath(input.page);
  if (!page) return null;

  const label = cleanOptionalText(input.label, 160) ?? "";
  const locale = cleanOptionalText(input.locale, 16) ?? "";

  const serverNow = now();
  const rawTs = typeof input.ts === "number" && Number.isFinite(input.ts) ? input.ts : serverNow;
  const safeTs =
    Math.abs(rawTs - serverNow) <= MAX_CLOCK_SKEW_MS ? rawTs : serverNow;

  const rawSession =
    typeof input.session_id === "string" ? input.session_id.trim() : "";
  const sessionId = SESSION_ID_RE.test(rawSession) ? rawSession : null;

  const referrerHost = normalizeReferrerHost(input.referrer_host);
  const utmSource = cleanOptionalText(input.utm_source, 64);
  const aiMatch = classifyAiReferral({
    referrerHost: referrerHost ?? undefined,
    utmSource: utmSource ?? undefined,
  });

  return {
    clicked_at: new Date(safeTs).toISOString(),
    sub_id: subId,
    merchant,
    surface,
    slug,
    variant,
    position,
    label,
    locale,
    href,
    page,
    referrer_host: referrerHost,
    ai_assistant: aiMatch?.assistant ?? null,
    ai_referral_match: aiMatch?.matchType ?? null,
    utm_source: utmSource,
    utm_medium: cleanOptionalText(input.utm_medium, 64),
    utm_campaign: cleanOptionalText(input.utm_campaign, 64),
    utm_content: cleanOptionalText(input.utm_content, 64),
    country: normalizeCountryCode(meta.country),
    device_type: classifyDeviceType(meta.userAgent),
    session_id: sessionId,
  };
}

export function affiliateClickSupabaseConfig(env = process.env) {
  const rawUrl = (env.SUPABASE_URL ?? env.SAVVY_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
  const serviceRoleKey = (
    env.SUPABASE_SERVICE_ROLE_KEY ??
    env.SAVVY_SUPABASE_SERVICE_ROLE_KEY ??
    ""
  ).trim();
  if (!rawUrl || !serviceRoleKey) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }
  return { url: rawUrl, serviceRoleKey };
}

export function createClickRateLimiter({
  maxPerWindow = 30,
  windowMs = 60_000,
  maxEntries = 1000,
} = {}) {
  const recent = new Map();
  return function allowedClick(ip, now = Date.now()) {
    if (!Number.isFinite(maxPerWindow) || maxPerWindow <= 0) return false;
    for (const [key, entry] of recent) {
      if (entry.expires <= now) recent.delete(key);
    }
    const entry = recent.get(ip);
    if (entry) return ++entry.count <= maxPerWindow;
    if (maxEntries > 0) {
      if (recent.size >= maxEntries) {
        const oldestKey = recent.keys().next().value;
        if (oldestKey !== undefined) recent.delete(oldestKey);
      }
      recent.set(ip, { count: 1, expires: now + windowMs });
    }
    return true;
  };
}

export async function insertAffiliateClick(row, config, fetchImpl = fetch) {
  const postRow = async (payload) => {
    const response = await fetchImpl(`${config.url}/rest/v1/affiliate_clicks`, {
      method: "POST",
      headers: {
        apikey: config.serviceRoleKey,
        Authorization: `Bearer ${config.serviceRoleKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    return { ok: response.ok, status: response.status };
  };

  const first = await postRow(row);
  // Zero-downtime fallback if code deploys before the additive AI-column migration runs.
  if (
    !first.ok &&
    first.status === 400 &&
    row &&
    typeof row === "object" &&
    ("ai_assistant" in row || "ai_referral_match" in row)
  ) {
    const { ai_assistant: _ai, ai_referral_match: _match, ...legacyRow } = row;
    return postRow(legacyRow);
  }
  return first;
}
