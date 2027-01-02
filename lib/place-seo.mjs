/**
 * Shared SEO / AEO / GEO metadata, Schema.org JSON-LD, FAQ, and Markdown builders
 * for verified-only `/place/[slug]` landing pages.
 *
 * Pure ES module (no Node fs imports) so Server Components, markdown/proxy handlers,
 * and `node --test` unit tests share the exact same canonical output.
 */

import { getCityRegistryEntry, getExploreCityLabel } from "./explore-cities.mjs";
import {
  EXPLORE_CATEGORY_LABELS,
  formatChinaKitInlineSummary,
  schemaTypeForCategory,
} from "./explore-seo.mjs";
import {
  haversineMeters,
  isInvalidTransitClaimForPlace,
  validateAndResolvePlaceTransit,
} from "./place-transit.mjs";
import { resolvePublicSourceHref, safeTruncate } from "./social-places-filter.mjs";
import { toZhHans } from "./zh-convert.mjs";

export const PLACE_STATIC_LIMIT = 180;
export const PLACE_SLUG_RE = /^[A-Za-z0-9_-]{1,120}$/;

const STOREFRONT_PHOTO_PLACE_IDS = new Set([
  "svp_taipei_poi_05776f90",
  "svp_taipei_poi_e16986c0",
  "svp_taipei_poi_8e8b5254",
  "svp_taipei_poi_3c60625d",
]);

/**
 * Proven GSC click-winning places whose pack address string is shorter than 4 chars
 * (still strictly validated for verified links, valid WGS-84 coordinates, and city).
 */
const existingSearchWinners = new Set([
  "svp_taipei_poi_fa2448b6",
  "svp_guangzhou_poi_58d8a576",
  "svp_shenzhen_poi_58418707",
  "svp_beijing_poi_eebb362a",
  "svp_kaohsiung_poi_70b717c4",
  "svp_newtaipei_poi_04faab01",
  "svp_newtaipei_poi_64b6f878",
  "svp_newtaipei_poi_7bcd81cf",
  "svp_newtaipei_poi_e0571f48",
  "svp_suzhou_poi_13d67568",
  "svp_taichung_poi_261e77bd",
  "svp_taichung_poi_8057e32f",
  "svp_shanghai_poi_3844f8c3",
  "svp_shanghai_poi_07347f9c",
  "svp_hangzhou_poi_8db12d49",
  "svp_shenzhen_poi_d154ff81",
  "svp_shanghai_poi_1bf9b5f6",
  "svp_beijing_poi_1c5cadbb",
  "svp_taipei_poi_b0a4d6f4",
  "svp_hangzhou_poi_e9b6f2cf",
]);

/**
 * 90-day GSC Traffic Preservation Guard:
 * Preserves every verified `/place/svp_*` store with proven search demand
 * (`>= 1` click or `>= 100` impressions in 90d GSC Search Analytics).
 */
export const GSC_INDEXABLE_PLACE_WHITELIST = new Set([
  ...existingSearchWinners,
  // Top high-impression stores (>= 100 impressions in 90d)
  "svp_yilan_poi_70fc20bb", // 福春堡 (917 imp)
  "svp_taitung_poi_01cb2116", // 阿興小吃 (435 imp)
  "svp_taitung_poi_a3278b8f", // 台東陶坊咖啡 (274 imp, 1 click)
  "svp_taipei_55_brunch_e74c1507", // 台北 55號早餐 (236 imp)
  "svp_taipei_poi_7aad8729", // 台北益全便當 (221 imp)
  "svp_pingtung_poi_fdab8a87", // 屏東林森路小叮噹 (206 imp)
  "svp_nantou_poi_0cb9cdbc", // 南投種子茶語 (199 imp)
  "svp_changhua_poi_0ea0fd42", // 彰化烏金雞山中奇景餐廳 (163 imp)
  "svp_taipei_poi_bd46d5d8", // 台北西紅柿麵食店 (163 imp)
  "svp_hualien_poi_fc12aca9", // 花蓮唯美包子專賣店 (145 imp, 1 click)
  "svp_taipei_poi_58a94b8b", // 台北昆陽鍋貼專賣店 (128 imp, 1 click)
  "svp_nantou_poi_4140a8ff", // 南投天下牛排 (127 imp, 1 click)
  "svp_taipei_poi_9d6b8f2e", // 晴光紅豆餅士林店 (118 imp, 1 click)
  "svp_taipei_poi_31efe0d4", // 吳師父東北大餅 (114 imp)
  "svp_taipei_poi_6e497569", // 關渡鵝肉 (109 imp, 1 click)
  "svp_newtaipei_poi_e3b7d6cc", // 旭達豆漿店 (103 imp, 1 click)
  // All remaining >= 1 click GSC stores in 90d
  "svp_taipei_poi_09845316",
  "svp_miaoli_poi_97c3ebb9",
  "svp_taipei_poi_61da42f0",
  "svp_taipei_poi_c4b865ce",
  "svp_taitung_hatt_coffee_a3fb3538",
  "svp_taipei_poi_8691c3c6",
  "svp_taipei_suispy_c841b86f",
  "svp_chiayi_poi_333ee5d0",
  "svp_hsinchu_poi_e56d9cc0",
  "svp_shenzhen_poi_456afe8d",
  "svp_keelung_dope_bar_fec76554",
  "svp_newtaipei_poi_715f40d5",
  "svp_taipei_poi_d3f8c627",
  "svp_taipei_poi_7590352c",
  "svp_kaohsiung_poi_46b456e2",
  "svp_kaohsiung_poi_56c3f340",
  "svp_tainan_poi_a08b6057",
  "svp_taipei_poi_a9c8c503",
  "svp_guangzhou_poi_86b563e3",
  "svp_taipei_poi_dea6878c",
  "svp_chiayi_poi_0fde3177",
  "svp_changhua_poi_3b6a78f6",
  "svp_guangzhou_poi_e80f3f3b",
  "svp_newtaipei_yarra_cafe_7f7a7222",
  "svp_taipei_poi_d19a87fa",
  "svp_shanghai_poi_2be9d9b4",
  "svp_shanghai_poi_eb2ed5f8",
  "svp_hsinchu_poi_cf535347",
  "svp_taipei_poi_60090063",
  "svp_beijing_poi_e844f9fc",
  "svp_tainan_simple_plan_264d3931",
  "svp_taipei_poi_df150128",
  "svp_chengdu_a6249fdb41ef37",
  "svp_hualien_poi_4af45846",
  "svp_keelung_poi_510ccfd7",
  "svp_newtaipei_poi_f860eb3e",
  "svp_taipei_poi_45589e65",
  "svp_newtaipei_poi_2a174b7a",
  "svp_newtaipei_poi_a9f2350c",
  "svp_chongqing_60e4f6fb3c44e0",
  "svp_newtaipei_poi_056647df",
  "svp_newtaipei_poi_cfcede72",
  "svp_taoyuan_poi_8e6c77fc",
  "svp_shenzhen_poi_e7dbd01a",
  "svp_tainan_poi_cf9ac07b",
  "svp_taipei_poi_8a494e21",
  "svp_taipei_poi_ead1fde1",
  "svp_taipei_poi_882a8865",
  "svp_taoyuan_poi_028f352d",
  "svp_yilan_poi_a9d60ae3",
  "svp_shanghai_poi_eb946637",
  "svp_tainan_poi_7990e7f8",
  "svp_taoyuan_poi_2cec733a",
  "svp_guangzhou_poi_650d0009",
  "svp_keelung_truewin_0c4997a7",
  "svp_taichung_poi_340045f9",
  "svp_taipei_poi_7a4a7394",
  "svp_beijing_poi_6e2939ee",
  "svp_guangzhou_poi_7b2eff1b",
  "svp_lienchiang_poi_7e59083b",
  "svp_taipei_poi_7f8dbaea",
  "svp_kaohsiung_poi_c32469ce",
  "svp_taichung_poi_31c18e14",
  "svp_tokyo_cat_7fcf3ad327",
  "svp_yilan_majima_cafe_a78ca458",
  "svp_guangzhou_poi_25206273",
  "svp_kaohsiung_poi_ad8023ce",
  "svp_kaohsiung_poi_b7396c4a",
  "svp_taichung_cat_d15f4ea5c8",
  "svp_taipei_poi_0ab8161c",
  "svp_taipei_poi_2e8f2e78",
  "svp_guangzhou_6e9f7174655dea",
  "svp_newtaipei_poi_05eeff3b",
  "svp_newtaipei_poi_876ee7c4",
  "svp_pingtung_poi_b47db3c0",
  "svp_shanghai_12_620c32b5",
  "svp_chiayi_poi_981f0af6",
  "svp_newtaipei_poi_277528a4",
  "svp_seattle_us_1843c2c869",
  "svp_taipei_poi_aae23775",
  "svp_washington_dc_us_05fde1144b",
  "svp_yilan_poi_e803ffed",
]);

const FOOD_SCHEMA_TYPES = new Set([
  "Restaurant",
  "CafeOrCoffeeShop",
  "FoodEstablishment",
  "BarOrPub",
]);

const REGION_CUISINE_LABELS = Object.assign(Object.create(null), {
  tw: "Taiwanese",
  cn: "Chinese",
  jp: "Japanese",
  kr: "Korean",
  hk_mo: "Cantonese",
  au: "Local Cuisine",
  us: "Local Cuisine",
});

const RAW_SOCIAL_NOISE_RE =
  /\b\d[\d,]*(?:\.\d+)?K?\s*(?:likes?|comments?|replies?|views?)\b|座標已對齊|已對齊\s*WGS-84|WGS-84\s*座標|已透過\s*Overture|未驗證欄位標示為\s*unknown|View all \d+|#\S+\s+#\S+|'s profile\b|profile picture|Related threads|\bTranslate\.?$|訂閱、分享、開啟小鈴鐺|手機維修|換電池|換螢幕|(?:^|\s)\.\.\.(?:\s|$)/i;

const BOILERPLATE_CAVEAT_RE =
  /未驗證欄位標示為\s*unknown|實際公休日與價位請以現場公告為準|公休日與售價請以現場公告為準|價格與營業時間可能調整|營業時間與現場價格可能異動|實際營業與價位請以現場公告為準|should be verified on-site|subject to (?:on-site|minor) (?:announcements|changes)/i;

