import editorial from "./editorial.public.json" with { type: "json" };
import { getCityRegistryEntry, normalizeExploreCitySlug } from "./explore-cities.mjs";
import publicMetro from "../app/metro/metro.public.json" with { type: "json" };

export const TRAVELPAYOUTS_MARKER = "810133";
export const TRAVELPAYOUTS_TRS = "605221";
export const TRIPCOM_ALLIANCE_ID = "11467744";
export const TRIPCOM_SID = "336761006";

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
  tripcom: { id: "3778", active: false, directFallback: true },
  getyourguide: { id: "3965", active: false, directFallback: false },
  agoda: { id: "2854", active: false, directFallback: false },
};

const MERCHANT_LABELS = {
  klook: "Klook",
  tripcom: "Trip.com",
  kkday: "KKday",
  getyourguide: "GetYourGuide",
  airalo: "Airalo",
  agoda: "Agoda",
};

const FALLBACK_EN_LABELS = {
  klook: "Skip-the-Line Attraction Tickets & Transport Passes",
  tripcom: "Compare Hotels, Flights & High-Speed Rail Deals",
  kkday: "Curated Day Tours, Airport Transfers & Local Experiences",
  getyourguide: "Skip-the-Line Guided Tours & Walking Experiences",
  airalo: "Instant Travel eSIM Data (No Physical SIM Swap)",
  agoda: "Member Hotel Deals & Flexible Free Cancellation",
};

const FALLBACK_ZH_CTA_TEXT = {
  klook: "查即時票價",
  tripcom: "查周邊空房",
  kkday: "看套票優惠",
  getyourguide: "查導覽空位",
  airalo: "買 eSIM",
  agoda: "查即時房價",
};

const FALLBACK_EN_CTA_TEXT = {
  klook: "Check live price",
  tripcom: "Check hotel rates",
  kkday: "See pass deals",
  getyourguide: "Check tour spots",
  airalo: "Get eSIM",
  agoda: "Check hotel rates",
};

const FALLBACK_ZH_HANS_CTA_TEXT = {
  klook: "查实时票价",
  tripcom: "查周边空房",
  kkday: "看套票优惠",
  getyourguide: "查导览空位",
  airalo: "买 eSIM",
  agoda: "查实时房价",
};

const FALLBACK_JA_CTA_TEXT = {
  klook: "料金を見る",
  tripcom: "空室を見る",
  kkday: "お得に予約",
  getyourguide: "ツアーを見る",
  airalo: "eSIMを購入",
  agoda: "料金を見る",
};

const FALLBACK_KO_CTA_TEXT = {
  klook: "티켓 보기",
  tripcom: "요금 확인",
  kkday: "특가 보기",
  getyourguide: "투어 보기",
  airalo: "eSIM 보기",
  agoda: "요금 확인",
};

const FALLBACK_CTA_BY_LOCALE = {
  "zh-Hant": FALLBACK_ZH_CTA_TEXT,
  "zh-Hans": FALLBACK_ZH_HANS_CTA_TEXT,
  en: FALLBACK_EN_CTA_TEXT,
  ja: FALLBACK_JA_CTA_TEXT,
  ko: FALLBACK_KO_CTA_TEXT,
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

const PARAGRAPH_MERCHANT_HOSTS = [
  { merchant: "klook", test: (h) => h === "klook.com" || h.endsWith(".klook.com"), wrapTp: true },
  { merchant: "klook", test: (h) => h === "klook.tpx.lu", wrapTp: false },
  { merchant: "kkday", test: (h) => h === "kkday.com" || h.endsWith(".kkday.com"), wrapTp: true },
  { merchant: "kkday", test: (h) => h === "kkday.tpx.lu", wrapTp: false },
  { merchant: "airalo", test: (h) => h === "airalo.com" || h.endsWith(".airalo.com"), wrapTp: true },
  { merchant: "airalo", test: (h) => h === "airalo.tpx.lu", wrapTp: false },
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
  return String(slug ?? "guide")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/^_+|_+$/g, "") || "guide";
}

function isThreadsSubId(value) {
  return typeof value === "string" && /^threads_/i.test(value.trim());
}

/**
 * Normalize & resolve any external affiliate URL embedded in travel guide paragraphs
 * or place ticket links.
 * - Wraps raw Klook/KKday/Airalo URLs via Travelpayouts `tp.media/r` with `web_<slug>_p<n>`.
 * - Rewrites any `threads_*` sub-IDs (on `tp.media` or `trip.com`) to `web_<slug>_p<n>`.
 * - Ensures Trip.com links carry Allianceid/SID/trip_sub1 and localized host/locale.
 * - Returns `null` for non-affiliate URLs.
 */
