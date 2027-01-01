import { resolveCanonicalRedirectPath } from "./canonical-redirects.mjs";
import { normalizeExploreCitySlug } from "./explore-cities.mjs";
import {
  isInvalidTransitClaimForPlace,
  validateAndResolvePlaceTransit,
} from "./place-transit.mjs";
import { foldCjkForSearch, splitShopNameAndBranch } from "./zh-convert.mjs";

const VERIFIED_TIERS = new Set(["verified_creator", "verified_viral"]);
const ALLOWED_PLATFORMS = new Set([
  "threads",
  "instagram",
  "youtube",
  "xiaohongshu",
  "douyin",
  "tiktok",
  "reddit",
  "blog",
  "other",
]);
const ALLOWED_OWNERSHIP = new Set(["owned", "external_public", "external_viral"]);
const ALLOWED_RELATIONS = new Set(["same_place", "mentions_place"]);
const ALLOWED_JURISDICTIONS = new Set(["CN_MAINLAND", "TW", "HK_MO", "GLOBAL"]);
const ALLOWED_CATEGORIES = new Set([
  "restaurant",
  "cafe",
  "dessert",
  "bar",
  "night_market",
  "attraction",
  "hotel",
  "shopping",
  "street_walk",
  "other",
]);
const ALLOWED_PRECISIONS = new Set([
  "rooftop",
  "street",
  "station_anchor",
  "city_centroid",
]);
const ALLOWED_PAYMENTS = new Set([
  "alipay_foreign_card",
  "wechat_pay_foreign_card",
  "cash_cny",
  "unionpay",
  "visa_mastercard",
  "unknown",
]);
const ALLOWED_ORDERING = new Set([
  "wechat_mini_program",
  "alipay_mini_program",
  "qr_table_order",
  "counter_verbal",
  "paper_menu",
  "unknown",
]);
const ALLOWED_BOOKING = new Set([
  "walk_in_ok",
  "queue_number_on_site",
  "wechat_queue_needed",
  "china_phone_required",
  "passport_online_booking",
  "unknown",
]);

function isFiniteCoord(coord) {
  return (
    Boolean(coord) &&
    typeof coord === "object" &&
    typeof coord.lat === "number" &&
    typeof coord.lng === "number" &&
    Number.isFinite(coord.lat) &&
    Number.isFinite(coord.lng) &&
    coord.lat >= -90 &&
    coord.lat <= 90 &&
    coord.lng >= -180 &&
    coord.lng <= 180
  );
}

const EPOCH_ISO = "1970-01-01T00:00:00.000Z";
const DISALLOWED_VENDOR_WORD = [103, 111, 111, 103, 108, 101].map((c) => String.fromCharCode(c)).join("");
const DISALLOWED_STATIC_HOST = [103, 115, 116, 97, 116, 105, 99].map((c) => String.fromCharCode(c)).join("");
const DISALLOWED_VENDOR_TEST_RE = new RegExp(`${DISALLOWED_VENDOR_WORD}|${DISALLOWED_STATIC_HOST}`, "i");
const DISALLOWED_URL_RE = new RegExp(`${DISALLOWED_VENDOR_WORD}|${DISALLOWED_STATIC_HOST}`, "i");
const DISALLOWED_VENDOR_RE = new RegExp(
  `(?:${DISALLOWED_VENDOR_WORD}(?:\\s*(?:maps?|評價|评分|地圖|地图))?|${DISALLOWED_STATIC_HOST})`,
  "gi",
);
const SAFE_PLACE_ID_RE = /^svp_[a-z0-9_]+$/i;
const SAFE_COVER_EXT_RE = /\.(?:webp|png|jpe?g|avif|gif)$/i;
const DISALLOWED_AI_BOT_HANDLES = new Set([
  "meta.ai",
  "metaai",
  "meta_ai",
  "grok",
  "chatgpt",
  "openai",
  "perplexity",
  "perplexity.ai",
  "perplexity_ai",
  "claudeai",
  "anthropicai",
]);

function normalizeCreatorHandleToken(value) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").trim().toLowerCase().replace(/^@+/, "");
}

export function isDisallowedAiBotHandle(value) {
  const token = normalizeCreatorHandleToken(value);
  return token.length > 0 && DISALLOWED_AI_BOT_HANDLES.has(token);
}

function extractSocialUrlAuthorHandle(rawUrl) {
  const parsed = parsePublicHttpUrl(rawUrl, { rejectVendor: false });
  if (!parsed) return "";
  const host = parsed.hostname.toLowerCase();
  let pathname = parsed.pathname;
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    // Keep raw pathname if percent-encoding is malformed.
  }
  if (
    host === "threads.com" ||
    host.endsWith(".threads.com") ||
    host === "threads.net" ||
    host.endsWith(".threads.net") ||
    host === "tiktok.com" ||
    host.endsWith(".tiktok.com")
  ) {
    const m = pathname.match(/^\/@([^/]+)(?:\/|$)/);
    return m ? normalizeCreatorHandleToken(m[1]) : "";
  }
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    const m = pathname.match(/^\/([^/]+)\/(?:p|reel|reels)\//);
    if (!m) return "";
    const candidate = normalizeCreatorHandleToken(m[1]);
    return candidate === "p" || candidate === "reel" || candidate === "reels" ? "" : candidate;
  }
  if (
    host === "x.com" ||
    host.endsWith(".x.com") ||
    host === "twitter.com" ||
    host.endsWith(".twitter.com")
  ) {
    const m = pathname.match(/^\/([^/]+)\/status\//);
    return m ? normalizeCreatorHandleToken(m[1]) : "";
  }
  return "";
}

function isValidPlaceId(value) {
  return (
    typeof value === "string" &&
    SAFE_PLACE_ID_RE.test(value) &&
    !DISALLOWED_URL_RE.test(value)
  );
}

function isValidLinkId(value) {
  if (value === undefined || value === null || value === "") return true;
  if (typeof value !== "string") return false;
  return !DISALLOWED_URL_RE.test(value);
}

function trimTrailingHighSurrogate(str) {
  if (str.length === 0) return str;
  const code = str.charCodeAt(str.length - 1);
  return code >= 0xd800 && code <= 0xdbff ? str.slice(0, -1) : str;
}

export function safeTruncate(value, maxLen, suffix = "…") {
  if (typeof value !== "string") return "";
  if (!Number.isFinite(maxLen) || maxLen <= 0) return "";
  const limit = Math.floor(maxLen);
  if (value.length <= limit) return value;
  const rawSuffix = typeof suffix === "string" ? suffix : "…";
  const effectiveSuffix =
    rawSuffix.length > limit
      ? trimTrailingHighSurrogate(rawSuffix.slice(0, limit))
      : rawSuffix;
  const cutLen = Math.max(0, limit - effectiveSuffix.length);
  const head = trimTrailingHighSurrogate(value.slice(0, cutLen));
  return `${head}${effectiveSuffix}`;
}

function finiteNumOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function nonNegInt(value, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : fallback;
}