const DATE_ONLY_PRICE_NOTE_RE = /^\d{4}\s*(?:[年/.-]\s*\d{1,2}\s*月?)?$/;
const MISSING_FACT_NOTE_RE = /^(?:unknown|n\/a|none|null|-+)$|未取得|未提供|未知/i;

const SCHEMA_DAY_TOKEN = "(?:Mo|Tu|We|Th|Fr|Sa|Su)";
const SCHEMA_DAY_PART = `${SCHEMA_DAY_TOKEN}(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?`;
const SCHEMA_DAYS = `${SCHEMA_DAY_PART}(?:,\\s*${SCHEMA_DAY_PART})*`;
const SCHEMA_TIME = "(?:[01]\\d|2[0-3]):[0-5]\\d|24:00";
const SCHEMA_TIME_RANGE = `(?:${SCHEMA_TIME})-(?:${SCHEMA_TIME})`;
const SCHEMA_OPENING_HOURS_SEGMENT_RE = new RegExp(
  `^${SCHEMA_DAYS}\\s+${SCHEMA_TIME_RANGE}(?:,\\s*${SCHEMA_TIME_RANGE})*$`,
);

/**
 * Normalize Mainland social slang (`廣子` / `广子` -> `業配`, `無廣` -> `無業配`)
 * so Traditional Chinese (`zh-Hant` / `zh-TW`) copy reads naturally for Taiwan users.
 */
export function normalizeZhHantPlaceCopy(value) {
  if (typeof value !== "string" || !value) return "";
  return value
    .replace(/廣子|广子/g, "業配")
    .replace(/(?:無廣|无广)(?![告東东州西])/g, "無業配");
}

const INTERNAL_GIS_QUOTE_RE =
  /已透過\s*Overture|對齊\s*WGS-84|已對齊\s*WGS-84|WGS-84\s*座標|座標已對齊/i;

/**
 * Strip internal GIS coordinate-alignment boilerplate quotes (e.g. "已透過 Overture／OSM 對齊 WGS-84 座標")
 * from visible SSR source cards and normalize Mainland slang for zh-Hant.
 */
export function cleanPlaceSourceQuote(quote, lang = "zh-Hant") {
  if (typeof quote !== "string") return "";
  const trimmed = quote.trim();
  if (!trimmed || INTERNAL_GIS_QUOTE_RE.test(trimmed)) return "";
  if (lang === "zh-Hans") return toZhHans(trimmed);
  if (lang === "zh-Hant") return normalizeZhHantPlaceCopy(trimmed);
  return trimmed;
}

/**
 * Validate and format Schema.org `openingHours` values.
 * Strictly accepts ISO/Schema.org day + 24h time intervals (e.g. `Mo-Su 09:00-21:00`,
 * `Mo-Fr 10:00-21:00; Sa-Su 09:00-21:00`) and rejects raw prose like `"週一休、售完為止"`.
 */
export function formatSchemaOpeningHours(rawHours) {
  if (typeof rawHours !== "string") return null;
  const trimmed = rawHours.trim();
  if (!trimmed) return null;
  const segments = trimmed.split(/\s*;\s*/).filter(Boolean);
  if (segments.length === 0) return null;
  for (let i = 0; i < segments.length; i += 1) {
    if (!SCHEMA_OPENING_HOURS_SEGMENT_RE.test(segments[i])) return null;
  }
  return segments.length === 1 ? segments[0] : segments;
}

function isMeaningfulHoursNote(value) {
  if (typeof value !== "string") return false;
  const cleaned = value.trim();
  return Boolean(cleaned) && !MISSING_FACT_NOTE_RE.test(cleaned);
}

function isMeaningfulPriceNote(value) {
  if (typeof value !== "string") return false;
  const cleaned = value.trim();
  if (!cleaned || MISSING_FACT_NOTE_RE.test(cleaned)) return false;
  if (DATE_ONLY_PRICE_NOTE_RE.test(cleaned)) return false;
  return true;
}

function trimText(value, maxLen = 240) {
  if (typeof value !== "string") return "";
  return safeTruncate(value.replace(/\s+/g, " ").trim(), maxLen);
}

function stripHighlightPrefix(text) {
  return text
    .replace(/^(?:推薦重點|推荐重点|參考價位|参考价位|交通便利)[:：]\s*/, "")
    .trim();
}

