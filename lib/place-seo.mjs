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

export const PLACE_STATIC_LIMIT = 180;
export const PLACE_SLUG_RE = /^[A-Za-z0-9_-]{1,120}$/;

/**
 * Places with search traffic or a manually sourced guide may stay indexable
 * even if a place currently has a single verified creator.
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
]);

export const GSC_INDEXABLE_PLACE_WHITELIST = new Set([
  ...existingSearchWinners,
  "svp_taipei_poi_7aad8729", // 益全便當
  "svp_pingtung_poi_fdab8a87", // 林森路小叮噹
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
  /^\d+\s*(?:likes?|comments?|replies?|views?)\b|座標已對齊|已透過\s*Overture|未驗證欄位標示為\s*unknown|View all \d+|#\S+\s+#\S+|\b\d+(?:\.\d+)?K?\s*(?:Replies|Views|Likes)\b/i;

const BOILERPLATE_CAVEAT_RE =
  /未驗證欄位標示為\s*unknown|實際公休日與價位請以現場公告為準|should be verified on-site/i;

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

/**
 * Store-Review Substance indexation & sitemap gate for `/place/[slug]`.
 *
 * Focuses strictly on verified store-review value (never creator/author profiles):
 * - Allows verified exceptions to the review counts via `GSC_INDEXABLE_PLACE_WHITELIST`.
 * - Except for existing search winners, requires address, valid WGS-84 coordinates and city.
 * - Indexes either:
 *   (A) Multi-review store consensus (`source_count >= 2`) backed by concrete
 *       dishes, real highlights, or non-boilerplate watch-outs + summary, OR
 *   (B) Rich single-review store pages with 2+ concrete must-order dishes,
 *       2+ real highlights, 1+ non-boilerplate watch-out, and an 80+ char
 *       English review summary.
 * Thin boilerplate stubs stay live HTTP 200 with `noindex, follow` so they
 * never starve core travel & metro food hubs of crawl budget.
 */