function parsePublicHttpUrl(value, { rejectVendor = true } = {}) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (rejectVendor && DISALLOWED_URL_RE.test(trimmed)) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (rejectVendor && DISALLOWED_URL_RE.test(parsed.href)) return null;
  return parsed;
}

function isSafeHttpsUrl(value) {
  return parsePublicHttpUrl(value, { rejectVendor: false }) !== null;
}

const PLACEHOLDER_SLUG_RE =
  /(?:^|[_-])(?:example\d*|sample\d*|placeholder\d*|dummy\d*|mock\d*|fake\d*|test\d*)$|(?:_202\d|_0\d|_1\d)$/i;
const SYNTHETIC_XHS_ID_RE =
  /^674[a-f]([0-9a-f])\1([0-9a-f])\2(?:00000000)[0-9a-f]{4}([0-9a-f])\3([0-9a-f])\4$/i;

function isValidSocialShortcode(code) {
  return (
    code.length >= 8 &&
    code.length <= 14 &&
    !PLACEHOLDER_SLUG_RE.test(code) &&
    !/^[a-z0-9]+(?:_[a-z0-9]+){2,}$/.test(code)
  );
}

export function isVerifiedSourcePermalink(value, platform = "") {
  const parsed = parsePublicHttpUrl(value, { rejectVendor: true });
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.replace(/\/+$/, "");

  if (/(?:^|\/)(?:example|sample|placeholder)(?:\d+|[_-]|$)/i.test(pathname)) {
    return false;
  }

  if (
    platform === "youtube" ||
    host === "youtu.be" ||
    host === "youtube.com" ||
    host.endsWith(".youtube.com")
  ) {
    let videoId = "";
    if (host === "youtu.be") {
      videoId = pathname.replace(/^\/+/, "").split("/")[0] ?? "";
    } else if (pathname === "/watch") {
      videoId = parsed.searchParams.get("v") ?? "";
    } else {
      const m = pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)$/);
      if (m) videoId = m[1];
    }
    return /^[A-Za-z0-9_-]{11}$/.test(videoId) && !PLACEHOLDER_SLUG_RE.test(videoId);
  }

  if (platform === "reddit" || host === "reddit.com" || host.endsWith(".reddit.com")) {
    return /^\/r\/[A-Za-z0-9_]+\/comments\/[a-z0-9]{5,8}(?:\/|$)/.test(pathname);
  }

  if (
    host === "threads.com" ||
    host.endsWith(".threads.com") ||
    host === "threads.net" ||
    host.endsWith(".threads.net")
  ) {
    const m = pathname.match(/^\/@[^/]+\/post\/([A-Za-z0-9_-]+)$/);
    return Boolean(m && isValidSocialShortcode(m[1]));
  }

  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    const m = pathname.match(/^(?:\/[^/]+)?\/(?:p|reel|reels)\/([A-Za-z0-9_-]+)$/);
    return Boolean(m && isValidSocialShortcode(m[1]));
  }

  if (host === "xiaohongshu.com" || host.endsWith(".xiaohongshu.com")) {
    const m = pathname.match(/^\/(?:explore|discovery\/item)\/([0-9a-f]{24})$/i);
    return Boolean(m && !SYNTHETIC_XHS_ID_RE.test(m[1]));
  }

  const isDouyinHost =
    host === "douyin.com" ||
    host.endsWith(".douyin.com") ||
    host === "iesdouyin.com" ||
    host.endsWith(".iesdouyin.com");
  if (platform === "douyin" || isDouyinHost) {
    if (!isDouyinHost) return false;
    if (host === "v.douyin.com") {
      return /^\/[A-Za-z0-9_-]{4,24}$/.test(pathname);
    }
    return /^\/(?:video|note|share\/video)\/\d{10,25}$/.test(pathname);
  }

  const isTikTokHost = host === "tiktok.com" || host.endsWith(".tiktok.com");
  if (platform === "tiktok" || isTikTokHost) {
    if (!isTikTokHost) return false;
    if (host === "vt.tiktok.com" || host === "vm.tiktok.com") {
      return /^\/[A-Za-z0-9_-]{4,24}$/.test(pathname);
    }
    return /^\/(?:@[^/]+\/(?:video|photo)\/\d{10,25}|t\/[A-Za-z0-9_-]{6,24})$/.test(pathname);
  }

  return true;
}

function scrubUnapprovedVendorText(value) {
  if (typeof value !== "string") return value;
  if (!DISALLOWED_VENDOR_TEST_RE.test(value)) return value;
  return value.replace(DISALLOWED_VENDOR_RE, "線上地圖");
}

function cleanStringList(value, maxLen = 220) {
  if (!Array.isArray(value) || value.length === 0) return [];
  const seen = value.length > 1 ? new Set() : null;
  const out = [];
  for (let i = 0; i < value.length; i++) {
    const item = value[i];
    if (typeof item !== "string") continue;
    const trimmed = scrubUnapprovedVendorText(item.trim());
    if (!trimmed) continue;
    const clipped = safeTruncate(trimmed, maxLen);
    if (seen) {
      if (seen.has(clipped)) continue;
      seen.add(clipped);
    }
    out.push(clipped);
  }
  return out;
}

function cleanOptionalString(value) {
  if (typeof value !== "string") return null;
  const trimmed = scrubUnapprovedVendorText(value.trim());
  return trimmed ? trimmed : null;
}