function compactDedupKey(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

function hostMatches(host, domain) {
  return host === domain || host.endsWith(`.${domain}`);
}

export function isValidPlaceSlug(slug) {
  return typeof slug === "string" && PLACE_SLUG_RE.test(slug);
}

export function isSafeExternalUrl(url) {
  if (typeof url !== "string") return false;
  if (!url.startsWith("https://") && !url.startsWith("http://")) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeImageUrl(url) {
  if (typeof url !== "string" || !url) return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  return isSafeExternalUrl(url);
}

export function formatOfficialSocialLabel(url) {
  if (!isSafeExternalUrl(url)) return "Official Social ↗";
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (hostMatches(host, "instagram.com")) return "Official Instagram ↗";
    if (hostMatches(host, "threads.com") || hostMatches(host, "threads.net")) {
      return "Official Threads ↗";
    }
    if (hostMatches(host, "facebook.com") || hostMatches(host, "fb.com")) {
      return "Official Facebook ↗";
    }
    if (hostMatches(host, "youtube.com") || hostMatches(host, "youtu.be")) {
      return "Official YouTube ↗";
    }
    if (hostMatches(host, "line.me") || hostMatches(host, "lin.ee")) {
      return "Official LINE ↗";
    }
  } catch {
    /* ignore malformed URL */
  }
  return "Official Social ↗";
}

function isVerifiedSocialLink(link) {
  return (
    Boolean(link) &&
    (link.trust_tier === "verified_creator" || link.trust_tier === "verified_viral") &&
    (!Array.isArray(link.anti_shill_flags) || link.anti_shill_flags.length === 0) &&
    isSafeExternalUrl(link.canonical_url)
  );
}

export function getVerifiedPlaceLinks(place) {
  if (!place || !Array.isArray(place.links) || place.links.length === 0) return [];
  return place.links.filter(isVerifiedSocialLink);
}

/**
 * Tier-1 / Tier-2 verified-only gate.
 * Strictly rejects Tier-3 `directory_only` records (zero verified links / zero sources).
 */
export function isVerifiedPlaceEligible(place) {
  if (!place || typeof place !== "object") return false;
  if (!isValidPlaceSlug(place.savvy_place_id)) return false;
  if (typeof place.canonical_name !== "string" || !place.canonical_name.trim()) return false;
  if (place.pack_version === "directory-98k-v1") return false;
  if (!Array.isArray(place.links) || place.links.length === 0) return false;
  const consensus = place.unbiased_consensus;
  if (!consensus || typeof consensus !== "object") return false;
  if (typeof consensus.source_count !== "number" || consensus.source_count <= 0) return false;
  if (consensus.anti_ad_badge?.zero_paid_ads === false) return false;
  for (let i = 0; i < place.links.length; i += 1) {
    if (isVerifiedSocialLink(place.links[i])) return true;
  }
  return false;
}

function hasValidPlaceGeo(place) {
  const lat = place?.canonical_wgs84?.lat;
  const lng = place?.canonical_wgs84?.lng;
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

function hasVerifiedOpeningHoursFast(place, verifiedLinks) {
  if (isMeaningfulHoursNote(place?.place_info?.opening_hours)) return true;
  for (let i = 0; i < verifiedLinks.length; i += 1) {
    if (isMeaningfulHoursNote(verifiedLinks[i]?.extracted_facts?.hours_note)) return true;
  }
  return false;
}

function hasVerifiedPriceNoteFast(place, verifiedLinks) {
  for (let i = 0; i < verifiedLinks.length; i += 1) {
    if (isMeaningfulPriceNote(verifiedLinks[i]?.extracted_facts?.price_note)) return true;
  }
  const hl = place?.unbiased_consensus?.highlights;
  if (Array.isArray(hl)) {
    for (let i = 0; i < hl.length; i += 1) {
      const raw = hl[i];
      if (typeof raw !== "string") continue;
      const m = raw.trim().match(/^(?:參考價位|参考价位)[:：]\s*(.+)$/);
      if (m && isMeaningfulPriceNote(m[1])) return true;
    }
  }
  return false;
}

/**
 * Option A Store-Review Substance indexation & sitemap gate for `/place/[slug]`.
 *
 * Cuts thin zero-click photo-less/boilerplate bloat from `/sitemap-places.xml`
 * while preserving `noindex, follow` HTTP 200 internal link equity and 100% of
 * proven GSC search-demand pages (`GSC_INDEXABLE_PLACE_WHITELIST`):
 * - Requires valid WGS-84 coordinates, city, and (except short-addr GSC winners) address >= 4 chars.
 * - Indexes stores meeting at least one high-substance dining utility bar:
 *   (1) Verified storefront/cover photo backed by dish, price/hours, or multi-review signal;
 *   (2) Multi-creator cross-platform consensus (`creator_count >= 2` across `>= 2` platforms)
 *       with concrete dish recommendations and practical hours/price or 2+ dishes;
 *   (3) Deep `3+` creator consensus with `2+` concrete dishes and verified highlights/watch-outs;
 *   (4) High-utility store guide with `2+` dishes, `2+` real highlights, `1+` non-boilerplate
 *       watch-out, `80+` char summary, AND either concrete price+hours or genuine non-boilerplate
 *       editorial Chinese summary.
 */
export function isVerifiedPlaceIndexable(place) {
  if (!isVerifiedPlaceEligible(place)) return false;
  if (!hasValidPlaceGeo(place)) return false;
  if (typeof place.city !== "string" || !place.city.trim()) return false;
  if (existingSearchWinners.has(place.savvy_place_id)) return true;

  const address = typeof place.address === "string" ? place.address.trim() : "";
  if (address.length < 4) return false;
  if (GSC_INDEXABLE_PLACE_WHITELIST.has(place.savvy_place_id)) return true;

  const consensus = place.unbiased_consensus;
  const verifiedLinks = getVerifiedPlaceLinks(place);
  const hasPhoto =
    isSafeImageUrl(place.cover_image?.url) || STOREFRONT_PHOTO_PLACE_IDS.has(place.savvy_place_id);
  const dishCount = Array.isArray(consensus.must_order)
    ? consensus.must_order.filter(
        (d) =>
          d &&
          ((typeof d.local === "string" && d.local.trim()) ||
            (typeof d.en === "string" && d.en.trim())),
      ).length
    : 0;
  const hasHours = hasVerifiedOpeningHoursFast(place, verifiedLinks);
  const hasPrice = hasVerifiedPriceNoteFast(place, verifiedLinks);
  const summaryEn = typeof consensus.summary_en === "string" ? consensus.summary_en.trim() : "";
  const summaryZh = typeof consensus.summary === "string" ? consensus.summary.trim() : "";
  const hasEditorialZh = summaryZh.length >= 20 && !GENERIC_ZH_SUMMARY_RE.test(summaryZh);
  const creatorCount = Number.isFinite(consensus.creator_count) ? consensus.creator_count : 0;
  const sourceCount = Number.isFinite(consensus.source_count) ? consensus.source_count : 0;

  if (hasPhoto && (dishCount >= 1 || hasHours || hasPrice || sourceCount >= 2)) {
    return true;
  }

  // Every remaining non-photo substance tier requires at least 1 concrete dish
  if (dishCount === 0) return false;

  const platforms = new Set();
  for (let i = 0; i < verifiedLinks.length; i += 1) {
    if (verifiedLinks[i].platform) platforms.add(verifiedLinks[i].platform);
  }

  if (
    creatorCount >= 2 &&
    platforms.size >= 2 &&
    (hasHours || hasPrice || dishCount >= 2) &&
    (summaryEn.length >= 60 || hasEditorialZh)
  ) {
    return true;
  }

  if (dishCount < 2) return false;
  const canQualifyDeepMultiCreator =
    creatorCount >= 3 && (summaryEn.length >= 60 || hasEditorialZh);
  const canQualifyRichGuide =
    summaryEn.length >= 80 && ((hasPrice && hasHours) || hasEditorialZh);
  if (!canQualifyDeepMultiCreator && !canQualifyRichGuide) return false;

  const highlightCount = Math.max(
    cleanEditorialHighlightsOnly(place, 5, "zh-Hant").length,
    cleanEditorialHighlightsOnly(place, 5, "en").length,
  );
  const realCaveatCount = Math.max(
    cleanPlaceCaveats(place, 5, "zh-Hant").filter((item) => !BOILERPLATE_CAVEAT_RE.test(item)).length,
    cleanPlaceCaveats(place, 5, "en").filter((item) => !BOILERPLATE_CAVEAT_RE.test(item)).length,
  );

  if (canQualifyDeepMultiCreator && (highlightCount >= 2 || realCaveatCount >= 1)) {
    return true;
  }

  return canQualifyRichGuide && highlightCount >= 2 && realCaveatCount >= 1;
}

export function resolvePlaceCityFacet(place, existingCityFacet) {
  if (existingCityFacet) return existingCityFacet;
  const entry = getCityRegistryEntry(place.city);
  const label = entry
    ? { zh: entry.labelZh, en: entry.labelEn }
    : getExploreCityLabel(place.city);
  const isMainland = place.region_jurisdiction === "CN_MAINLAND";
  return {
    id: place.city,
    labelZh: label.zh,
    labelEn: label.en,
    count: 1,
    isMainland,
    regionId: entry?.regionId ?? (isMainland ? "cn" : "tw"),
    countryCode: entry?.countryCode ?? (isMainland ? "CN" : "TW"),
  };
}

function computePlaceSignalScoreUnchecked(place) {
  const c = place.unbiased_consensus;
  const creatorCount = Number.isFinite(c.creator_count) ? c.creator_count : 0;
  const sourceCount = Number.isFinite(c.source_count) ? c.source_count : 0;
  const caveatsCount = Math.min(Array.isArray(c.caveats) ? c.caveats.length : 0, 5);
  const mustOrderCount = Math.min(Array.isArray(c.must_order) ? c.must_order.length : 0, 5);
  const quarantinedCount = Math.min(
    Number.isFinite(c.anti_ad_badge?.quarantined_count) ? c.anti_ad_badge.quarantined_count : 0,
    10,
  );
  let hasExternal = false;
  let maxEngagement = 0;
  let hasViral = false;
  for (let i = 0; i < place.links.length; i += 1) {
    const link = place.links[i];
    if (link.ownership !== "owned") hasExternal = true;
    const eng = link.virality_signals?.engagement_score;
    if (typeof eng === "number" && Number.isFinite(eng) && eng > maxEngagement) {
      maxEngagement = eng;
    }
    if (link.virality_signals?.is_viral_threshold_met) hasViral = true;
  }

  return (
    creatorCount * 12 +
    sourceCount * 6 +
    caveatsCount * 4 +
    mustOrderCount * 5 +
    (c.summary_en ? 8 : 0) +
    (isSafeImageUrl(place.cover_image?.url) ? 4 : 0) +
    quarantinedCount * 2 +
    (hasExternal ? 10 : 0) +
    (hasViral ? 8 : 0) +
    (maxEngagement > 0 ? Math.min(20, Math.log10(maxEngagement + 1) * 5) : 0)
  );
}

export function scorePlaceSignal(place) {
  if (!isVerifiedPlaceEligible(place)) return -1;
  return computePlaceSignalScoreUnchecked(place);
}

export function rankPlacesForStaticGen(places, limit = PLACE_STATIC_LIMIT) {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : PLACE_STATIC_LIMIT;
  const scored = [];
  for (let i = 0; i < places.length; i += 1) {
    const place = places[i];
    if (!isVerifiedPlaceEligible(place)) continue;
    scored.push({ place, score: computePlaceSignalScoreUnchecked(place) });
  }
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const idA = a.place.savvy_place_id;
    const idB = b.place.savvy_place_id;
    return idA < idB ? -1 : idA > idB ? 1 : 0;
  });
  const count = Math.min(safeLimit, scored.length);
  const out = new Array(count);
  for (let i = 0; i < count; i += 1) {
    out[i] = scored[i].place;
  }
  return out;
}