export function resolveAffiliateParagraphLink(
  rawHref,
  { slug = "guide", index = 1, locale = "zh-Hant", tripcomAllianceId, tripcomSid } = {},
) {
  if (typeof rawHref !== "string" || !rawHref.trim()) return null;
  let parsed;
  try {
    parsed = new URL(rawHref.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();
  const safeSlug = sanitizeWebSlug(slug);
  const posNum = Number.isInteger(index) && index > 0 ? index : 1;
  const webSubId = `web_${safeSlug}_p${posNum}`;

  if (host === "tp.media" || host.endsWith(".tp.media")) {
    const targetRaw = unwrapEncodedHttpUrl(parsed.searchParams.get("u") ?? "");
    const programId = parsed.searchParams.get("p")?.trim() ?? "";
    const merchant = inferMerchantFromTpTarget(targetRaw, programId);
    const existingSub = getParamCaseInsensitive(parsed.searchParams, "sub_id");
    const resolvedSub = !existingSub || isThreadsSubId(existingSub) ? webSubId : existingSub;
    const nextUrl = new URL(parsed.toString());
    if (!nextUrl.searchParams.get("marker")) nextUrl.searchParams.set("marker", TRAVELPAYOUTS_MARKER);
    if (!nextUrl.searchParams.get("trs")) nextUrl.searchParams.set("trs", TRAVELPAYOUTS_TRS);
    deleteParamsCaseInsensitive(nextUrl.searchParams, new Set(["sub_id"]));
    nextUrl.searchParams.set("sub_id", resolvedSub);
    if (targetRaw) {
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

export function shouldShowMetroAffiliateCta(stationOrSlug, locale = "zh-Hant") {
  if (locale === "en" || locale === "ja" || locale === "ko") return true;
  if (typeof stationOrSlug === "string") return stationOrSlug.trim().length > 0;
  return Boolean(stationOrSlug && typeof stationOrSlug.slug === "string" && stationOrSlug.slug.trim().length > 0);
}

function isProgramActive(merchant, options) {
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

function shouldRenderSeed(merchant, options) {
  if (!Object.hasOwn(TRAVELPAYOUTS_PROGRAMS, merchant)) return false;
  return (
    isProgramActive(merchant, options) ||
    Boolean(TRAVELPAYOUTS_PROGRAMS[merchant].directFallback)
  );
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

  for (const host of ["https://tw.trip.com", "https://www.trip.com"]) {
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
  for (const prefix of ["https://www.klook.com/zh-TW/", "https://www.klook.com/en-US/"]) {
    if (targetUrl.startsWith(prefix)) {
      return KLOOK_PREFIX_BY_LOCALE[resolved] + targetUrl.slice(prefix.length);
    }
  }
  for (const base of ["https://www.kkday.com/zh-tw", "https://www.kkday.com/en"]) {
    if (targetUrl === base) {
      return KKDAY_PREFIX_BY_LOCALE[resolved];
    }
    if (targetUrl.startsWith(`${base}/`)) {
      return `${KKDAY_PREFIX_BY_LOCALE[resolved]}/${targetUrl.slice(base.length + 1)}`;
    }
  }
  if (targetUrl.startsWith("https://www.agoda.com/zh-tw/")) {
    return AGODA_PREFIX_BY_LOCALE[resolved] + targetUrl.slice("https://www.agoda.com/zh-tw/".length);
  }
  return targetUrl;
}

function decorateTripcomDirectUrl(targetUrl, subId, options) {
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

function resolveMerchantHref(merchant, targetUrl, subId, options, directHref) {
  if (directHref) return directHref;
  if (isProgramActive(merchant, options)) {
    return buildTravelpayoutsLink({
      programId: TRAVELPAYOUTS_PROGRAMS[merchant].id,
      targetUrl,
      subId,
    });
  }
  if (merchant === "tripcom") {
    return decorateTripcomDirectUrl(targetUrl, subId, options);
  }
  return targetUrl;
}

export const AIRALO_ESIM_URLS = Object.freeze({
  china: "https://www.airalo.com/china-esim",
  taiwan: "https://www.airalo.com/taiwan-esim",
  japan: "https://www.airalo.com/japan-esim",
  southKorea: "https://www.airalo.com/south-korea-esim",
  hongKong: "https://www.airalo.com/hong-kong-esim",
  macau: "https://www.airalo.com/macau-esim",
  singapore: "https://www.airalo.com/singapore-esim",
  thailand: "https://www.airalo.com/thailand-esim",
  australia: "https://www.airalo.com/australia-esim",
  usa: "https://www.airalo.com/united-states-esim",
  uk: "https://www.airalo.com/united-kingdom-esim",
  france: "https://www.airalo.com/france-esim",
  italy: "https://www.airalo.com/italy-esim",
  spain: "https://www.airalo.com/spain-esim",
  europe: "https://www.airalo.com/europe-esim",
  asia: "https://www.airalo.com/asia-esim",
  global: "https://www.airalo.com/global-esim",
});

function sanitizeSubIdPrefix(rawPrefix) {
  if (typeof rawPrefix !== "string") return "";
  const cleaned = rawPrefix.trim().replace(/[^a-zA-Z0-9_-]/g, "_").replace(/^_+|_+$/g, "");
  return cleaned ? `${cleaned}_` : "";
}

function materialize(surface, slug, seeds, options) {
  const locale =
    options?.locale && Object.hasOwn(FALLBACK_CTA_BY_LOCALE, options.locale)
      ? options.locale
      : "zh-Hant";
  const isIntl = locale === "en" || locale === "ja" || locale === "ko";
  const prefix = sanitizeSubIdPrefix(options?.subIdPrefix);
  const activeSeeds = seeds.filter((seed) => shouldRenderSeed(seed.merchant, options));
  const explicitPrimaryIndex = activeSeeds.findIndex((seed) => seed.primary === true);
  const primaryIndex = explicitPrimaryIndex >= 0 ? explicitPrimaryIndex : 0;

  return activeSeeds.map((seed, index) => {
    const baseSubId = seed.subIdSuffix
      ? `${surface}_${slug}_${seed.merchant}_${seed.subIdSuffix}`
      : `${surface}_${slug}_${seed.merchant}`;
    const subId = `${prefix}${baseSubId}`;
    const baseUrl = isIntl && seed.targetUrlEn ? seed.targetUrlEn : seed.targetUrl;
    const targetUrl = baseUrl ? localizeAffiliateTargetUrl(baseUrl, locale) : baseUrl;
    const href = resolveMerchantHref(
      seed.merchant,
      targetUrl,
      subId,
      options,
      seed.directHref,
    );
    const label = isIntl ? seed.labelEn ?? FALLBACK_EN_LABELS[seed.merchant] : seed.label;
    const sublabel = isIntl ? seed.sublabelEn : seed.sublabel;
    const badge = isIntl ? seed.badgeEn : seed.badge;
    const ctaText =
      locale === "en"
        ? seed.ctaTextEn ?? FALLBACK_EN_CTA_TEXT[seed.merchant]
        : locale === "zh-Hant"
          ? seed.ctaText ?? FALLBACK_ZH_CTA_TEXT[seed.merchant]
          : seed.subIdSuffix === "esim"
            ? FALLBACK_CTA_BY_LOCALE[locale].airalo
            : FALLBACK_CTA_BY_LOCALE[locale][seed.merchant];
    const isPrimary = index === primaryIndex;

    return {
      merchant: seed.merchant,
      merchantLabel: MERCHANT_LABELS[seed.merchant],
      label,
      ...(sublabel ? { sublabel } : {}),
      href,
      subId,
      ...(badge ? { badge } : {}),
      ...(isPrimary ? { primary: true } : {}),
      ctaText,
    };
  });
}

const TRAVEL_SEEDS = {
  "busan-haeundae-capsule-or-beach-train": [
    {
      merchant: "klook",
      primary: true,
      label: "海雲台膠囊列車／海岸列車（電子票免排隊）",
      labelEn: "Haeundae Sky Capsule & Beach Train (Skip-the-Line E-Ticket)",
      sublabel: "即買即用 QR Code・繁體中文客服與台幣結帳免手續費煩惱",
      sublabelEn: "Instant QR voucher · Reserve popular sunset slots before sellout",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E6%B5%B7%E9%9B%B2%E5%8F%B0%E8%97%8D%E7%B7%9A%E5%85%AC%E5%9C%92",
      badge: "熱門票券",
      badgeEn: "Popular Ticket",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "釜山通行證 Visit Busan Pass＆膠囊列車優惠套票",
      labelEn: "Visit Busan Pass + Sky Capsule Combo Deals",
      sublabel: "一票玩遍甘川洞、松島纜車與海雲台更省預算",
      sublabelEn: "Bundle Gamcheon, Songdo Cable Car & Haeundae for extra savings",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E6%B5%B7%E9%9B%B2%E5%8F%B0%E8%86%A0%E5%9B%8A%E5%88%97%E8%BB%8A",
      ctaText: "看套票優惠",
      ctaTextEn: "See combo deals",
    },
    {
      merchant: "tripcom",
      label: "海雲台・廣安里海景飯店即時比價",
      labelEn: "Haeundae & Gwangalli Ocean-View Hotel Deals",
      sublabel: "下樓步行到尾浦站・多數房型支援免費取消",
      sublabelEn: "Walk to Mipo Station · Flexible free cancellation options",
      targetUrl: "https://tw.trip.com/hotels/list?city=262",
      badge: "海景住宿",
      badgeEn: "Ocean Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "southKorea",
      label: "韓國高速 eSIM（免換實體卡・3 分鐘開通）",
      labelEn: "South Korea Instant eSIM (No SIM Swap)",
      sublabel: "落地秒連 Naver Map、Kakao T 與訂票 QR Code",
      sublabelEn: "Instant data on arrival for Naver Map, Kakao T & QR vouchers",
      targetUrl: AIRALO_ESIM_URLS.southKorea,
      badge: "eSIM",
      badgeEn: "eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
  ],
  "cairns-reef-terminal-stay-dinner": [
    {
      merchant: "klook",
      primary: true,
      label: "凱恩斯大堡礁出海一日遊＆浮潛船票比價",
      labelEn: "Great Barrier Reef Day Cruise & Snorkel Deals",
      sublabel: "Reef Fleet Terminal 碼頭出發・一次比價各大遊船含浮潛裝備",
      sublabelEn: "Depart from Reef Fleet Terminal · Compare top reef boats with gear included",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E5%87%B1%E6%81%A9%E6%96%AF+%E5%A4%A7%E5%A0%A1%E7%A4%81",
      badge: "出海必買",
      badgeEn: "Reef Cruise",
      ctaText: "查船票優惠",
      ctaTextEn: "Check boat deals",
    },
    {
      merchant: "tripcom",
      label: "凱恩斯濱海碼頭步行 5–10 分鐘飯店即時比價",
      labelEn: "Walkable Hotels Near Reef Fleet Terminal (5–10 min)",
      sublabel: "早起趕船免轉車・即時房價與免費取消選項",
      sublabelEn: "Walk straight to early reef check-in · Live rates & free cancellation",
      targetUrl: "https://tw.trip.com/hotels/list?city=1246",
      badge: "碼頭住宿",
      badgeEn: "Marina Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "kkday",
      label: "大堡礁＋庫蘭達熱帶雨林套票（中文預訂）",
      labelEn: "Great Barrier Reef & Kuranda Rainforest Passes",
      sublabel: "繁體中文客服・可加購碼頭與市區飯店接送",
      sublabelEn: "Flexible combo passes with optional hotel & pier transfers",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%87%B1%E6%81%A9%E6%96%AF%E5%A4%A7%E5%A0%A1%E7%A4%81",
      ctaText: "看套票優惠",
      ctaTextEn: "See combo deals",
    },
    {
      merchant: "getyourguide",
      label: "大堡礁出海＆熱帶雨林英文導覽體驗",
      labelEn: "Great Barrier Reef & Rainforest Guided Tours",
      sublabel: "24 小時前免費取消・專業生態導覽齊全",
      sublabelEn: "Free cancellation up to 24h before · Certified reef guides",
      targetUrl: "https://www.getyourguide.com/s/?q=Cairns+Great+Barrier+Reef",
    },
    {
      merchant: "agoda",
      label: "凱恩斯濱海碼頭周邊飯店會員價",
      labelEn: "Cairns Waterfront Hotel Member Deals",
      sublabel: "步行 5–10 分鐘到 Reef Fleet Terminal",
      sublabelEn: "5–10 min walk to Reef Fleet Terminal",
      targetUrl: "https://www.agoda.com/zh-tw/city/cairns-au.html",
      badge: "住宿",
      badgeEn: "Hotels",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "australia",
      label: "澳洲高速 eSIM（免換卡・落地即連）",
      labelEn: "Australia Instant Travel eSIM (No SIM Swap)",
      sublabel: "出海前後隨時查碼頭報到、天氣與餐廳訂位",
      sublabelEn: "Stay connected for pier check-in, reef weather & dinner bookings",
      targetUrl: AIRALO_ESIM_URLS.australia,
      badge: "eSIM",
      badgeEn: "eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
  ],
  "fukuoka-airport-to-hakata": [
    {
      merchant: "klook",
      primary: true,
      label: "JR 九州鐵路周遊券＆福岡地鐵一日券（電子兌換）",
      labelEn: "JR Kyushu Rail Pass & Fukuoka Subway Pass (Instant Voucher)",
      sublabel: "博多車站快速取票・機場進市區＋北九州省車資首選",
      sublabelEn: "Fast pickup at Hakata Station · Save on airport & Kyushu rail fares",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=JR+%E4%B9%9D%E5%B7%9E%E9%90%B5%E8%B7%AF%E5%91%A8%E9%81%8A%E5%88%B8",
      badge: "交通省錢",
      badgeEn: "Rail Pass",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      label: "博多・天神站步行 5 分鐘飯店即時比價",
      labelEn: "Hotels 5 Min From Hakata & Tenjin Stations",
      sublabel: "機場搭地鐵 2 站直達放行李・多數房型支援免費取消",
      sublabelEn: "2 subway stops from Fukuoka Airport · Flexible cancellation",
      targetUrl: "https://tw.trip.com/hotels/list?city=255",
      badge: "車站住宿",
      badgeEn: "Station Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "kkday",
      label: "九州周遊券・SUNQ Pass 巴士券＆福岡交通套票",
      labelEn: "Kyushu Rail Pass, SUNQ Bus Pass & Fukuoka Transit Combos",
      sublabel: "搭高速巴士玩由布院、太宰府與北九州・支援台灣多元支付",
      sublabelEn: "Compare JR Kyushu & SUNQ Pass bus combos for Yufuin and Dazaifu",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E7%A6%8F%E5%B2%A1+%E4%B9%9D%E5%B7%9E%E5%91%A8%E9%81%8A%E5%88%B8",
      ctaText: "查周遊券優惠",
      ctaTextEn: "See pass deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "japan",
      label: "日本高速 eSIM（下機免排櫃檯・即掃即用）",
      labelEn: "Japan High-Speed Travel eSIM (Instant Setup)",
      sublabel: "落地立刻刷地鐵導航、查拉麵排隊與 Google Maps",
      sublabelEn: "Instant 4G/5G for subway transfers, Google Maps & restaurant queues",
      targetUrl: AIRALO_ESIM_URLS.japan,
      badge: "eSIM",
      badgeEn: "eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
  ],
  "paris-eiffel-tower-tickets": [
    {
      merchant: "getyourguide",
      label: "艾菲爾鐵塔免排隊＆登頂專人導覽",
      labelEn: "Eiffel Tower Skip-the-Line Summit Guided Tour",
      sublabel: "官網售罄時的官方授權替補票源",
      sublabelEn: "Authorized backup tickets when official slots sell out",
      targetUrl: "https://www.getyourguide.com/eiffel-tower-l2600/",
      badge: "免排隊",
      badgeEn: "Skip the Line",
    },
    {
      merchant: "klook",
      primary: true,
      label: "艾菲爾鐵塔免排隊＆塞納河遊船套票",
      labelEn: "Eiffel Tower Skip-the-Line & Seine River Cruise Tickets",
      sublabel: "官網售罄補票救星・電子 QR 掃碼入場＋中文客服",
      sublabelEn: "Instant QR entry when official slots sell out · Cruise combos available",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E8%89%BE%E8%8F%B2%E7%88%BE%E9%90%B5%E5%A1%94",
      badge: "免排隊",
      badgeEn: "Skip the Line",
      ctaText: "搶免排隊票",
      ctaTextEn: "Get skip-the-line",
    },
    {
      merchant: "kkday",
      label: "艾菲爾鐵塔登頂＋巴黎博物館通行證優惠",
      labelEn: "Eiffel Tower Summit & Paris Museum Pass Deals",
      sublabel: "支援台灣信用卡結帳・一次打包羅浮宮與奧賽美術館",
      sublabelEn: "Bundle Eiffel Tower with Louvre & Musée d'Orsay entry",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E8%89%BE%E8%8F%B2%E7%88%BE%E9%90%B5%E5%A1%94",
      ctaText: "查套票價格",
      ctaTextEn: "Check pass deals",
    },
    {
      merchant: "tripcom",
      label: "艾菲爾鐵塔・塞納河左岸飯店即時比價",
      labelEn: "Paris Left Bank & Eiffel Tower View Hotels",
      sublabel: "戰神廣場步行圈・同步比價歐洲之星與法國高鐵票",
      sublabelEn: "Walkable Champ de Mars stays + Eurostar & TGV rail booking",
      targetUrl: "https://tw.trip.com/hotels/list?city=192",
      badge: "巴黎住宿",
      badgeEn: "Paris Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "france",
      label: "法國／歐洲多國 eSIM（免換實體 SIM 卡）",
      labelEn: "France & Europe Multi-Country eSIM (No SIM Swap)",
      sublabel: "過安檢隨時開門票 QR Code 與巴黎地鐵即時轉乘",
      sublabelEn: "Instant data for mobile entry tickets & Paris Metro routing",
      targetUrl: AIRALO_ESIM_URLS.france,
      badge: "eSIM",
      badgeEn: "eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
  ],
  "shanghai-benbang": [
    {
      merchant: "tripcom",
      primary: true,
      label: "上海黃浦・靜安・徐匯區飯店即時比價（支援海外卡）",
      labelEn: "Shanghai Huangpu, Jing'an & Xuhui Hotels (Foreign Cards Accepted)",
      sublabel: "走路吃老字號本幫菜・免費取消與高鐵票一站訂",
      sublabelEn: "Walk to classic Shanghainese dining lanes · Instant foreign-card checkout",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "高分住宿",
      badgeEn: "Best Coverage",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆 eSIM（直連 Google Maps／LINE／IG）",
      labelEn: "China Unthrottled Travel eSIM (No Extra VPN Needed)",
      sublabel: "下飛機 3 分鐘開通・不用另外買 VPN 也不卡頓",
      sublabelEn: "Direct access to Google Maps, WhatsApp & Instagram right on landing",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
    {
      merchant: "klook",
      label: "外灘浦江遊船＆上海景點電子門票（免現場排隊）",
      labelEn: "Huangpu River Cruise & Shanghai Top Attraction E-Tickets",
      sublabel: "外灘夜遊、東方明珠、迪士尼掃碼入場最省時",
      sublabelEn: "Skip ticket lines at the Bund Cruise, Oriental Pearl & Shanghai Disney",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E4%B8%8A%E6%B5%B7+%E6%B5%A6%E6%B1%9F%E9%81%8A%E8%88%B9",
      badge: "熱門票券",
      badgeEn: "Top Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "上海機場專車接送＆地鐵磁浮交通套票",
      labelEn: "Pudong/Hongqiao Airport Transfers & Shanghai Transit Passes",
      sublabel: "浦東／虹橋落地直達市區飯店，免拉行李轉車",
      sublabelEn: "Direct hotel transfer from PVG/SHA so you make lunch service on time",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      ctaText: "看接送優惠",
      ctaTextEn: "See transfer deals",
    },
    {
      merchant: "agoda",
      label: "上海設計旅店與老洋房周邊住宿會員價",
      labelEn: "Shanghai Boutique & Heritage-Lane Stays",
      sublabel: "連住優惠與會員隱藏價",
      sublabelEn: "Multi-night discounts near classic Shanghainese dining lanes",
      targetUrl: "https://www.agoda.com/zh-tw/city/shanghai-cn.html",
    },
  ],
  "shanghai-wukang-walk": [
    {
      merchant: "tripcom",
      primary: true,
      label: "武康路・安福路法租界步行飯店即時比價",
      labelEn: "Walkable Hotels Near Wukang Rd & Anfu Rd (French Concession)",
      sublabel: "徐匯／靜安地鐵口步行即達・支援海外信用卡與免費取消",
      sublabelEn: "Steps from Metro Line 10/11 cafes · Foreign credit cards & free cancellation",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "法租界住宿",
      badgeEn: "Walkable Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆 eSIM（街拍傳 IG・導航不卡頓）",
      labelEn: "China Travel eSIM (Direct Maps & Instagram Access)",
      sublabel: "落地秒連 Google Maps、LINE 與社群，免裝額外 VPN",
      sublabelEn: "Reliable street navigation & social uploads without extra VPN setup",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
    {
      merchant: "klook",
      label: "上海法租界漫步導覽＆浦江夜遊套票",
      labelEn: "Former French Concession Guided Walks & Bund Cruise Combos",
      sublabel: "電子憑證即買即用・可搭配外灘與迪士尼優惠",
      sublabelEn: "Instant mobile vouchers · Bundle heritage walks with river cruises",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E4%B8%8A%E6%B5%B7%E6%B3%95%E7%A7%9F%E7%95%8C",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "浦東機場磁浮列車＆專車直達市區優惠",
      labelEn: "Shanghai Maglev Train & Private Airport Transfers",
      sublabel: "8 分鐘進市區或專車直送飯店放行李",
      sublabelEn: "Fast 8-minute Maglev or door-to-door airport hotel drop-off",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%8A%E6%B5%B7%E7%A3%81%E6%B5%AE",
      ctaText: "看交通優惠",
      ctaTextEn: "See transit deals",
    },
  ],
  "taipei-zoo-penguin-walk": [
    {
      merchant: "kkday",
      primary: true,
      label: "木柵動物園門票＆貓纜一日暢遊券（可搭茶館體驗）",
      labelEn: "Taipei Zoo Admission & Maokong Gondola Day Pass",
      sublabel: "支援台灣多元付款・順遊貓空品茶或信義區更方便",
      sublabelEn: "Instant booking · Easy pairing with Maokong tea houses & Xinyi stops",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E8%B2%93%E7%A9%BA%E7%BA%9C%E8%BB%8A+%E5%8B%95%E7%89%A9%E5%9C%92",
      badge: "親子套票",
      badgeEn: "Combo Pass",
      ctaText: "查套票價格",
      ctaTextEn: "Check pass deals",
    },
    {
      merchant: "klook",
      label: "北台灣親子樂園＆烏來泡湯一日遊（電子票免排隊）",
      labelEn: "North Taiwan Theme Parks & Wulai Family Day Tours (Instant QR)",
      sublabel: "六福村主題樂園、野柳九份與烏來湯屋・手機出示快速入場",
      sublabelEn: "Bundle Leofoo Village, Yehliu–Jiufen & Wulai hot springs with mobile QR entry",
      targetUrl:
        "https://www.klook.com/zh-TW/activity/3328-leofoo-village-theme-park-taipei/",
      badge: "親子人氣",
      badgeEn: "Family Picks",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      label: "文湖線・信義線親子友善飯店即時比價",
      labelEn: "Family-Friendly Taipei Hotels Along Brown & Red MRT Lines",
      sublabel: "免轉車直達動物園站・多數房型享免費取消",
      sublabelEn: "Direct MRT ride to Taipei Zoo · Flexible family room rates",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
      badge: "親子住宿",
      badgeEn: "Family Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 旅遊高速 eSIM（免換實體卡・3 分鐘開通）",
      labelEn: "Taiwan 5G Instant Travel eSIM (No Physical SIM Swap)",
      sublabel: "落地即開通・隨時查動物園遊園時刻、貓纜與捷運轉乘",
      sublabelEn: "Instant QR setup on arrival for MRT routes, Taipei Zoo & Maokong stops",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買台灣 eSIM",
      ctaTextEn: "Get Taiwan eSIM",
    },
    {
      merchant: "agoda",
      label: "台北飯店週末限時優惠",
      labelEn: "Taipei Weekend Hotel Deals",
      sublabel: "週末小旅行訂房享會員折扣",
      sublabelEn: "Flexible weekend rates in central Taipei",
      targetUrl: "https://www.agoda.com/zh-tw/city/taipei-tw.html",
    },
  ],
  "shanghai-bib-gourmand": [
    {
      merchant: "tripcom",
      primary: true,
      label: "黃浦・靜安・法租界必比登周邊飯店即時比價",
      labelEn: "Huangpu, Jing'an & French Concession Hotels Near Bib Gourmand Spots",
      sublabel: "步行直達進賢路與黃河路名店・支援海外信用卡＆高鐵票",
      sublabelEn: "Walk to Jinxian Rd & Huanghe Rd Bib Gourmand picks · Foreign cards accepted",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "高分住宿",
      badgeEn: "Shanghai Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      label: "上海迪士尼門票（官方授權・掃碼入園）＆市區套票",
      labelEn: "Official Shanghai Disneyland Tickets (Passport Gate Entry) & City Passes",
      sublabel: "護照／台胞證直刷入園・順遊外灘浦江遊船一站訂",
      sublabelEn: "Scan passport at the gate · Pair Michelin dining with Disney & Bund cruises",
      targetUrl: "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "熱門門票",
      badgeEn: "Disney & Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "浦東／虹橋機場專車接送＆上海磁浮套票",
      labelEn: "Pudong/Hongqiao Private Airport Transfers & Maglev Tickets",
      sublabel: "落地直達飯店放行李，輕鬆趕上必比登第一輪開門",
      sublabelEn: "Drop bags fast so you beat the lunchtime Bib Gourmand queue",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      ctaText: "看接送優惠",
      ctaTextEn: "See transfer deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆 eSIM（落地即查地圖＆排隊）",
      labelEn: "China Unthrottled Travel eSIM (No Extra VPN)",
      sublabel: "直連高德、Google Maps、LINE 與 IG，免換實體卡",
      sublabelEn: "Instant arrival data for maps, ride-hailing & social apps",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
  ],
  "shanghai-streets-disney": [
    {
      merchant: "klook",
      primary: true,
      label: "上海迪士尼門票（官方授權・掃碼入園／早享優惠）",
      labelEn: "Official Shanghai Disneyland 1-Day / 2-Day Tickets (Instant Gate Entry)",
      sublabel: "支援台灣信用卡・護照／台胞證直接刷進園區免換紙本票",
      sublabelEn: "Foreign credit cards supported · Direct passport gate entry, no paper exchange",
      targetUrl: "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "官方授權",
      badgeEn: "Official Tickets",
      ctaText: "查迪士尼票價",
      ctaTextEn: "Check Disney tickets",
    },
    {
      merchant: "tripcom",
      label: "法租界精品飯店＆11 號線迪士尼住宿即時比價",
      labelEn: "French Concession & Metro Line 11 Disney Hotel Deals",
      sublabel: "前兩晚住徐匯散步喝咖啡，前一晚住 11 號線早起衝入園",
      sublabelEn: "Split your stay: Wukang Rd cafes + direct Metro Line 11 ride to Disney",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "雙區住宿",
      badgeEn: "Shanghai Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "kkday",
      label: "上海迪士尼煙火散場專車＆浦東機場接送",
      labelEn: "Private Shanghai Disney Post-Fireworks & Airport Transfers",
      sublabel: "散場免擠 11 號線人潮，專車直送市區飯店最省力",
      sublabelEn: "Skip the crowded Line 11 subway after fireworks straight to your hotel",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      ctaText: "查專車價格",
      ctaTextEn: "Check transfer rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆 eSIM（刷迪士尼 App 排隊必備）",
      labelEn: "China Travel eSIM for Live Disney Wait Times & Street Maps",
      sublabel: "即時搶預約等候卡、查遊樂設施排隊與街拍導航不斷線",
      sublabelEn: "Keep Shanghai Disney Standby Pass, wait times & street maps online all day",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
  ],
  "taipei-traditional-breakfast": [
    {
      merchant: "tripcom",
      primary: true,
      label: "善導寺・雙連・大稻埕步行 5 分鐘飯店即時比價",
      labelEn: "Taipei MRT Hotels 5–8 Min Walk to Top Breakfast Counters",
      sublabel: "下樓搶阜杭豆漿、鹹豆漿與手工蛋餅第一輪・免費取消選項",
      sublabelEn: "Stay near Shandao Temple, Shuanglian & Dadaocheng to beat early-morning queues",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
      badge: "早餐步行圈",
      badgeEn: "Taipei Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      label: "野柳九份一日遊＆北投烏來溫泉湯屋（電子憑證）",
      labelEn: "Yehliu & Jiufen Day Tours + Beitou Hot Spring Passes",
      sublabel: "吃完早餐搭專車順遊九份、十分或北投泡湯・手機 QR 快速兌換",
      sublabelEn: "Pair Taipei morning eats with Yehliu–Jiufen day trips or Beitou hot springs",
      targetUrl: "https://www.klook.com/zh-TW/activity/47700-xiang-hot-spring-spa-beitou/",
      badge: "順遊人氣",
      badgeEn: "Day Tours",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "桃園機場專車接送＆台北人氣伴手禮預訂",
      labelEn: "Taoyuan Airport Private Transfers & Taipei Food Experiences",
      sublabel: "早班機落地直送飯店放行李，再順路吃傳統早餐老店",
      sublabelEn: "Early-arrival private pickup + pre-ordered pineapple cakes delivered to hotel",
      targetUrl: "https://www.kkday.com/zh-tw/city/taipei",
      ctaText: "看接送優惠",
      ctaTextEn: "See transfer deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 高速 eSIM（免排機場電信櫃檯）",
      labelEn: "Taiwan High-Speed 5G Travel eSIM (Skip Airport Queues)",
      sublabel: "落地秒查捷運出口、早餐店公休與收攤時間",
      sublabelEn: "Instant QR setup for MRT exits and pre-noon breakfast shop hours",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
  ],
  "taipei-dec-2026-exhibitions": [
    {
      merchant: "tripcom",
      primary: true,
      label: "華山・松菸・信義區板南線飯店即時比價",
      labelEn: "Taipei Blue Line Hotels Near Huashan & Xinyi (5–10 Min MRT)",
      sublabel: "住忠孝新生或信義區，免轉線 5–10 分鐘直達 6 大展館",
      sublabelEn: "Stay near Zhongxiao Xinsheng or Xinyi — 5–10 min direct MRT to all 6 venues",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
      badge: "板南線住宿",
      badgeEn: "Taipei Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "kkday",
      label: "台北特展套票＋北北基好玩卡＆交通優惠",
      labelEn: "Taipei Exhibition Tickets & City Pass Bundles",
      sublabel: "搭配交通票券與華山、松菸周邊體驗更划算",
      sublabelEn: "Bundle exhibition visits with Taipei transit passes and local experiences",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%8F%B0%E5%8C%97%E5%B1%95%E8%A6%BD",
      badge: "看展套票",
      badgeEn: "Pass Deals",
      ctaText: "看套票優惠",
      ctaTextEn: "See pass deals",
    },
    {
      merchant: "klook",
      label: "看展順遊！北投烏來溫泉湯屋＆野柳九份一日遊",
      labelEn: "Pair With Beitou/Wulai Hot Springs & Yehliu–Jiufen Day Tours",
      sublabel: "白天逛華山松菸、傍晚搭捷運直奔北投享溫泉或烏來馥森阪治泡湯",
      sublabelEn: "Unwind after gallery hopping with Beitou hot spring rooms or Yehliu day trips",
      targetUrl: "https://www.klook.com/zh-TW/activity/60461-trio-hot-spring-newtaipei/",
      badge: "泡湯順遊",
      badgeEn: "Hot Springs",
      ctaText: "查湯屋票價",
      ctaTextEn: "Check hot springs",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 旅遊 eSIM（免換卡・落地即連）",
      labelEn: "Taiwan 5G Travel eSIM (Instant QR Activation)",
      sublabel: "免排機場櫃檯・隨時開啟電子票券與台北捷運導航",
      sublabelEn: "Instant QR setup for exhibition e-tickets and Taipei MRT navigation",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
  ],
  "shanghai-disneyland-guide": [
    {
      merchant: "tripcom",
      primary: true,
      label: "上海迪士尼門票（官方直連・實名刷證入園）",
      labelEn: "Shanghai Disneyland Official Tickets (Direct Passport Entry)",
      sublabel: "支援海外信用卡・週三最低檔浮動票價與早享／尊享方案即時查",
      sublabelEn: "Foreign cards accepted · Compare dynamic 1-day/2-day dates & fast-track passes",
      targetUrl:
        "https://tw.trip.com/things-to-do/list?keyword=%E4%B8%8A%E6%B5%B7%E8%BF%AA%E5%A3%AB%E5%B0%BC",
      targetUrlEn: "https://www.trip.com/things-to-do/list?keyword=Shanghai+Disneyland",
      badge: "中國票源首選",
      badgeEn: "Park Tickets",
      ctaText: "查迪士尼票價",
      ctaTextEn: "Check ticket prices",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "上海迪士尼度假區＆11 號線沿線接駁飯店即時比價",
      labelEn: "Shanghai Disneyland Resort & Metro Line 11 Shuttle Hotels",
      sublabel: "住 11 號線直達衝早場入園・多數房型支援海外卡與免費取消",
      sublabelEn: "Direct Line 11 access for rope drop · Foreign cards & free cancellation",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "樂園住宿",
      badgeEn: "Disney Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      label: "上海迪士尼一日／二日電子票＆市區景點套票",
      labelEn: "Shanghai Disneyland 1-Day / 2-Day E-Tickets & City Combos",
      sublabel: "官方授權實名出票・刷護照或台胞證入園並可順加浦江遊船",
      sublabelEn: "Authorized passport-linked e-tickets · Bundle with Huangpu River cruises",
      targetUrl:
        "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "官方授權",
      badgeEn: "Official E-Ticket",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "上海迪士尼煙火散場專車＆浦東機場直達接送",
      labelEn: "Shanghai Disneyland Post-Fireworks & Airport Private Transfers",
      sublabel: "看完 21:15 煙火免擠 11 號線，專車直送市區飯店門口",
      sublabelEn: "Skip the post-fireworks subway rush straight to your hotel lobby",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      ctaText: "查專車價格",
      ctaTextEn: "Check transfer rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆高速 eSIM（刷迪士尼 App 排隊必備）",
      labelEn: "China Unthrottled Travel eSIM for Live Disney Wait Times",
      sublabel: "免換實體卡、免額外 VPN・園內查排隊與高德導航不斷線",
      sublabelEn: "Instant QR setup · Keep live wait times, maps & messaging online all day",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
  ],
  "north-taiwan-hot-springs": [
    {
      merchant: "klook",
      primary: true,
      subIdSuffix: "trio",
      label: "烏來 馥森阪治 Trio 森林系半露天湯屋（Klook 泡湯方案）",
      labelEn: "Fusen Banzhi Trio Wulai Forest Hot Spring Bathhouse (Klook)",
      sublabel: "直達馥森阪治官方泡湯券（其餘 5 間北投／烏來／礁溪湯屋點下方卡片直連）",
      sublabelEn: "Direct voucher for Fusen Banzhi Trio (all 6 bathhouses linked directly below)",
      targetUrl:
        "https://www.klook.com/zh-TW/activity/60461-trio-hot-spring-newtaipei/",
      targetUrlEn:
        "https://www.klook.com/en-US/activity/60461-trio-hot-spring-newtaipei/",
      badge: "森林系人氣首選",
      badgeEn: "Top Forest Bath",
      ctaText: "查馥森阪治湯屋",
      ctaTextEn: "Check Trio vouchers",
    },
    {
      merchant: "klook",
      subIdSuffix: "xiang",
      label: "北投 享溫泉 24H 白磺泉湯屋／大眾風呂",
      labelEn: "Water House Beitou White-Sulfur Bathhouse & 24H Private Rooms",
      sublabel: "平日大眾池約 NT$780 起・下班臨時夜泡最方便",
      sublabelEn: "Public baths from ~NT$780 weekdays & 24-hour private hot spring rooms",
      targetUrl:
        "https://www.klook.com/zh-TW/activity/47700-xiang-hot-spring-spa-beitou/",
      targetUrlEn:
        "https://www.klook.com/en-US/activity/47700-xiang-hot-spring-spa-beitou/",
      badge: "北投 24H 夜泡",
      badgeEn: "Beitou 24H",
      ctaText: "查享溫泉泡湯券",
      ctaTextEn: "Check Water House",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "stay_beitou",
      label: "【順住北投】北投亞太飯店（每房獨立白磺泉湯池＋免費接駁）",
      labelEn: "[Overnight Beitou] Asia Pacific Hotel Beitou (In-Room Tub + Free Shuttle)",
      sublabel: "直達北投亞太飯店即時房價，一泊二食與親子度假首選",
      sublabelEn: "Direct live room rates for Asia Pacific Hotel Beitou on Trip.com",
      targetUrl:
        "https://tw.trip.com/hotels/detail/?cityEnName=Taipei&cityId=617&hotelId=15231149&locale=zh-TW",
      targetUrlEn:
        "https://www.trip.com/hotels/detail/?cityEnName=Taipei&cityId=617&hotelId=15231149&locale=en-US",
      badge: "順住溫泉飯店",
      badgeEn: "Beitou Stay",
      ctaText: "查北投亞太房價",
      ctaTextEn: "Check Beitou rooms",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "stay_jiaoxi",
      label: "【順住礁溪】礁溪老爺酒店（蘭陽平原景觀五星日式溫泉渡假）",
      labelEn: "[Overnight Jiaoxi] Hotel Royal Chiao Hsi (5-Star Scenic Onsen Resort)",
      sublabel: "直達礁溪老爺酒店即時空房，露天景觀風呂＋礁溪車站免費接駁",
      sublabelEn: "Direct live room rates for Hotel Royal Chiao Hsi on Trip.com",
      targetUrl:
        "https://tw.trip.com/hotels/detail/?cityEnName=Yilan&cityId=7614&hotelId=1001027&locale=zh-TW",
      targetUrlEn:
        "https://www.trip.com/hotels/detail/?cityEnName=Yilan&cityId=7614&hotelId=1001027&locale=en-US",
      badge: "礁溪五星連泊",
      badgeEn: "Jiaoxi Stay",
      ctaText: "查礁溪老爺房價",
      ctaTextEn: "Check Jiaoxi rooms",
    },
    {
      merchant: "kkday",
      label: "烏來／礁溪溫泉包車接送＆北台灣一日遊",
      labelEn: "Wulai & Jiaoxi Private Hot Spring Transfers & Day Tours",
      sublabel: "不開車也能直達烏來山區與宜蘭礁溪湯館，支援台灣本地支付",
      sublabelEn: "Private car transfers to Wulai hills and Jiaoxi hot springs from Taipei",
      targetUrl: "https://www.kkday.com/zh-tw/city/taipei",
      targetUrlEn: "https://www.kkday.com/en/city/taipei",
      badge: "包車免轉乘",
      badgeEn: "Private Transfer",
      ctaText: "查包車與套票",
      ctaTextEn: "Check transfers",
    },
  ],
  "shanghai-disney-hotels": [
    {
      merchant: "tripcom",
      primary: true,
      subIdSuffix: "hotels",
      label: "上海迪士尼星願酒店（12/16 全新開幕・官方免費早享）",
      labelEn: "Shanghai Disney Enchanted Star Hotel (Opens Dec 16 · Free Early Entry)",
      sublabel: "直達星願酒店 Trip.com 即時房價與 12/16 起可訂房型（其餘 5 間點下方各飯店卡片直達）",
      sublabelEn: "Direct live rates for the new Enchanted Star Hotel (all 6 hotels linked directly below)",
      targetUrl:
        "https://tw.trip.com/hotels/detail/?cityEnName=Shanghai&cityId=2&hotelId=135835073&locale=zh-TW",
      targetUrlEn:
        "https://www.trip.com/hotels/detail/?cityEnName=Shanghai&cityId=2&hotelId=135835073&locale=en-US",
      badge: "12/16 新開幕",
      badgeEn: "Opens Dec 16",
      ctaText: "查星願即時房價",
      ctaTextEn: "Check Enchanted Star rates",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "tickets",
      label: "上海迪士尼門票（官方直連・實名刷證入園）",
      labelEn: "Shanghai Disneyland Official Tickets (Direct Passport Entry)",
      sublabel: "同步查一日／二日浮動票價、早享卡與尊享卡方案，免換實體票",
      sublabelEn: "Compare 1-day/2-day dynamic dates, Early Entry & fast-track options",
      targetUrl:
        "https://tw.trip.com/travel-guide/attraction/shanghai/shanghai-disney-resort-13412802",
      targetUrlEn:
        "https://www.trip.com/travel-guide/attraction/shanghai/shanghai-disney-resort-13412802",
      badge: "中國票源首選",
      badgeEn: "Park Tickets",
      ctaText: "查迪士尼票價",
      ctaTextEn: "Check ticket prices",
    },
    {
      merchant: "klook",
      label: "上海迪士尼電子票＆黃浦江遊船套票",
      labelEn: "Shanghai Disneyland E-Tickets & Huangpu River Cruise Combos",
      sublabel: "官方授權實名出票・刷護照或台胞證直接入園",
      sublabelEn: "Authorized passport-linked e-tickets & downtown Shanghai combos",
      targetUrl:
        "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "官方授權",
      badgeEn: "Official E-Ticket",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "上海迪士尼煙火散場專車＆浦東機場接送",
      labelEn: "Shanghai Disneyland Post-Fireworks & Airport Private Transfers",
      sublabel: "看完煙火免擠 11 號線，專車直達飯店或浦東／虹橋機場",
      sublabelEn: "Skip the post-fireworks Metro rush straight to your hotel or airport",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      ctaText: "查專車價格",
      ctaTextEn: "Check transfer rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆高速 eSIM（園內查排隊＆高德叫車必備）",
      labelEn: "China Unthrottled Travel eSIM (Disney Wait Times & DiDi)",
      sublabel: "免換實體卡、免額外 VPN・刷迪士尼 App 與聯繫接駁車不斷線",
      sublabelEn: "Instant QR setup · Keep Disney wait times, Amap & DiDi online all day",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
  ],
  "taipei-winter-sweet-soup": [
    {
      merchant: "klook",
      primary: true,
      label: "北投・烏來・礁溪冬季泡湯湯屋優惠券（掃碼免現場久候）",
      labelEn: "Beitou, Wulai & Jiaoxi Winter Hot Spring Bathhouse Passes",
      sublabel: "天冷吃完熱甜湯順排北投享溫泉、烏來馥森阪治或礁溪蔥澡湯屋",
      sublabelEn: "Pair winter sweet soups with Beitou, Wulai & Jiaoxi private hot spring vouchers",
      targetUrl: "https://www.klook.com/zh-TW/activity/60461-trio-hot-spring-newtaipei/",
      badge: "冬季泡湯",
      badgeEn: "Hot Springs",
      ctaText: "查湯屋票價",
      ctaTextEn: "Check hot springs",
    },
    {
      merchant: "kkday",
      label: "台北精選美食餐券・人氣伴手禮＆週末體驗優惠",
      labelEn: "Taipei Curated Dining Vouchers, Souvenirs & Local Experiences",
      sublabel: "繁體中文介面・星級餐券與台北人氣禮盒即買即用",
      sublabelEn: "Instant local dining vouchers and famous Taipei gift boxes",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%8F%B0%E5%8C%97%E9%A4%90%E5%88%B8",
      badge: "美食餐券",
      badgeEn: "Dining Deals",
      ctaText: "看餐券優惠",
      ctaTextEn: "See dining deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 旅遊高速 eSIM（免換實體卡・3 分鐘開通）",
      labelEn: "Taiwan 5G Travel eSIM (No Physical SIM Swap)",
      sublabel: "免排機場電信櫃檯・落地秒查捷運出口與夜市公休日",
      sublabelEn: "Instant QR setup on arrival for MRT routes and night market hours",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買台灣 eSIM",
      ctaTextEn: "Get Taiwan eSIM",
    },
  ],
  "taichung-local-food-top-6": [
    {
      merchant: "klook",
      primary: true,
      label: "高鐵國旅聯票 75 折起＆台中景點美食電子票",
      labelEn: "Taiwan HSR Rail Combos & Taichung Attraction E-Tickets",
      sublabel: "台北／南部搭高鐵衝台中吃老店省車資・即買即用 QR 憑證",
      sublabelEn: "Save on high-speed rail to Taichung plus top local food & attraction passes",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E5%8F%B0%E4%B8%AD",
      badge: "高鐵省車資",
      badgeEn: "Taichung Deals",
      ctaText: "查聯票優惠",
      ctaTextEn: "Check rail deals",
    },
    {
      merchant: "kkday",
      label: "台中美食餐券・高美濕地／日月潭順遊一日體驗",
      labelEn: "Taichung Dining Vouchers, Gaomei Wetlands & Sun Moon Lake Tours",
      sublabel: "吃完市場老店順排台中周邊包車與人氣伴手禮",
      sublabelEn: "Pair Taichung market eats with day tours, private cars & local treats",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%8F%B0%E4%B8%AD",
      badge: "台中體驗",
      badgeEn: "Local Tours",
      ctaText: "看台中優惠",
      ctaTextEn: "See tour deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 旅遊高速 eSIM（跨區找台中老店不斷線）",
      labelEn: "Taiwan 5G High-Speed Travel eSIM (Instant QR Setup)",
      sublabel: "落地即開通・串聯第二市場、第五市場與逢甲夜市導航順暢",
      sublabelEn: "Seamless maps across Taichung markets and Feng Chia Night Market",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買台灣 eSIM",
      ctaTextEn: "Get Taiwan eSIM",
    },
  ],
  "taiwan-daoxiaomian-top-6": [
    {
      merchant: "klook",
      primary: true,
      label: "台灣高鐵國旅聯票 75 折起＆台北台中人氣票券",
      labelEn: "Taiwan HSR Rail Combos & Taipei–Taichung Top Passes",
      sublabel: "跨縣市吃遍永康街、東區與台中一中商圈省交通費",
      sublabelEn: "Save on HSR rides connecting Taipei and Taichung's best noodle shops",
      targetUrl: "https://www.klook.com/zh-TW/country/1-taiwan-things-to-do/",
      badge: "台灣票券",
      badgeEn: "Taiwan Passes",
      ctaText: "查聯票優惠",
      ctaTextEn: "Check Taiwan deals",
    },
    {
      merchant: "kkday",
      label: "台北・台中美食餐券、伴手禮＆市區交通套票",
      labelEn: "Taipei & Taichung Dining Vouchers, Transit Passes & Souvenirs",
      sublabel: "繁體中文預訂・台灣高鐵假期與熱門餐廳優惠一次看",
      sublabelEn: "Instant booking for Taiwan food vouchers, rail packages & local gifts",
      targetUrl: "https://www.kkday.com/zh-tw/country/taiwan",
      badge: "美食體驗",
      badgeEn: "Food & Rail",
      ctaText: "看台灣優惠",
      ctaTextEn: "See Taiwan deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 全島高速旅遊 eSIM（免換實體 SIM 卡）",
      labelEn: "Taiwan Island-Wide 5G Travel eSIM (No SIM Swap)",
      sublabel: "從台北大安、中和一路吃到台中北區導航不斷線",
      sublabelEn: "Reliable island-wide data from Taipei MRT stops to Taichung alleys",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買台灣 eSIM",
      ctaTextEn: "Get Taiwan eSIM",
    },
  ],
  "chiayi-turkey-rice-top-6": [
    {
      merchant: "klook",
      primary: true,
      label: "高鐵嘉義聯票 75 折起＆阿里山／故宮南院電子票",
      labelEn: "Taiwan HSR Chiayi Rail Combos & Alishan / Southern Branch Tickets",
      sublabel: "搭高鐵到嘉義吃火雞肉飯＋沙鍋魚頭，順遊阿里山超划算",
      sublabelEn: "Bundle high-speed rail to Chiayi with Alishan transfers & attraction passes",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E5%98%89%E7%BE%A9",
      badge: "嘉義聯票",
      badgeEn: "Chiayi Deals",
      ctaText: "查嘉義優惠",
      ctaTextEn: "Check Chiayi deals",
    },
    {
      merchant: "kkday",
      label: "嘉義阿里山小火車・檜意森活村＆在地美食伴手禮",
      labelEn: "Chiayi Alishan Forest Railway, Hinoki Village & Local Food Deals",
      sublabel: "文化路夜市美食之餘，提前預訂阿里山接駁與嘉義體驗",
      sublabelEn: "Book Alishan shuttles, cultural tours & Chiayi treats in advance",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%98%89%E7%BE%A9",
      badge: "嘉義體驗",
      badgeEn: "Alishan & Food",
      ctaText: "看嘉義行程",
      ctaTextEn: "See Chiayi deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 旅遊高速 eSIM（嘉義市區＆阿里山沿途不斷線）",
      labelEn: "Taiwan 5G High-Speed Travel eSIM (Chiayi & Alishan Ready)",
      sublabel: "落地掃碼即用・查林聰明叫號、老店公休與公車接駁最方便",
      sublabelEn: "Instant QR activation for Chiayi food maps, queues & transit schedules",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買台灣 eSIM",
      ctaTextEn: "Get Taiwan eSIM",
    },
  ],
  "harbin-ice-snow-world": [
    {
      merchant: "tripcom",
      primary: true,
      label: "哈爾濱中央大街・索菲亞教堂周邊飯店即時比價",
      labelEn: "Harbin Central Street & Saint Sophia Cathedral Hotel Deals",
      sublabel: "地鐵 2 號線直達冰雪大世界・篩選暖氣＋加濕設備與台胞接待房型",
      sublabelEn: "Direct Metro Line 2 access to Ice & Snow World · Heated winter-ready rooms",
      targetUrl: "https://tw.trip.com/hotels/list?city=5",
      badge: "哈爾濱住宿",
      badgeEn: "Harbin Hotels",
      ctaText: "查哈爾濱空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      label: "哈爾濱冰雪大世界門票・亞布力／雪鄉冬季一日遊",
      labelEn: "Harbin Ice & Snow World Tickets, Yabuli & Snow Town Day Tours",
      sublabel: "熱門雪季體驗與接駁一站預訂・中文憑證安心出行",
      sublabelEn: "Winter park tickets, transfers & snow tours with instant confirmation",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E5%93%88%E7%88%BE%E6%BF%B1",
      badge: "冬季門票",
      badgeEn: "Winter Passes",
      ctaText: "查冬季體驗",
      ctaTextEn: "Check winter tours",
    },
    {
      merchant: "kkday",
      label: "哈爾濱太平機場專車接送＆東北冬季包車行程",
      labelEn: "Harbin Airport Private Transfers & Winter Chartered Cars",
      sublabel: "零下低溫免拖行李轉車・直達中央大街飯店或雪鄉景區",
      sublabelEn: "Warm door-to-door airport pickups & winter day charters",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%93%88%E7%88%BE%E6%BF%B1",
      badge: "專車接送",
      badgeEn: "Transfers",
      ctaText: "看接送方案",
      ctaTextEn: "See transfer deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆高速旅遊 eSIM（冰雪大世界預約與叫車必備）",
      labelEn: "China Unthrottled Travel eSIM (Harbin Maps & Ride-Hailing Ready)",
      sublabel: "落地掃碼即連・查導航、搶園區滑梯預約與聯繫親友不斷線",
      sublabelEn: "Instant QR activation for mainland maps, mini-program booking & chat",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
  ],
  "london-borough-vs-maltby-street-market": [
    {
      merchant: "klook",
      primary: true,
      label: "倫敦眼・倫敦塔＆泰晤士河遊船免排隊門票",
      labelEn: "Tower of London, London Eye & Thames Cruise Skip-the-Line Tickets",
      sublabel: "波羅市場步行即達倫敦橋與塔橋・QR 電子票免現場排隊",
      sublabelEn: "Steps from Borough Market & Tower Bridge · Instant mobile QR entry",
      targetUrl: "https://www.klook.com/zh-TW/search/result/?query=%E5%80%AB%E6%95%A6",
      badge: "熱門門票",
      badgeEn: "London Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "希斯洛機場快線・倫敦市區美食散步＆近郊一日遊",
      labelEn: "Heathrow Express, London Food Walks & Day Trip Passes",
      sublabel: "含中文客服・順遊溫莎城堡、巨石陣或科茲窩一日遊",
      sublabelEn: "Instant airport rail vouchers plus Windsor, Stonehenge & Cotswolds tours",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%80%AB%E6%95%A6",
      ctaText: "看套票優惠",
      ctaTextEn: "See tour deals",
    },
    {
      merchant: "tripcom",
      label: "倫敦橋・南華克・柏蒙西步行圈飯店即時比價",
      labelEn: "Walkable Hotels Near London Bridge, Southwark & Bermondsey",
      sublabel: "下樓步行 5–10 分鐘早起搶波羅市場第一輪・支援免費取消",
      sublabelEn: "Walk straight to Borough & Maltby markets before midday queues · Free cancellation",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=London",
      badge: "倫敦住宿",
      badgeEn: "London Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "uk",
      label: "英國／歐洲高速旅遊 eSIM（免換實體 SIM 卡）",
      labelEn: "UK & Europe High-Speed Travel eSIM (No SIM Swap)",
      sublabel: "落地秒連地鐵轉乘、Padella 線上候位與導航地圖",
      sublabelEn: "Instant QR setup for Tube routing, Padella virtual queues & walking maps",
      targetUrl: AIRALO_ESIM_URLS.uk,
      badge: "英國 eSIM",
      badgeEn: "UK eSIM",
      ctaText: "買英國 eSIM",
      ctaTextEn: "Get UK eSIM",
    },
  ],
  "nyc-flushing-vs-manhattan-chinatown-food-crawl": [
    {
      merchant: "klook",
      primary: true,
      label: "紐約景點通票・SUMMIT One 觀景台＆百老匯門票",
      labelEn: "NYC Attraction Passes, SUMMIT One Vanderbilt & Broadway Tickets",
      sublabel: "曼哈頓下城吃完中國城順遊觀景台與渡輪・手機 QR 直接入場",
      sublabelEn: "Pair Manhattan Chinatown eats with top skyline decks & instant QR entry",
      targetUrl: "https://www.klook.com/zh-TW/search/result/?query=%E7%B4%90%E7%B4%84",
      badge: "紐約票券",
      badgeEn: "NYC Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "JFK／紐華克機場專車接送＆紐約市區美食體驗",
      labelEn: "JFK & EWR Airport Transfers, NYC Walking Tours & Day Trips",
      sublabel: "落地免提行李擠地鐵・支援中文客服與多元付款",
      sublabelEn: "Smooth airport pickups plus curated New York neighborhood experiences",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E7%B4%90%E7%B4%84",
      ctaText: "看套票優惠",
      ctaTextEn: "See tour deals",
    },
    {
      merchant: "tripcom",
      label: "曼哈頓下城・中城 7 號線＆法拉盛飯店即時比價",
      labelEn: "Walkable Hotels in Lower Manhattan, Midtown (7 Train) & Flushing",
      sublabel: "住中城沿 7 號線直達法拉盛，或住下城步行吃曼哈頓中國城",
      sublabelEn: "Stay near the 7 train to Flushing or walk straight to Manhattan Chinatown",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=New+York",
      badge: "紐約住宿",
      badgeEn: "NYC Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "usa",
      label: "美國 5G 高速旅遊 eSIM（免換實體 SIM 卡）",
      labelEn: "USA 5G High-Speed Travel eSIM (No SIM Swap)",
      sublabel: "落地秒查紐約地鐵 7 號快車時刻、排隊名單與步行導航",
      sublabelEn: "Instant QR setup for MTA subway alerts, food-court menus & street maps",
      targetUrl: AIRALO_ESIM_URLS.usa,
      badge: "美國 eSIM",
      badgeEn: "USA eSIM",
      ctaText: "買美國 eSIM",
      ctaTextEn: "Get USA eSIM",
    },
  ],
  "rome-trastevere-vs-testaccio-food": [
    {
      merchant: "klook",
      primary: true,
      label: "羅馬競技場・梵蒂岡博物館免排隊導覽門票",
      labelEn: "Colosseum, Roman Forum & Vatican Museums Skip-the-Line Tickets",
      sublabel: "上午逛完競技場步行或搭電車直達 Testaccio 市場吃午餐",
      sublabelEn: "Pair morning Colosseum entry with a quick hop to Testaccio or Trastevere",
      targetUrl: "https://www.klook.com/zh-TW/search/result/?query=%E7%BE%85%E9%A6%AC",
      badge: "免排隊票",
      badgeEn: "Skip the Line",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "羅馬費米齊諾機場接送・義式料理課＆周邊一日遊",
      labelEn: "Rome FCO Airport Transfers, Cooking Classes & Tuscany Day Trips",
      sublabel: "繁體中文客服・輕鬆串聯機場交通與在地飲食體驗",
      sublabelEn: "Hassle-free airport rail/transfers plus hands-on Roman pasta experiences",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E7%BE%85%E9%A6%AC",
      ctaText: "看套票優惠",
      ctaTextEn: "See tour deals",
    },
    {
      merchant: "tripcom",
      label: "特拉斯提弗列・泰斯塔丘＆羅馬市中心飯店比價",
      labelEn: "Walkable Hotels in Trastevere, Testaccio & Central Rome",
      sublabel: "貼近 Tram 8 與 Piramide 地鐵 B 線・多數房型享免費取消",
      sublabelEn: "Stay near Tram 8 or Piramide Metro B for easy evening food walks",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Rome",
      badge: "羅馬住宿",
      badgeEn: "Rome Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "italy",
      label: "義大利／歐洲多國旅遊高速 eSIM（即掃即用）",
      labelEn: "Italy & Europe Multi-Country Travel eSIM (Instant QR)",
      sublabel: "查 Tram 8 動態、餐廳訂位確認信與小巷步行導航不斷線",
      sublabelEn: "Reliable data for Rome transit, trattoria bookings & neighborhood maps",
      targetUrl: AIRALO_ESIM_URLS.italy,
      badge: "義大利 eSIM",
      badgeEn: "Italy eSIM",
      ctaText: "買義大利 eSIM",
      ctaTextEn: "Get Italy eSIM",
    },
  ],
  "barcelona-boqueria-vs-santa-caterina-sant-antoni": [
    {
      merchant: "klook",
      primary: true,
      label: "聖家堂・奎爾公園＆巴特婁之家免排隊門票",
      labelEn: "Sagrada Familia, Park Guell & Casa Batllo Skip-the-Line Tickets",
      sublabel: "熱門高第建築場次常提前售罄・手機 QR 掃碼快速入場",
      sublabelEn: "Lock in timed Gaudi slots early and pair with morning market stops",
      targetUrl: "https://www.klook.com/zh-TW/search/result/?query=%E5%B7%B4%E5%A1%9E%E9%9A%86%E7%B4%8D",
      badge: "高第門票",
      badgeEn: "Top Sights",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "巴塞隆納機場巴士接送・Tapas 體驗＆蒙塞拉特一日遊",
      labelEn: "Barcelona Airport Transfers, Tapas Walks & Montserrat Day Trips",
      sublabel: "電子憑證即時確認・一次搞定市區交通與近郊行程",
      sublabelEn: "Instant airport pickups, guided tapas crawls & Catalonia excursions",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%B7%B4%E5%A1%9E%E9%9A%86%E7%B4%8D",
      ctaText: "看套票優惠",
      ctaTextEn: "See tour deals",
    },
    {
      merchant: "tripcom",
      label: "哥德區・波恩區・聖安東尼步行圈飯店即時比價",
      labelEn: "Walkable Hotels in El Born, Eixample & Sant Antoni (Barcelona)",
      sublabel: "早上步行直達三大傳統市場・多數房型支援免費取消",
      sublabelEn: "Walk to morning market counters and evening tapas bars · Free cancellation",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Barcelona",
      badge: "巴塞隆納住宿",
      badgeEn: "Barcelona Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "spain",
      label: "西班牙／歐洲高速旅遊 eSIM（免換實體卡）",
      labelEn: "Spain & Europe High-Speed Travel eSIM (No SIM Swap)",
      sublabel: "落地秒連巴塞隆納地鐵、西班牙文菜單翻譯與步行地圖",
      sublabelEn: "Stay connected for Barcelona Metro transfers, Catalan menus & maps",
      targetUrl: AIRALO_ESIM_URLS.spain,
      badge: "西班牙 eSIM",
      badgeEn: "Spain eSIM",
      ctaText: "買西班牙 eSIM",
      ctaTextEn: "Get Spain eSIM",
    },
  ],
  "paris-le-marais-vs-canal-saint-martin-food": [
    {
      merchant: "klook",
      primary: true,
      label: "羅浮宮・奧賽美術館＆塞納河遊船免排隊門票",
      labelEn: "Louvre Museum, Musee d'Orsay & Seine River Cruise Tickets",
      sublabel: "瑪黑區步行可達羅浮宮與塞納河岸・QR 電子票免現場久候",
      sublabelEn: "Pair Le Marais & Canal Saint-Martin dining with timed museum entry",
      targetUrl: "https://www.klook.com/zh-TW/search/result/?query=%E5%B7%B4%E9%BB%8E",
      badge: "巴黎門票",
      badgeEn: "Paris Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "戴高樂機場專車接送・巴黎博物館通票＆凡爾賽一日遊",
      labelEn: "Paris CDG Airport Transfers, Museum Pass & Versailles Day Tours",
      sublabel: "繁體中文預訂支援・輕鬆串聯市區景點與近郊城堡",
      sublabelEn: "Direct airport transfers, museum passes & effortless day excursions",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%B7%B4%E9%BB%8E",
      ctaText: "看套票優惠",
      ctaTextEn: "See tour deals",
    },
    {
      merchant: "tripcom",
      label: "瑪黑區（第 3／4 區）＆聖馬丁運河第 10 區飯店比價",
      labelEn: "Walkable Hotels in Le Marais (3rd/4th) & Canal Saint-Martin (10th)",
      sublabel: "下樓步行買烘焙與吃小酒館・支援免費取消與歐洲之星訂票",
      sublabelEn: "Steps from artisan boulangeries & bistros · Free cancellation options",
      targetUrl: "https://tw.trip.com/hotels/list?city=192",
      badge: "巴黎住宿",
      badgeEn: "Paris Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "france",
      label: "法國／歐洲多國旅遊高速 eSIM（免換實體卡）",
      labelEn: "France & Europe Multi-Country Travel eSIM (Instant Setup)",
      sublabel: "落地秒查巴黎地鐵轉乘、小酒館營業時段與即時導航",
      sublabelEn: "Instant mobile data for Paris Metro lines, bistro hours & walking maps",
      targetUrl: AIRALO_ESIM_URLS.france,
      badge: "法國 eSIM",
      badgeEn: "France eSIM",
      ctaText: "買法國 eSIM",
      ctaTextEn: "Get France eSIM",
    },
  ],
  "taiwan-theme-parks": [
    {
      merchant: "klook",
      primary: true,
      subIdSuffix: "leofoo",
      label: "六福村主題遊樂園單日電子票（線上約 NT$799 起・免現場排隊）",
      labelEn: "Leofoo Village Theme Park E-Ticket (Skip Box Office Lines)",
      sublabel: "現場全票 NT$1,400・線上掃碼直入，SNOOPY 耶誕祭＆跨年必買",
      sublabelEn: "Instant mobile QR entry — save big vs gate price for Christmas & NYE",
      targetUrl: "https://www.klook.com/zh-TW/activity/3328-leofoo-village-theme-park-taipei/",
      badge: "樂園首選",
      badgeEn: "Top Theme Park",
      ctaText: "買六福村票",
      ctaTextEn: "Get park ticket",
    },
    {
      merchant: "klook",
      subIdSuffix: "lihpao",
      label: "麗寶樂園探索世界＆天空之夢摩天輪電子套票",
      labelEn: "Lihpao Land Discovery World & Sky Dream Ferris Wheel Tickets",
      sublabel: "跨年 300 秒摩天輪煙火＋落羽松大道・其餘 3 座樂園見下方直連卡片",
      sublabelEn: "Discovery World passes & NYE fireworks combos (all 5 parks linked below)",
      targetUrl: "https://www.klook.com/zh-TW/activity/12080-lihpao-land-theme-park-combo-ticket-taichung/",
      badge: "台中跨年",
      badgeEn: "Taichung Park",
      ctaText: "查麗寶票價",
      ctaTextEn: "Check Lihpao",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "樂園順住！關西六福莊・麗寶福容・義大皇家即時房價",
      labelEn: "Theme Park Resort Hotels (Leofoo, Lihpao Fullon & E-DA Royal)",
      sublabel: "跨年散場免塞車直接走路回房・多數房型支援免費取消",
      sublabelEn: "Stay steps from the park gates after NYE fireworks · Live rates",
      targetUrl: "https://tw.trip.com/hotels/detail/?hotelId=1016817&locale=zh-TW",
      badge: "園區住宿",
      badgeEn: "Park Resorts",
      ctaText: "查園區房價",
      ctaTextEn: "Check resort rates",
    },
    {
      merchant: "kkday",
      label: "台灣 5 大主題樂園門票、高鐵聯票＆包車接駁",
      labelEn: "Taiwan Theme Park Combos, HSR Rail & Private Transfers",
      sublabel: "六福村、麗寶、鈴鹿賽道、義大、九族一站比價",
      sublabelEn: "Compare park passes with Taiwan HSR rail combos & direct transfers",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%8F%B0%E7%81%A3%E4%B8%BB%E9%A1%8C%E6%A8%82%E5%9C%92",
      badge: "交通套票",
      badgeEn: "Rail & Park",
      ctaText: "看套票優惠",
      ctaTextEn: "See combo deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 旅遊高速 eSIM（跨縣市跑樂園導航不斷線）",
      labelEn: "Taiwan 5G High-Speed Travel eSIM (No SIM Swap)",
      sublabel: "落地掃碼即連・查接駁車時刻與樂園設施保養公告最方便",
      sublabelEn: "Instant QR setup for park schedules, shuttles & HSR transit",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買台灣 eSIM",
      ctaTextEn: "Get Taiwan eSIM",
    },
  ],
  "taipei-nye-101-hotels": [
    {
      merchant: "tripcom",
      primary: true,
      subIdSuffix: "hotels",
      label: "台北跨年 101 煙火飯店即時空房比價（國聯／君悅／誠品／香格里拉）",
      labelEn: "Taipei 101 NYE Fireworks Hotels Live Availability & Rates",
      sublabel: "鎖定國父紀念館站 1 分鐘國聯大飯店單晚釋出房（其餘 4 間點下方卡片直達）",
      sublabelEn: "Direct rates for United Hotel & 4 more Taipei 101 NYE view stays below",
      targetUrl: "https://tw.trip.com/hotels/detail/?cityEnName=Taipei&cityId=617&hotelId=700965&locale=zh-TW",
      badge: "跨年煙火房",
      badgeEn: "NYE View Stays",
      ctaText: "查跨年空房",
      ctaTextEn: "Check NYE rooms",
    },
    {
      merchant: "klook",
      label: "跨年順遊！北投享溫泉・烏來馥森阪治冬季湯屋電子券",
      labelEn: "Pair With Beitou & Wulai Winter Hot Spring Bathhouse Passes",
      sublabel: "跨年隔天搭捷運去北投或烏來泡湯放鬆・免排現場櫃檯",
      sublabelEn: "Recover on Jan 1 with Beitou & Wulai private hot spring rooms",
      targetUrl: "https://www.klook.com/zh-TW/activity/47700-xiang-hot-spring-spa-beitou/",
      badge: "泡湯順遊",
      badgeEn: "Hot Springs",
      ctaText: "查湯屋票價",
      ctaTextEn: "Check hot springs",
    },
    {
      merchant: "kkday",
      label: "桃園機場專車接送＆台北跨年連假近郊一日遊",
      labelEn: "Taoyuan Airport Transfers & Taipei New Year Day Trips",
      sublabel: "免提行李擠捷運・直達信義大安區飯店門口",
      sublabelEn: "Door-to-door TPE airport pickups & Jiufen/Yehliu day excursions",
      targetUrl: "https://www.kkday.com/zh-tw/city/taipei",
      badge: "機場接送",
      badgeEn: "Transfers",
      ctaText: "看接送優惠",
      ctaTextEn: "See transfer deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 高速旅遊 eSIM（跨年信義區人潮不斷線）",
      labelEn: "Taiwan 5G Travel eSIM (Reliable NYE Data in Xinyi)",
      sublabel: "免換實體 SIM 卡・查交管路線與捷運散場動線必備",
      sublabelEn: "Instant QR activation for NYE road closures & MRT routing",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買台灣 eSIM",
      ctaTextEn: "Get Taiwan eSIM",
    },
  ],
  "shanghai-nye-hotels": [
    {
      merchant: "tripcom",
      primary: true,
      subIdSuffix: "hotels",
      label: "上海外灘・靜安跨年飯店即時比價（支援海外卡＆外賓接待篩選）",
      labelEn: "Shanghai Bund & Jing'an NYE Hotels (Foreign Cards Accepted)",
      sublabel: "直達外灘步行 3 分鐘亞朵酒店即時房價（外灘＋靜安 6 間點下方卡片直達）",
      sublabelEn: "Direct rates for Atour Bund & 5 more walkable Shanghai NYE hotels below",
      targetUrl: "https://tw.trip.com/hotels/detail/?cityEnName=Shanghai&cityId=2&hotelId=444194&locale=zh-TW",
      badge: "外灘／靜安",
      badgeEn: "Shanghai Stays",
      ctaText: "查即時房價",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      label: "上海迪士尼官方跨年煙火門票＆浦江夜遊船票",
      labelEn: "Shanghai Disneyland Official Tickets & Huangpu River Cruises",
      sublabel: "外灘無官方煙火・想看正式跨年煙火可直訂上海迪士尼電子票",
      sublabelEn: "Passport gate entry for Shanghai Disney NYE fireworks & river cruises",
      targetUrl: "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "跨年煙火",
      badgeEn: "Disney & Cruises",
      ctaText: "查門票票價",
      ctaTextEn: "Check tickets",
    },
    {
      merchant: "kkday",
      label: "浦東／虹橋機場專車接送＆上海磁浮地鐵套票",
      labelEn: "Pudong/Hongqiao Airport Transfers & Shanghai Maglev Passes",
      sublabel: "跨年交管免搶計程車・專車直達外灘或靜安區飯店",
      sublabelEn: "Pre-booked PVG/SHA hotel transfers & 8-minute Maglev tickets",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      badge: "機場接送",
      badgeEn: "Transfers",
      ctaText: "看接送優惠",
      ctaTextEn: "See transfer deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆高速 eSIM（跨年查高德與外灘封站必備）",
      labelEn: "China Unthrottled Travel eSIM (No Extra VPN Needed)",
      sublabel: "落地 3 分鐘開通・直連 Google Maps、LINE 與高德叫車",
      sublabelEn: "Instant QR setup for Shanghai Metro alerts, Amap & messaging",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
  ],
  "kaohsiung-mundo-pixar": [
    {
      merchant: "tripcom",
      primary: true,
      label: "高雄三多商圈・輕軌 C8 展館周邊飯店即時比價",
      labelEn: "Kaohsiung Hotels Near Exhibition Center (LRT C8) & Sanduo",
      sublabel: "搭輕軌直達皮克斯展場與駁二・多數房型享免費取消優惠",
      sublabelEn: "Walkable stays near LRT C8, Pier-2 & Red Line MRT · Free cancellation",
      targetUrl: "https://tw.trip.com/hotels/list?city=619",
      badge: "高雄住宿",
      badgeEn: "Kaohsiung Stays",
      ctaText: "查高雄空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      subIdSuffix: "suzuka",
      label: "順遊必玩！高雄鈴鹿賽道樂園單日暢遊券（捷運草衙站直達）",
      labelEn: "Suzuka Circuit Park Kaohsiung Unlimited Ride Pass (MRT Direct)",
      sublabel: "看完皮克斯展搭紅線 15 分鐘直達 SKM Park・線上約 NT$699 免排隊",
      sublabelEn: "15 min via Red Line from Sanduo — skip ticket booths with mobile QR",
      targetUrl: "https://www.klook.com/zh-TW/activity/8302-suzuka-circuit-park-ticket-kaohsiung/",
      badge: "高雄樂園",
      badgeEn: "Top Theme Park",
      ctaText: "查暢遊票價",
      ctaTextEn: "Check park pass",
    },
    {
      merchant: "klook",
      subIdSuffix: "eda",
      label: "高雄義大遊樂世界優惠電子門票（室內 5D 館＆跨年煙火）",
      labelEn: "E-DA Theme Park Kaohsiung Discount E-Ticket",
      sublabel: "比現場全票 NT$1,080 更省・親子情侶週末兩天一夜最順路",
      sublabelEn: "Save vs NT$1,080 gate price · Ideal weekend pairing with Kaohsiung shows",
      targetUrl: "https://www.klook.com/zh-TW/activity/3911-e-da-theme-park-ticket-kaohsiung/",
      badge: "人氣優惠",
      badgeEn: "E-DA Park",
      ctaText: "查義大票價",
      ctaTextEn: "Check E-DA deals",
    },
    {
      merchant: "kkday",
      label: "高雄高鐵聯票、駁二體驗＆旗津愛河一日遊",
      labelEn: "Kaohsiung HSR Rail Combos, Pier-2 & Harbor Day Tours",
      sublabel: "外縣市搭高鐵南下看展省車資・順遊駁二與棧貳庫最方便",
      sublabelEn: "Save on Taiwan HSR tickets plus curated Kaohsiung waterfront experiences",
      targetUrl: "https://www.kkday.com/zh-tw/city/kaohsiung",
      badge: "交通套票",
      badgeEn: "Rail & Tours",
      ctaText: "看高雄優惠",
      ctaTextEn: "See Kaohsiung deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 旅遊高速 eSIM（高雄輕軌與導航不斷線）",
      labelEn: "Taiwan 5G High-Speed Travel eSIM (Instant Setup)",
      sublabel: "免換實體 SIM 卡・即時查輕軌 C8 時刻與場次 QR Code",
      sublabelEn: "Instant QR activation for Kaohsiung LRT, MRT & entry passes",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買台灣 eSIM",
      ctaTextEn: "Get Taiwan eSIM",
    },
  ],
  "taiwan-nye-2027-guide": [
    {
      merchant: "tripcom",
      primary: true,
      label: "2027 台灣跨年北中南熱門場次周邊飯店即時比價",
      labelEn: "Taiwan 2027 NYE Fireworks Hotels (Taipei, Taichung & Kaohsiung)",
      sublabel: "台北 101、台中水湳、高雄夢時代散場步行回房・篩選免費取消空房",
      sublabelEn: "Walkable stays near Taipei 101, Taichung & Kaohsiung NYE stages",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
      badge: "跨年住宿",
      badgeEn: "NYE Hotels",
      ctaText: "查跨年空房",
      ctaTextEn: "Check NYE rooms",
    },
    {
      merchant: "klook",
      label: "跨年樂園煙火！六福村・麗寶・義大 999 秒優惠電子票",
      labelEn: "Taiwan NYE Theme Park Tickets (Leofoo, Lihpao & E-DA)",
      sublabel: "線上買電子票比現場省數百元・跨年連假玩整天直接看煙火",
      sublabelEn: "Skip ticket booths at Taiwan's top NYE fireworks theme parks",
      targetUrl: "https://www.klook.com/zh-TW/activity/3328-leofoo-village-theme-park-taipei/",
      badge: "跨年樂園",
      badgeEn: "NYE Parks",
      ctaText: "查樂園票價",
      ctaTextEn: "Check park deals",
    },
    {
      merchant: "kkday",
      label: "台灣高鐵跨年聯票、專車接送＆元旦泡湯一日遊",
      labelEn: "Taiwan HSR Combos, Private Transfers & New Year Day Tours",
      sublabel: "南北趕場看跨年演唱會省高鐵車資・元旦順遊阿里山與日月潭",
      sublabelEn: "Bundle HSR rail with New Year day tours across Taiwan",
      targetUrl: "https://www.kkday.com/zh-tw/country/taiwan",
      badge: "高鐵聯票",
      badgeEn: "Rail & Tours",
      ctaText: "看套票優惠",
      ctaTextEn: "See combo deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 旅遊高速 eSIM（跨年現場不斷線）",
      labelEn: "Taiwan 5G High-Speed Travel eSIM (No SIM Swap)",
      sublabel: "免排機場櫃檯・即時查跨年卡司時刻與捷運加班車動線",
      sublabelEn: "Instant QR setup for NYE concert times and transit updates",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買台灣 eSIM",
      ctaTextEn: "Get Taiwan eSIM",
    },
  ],
  "shanghai-nye-2027-guide": [
    {
      merchant: "tripcom",
      primary: true,
      label: "上海外灘・靜安・迪士尼 11 號線跨年飯店即時比價",
      labelEn: "Shanghai NYE Hotels Near The Bund, Jing'an & Disney Line 11",
      sublabel: "外灘無官方煙火・提前鎖定近地鐵與外賓接待高分飯店",
      sublabelEn: "Foreign-card friendly stays near Shanghai countdown hubs",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "上海住宿",
      badgeEn: "Shanghai Hotels",
      ctaText: "查上海空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      label: "上海迪士尼官方跨年煙火門票＆浦江夜遊船票",
      labelEn: "Shanghai Disneyland Official NYE Tickets & Bund Cruises",
      sublabel: "實名護照／台胞證刷碼入園・鎖定跨年唯一官方大型煙火",
      sublabelEn: "Official passport gate entry for Shanghai Disney NYE fireworks",
      targetUrl: "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "跨年煙火",
      badgeEn: "Disney NYE",
      ctaText: "查門票票價",
      ctaTextEn: "Check tickets",
    },
    {
      merchant: "kkday",
      label: "上海機場專車接送＆迪士尼散場直達專車",
      labelEn: "Shanghai Airport Transfers & Post-Fireworks Private Cars",
      sublabel: "跨年散場免擠 2／10／11 號線，專車直送市區飯店門口",
      sublabelEn: "Skip midnight subway crowds straight back to your hotel",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      badge: "專車接送",
      badgeEn: "Transfers",
      ctaText: "看接送優惠",
      ctaTextEn: "See transfer deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆高速 eSIM（跨年導航與叫車必備）",
      labelEn: "China Unthrottled Travel eSIM (No Extra VPN)",
      sublabel: "落地 3 分鐘開通・直連 Google Maps、LINE 與高德地鐵管制公告",
      sublabelEn: "Instant QR setup for Shanghai Metro updates & maps",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
  ],
  "shanghai-christmas-markets": [
    {
      merchant: "tripcom",
      primary: true,
      label: "上海外灘源・靜安・新天地聖誕商圈飯店即時比價",
      labelEn: "Shanghai Hotels Near Bund Origin, Jing'an & Xintiandi Markets",
      sublabel: "步行逛外灘源德國聖誕市集與張園點燈・支援海外信用卡",
      sublabelEn: "Walk straight to Shanghai's top December Christmas markets",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "市集步行圈",
      badgeEn: "Shanghai Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      label: "上海迪士尼冬季奇幻季門票＆黃浦江夜遊船票",
      labelEn: "Shanghai Disneyland Winter Season & Bund River Cruise Tickets",
      sublabel: "逛完外灘聖誕市集順遊黃浦江夜遊或迪士尼冬季雪花巡遊",
      sublabelEn: "Pair Christmas markets with Disney winter shows & Bund cruises",
      targetUrl: "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "冬季門票",
      badgeEn: "Top Sights",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "kkday",
      label: "上海浦東／虹橋機場接送＆市區冬季包車體驗",
      labelEn: "Shanghai Airport Transfers & Winter City Day Tours",
      sublabel: "寒冬免提行李轉車・專車直達外灘與靜安飯店",
      sublabelEn: "Direct PVG/SHA pickups & cozy winter city charters",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      badge: "機場接送",
      badgeEn: "Transfers",
      ctaText: "看接送優惠",
      ctaTextEn: "See transfer deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆高速 eSIM（查市集點燈與支付寶必備）",
      labelEn: "China Unthrottled Travel eSIM (No Extra VPN)",
      sublabel: "免換實體卡・落地即連高德導航、LINE 與社群上傳美照",
      sublabelEn: "Instant QR setup for maps, mobile pay & social sharing",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
  ],
  "shanghai-jiangnan-water-towns": [
    {
      merchant: "klook",
      primary: true,
      label: "上海出發！烏鎮・西塘・周莊・朱家角江南古鎮一日遊",
      labelEn: "Jiangnan Water Town Day Tours From Shanghai (Wuzhen, Zhujiajiao & Zhouzhuang)",
      sublabel: "免煩惱跨城轉車與景區接駁・含搖櫓船與市區往返專車方案",
      sublabelEn: "Hassle-free round-trip transport + optional canal boat rides from Shanghai",
      targetUrl: "https://www.klook.com/zh-TW/search/result/?query=%E4%B8%8A%E6%B5%B7+%E6%B1%9F%E5%8D%97%E5%8F%A4%E9%8E%AE",
      badge: "古鎮一日遊",
      badgeEn: "Water Town Tours",
      ctaText: "查一日遊價",
      ctaTextEn: "Check day tours",
    },
    {
      merchant: "tripcom",
      label: "上海虹橋高鐵站＆烏鎮／蘇州古鎮景區內飯店比價",
      labelEn: "Shanghai Hongqiao HSR & Wuzhen/Suzhou Water Town Hotels",
      sublabel: "支援台胞證／護照線上訂高鐵票＋古鎮景區宿一晚看夜景",
      sublabelEn: "Book China bullet trains & overnight water-town stays with foreign cards",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "高鐵＋住宿",
      badgeEn: "Rail & Stays",
      ctaText: "查古鎮房價",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "kkday",
      label: "上海江南水鄉包車一日遊＆烏鎮搖櫓船體驗",
      labelEn: "Private Shanghai Water Town Charters & Wuzhen Boat Passes",
      sublabel: "親子長輩同行包車最省力・繁體中文客服即時確認",
      sublabelEn: "Private door-to-door day cars for Wuzhen, Xitang & Tongli",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%8A%E6%B5%B7%E5%8F%A4%E9%8E%AE",
      badge: "包車體驗",
      badgeEn: "Private Tours",
      ctaText: "看包車優惠",
      ctaTextEn: "See tour deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆高速 eSIM（跨省高鐵與古鎮導航不斷線）",
      labelEn: "China Unthrottled Travel eSIM (Shanghai, Zhejiang & Jiangsu)",
      sublabel: "免換實體卡・上海到蘇州烏鎮全程直連地圖與通訊軟體",
      sublabelEn: "Reliable cross-province data for bullet trains & water-town maps",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
  ],
};

const TRAVEL_TABLE_URLS = {
  "harbin-ice-snow-world": {
    tripcom: "https://tw.trip.com/hotels/list?city=5",
  },
  "busan-haeundae-capsule-or-beach-train": {
    getyourguide:
      "https://www.getyourguide.com/s/?q=Busan+Haeundae+Blueline+Park",
    tripcom:
      "https://tw.trip.com/things-to-do/list?keyword=%E6%B5%B7%E9%9B%B2%E5%8F%B0%E8%97%8D%E7%B7%9A%E5%85%AC%E5%9C%92",
  },
  "cairns-reef-terminal-stay-dinner": {
    tripcom: "https://tw.trip.com/hotels/list?city=1246",
  },
  "fukuoka-airport-to-hakata": {
    getyourguide: "https://www.getyourguide.com/s/?q=Fukuoka+Japan",
    tripcom:
      "https://tw.trip.com/things-to-do/list?keyword=JR%E4%B9%9D%E5%B7%9E%E5%91%A8%E9%81%8A%E5%88%B8",
  },
  "paris-eiffel-tower-tickets": {
    tripcom:
      "https://tw.trip.com/things-to-do/list?keyword=%E8%89%BE%E8%8F%B2%E7%88%BE%E9%90%B5%E5%A1%94",
  },
  "shanghai-benbang": {
    getyourguide: "https://www.getyourguide.com/s/?q=Shanghai+Food+Tour",
  },
  "shanghai-wukang-walk": {
    getyourguide:
      "https://www.getyourguide.com/s/?q=Shanghai+French+Concession+Walking+Tour",
  },
  "taipei-zoo-penguin-walk": {
    getyourguide: "https://www.getyourguide.com/s/?q=Taipei+Maokong+Gondola",
    tripcom:
      "https://tw.trip.com/things-to-do/list?keyword=%E8%87%BA%E5%8C%97%E5%B8%82%E7%AB%8B%E5%8B%95%E7%89%A9%E5%9C%92",
  },
};

const TABLE_CELL_TO_MERCHANT = Object.assign(Object.create(null), {
  klook: { merchant: "klook" },
  "trip.com": { merchant: "tripcom" },
  "trip.com esim": { merchant: "airalo", subIdSuffix: "esim" },
  "airalo esim": { merchant: "airalo", subIdSuffix: "esim" },
  esim: { merchant: "airalo", subIdSuffix: "esim" },
  airalo: { merchant: "airalo", subIdSuffix: "esim" },
  kkday: { merchant: "kkday" },
  getyourguide: { merchant: "getyourguide" },
  agoda: { merchant: "agoda" },
});

const TRAVEL_META_BY_SLUG = new Map(
  (editorial.travel ?? []).map((guide) => [
    guide.slug,
    { city: guide.city, region: guide.region },
  ]),
);

function buildCityTravelSeeds({ labelZh, labelEn, klookUrl, tripUrl, kkdayUrl, esimRegion, klookBadgeZh, klookBadgeEn, klookTitleZh, klookTitleEn, klookSubZh, klookSubEn, tripTitleZh, tripTitleEn, tripSubZh, tripSubEn, kkdayTitleZh, kkdayTitleEn, kkdaySubZh, kkdaySubEn, tripPrimary = false }) {
  const klookSeed = {
    merchant: "klook",
    ...(!tripPrimary ? { primary: true } : {}),
    label: klookTitleZh,
    labelEn: klookTitleEn,
    sublabel: klookSubZh,
    sublabelEn: klookSubEn,
    targetUrl: klookUrl,
    badge: klookBadgeZh,
    badgeEn: klookBadgeEn,
    ctaText: "查即時票價",
    ctaTextEn: "Check live price",
  };
  const tripSeed = {
    merchant: "tripcom",
    ...(tripPrimary ? { primary: true } : {}),
    label: tripTitleZh,
    labelEn: tripTitleEn,
    sublabel: tripSubZh,
    sublabelEn: tripSubEn,
    targetUrl: tripUrl,
    badge: `${labelZh}住宿`,
    badgeEn: `${labelEn} Hotels`,
    ctaText: "查周邊空房",
    ctaTextEn: "Check hotel rates",
  };
  const kkdaySeed = {
    merchant: "kkday",
    label: kkdayTitleZh,
    labelEn: kkdayTitleEn,
    sublabel: kkdaySubZh,
    sublabelEn: kkdaySubEn,
    targetUrl: kkdayUrl,
    badge: "一日遊體驗",
    badgeEn: "Local Tours",
    ctaText: "看套票優惠",
    ctaTextEn: "See tour deals",
  };
  const airaloUrl = Object.hasOwn(AIRALO_ESIM_URLS, esimRegion)
    ? AIRALO_ESIM_URLS[esimRegion]
    : AIRALO_ESIM_URLS.global;
  const esimSeed = {
    merchant: "airalo",
    subIdSuffix: "esim",
    esimRegion,
    label: esimRegion === "china"
      ? "中國免翻牆旅遊高速 eSIM（免換實體卡・落地即連）"
      : `${labelZh}旅遊 5G 高速 eSIM（免換實體卡・3 分鐘開通）`,
    labelEn: esimRegion === "china"
      ? "China Unthrottled Travel eSIM (No Extra VPN Needed)"
      : `${labelEn} 5G Travel eSIM (Instant QR Setup)`,
    sublabel: esimRegion === "china"
      ? "直連高德、Google Maps、LINE 與 IG・免再裝 VPN"
      : "免排機場櫃檯・隨時查捷運出口、公休日與訂位導航",
    sublabelEn: esimRegion === "china"
      ? "Reliable data for maps, ride-hailing & social apps on arrival"
      : "Instant mobile data for transit routing, food pins & e-tickets",
    targetUrl: airaloUrl,
    badge: esimRegion === "china" ? "免翻牆 eSIM" : "旅遊 eSIM",
    badgeEn: `${labelEn} eSIM`,
    ctaText: "買 eSIM",
    ctaTextEn: "Get eSIM",
  };
  return tripPrimary
    ? [tripSeed, klookSeed, kkdaySeed, esimSeed]
    : [klookSeed, tripSeed, kkdaySeed, esimSeed];
}

const TRAVEL_FALLBACK_BUCKETS = {
  taipei_intl: buildCityTravelSeeds({
    labelZh: "台北",
    labelEn: "Taipei",
    tripPrimary: true,
    klookUrl: "https://www.klook.com/zh-TW/search/result/?query=%E4%B9%9D%E4%BB%BD+%E9%87%8E%E6%9F%B3+%E4%B8%80%E6%97%A5%E9%81%8A",
    tripUrl: "https://tw.trip.com/hotels/list?city=617",
    kkdayUrl: "https://www.kkday.com/zh-tw/city/taipei",
    esimRegion: "taiwan",
    klookBadgeZh: "一日遊推薦",
    klookBadgeEn: "Day Tours",
    klookTitleZh: "野柳・九份・十分一日遊＆北投烏來溫泉湯屋",
    klookTitleEn: "Yehliu, Jiufen & Shifen Day Tours + Beitou Hot Springs",
    klookSubZh: "免開車輕鬆玩北台灣經典景點・手機 QR 憑證即買即用",
    klookSubEn: "No-car day trips from Taipei plus private Beitou & Wulai hot springs",
    tripTitleZh: "台北捷運站步行 5 分鐘高分飯店即時比價",
    tripTitleEn: "Taipei MRT-Connected Hotels Near Top Food Streets",
    tripSubZh: "下樓搭捷運吃遍名單・多數房型支援免費取消",
    tripSubEn: "Walk to MRT exits, night markets & breakfast counters · Free cancellation",
    kkdayTitleZh: "桃園機場專車接送＆台北交通卡伴手禮體驗",
    kkdayTitleEn: "Taoyuan Airport Transfers, EasyCard & Taipei Food Tours",
    kkdaySubZh: "早班機直送飯店放行李・人氣禮盒與包車一站訂",
    kkdaySubEn: "Direct TPE airport pickups, Taipei Fun Pass & curated food walks",
  }),
  taipei_local: buildCityTravelSeeds({
    labelZh: "台北",
    labelEn: "Taipei",
    tripPrimary: false,
    klookUrl: "https://www.klook.com/zh-TW/activity/60461-trio-hot-spring-newtaipei/",
    tripUrl: "https://tw.trip.com/hotels/list?city=617",
    kkdayUrl: "https://www.kkday.com/zh-tw/city/taipei",
    esimRegion: "taiwan",
    klookBadgeZh: "泡湯人氣",
    klookBadgeEn: "Hot Springs",
    klookTitleZh: "北台灣溫泉湯屋精選（北投享溫泉／烏來馥森阪治／礁溪蔥澡）",
    klookTitleEn: "North Taiwan Private Hot Springs & Yehliu–Jiufen Day Tours",
    klookSubZh: "吃美食順排北投、烏來泡湯或週末近郊一日遊・電子憑證免現場久候",
    klookSubEn: "Pair Taipei food crawls with Beitou/Wulai hot springs or Yehliu day trips",
    tripTitleZh: "台北捷運沿線飯店＆週末小旅行住宿即時比價",
    tripTitleEn: "Taipei MRT-Connected Hotels Near Top Dining Streets",
    tripSubZh: "精選板南線、淡水信義線步行圈高評價旅宿・免費取消選項齊全",
    tripSubEn: "Walkable stays near Red & Blue Line food hubs · Free cancellation",
    kkdayTitleZh: "台北高鐵聯票、在地美食餐券＆週末手作體驗",
    kkdayTitleEn: "Taipei Dining Vouchers, HSR Rail & Local Experiences",
    kkdaySubZh: "支援台灣多元付款・台北近郊包車與人氣伴手禮即買即用",
    kkdaySubEn: "Instant dining deals, airport transfers & guided day tours",
  }),
  kaohsiung: buildCityTravelSeeds({
    labelZh: "高雄",
    labelEn: "Kaohsiung",
    tripPrimary: true,
    klookUrl: "https://www.klook.com/zh-TW/activity/8302-suzuka-circuit-park-ticket-kaohsiung/",
    tripUrl: "https://tw.trip.com/hotels/list?city=619",
    kkdayUrl: "https://www.kkday.com/zh-tw/city/kaohsiung",
    esimRegion: "taiwan",
    klookBadgeZh: "高雄樂園",
    klookBadgeEn: "Top Park",
    klookTitleZh: "高雄鈴鹿賽道樂園・義大遊樂世界＆駁二愛河體驗",
    klookTitleEn: "Kaohsiung Suzuka Circuit Park, E-DA Theme Park & Day Tours",
    klookSubZh: "捷運草衙站直達鈴鹿暢遊券與義大優惠電子票・即買即用免排隊",
    klookSubEn: "Skip ticket booths at Kaohsiung's top parks & harbor experiences",
    tripTitleZh: "高雄捷運紅線・左營／巨蛋／三多商圈飯店即時比價",
    tripTitleEn: "Kaohsiung Red & Orange Line MRT Hotel Deals",
    tripSubZh: "下樓搭捷運與輕軌跑美食清單・多數房型享免費取消",
    tripSubEn: "Walk to MRT & LRT stops for food walks and waterfront venues",
    kkdayTitleZh: "高雄高鐵國旅聯票、旗津渡輪＆在地體驗優惠",
    kkdayTitleEn: "Kaohsiung HSR Rail Combos, Cijin & Local Experiences",
    kkdaySubZh: "跨縣市搭高鐵南下吃美食省車資・繁體中文客服即時確認",
    kkdaySubEn: "Save on HSR rail to Kaohsiung plus harbor & food tours",
  }),
  tainan: buildCityTravelSeeds({
    labelZh: "台南",
    labelEn: "Tainan",
    tripPrimary: false,
    klookUrl: "https://www.klook.com/zh-TW/search/result/?query=%E5%8F%B0%E5%8D%97+%E4%B8%80%E6%97%A5%E9%81%8A",
    tripUrl: "https://tw.trip.com/hotels/list?keyword=Tainan",
    kkdayUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%8F%B0%E5%8D%97",
    esimRegion: "taiwan",
    klookBadgeZh: "台南優惠",
    klookBadgeEn: "Tainan Tours",
    klookTitleZh: "高鐵台南聯票 75 折起・奇美博物館＆四草安平一日遊",
    klookTitleEn: "Taiwan HSR Tainan Combos, Chimei Museum & Anping Day Tours",
    klookSubZh: "搭高鐵衝台南吃牛肉湯與小吃省車資・熱門景點電子票免排隊",
    klookSubEn: "Save on high-speed rail to Tainan plus museum & canal day trips",
    tripTitleZh: "台南中西區・國華街・赤崁樓步行圈飯店即時比價",
    tripTitleEn: "Walkable Hotels in Tainan West Central District & Guohua St",
    tripSubZh: "下樓步行搶早場牛肉湯與碗粿・多數房型支援免費取消",
    tripSubEn: "Stay steps from Tainan's iconic beef soup & street-food lanes",
    kkdayTitleZh: "台南機車租借、高鐵假期＆安平漁光島特色體驗",
    kkdayTitleEn: "Tainan Scooter Rentals, HSR Packages & Local Food Tours",
    kkdaySubZh: "台南車站取車最省力・吃遍巷弄老店不斷點",
    kkdaySubEn: "Easy station rentals, transfers & curated heritage walks",
  }),
  taichung: buildCityTravelSeeds({
    labelZh: "台中",
    labelEn: "Taichung",
    tripPrimary: false,
    klookUrl: "https://www.klook.com/zh-TW/activity/12080-lihpao-land-theme-park-combo-ticket-taichung/",
    tripUrl: "https://tw.trip.com/hotels/list?keyword=Taichung",
    kkdayUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%8F%B0%E4%B8%AD",
    esimRegion: "taiwan",
    klookBadgeZh: "台中人氣",
    klookBadgeEn: "Taichung Picks",
    klookTitleZh: "台中麗寶樂園・高美濕地＆日月潭／清境無車一日遊",
    klookTitleEn: "Lihpao Land Taichung, Gaomei Wetlands & Sun Moon Lake Day Tours",
    klookSubZh: "高鐵聯票 75 折起＋熱門樂園與中台灣免開車一日遊電子憑證",
    klookSubEn: "Bundle Taichung theme parks with no-car Sun Moon Lake & Cingjing trips",
    tripTitleZh: "台中勤美・逢甲・車站周邊高評價飯店即時比價",
    tripTitleEn: "Taichung Hotels Near Station, Calligraphy Greenway & Feng Chia",
    tripSubZh: "吃完市場老店與夜市散步回房・免費取消房型選擇多",
    tripSubEn: "Central Taichung stays near top markets & night markets",
    kkdayTitleZh: "台中高鐵聯票、包車接送＆人氣美食伴手禮",
    kkdayTitleEn: "Taichung HSR Combos, Private Charters & Local Treats",
    kkdaySubZh: "繁體中文預訂・輕鬆串聯台中美食與中台灣一日行程",
    kkdaySubEn: "Hassle-free transfers, day charters & local dining vouchers",
  }),
  yilan: buildCityTravelSeeds({
    labelZh: "宜蘭",
    labelEn: "Yilan",
    tripPrimary: false,
    klookUrl: "https://www.klook.com/zh-TW/activity/76408-hot-spring-onion-art-bath-yulan/",
    tripUrl: "https://tw.trip.com/hotels/list?keyword=Yilan",
    kkdayUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%AE%9C%E8%98%AD",
    esimRegion: "taiwan",
    klookBadgeZh: "礁溪泡湯",
    klookBadgeEn: "Yilan Hot Springs",
    klookTitleZh: "礁溪蔥澡藝術湯屋・太平山＆龜山島宜蘭一日遊",
    klookTitleEn: "Jiaoxi Hot Spring Onion Baths, Taipingshan & Yilan Day Tours",
    klookSubZh: "礁溪車站步行 5 分鐘文青湯屋與宜蘭必玩體驗・手機 QR 即時確認",
    klookSubEn: "Artistic Jiaoxi private hot springs & guided Yilan nature excursions",
    tripTitleZh: "礁溪溫泉飯店・羅東夜市周邊旅宿即時比價",
    tripTitleEn: "Jiaoxi Hot Spring Resorts & Luodong Night Market Hotels",
    tripSubZh: "住一晚泡美人湯兼逛羅東夜市・多數房型支援免費取消",
    tripSubEn: "Overnight hot spring stays near Jiaoxi & Luodong food streets",
    kkdayTitleZh: "宜蘭包車一日遊、傳藝中心門票＆農場體驗",
    kkdayTitleEn: "Yilan Private Charters, NCFTA Tickets & Farm Experiences",
    kkdaySubZh: "台北出發免開車玩宜蘭・親子情侶週末行程一次排好",
    kkdaySubEn: "No-car day trips from Taipei with instant mobile vouchers",
  }),
  taiwan: buildCityTravelSeeds({
    labelZh: "台灣",
    labelEn: "Taiwan",
    tripPrimary: false,
    klookUrl: "https://www.klook.com/zh-TW/activity/3328-leofoo-village-theme-park-taipei/",
    tripUrl: "https://tw.trip.com/hotels/list?keyword=Taiwan",
    kkdayUrl: "https://www.kkday.com/zh-tw/country/taiwan",
    esimRegion: "taiwan",
    klookBadgeZh: "台灣精選",
    klookBadgeEn: "Taiwan Picks",
    klookTitleZh: "台灣主題樂園、北投烏來泡湯＆野柳阿里山經典一日遊",
    klookTitleEn: "Taiwan Theme Parks, Hot Springs & Classic Day Tours",
    klookSubZh: "六福村、麗寶、北投湯屋與無車族一日遊電子票・即買即用省預算",
    klookSubEn: "Instant QR passes for Taiwan theme parks, hot springs & guided day trips",
    tripTitleZh: "全台主要城市捷運／高鐵站周邊高評價飯店比價",
    tripTitleEn: "Top-Rated Taiwan Hotels Near MRT & HSR Stations",
    tripSubZh: "台北、台中、台南、高雄吃遍在地老店首選住宿・支援免費取消",
    tripSubEn: "Walkable stays across Taipei, Taichung, Tainan & Kaohsiung",
    kkdayTitleZh: "台灣高鐵國旅聯票 75 折起・包車接送與伴手禮",
    kkdayTitleEn: "Taiwan HSR Rail Combos, Transfers & Local Experiences",
    kkdaySubZh: "繁體中文預訂・跨縣市美食之旅省車資又省時",
    kkdaySubEn: "Save on intercity HSR rail, airport pickups & curated tours",
  }),
  shanghai: buildCityTravelSeeds({
    labelZh: "上海",
    labelEn: "Shanghai",
    tripPrimary: true,
    klookUrl: "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
    tripUrl: "https://tw.trip.com/hotels/list?city=2",
    kkdayUrl: "https://www.kkday.com/zh-tw/city/shanghai",
    esimRegion: "china",
    klookBadgeZh: "上海門票",
    klookBadgeEn: "Shanghai Passes",
    klookTitleZh: "上海迪士尼官方電子票・黃浦江遊船＆江南古鎮一日遊",
    klookTitleEn: "Shanghai Disneyland Official Tickets, Bund Cruises & Water Towns",
    klookSubZh: "支援海外信用卡・護照／台胞證直刷入園免換紙本票",
    klookSubEn: "Passport gate entry for Disney, river cruises & Jiangnan day trips",
    tripTitleZh: "上海黃浦・靜安・法租界地鐵周邊飯店即時比價",
    tripTitleEn: "Shanghai Hotels in Huangpu, Jing'an & French Concession",
    tripSubZh: "步行直達人氣商圈與老字號・支援海外卡與外賓接待篩選",
    tripSubEn: "Foreign-card friendly stays near top Shanghai Metro hubs",
    kkdayTitleZh: "浦東／虹橋機場專車接送＆上海磁浮地鐵套票",
    kkdayTitleEn: "Pudong/Hongqiao Airport Transfers & Shanghai Maglev Passes",
    kkdaySubZh: "落地直送市區飯店放行李・免拉行李擠地鐵",
    kkdaySubEn: "Door-to-door PVG/SHA transfers & 8-minute Maglev tickets",
  }),
  china: buildCityTravelSeeds({
    labelZh: "中國",
    labelEn: "China",
    tripPrimary: true,
    klookUrl: "https://www.klook.com/zh-TW/country/2-china-things-to-do/",
    tripUrl: "https://tw.trip.com/hotels/list?keyword=China",
    kkdayUrl: "https://www.kkday.com/zh-tw/country/china",
    esimRegion: "china",
    klookBadgeZh: "熱門票券",
    klookBadgeEn: "China Passes",
    klookTitleZh: "中國各大城市主題樂園、古鎮導覽＆景點電子門票",
    klookTitleEn: "Mainland China Theme Parks, Sightseeing & Guided Day Tours",
    klookSubZh: "繁體中文預訂・護照／台胞證實名出票免現場排隊",
    klookSubEn: "Foreign-card friendly attraction tickets & guided tours across China",
    tripTitleZh: "中國高鐵車票＆各大城市外賓友善飯店即時比價",
    tripTitleEn: "China High-Speed Rail & Foreign-Guest Friendly Hotels",
    tripSubZh: "台胞證／護照直接線上訂高鐵與暖氣房型・多數支援免費取消",
    tripSubEn: "Book CRH bullet trains & city-center hotels with international cards",
    kkdayTitleZh: "中國機場專車接送＆跨城包車一日遊",
    kkdayTitleEn: "China Airport Transfers & Private City Charters",
    kkdaySubZh: "繁體中文客服支援・跨城移動與親子同行最省力",
    kkdaySubEn: "Reliable airport pickups & private drivers booked in advance",
  }),
  japan: buildCityTravelSeeds({
    labelZh: "日本",
    labelEn: "Japan",
    tripPrimary: false,
    klookUrl: "https://www.klook.com/zh-TW/country/4-japan-things-to-do/",
    tripUrl: "https://tw.trip.com/hotels/list?keyword=Japan",
    kkdayUrl: "https://www.kkday.com/zh-tw/country/japan",
    esimRegion: "japan",
    klookBadgeZh: "日本一日遊",
    klookBadgeEn: "Japan Tours",
    klookTitleZh: "日本經典一日遊、主題樂園＆交通周遊券電子票",
    klookTitleEn: "Japan Day Tours, Theme Parks & Rail Pass E-Tickets",
    klookSubZh: "富士山、白川鄉、USJ 與 JR Pass 即買即用 QR 憑證",
    klookSubEn: "Instant QR passes for Mt. Fuji tours, theme parks & regional rail",
    tripTitleZh: "東京・大阪・京都・福岡車站步行圈飯店即時比價",
    tripTitleEn: "Japan Station-Connected Hotels (Tokyo, Osaka, Kyoto & Fukuoka)",
    tripSubZh: "下樓搭新幹線與地鐵最方便・多數房型支援免費取消",
    tripSubEn: "Walkable hotels next to JR & metro stations · Free cancellation",
    kkdayTitleZh: "日本機場快線、包車接送＆雪季特色一日遊",
    kkdayTitleEn: "Japan Airport Express, Private Transfers & Seasonal Day Tours",
    kkdaySubZh: "成田／關西／羽田進市區交通與滑雪團一次訂",
    kkdaySubEn: "Airport trains, hotel transfers & curated seasonal excursions",
  }),
  korea: buildCityTravelSeeds({
    labelZh: "韓國",
    labelEn: "South Korea",
    tripPrimary: false,
    klookUrl: "https://www.klook.com/zh-TW/country/5-south-korea-things-to-do/",
    tripUrl: "https://tw.trip.com/hotels/list?keyword=South+Korea",
    kkdayUrl: "https://www.kkday.com/zh-tw/country/south-korea",
    esimRegion: "southKorea",
    klookBadgeZh: "韓國必玩",
    klookBadgeEn: "Korea Passes",
    klookTitleZh: "韓國滑雪一日遊、景點通票＆機場快線電子票",
    klookTitleEn: "South Korea Day Tours, City Passes & Airport Rail E-Tickets",
    klookSubZh: "首爾轉轉卡、釜山通行證與近郊一日遊 QR 快速兌換",
    klookSubEn: "Instant QR passes for Seoul, Busan & Jeju attractions and tours",
    tripTitleZh: "首爾明洞弘大・釜山海雲台西面飯店即時比價",
    tripTitleEn: "Seoul & Busan Subway-Connected Hotel Deals",
    tripSubZh: "貼近地鐵站與熱門商圈・支援免費取消與即時查價",
    tripSubEn: "Stay steps from Seoul & Busan transit hubs · Free cancellation",
    kkdayTitleZh: "韓國 WOWPASS 交通卡、機場接送與在地一日團",
    kkdayTitleEn: "South Korea Transit Cards, Transfers & Guided Day Trips",
    kkdaySubZh: "仁川／金海機場接送與中文導覽行程一站預訂",
    kkdaySubEn: "Airport pickups, transit cards & curated local experiences",
  }),
  hong_kong: buildCityTravelSeeds({
    labelZh: "香港",
    labelEn: "Hong Kong",
    tripPrimary: false,
    klookUrl: "https://www.klook.com/zh-TW/city/hong-kong-2/",
    tripUrl: "https://tw.trip.com/hotels/list?keyword=Hong+Kong",
    kkdayUrl: "https://www.kkday.com/zh-tw/city/hong-kong",
    esimRegion: "hongKong",
    klookBadgeZh: "香港票券",
    klookBadgeEn: "HK Passes",
    klookTitleZh: "香港迪士尼、機場快線＆太平山頂纜車電子票",
    klookTitleEn: "Hong Kong Disneyland, Airport Express & Peak Tram E-Tickets",
    klookSubZh: "八達通與熱門景點電子憑證即買即用・免現場排隊購票",
    klookSubEn: "Skip ticket lines with instant QR entry across Hong Kong",
    tripTitleZh: "香港尖沙咀・銅鑼灣・中環港鐵周邊飯店即時比價",
    tripTitleEn: "Hong Kong MTR-Connected Hotels (Tsim Sha Tsui, Central & Causeway Bay)",
    tripSubZh: "步行直達港鐵與人氣茶餐廳・多數房型支援免費取消",
    tripSubEn: "Central stays near Hong Kong MTR hubs · Live rates & free cancellation",
    kkdayTitleZh: "港澳跨境船票、機場接送＆香港在地導覽體驗",
    kkdayTitleEn: "HK–Macau Ferries, Airport Transfers & Local Tours",
    kkdaySubZh: "繁體中文預訂・輕鬆串聯香港市區與澳門一日遊",
    kkdaySubEn: "Cross-harbor ferries, transfers & curated neighborhood walks",
  }),
};

function resolveTravelSeeds(slug, options) {
  const safeSlug = String(slug ?? "");
  if (Object.hasOwn(TRAVEL_SEEDS, safeSlug)) {
    return TRAVEL_SEEDS[safeSlug];
  }
  const meta = TRAVEL_META_BY_SLUG.get(safeSlug);
  const city = String(meta?.city ?? "").toLowerCase();
  const region = String(meta?.region ?? "").toLowerCase();
  const slugLower = safeSlug.toLowerCase();
  const locale = options?.locale ?? "zh-Hant";
  const isIntl = locale === "en" || locale === "ja" || locale === "ko";

  if (slugLower.startsWith("shanghai-") || city.includes("上海") || city.includes("shanghai")) {
    return TRAVEL_FALLBACK_BUCKETS.shanghai;
  }
  if (region.includes("中國") || region.includes("china") || slugLower.startsWith("china-") || slugLower.startsWith("harbin-") || slugLower.startsWith("beijing-")) {
    return TRAVEL_FALLBACK_BUCKETS.china;
  }
  if (slugLower.startsWith("kaohsiung-") || city.includes("高雄") || city.includes("kaohsiung")) {
    return TRAVEL_FALLBACK_BUCKETS.kaohsiung;
  }
  if (slugLower.startsWith("tainan-") || city.includes("台南") || city.includes("tainan")) {
    return TRAVEL_FALLBACK_BUCKETS.tainan;
  }
  if (slugLower.startsWith("taichung-") || city.includes("台中") || city.includes("taichung")) {
    return TRAVEL_FALLBACK_BUCKETS.taichung;
  }
  if (slugLower.startsWith("yilan-") || city.includes("宜蘭") || city.includes("yilan")) {
    return TRAVEL_FALLBACK_BUCKETS.yilan;
  }
  if (
    slugLower.startsWith("taipei-") ||
    slugLower.startsWith("xinyi-") ||
    city.includes("台北") ||
    city.includes("臺北") ||
    city.includes("taipei")
  ) {
    return isIntl ? TRAVEL_FALLBACK_BUCKETS.taipei_intl : TRAVEL_FALLBACK_BUCKETS.taipei_local;
  }
  if (
    region.includes("台灣") ||
    region.includes("taiwan") ||
    slugLower.startsWith("taiwan-") ||
    slugLower.startsWith("hsinchu-") ||
    slugLower.startsWith("chiayi-") ||
    slugLower.includes("stinky-tofu") ||
    slugLower.includes("hotpot")
  ) {
    return TRAVEL_FALLBACK_BUCKETS.taiwan;
  }
  if (region.includes("日本") || region.includes("japan") || /tokyo|osaka|kyoto|fukuoka/.test(slugLower)) {
    return TRAVEL_FALLBACK_BUCKETS.japan;
  }
  if (region.includes("韓國") || region.includes("korea") || /seoul|busan|jeju/.test(slugLower)) {
    return TRAVEL_FALLBACK_BUCKETS.korea;
  }
  if (region.includes("香港") || region.includes("hong kong") || /hong-kong|hk-/.test(slugLower)) {
    return TRAVEL_FALLBACK_BUCKETS.hong_kong;
  }
  return DEFAULT_TRAVEL_SEEDS;
}

export function getTravelMerchantLink(slug, cellText, options) {
  if (typeof cellText !== "string") return null;
  const cellKey = cellText.trim().toLowerCase();
  const entry = Object.hasOwn(TABLE_CELL_TO_MERCHANT, cellKey)
    ? TABLE_CELL_TO_MERCHANT[cellKey]
    : null;
  if (!entry) return null;
  const { merchant, subIdSuffix } = entry;
  if (!shouldRenderSeed(merchant, options)) return null;

  const safeSlug = String(slug ?? "");
  const locale = options?.locale ?? "zh-Hant";
  const isIntl = locale === "en" || locale === "ja" || locale === "ko";
  const slugTable = Object.hasOwn(TRAVEL_TABLE_URLS, safeSlug)
    ? TRAVEL_TABLE_URLS[safeSlug]
    : undefined;
  const tableUrl =
    subIdSuffix || !slugTable || !Object.hasOwn(slugTable, merchant)
      ? undefined
      : slugTable[merchant];
  const seeds = resolveTravelSeeds(safeSlug, options);
  const seed = subIdSuffix
    ? seeds?.find((item) => item.merchant === merchant && item.subIdSuffix === subIdSuffix)
    : seeds?.find((item) => item.merchant === merchant && !item.subIdSuffix) ??
      seeds?.find((item) => item.merchant === merchant);

  let targetUrl;
  if (tableUrl) {
    targetUrl = localizeAffiliateTargetUrl(tableUrl, locale);
  } else if (seed) {
    const baseUrl = isIntl && seed.targetUrlEn ? seed.targetUrlEn : seed.targetUrl;
    targetUrl = baseUrl ? localizeAffiliateTargetUrl(baseUrl, locale) : undefined;
  } else if (subIdSuffix === "esim" && merchant === "airalo") {
    const esimSeed = seeds?.find((item) => item.subIdSuffix === "esim");
    const regionKey =
      esimSeed?.esimRegion && Object.hasOwn(AIRALO_ESIM_URLS, esimSeed.esimRegion)
        ? esimSeed.esimRegion
        : "global";
    targetUrl = AIRALO_ESIM_URLS[regionKey];
  }
  if (!targetUrl) return null;

  const subId = subIdSuffix
    ? `travel_${safeSlug}_table_${merchant}_${subIdSuffix}`
    : `travel_${safeSlug}_table_${merchant}`;
  return {
    merchant,
    merchantLabel: MERCHANT_LABELS[merchant],
    href: resolveMerchantHref(merchant, targetUrl, subId, options),
    subId,
  };
}

const DEFAULT_TRAVEL_SEEDS = [
  {
    merchant: "klook",
    primary: true,
    label: "當地必玩景點電子票＆經典一日遊優惠",
    labelEn: "Local Attraction E-Tickets & Guided Day Tour Deals",
    sublabel: "即買即用 QR Code・免現場排隊購票",
    sublabelEn: "Instant QR vouchers · Skip on-site ticket booths",
    targetUrl: "https://www.klook.com/zh-TW/experiences/",
    badge: "熱門票券",
    badgeEn: "Top Passes",
    ctaText: "查即時票價",
    ctaTextEn: "Check live price",
  },
  {
    merchant: "tripcom",
    label: "目的地市中心飯店＆高鐵住宿即時比價",
    labelEn: "Compare Central Hotels & Station-Connected Stays",
    sublabel: "即時房價透明比較・多數房型支援免費取消",
    sublabelEn: "Live rates with flexible free cancellation options",
    targetUrl: "https://tw.trip.com/hotels/",
    badge: "飯店比價",
    badgeEn: "Hotel Deals",
    ctaText: "查周邊空房",
    ctaTextEn: "Check hotel rates",
  },
  {
    merchant: "kkday",
    label: "精選一日遊、專車接送＆在地體驗優惠",
    labelEn: "Top Day Tours, Airport Transfers & Local Experiences",
    sublabel: "繁體中文客服保障・熱門行程提前卡位",
    sublabelEn: "Instant confirmation for guided day trips & transfers",
    targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%80%E6%97%A5%E9%81%8A",
    ctaText: "看套票優惠",
    ctaTextEn: "See tour deals",
  },
  {
    merchant: "airalo",
    subIdSuffix: "esim",
    esimRegion: "global",
    label: "出國旅遊高速 eSIM（免換實體 SIM 卡）",
    labelEn: "Instant Travel eSIM Data (No Physical SIM Swap)",
    sublabel: "落地秒連導航、叫車與門票憑證",
    sublabelEn: "Stay online on arrival for maps, rides & mobile tickets",
    targetUrl: AIRALO_ESIM_URLS.global,
    badge: "eSIM",
    badgeEn: "eSIM",
    ctaText: "買 eSIM",
    ctaTextEn: "Get eSIM",
  },
];

const GUIDE_SEEDS = {
  "japan-korea-saved-places-trip": [
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "asia",
      primary: true,
      label: "日韓高速旅遊 eSIM（日本／韓國免換卡・3 分鐘開通）",
      labelEn: "Japan & South Korea Travel eSIM (Instant QR Setup)",
      sublabel: "落地立刻開 Savvy 與 Google Maps 跑遍收藏清單",
      sublabelEn: "Land connected for Savvy maps, Naver Map & transit routing",
      targetUrl: AIRALO_ESIM_URLS.asia,
      badge: "出國必備",
      badgeEn: "Essential eSIM",
      ctaText: "買日韓 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "klook",
      label: "日本 JR Pass／韓國 KTX＆機場快線電子票",
      labelEn: "Japan JR Pass, Korea KTX & Airport Express E-Tickets",
      sublabel: "跨城市移動先訂電子憑證・到站免排人工售票口",
      sublabelEn: "Book airport express & intercity rail passes before you fly",
      targetUrl: "https://www.klook.com/zh-TW/tetris/promo/japan-rail-pass/",
      badge: "交通票券",
      badgeEn: "Rail Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      label: "東京・大阪・首爾・釜山機票＆車站飯店即時比價",
      labelEn: "Tokyo, Osaka, Seoul & Busan Hotels + Flight Deals",
      sublabel: "對照收藏地圖選步行圈住宿・支援免費取消選項",
      sublabelEn: "Pick hotels right next to your saved spots · Free cancellation",
      targetUrl: "https://tw.trip.com/",
      badge: "機酒比價",
      badgeEn: "Hotels & Flights",
      ctaText: "查機酒優惠",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "kkday",
      label: "日韓熱門展望台・樂園門票＆必吃餐廳預約",
      labelEn: "Japan & Korea Theme Parks, Observatories & Dining Passes",
      sublabel: "繁體中文客服・熱門時段提前鎖定不怕現場完售",
      sublabelEn: "Lock in timed-entry tickets & popular local experiences early",
      targetUrl: "https://www.kkday.com/zh-tw/country/japan",
      ctaText: "看熱門優惠",
      ctaTextEn: "See pass deals",
    },
  ],
};

const DEFAULT_GUIDE_SEEDS = [
  {
    merchant: "klook",
    primary: true,
    label: "全球熱門景點門票＆機場交通周遊券（電子票免排隊）",
    labelEn: "Skip-the-Line Attraction Tickets & Airport Rail Passes",
    sublabel: "出發前先買好 QR 電子票・熱門展演與樂園省時又省錢",
    sublabelEn: "Book instant QR tickets before departure and skip booth lines",
    targetUrl: "https://www.klook.com/zh-TW/",
    badge: "行前必備",
    badgeEn: "Top Passes",
    ctaText: "查即時票價",
    ctaTextEn: "Check live price",
  },
  {
    merchant: "tripcom",
    label: "自由行機票、高鐵與高分飯店即時比價",
    labelEn: "Compare Hotels, Flights & High-Speed Rail Worldwide",
    sublabel: "依收藏地圖鎖定黃金地段住宿・多數房型支援免費取消",
    sublabelEn: "Stay near your pinned spots · Live pricing & free cancellation",
    targetUrl: "https://tw.trip.com/",
    badge: "機酒比價",
    badgeEn: "Hotels & Rail",
    ctaText: "查機酒優惠",
    ctaTextEn: "Check hotel rates",
  },
  {
    merchant: "kkday",
    label: "日韓台港人氣一日遊＆專車接送優惠",
    labelEn: "Curated Day Tours, Airport Transfers & Local Experiences",
    sublabel: "繁體中文介面與多元付款・熱門行程即時確認",
    sublabelEn: "Instant booking for day trips, transfers & local dining vouchers",
    targetUrl: "https://www.kkday.com/zh-tw",
    ctaText: "看行程優惠",
    ctaTextEn: "See tour deals",
  },
  {
    merchant: "airalo",
    subIdSuffix: "esim",
    esimRegion: "global",
    label: "全球 190+ 國家旅遊 eSIM（免換實體 SIM 卡）",
    labelEn: "Global Travel eSIM for 190+ Destinations (No SIM Swap)",
    sublabel: "下飛機掃碼即連線・隨時開地圖與訂票憑證不卡頓",
    sublabelEn: "Activate in minutes for instant maps & mobile tickets on landing",
    targetUrl: AIRALO_ESIM_URLS.global,
    badge: "旅遊 eSIM",
    badgeEn: "Travel eSIM",
    ctaText: "買 eSIM",
    ctaTextEn: "Get eSIM",
  },
  {
    merchant: "agoda",
    label: "精選住宿會員價與延後付款方案",
    labelEn: "Member Hotel Deals & Pay-Later Stays",
    sublabel: "支援延後付款與免費取消房型",
    sublabelEn: "Pay-later rooms with flexible cancellation",
    targetUrl: "https://www.agoda.com/zh-tw/",
  },
];

const SHANGHAI_STATION_SLUGS = new Set(
  (publicMetro.shanghaiFoodStations ?? []).map((station) => station.slug),
);

const POST_SEEDS = {
  "taipei-coffee-festival-top-10": [
    {
      merchant: "klook",
      primary: true,
      subIdSuffix: "hotspring",
      label: "順搭紅線泡湯！北投享溫泉 24H 白磺泉湯屋／大眾風呂",
      labelEn: "Pair With Beitou Water House Hot Springs (Direct Red Line MRT)",
      sublabel: "圓山站搭紅線直奔北投泡暖湯・電子票券免現場久候",
      sublabelEn: "Hop straight up the Red Line from Yuanshan to Beitou's white-sulfur baths",
      targetUrl: "https://www.klook.com/zh-TW/activity/47700-xiang-hot-spring-spa-beitou/",
      badge: "紅線順遊",
      badgeEn: "Hot Springs",
      ctaText: "查湯屋票價",
      ctaTextEn: "Check hot springs",
    },
    {
      merchant: "tripcom",
      label: "圓山・中山・雙連捷運紅線高分飯店即時比價",
      labelEn: "Taipei Red Line Hotels Near Yuanshan & Zhongshan",
      sublabel: "下樓搭紅線直達花博與士林北投・多數房型支援免費取消",
      sublabelEn: "Walkable stays near Yuanshan Expo Park & Zhongshan cafes",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
      badge: "紅線住宿",
      badgeEn: "Taipei Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      subIdSuffix: "event",
      label: "台北咖啡節門票＆限量啜飲體驗券（線上免排隊）",
      labelEn: "Taipei Coffee Festival Admission & Tasting Pass",
      sublabel: "2026/12/3–12/6 圓山花博｜現場僅收 LINE Pay，先買電子票直接入場",
      sublabelEn: "Dec 3–6 at Yuanshan Expo Park · Skip on-site queues with instant e-voucher",
      directHref: "https://klook.tpx.lu/jyRTO0sf",
      badge: "活動資訊",
      badgeEn: "Event Ticket",
      ctaText: "看活動門票",
      ctaTextEn: "Get event ticket",
    },
  ],
  "shanghai-first-visit-top-10-sights": [
    {
      merchant: "klook",
      primary: true,
      label: "外灘浦江遊船＆東方明珠門票（電子票免排隊）",
      labelEn: "Huangpu River Cruise & Oriental Pearl Tower E-Tickets",
      sublabel: "初次造訪上海必玩景點・手機 QR 掃碼入場省排隊時間",
      sublabelEn: "Skip ticket lines at Shanghai's top 10 landmarks with instant QR entry",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E4%B8%8A%E6%B5%B7+%E6%9D%B1%E6%96%B9%E6%98%8E%E7%8F%A0+%E6%B5%A6%E6%B1%9F%E9%81%8A%E8%88%B9",
      badge: "必玩套票",
      badgeEn: "Top Sights",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      label: "外灘・南京東路地鐵 2 號線飯店即時比價",
      labelEn: "The Bund & Nanjing East Rd Hotels (Metro Line 2)",
      sublabel: "走路看外灘夜景・支援海外信用卡與多數房型免費取消",
      sublabelEn: "Walk to Bund night views · Foreign credit cards & free cancellation",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "市中心住宿",
      badgeEn: "Central Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆 eSIM（直連 Google Maps／LINE／IG）",
      labelEn: "China Unthrottled Travel eSIM (No Extra VPN)",
      sublabel: "下飛機 3 分鐘開通・查上海地鐵與排隊不卡頓",
      sublabelEn: "Instant arrival data for maps, LINE & Instagram without extra VPN",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
    {
      merchant: "kkday",
      label: "浦東機場磁浮列車＆專車直達市區接送",
      labelEn: "Shanghai Maglev Train & Private Airport Transfers",
      sublabel: "8 分鐘進市區或專車直送飯店，首遊上海免拉行李轉車",
      sublabelEn: "Fast 8-min Maglev or door-to-door pickup straight to your hotel",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%8A%E6%B5%B7%E7%A3%81%E6%B5%AE",
      ctaText: "看接送優惠",
      ctaTextEn: "See transfer deals",
    },
  ],
  "shanghai-qibao-half-day-guide": [
    {
      merchant: "klook",
      primary: true,
      label: "上海水鄉古鎮半日遊（七寶／朱家角含市區接駁）",
      labelEn: "Shanghai Water Town Half-Day Tour (Qibao & Zhujiajiao)",
      sublabel: "免煩惱交通轉乘・可加購古鎮搖櫓船與專業導覽",
      sublabelEn: "Hassle-free transport + optional canal boat ride & guided walk",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E4%B8%8A%E6%B5%B7+%E5%8F%A4%E9%8E%AE",
      badge: "水鄉古鎮",
      badgeEn: "Water Town",
      ctaText: "查行程票價",
      ctaTextEn: "Check tour deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國免翻牆 eSIM（搭 9 號線查地圖＆找小吃必備）",
      labelEn: "China Travel eSIM (Direct Maps & Social Access)",
      sublabel: "落地即連 Google Maps、LINE 與 IG，免換實體卡",
      sublabelEn: "Navigate Metro Line 9 & Qibao Old Street stalls without extra VPN",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買免翻牆 eSIM",
      ctaTextEn: "Get China eSIM",
    },
    {
      merchant: "tripcom",
      label: "上海徐家匯・9 號線沿線高分飯店即時比價",
      labelEn: "Shanghai Xujiahui & Metro Line 9 Hotel Deals",
      sublabel: "搭地鐵 9 號線免轉車直達七寶老街・支援海外刷卡",
      sublabelEn: "Direct Metro Line 9 access to Qibao Old Street · Foreign cards accepted",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "9 號線住宿",
      badgeEn: "Line 9 Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "kkday",
      label: "上海江南水鄉古鎮一日遊＆市區接駁優惠",
      labelEn: "Shanghai Ancient Water Town Day Tours & Transfers",
      sublabel: "繁體中文介面・輕鬆串聯七寶、朱家角與徐家匯",
      sublabelEn: "Easy mobile booking for Qibao, Zhujiajiao & nearby ancient towns",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%8A%E6%B5%B7%E5%8F%A4%E9%8E%AE",
      ctaText: "看古鎮優惠",
      ctaTextEn: "See tour deals",
    },
  ],
  "kaohsiung-bts-food-top-10": [
    {
      merchant: "tripcom",
      primary: true,
      label: "左營・巨蛋・世運站捷運紅線飯店即時比價",
      labelEn: "Kaohsiung Red Line Hotels Near Zuoying & Arena",
      sublabel: "演唱會散場搭捷運直回飯店・提前卡位免漲價、享免費取消",
      sublabelEn: "Direct MRT ride from the stadium · Lock in concert-night rates early",
      targetUrl: "https://tw.trip.com/hotels/list?city=619",
      badge: "演唱會住宿",
      badgeEn: "Concert Stays",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "klook",
      label: "高鐵國旅聯票 75 折起＆高雄捷運暢遊套票",
      labelEn: "Taiwan HSR Ticket Combos & Kaohsiung MRT Passes",
      sublabel: "南下追星省車資・世運主場館跑攤吃美食一張卡搞定",
      sublabelEn: "Save on high-speed rail down to Kaohsiung + unlimited MRT rides",
      targetUrl: "https://www.klook.com/zh-TW/city/kaohsiung-22/",
      badge: "高鐵省車資",
      badgeEn: "Rail Savings",
      ctaText: "查聯票優惠",
      ctaTextEn: "Check rail deals",
    },
    {
      merchant: "kkday",
      label: "高雄人氣美食餐券＆駁二／愛河順遊體驗",
      labelEn: "Kaohsiung Dining Vouchers & Pier-2 / Love River Experiences",
      sublabel: "追星空檔必吃名店優惠・即買即用免現場排隊",
      sublabelEn: "Instant dining vouchers and waterfront passes between shows",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E9%AB%98%E9%9B%84%E7%BE%8E%E9%A3%9F",
      ctaText: "看餐券優惠",
      ctaTextEn: "See food deals",
    },
    {
      merchant: "agoda",
      label: "高雄捷運紅線／左營巨蛋住宿會員價",
      labelEn: "Kaohsiung Red Line Member Hotel Deals",
      sublabel: "演唱會散場搭捷運回飯店超方便",
      sublabelEn: "Direct Red Line MRT return after the concert",
      targetUrl: "https://www.agoda.com/zh-tw/city/kaohsiung-tw.html",
      badge: "住宿",
      badgeEn: "Hotels",
    },
  ],
};

const POST_META_BY_SLUG = new Map(
  (editorial.threads ?? []).map((post) => [
    post.slug,
    { city: post.city, region: post.region },
  ]),
);

export function detectPostCity(slug) {
  const key = String(slug ?? "");
  const meta = POST_META_BY_SLUG.get(key);
  if (meta?.city === "上海" || key.startsWith("shanghai-")) return "shanghai";
  if (meta?.region === "中國" || key.startsWith("china-")) return "china";
  if (meta?.city === "高雄" || key.startsWith("kaohsiung-")) return "kaohsiung";
  return "taipei";
}

function getCitySeeds(city, compact, locale) {
  if (city === "china") {
    const all = [
      {
        merchant: "airalo",
        subIdSuffix: "esim",
        esimRegion: "china",
        primary: true,
        label: "中國免翻牆 eSIM（跨城市直連 Google Maps／LINE／IG）",
        labelEn: "China Unthrottled Travel eSIM (No Extra VPN)",
        sublabel: "下飛機 3 分鐘開通・免換實體卡、免額外買 VPN",
        sublabelEn: "Instant setup across all Chinese cities · Works with Google Maps & WhatsApp",
        targetUrl: AIRALO_ESIM_URLS.china,
        badge: "免翻牆 eSIM",
        badgeEn: "China eSIM",
        ctaText: "買免翻牆 eSIM",
        ctaTextEn: "Get China eSIM",
      },
      {
        merchant: "tripcom",
        label: "中國高鐵票＆各大城市飯店即時比價（支援台灣卡）",
        labelEn: "China High-Speed Rail & City Hotels (Foreign Cards Accepted)",
        sublabel: "護照／台胞證直接線上訂高鐵・免排火車站窗口",
        sublabelEn: "Book CRH bullet trains & hotels with foreign credit cards",
        targetUrl: "https://tw.trip.com/trains/china/",
        badge: "高鐵＋住宿",
        badgeEn: "Rail & Stays",
        ctaText: "查高鐵房價",
        ctaTextEn: "Check rail & rates",
      },
      {
        merchant: "klook",
        label: "中國熱門城市景點電子票＆交通套票",
        labelEn: "China Top City Attractions & Transit E-Tickets",
        sublabel: "上海、北京、成都、重慶必玩門票掃碼免排隊",
        sublabelEn: "Instant e-tickets for Shanghai, Beijing, Chengdu & Chongqing",
        targetUrl: "https://www.klook.com/zh-TW/country/2-china-things-to-do/",
        ctaText: "查即時票價",
        ctaTextEn: "Check live price",
      },
      {
        merchant: "kkday",
        label: "中國旅遊上網卡＆包車一日遊（繁體中文客服）",
        labelEn: "China Travel SIMs & Private Day Tours",
        sublabel: "支援台灣付款・機場接送與跨城包車一次搞定",
        sublabelEn: "Airport transfers and private drivers booked in advance",
        targetUrl: "https://www.kkday.com/zh-tw/country/china",
        ctaText: "看套票優惠",
        ctaTextEn: "See tour deals",
      },
    ];
    return compact ? all.slice(0, 3) : all;
  }

  if (city === "shanghai") {
    return [
      {
        merchant: "tripcom",
        primary: true,
        label: "上海黃浦・靜安・法租界地鐵周邊飯店即時比價",
        labelEn: "Shanghai Metro-Connected Hotels in Huangpu, Jing'an & Xuhui",
        sublabel: "步行直達人氣美食站點・支援海外信用卡與免費取消",
        sublabelEn: "Walk to top metro food stops · Foreign cards & free cancellation",
        targetUrl: "https://tw.trip.com/hotels/list?city=2",
        badge: "高分住宿",
        badgeEn: "Shanghai Hotels",
        ctaText: "查周邊空房",
        ctaTextEn: "Check hotel rates",
      },
      {
        merchant: "airalo",
        subIdSuffix: "esim",
        esimRegion: "china",
        label: "中國免翻牆 eSIM（上海查地圖＆傳 IG 不卡頓）",
        labelEn: "China Unthrottled Travel eSIM (No Extra VPN)",
        sublabel: "免換實體卡・落地即連 Google Maps、LINE 與社群",
        sublabelEn: "Instant arrival data for street maps & social apps",
        targetUrl: AIRALO_ESIM_URLS.china,
        badge: "免翻牆 eSIM",
        badgeEn: "China eSIM",
        ctaText: "買免翻牆 eSIM",
        ctaTextEn: "Get China eSIM",
      },
      {
        merchant: "klook",
        label: "上海迪士尼＆外灘浦江遊船電子門票（免排隊）",
        labelEn: "Shanghai Disneyland & Bund River Cruise E-Tickets",
        sublabel: "護照／台胞證直刷入園・順遊市區熱門景點省預算",
        sublabelEn: "Skip-the-line QR tickets for Disney, the Bund & top sights",
        targetUrl: "https://www.klook.com/zh-TW/city/shanghai-12/",
        badge: "熱門門票",
        badgeEn: "Top Tickets",
        ctaText: "查即時票價",
        ctaTextEn: "Check live price",
      },
      {
        merchant: "kkday",
        label: "浦東／虹橋機場專車接送＆上海磁浮地鐵套票",
        labelEn: "Pudong/Hongqiao Airport Transfers & Shanghai Maglev Passes",
        sublabel: "落地直送飯店放行李，輕鬆開跑上海美食行程",
        sublabelEn: "Fast airport-to-hotel rides so you start eating sooner",
        targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
        ctaText: "看接送優惠",
        ctaTextEn: "See transfer deals",
      },
    ];
  }

  if (city === "kaohsiung") {
    return [
      {
        merchant: "klook",
        primary: true,
        label: "高鐵國旅聯票 75 折起＆高雄捷運暢遊套票",
        labelEn: "Taiwan HSR Rail Combos & Kaohsiung MRT Passes",
        sublabel: "駁二、旗津、市區美食跑點一張電子票省車資",
        sublabelEn: "Save on HSR rail tickets + unlimited Kaohsiung MRT rides",
        targetUrl: "https://www.klook.com/zh-TW/city/kaohsiung-22/",
        badge: "高雄交通",
        badgeEn: "Rail Savings",
        ctaText: "查聯票優惠",
        ctaTextEn: "Check rail deals",
      },
      {
        merchant: "kkday",
        label: "高雄人氣美食餐券＆駁二／愛河一日遊優惠",
        labelEn: "Kaohsiung Dining Vouchers & Day Experiences",
        sublabel: "即買即用電子餐券・免現場排隊結帳",
        sublabelEn: "Instant dining vouchers and harbor attraction combos",
        targetUrl: "https://www.kkday.com/zh-tw/city/kaohsiung",
        ctaText: "看餐券優惠",
        ctaTextEn: "See food deals",
      },
      {
        merchant: "tripcom",
        label: "高雄捷運紅線・左營／巨蛋／美麗島飯店即時比價",
        labelEn: "Kaohsiung MRT-Connected Hotel Deals",
        sublabel: "下樓搭捷運吃遍名單・多數房型支援免費取消",
        sublabelEn: "Walk to Red & Orange Line MRT stations · Free cancellation",
        targetUrl: "https://tw.trip.com/hotels/list?city=619",
        badge: "高雄住宿",
        badgeEn: "Kaohsiung Stays",
        ctaText: "查周邊空房",
        ctaTextEn: "Check hotel rates",
      },
      {
        merchant: "agoda",
        label: "高雄捷運沿線住宿會員價",
        labelEn: "Kaohsiung MRT Hotel Member Deals",
        targetUrl: "https://www.agoda.com/zh-tw/city/kaohsiung-tw.html",
      },
    ];
  }

  // Taipei audience-intent segmentation:
  // International visitors (en/ja/ko) get tourist/cross-border offers (Taipei hotels + day tours/hot springs + eSIM).
  if (locale === "en" || locale === "ja" || locale === "ko") {
    return [
      {
        merchant: "tripcom",
        primary: true,
        label: "台北捷運站步行圈飯店即時比價",
        labelEn: "Taipei MRT-Connected Hotels Near Top Food Streets",
        sublabel: "步行直達夜市與老字號名店・多數房型支援免費取消",
        sublabelEn: "Walk to night markets & breakfast spots · Live rates & free cancellation",
        targetUrl: "https://tw.trip.com/hotels/list?city=617",
        badge: "台北住宿",
        badgeEn: "Taipei Hotels",
        ctaText: "查周邊空房",
        ctaTextEn: "Check hotel rates",
      },
      {
        merchant: "klook",
        label: "野柳九份十分一日遊＆北投烏來溫泉湯屋（電子憑證）",
        labelEn: "Yehliu, Jiufen & Shifen Day Tours + Beitou Hot Springs",
        sublabel: "台北車站出發免轉車・熱門北台灣一日遊與泡湯券掃碼即用",
        sublabelEn: "No-car North Taiwan day tours & private Beitou hot spring passes",
        targetUrl: "https://www.klook.com/zh-TW/search/result/?query=%E4%B9%9D%E4%BB%BD+%E9%87%8E%E6%9F%B3+%E4%B8%80%E6%97%A5%E9%81%8A",
        badge: "人氣一日遊",
        badgeEn: "Top Day Tours",
        ctaText: "查即時票價",
        ctaTextEn: "Check live price",
      },
      {
        merchant: "kkday",
        label: "桃園機場專車接送＆台北交通卡美食體驗",
        labelEn: "Taoyuan Airport Transfers, EasyCard & Taipei Food Tours",
        sublabel: "早班機直達市區飯店・北北基好玩卡與名產禮盒一次訂",
        sublabelEn: "Direct hotel pickups, Taipei Fun Pass & curated food experiences",
        targetUrl: "https://www.kkday.com/zh-tw/city/taipei",
        ctaText: "看行程優惠",
        ctaTextEn: "See tour deals",
      },
      {
        merchant: "airalo",
        subIdSuffix: "esim",
        esimRegion: "taiwan",
        label: "台灣 5G 旅遊 eSIM（免排機場電信櫃檯）",
        labelEn: "Taiwan High-Speed 5G Travel eSIM (No SIM Swap)",
        sublabel: "落地即開通・隨時查捷運與排隊名店",
        sublabelEn: "Skip airport SIM counters · Instant data for MRT maps & food pins",
        targetUrl: AIRALO_ESIM_URLS.taiwan,
        badge: "台灣 eSIM",
        badgeEn: "Taiwan eSIM",
        ctaText: "買 eSIM",
        ctaTextEn: "Get eSIM",
      },
    ];
  }

  // zh-Hant Taipei local readers (food posts & Taipei metro station pages):
  // Pitch high-commission North Taiwan hot springs / day tours + KKday local deals + outbound travel instead of Taipei hotels or 0% events.
  return [
    {
      merchant: "klook",
      primary: true,
      label: "北投・烏來・礁溪人氣溫泉湯屋＆野柳九份一日遊",
      labelEn: "Beitou, Wulai & Jiaoxi Hot Spring Bathhouses & Day Tours",
      sublabel: "北投享溫泉、烏來馥森阪治 Trio、礁溪蔥澡湯屋｜電子憑證即買即用",
      sublabelEn: "Private hot spring rooms & North Taiwan day tours with instant mobile vouchers",
      targetUrl: "https://www.klook.com/zh-TW/activity/60461-trio-hot-spring-newtaipei/",
      badge: "冬季泡湯",
      badgeEn: "Hot Springs",
      ctaText: "查湯屋票價",
      ctaTextEn: "Check hot springs",
    },
    {
      merchant: "kkday",
      label: "台北精選美食餐券＆週末人氣體驗優惠",
      labelEn: "Taipei Dining Vouchers & Weekend Experience Deals",
      sublabel: "星級飯店餐券、人氣下午茶與在地手作體驗即買即用",
      sublabelEn: "Instant dining vouchers, afternoon tea & local experiences",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%8F%B0%E5%8C%97%E9%A4%90%E5%88%B8",
      badge: "在地體驗",
      badgeEn: "Local Deals",
      ctaText: "看體驗優惠",
      ctaTextEn: "See local deals",
    },
    {
      merchant: "tripcom",
      label: "下一趟出國！日韓・上海機票＆高分飯店即時比價",
      labelEn: "Japan, Korea & Shanghai Flights + Top Hotel Deals",
      sublabel: "東京、大阪、首爾、釜山、上海機酒一次比・免費取消方案齊全",
      sublabelEn: "Compare Tokyo, Osaka, Seoul, Busan & Shanghai flights and stays",
      targetUrl: "https://tw.trip.com/hotels/",
      badge: "出國機酒",
      badgeEn: "Overseas Deals",
      ctaText: "查機酒優惠",
      ctaTextEn: "Check trip deals",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "asia",
      label: "出國必備 eSIM（日韓・中國免翻牆・3 分鐘開通）",
      labelEn: "Asia Travel eSIM for Japan, Korea & China (No SIM Swap)",
      sublabel: "免拆手機殼換卡・下飛機秒連 Google Maps、LINE 與 IG",
      sublabelEn: "Instant QR activation for Japan, Korea & China travel data",
      targetUrl: AIRALO_ESIM_URLS.asia,
      badge: "出國 eSIM",
      badgeEn: "Travel eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
  ];
}

export function hasCustomPostAffiliates(slug) {
  return typeof slug === "string" && Object.hasOwn(POST_SEEDS, slug) && POST_SEEDS[slug].length > 0;
}

const EXPLORE_CITY_SEEDS = {
  shanghai: [
    {
      merchant: "klook",
      primary: true,
      label: "上海迪士尼門票・浦江遊船＆江南古鎮一日遊",
      labelEn: "Shanghai Disneyland, Bund Cruises & Water Town Day Tours",
      sublabel: "電子憑證掃碼免排隊・支援海外信用卡結帳",
      sublabelEn: "Skip ticket lines with instant QR entry & international card checkout",
      targetUrl: "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "熱門票券",
      badgeEn: "Top Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "上海外灘・靜安・法租界地鐵周邊飯店即時比價",
      labelEn: "Shanghai Walkable Hotels Near The Bund, Jing'an & Xuhui",
      sublabel: "步行直達人氣商圈與老字號・支援海外卡與免費取消",
      sublabelEn: "Foreign-card friendly stays steps from top Shanghai Metro stops",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "上海住宿",
      badgeEn: "Shanghai Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國旅遊高速 eSIM（免換實體卡・落地即連）",
      labelEn: "China Instant Travel eSIM (No Physical SIM Swap)",
      sublabel: "掃碼 3 分鐘開通・直連地圖、社群與翻譯不卡頓",
      sublabelEn: "Activate in minutes · Reliable data for maps, messaging & translation",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "中國 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "上海機場磁浮、專車接送＆周邊一日遊",
      labelEn: "Shanghai Airport Transfers, Maglev & Local Day Tours",
      sublabel: "浦東／虹橋進市區與江南古鎮體驗一次搞定",
      sublabelEn: "Direct PVG/SHA transfers, Maglev passes & nearby water-town tours",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      badge: "交通體驗",
      badgeEn: "Transfers",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  taipei: [
    {
      merchant: "klook",
      primary: true,
      label: "北投烏來溫泉湯屋・野柳九份一日遊＆主題樂園",
      labelEn: "Beitou & Wulai Hot Springs, Yehliu–Jiufen Tours & Theme Parks",
      sublabel: "北投享溫泉、烏來馥森阪治與野柳十分無車一日遊・掃碼即用",
      sublabelEn: "Private hot spring passes, no-car Yehliu–Jiufen tours & instant mobile QR",
      targetUrl: "https://www.klook.com/zh-TW/activity/60461-trio-hot-spring-newtaipei/",
      badge: "泡湯一日遊",
      badgeEn: "Hot Springs & Tours",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "台北捷運站步行 5 分鐘高評價飯店即時比價",
      labelEn: "Taipei MRT-Connected Hotels Near Top Food Streets",
      sublabel: "近西門、中山、東門與信義商圈・多數房型支援免費取消",
      sublabelEn: "Walkable stays near Ximen, Zhongshan, Dongmen & Xinyi MRT hubs",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
      badge: "台北住宿",
      badgeEn: "Taipei Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 旅遊高速 eSIM（免換實體卡）",
      labelEn: "Taiwan 5G Instant Travel eSIM (No Physical SIM Swap)",
      sublabel: "免排機場電信櫃檯・落地秒查捷運路線與無業配口碑",
      sublabelEn: "Skip airport SIM counters · Instant QR setup for MRT & food maps",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "台北交通卡、伴手禮預訂＆在地體驗",
      labelEn: "Taipei Transit Cards, Airport Transfers & Local Food Tours",
      sublabel: "北北基好玩卡、機場捷運與必買伴手禮即時預訂",
      sublabelEn: "Taipei Fun Pass, Airport MRT & curated local dining vouchers",
      targetUrl: "https://www.kkday.com/zh-tw/city/taipei",
      badge: "在地體驗",
      badgeEn: "Local Tours",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  beijing: [
    {
      merchant: "klook",
      primary: true,
      label: "北京景點導覽・故宮＆萬里長城一日遊",
      labelEn: "Beijing Attraction Tickets, Forbidden City & Great Wall Tours",
      sublabel: "繁體中文預訂・免現地搶票煩惱",
      sublabelEn: "Skip ticket lines with instant confirmation & guided Great Wall trips",
      targetUrl: "https://www.klook.com/zh-TW/city/beijing-11/",
      badge: "熱門行程",
      badgeEn: "Top Tours",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "北京王府井・三里屯・環球影城周邊飯店比價",
      labelEn: "Beijing Hotels Near Wangfujing, Sanlitun & Universal Studios",
      sublabel: "篩選外賓接待與地鐵口高分旅宿・支援海外信用卡",
      sublabelEn: "Foreign-card friendly stays near central Beijing Metro hubs",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Beijing",
      badge: "北京住宿",
      badgeEn: "Beijing Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國旅遊高速 eSIM（免換實體卡・即時開通）",
      labelEn: "China Instant Travel eSIM (No Physical SIM Swap)",
      sublabel: "故宮、胡同導航與海外社群直連不斷線",
      sublabelEn: "Reliable travel data across Beijing's hutongs and landmarks",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "中國 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "北京機場接送＆市區包車體驗",
      labelEn: "Beijing Airport Transfers & Private City Charters",
      sublabel: "海外信用卡直接付款・專車直達飯店",
      sublabelEn: "Direct hotel pickups & private drivers with international card checkout",
      targetUrl: "https://www.kkday.com/zh-tw/city/beijing",
      badge: "交通體驗",
      badgeEn: "Transfers",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  shenzhen: [
    {
      merchant: "klook",
      primary: true,
      label: "深圳主題樂園、港深跨境巴士與周邊一日遊",
      labelEn: "Shenzhen Theme Parks, Cross-Border Buses & Day Tours",
      sublabel: "港深跨境交通與熱門景點電子憑證即買即用",
      sublabelEn: "HK-Shenzhen transit passes, parks & instant e-vouchers",
      targetUrl: "https://www.klook.com/zh-TW/city/shenzhen-32/",
      badge: "熱門票券",
      badgeEn: "Top Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "深圳福田・南山・羅湖口岸周邊高分飯店比價",
      labelEn: "Shenzhen Hotels Near Futian, Nanshan & Luohu Border",
      sublabel: "口岸過關地鐵直達・支援海外卡與多數房型免費取消",
      sublabelEn: "Walkable stays near Shenzhen border crossings & Metro lines",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Shenzhen",
      badge: "深圳住宿",
      badgeEn: "Shenzhen Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國旅遊高速 eSIM（口岸過關即上網）",
      labelEn: "China Instant Travel eSIM (No Physical SIM Swap)",
      sublabel: "深圳口岸過關即連，導航查店最安心",
      sublabelEn: "Instant data right after crossing the Shenzhen border",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "中國 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "深圳一日遊與中港跨境交通套票",
      labelEn: "Shenzhen Day Trips & HK Cross-Border Transfers",
      sublabel: "支援繁體中文介面與電子憑證",
      sublabelEn: "Seamless cross-border rides & curated local experiences",
      targetUrl: "https://www.kkday.com/zh-tw/city/shenzhen",
      badge: "交通體驗",
      badgeEn: "Transfers",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  chengdu: [
    {
      merchant: "klook",
      primary: true,
      label: "成都熊貓基地、九寨溝＆川劇變臉門票",
      labelEn: "Chengdu Panda Base, Jiuzhaigou & Sichuan Opera E-Tickets",
      sublabel: "繁體中文訂票・電子憑證快速入場",
      sublabelEn: "Instant QR entry for Panda Base, day trips & cultural shows",
      targetUrl: "https://www.klook.com/zh-TW/city/chengdu-31/",
      badge: "熱門票券",
      badgeEn: "Top Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "成都春熙路・太古里・寬窄巷子周邊飯店比價",
      labelEn: "Chengdu Hotels Near Chunxi Rd, Taikoo Li & Kuanzhai Alley",
      sublabel: "下樓吃地道川菜火鍋・支援海外信用卡與免費取消",
      sublabelEn: "Central stays near Chengdu's best food streets & Metro lines",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Chengdu",
      badge: "成都住宿",
      badgeEn: "Chengdu Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國旅遊高速 eSIM（免換實體卡・即時開通）",
      labelEn: "China Instant Travel eSIM (No Physical SIM Swap)",
      sublabel: "成都吃鍋、看熊貓全程順暢上網",
      sublabelEn: "Reliable data for Chengdu hot pot lanes and Panda Base visits",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "中國 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "成都包車、都江堰與周邊古鎮體驗",
      labelEn: "Chengdu Private Charters, Dujiangyan & Local Tours",
      sublabel: "輕鬆串連周邊古鎮與美食街區",
      sublabelEn: "Private day cars & guided trips beyond central Chengdu",
      targetUrl: "https://www.kkday.com/zh-tw/city/chengdu",
      badge: "在地體驗",
      badgeEn: "Local Tours",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  guangzhou: [
    {
      merchant: "klook",
      primary: true,
      label: "廣州塔、珠江夜遊＆長隆樂園電子門票",
      labelEn: "Canton Tower, Pearl River Cruises & Chimelong E-Tickets",
      sublabel: "繁體中文預訂・支援海外信用卡電子憑證",
      sublabelEn: "Instant QR tickets with international card checkout",
      targetUrl: "https://www.klook.com/zh-TW/city/guangzhou-15/",
      badge: "熱門票券",
      badgeEn: "Top Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "廣州珠江新城・北京路・荔灣老城飯店即時比價",
      labelEn: "Guangzhou Hotels in Zhujiang New Town, Beijing Rd & Liwan",
      sublabel: "早起步行吃老字號早茶・支援海外信用卡與免費取消",
      sublabelEn: "Walkable stays near dim sum alleys & Guangzhou Metro hubs",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Guangzhou",
      badge: "廣州住宿",
      badgeEn: "Guangzhou Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國旅遊高速 eSIM（免換實體卡・即時開通）",
      labelEn: "China Instant Travel eSIM (No Physical SIM Swap)",
      sublabel: "廣州飲茶、逛珠江新城直連地圖與社群",
      sublabelEn: "Stay connected across Guangzhou dim sum spots and Zhujiang New Town",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "中國 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "廣州機場接送、市區包車＆順德美食一日遊",
      labelEn: "Guangzhou Airport Transfers & Shunde Food Day Trips",
      sublabel: "輕鬆安排粵菜與珠三角跨境交通",
      sublabelEn: "Airport pickups, private drivers & Greater Bay Area food tours",
      targetUrl: "https://www.kkday.com/zh-tw/city/guangzhou",
      badge: "交通體驗",
      badgeEn: "Transfers",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  taiwan: [
    {
      merchant: "klook",
      primary: true,
      label: "台灣 5 大主題樂園、高鐵聯票＆經典一日遊",
      labelEn: "Taiwan Theme Parks, HSR Rail Combos & Guided Day Tours",
      sublabel: "六福村、麗寶、九份阿里山與北投湯屋電子票即時預訂",
      sublabelEn: "Instant QR passes for Taiwan theme parks, hot springs & day trips",
      targetUrl: "https://www.klook.com/zh-TW/activity/3328-leofoo-village-theme-park-taipei/",
      badge: "台灣票券",
      badgeEn: "Taiwan Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "台灣北中南高評價飯店即時比價（支援免費取消）",
      labelEn: "Top-Rated Taiwan Hotels Near MRT & HSR Stations",
      sublabel: "台北、台中、台南、高雄與宜蘭溫泉旅宿透明比價",
      sublabelEn: "Live hotel rates across Taipei, Taichung, Tainan, Kaohsiung & Yilan",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Taiwan",
      badge: "台灣住宿",
      badgeEn: "Taiwan Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "taiwan",
      label: "台灣 5G 全島高速旅遊 eSIM（免換實體卡）",
      labelEn: "Taiwan 5G High-Speed Travel eSIM (No SIM Swap)",
      sublabel: "落地掃碼即連・跨縣市導航與查老店口碑不斷線",
      sublabelEn: "Instant QR setup on arrival for island-wide maps & food reviews",
      targetUrl: AIRALO_ESIM_URLS.taiwan,
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "台灣交通票券、包車與人氣伴手禮預訂",
      labelEn: "Taiwan Rail Packages, Private Cars & Local Food Experiences",
      sublabel: "高鐵假期、在地美食體驗與名產禮盒一次搞定",
      sublabelEn: "HSR bundles, day tours & local souvenirs booked in advance",
      targetUrl: "https://www.kkday.com/zh-tw/country/taiwan",
      badge: "在地體驗",
      badgeEn: "Local Tours",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  china: [
    {
      merchant: "klook",
      primary: true,
      label: "中國熱門城市景點電子門票、高鐵與一日遊",
      labelEn: "Mainland China Attraction E-Tickets, Rail & Day Tours",
      sublabel: "繁體中文預訂・支援海外信用卡與電子憑證",
      sublabelEn: "Instant e-vouchers with international card checkout",
      targetUrl: "https://www.klook.com/zh-TW/country/2-china-things-to-do/",
      badge: "熱門票券",
      badgeEn: "Top Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "中國大陸外賓友善飯店＆高鐵票即時比價",
      labelEn: "Mainland China Foreign-Card Friendly Hotels & Rail",
      sublabel: "杭州、重慶、西安、蘇州、廈門市中心高分飯店一站訂",
      sublabelEn: "International-card checkout for hotels & bullet trains across China",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=China",
      badge: "中國住宿",
      badgeEn: "China Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "china",
      label: "中國旅遊高速 eSIM（免換實體卡・即時開通）",
      labelEn: "China Instant Travel eSIM (No Physical SIM Swap)",
      sublabel: "杭州、重慶、西安、蘇州、廈門跨城直連地圖與翻譯",
      sublabelEn: "Reliable mobile data across Mainland China cities",
      targetUrl: AIRALO_ESIM_URLS.china,
      badge: "中國 eSIM",
      badgeEn: "China eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "中國機場接送、跨城包車與在地體驗",
      labelEn: "China Airport Transfers, Private Cars & Local Tours",
      sublabel: "跨城包車與景點門票一次搞定",
      sublabelEn: "Airport transfers, private cars & curated experiences",
      targetUrl: "https://www.kkday.com/zh-tw/country/china",
      badge: "交通體驗",
      badgeEn: "Transfers",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  japan: [
    {
      merchant: "klook",
      primary: true,
      label: "日本經典一日遊、主題樂園與交通周遊券",
      labelEn: "Japan Guided Day Tours, Theme Parks & Rail Passes",
      sublabel: "富士山、白川鄉、Shibuya Sky 與 USJ 電子憑證即買即用",
      sublabelEn: "Mt. Fuji tours, observation decks & skip-the-line theme park tickets",
      targetUrl: "https://www.klook.com/zh-TW/country/4-japan-things-to-do/",
      badge: "日本票券",
      badgeEn: "Japan Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "東京・大阪・京都・福岡車站步行飯店即時比價",
      labelEn: "Japan Station-Connected Hotels (Tokyo, Osaka, Kyoto & Fukuoka)",
      sublabel: "下樓搭地鐵與新幹線最省力・多數房型支援免費取消",
      sublabelEn: "Walkable stays steps from major JR & subway stations",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Japan",
      badge: "日本住宿",
      badgeEn: "Japan Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "japan",
      label: "日本 5G 旅遊高速 eSIM（免換實體卡・落地即連）",
      labelEn: "Japan 5G Travel eSIM (Instant QR Setup)",
      sublabel: "東京、大阪、京都、福岡、札幌與沖繩高速上網",
      sublabelEn: "Fast data across Tokyo, Osaka, Kyoto, Fukuoka & Sapporo",
      targetUrl: AIRALO_ESIM_URLS.japan,
      badge: "日本 eSIM",
      badgeEn: "Japan eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "日本機場快線、包車與在地美食體驗",
      labelEn: "Japan Airport Express, Transfers & Neighborhood Food Tours",
      sublabel: "成田／關西機場接送與特色一日遊預訂",
      sublabelEn: "Airport trains, transfers & curated neighborhood food tours",
      targetUrl: "https://www.kkday.com/zh-tw/country/japan",
      badge: "在地體驗",
      badgeEn: "Local Tours",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  korea: [
    {
      merchant: "klook",
      primary: true,
      label: "韓國機場快線、熱門景點門票與一日遊",
      labelEn: "South Korea AREX Rail, City Passes & Day Trips",
      sublabel: "首爾轉轉卡、釜山通行證與電子票即時預訂",
      sublabelEn: "AREX airport rail, city passes & instant e-tickets",
      targetUrl: "https://www.klook.com/zh-TW/country/5-south-korea-things-to-do/",
      badge: "韓國票券",
      badgeEn: "Korea Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "首爾明洞弘大・釜山海雲台地鐵飯店即時比價",
      labelEn: "South Korea Subway-Connected Hotels (Seoul, Busan & Jeju)",
      sublabel: "逛街吃美食步行回房・多數房型支援免費取消",
      sublabelEn: "Central stays near Myeongdong, Hongdae & Haeundae stations",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=South+Korea",
      badge: "韓國住宿",
      badgeEn: "Korea Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "southKorea",
      label: "韓國 5G 旅遊高速 eSIM（免換實體卡・即時開通）",
      labelEn: "South Korea 5G Travel eSIM (No SIM Swap)",
      sublabel: "首爾、釜山、濟州全程順暢查地圖與排隊名店",
      sublabelEn: "Reliable travel data for Seoul, Busan & Jeju",
      targetUrl: AIRALO_ESIM_URLS.southKorea,
      badge: "韓國 eSIM",
      badgeEn: "Korea eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "韓國交通卡、機場接送與在地美食體驗",
      labelEn: "South Korea Transit Cards, Transfers & Food Tours",
      sublabel: "WOWPASS／T-money 與人氣韓式料理體驗",
      sublabelEn: "Transit cards, airport transfers & curated tours",
      targetUrl: "https://www.kkday.com/zh-tw/country/south-korea",
      badge: "交通體驗",
      badgeEn: "Local Tours",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  hong_kong: [
    {
      merchant: "klook",
      primary: true,
      label: "香港機場快線、太平山頂纜車與迪士尼門票",
      labelEn: "Hong Kong Airport Express, Peak Tram & Disneyland Passes",
      sublabel: "八達通、景點電子票與人氣體驗憑證即買即用",
      sublabelEn: "Octopus cards, Peak Tram & instant attraction e-vouchers",
      targetUrl: "https://www.klook.com/zh-TW/city/hong-kong-2/",
      badge: "香港票券",
      badgeEn: "HK Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "香港尖沙咀・銅鑼灣・中環港鐵飯店即時比價",
      labelEn: "Hong Kong MTR-Connected Hotels (Tsim Sha Tsui, Central & Causeway Bay)",
      sublabel: "步行直達維港夜景與茶餐廳・支援免費取消選項",
      sublabelEn: "Central Hong Kong stays steps from MTR exits & harbor views",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Hong+Kong",
      badge: "香港住宿",
      badgeEn: "HK Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "hongKong",
      label: "香港旅遊高速 eSIM（免換實體卡・落地即連）",
      labelEn: "Hong Kong Instant Travel eSIM (No SIM Swap)",
      sublabel: "過關即連，查港鐵轉乘與茶餐廳口碑最順手",
      sublabelEn: "Seamless high-speed data across Hong Kong on arrival",
      targetUrl: AIRALO_ESIM_URLS.hongKong,
      badge: "香港 eSIM",
      badgeEn: "HK eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "香港機場接送、港澳船票與在地體驗",
      labelEn: "Hong Kong Transfers, Macau Ferries & City Tours",
      sublabel: "港澳金光飛航、機場快線與精選市區行程",
      sublabelEn: "Cross-harbor ferries, transfers & curated city tours",
      targetUrl: "https://www.kkday.com/zh-tw/city/hong-kong",
      badge: "交通體驗",
      badgeEn: "Transfers",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  macau: [
    {
      merchant: "klook",
      primary: true,
      label: "澳門觀光塔門票、水舞間＆精選體驗套票",
      labelEn: "Macau Tower Tickets, Shows & Local Experience Passes",
      sublabel: "電子憑證即時預訂・氹仔與本島熱門體驗省預算",
      sublabelEn: "Instant QR vouchers for Macau shows, skyline views & tours",
      targetUrl: "https://www.klook.com/zh-TW/city/macau-3/",
      badge: "澳門票券",
      badgeEn: "Macau Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "澳門路氹度假村＆本島精選飯店即時比價",
      labelEn: "Macau Cotai Strip Resorts & Peninsula Hotel Deals",
      sublabel: "威尼斯人、倫敦人與新馬路周邊即時查價與免費取消",
      sublabelEn: "Live rates for Cotai resorts & walkable old-town Macau hotels",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Macau",
      badge: "澳門住宿",
      badgeEn: "Macau Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "macau",
      label: "澳門旅遊高速 eSIM（免換實體卡・落地即連）",
      labelEn: "Macau Instant Travel eSIM (No Physical SIM Swap)",
      sublabel: "本島、氹仔與路環導航查葡國菜與蛋塔老店不斷線",
      sublabelEn: "Instant high-speed data across Macau Peninsula, Taipa & Coloane",
      targetUrl: AIRALO_ESIM_URLS.macau,
      badge: "澳門 eSIM",
      badgeEn: "Macau eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "澳門港澳跨境船票、餐券與接送優惠",
      labelEn: "Macau Cross-Border Ferries, Dining Deals & Transfers",
      sublabel: "噴射飛航、金光飛航與星級餐券一次預訂",
      sublabelEn: "Ferry tickets, hotel transfers & curated Macau dining deals",
      targetUrl: "https://www.kkday.com/zh-tw/city/macau",
      badge: "交通體驗",
      badgeEn: "Transfers",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  australia: [
    {
      merchant: "klook",
      primary: true,
      label: "澳洲熱門景點門票、酒莊與大堡礁一日遊",
      labelEn: "Australia Attractions, Cruises & Day Trip E-Tickets",
      sublabel: "雪梨歌劇院、大洋路、大堡礁電子票即時預訂",
      sublabelEn: "Sydney Opera House, Great Ocean Road & Reef tours",
      targetUrl: "https://www.klook.com/zh-TW/country/15-australia-things-to-do/",
      badge: "澳洲票券",
      badgeEn: "Australia Deals",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "雪梨・墨爾本・布里斯本市中心飯店即時比價",
      labelEn: "Central Hotels Across Sydney, Melbourne, Brisbane & Perth",
      sublabel: "近港灣與輕軌市中心高評價住宿・支援免費取消",
      sublabelEn: "Walkable CBD & harbor stays across Australia · Free cancellation",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=Australia",
      badge: "澳洲住宿",
      badgeEn: "Australia Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "australia",
      label: "澳洲旅遊高速 eSIM（免換實體卡・落地即連）",
      labelEn: "Australia Travel eSIM (No Physical SIM Swap)",
      sublabel: "雪梨、墨爾本、布里斯本、凱恩斯與伯斯全程上網",
      sublabelEn: "High-speed data across Sydney, Melbourne, Brisbane & Perth",
      targetUrl: AIRALO_ESIM_URLS.australia,
      badge: "澳洲 eSIM",
      badgeEn: "Australia eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "澳洲機場接送、野生動物與美食行程",
      labelEn: "Australia Airport Transfers, Winery Trips & Local Tours",
      sublabel: "海外刷卡友善・雪梨與墨爾本精選在地體驗",
      sublabelEn: "Airport shuttles, winery trips & curated city tours",
      targetUrl: "https://www.kkday.com/zh-tw/country/australia",
      badge: "在地體驗",
      badgeEn: "Local Tours",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  usa: [
    {
      merchant: "klook",
      primary: true,
      label: "美國熱門景點通票、觀景台與主題樂園門票",
      labelEn: "US City Passes, Observation Decks & Theme Park Tickets",
      sublabel: "紐約、加州與全美熱門門票支援電子憑證免排隊",
      sublabelEn: "Instant e-tickets for top US landmarks, decks & museums",
      targetUrl: "https://www.klook.com/zh-TW/country/17-united-states-things-to-do/",
      badge: "美國票券",
      badgeEn: "US Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "紐約・洛杉磯・舊金山・芝加哥精選飯店即時比價",
      labelEn: "Top-Rated US Hotels in NYC, LA, SF, Chicago & More",
      sublabel: "鄰近地鐵與熱門美食街區・透明房價與免費取消選項",
      sublabelEn: "Walkable neighborhood hotels across 25 US metros · Live rates",
      targetUrl: "https://tw.trip.com/hotels/list?keyword=United+States",
      badge: "美國住宿",
      badgeEn: "US Hotels",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "usa",
      label: "美國 5G 旅遊高速 eSIM（免換實體卡・即時開通）",
      labelEn: "USA 5G Travel eSIM (Instant QR Activation)",
      sublabel: "紐約、洛杉磯、舊金山、芝加哥與全美 25 城上網",
      sublabelEn: "Nationwide 5G data across NYC, LA, SF, Chicago & 25 US metros",
      targetUrl: AIRALO_ESIM_URLS.usa,
      badge: "美國 eSIM",
      badgeEn: "USA eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "美國機場接送、城市導覽與在地美食體驗",
      labelEn: "US Airport Transfers, Food Walks & Day Excursions",
      sublabel: "繁體中文預訂・全美主要城市交通與美食導覽",
      sublabelEn: "Airport pickups, neighborhood food walks & day trips",
      targetUrl: "https://www.kkday.com/zh-tw/country/united-states",
      badge: "在地體驗",
      badgeEn: "Local Tours",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
  all: [
    {
      merchant: "klook",
      primary: true,
      label: "全球熱門景點電子門票、一日遊與交通通票",
      labelEn: "Global Attractions, Guided Day Tours & Rail Passes",
      sublabel: "繁體中文預訂・電子憑證掃碼免現場排隊",
      sublabelEn: "Skip-the-line e-tickets, tours and transit passes worldwide",
      targetUrl: "https://www.klook.com/zh-TW/experiences/",
      badge: "精選票券",
      badgeEn: "Top Passes",
      ctaText: "查即時票價",
      ctaTextEn: "Check live price",
    },
    {
      merchant: "tripcom",
      subIdSuffix: "hotels",
      label: "全球熱門旅遊城市市中心飯店即時比價",
      labelEn: "Compare Top-Rated City-Center Hotels Worldwide",
      sublabel: "透明房價與多數房型免費取消・自由行訂房更安心",
      sublabelEn: "Live hotel rates with flexible cancellation across top destinations",
      targetUrl: "https://tw.trip.com/hotels/",
      badge: "全球住宿",
      badgeEn: "Hotel Deals",
      ctaText: "查周邊空房",
      ctaTextEn: "Check hotel rates",
    },
    {
      merchant: "airalo",
      subIdSuffix: "esim",
      esimRegion: "global",
      label: "全球／多國旅遊高速 eSIM（免換實體卡）",
      labelEn: "Global & Multi-Country Travel eSIM (No SIM Swap)",
      sublabel: "跨國旅行落地直連地圖、口碑與翻譯",
      sublabelEn: "Cross-border travel data across 200+ destinations",
      targetUrl: AIRALO_ESIM_URLS.global,
      badge: "全球 eSIM",
      badgeEn: "Global eSIM",
      ctaText: "買 eSIM",
      ctaTextEn: "Get eSIM",
    },
    {
      merchant: "kkday",
      label: "全球機場接送、交通票券＆在地體驗",
      labelEn: "Airport Transfers, Transit & Local Experiences",
      sublabel: "海外刷卡友善・快速安排市區交通與行程",
      sublabelEn: "Airport pickups, day tours & local food walks",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%80%E6%97%A5%E9%81%8A",
      badge: "交通體驗",
      badgeEn: "Transfers",
      ctaText: "看套票優惠",
      ctaTextEn: "See deals",
    },
  ],
};

export function getActiveMerchants() {
  return Object.keys(TRAVELPAYOUTS_PROGRAMS).filter(
    (merchant) => TRAVELPAYOUTS_PROGRAMS[merchant].active,
  );
}

export const EXPLORE_AFFILIATE_BUCKETS = Object.freeze(Object.keys(EXPLORE_CITY_SEEDS));

const REGION_TO_EXPLORE_AFFILIATE_BUCKET = Object.assign(Object.create(null), {
  tw: "taiwan",
  cn: "china",
  jp: "japan",
  kr: "korea",
  hk_mo: "hong_kong",
  au: "australia",
  us: "usa",
});

export function resolveExploreAffiliateBucket(city) {
  const key = normalizeExploreCitySlug(city) || "all";
  if (Object.hasOwn(EXPLORE_CITY_SEEDS, key)) return key;
  const regionId = getCityRegistryEntry(key)?.regionId;
  if (regionId && Object.hasOwn(REGION_TO_EXPLORE_AFFILIATE_BUCKET, regionId)) {
    return REGION_TO_EXPLORE_AFFILIATE_BUCKET[regionId];
  }
  return "all";
}

export function getExploreAffiliatesForCity(city, options) {
  const key = normalizeExploreCitySlug(city) || "all";
  const bucket = resolveExploreAffiliateBucket(key);
  return materialize("explore", key, EXPLORE_CITY_SEEDS[bucket], options);
}

/**
 * Returns the top 2 highest-EPC Explore offers for above-the-fold placement
 * (prioritizing Klook passes/activities + Airalo country/regional eSIM),
 * stamped with a distinct `top_` subId prefix (both in `subId` and `href` `sub_id`)
 * so top-strip clicks never collide with bottom-card `subId`s in analytics.
 */
export function getExploreTopAffiliatesForCity(city, options) {
  const key = normalizeExploreCitySlug(city) || "all";
  const bucket = resolveExploreAffiliateBucket(key);
  const seeds = EXPLORE_CITY_SEEDS[bucket];
  const prioritized = [];
  for (const merchant of ["klook", "airalo"]) {
    const match = seeds.find(
      (seed) => seed.merchant === merchant && shouldRenderSeed(seed.merchant, options),
    );
    if (match) prioritized.push(match);
  }
  if (prioritized.length < 2) {
    for (const seed of seeds) {
      if (prioritized.length >= 2) break;
      if (!prioritized.includes(seed) && shouldRenderSeed(seed.merchant, options)) {
        prioritized.push(seed);
      }
    }
  }
  const safePrefix = sanitizeSubIdPrefix(options?.subIdPrefix) ? options.subIdPrefix : "top";
  return materialize("explore", key, prioritized, {
    ...options,
    subIdPrefix: safePrefix,
  });
}

export function getAffiliatesForPage(surface, slug, options) {
  if (surface === "explore") {
    return getExploreAffiliatesForCity(slug, options);
  }
  const safeSlug = String(slug ?? "");
  if (surface === "travel") {
    return materialize(
      surface,
      safeSlug,
      resolveTravelSeeds(safeSlug, options),
      options,
    );
  }
  if (surface === "guide") {
    return materialize(
      surface,
      safeSlug,
      Object.hasOwn(GUIDE_SEEDS, safeSlug) ? GUIDE_SEEDS[safeSlug] : DEFAULT_GUIDE_SEEDS,
      options,
    );
  }
  if (surface === "metro") {
    const city = SHANGHAI_STATION_SLUGS.has(safeSlug) ? "shanghai" : "taipei";
    return materialize(
      surface,
      safeSlug,
      getCitySeeds(city, true, options?.locale),
      options,
    );
  }
  // surface === "post"
  if (Object.hasOwn(POST_SEEDS, safeSlug)) {
    return materialize(surface, safeSlug, POST_SEEDS[safeSlug], options);
  }
  const city = detectPostCity(safeSlug);
  return materialize(
    surface,
    safeSlug,
    getCitySeeds(city, false, options?.locale),
    options,
  );
}