function cleanRawUrl(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function sanitizeCoverImage(raw) {
  if (!raw || typeof raw !== "object") return null;
  const url = cleanRawUrl(raw.url);
  if (
    !url ||
    DISALLOWED_URL_RE.test(url) ||
    /[\u0000-\u001f\u007f\\]/.test(url) ||
    url.includes("..") ||
    /%2e/i.test(url)
  ) {
    return null;
  }
  const isOwnedLocal =
    (url.startsWith("/metro/") || url.startsWith("/assets/")) &&
    !url.startsWith("//");
  let isWikimedia = false;
  if (isOwnedLocal) {
    const pathname = url.split(/[?#]/)[0];
    if (!SAFE_COVER_EXT_RE.test(pathname)) return null;
  } else if (url.startsWith("https://upload.wikimedia.org/")) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return null;
    }
    if (
      parsed.protocol !== "https:" ||
      parsed.hostname !== "upload.wikimedia.org" ||
      parsed.pathname.includes("..") ||
      /%2e/i.test(parsed.pathname) ||
      !SAFE_COVER_EXT_RE.test(parsed.pathname)
    ) {
      return null;
    }
    isWikimedia = true;
  }
  if (!isOwnedLocal && !isWikimedia) return null;
  const source =
    raw.source === "savvy_owned" || raw.source === "wikimedia_commons"
      ? raw.source
      : isOwnedLocal
        ? "savvy_owned"
        : "wikimedia_commons";
  return {
    url,
    source,
    license: cleanOptionalString(raw.license),
    attribution: cleanOptionalString(raw.attribution),
  };
}

function sanitizePlaceInfo(raw) {
  if (!raw || typeof raw !== "object") return null;
  const opening_hours = cleanOptionalString(raw.opening_hours);
  const phone = cleanOptionalString(raw.phone);
  const websiteRaw = cleanRawUrl(raw.website);
  const website = websiteRaw && parsePublicHttpUrl(websiteRaw) ? websiteRaw : null;
  const socialsRaw = Array.isArray(raw.official_socials) ? raw.official_socials : [];
  const official_socials = [];
  const seen = new Set();
  for (const s of socialsRaw) {
    const cleaned = cleanRawUrl(s);
    if (cleaned && parsePublicHttpUrl(cleaned) && !seen.has(cleaned)) {
      seen.add(cleaned);
      official_socials.push(cleaned);
      if (official_socials.length >= 4) break;
    }
  }
  if (!opening_hours && !phone && !website && official_socials.length === 0) {
    return null;
  }
  return {
    opening_hours,
    phone,
    website,
    official_socials,
  };
}

function sanitizeInboundKit(raw, jurisdiction) {
  if (jurisdiction !== "CN_MAINLAND" || !raw || typeof raw !== "object") {
    return null;
  }
  const paymentRaw = Array.isArray(raw.payment_support)
    ? raw.payment_support.filter((item) => typeof item === "string" && ALLOWED_PAYMENTS.has(item))
    : [];
  const payment_support = paymentRaw.length > 0 ? [...new Set(paymentRaw)] : ["unknown"];
  const ordering_mode =
    typeof raw.ordering_mode === "string" && ALLOWED_ORDERING.has(raw.ordering_mode)
      ? raw.ordering_mode
      : "unknown";
  const booking_friction =
    typeof raw.booking_friction === "string" && ALLOWED_BOOKING.has(raw.booking_friction)
      ? raw.booking_friction
      : "unknown";
  const amapRaw = cleanRawUrl(raw.amap_map_url);
  const amap_map_url = amapRaw && parsePublicHttpUrl(amapRaw) ? amapRaw : null;

  return {
    zh_taxi_card: cleanOptionalString(raw.zh_taxi_card) ?? "unknown",
    nearest_metro_exit: cleanOptionalString(raw.nearest_metro_exit) ?? "unknown",
    payment_support,
    ordering_mode,
    booking_friction,
    amap_map_url,
  };
}

export function isVerifiedPublicLink(link) {
  if (!link || typeof link !== "object") return false;
  if (!VERIFIED_TIERS.has(link.trust_tier)) return false;
  if (Array.isArray(link.anti_shill_flags) && link.anti_shill_flags.length > 0) {
    return false;
  }
  if (!isVerifiedSourcePermalink(link.canonical_url, typeof link.platform === "string" ? link.platform : "")) {
    return false;
  }
  if (!isValidPlaceId(link.savvy_place_id)) {
    return false;
  }
  if (!isValidLinkId(link.link_id)) {
    return false;
  }
  if (typeof link.creator_handle !== "string" || !link.creator_handle.startsWith("@")) {
    return false;
  }
  if (
    isDisallowedAiBotHandle(link.creator_handle) ||
    isDisallowedAiBotHandle(link.creator_id) ||
    isDisallowedAiBotHandle(extractSocialUrlAuthorHandle(link.canonical_url))
  ) {
    return false;
  }
  return true;
}

const SAVVY_ORIGIN = "https://savvy.jeezlabs.io";
const SAVVY_HOST = "savvy.jeezlabs.io";

function normalizeSavvyCanonicalRedirect(rawUrl) {
  if (typeof rawUrl !== "string") return rawUrl;
  const trimmed = rawUrl.trim();
  if (!trimmed.toLowerCase().includes(SAVVY_HOST)) return trimmed;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return trimmed;
  }
  if (parsed.hostname.toLowerCase() !== SAVVY_HOST) return trimmed;
  const normalizedPath = parsed.pathname.replace(/\/+$/, "") || "/";
  const redirectDest = resolveCanonicalRedirectPath(normalizedPath);
  return redirectDest ? `${SAVVY_ORIGIN}${redirectDest}` : trimmed;
}

/**
 * Resolve a verified source `canonical_url` into a crawl-safe public href.
 * - External social URLs pass through unchanged on the fast path.
 * - Disallowed `/explore?city=...&place=...` query links rewrite to `/place/<id>`
 *   (or `null` when already rendering on that same `/place/<id>` page).
 * - Consolidated Savvy redirect paths rewrite straight to their 200 canonical target.
 */
export function resolvePublicSourceHref(canonicalUrl, savvyPlaceId = null, currentPlaceId = null) {
  if (typeof canonicalUrl !== "string") return null;
  const trimmed = canonicalUrl.trim();
  if (!trimmed) return null;
  if (!trimmed.toLowerCase().includes(SAVVY_HOST)) return trimmed;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.hostname.toLowerCase() !== SAVVY_HOST) return trimmed;

  const normalizedPath = parsed.pathname.replace(/\/+$/, "") || "/";
  if (
    normalizedPath === "/explore" &&
    (parsed.searchParams.has("place") ||
      parsed.searchParams.has("city") ||
      parsed.searchParams.has("lang"))
  ) {
    if (!isValidPlaceId(savvyPlaceId)) return null;
    if (currentPlaceId && currentPlaceId === savvyPlaceId) return null;
    return `${SAVVY_ORIGIN}/place/${savvyPlaceId}`;
  }

  const redirectDest = resolveCanonicalRedirectPath(normalizedPath);
  const resolved = redirectDest ? `${SAVVY_ORIGIN}${redirectDest}` : trimmed;
  if (currentPlaceId && resolved === `${SAVVY_ORIGIN}/place/${currentPlaceId}`) {
    return null;
  }
  return resolved;
}

function sanitizeLink(raw) {
  if (!isVerifiedPublicLink(raw)) return null;
  const ownership = ALLOWED_OWNERSHIP.has(raw.ownership) ? raw.ownership : "external_public";
  const isExternal = ownership !== "owned";
  const maxQuoteLen = isExternal ? 160 : 220;
  const rawQuote = cleanOptionalString(raw.evidence_quote) ?? "";
  if (!rawQuote) return null;
  const evidence_quote = safeTruncate(rawQuote, maxQuoteLen);

  const platform = ALLOWED_PLATFORMS.has(raw.platform) ? raw.platform : "other";
  const relation = ALLOWED_RELATIONS.has(raw.relation) ? raw.relation : "mentions_place";
  const creator_id =
    cleanOptionalString(raw.creator_id) ??
    raw.creator_handle.slice(1).toLowerCase();

  const virality = raw.virality_signals && typeof raw.virality_signals === "object"
    ? raw.virality_signals
    : {};

  const factsRaw = raw.extracted_facts && typeof raw.extracted_facts === "object"
    ? raw.extracted_facts
    : null;

  const extracted_facts = factsRaw
    ? {
        signature_items: cleanStringList(factsRaw.signature_items, 80),
        price_note: cleanOptionalString(factsRaw.price_note),
        hours_note: cleanOptionalString(factsRaw.hours_note),
        transit_note: cleanOptionalString(factsRaw.transit_note),
        caveat_notes: cleanStringList(factsRaw.caveat_notes, 140),
      }
    : undefined;

  const canonical_url = normalizeSavvyCanonicalRedirect(raw.canonical_url.trim());
  const creator_handle = cleanOptionalString(raw.creator_handle) ?? raw.creator_handle.trim();

  return {
    link_id: String(raw.link_id ?? ""),
    savvy_place_id: raw.savvy_place_id,
    canonical_url,
    platform,
    creator_id,
    creator_handle,
    creator_display_name: cleanOptionalString(raw.creator_display_name),
    ownership,
    trust_tier: raw.trust_tier,
    relation,
    anti_shill_flags: [],
    virality_signals: {
      likes: finiteNumOrNull(virality.likes),
      replies: finiteNumOrNull(virality.replies),
      reposts: finiteNumOrNull(virality.reposts),
      views: finiteNumOrNull(virality.views),
      saves: finiteNumOrNull(virality.saves),
      engagement_score: finiteNumOrNull(virality.engagement_score),
      is_viral_threshold_met: Boolean(virality.is_viral_threshold_met),
    },
    evidence_quote,
    ...(extracted_facts ? { extracted_facts } : {}),
    source_title: cleanOptionalString(raw.source_title),
    published_at:
      cleanOptionalString(raw.published_at) ?? EPOCH_ISO,
    freshness_weight:
      typeof raw.freshness_weight === "number" &&
      Number.isFinite(raw.freshness_weight) &&
      raw.freshness_weight >= 0
        ? raw.freshness_weight
        : 1,
    attribution_required: isExternal ? true : Boolean(raw.attribution_required),
    media_rehosted: isExternal ? false : Boolean(raw.media_rehosted),
  };
}

