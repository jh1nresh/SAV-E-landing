export const TRAVELPAYOUTS_MARKER = "810133";
export const TRAVELPAYOUTS_TRS = "605221";
export const TRIPCOM_ALLIANCE_ID = "11467744";
export const TRIPCOM_SID = "336761006";

/**
 * Verified HTTP 302 Location canonical targets for legacy Travelpayouts `*.tpx.lu` shortlinks.
 * `tpx.lu` shortlinks bake the marker at creation time and drop dynamic `sub_id` params,
 * so any known shortlink encountered on web surfaces is canonicalized to `tp.media/r`
 * with a deterministic `web_<slug>_<slot>` `sub_id`.
 */
export const KNOWN_TPX_SHORTLINK_TARGETS = Object.freeze({
  "https://klook.tpx.lu/BVY7IaRt":
    "https://www.klook.com/zh-TW/activity/228488-mundo-pixar-experience/",
  "https://klook.tpx.lu/jyRTO0sf":
    "https://www.klook.com/zh-TW/activity/238945-flavor-beyond-borders/",
  "https://klook.tpx.lu/V5esWfXw":
    "https://www.klook.com/zh-TW/activity/242781-monet/",
  "https://klook.tpx.lu/qT8QIbzP":
    "https://www.klook.com/zh-TW/activity/249739-the-apothecary-diaries/",
  "https://klook.tpx.lu/abwjKyXq":
    "https://www.klook.com/zh-TW/activity/245342-dan-da-dan-animation-works/",
  "https://klook.tpx.lu/rs5VgKs9":
    "https://www.klook.com/zh-TW/activity/247010-haikyu-anime-10th-anniversary-memorial-exhibition-immersive-exhibition/",
  "https://klook.tpx.lu/jUv81ll3":
    "https://www.klook.com/zh-TW/activity/240703-jimmy-s-head-to-head-an-immersive-interactive-exhibition/",
  "https://klook.tpx.lu/XlTry8le":
    "https://www.klook.com/zh-TW/activity/243151-national-geographic-photo-ark-20th-anniversary-exhibition/",
});