export function isVerifiedPlaceIndexable(place) {
  if (!isVerifiedPlaceEligible(place)) return false;
  if (existingSearchWinners.has(place.savvy_place_id)) return true;

  const address = typeof place.address === "string" ? place.address.trim() : "";
  if (address.length < 4) return false;
  if (!hasValidPlaceGeo(place)) return false;
  if (typeof place.city !== "string" || !place.city.trim()) return false;
  if (GSC_INDEXABLE_PLACE_WHITELIST.has(place.savvy_place_id)) return true;

  const consensus = place.unbiased_consensus;
  const summaryEn = typeof consensus.summary_en === "string" ? consensus.summary_en.trim() : "";
  const summaryZh = typeof consensus.summary === "string" ? consensus.summary.trim() : "";
  const dishCount = Array.isArray(consensus.must_order)
    ? consensus.must_order.filter(
        (d) => d && (typeof d.en === "string" ? d.en.trim() : typeof d.local === "string" ? d.local.trim() : ""),
      ).length
    : 0;
  const highlightCount = cleanPlaceHighlights(place, 5).length;
  const realCaveatCount = cleanPlaceCaveats(place, 5).filter(
    (item) => !BOILERPLATE_CAVEAT_RE.test(item),
  ).length;
  const reviewCount = Number.isFinite(consensus.source_count) ? consensus.source_count : 0;

  if (
    reviewCount >= 2 &&
    (dishCount >= 1 || highlightCount >= 2 || realCaveatCount >= 1) &&
    (summaryEn.length >= 60 || summaryZh.length >= 40)
  ) {
    return true;
  }

  return (
    dishCount >= 2 &&
    highlightCount >= 2 &&
    realCaveatCount >= 1 &&
    summaryEn.length >= 80
  );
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

const GENERIC_RECOMMENDATION_RE = /在地實訪地標|在地實訪推薦|在地实访地标|在地实访推荐/;
const GENERIC_ZH_SUMMARY_RE = /^根據\s*\d+\s*則無業配公開實測整理\s+/;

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

  let openingHours =
    typeof place?.place_info?.opening_hours === "string" && place.place_info.opening_hours.trim()
      ? place.place_info.opening_hours.trim()
      : null;
  if (!openingHours) {
    for (const link of verifiedLinks) {
      const note = link?.extracted_facts?.hours_note;
      if (typeof note === "string") {
        const cleaned = note.trim();
        if (cleaned && cleaned.toLowerCase() !== "unknown") {
          openingHours = cleaned;
          break;
        }
      }
    }
  }

  let priceNote = null;
  for (const link of verifiedLinks) {
    const note = link?.extracted_facts?.price_note;
    if (typeof note === "string") {
      const cleaned = note.trim();
      if (cleaned && cleaned.toLowerCase() !== "unknown") {
        priceNote = cleaned;
        break;
      }
    }
  }
  if (!priceNote && Array.isArray(place?.unbiased_consensus?.highlights)) {
    for (const raw of place.unbiased_consensus.highlights) {
      if (typeof raw !== "string") continue;
      const m = raw.trim().match(/^(?:參考價位|参考价位)[:：]\s*(.+)$/);
      if (m && m[1].trim() && m[1].trim().toLowerCase() !== "unknown") {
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
            !GENERIC_RECOMMENDATION_RE.test(item),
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

  const zhLead = resolvedFacts.specificRecommendation
    ? `口碑亮點　${resolvedFacts.specificRecommendation}`
    : !resolvedFacts.hasGenericZhSummary && consensus.summary?.trim()
      ? consensus.summary.trim()
      : leadParts.length > 0
        ? `彙整 ${sources} 則無業配公開實測（${creators} 位創作者）：${leadParts.join("；")}。`
        : consensus.summary?.trim() || consensus.summary_en?.trim() || "";

  return {
    title,
    description: trimText(descParts.join("，"), 155),
    zhLead,
  };
}

export function cleanPlaceHighlights(place, maxItems = 5) {
  const consensus = place.unbiased_consensus;
  const cleanItem = (raw) => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 160 || RAW_SOCIAL_NOISE_RE.test(trimmed)) return "";
    if (isInvalidTransitClaimForPlace(trimmed, place)) return "";
    return stripHighlightPrefix(trimmed);
  };
  const en = cleanTextList(consensus?.highlights_en, maxItems, cleanItem);
  return en.length > 0 ? en : cleanTextList(consensus?.highlights, maxItems, cleanItem);
}

export function cleanPlaceCaveats(place, maxItems = 5) {
  const consensus = place.unbiased_consensus;
  const cleanItem = (raw, total) => {
    const cleaned = raw.trim();
    if (!cleaned) return "";
    if (/未驗證欄位標示為\s*unknown/.test(cleaned) && total > 1) return "";
    return cleaned;
  };
  const en = cleanTextList(consensus?.caveats_en, maxItems, cleanItem);
  return en.length > 0 ? en : cleanTextList(consensus?.caveats, maxItems, cleanItem);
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

export function buildPlaceFaq({ place, city, meta, highlights, caveats }) {
  const consensus = place.unbiased_consensus;
  const sources = consensus.source_count;
  const creators = consensus.creator_count;
  const filtered = consensus.anti_ad_badge?.quarantined_count ?? 0;
  const name = meta.bilingualName;
  const structured = extractPlaceStructuredFacts(place);
  const verifiedTransit = structured.transitInfo.transit;

  const summaryText = consensus.summary_en?.trim() || consensus.summary?.trim() || "";
  const topHighlights = (Array.isArray(highlights) ? highlights : []).slice(0, 3);
  const topCaveats = (Array.isArray(caveats) ? caveats : []).slice(0, 3);
  const mustOrder = (consensus.must_order ?? []).slice(0, 4);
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
      Number.isFinite(place.canonical_wgs84?.lat) &&
      Number.isFinite(place.canonical_wgs84?.lng) &&
      place.canonical_wgs84.lat >= -90 &&
      place.canonical_wgs84.lat <= 90 &&
      place.canonical_wgs84.lng >= -180 &&
      place.canonical_wgs84.lng <= 180
        ? `Verified WGS-84 coordinates: ${place.canonical_wgs84.lat}, ${place.canonical_wgs84.lng}.`
        : null,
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
export function buildPlaceSchema({ origin, place, city, meta, faqs, generatedAt }) {
  const canonicalUrl = meta.canonicalUrl;
  const schemaType = schemaTypeForCategory(place.category);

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

  const streetAddress = place.address || place.district || city.labelEn;
  const placeEntity = {
    "@type": schemaType,
    "@id": `${canonicalUrl}#place`,
    name: place.canonical_name,
    url: canonicalUrl,
    description: meta.description,
    address: {
      "@type": "PostalAddress",
      streetAddress,
      addressLocality: place.district ? `${place.district}, ${city.labelEn}` : city.labelEn,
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
  if (structured.openingHours) {
    placeEntity.openingHours = structured.openingHours;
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
        inLanguage: ["en", "zh-Hant"],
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
            name: "Explore Ad-Free Map (無業配創作者地圖)",
            item: `${origin}/explore`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `${city.labelEn} (${city.labelZh})`,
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
        inLanguage: ["en", "zh-Hant"],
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