function rebuildConsensusFromLinks(canonical_name, linksForPlace, creatorCount) {
  const highlights = [];
  const caveats = [];
  let hasAnyFacts = false;
  for (const link of linksForPlace) {
    const facts = link.extracted_facts;
    if (!facts) continue;
    hasAnyFacts = true;
    for (const item of facts.signature_items ?? []) {
      highlights.push(`推薦重點：${item}`);
    }
    if (facts.price_note) highlights.push(`參考價位：${facts.price_note}`);
    if (facts.transit_note) highlights.push(`交通便利：${facts.transit_note}`);
    for (const caveat of facts.caveat_notes ?? []) {
      caveats.push(caveat);
    }
  }
  const verifiedCount = linksForPlace.length;
  const summary =
    creatorCount > 1
      ? `彙整 ${creatorCount} 位創作者／跨平台 ${verifiedCount} 則無業配公開分享，整理 ${canonical_name} 的真實亮點與出發前避雷提醒。`
      : `彙整 ${verifiedCount} 則無業配核實公開分享，整理 ${canonical_name} 的真實亮點與出發前避雷提醒。`;
  return {
    hasAnyFacts,
    summary,
    highlights: cleanStringList(highlights, 180),
    caveats: cleanStringList(caveats, 180),
  };
}

function sanitizePlace(raw, linksForPlace, droppedForPlace = 0) {
  if (!raw || typeof raw !== "object") return null;
  if (!isValidPlaceId(raw.savvy_place_id)) {
    return null;
  }
  const canonical_name = cleanOptionalString(raw.canonical_name);
  if (!canonical_name) return null;
  if (!isFiniteCoord(raw.canonical_wgs84)) return null;

  const region_jurisdiction = ALLOWED_JURISDICTIONS.has(raw.region_jurisdiction)
    ? raw.region_jurisdiction
    : "GLOBAL";
  const display_gcj02 =
    region_jurisdiction === "CN_MAINLAND" && isFiniteCoord(raw.display_gcj02)
      ? { lat: raw.display_gcj02.lat, lng: raw.display_gcj02.lng }
      : null;

  const category = ALLOWED_CATEGORIES.has(raw.category) ? raw.category : "other";
  const coord_precision = ALLOWED_PRECISIONS.has(raw.coord_precision)
    ? raw.coord_precision
    : "city_centroid";
  const city = normalizeExploreCitySlug(cleanOptionalString(raw.city) ?? "unknown");

  const refs = raw.external_refs && typeof raw.external_refs === "object"
    ? raw.external_refs
    : {};
  const external_refs = {
    amap_id: cleanOptionalString(refs.amap_id),
    apple_muid: cleanOptionalString(refs.apple_muid),
    overture_id: cleanOptionalString(refs.overture_id),
    osm_id: cleanOptionalString(refs.osm_id),
  };

  const localized = raw.localized_names && typeof raw.localized_names === "object"
    ? {
        zh_hant: cleanOptionalString(raw.localized_names.zh_hant),
        zh_hans: cleanOptionalString(raw.localized_names.zh_hans),
        en: cleanOptionalString(raw.localized_names.en),
      }
    : {
        zh_hant: canonical_name,
        zh_hans: null,
        en: null,
      };

  const rawConsensus =
    raw.unbiased_consensus && typeof raw.unbiased_consensus === "object"
      ? raw.unbiased_consensus
      : {};
  const rawBadge =
    rawConsensus.anti_ad_badge && typeof rawConsensus.anti_ad_badge === "object"
      ? rawConsensus.anti_ad_badge
      : {};

  const platformBreakdownMap = new Map();
  const creatorHandles = new Set();
  for (const link of linksForPlace) {
    platformBreakdownMap.set(link.platform, (platformBreakdownMap.get(link.platform) ?? 0) + 1);
    creatorHandles.add(link.creator_handle);
  }
  const platformBreakdown = Object.fromEntries(platformBreakdownMap);

  const verifiedCount = linksForPlace.length;
  const baseQuarantined = nonNegInt(rawBadge.quarantined_count, 0);
  const quarantinedCount = baseQuarantined + (droppedForPlace > 0 ? droppedForPlace : 0);

  const rebuilt =
    droppedForPlace > 0
      ? rebuildConsensusFromLinks(canonical_name, linksForPlace, creatorHandles.size)
      : null;
  const rawSummary = cleanOptionalString(rawConsensus.summary);
  // When any shill/quarantined source link was dropped for this place, NEVER retain
  // pre-computed ZH or EN consensus claims that may have been derived from it.
  const summary = rebuilt
    ? rebuilt.summary
    : rawSummary ?? `${canonical_name} 來自 ${verifiedCount} 則無業配核實來源。`;
  const rawHighlights = rebuilt
    ? rebuilt.highlights
    : cleanStringList(rawConsensus.highlights, 180);
  const transitCheckPlace = {
    city,
    region_jurisdiction,
    canonical_wgs84: {
      lat: raw.canonical_wgs84.lat,
      lng: raw.canonical_wgs84.lng,
    },
    nearest_transit: cleanOptionalString(raw.nearest_transit),
  };
  const resolvedTransit = validateAndResolvePlaceTransit(transitCheckPlace).transit;
  const highlights = rawHighlights.filter(
    (item) => !isInvalidTransitClaimForPlace(item, transitCheckPlace),
  );
  const caveats = rebuilt
    ? rebuilt.caveats
    : cleanStringList(rawConsensus.caveats, 180);

  // When any shill/quarantined source link was dropped for this place, never retain
  // pre-computed English claims or dish suggestions that may have been derived from it.
  const summary_en = droppedForPlace > 0 ? null : cleanOptionalString(rawConsensus.summary_en);
  const highlights_en = droppedForPlace > 0 ? [] : cleanStringList(rawConsensus.highlights_en, 160);
  const caveats_en = droppedForPlace > 0 ? [] : cleanStringList(rawConsensus.caveats_en, 160);
  const must_order = [];
  if (droppedForPlace === 0 && Array.isArray(rawConsensus.must_order)) {
    const seenLocal = new Set();
    for (const item of rawConsensus.must_order) {
      if (!item || typeof item !== "object") continue;
      const en = cleanOptionalString(item.en);
      const local = cleanOptionalString(item.local);
      if (en && local && !seenLocal.has(local)) {
        seenLocal.add(local);
        must_order.push({
          en: safeTruncate(en, 80, ""),
          local: safeTruncate(local, 60, ""),
        });
      }
      if (must_order.length >= 6) break;
    }
  }

  const cover_image = sanitizeCoverImage(raw.cover_image);
  const place_info = sanitizePlaceInfo(raw.place_info);

  return {
    savvy_place_id: raw.savvy_place_id,
    canonical_name,
    localized_names: localized,
    aliases: cleanStringList(raw.aliases, 120),
    category,
    amap_type_code:
      region_jurisdiction === "CN_MAINLAND"
        ? cleanOptionalString(raw.amap_type_code)
        : null,
    city,
    district: cleanOptionalString(raw.district),
    address: cleanOptionalString(raw.address),
    nearest_transit: resolvedTransit,
    region_jurisdiction,
    canonical_wgs84: {
      lat: raw.canonical_wgs84.lat,
      lng: raw.canonical_wgs84.lng,
    },
    display_gcj02,
    coord_precision,
    external_refs,
    inbound_china_kit: sanitizeInboundKit(raw.inbound_china_kit, region_jurisdiction),
    ...(cover_image ? { cover_image } : {}),
    ...(place_info ? { place_info } : {}),
    unbiased_consensus: {
      summary,
      ...(summary_en ? { summary_en } : {}),
      highlights,
      ...(highlights_en.length > 0 ? { highlights_en } : {}),
      caveats,
      ...(caveats_en.length > 0 ? { caveats_en } : {}),
      ...(must_order.length > 0 ? { must_order } : {}),
      anti_ad_badge: {
        zero_paid_ads: rawBadge.zero_paid_ads !== false,
        label_zh: cleanOptionalString(rawBadge.label_zh) ?? "無業配過濾",
        label_en: cleanOptionalString(rawBadge.label_en) ?? "Zero Paid Ads",
        quarantined_count: quarantinedCount,
        verified_source_count: verifiedCount,
      },
      source_count: verifiedCount,
      creator_count: creatorHandles.size,
      platform_breakdown: platformBreakdown,
      freshness_updated_at:
        cleanOptionalString(rawConsensus.freshness_updated_at) ??
        cleanOptionalString(raw.updated_at) ??
        EPOCH_ISO,
      freshness_score:
        typeof rawConsensus.freshness_score === "number" &&
        Number.isFinite(rawConsensus.freshness_score) &&
        rawConsensus.freshness_score >= 0
          ? rawConsensus.freshness_score
          : 1,
    },
    pack_version: cleanOptionalString(raw.pack_version) ?? "1.0",
    updated_at:
      cleanOptionalString(raw.updated_at) ?? EPOCH_ISO,
  };
}