export function resolveKnownTpxShortlinkTarget(rawHref) {
  if (typeof rawHref !== "string" || !rawHref.trim()) return null;
  let parsed;
  try {
    parsed = new URL(rawHref.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const key = `${parsed.origin.toLowerCase()}${parsed.pathname.replace(/\/+$/, "")}`;
  return Object.hasOwn(KNOWN_TPX_SHORTLINK_TARGETS, key)
    ? KNOWN_TPX_SHORTLINK_TARGETS[key]
    : null;
}

/**
 * Verified Travelpayouts program IDs (`p=`) for `https://tp.media/r`.
 * `active` reflects whether marker `810133` is currently subscribed to the campaign.
 * Unsubscribed campaigns (`tripcom`, `getyourguide`, `agoda`) must stay `active: false`
 * so `tp.media/r` never returns HTTP 400 ("marker is not subscribed to campaign").
 * `tripcom` uses `directFallback: true` (clean direct `tw.trip.com`/`www.trip.com` URLs,
 * decorated with Trip.com's own affiliate `Allianceid`/`SID`/`trip_sub1` params).
 */
export const TRAVELPAYOUTS_PROGRAMS = {
  klook: { id: "4110", active: true, directFallback: false },
  airalo: { id: "8310", active: true, directFallback: false },
  kkday: { id: "9074", active: true, directFallback: false },
  tiqets: { id: "2074", active: true, directFallback: false },
  gocity: { id: "1942", active: true, directFallback: false },
  radicalstorage: { id: "5867", active: true, directFallback: false },
  welcomepickups: { id: "8919", active: true, directFallback: false },
  tripcom: { id: "3778", active: false, directFallback: true },
  getyourguide: { id: "3965", active: false, directFallback: false },
  agoda: { id: "2854", active: false, directFallback: false },
};

export function buildTravelpayoutsLink({ programId, targetUrl, subId }) {
  const cleanSubId = String(subId ?? "").replace(/[^a-zA-Z0-9_-]/g, "_");
  const params = new URLSearchParams({
    marker: TRAVELPAYOUTS_MARKER,
    trs: TRAVELPAYOUTS_TRS,
    p: String(programId ?? ""),
  });
  if (cleanSubId) {
    params.set("sub_id", cleanSubId);
  }
  params.set("u", targetUrl);
  return `https://tp.media/r?${params.toString()}`;
}

export function isProgramActive(merchant, options) {
  if (!Object.hasOwn(TRAVELPAYOUTS_PROGRAMS, merchant)) return false;
  if (merchant === "tripcom") {
    if (typeof options?.tripcomActive === "boolean") {
      return options.tripcomActive;
    }
    if (process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE === "true") {
      return true;
    }
    if (process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE === "false") {
      return false;
    }
  }
  return TRAVELPAYOUTS_PROGRAMS[merchant].active;
}

const TRIPCOM_HOSTS_BY_LOCALE = {
  "zh-Hant": "https://tw.trip.com",
  "zh-Hans": "https://cn.trip.com",
  en: "https://www.trip.com",
  ja: "https://jp.trip.com",
  ko: "https://kr.trip.com",
};

const TRIPCOM_LOCALE_PARAM = {
  "zh-Hant": "zh-TW",
  "zh-Hans": "zh-CN",
  en: "en-US",
  ja: "ja-JP",
  ko: "ko-KR",
};

const KLOOK_PREFIX_BY_LOCALE = {
  "zh-Hant": "https://www.klook.com/zh-TW/",
  "zh-Hans": "https://www.klook.com/zh-CN/",
  en: "https://www.klook.com/en-US/",
  ja: "https://www.klook.com/ja-JP/",
  ko: "https://www.klook.com/ko-KR/",
};

const KKDAY_PREFIX_BY_LOCALE = {
  "zh-Hant": "https://www.kkday.com/zh-tw",
  "zh-Hans": "https://www.kkday.com/zh-cn",
  en: "https://www.kkday.com/en",
  ja: "https://www.kkday.com/ja",
  ko: "https://www.kkday.com/ko",
};

const AGODA_PREFIX_BY_LOCALE = {
  "zh-Hant": "https://www.agoda.com/zh-tw/",
  "zh-Hans": "https://www.agoda.com/zh-cn/",
  en: "https://www.agoda.com/",
  ja: "https://www.agoda.com/ja-jp/",
  ko: "https://www.agoda.com/ko-kr/",
};

export function localizeAffiliateTargetUrl(targetUrl, locale) {
  if (typeof targetUrl !== "string") return targetUrl;
  const resolved =
    locale && Object.hasOwn(TRIPCOM_HOSTS_BY_LOCALE, locale) ? locale : "zh-Hant";
  if (resolved === "zh-Hant") return targetUrl;

  for (const host of [
    "https://tw.trip.com",
    "https://cn.trip.com",
    "https://www.trip.com",
    "https://jp.trip.com",
    "https://kr.trip.com",
  ]) {
    if (targetUrl.startsWith(host)) {
      const rewritten = TRIPCOM_HOSTS_BY_LOCALE[resolved] + targetUrl.slice(host.length);
      if (!rewritten.includes("locale=")) return rewritten;
      const parsed = new URL(rewritten);
      if (parsed.searchParams.has("locale")) {
        parsed.searchParams.set("locale", TRIPCOM_LOCALE_PARAM[resolved]);
      }
      return parsed.toString();
    }
  }
  for (const prefix of [
    "https://www.klook.com/zh-TW/",
    "https://www.klook.com/zh-CN/",
    "https://www.klook.com/en-US/",
    "https://www.klook.com/ja-JP/",
    "https://www.klook.com/ko-KR/",
  ]) {
    if (targetUrl.startsWith(prefix)) {
      return KLOOK_PREFIX_BY_LOCALE[resolved] + targetUrl.slice(prefix.length);
    }
  }
  for (const base of [
    "https://www.kkday.com/zh-tw",
    "https://www.kkday.com/zh-cn",
    "https://www.kkday.com/en",
    "https://www.kkday.com/ja",
    "https://www.kkday.com/ko",
  ]) {
    if (targetUrl === base) {
      return KKDAY_PREFIX_BY_LOCALE[resolved];
    }
    if (targetUrl.startsWith(`${base}/`)) {
      return `${KKDAY_PREFIX_BY_LOCALE[resolved]}/${targetUrl.slice(base.length + 1)}`;
    }
  }
  for (const agodaPrefix of [
    "https://www.agoda.com/zh-tw/",
    "https://www.agoda.com/zh-cn/",
    "https://www.agoda.com/ja-jp/",
    "https://www.agoda.com/ko-kr/",
  ]) {
    if (targetUrl.startsWith(agodaPrefix)) {
      return AGODA_PREFIX_BY_LOCALE[resolved] + targetUrl.slice(agodaPrefix.length);
    }
  }
  return targetUrl;
}

const PARAGRAPH_MERCHANT_HOSTS = [
  { merchant: "klook", test: (h) => h === "klook.com" || h.endsWith(".klook.com"), wrapTp: true },
  { merchant: "klook", test: (h) => h === "klook.tpx.lu", wrapTp: false },
  { merchant: "kkday", test: (h) => h === "kkday.com" || h.endsWith(".kkday.com"), wrapTp: true },
  { merchant: "kkday", test: (h) => h === "kkday.tpx.lu", wrapTp: false },
  { merchant: "airalo", test: (h) => h === "airalo.com" || h.endsWith(".airalo.com"), wrapTp: true },
  { merchant: "airalo", test: (h) => h === "airalo.tpx.lu", wrapTp: false },
  { merchant: "tiqets", test: (h) => h === "tiqets.com" || h.endsWith(".tiqets.com"), wrapTp: true },
  { merchant: "tiqets", test: (h) => h === "tiqets.tpx.lu", wrapTp: false },
  { merchant: "gocity", test: (h) => h === "gocity.com" || h.endsWith(".gocity.com"), wrapTp: true },
  { merchant: "gocity", test: (h) => h === "gocity.tpx.lu", wrapTp: false },
  {
    merchant: "radicalstorage",
    test: (h) => h === "radicalstorage.com" || h.endsWith(".radicalstorage.com"),
    wrapTp: true,
  },
  { merchant: "radicalstorage", test: (h) => h === "radicalstorage.tpx.lu", wrapTp: false },
  {
    merchant: "welcomepickups",
    test: (h) => h === "welcomepickups.com" || h.endsWith(".welcomepickups.com"),
    wrapTp: true,
  },
  { merchant: "welcomepickups", test: (h) => h === "welcomepickups.tpx.lu", wrapTp: false },
  { merchant: "tripcom", test: (h) => h === "trip.com" || h.endsWith(".trip.com"), wrapTp: false },
  { merchant: "tripcom", test: (h) => h === "trip.tpx.lu", wrapTp: false },
];

function deleteParamsCaseInsensitive(searchParams, lowerKeySet) {
  for (const key of [...searchParams.keys()]) {
    if (lowerKeySet.has(key.toLowerCase())) {
      searchParams.delete(key);
    }
  }
}

function getParamCaseInsensitive(searchParams, lowerKey) {
  for (const [key, val] of searchParams.entries()) {
    if (key.toLowerCase() === lowerKey && val.trim()) {
      return val.trim();
    }
  }
  return "";
}

function unwrapEncodedHttpUrl(raw) {
  let out = raw;
  for (let i = 0; i < 2; i += 1) {
    if (!/^https?%3A%2F%2F/i.test(out)) break;
    try {
      out = decodeURIComponent(out);
    } catch {
      break;
    }
  }
  return out;
}

function inferMerchantFromTpTarget(targetUrl, programId) {
  try {
    const host = new URL(targetUrl).hostname.toLowerCase();
    const matched = PARAGRAPH_MERCHANT_HOSTS.find((entry) => entry.test(host));
    if (matched) return matched.merchant;
  } catch {
    /* fallback to programId */
  }
  for (const [merchant, cfg] of Object.entries(TRAVELPAYOUTS_PROGRAMS)) {
    if (programId && cfg.id === programId) return merchant;
  }
  return "klook";
}

function sanitizeWebSlug(slug) {
  return (
    String(slug ?? "guide")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .replace(/^_+|_+$/g, "") || "guide"
  );
}

function isThreadsSubId(value) {
  return typeof value === "string" && /^threads_/i.test(value.trim());
}

export function decorateTripcomDirectUrl(targetUrl, subId, options) {
  const allianceId = (
    options?.tripcomAllianceId ??
    process.env.NEXT_PUBLIC_TRIPCOM_ALLIANCE_ID ??
    TRIPCOM_ALLIANCE_ID
  ).trim();
  const sid = (
    options?.tripcomSid ??
    process.env.NEXT_PUBLIC_TRIPCOM_SID ??
    TRIPCOM_SID
  ).trim();
  if (!allianceId || !sid) return targetUrl;
  const url = new URL(targetUrl);
  deleteParamsCaseInsensitive(url.searchParams, new Set(["allianceid", "sid", "trip_sub1"]));
  url.searchParams.set("Allianceid", allianceId);
  url.searchParams.set("SID", sid);
  const cleanSub = String(subId ?? "").replace(/[^a-zA-Z0-9_-]/g, "_");
  if (cleanSub) {
    url.searchParams.set("trip_sub1", cleanSub);
  }
  return url.toString();
}

function sanitizeWebSlot(slot, index) {
  if (typeof slot === "string" && slot.trim()) {
    const cleaned = slot
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .replace(/^_+|_+$/g, "");
    if (cleaned) return cleaned;
  }
  const posNum = Number.isInteger(index) && index > 0 ? index : 1;
  return `p${posNum}`;
}

/**
 * Normalize & resolve any external affiliate URL embedded in travel guide paragraphs
 * or place ticket links.
 * - Canonicalizes verified `*.tpx.lu` shortlinks to `tp.media/r` with deterministic `web_<slug>_<slot>` `sub_id`.
 * - Wraps raw Klook/KKday/Airalo/Tiqets/Go City/Radical Storage/Welcome Pickups URLs via Travelpayouts `tp.media/r`.
 * - Rewrites any empty or `threads_*` sub-IDs (on `tp.media` or `trip.com`) to `web_<slug>_<slot>`.
 * - Ensures Trip.com links carry Allianceid/SID/trip_sub1 and localized host/locale.
 * - Returns `null` for non-affiliate URLs.
 */
export function resolveAffiliateParagraphLink(
  rawHref,
  { slug = "guide", index = 1, slot, locale = "zh-Hant", tripcomAllianceId, tripcomSid } = {},
) {
  if (typeof rawHref !== "string" || !rawHref.trim()) return null;
  let parsed;
  try {
    parsed = new URL(rawHref.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const knownTarget = resolveKnownTpxShortlinkTarget(parsed.toString());
  if (knownTarget) {
    parsed = new URL(knownTarget);
  }
  const host = parsed.hostname.toLowerCase();
  const safeSlug = sanitizeWebSlug(slug);
  const safeSlot = sanitizeWebSlot(slot, index);
  const webSubId = `web_${safeSlug}_${safeSlot}`;

  if (host === "tp.media" || host.endsWith(".tp.media")) {
    const targetRaw = unwrapEncodedHttpUrl(parsed.searchParams.get("u") ?? "");
    const programId = parsed.searchParams.get("p")?.trim() ?? "";
    const merchant = inferMerchantFromTpTarget(targetRaw, programId);
    const existingSub = getParamCaseInsensitive(parsed.searchParams, "sub_id");
    const resolvedSub = !existingSub || isThreadsSubId(existingSub) ? webSubId : existingSub;
    const nextUrl = new URL(parsed.toString());
    if (!nextUrl.searchParams.get("marker")) nextUrl.searchParams.set("marker", TRAVELPAYOUTS_MARKER);
    if (!nextUrl.searchParams.get("trs")) nextUrl.searchParams.set("trs", TRAVELPAYOUTS_TRS);
    if (!programId && Object.hasOwn(TRAVELPAYOUTS_PROGRAMS, merchant) && isProgramActive(merchant)) {
      nextUrl.searchParams.set("p", TRAVELPAYOUTS_PROGRAMS[merchant].id);
    }
    deleteParamsCaseInsensitive(nextUrl.searchParams, new Set(["sub_id"]));
    nextUrl.searchParams.set("sub_id", resolvedSub);
    if (targetRaw) {
      nextUrl.searchParams.delete("u");
      nextUrl.searchParams.set("u", localizeAffiliateTargetUrl(targetRaw, locale));
    }
    return {
      isAffiliate: true,
      merchant,
      href: nextUrl.toString(),
      subId: resolvedSub,
    };
  }

  const matched = PARAGRAPH_MERCHANT_HOSTS.find((entry) => entry.test(host));
  if (!matched) return null;

  if (matched.wrapTp && isProgramActive(matched.merchant)) {
    const localized = localizeAffiliateTargetUrl(parsed.toString(), locale);
    return {
      isAffiliate: true,
      merchant: matched.merchant,
      href: buildTravelpayoutsLink({
        programId: TRAVELPAYOUTS_PROGRAMS[matched.merchant].id,
        targetUrl: localized,
        subId: webSubId,
      }),
      subId: webSubId,
    };
  }

  if (matched.merchant === "tripcom" && (host === "trip.com" || host.endsWith(".trip.com"))) {
    const localizedStr = localizeAffiliateTargetUrl(parsed.toString(), locale);
    const nextUrl = new URL(localizedStr);
    const existingSub = getParamCaseInsensitive(nextUrl.searchParams, "trip_sub1");
    const resolvedSub = !existingSub || isThreadsSubId(existingSub) ? webSubId : existingSub;
    const decorated = decorateTripcomDirectUrl(nextUrl.toString(), resolvedSub, {
      tripcomAllianceId,
      tripcomSid,
    });
    return {
      isAffiliate: true,
      merchant: "tripcom",
      href: decorated,
      subId: resolvedSub,
    };
  }

  return {
    isAffiliate: true,
    merchant: matched.merchant,
    href: parsed.toString(),
    subId: webSubId,
  };
}

export function normalizeAffiliateUrlForWeb(rawHref, options = {}) {
  const resolved = resolveAffiliateParagraphLink(rawHref, options);
  return resolved ? resolved.href : rawHref;
}