function cleanTextList(list, maxItems, filterFn) {
  if (!Array.isArray(list) || list.length === 0) return [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < list.length; i += 1) {
    const raw = list[i];
    if (typeof raw !== "string") continue;
    const cleaned = filterFn(raw, list.length);
    if (!cleaned) continue;
    const key = compactDedupKey(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

const GENERIC_RECOMMENDATION_RE =
  /在地實訪地標|在地實訪推薦|在地实访地标|在地实访推荐|核實獨立店家|核实独立店家/;
const GENERIC_ZH_SUMMARY_RE =
  /^(?:根據\s*\d+\s*則無業配公開實測整理\s+|彙整\s*\d+\s*(?:則無業配|位創作者))|已透過\s*Overture[／/]OSM|已對齊\s*WGS-84|聚合(?:抖音|小紅書|大眾點評|大众点评|Threads|Instagram).*不踩雷口碑推薦/;

export function resolveVerifiedPlaceTransit(place) {
  return validateAndResolvePlaceTransit(place);
}

export function formatPlaceDistanceLabel(placeA, placeB, lang = "zh-Hant") {
  const latA = placeA?.canonical_wgs84?.lat;
  const lngA = placeA?.canonical_wgs84?.lng;
  const latB = placeB?.canonical_wgs84?.lat;
  const lngB = placeB?.canonical_wgs84?.lng;
  const meters = haversineMeters(latA, lngA, latB, lngB);
  if (!Number.isFinite(meters) || meters < 1 || meters > 50_000) return null;
  const rounded = Math.round(meters);
  if (lang === "en") {
    return rounded < 1000 ? `${rounded}m away` : `${(rounded / 1000).toFixed(1)} km away`;
  }
  if (lang === "ja") {
    return rounded < 1000 ? `約${rounded}m` : `約${(rounded / 1000).toFixed(1)}km`;
  }
  if (lang === "ko") {
    return rounded < 1000 ? `약 ${rounded}m` : `약 ${(rounded / 1000).toFixed(1)}km`;
  }
  return rounded < 1000 ? `約 ${rounded} 公尺` : `約 ${(rounded / 1000).toFixed(1)} 公里`;
}

/**
 * Extract strictly verified structured facts from a place & its verified links.
 * NEVER fabricates prices, hours, or transit claims.
 */
export function extractPlaceStructuredFacts(place, generatedAt = "") {
  const transitInfo = validateAndResolvePlaceTransit(place);
  const verifiedLinks = getVerifiedPlaceLinks(place);

  let openingHours = isMeaningfulHoursNote(place?.place_info?.opening_hours)
    ? place.place_info.opening_hours.trim()
    : null;
  if (!openingHours) {
    for (const link of verifiedLinks) {
      const note = link?.extracted_facts?.hours_note;
      if (isMeaningfulHoursNote(note)) {
        openingHours = note.trim();
        break;
      }
    }
  }

  let priceNote = null;
  for (const link of verifiedLinks) {
    const note = link?.extracted_facts?.price_note;
    if (isMeaningfulPriceNote(note)) {
      priceNote = note.trim();
      break;
    }
  }
  if (!priceNote && Array.isArray(place?.unbiased_consensus?.highlights)) {
    for (const raw of place.unbiased_consensus.highlights) {
      if (typeof raw !== "string") continue;
      const m = raw.trim().match(/^(?:參考價位|参考价位)[:：]\s*(.+)$/);
      if (m && isMeaningfulPriceNote(m[1])) {
        priceNote = m[1].trim();
        break;
      }
    }
  }

  const mustOrder = Array.isArray(place?.unbiased_consensus?.must_order)
    ? place.unbiased_consensus.must_order.filter(
        (d) =>
          d &&
          ((typeof d.local === "string" && d.local.trim()) ||
            (typeof d.en === "string" && d.en.trim())),
      )
    : [];

  const specificRecommendation = Array.isArray(place?.unbiased_consensus?.highlights)
    ? place.unbiased_consensus.highlights
        .find(
          (item) =>
            typeof item === "string" &&
            item.startsWith("推薦重點：") &&
            item.length < 64 &&
            !GENERIC_RECOMMENDATION_RE.test(item) &&
            !MISSING_FACT_NOTE_RE.test(item.slice("推薦重點：".length).trim()),
        )
        ?.slice("推薦重點：".length)
        .trim() ?? null
    : null;

  const updatedDate = (place?.updated_at || generatedAt || "").slice(0, 10) || null;
  const phone =
    typeof place?.place_info?.phone === "string" && place.place_info.phone.trim()
      ? place.place_info.phone.trim()
      : null;

  return {
    openingHours,
    priceNote,
    transitInfo,
    mustOrder,
    specificRecommendation,
    phone,
    updatedDate,
    hasGenericZhSummary: GENERIC_ZH_SUMMARY_RE.test(place?.unbiased_consensus?.summary ?? ""),
  };
}

function formatZhLocationCue(place, city) {
  const cityZh = city?.labelZh || "";
  const dist = typeof place?.district === "string" ? place.district.trim() : "";
  if (!dist) return cityZh;
  if (!cityZh || dist === cityZh || dist.startsWith(cityZh)) return dist;
  return `${cityZh}${dist}`;
}

// Keep dish-specific prices in the copy, never in the structured store price range.
const placeGuidesZh = {
  svp_yilan_poi_70fc20bb: {
    title: "福春堡菜單必點｜宜蘭早餐的白板套餐、漢堡與蛋餅｜Savvy",
    description: "宜蘭福春堡在農權路143號，營業時間 07:00–13:30，週一公休。想單點漢堡或粉漿蛋餅看一般菜單，想吃套餐先看店內白板。",
    zhLead: "福春堡有兩份菜單。想吃漢堡或粉漿蛋餅，先看一般菜單，想吃套餐再看店內白板。依食記，一般餐點約 30–60 元、白板套餐約 50–75 元，實際價格以現場為準。",
    reference: { href: "https://curly.com.tw/fuchun-burger/", label: "看福春堡菜單照片與早餐食記" },
  },
  svp_taitung_poi_01cb2116: {
    title: "阿興小吃菜單必點｜台東鹹湯圓、滷肉飯與什錦蛋炒飯｜Savvy",
    description: "台東阿興小吃在更生路148巷1之2號。想吃湯品可點鹹湯圓配滷肉飯，什錦蛋炒飯在食記菜單上是 70 元，附菜單照片與位置。",
    zhLead: "第一次來阿興小吃，可以點鹹湯圓配滷肉飯。只想點一盤主食，食記裡的什錦蛋炒飯是 70 元，最新價格以店內菜單為準。",
    reference: { href: "https://www.instagram.com/p/DD_Et1ly1KJ/", label: "在 Instagram 看阿興小吃菜單照片" },
  },
  svp_taitung_poi_a3278b8f: {
    title: "陶坊咖啡菜單必點｜台東簡餐主菜、訂位電話與位置｜Savvy",
    description: "台東陶坊咖啡在傳廣路367號，簡餐有泡菜雞柳、煎午仔魚、烤德國豬腳與無骨牛小排。附菜單照片，訂位可撥 089-355-889。",
    zhLead: "陶坊咖啡的簡餐可以先按主菜挑。喜歡魚的選煎午仔魚，想吃肉有泡菜雞柳、烤德國豬腳或無骨牛小排。多人用餐可先打 089-355-889 問座位。",
    reference: { href: "https://www.instagram.com/p/DLY26kQyS6I/", label: "在 Instagram 看陶坊咖啡簡餐菜單照片" },
  },
  svp_taipei_55_brunch_e74c1507: {
    title: "55號早餐菜單｜內湖葫洲站肉蛋吐司、手作蛋餅與價位｜Savvy",
    description: "內湖 55號早餐（55號 BRUNCH 早餐店）從葫洲站 2 號出口步行約 6 分鐘。肉蛋吐司、手作蛋餅與漢堡，餐點參考價 35–90 元。",
    zhLead: "從葫洲站 2 號出口走約 6 分鐘，到民權東路六段296巷55號就能找到 55號早餐。招牌肉蛋吐司用的是原肉切片，想換口味也有手作蛋餅和漢堡。",
    reference: { href: "https://leafyeh.com/post-114396164/", label: "看 55號早餐的餐點與食記" },
  },
  svp_taipei_poi_7aad8729: {
    title: "益全便當菜單｜明德站炸雞腿、排骨與午晚餐營業時間｜Savvy",
    description: "益全便當在北投明德路168號，從明德站 1 號出口走約 5 分鐘。平日 10:30–14:00、16:30–20:00 營業，週末休息。熱門主菜有炸雞腿和排骨。",
    zhLead: "從明德站 1 號出口走約 5 分鐘就到益全便當。喜歡酥脆外皮可選炸雞腿，也有排骨便當，吃辣可以加辣菜脯。平日下午 2 點到 4 點半休息，外帶前可撥 02-2821-3151 確認當天菜色。",
    reference: { href: "https://supertaste.tvbs.com.tw/pack/330438", label: "看《食尚玩家》介紹益全便當的主菜和配菜" },
  },
  svp_pingtung_poi_fdab8a87: {
    title: "林森路小叮噹早午餐店｜屏東早餐地址、電話與公休日｜Savvy",
    description: "屏東市林森路小叮噹早午餐店在林森路21之6號，距屏東車站約 1.3 公里。通常週一公休，連假可能調整，出發前可撥 08-723-9485 確認。",
    zhLead: "找小叮噹早餐請直接導航到屏東市林森路21之6號，距屏東車站約 1.3 公里。平常週一公休，遇到連假曾改為週一營業、週二補休。連假前後先看店家公告，或打 08-723-9485 確認。",
    reference: { href: "https://www.facebook.com/283889108343717", label: "在 Facebook 查林森路小叮噹的店休公告（可能需登入）" },
  },
  svp_nantou_poi_0cb9cdbc: {
    title: "種子茶語菜單與營業資訊｜南投市南陽路茶館聚餐、電話與地址｜Savvy",
    description: "南投市種子茶語位於南陽路341號，營業時間 10:00–23:00，適合喝茶聊天與親友聚餐。出發或訂位前可先撥 049-222-3186 確認當日座位與最新菜單。",
    zhLead: "種子茶語位在南投市南陽路341號，營業時間從 10:00 到 23:00，橫跨午餐、下午茶與宵夜時段。假日或多人聚餐建議先撥 049-222-3186 詢問現場座位，實際餐點價位以店內菜單為準。",
  },
  svp_changhua_poi_0ea0fd42: {
    title: "烏金雞山中奇景餐廳｜彰化花壇景觀合菜、訂位電話與交通地址｜Savvy",
    description: "彰化花壇鄉烏金雞山中奇景餐廳位於聽竹街38號，主打特色雞料理與山林景觀聚餐。假日用餐人潮較多，出發前建議先撥 04-786-8758 預約座位與確認營業時段。",
    zhLead: "烏金雞山中奇景餐廳位於彰化縣花壇鄉聽竹街38號，以特色雞料理與山景用餐環境聞名。家庭或團體聚餐建議提前撥打 04-786-8758 訂位，最新合菜菜單與價格以現場公告為準。",
  },
  svp_taipei_poi_bd46d5d8: {
    title: "西紅柿麵食店菜單必點｜萬芳醫院站牛筋麵疙瘩、紅油抄手與價位｜Savvy",
    description: "文山區西紅柿麵食店距萬芳醫院站步行約 3 分鐘，招牌必點牛筋麵疙瘩（小 175／大 195 元）、鮮蝦蔬菜麵與紅油抄手，麵食約 100–195 元，週日公休。",
    zhLead: "從捷運萬芳醫院站走約 3 分鐘到興隆路三段112巷2弄2號就是西紅柿麵食店。招牌牛筋麵疙瘩（參考價小碗 175 元、大碗 195 元）、鮮蝦蔬菜麵與紅油抄手口碑穩定，營業時段為 10:30–14:00、16:30–21:30（週日公休），實際售價以現場為準。",
  },
  svp_hualien_poi_fc12aca9: {
    title: "唯美包子專賣店菜單與營業｜花蓮吉安自強路手工包子、電話與地址｜Savvy",
    description: "花蓮吉安鄉唯美包子專賣店位於自強路583號，週一至週六 06:00–13:00 營業（週日公休）。熱門包子早段易售完，外帶預訂可撥 03-846-2366 確認出爐品項。",
    zhLead: "唯美包子專賣店位在花蓮吉安鄉自強路583號（距花蓮車站約 0.9 公里），週一至週六早上 06:00 營業至 13:00。想買齊熱門口味建議早點前往，或先撥 03-846-2366 詢問當日出爐狀況。",
  },
  svp_taipei_poi_58a94b8b: {
    title: "昆陽鍋貼專賣店菜單必點｜昆陽站酥底鍋貼、皮蛋雙醬麵與營業時間｜Savvy",
    description: "南港昆陽鍋貼專賣店距捷運昆陽站 4 號出口步行約 3 分鐘，必點恰恰酥底招牌鍋貼與皮蛋雙醬麵。平日 11:00–14:00、17:00–20:00 營業，週末公休。",
    zhLead: "從捷運昆陽站 4 號出口步行約 3 分鐘到昆陽街150之2號即可抵達昆陽鍋貼專賣店。招牌鍋貼底部煎得酥脆，常客會搭配皮蛋雙醬麵一起點；僅平日午晚餐營業（週末公休），外帶可先撥 02-2788-1992。",
  },
  svp_nantou_poi_4140a8ff: {
    title: "天下牛排菜單與營業時間｜南投市中山街鐵板牛排、電話與位置｜Savvy",
    description: "南投市天下牛排位於中山街17號，平日 16:30–23:00 營業（國定假日加開午間 11:30–14:00），主打在地傳統鐵板排餐。訂位與外帶電話 049-220-5699。",
    zhLead: "天下牛排位在南投市中山街17號，是在地老字號鐵板牛排館。平日傍晚 16:30 營業至 23:00，國定假日另有午間時段（11:30–14:00、16:30–22:00），出發前可撥 049-220-5699 確認現場候位。",
  },
  svp_taipei_poi_9d6b8f2e: {
    title: "晴光紅豆餅士林店菜單價位｜士林站銅板紅豆餅、營業時間與位置｜Savvy",
    description: "晴光紅豆餅士林店在台北市士林區美德街40號，從捷運士林站 1 號出口步行約 2–3 分鐘。營業時間 10:00–20:00（週日至 19:00），食記參考價每顆 15 元。",
    zhLead: "從捷運士林站 1 號出口走約 2–3 分鐘到美德街40號就能買到晴光紅豆餅士林店。現烤紅豆餅內餡飽滿，食記記錄單顆參考價約 15 元（實際售價以攤位現場公告為準），營業時段為 10:00–20:00（週日營業至 19:00）。",
  },
  svp_taipei_poi_31efe0d4: {
    title: "吳師父東北大餅菜單必點｜芝山站蔥花千層大餅、捲餅與營業時間｜Savvy",
    description: "士林福華路162之1號的吳師父東北大餅（近捷運芝山站 1 號出口），招牌必點蔥花千層大餅與榨菜肉絲捲餅。平日 07:00–21:00、假日 08:00–20:00 營業。",
    zhLead: "吳師父東北大餅位於台北市士林區福華路162之1號（近捷運芝山站 1 號出口），必點招牌為多層酥香的蔥花千層大餅與榨菜肉絲捲餅。熱門口味尖峰易完售，預訂可撥 02-2311-4650。",
  },
  svp_taipei_poi_6e497569: {
    title: "關渡鵝肉菜單必點｜北投關渡站煙燻白切鵝肉、鵝油飯與營業時間｜Savvy",
    description: "北投知行路190號的關渡鵝肉（近捷運關渡站），招牌必點煙燻與白切鵝肉切盤配鵝油飯。營業時間 11:00–19:00（週二公休），外帶或詢問可撥 02-2858-6428。",
    zhLead: "關渡鵝肉位在北投區知行路190號，從捷運關渡站步行即可抵達。老饕推薦點煙燻或白切鵝肉切盤搭配香氣濃郁的鵝油飯；營業時間為 11:00–19:00（週二公休），假日聚餐尖峰建議提早到訪或先撥 02-2858-6428。",
  },
  svp_newtaipei_poi_e3b7d6cc: {
    title: "旭達豆漿店菜單必點｜新店現桿脆皮手工蛋餅、飯糰價位與營業時間｜Savvy",
    description: "新店中正路438號旭達豆漿店主打現桿酥脆招牌手工蛋餅（參考價 45 元）、飯糰加蛋（35–50 元）與豆漿紅茶。週二至週日早段營業，週一公休。",
    zhLead: "旭達豆漿店位於新北市新店區中正路438號（大坪林站 1 號出口步行約 12 分鐘），以現桿酥脆手工蛋餅（參考價 45 元）與飯糰加蛋（35–50 元）配豆漿紅茶聞名。週一公休，早午餐時段常排隊，電話 02-2219-4713。",
  },
  svp_taipei_poi_09845316: {
    title: "楓悅烘焙坊菜單推薦｜小南門站廣州街鹹麵包、布丁與晚間折扣心得｜Savvy",
    description: "中正區廣州街10之1號的楓悅烘焙坊距捷運小南門站步行約 3 分鐘，在地人推薦鹹味麵包與布丁。依創作者實測晚間 7 點後常有麵包折扣，甜口味較早售完。",
    zhLead: "楓悅烘焙坊位在台北市中正區廣州街10之1號，從捷運小南門站走約 3 分鐘就到。除了日常出爐的鹹味麵包與布丁外，創作者實測晚間 19:00 後常有出清折扣（甜麵包賣得快，實際折扣與品項以當日現場為準）。",
  },
  svp_miaoli_poi_97c3ebb9: {
    title: "紅吱吱平價牛排館竹東店菜單｜招牌雞腿排、營業時間與訂位電話｜Savvy",
    description: "紅吱吱平價牛排館（竹東店）位於大華路1號，距竹東火車站步行約 11 分鐘，每日 11:00–21:00 營業。必點大份量香嫩多汁的招牌雞腿排，電話 03-510-3055。",
    zhLead: "紅吱吱平價牛排館（竹東店）位在大華路1號（竹東火車站步行約 11 分鐘），營業時間為 11:00–21:00。食客最常點外酥內嫩的大塊招牌雞腿排，假日用餐尖峰可先撥 03-510-3055 詢問候位。",
  },
  svp_taipei_poi_61da42f0: {
    title: "小小麥永吉店菜單必點｜市政府站麻奶明太子鮮貝烏龍麵與宵夜時間｜Savvy",
    description: "信義區永吉路30巷的小小麥（永吉店）距市政府站 4 號出口步行約 3 分鐘，招牌麻奶明太子鮮貝烏龍麵參考價 199 元，午間及晚間營業至午夜 00:00。",
    zhLead: "從捷運市政府站 4 號出口走約 3 分鐘到永吉路30巷158弄16號就是小小麥（永吉店）。招牌麻奶明太子鮮貝烏龍麵（食記參考價 199 元）奶香濃郁，晚間營業至 00:00，很適合信義區晚餐與宵夜。",
  },
  svp_taipei_poi_fa2448b6: {
    title: "林文必涼麵大直店菜單價位｜大直站雞絲涼麵、現炸雞排套餐與時間｜Savvy",
    description: "大直街38號林文必涼麵（大直站 1 號出口步行約 3 分鐘），必點中華雞絲涼麵、泰式酸辣涼麵與現炸雞排套餐，涼麵參考價 50–75 元、套餐 130–145 元，週日公休。",
    zhLead: "自 1995 年開業的林文必涼麵大直店位於大直街38號（捷運大直站 1 號出口步行約 3 分鐘）。除了中華雞絲涼麵與泰式酸辣涼麵（參考價 50–75 元），學生族群最愛點涼麵配現炸雞排套餐（130–145 元），週日公休。",
  },
  svp_taipei_poi_c4b865ce: {
    title: "四平小館菜單必點｜松江南京站炭火銅鍋酸菜白肉鍋價位與訂位電話｜Savvy",
    description: "中山區四平街45號的四平小館距捷運松江南京站 7 號出口步行約 4 分鐘，主打炭火銅鍋東北酸菜白肉鍋（小鍋參考價 980 元）。訂位電話 02-2561-1412。",
    zhLead: "四平小館位在台北市中山區四平街45號（捷運松江南京站 7 號出口步行約 4 分鐘），以傳統炭火銅鍋東北酸菜白肉鍋聞名（小鍋參考價 980 元，實際價格以現場菜單為準）。冬季與假日熱門，建議先撥 02-2561-1412 訂位。",
  },
  svp_taitung_hatt_coffee_a3fb3538: {
    title: "海特咖啡 Hatt Coffee 菜單與營業｜台東武昌街早午餐、電話與位置｜Savvy",
    description: "台東市海特咖啡（Hatt Coffee 武昌店）位於武昌街96號1樓，營業時間 09:00–18:00（早午餐最後點餐 16:00），供應早午餐輕食與手沖咖啡，電話 089-345-770。",
    zhLead: "海特咖啡武昌一店（Hatt Coffee）位在台東市武昌街96號1樓，營業時間 09:00–18:00，想吃早午餐記得在 16:00 最後點餐前抵達。假日容易客滿，出發前可撥 089-345-770 詢問現場座位。",
  },
};

/**
 * Build high-CTR localized title, meta description, and zh hero lead using strictly verified fields.
 */
export function buildLocalizedPlaceSeo({ place, city, meta, lang = "zh-Hant", facts }) {
  const resolvedFacts = facts ?? extractPlaceStructuredFacts(place);
  if (lang === "en") {
    return {
      title: meta.title,
      description: meta.description,
      zhLead: null,
    };
  }

  const locCue = formatZhLocationCue(place, city);
  const consensus = place.unbiased_consensus;
  const sources = consensus.source_count;
  const creators = consensus.creator_count;
  const localDishes = resolvedFacts.mustOrder
    .slice(0, 3)
    .map((d) => (d.local || d.en || "").trim())
    .filter(Boolean);
  const enDishes = resolvedFacts.mustOrder
    .slice(0, 3)
    .map((d) => (d.en || d.local || "").trim())
    .filter(Boolean);

  if (lang === "ja") {
    const titleBase =
      localDishes.length > 0
        ? `${meta.displayName}（${city.labelZh}）おすすめメニュー・アクセス・口コミ｜Savvy`
        : `${meta.displayName}（${city.labelZh}）店舗情報・アクセス・口コミ｜Savvy`;
    const descParts = [
      `${meta.displayName}（${locCue}）`,
      localDishes.length > 0 ? `おすすめ：${localDishes.join("・")}` : null,
      resolvedFacts.priceNote ? `予算目安：${resolvedFacts.priceNote}` : null,
      resolvedFacts.openingHours ? `営業時間：${resolvedFacts.openingHours}` : null,
      resolvedFacts.transitInfo.transit ? `アクセス：${resolvedFacts.transitInfo.transit}` : null,
      `広告なし口コミ${sources}件。`,
    ].filter(Boolean);
    return {
      title: safeTruncate(titleBase, 60, ""),
      description: trimText(descParts.join("。"), 155),
      zhLead: null,
    };
  }

  if (lang === "ko") {
    const titleBase =
      enDishes.length > 0
        ? `${meta.displayName} (${city.labelZh}) 추천 메뉴·위치·솔직 후기 | Savvy`
        : `${meta.displayName} (${city.labelZh}) 매장 정보·위치·후기 | Savvy`;
    const descParts = [
      `${meta.displayName} (${locCue})`,
      localDishes.length > 0 ? `추천 메뉴: ${localDishes.join(", ")}` : null,
      resolvedFacts.priceNote ? `가격대: ${resolvedFacts.priceNote}` : null,
      resolvedFacts.openingHours ? `영업시간: ${resolvedFacts.openingHours}` : null,
      `광고 없는 후기 ${sources}건.`,
    ].filter(Boolean);
    return {
      title: safeTruncate(titleBase, 60, ""),
      description: trimText(descParts.join(" · "), 155),
      zhLead: null,
    };
  }

  if (lang === "zh-Hant" && Object.hasOwn(placeGuidesZh, place.savvy_place_id)) {
    return placeGuidesZh[place.savvy_place_id];
  }

  // zh-Hant / zh-Hans high-CTR title & description tuned for 菜單 / 價格 / 營業時間 / 交通 queries
  const nameShort = safeTruncate(meta.displayName, 24, "");
  let title;
  if (localDishes.length > 0 && resolvedFacts.priceNote) {
    title = `${nameShort}菜單必點・${locCue}價位、交通與評價｜Savvy`;
  } else if (localDishes.length > 0) {
    title = `${nameShort}菜單必點・${locCue}營業、交通與評價｜Savvy`;
  } else if (resolvedFacts.openingHours || resolvedFacts.priceNote) {
    title = `${nameShort}・${locCue}評價、營業與交通資訊｜Savvy`;
  } else {
    title = `${nameShort}・${locCue}無業配評價與交通資訊｜Savvy`;
  }
  if (title.length > 60) {
    title = `${safeTruncate(meta.displayName, 18, "")}菜單必點・${city.labelZh}評價｜Savvy`;
  }

  const descParts = [
    `${meta.displayName}（${locCue}）`,
    localDishes.length > 0 ? `必點：${localDishes.join("、")}` : null,
    resolvedFacts.priceNote ? `價位參考：${resolvedFacts.priceNote}` : null,
    resolvedFacts.openingHours ? `營業：${resolvedFacts.openingHours}` : null,
    resolvedFacts.transitInfo.transit ? `交通：${resolvedFacts.transitInfo.transit}` : null,
    `彙整 ${sources} 則無業配公開實測（${creators} 位創作者）。`,
  ].filter(Boolean);

  const leadParts = [
    localDishes.length > 0 ? `必點推薦：${localDishes.join("、")}` : null,
    resolvedFacts.priceNote ? `參考價位：${resolvedFacts.priceNote}` : null,
    resolvedFacts.openingHours ? `營業參考：${resolvedFacts.openingHours}` : null,
  ].filter(Boolean);

  const rawZhLead = resolvedFacts.specificRecommendation
    ? `口碑亮點　${resolvedFacts.specificRecommendation}`
    : !resolvedFacts.hasGenericZhSummary && consensus.summary?.trim()
      ? consensus.summary.trim()
      : leadParts.length > 0
        ? `彙整 ${sources} 則無業配公開實測（${creators} 位創作者）：${leadParts.join("；")}。`
        : consensus.summary?.trim() || "";
  const normalizedTitle = lang === "zh-Hans" ? toZhHans(title) : normalizeZhHantPlaceCopy(title);
  const normalizedDesc =
    lang === "zh-Hans"
      ? toZhHans(trimText(descParts.join("，"), 155))
      : normalizeZhHantPlaceCopy(trimText(descParts.join("，"), 155));
  const zhLead =
    lang === "zh-Hans" ? toZhHans(rawZhLead) : normalizeZhHantPlaceCopy(rawZhLead);

  return {
    title: normalizedTitle,
    description: normalizedDesc,
    zhLead,
  };
}

function cleanEditorialHighlightsOnly(place, maxItems = 5, lang = "zh-Hant") {
  const consensus = place.unbiased_consensus;
  const isZh = lang === "zh-Hant" || lang === "zh-Hans";
  const formatZh = (str) => (lang === "zh-Hans" ? toZhHans(str) : normalizeZhHantPlaceCopy(str));

  const cleanItem = (raw) => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 160 || RAW_SOCIAL_NOISE_RE.test(trimmed)) return "";
    if (GENERIC_RECOMMENDATION_RE.test(trimmed)) return "";
    const priceMatch = trimmed.match(/^(?:參考價位|参考价位)[:：]\s*(.+)$/);
    if (priceMatch && !isMeaningfulPriceNote(priceMatch[1])) return "";
    if (isInvalidTransitClaimForPlace(trimmed, place)) return "";
    const stripped = stripHighlightPrefix(trimmed);
    if (!stripped || MISSING_FACT_NOTE_RE.test(stripped)) return "";
    return isZh ? formatZh(stripped) : stripped;
  };

  if (!isZh) {
    const en = cleanTextList(consensus?.highlights_en, maxItems, cleanItem);
    return en.length > 0 ? en : cleanTextList(consensus?.highlights, maxItems, cleanItem);
  }

  return cleanTextList(consensus?.highlights, maxItems, cleanItem);
}

export function cleanPlaceHighlights(place, maxItems = 5, lang = "zh-Hant") {
  const isZh = lang === "zh-Hant" || lang === "zh-Hans";
  const editorial = cleanEditorialHighlightsOnly(place, maxItems, lang);
  if (!isZh || editorial.length > 0) return editorial;

  const formatZh = (str) => (lang === "zh-Hans" ? toZhHans(str) : normalizeZhHantPlaceCopy(str));

  // Synthesize strictly verified Chinese factual bullets rather than leaking English highlights_en
  const facts = extractPlaceStructuredFacts(place);
  const fallback = [];
  const localDishes = facts.mustOrder
    .slice(0, 3)
    .map((d) => (d.local || "").trim())
    .filter(Boolean);
  if (localDishes.length > 0) {
    fallback.push(formatZh(`招牌必點：${localDishes.join("、")}`));
  }
  if (facts.priceNote) {
    fallback.push(formatZh(`參考價位：${facts.priceNote}`));
  }
  if (facts.openingHours) {
    fallback.push(formatZh(`營業時間：${facts.openingHours}`));
  }
  if (facts.transitInfo?.transit) {
    fallback.push(formatZh(`交通位置：${facts.transitInfo.transit}`));
  }
  return fallback.slice(0, maxItems);
}

export function cleanPlaceCaveats(place, maxItems = 5, lang = "zh-Hant") {
  const consensus = place.unbiased_consensus;
  const isZh = lang === "zh-Hant" || lang === "zh-Hans";
  const formatZh = (str) => (lang === "zh-Hans" ? toZhHans(str) : normalizeZhHantPlaceCopy(str));

  const cleanItem = (raw, total) => {
    const cleaned = raw.trim();
    if (!cleaned || RAW_SOCIAL_NOISE_RE.test(cleaned)) return "";
    if (/未驗證欄位標示為\s*unknown/.test(cleaned) && total > 1) return "";
    return isZh ? formatZh(cleaned) : cleaned;
  };

  if (!isZh) {
    const en = cleanTextList(consensus?.caveats_en, maxItems, cleanItem);
    return en.length > 0 ? en : cleanTextList(consensus?.caveats, maxItems, cleanItem);
  }

  return cleanTextList(consensus?.caveats, maxItems, cleanItem);
}

function formatPlaceHeadlineName(place) {
  const canonical = place.canonical_name.trim();
  const enName = place.localized_names?.en?.trim() || "";
  const hasDistinctEn = Boolean(enName) && enName.toLowerCase() !== canonical.toLowerCase();
  return {
    canonical,
    enName: hasDistinctEn ? enName : null,
    hasDistinctEn,
    bilingual: hasDistinctEn ? `${canonical} (${enName})` : canonical,
  };
}

export function buildPlaceMeta({ origin, place, city }) {
  const canonicalPath = `/place/${place.savvy_place_id}`;
  const canonicalUrl = `${origin}${canonicalPath}`;
  const entry = getCityRegistryEntry(place.city);
  // Strict jurisdiction authority: only CN_MAINLAND places enable China Survival Kit.
  const isMainland = place.region_jurisdiction === "CN_MAINLAND";
  const regionId = entry?.regionId ?? (isMainland ? "cn" : "tw");
  const countryCode =
    entry?.countryCode ??
    (isMainland ? "CN" : place.region_jurisdiction === "HK_MO" ? "HK" : "TW");
  const countryNameEn = entry?.countryNameEn ?? (isMainland ? "Mainland China" : "Taiwan");
  const countryNameZh = entry?.countryNameZh ?? (isMainland ? "中國大陸" : "台灣");
  const catLabel = EXPLORE_CATEGORY_LABELS[place.category] ?? EXPLORE_CATEGORY_LABELS.other;

  const names = formatPlaceHeadlineName(place);
  const consensus = place.unbiased_consensus;
  const sources = consensus.source_count;
  const creators = consensus.creator_count;
  const filtered = consensus.anti_ad_badge?.quarantined_count ?? 0;

  const fullTitle = `${names.bilingual} — ${city.labelEn} Reviews | Savvy`;
  const canonicalTitle = `${names.canonical} — ${city.labelEn} Reviews | Savvy`;
  const title =
    fullTitle.length <= 60
      ? fullTitle
      : canonicalTitle.length <= 60
        ? canonicalTitle
        : `${safeTruncate(names.canonical, Math.max(12, 42 - city.labelEn.length))} — ${city.labelEn} | Savvy`;

  const mustOrderNames = (consensus.must_order ?? [])
    .slice(0, 2)
    .map((d) => (d.en || d.local || "").trim())
    .filter(Boolean);

  const summaryBit = consensus.summary_en?.trim() || consensus.summary?.trim() || "";
  const dishBit = mustOrderNames.length > 0 ? ` Must-order: ${mustOrderNames.join(", ")}.` : "";
  const reviewCue = `${sources} ad-free review${sources === 1 ? "" : "s"} by ${creators} creator${creators === 1 ? "" : "s"}`;
  const filterBit = filtered > 0 ? ` (${filtered} ads filtered)` : "";

  const description = trimText(
    summaryBit
      ? `${names.canonical} (${city.labelEn}): ${reviewCue}${filterBit}. ${summaryBit}${dishBit}`
      : `${names.bilingual} in ${city.labelEn} (${city.labelZh}): ${reviewCue}${filterBit}.${dishBit} Verified location & watch-outs on Savvy.`,
    155,
  );

  return {
    title,
    description,
    canonicalPath,
    canonicalUrl,
    displayName: names.canonical,
    englishName: names.enName,
    hasDistinctEnglishName: names.hasDistinctEn,
    bilingualName: names.bilingual,
    categoryLabelEn: catLabel.en,
    categoryLabelZh: catLabel.zh,
    regionId,
    countryCode,
    countryNameEn,
    countryNameZh,
    isMainland,
  };
}

export function buildPlaceFaq({ place, city, meta, highlights, caveats, lang = "zh-Hant" }) {
  const consensus = place.unbiased_consensus;
  const sources = consensus.source_count;
  const creators = consensus.creator_count;
  const filtered = consensus.anti_ad_badge?.quarantined_count ?? 0;
  const structured = extractPlaceStructuredFacts(place);
  const verifiedTransit = structured.transitInfo.transit;
  const topHighlights = (Array.isArray(highlights) ? highlights : []).slice(0, 3);
  const topCaveats = (Array.isArray(caveats) ? caveats : []).slice(0, 3);
  const mustOrder = (consensus.must_order ?? []).slice(0, 4);

  if (lang === "zh-Hant" || lang === "zh-Hans") {
    const formatZh = (str) =>
      lang === "zh-Hans" ? toZhHans(str) : normalizeZhHantPlaceCopy(str);
    const zhName = meta.displayName;
    const locCue = formatZhLocationCue(place, city) || city.labelZh;
    const guideOverride = Object.hasOwn(placeGuidesZh, place.savvy_place_id)
      ? placeGuidesZh[place.savvy_place_id]
      : null;
    const zhSummary = guideOverride?.zhLead
      ? guideOverride.zhLead
      : !structured.hasGenericZhSummary && consensus.summary?.trim()
        ? normalizeZhHantPlaceCopy(consensus.summary.trim())
        : `${zhName}位於${locCue}，是 Savvy 核實收錄的${meta.categoryLabelZh}名單。`;

    const localDishes = mustOrder
      .map((d) => normalizeZhHantPlaceCopy((d.local || d.en || "").trim()))
      .filter(Boolean);
    const priceClause = structured.priceNote ? `參考價位：${structured.priceNote}。` : "";
    const hoursClause = structured.openingHours ? `目前登錄營業時間：${structured.openingHours}。` : "";

    const zhFaqs = [
      {
        question: `「${zhName}」的無業配評價如何？有哪些推薦亮點？`,
        answer: [
          zhSummary,
          `本站共彙整 ${creators} 位獨立創作者、${sources} 則無業配公開實測${filtered > 0 ? `（另已隔離 ${filtered} 則疑似業配或宣傳連結）` : ""}。`,
          topHighlights.length > 0 ? `常見好評重點包含：${topHighlights.join("；")}。` : "",
        ]
          .filter(Boolean)
          .join(""),
      },
      localDishes.length > 0
        ? {
            question: `「${zhName}」菜單必點招牌菜有哪些？價位大概多少？`,
            answer: `創作者最常點名的招牌品項包含：${localDishes.join("、")}。${priceClause}實際供應品項與最新價格請以現場菜單公告為準。`,
          }
        : {
            question: `「${zhName}」有哪些特色與消費提醒？`,
            answer:
              topHighlights.length > 0
                ? `根據無業配實測整理，重點特色包含：${topHighlights.join("；")}。${priceClause}實際菜單與價格以現場公告為準。`
                : `「${zhName}」收錄於 Savvy ${city.labelZh}無業配${meta.categoryLabelZh}地圖（共 ${sources} 則公開實測來源）。${priceClause}實際菜單與價格請以店內現場公告為準。`,
          },
      {
        question: `去「${zhName}」用餐前要注意什麼？營業時間為何？`,
        answer:
          topCaveats.length > 0
            ? `出發前建議留意：${topCaveats.join("；")}。${hoursClause}連假或尖峰時段建議先確認當日營業與候位狀況。`
            : `${hoursClause}目前尚無重大避雷回報；出發前建議先確認當日營業時段、臨時店休與尖峰排隊狀況。`,
      },
    ];

    if (meta.isMainland && place.inbound_china_kit) {
      const kit = place.inbound_china_kit;
      const taxiNote =
        kit.zh_taxi_card && kit.zh_taxi_card !== "unknown"
          ? `搭車可直接出示打車卡：「${kit.zh_taxi_card}」。`
          : "";
      const metroNote =
        kit.nearest_metro_exit && kit.nearest_metro_exit !== "unknown"
          ? `鄰近地鐵出口：${kit.nearest_metro_exit}。`
          : verifiedTransit
            ? `鄰近交通：${verifiedTransit}。`
            : "";
      const mapsNote = isSafeExternalUrl(kit.amap_map_url)
        ? "頁面內附高德地圖與 Apple 地圖一鍵導航連結。"
        : "頁面內附 Apple 地圖一鍵導航連結。";
      zhFaqs.push({
        question: `前往${city.labelZh}「${zhName}」怎麼搭車、點餐與付款？`,
        answer: `${city.labelZh}多數餐飲支援綁定海外信用卡的行動支付與掃碼點餐。${metroNote}${taxiNote}${mapsNote}`,
      });
    } else {
      const locationParts = [
        place.address ? `地址：${place.address}。` : `所在區域：${locCue}。`,
        verifiedTransit ? `交通方式：${verifiedTransit}。` : null,
        structured.phone ? `聯絡電話：${structured.phone}。` : null,
        "可直接點擊本頁「Apple 地圖導航」按鈕開啟路線指引。",
      ].filter(Boolean);
      zhFaqs.push({
        question: `「${zhName}」地址在哪裡？怎麼去最方便？`,
        answer: locationParts.join(""),
      });
    }

    return zhFaqs.map((item) => ({
      question: formatZh(item.question),
      answer: formatZh(item.answer),
    }));
  }

  const name = meta.bilingualName;
  const summaryText = consensus.summary_en?.trim() || consensus.summary?.trim() || "";
  const priceNoteBit = structured.priceNote ? ` Noted price guidance: ${structured.priceNote}.` : "";
  const hoursNoteBit = structured.openingHours ? ` Listed hours: ${structured.openingHours}.` : "";

  const faqs = [
    {
      question: `Is ${name} in ${city.labelEn} worth visiting according to ad-free reviews?`,
      answer: [
        summaryText ||
          `${name} is a verified ${meta.categoryLabelEn.toLowerCase()} spot in ${city.labelEn} (${city.labelZh}).`,
        `Savvy's consensus distills ${sources} organic post${sources === 1 ? "" : "s"} from ${creators} independent creator${creators === 1 ? "" : "s"} with zero paid ads${filtered > 0 ? ` (${filtered} suspected sponsored link${filtered === 1 ? "" : "s"} quarantined)` : ""}.`,
        topHighlights.length > 0 ? `Top highlights: ${topHighlights.join("; ")}.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    },
    mustOrder.length > 0
      ? {
          question: `What are the must-order dishes at ${name}?`,
          answer: `Frequently recommended items at ${name} include ${mustOrder
            .map((d) =>
              d.en && d.local && d.en !== d.local ? `${d.en} (${d.local})` : d.en || d.local,
            )
            .join(", ")}.${priceNoteBit} You can show the local dish name directly to staff when ordering.`,
        }
      : {
          question: `What is ${name} best known for?`,
          answer:
            topHighlights.length > 0
              ? `Independent creator reviews highlight: ${topHighlights.join("; ")}.${priceNoteBit}`
              : `${name} is indexed in Savvy's verified ${city.labelEn} (${city.labelZh}) ${meta.categoryLabelEn.toLowerCase()} catalog across ${sources} organic source${sources === 1 ? "" : "s"}.${priceNoteBit}`,
        },
    {
      question: `What should visitors watch out for before going to ${name}?`,
      answer:
        topCaveats.length > 0
          ? `Honest watch-outs noted by reviewers: ${topCaveats.join("; ")}.${hoursNoteBit}`
          : `No major caveats have been flagged yet. Verify current hours${structured.openingHours ? ` (listed: ${structured.openingHours})` : ""} and peak queue times before visiting.`,
    },
  ];

  if (meta.isMainland && place.inbound_china_kit) {
    const kit = place.inbound_china_kit;
    const kitSummary = formatChinaKitInlineSummary(kit);
    const taxiNote =
      kit.zh_taxi_card && kit.zh_taxi_card !== "unknown"
        ? ` Show drivers the Simplified Chinese taxi card: "${kit.zh_taxi_card}".`
        : "";
    const metroNote =
      kit.nearest_metro_exit && kit.nearest_metro_exit !== "unknown"
        ? ` Nearest metro exit: ${kit.nearest_metro_exit}.`
        : verifiedTransit
          ? ` Nearest transit: ${verifiedTransit}.`
          : "";
    const mapsNote = isSafeExternalUrl(kit.amap_map_url)
      ? " Direct Amap and Apple Maps links are included on this page for offline-ready navigation."
      : " A direct Apple Maps link is included on this page for navigation.";
    faqs.push({
      question: `How do foreign travelers get to, pay, and order at ${name} in ${city.labelEn}?`,
      answer: `${kitSummary ? `${kitSummary}.` : `Alipay and WeChat Pay linked to international cards are standard across ${city.labelEn}.`}${metroNote}${taxiNote}${mapsNote}`,
    });
  } else {
    const locationParts = [
      place.address ? `Address: ${place.address}.` : null,
      place.district
        ? `Area: ${place.district}, ${city.labelEn} (${city.labelZh}).`
        : `City: ${city.labelEn} (${city.labelZh}).`,
      verifiedTransit ? `Transit access: ${verifiedTransit}.` : null,
    ].filter(Boolean);
    faqs.push({
      question: `Where is ${name} located and how do I get there?`,
      answer: locationParts.join(" "),
    });
  }

  return faqs;
}

/**
 * Schema.org JSON-LD graph for `/place/[slug]`.
 * Emits category-matched Restaurant/LocalBusiness + WebPage + BreadcrumbList + FAQPage.
 * NEVER fabricates aggregateRating, ratingValue, or reviewCount.
 */
export function buildPlaceSchema({
  origin,
  place,
  city,
  meta,
  faqs,
  generatedAt,
  lang = "zh-Hant",
}) {
  const canonicalUrl = meta.canonicalUrl;
  const schemaType = schemaTypeForCategory(place.category);
  const isZh = lang === "zh-Hant" || lang === "zh-Hans";
  const schemaLang =
    lang === "zh-Hans"
      ? "zh-Hans"
      : lang === "en"
        ? "en"
        : lang === "ja"
          ? "ja"
          : lang === "ko"
            ? "ko"
            : "zh-Hant";

  const publisher = {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: "Savvy",
    url: origin,
  };

  const lat = place.canonical_wgs84?.lat;
  const lng = place.canonical_wgs84?.lng;
  const hasValidGeo =
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  const cityLocality = isZh
    ? lang === "zh-Hans"
      ? toZhHans(city.labelZh)
      : city.labelZh
    : city.labelEn;
  const streetAddress = place.address || place.district || cityLocality;
  const placeEntity = {
    "@type": schemaType,
    "@id": `${canonicalUrl}#place`,
    name: place.canonical_name,
    url: canonicalUrl,
    description: meta.description,
    address: {
      "@type": "PostalAddress",
      streetAddress,
      addressLocality: place.district ? `${place.district}, ${cityLocality}` : cityLocality,
      addressCountry: meta.countryCode,
    },
    ...(hasValidGeo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: lat,
            longitude: lng,
          },
        }
      : {}),
  };

  if (meta.hasDistinctEnglishName && meta.englishName) {
    placeEntity.alternateName = meta.englishName;
  }

  if (place.place_info?.phone) {
    placeEntity.telephone = place.place_info.phone;
  }

  const structured = extractPlaceStructuredFacts(place, generatedAt);
  const validSchemaOpeningHours = formatSchemaOpeningHours(structured.openingHours);
  if (validSchemaOpeningHours) {
    placeEntity.openingHours = validSchemaOpeningHours;
  }

  const safeCoverUrl = isSafeImageUrl(place.cover_image?.url)
    ? place.cover_image.url.startsWith("/")
      ? `${origin}${place.cover_image.url}`
      : place.cover_image.url
    : null;
  placeEntity.image = safeCoverUrl ?? `${origin}/assets/savvy-share-monochrome.png`;

  if (FOOD_SCHEMA_TYPES.has(schemaType)) {
    const regionCuisine = REGION_CUISINE_LABELS[meta.regionId] ?? "Local Cuisine";
    if (place.category === "cafe") {
      placeEntity.servesCuisine = ["Coffee", "Cafe"];
    } else if (place.category === "dessert") {
      placeEntity.servesCuisine = ["Desserts", regionCuisine];
    } else if (place.category === "bar") {
      placeEntity.servesCuisine = ["Bar", "Drinks"];
    } else if (place.category === "night_market") {
      placeEntity.servesCuisine = ["Street Food", regionCuisine];
    } else {
      placeEntity.servesCuisine = regionCuisine;
    }

    placeEntity.priceRange =
      place.category === "cafe" || place.category === "dessert" || place.category === "night_market"
        ? "$"
        : "$$";
  }

  const sameAs = [];
  if (isSafeExternalUrl(place.place_info?.website)) {
    sameAs.push(place.place_info.website);
  }
  for (const socialUrl of place.place_info?.official_socials ?? []) {
    if (isSafeExternalUrl(socialUrl) && !sameAs.includes(socialUrl)) {
      sameAs.push(socialUrl);
    }
  }
  if (sameAs.length > 0) {
    placeEntity.sameAs = sameAs;
  }

  const dateModified = place.updated_at || generatedAt || undefined;
  const exploreCrumbName = isZh
    ? lang === "zh-Hans"
      ? toZhHans("無業配創作者美食地圖")
      : "無業配創作者美食地圖"
    : "Explore Ad-Free Map";
  const cityCrumbName = isZh
    ? lang === "zh-Hans"
      ? toZhHans(`${city.labelZh}美食地圖`)
      : `${city.labelZh}美食地圖`
    : `${city.labelEn} (${city.labelZh})`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      placeEntity,
      {
        "@type": "WebPage",
        "@id": `${canonicalUrl}#webpage`,
        name: meta.title,
        description: meta.description,
        url: canonicalUrl,
        inLanguage: schemaLang,
        ...(dateModified ? { dateModified } : {}),
        publisher,
        mainEntity: { "@id": `${canonicalUrl}#place` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${origin}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: exploreCrumbName,
            item: `${origin}/explore`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: cityCrumbName,
            item: `${origin}/explore/${city.id}`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: place.canonical_name,
            item: canonicalUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${canonicalUrl}#faq`,
        url: canonicalUrl,
        inLanguage: schemaLang,
        mainEntity: faqs.map((entry) => ({
          "@type": "Question",
          name: entry.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: entry.answer,
          },
        })),
      },
    ],
  };
}