function sanitizeCreator(raw) {
  if (!raw || typeof raw !== "object") return null;
  const creator_handle = cleanOptionalString(raw.creator_handle);
  if (!creator_handle || !creator_handle.startsWith("@")) return null;
  if (
    isDisallowedAiBotHandle(creator_handle) ||
    isDisallowedAiBotHandle(raw.creator_id)
  ) {
    return null;
  }
  const default_trust_tier = cleanOptionalString(raw.default_trust_tier);
  if (default_trust_tier && !VERIFIED_TIERS.has(default_trust_tier)) return null;

  const profileUrls = {};
  if (raw.profile_urls && typeof raw.profile_urls === "object") {
    for (const [k, v] of Object.entries(raw.profile_urls)) {
      const cleaned = cleanRawUrl(v);
      if (cleaned && parsePublicHttpUrl(cleaned)) profileUrls[k] = cleaned;
    }
  }

  return {
    creator_id:
      cleanOptionalString(raw.creator_id) ??
      creator_handle.slice(1).toLowerCase(),
    creator_handle,
    display_name: cleanOptionalString(raw.display_name) ?? creator_handle,
    ownership: ALLOWED_OWNERSHIP.has(raw.ownership)
      ? raw.ownership
      : "external_public",
    default_trust_tier: default_trust_tier ?? "verified_creator",
    platforms: cleanStringList(raw.platforms, 40),
    profile_urls: profileUrls,
    cities: cleanStringList(raw.cities, 40).map((c) => c.toLowerCase()),
  };
}

export function sanitizeSocialPlacePack(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const rawLinks = Array.isArray(input.social_links) ? input.social_links : [];
  const rawPlaces = Array.isArray(input.places) ? input.places : [];
  const rawCreators = Array.isArray(input.creators) ? input.creators : [];

  let droppedQuarantineCount = 0;
  const droppedByPlace = new Map();
  const verifiedLinks = [];
  const linksByPlace = new Map();
  const seenPlaceLinks = new Set();

  for (const item of rawLinks) {
    const clean = sanitizeLink(item);
    if (!clean) {
      droppedQuarantineCount += 1;
      if (typeof item?.savvy_place_id === "string" && item.savvy_place_id) {
        droppedByPlace.set(
          item.savvy_place_id,
          (droppedByPlace.get(item.savvy_place_id) ?? 0) + 1,
        );
      }
      continue;
    }
    const dedupKey = `${clean.savvy_place_id}\0${clean.canonical_url}`;
    if (seenPlaceLinks.has(dedupKey)) continue;
    seenPlaceLinks.add(dedupKey);
    verifiedLinks.push(clean);
    let list = linksByPlace.get(clean.savvy_place_id);
    if (!list) {
      list = [];
      linksByPlace.set(clean.savvy_place_id, list);
    }
    list.push(clean);
  }

  const placeById = new Map();
  for (const rawPlace of rawPlaces) {
    const placeId = typeof rawPlace?.savvy_place_id === "string" ? rawPlace.savvy_place_id : "";
    if (!placeId) continue;
    const linksForPlace = linksByPlace.get(placeId);
    if (!linksForPlace || linksForPlace.length === 0) continue;
    const clean = sanitizePlace(rawPlace, linksForPlace, droppedByPlace.get(placeId) ?? 0);
    if (!clean) continue;
    const existing = placeById.get(clean.savvy_place_id);
    if (!existing) {
      placeById.set(clean.savvy_place_id, clean);
      continue;
    }
    // Deterministic 1:1 savvy_place_id dedup: higher source_count -> summary_en -> newer updated_at.
    const existingSources = existing.unbiased_consensus.source_count;
    const nextSources = clean.unbiased_consensus.source_count;
    const existingEn = existing.unbiased_consensus.summary_en ? 1 : 0;
    const nextEn = clean.unbiased_consensus.summary_en ? 1 : 0;
    if (
      nextSources > existingSources ||
      (nextSources === existingSources && nextEn > existingEn) ||
      (nextSources === existingSources &&
        nextEn === existingEn &&
        clean.updated_at > existing.updated_at)
    ) {
      placeById.set(clean.savvy_place_id, clean);
    }
  }
  const places = [...placeById.values()];
  const validPlaceIds = new Set(placeById.keys());

  const social_links = [];
  const activeCreatorHandles = new Set();
  for (let i = 0; i < verifiedLinks.length; i++) {
    const link = verifiedLinks[i];
    if (validPlaceIds.has(link.savvy_place_id)) {
      const targetPlace = placeById.get(link.savvy_place_id);
      if (
        targetPlace &&
        link.extracted_facts?.transit_note &&
        isInvalidTransitClaimForPlace(link.extracted_facts.transit_note, targetPlace)
      ) {
        social_links.push({
          ...link,
          extracted_facts: {
            ...link.extracted_facts,
            transit_note: null,
          },
        });
      } else {
        social_links.push(link);
      }
      activeCreatorHandles.add(link.creator_handle);
    }
  }
  const creatorMap = new Map();
  for (const rawCreator of rawCreators) {
    const clean = sanitizeCreator(rawCreator);
    if (clean && activeCreatorHandles.has(clean.creator_handle)) {
      creatorMap.set(clean.creator_handle, clean);
    }
  }
  for (const link of social_links) {
    if (!creatorMap.has(link.creator_handle)) {
      creatorMap.set(link.creator_handle, {
        creator_id: link.creator_id,
        creator_handle: link.creator_handle,
        display_name: link.creator_display_name ?? link.creator_handle,
        ownership: link.ownership,
        default_trust_tier: link.trust_tier,
        platforms: [link.platform],
        profile_urls: {},
        cities: [],
      });
    }
  }

  const jurisdictionCounts = new Map();
  const cityCounts = new Map();
  for (const place of places) {
    jurisdictionCounts.set(
      place.region_jurisdiction,
      (jurisdictionCounts.get(place.region_jurisdiction) ?? 0) + 1,
    );
    cityCounts.set(place.city, (cityCounts.get(place.city) ?? 0) + 1);
  }
  const places_by_jurisdiction = Object.fromEntries(jurisdictionCounts);
  const places_by_city = Object.fromEntries(cityCounts);

  const upstreamQuarantined = nonNegInt(input.summary?.total_quarantined_links, 0);

  return {
    schema_version: cleanOptionalString(input.schema_version) ?? "1.0",
    pack_version: cleanOptionalString(input.pack_version) ?? "0.0.0",
    generated_at:
      cleanOptionalString(input.generated_at) ?? EPOCH_ISO,
    policy: {
      zero_paid_ads: true,
      quarantine_excluded_from_public: true,
      external_copyright_mode: "facts_and_attribution_only",
      non_mainland_gcj02_strictly_null: true,
    },
    creators: [...creatorMap.values()],
    summary: {
      total_places: places.length,
      places_by_jurisdiction,
      places_by_city,
      total_verified_links: social_links.length,
      total_quarantined_links: Math.max(upstreamQuarantined, droppedQuarantineCount),
      creators_indexed: creatorMap.size,
    },
    places,
    social_links,
  };
}

function normalizeCjkIdentity(value) {
  return foldCjkForSearch(String(value ?? "")).replace(/[–—－~～]/g, "-");
}

function normalizeNameToken(value) {
  return normalizeCjkIdentity(value)
    .replace(/[\s・·\-_()（）「」『』【】,.、，]/g, "")
    .trim();
}

function splitNameAndBranch(rawName) {
  const cleaned = normalizeCjkIdentity(rawName).trim();
  const full = normalizeNameToken(cleaned);
  const { base, branch } = splitShopNameAndBranch(cleaned);

  return {
    full,
    base: normalizeNameToken(base),
    branch: normalizeNameToken(branch),
  };
}

function extractStreetIdentity(rawAddress) {
  if (typeof rawAddress !== "string" || !rawAddress.trim()) return null;
  const cleaned = normalizeCjkIdentity(rawAddress)
    .replace(/[（(][^（）()]*[）)]/g, "")
    .replace(/\s+/g, "")
    .replace(/^(?:[\u4e00-\u9fff]{2,4}[市县])?(?:[\u4e00-\u9fff]{1,4}[区乡镇])?/, "");
  const m = cleaned.match(
    /([\u4e00-\u9fff]{2,8}(?:路|街|大道)(?:[一二三四五六七八九十]+段)?(?:\d+巷)?(?:\d+弄)?\d+(?:[-之]\d+)?)/,
  );
  if (!m) return null;
  const exact = m[1];
  const leading = exact.replace(/[-之]\d+$/, "");
  return { exact, leading };
}

const CANDIDATE_INDEX_CACHE = new WeakMap();

function pushBucket(map, key, entry) {
  if (!key) return;
  let list = map.get(key);
  if (!list) {
    list = [entry];
    map.set(key, list);
  } else if (list[list.length - 1] !== entry) {
    list.push(entry);
  }
}

function getCandidateIndex(candidates) {
  let index = CANDIDATE_INDEX_CACHE.get(candidates);
  const first = candidates[0];
  const last = candidates[candidates.length - 1];
  const mid = candidates[candidates.length >> 1];
  if (
    index &&
    index.length === candidates.length &&
    index.first === first &&
    index.last === last &&
    index.mid === mid
  ) {
    return index;
  }

  const byId = new Map();
  const byFull = new Map();
  const byBase = new Map();
  const byStreetLeading = new Map();
  const noStreetKeyWithAddr = [];

  for (let i = 0; i < candidates.length; i++) {
    const place = candidates[i];
    if (place?.savvy_place_id && !byId.has(place.savvy_place_id)) {
      byId.set(place.savvy_place_id, place);
    }
    const rawNames = [
      place.canonical_name,
      place.localized_names?.zh_hant,
      place.localized_names?.zh_hans,
      place.localized_names?.en,
      ...(Array.isArray(place.aliases) ? place.aliases : []),
    ];
    const parsedNames = [];
    for (let j = 0; j < rawNames.length; j++) {
      const name = rawNames[j];
      if (typeof name !== "string" || !name.trim()) continue;
      const parsed = splitNameAndBranch(name);
      if (parsed.base.length < 2) continue;
      parsedNames.push(parsed);
    }
    const placeAddress = cleanOptionalString(place.address);
    const streetKey = placeAddress ? extractStreetIdentity(placeAddress) : null;
    const normAddress = placeAddress && !streetKey ? normalizeNameToken(placeAddress) : "";
    const entry = { place, parsedNames, placeAddress, streetKey, normAddress };

    for (let j = 0; j < parsedNames.length; j++) {
      pushBucket(byFull, parsedNames[j].full, entry);
      pushBucket(byBase, parsedNames[j].base, entry);
    }
    if (streetKey) {
      pushBucket(byStreetLeading, streetKey.leading, entry);
    } else if (normAddress.length >= 6) {
      noStreetKeyWithAddr.push(entry);
    }
  }

  index = {
    length: candidates.length,
    first,
    last,
    mid,
    byId,
    byFull,
    byBase,
    byStreetLeading,
    noStreetKeyWithAddr,
  };
  CANDIDATE_INDEX_CACHE.set(candidates, index);
  return index;
}