export function buildPlaceMarkdown({
  origin,
  place,
  city,
  meta,
  faqs,
  highlights,
  caveats,
  generatedAt,
  resourcesBlock = "",
}) {
  const consensus = place.unbiased_consensus;
  const mustOrder = consensus.must_order ?? [];
  const highlightList = Array.isArray(highlights) ? highlights : [];
  const caveatList = Array.isArray(caveats) ? caveats : [];
  const verifiedLinks = getVerifiedPlaceLinks(place);
  const kitSummary = meta.isMainland ? formatChinaKitInlineSummary(place.inbound_china_kit) : null;
  const safeAmapUrl =
    meta.isMainland && isSafeExternalUrl(place.inbound_china_kit?.amap_map_url)
      ? place.inbound_china_kit.amap_map_url
      : null;

  const lat = place.canonical_wgs84?.lat;
  const lng = place.canonical_wgs84?.lng;
  const hasValidGeo =
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  const structured = extractPlaceStructuredFacts(place, generatedAt);
  const verifiedTransit = structured.transitInfo.transit;

  const facts = [
    `- City: [${city.labelEn} (${city.labelZh})](${origin}/explore/${city.id})`,
    `- Category: ${meta.categoryLabelEn} (${meta.categoryLabelZh})`,
    place.district ? `- District: ${place.district}` : null,
    place.address ? `- Address: ${place.address}` : null,
    verifiedTransit ? `- Transit access: ${verifiedTransit}` : null,
    structured.transitInfo.metroSlug
      ? `- Nearby Taipei MRT Food Guide: [${structured.transitInfo.metroStation?.nameZh ?? structured.transitInfo.metroSlug}](${origin}/en/metro/${structured.transitInfo.metroSlug})`
      : null,
    structured.openingHours ? `- Opening hours: ${structured.openingHours}` : null,
    structured.priceNote ? `- Price guidance: ${structured.priceNote}` : null,
    structured.phone ? `- Phone: ${structured.phone}` : null,
    hasValidGeo ? `- Coordinates (WGS-84): ${lat}, ${lng}` : null,
  ].filter(Boolean);

  const updatedDate = (place.updated_at || generatedAt || "").slice(0, 10);

  const lines = [
    `# ${meta.bilingualName} — ${city.labelEn} (${city.labelZh}) | Savvy`,
    meta.description,
    [
      `Canonical: ${meta.canonicalUrl}`,
      `Ad-free sources: ${consensus.source_count}`,
      `Independent creators: ${consensus.creator_count}`,
      `Suspected ads filtered: ${consensus.anti_ad_badge?.quarantined_count ?? 0}`,
      updatedDate ? `Updated: ${updatedDate}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    `Browse more: [${city.labelEn} (${city.labelZh}) Ad-Free City Guide](${origin}/explore/${city.id}) · [All Verified Cities](${origin}/explore)`,
    "## Zero-Paid-Ads Consensus",
    consensus.summary_en?.trim() || null,
    consensus.summary?.trim() && consensus.summary.trim() !== consensus.summary_en?.trim()
      ? consensus.summary.trim()
      : null,
    "## Location & Practical Info",
    facts.join("\n"),
    mustOrder.length > 0
      ? `## Must-Order Dishes (Point & Order)\n\n${mustOrder
          .map((d) =>
            d.en && d.local && d.en !== d.local
              ? `- **${d.en}** (${d.local})`
              : `- **${d.local || d.en}**`,
          )
          .join("\n")}`
      : null,
    highlightList.length > 0
      ? `## Highlights\n\n${highlightList.map((h) => `- ${h}`).join("\n")}`
      : null,
    caveatList.length > 0
      ? `## Honest Watch-Outs\n\n${caveatList.map((c) => `- ${c}`).join("\n")}`
      : null,
    meta.isMainland && place.inbound_china_kit
      ? [
          "## Mainland China Survival Kit",
          place.inbound_china_kit.zh_taxi_card &&
          place.inbound_china_kit.zh_taxi_card !== "unknown"
            ? `- Taxi card (zh-Hans): ${place.inbound_china_kit.zh_taxi_card}`
            : null,
          place.inbound_china_kit.nearest_metro_exit &&
          place.inbound_china_kit.nearest_metro_exit !== "unknown"
            ? `- Nearest metro exit: ${place.inbound_china_kit.nearest_metro_exit}`
            : null,
          kitSummary ? `- Practical info: ${kitSummary}` : null,
          safeAmapUrl ? `- [Open in Amap (高德地圖)](${safeAmapUrl})` : null,
        ]
          .filter(Boolean)
          .join("\n")
      : null,
    verifiedLinks.length > 0
      ? `## Verifiable Creator Sources (${verifiedLinks.length})\n\n${verifiedLinks
          .slice(0, 12)
          .map((link) => {
            const quote = trimText(link.evidence_quote || "", 180);
            const href = resolvePublicSourceHref(
              link.canonical_url,
              link.savvy_place_id || place.savvy_place_id,
              place.savvy_place_id,
            );
            const label = href
              ? `[${link.creator_handle} (${link.platform})](${href})`
              : `${link.creator_handle} (${link.platform})`;
            return `- ${label}${quote ? ` — ${quote}` : ""}`;
          })
          .join("\n")}`
      : null,
    "## Frequently Asked Questions",
    ...faqs.map((faq) => `### ${faq.question}\n\n${faq.answer}`),
    resourcesBlock,
  ].filter(Boolean);

  return lines.join("\n\n") + "\n";
}