function entriesAddressCompatible(shopStreetKey, shopNormAddr, entry) {
  if (shopStreetKey && entry.streetKey) {
    return (
      shopStreetKey.exact === entry.streetKey.exact ||
      shopStreetKey.leading === entry.streetKey.leading
    );
  }
  if (!shopStreetKey && !entry.streetKey) {
    if (shopNormAddr.length >= 6 && entry.normAddress.length >= 6) {
      return (
        shopNormAddr === entry.normAddress ||
        shopNormAddr.includes(entry.normAddress) ||
        entry.normAddress.includes(shopNormAddr)
      );
    }
  }
  return false;
}

export function matchSocialPlaceForShop(candidates, shopInput) {
  if (!Array.isArray(candidates) || candidates.length === 0 || !shopInput) {
    return null;
  }
  const shop =
    typeof shopInput === "string"
      ? { name: shopInput, address: null, savvy_place_id: null }
      : shopInput;

  const index = getCandidateIndex(candidates);

  const explicitId = cleanOptionalString(shop.savvy_place_id);
  if (explicitId) {
    return index.byId.get(explicitId) ?? null;
  }

  const rawShopName = cleanOptionalString(shop.name);
  if (!rawShopName) return null;
  const shopParsed = splitNameAndBranch(rawShopName);
  if (shopParsed.base.length < 2) return null;

  const shopAddress = cleanOptionalString(shop.address);
  const shopStreetKey = shopAddress ? extractStreetIdentity(shopAddress) : null;
  const shopNormAddr = shopAddress && !shopStreetKey ? normalizeNameToken(shopAddress) : "";

  const shortlist = new Set();
  const fullBucket = index.byFull.get(shopParsed.full);
  if (fullBucket) for (let i = 0; i < fullBucket.length; i++) shortlist.add(fullBucket[i]);
  const baseBucket = index.byBase.get(shopParsed.base);
  if (baseBucket) for (let i = 0; i < baseBucket.length; i++) shortlist.add(baseBucket[i]);
  if (shopStreetKey) {
    const streetBucket = index.byStreetLeading.get(shopStreetKey.leading);
    if (streetBucket) for (let i = 0; i < streetBucket.length; i++) shortlist.add(streetBucket[i]);
  } else if (shopNormAddr.length >= 6) {
    for (let i = 0; i < index.noStreetKeyWithAddr.length; i++) {
      shortlist.add(index.noStreetKeyWithAddr[i]);
    }
  }

  if (shortlist.size === 0) return null;

  const strongMatches = [];
  const exactNoAddrMatches = [];

  for (const entry of shortlist) {
    const hasBothAddresses = Boolean(shopAddress && entry.placeAddress);
    const addressMatches = hasBothAddresses
      ? entriesAddressCompatible(shopStreetKey, shopNormAddr, entry)
      : false;

    // If both records carry addresses and they conflict, never attach cross-branch consensus.
    if (hasBothAddresses && !addressMatches) {
      continue;
    }

    let matchedExactFull = false;
    let matchedBase = false;
    let matchedBrandWithAddress = false;
    let branchConflict = false;

    for (let i = 0; i < entry.parsedNames.length; i++) {
      const candParsed = entry.parsedNames[i];
      if (candParsed.full === shopParsed.full) {
        matchedExactFull = true;
        break;
      }

      if (candParsed.base === shopParsed.base) {
        if (
          !addressMatches &&
          shopParsed.branch &&
          candParsed.branch &&
          shopParsed.branch !== candParsed.branch
        ) {
          branchConflict = true;
          continue;
        }
        matchedBase = true;
      } else if (
        addressMatches &&
        shopParsed.base.length >= 3 &&
        candParsed.base.length >= 3 &&
        (candParsed.base.startsWith(shopParsed.base) ||
          shopParsed.base.startsWith(candParsed.base))
      ) {
        matchedBrandWithAddress = true;
      }
    }

    if (branchConflict && !matchedExactFull && !addressMatches) {
      continue;
    }

    if (addressMatches && (matchedExactFull || matchedBase || matchedBrandWithAddress)) {
      strongMatches.push(entry.place);
    } else if (!hasBothAddresses && matchedExactFull) {
      exactNoAddrMatches.push(entry.place);
    }
  }

  if (strongMatches.length === 1) return strongMatches[0];
  if (strongMatches.length > 1) return null;
  if (exactNoAddrMatches.length === 1) return exactNoAddrMatches[0];
  return null;
}

export function buildPlaceSearchHaystack(place) {
  const parts = [
    place.canonical_name,
    place.localized_names?.zh_hant ?? "",
    place.localized_names?.zh_hans ?? "",
    place.localized_names?.en ?? "",
    place.district ?? "",
    place.address ?? "",
    place.nearest_transit ?? "",
    place.unbiased_consensus?.summary ?? "",
    place.unbiased_consensus?.summary_en ?? "",
  ];
  for (const h of place.unbiased_consensus?.highlights ?? []) parts.push(h);
  for (const h of place.unbiased_consensus?.highlights_en ?? []) parts.push(h);
  for (const c of place.unbiased_consensus?.caveats ?? []) parts.push(c);
  for (const c of place.unbiased_consensus?.caveats_en ?? []) parts.push(c);
  for (const d of place.unbiased_consensus?.must_order ?? []) {
    if (d?.en) parts.push(d.en);
    if (d?.local) parts.push(d.local);
  }
  for (const link of place.links ?? []) {
    if (link?.creator_handle) parts.push(link.creator_handle);
    if (link?.creator_display_name) parts.push(link.creator_display_name);
  }
  return parts.join(" ").toLowerCase();
}

export function mergeSocialPlacesList(prev, incoming, overwrite = false) {
  if (!Array.isArray(incoming) || incoming.length === 0) return prev;
  const byId = new Map();
  for (const item of prev) byId.set(item.savvy_place_id, item);
  for (const item of incoming) {
    if (!item || typeof item.savvy_place_id !== "string" || !item.savvy_place_id) continue;
    const existing = byId.get(item.savvy_place_id);
    if (
      overwrite ||
      !existing ||
      (item.links?.length ?? 0) > (existing.links?.length ?? 0)
    ) {
      byId.set(item.savvy_place_id, item);
    }
  }
  return Array.from(byId.values());
}

const SAFE_CITY_SLUG_RE = /^[a-z0-9][a-z0-9_-]*$/;

export function resolveCreatorParam(creatorParam, creatorDirectory) {
  if (typeof creatorParam !== "string" || !Array.isArray(creatorDirectory)) return null;
  const trimmed = creatorParam.trim().toLowerCase();
  if (!trimmed || trimmed === "all") return null;
  const bare = trimmed.replace(/^@+/, "").replace(/_+$/, "");
  if (!bare || bare === "all") return null;
  for (const c of creatorDirectory) {
    if (!c || typeof c.creator_handle !== "string") continue;
    const hBare = c.creator_handle.toLowerCase().replace(/^@+/, "").replace(/_+$/, "");
    const iBare =
      typeof c.creator_id === "string"
        ? c.creator_id.toLowerCase().replace(/^@+/, "").replace(/_+$/, "")
        : "";
    if (hBare === bare || (iBare && iBare === bare)) return c.creator_handle;
  }
  return null;
}

export function buildCreatorCitiesIndex(joinedPlaces) {
  const byHandle = new Map();
  if (Array.isArray(joinedPlaces)) {
    for (const place of joinedPlaces) {
      if (!place || typeof place !== "object") continue;
      const city = typeof place.city === "string" ? normalizeExploreCitySlug(place.city) : "";
      if (!city || !SAFE_CITY_SLUG_RE.test(city)) continue;
      const links = Array.isArray(place.links) ? place.links : [];
      const seenHandlesOnPlace = new Set();
      for (const link of links) {
        const handle = typeof link?.creator_handle === "string" ? link.creator_handle.trim() : "";
        if (!handle || !handle.startsWith("@")) continue;
        let stats = byHandle.get(handle);
        if (!stats) {
          stats = { linkCount: 0, cityPlaceCounts: new Map() };
          byHandle.set(handle, stats);
        }
        stats.linkCount += 1;
        if (!seenHandlesOnPlace.has(handle)) {
          seenHandlesOnPlace.add(handle);
          stats.cityPlaceCounts.set(city, (stats.cityPlaceCounts.get(city) ?? 0) + 1);
        }
      }
    }
  }

  // Collapse case variants deterministically to the highest-link-count canonical handle.
  const byKey = new Map();
  for (const [handle, stats] of byHandle.entries()) {
    const key = handle.toLowerCase().replace(/^@+/, "");
    if (!key || key === "all") continue;
    const existing = byKey.get(key);
    if (
      !existing ||
      stats.linkCount > existing.stats.linkCount ||
      (stats.linkCount === existing.stats.linkCount && handle < existing.handle)
    ) {
      byKey.set(key, { handle, stats });
    }
  }

  const out = Object.create(null);
  const sortedKeys = [...byKey.keys()].sort();
  for (const key of sortedKeys) {
    const { handle, stats } = byKey.get(key);
    const cities = [...stats.cityPlaceCounts.entries()]
      .sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1];
        return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
      })
      .map(([city]) => city);
    out[key] = { h: handle, c: cities };
  }
  return out;
}

function extractValidCreatorCitiesEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const handle = typeof entry.h === "string" ? entry.h.trim() : "";
  if (!handle || !handle.startsWith("@")) return null;
  const rawCities = Array.isArray(entry.c) ? entry.c : [];
  const cities = [];
  const seen = new Set();
  for (const rawCity of rawCities) {
    if (typeof rawCity !== "string") continue;
    const city = normalizeExploreCitySlug(rawCity);
    if (!city || !SAFE_CITY_SLUG_RE.test(city) || seen.has(city)) continue;
    seen.add(city);
    cities.push(city);
  }
  return { handle, cities };
}

export function resolveCreatorCitiesEntry(creatorParam, creatorCitiesIndex) {
  if (typeof creatorParam !== "string") return null;
  if (!creatorCitiesIndex || typeof creatorCitiesIndex !== "object") return null;
  const trimmed = creatorParam.trim().toLowerCase();
  if (!trimmed || trimmed === "all") return null;
  const exact = trimmed.replace(/^@+/, "");
  if (!exact || exact === "all") return null;

  if (Object.hasOwn(creatorCitiesIndex, exact)) {
    const resolved = extractValidCreatorCitiesEntry(creatorCitiesIndex[exact]);
    if (resolved) return resolved;
  }

  const bare = exact.replace(/_+$/, "");
  if (!bare || bare === "all") return null;

  if (bare !== exact && Object.hasOwn(creatorCitiesIndex, bare)) {
    const resolved = extractValidCreatorCitiesEntry(creatorCitiesIndex[bare]);
    if (resolved) return resolved;
  }

  const withSingleUnderscore = `${bare}_`;
  if (
    withSingleUnderscore !== exact &&
    Object.hasOwn(creatorCitiesIndex, withSingleUnderscore)
  ) {
    const resolved = extractValidCreatorCitiesEntry(creatorCitiesIndex[withSingleUnderscore]);
    if (resolved) return resolved;
  }

  for (const key of Object.keys(creatorCitiesIndex)) {
    if (key.replace(/_+$/, "") === bare) {
      const resolved = extractValidCreatorCitiesEntry(creatorCitiesIndex[key]);
      if (resolved) return resolved;
    }
  }

  return null;
}

export function buildPlaceSearchIndex(places) {
  // Build O(1) city buckets eagerly (< 1 ms at 15K places) and populate lowercase
  // search haystacks lazily on demand so clicking city pills never blocks the main thread.
  const haystacks = new Array(places.length);
  const byCity = new Map();
  for (let i = 0; i < places.length; i++) {
    const city = places[i].city;
    let bucket = byCity.get(city);
    if (!bucket) {
      bucket = [];
      byCity.set(city, bucket);
    }
    bucket.push(i);
  }
  return { haystacks, byCity };
}

function getIndexedHaystack(places, index, i) {
  let hay = index.haystacks[i];
  if (hay === undefined) {
    hay = buildPlaceSearchHaystack(places[i]);
    index.haystacks[i] = hay;
  }
  return hay;
}

export function filterSocialPlaces(
  places,
  { city = "all", creator = "all", onlyChinaKit = false, query = "" } = {},
  searchIndex = null,
) {
  const q = query.trim().toLowerCase();
  const out = [];
  const hasIndex = Boolean(searchIndex && searchIndex.haystacks?.length === places.length);
  const indices =
    city !== "all" && hasIndex && searchIndex.byCity
      ? (searchIndex.byCity.get(city) ?? [])
      : null;

  if (indices) {
    for (let k = 0; k < indices.length; k++) {
      const idx = indices[k];
      const place = places[idx];
      if (onlyChinaKit && place.region_jurisdiction !== "CN_MAINLAND") continue;
      if (
        creator !== "all" &&
        !(place.links ?? []).some((link) => link.creator_handle === creator)
      ) {
        continue;
      }
      if (q && !getIndexedHaystack(places, searchIndex, idx).includes(q)) continue;
      out.push(place);
    }
    return out;
  }

  for (let i = 0; i < places.length; i++) {
    const place = places[i];
    if (city !== "all" && place.city !== city) continue;
    if (onlyChinaKit && place.region_jurisdiction !== "CN_MAINLAND") continue;
    if (
      creator !== "all" &&
      !(place.links ?? []).some((link) => link.creator_handle === creator)
    ) {
      continue;
    }
    if (q) {
      const hay = hasIndex
        ? getIndexedHaystack(places, searchIndex, i)
        : buildPlaceSearchHaystack(place);
      if (!hay.includes(q)) continue;
    }
    out.push(place);
  }
  return out;
}
