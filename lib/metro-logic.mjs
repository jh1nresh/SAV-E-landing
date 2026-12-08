/** Shared date / price rules. No private field names. Browser and Node. */

export function taipeiDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function daysBetween(fromYmd, toYmd) {
  const a = Date.parse(`${fromYmd}T00:00:00+08:00`);
  const b = Date.parse(`${toYmd}T00:00:00+08:00`);
  return Math.round((b - a) / 86400000);
}

/** NEW means strictly fewer than 7 Asia/Taipei days after addedAt. Day 6 = NEW, day 7 and 8 = not NEW. */
export function isNewDate(addedAt, todayYmd) {
  if (!addedAt) return false;
  const age = daysBetween(addedAt, todayYmd);
  return age >= 0 && age < 7;
}

// Asia/Taipei calendar dates; eligibility and display duration are separate rules.
export const NEW_FLOW_START = "2026-10-27";
export const MAX_POST_TO_LIVE_DAYS = 3;

export function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isFresh(store) {
  if (store?.kind !== "post" || store.backfill === true || !isCalendarDate(store.addedAt)) return false;
  const posts = store.sourcePosts;
  if (!Array.isArray(posts) || !posts.length || posts.some((p) => !isCalendarDate(p?.date))) return false;
  const postDate = posts.map((p) => p.date).sort().at(-1);
  const delay = daysBetween(postDate, store.addedAt);
  return postDate >= NEW_FLOW_START && delay >= 0 && delay <= MAX_POST_TO_LIVE_DAYS;
}

export function isNewStore(store, todayYmd) {
  return isFresh(store) && isCalendarDate(todayYmd) && isNewDate(store.addedAt, todayYmd);
}

export function stationIsNew(stores, todayYmd) {
  return stores.some((s) => isNewStore(s, todayYmd));
}

export function formatMd(ymd) {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return "";
  return `${m}/${d}`;
}

/** DESIGN copy. One constant so the pending-price line is easy to change. */
export const PRICE_PENDING_LABEL = "價格待查";

/** 示意 unless verified === true AND priceCheckedAt is a non-empty date. */
export function priceIsEstimate(store) {
  if (store.pricePending) return false;
  return store.verified !== true || !store.priceCheckedAt;
}

export function priceIsPending(store) {
  return store.pricePending === true || store.priceNT == null;
}

export function resolveClock(search, now = new Date()) {
  const raw = search instanceof URLSearchParams ? search.get("clock") : search;
  if (raw && isCalendarDate(raw)) return raw;
  return taipeiDate(now);
}

/**
 * Per-entry provenance. "example" = illustrative sample entry; "post" = an entry grown from a
 * real founder post. Anything that is not exactly "post" is treated as example (fail-safe: labelled).
 */
export const STORE_KINDS = ["example", "post"];

export function isExampleStore(store) {
  return !store || store.kind !== "post";
}

/**
 * Map-level stamp (DESIGN P0-10). All strings for the stamp and the "n 間" counts live here so a copy change is one line.
 *  - every entry is an example   -> "範例資料 · 示意" (full stamp)
 *  - mixed (post + example)      -> "部分為範例" (smaller secondary stamp)
 *  - every entry is a post / none -> no stamp
 * Copy is zh-TW by default; `lang: "en"` returns the English equivalent (the live map is zh-Hant only today).
 */
export const EXAMPLE_STAMP_NOTE = "範例資料 · 示意";
export const EXAMPLE_STAMP_NOTE_EN = "Example data · illustrative";
export const PARTIAL_STAMP_NOTE = "部分為範例";
export const PARTIAL_STAMP_NOTE_EN = "Some examples";

const EXAMPLE_STAMP_NOTES = {
  "zh-Hant": EXAMPLE_STAMP_NOTE,
  "zh-Hans": "示例数据 · 示意",
  en: EXAMPLE_STAMP_NOTE_EN,
  ja: "サンプルデータ・参考例",
  ko: "예시 데이터 · 참고용",
};

const PARTIAL_STAMP_NOTES = {
  "zh-Hant": PARTIAL_STAMP_NOTE,
  "zh-Hans": "部分为示例",
  en: PARTIAL_STAMP_NOTE_EN,
  ja: "一部サンプル含む",
  ko: "일부 예시 포함",
};

function normMetroLang(lang) {
  if (lang === "en" || lang === "zh-Hans" || lang === "ja" || lang === "ko") return lang;
  return "zh-Hant";
}

/** "example" | "partial" | "none". Unknown kinds count as example (fail-safe). */
export function stampLevel(stores) {
  if (!stores || stores.length === 0) return "none";
  const examples = stores.filter(isExampleStore).length;
  if (examples === 0) return "none";
  return examples === stores.length ? "example" : "partial";
}

export function stampNote(stores, lang = "zh") {
  const level = stampLevel(stores);
  const resolved = normMetroLang(lang);
  if (level === "example") return EXAMPLE_STAMP_NOTES[resolved];
  if (level === "partial") return PARTIAL_STAMP_NOTES[resolved];
  return "";
}

/** Plain "n 間" / "n places" (no provenance split). */
export function countShort(n, lang = "zh") {
  const resolved = normMetroLang(lang);
  if (resolved === "en") return `${n} ${n === 1 ? "place" : "places"}`;
  if (resolved === "zh-Hans") return `${n} 家`;
  if (resolved === "ja") return `${n}件`;
  if (resolved === "ko") return `${n}곳`;
  return `${n} 間`;
}

/**
 * "n 間" count for a set of entries. The two provenances are never added into one bare number when mixed:
 *  mixed -> "n 間（x 間來自貼文、y 間為範例）" / "n places (x from posts, y examples)".
 * All example, all post, or empty -> plain "n 間" / "n places".
 */
export function countLabel(stores, lang = "zh") {
  const n = stores.length;
  const y = stores.filter(isExampleStore).length;
  const x = n - y;
  if (x === 0 || y === 0) return countShort(n, lang);
  const resolved = normMetroLang(lang);
  if (resolved === "en") return `${n} places (${x} from posts, ${y} examples)`;
  if (resolved === "zh-Hans") return `${n} 家（${x} 家来自贴文、${y} 家为示例）`;
  if (resolved === "ja") return `${n}件（投稿 ${x}件・サンプル ${y}件）`;
  if (resolved === "ko") return `${n}곳 (게시물 ${x}곳 · 예시 ${y}곳)`;
  return `${n} 間（${x} 間來自貼文、${y} 間為範例）`;
}

/** Compact provenance split for the map pin's narrow badge. */
export function countBadge(stores) {
  const examples = stores.filter(isExampleStore).length;
  const posts = stores.length - examples;
  return examples && posts ? `${posts} 貼文 · ${examples} 範例` : countShort(stores.length);
}

/** Count eligible, non-backfill posts within seven days of go-live. */
export function weekNewCount(stores, todayYmd) {
  return stores.filter((s) => isNewStore(s, todayYmd)).length;
}

const FOOT_IMAGE_NOTE = "菜圖為 AI 示意，非店家實拍。";
const FOOT_EXAMPLE_PRICE_NOTE = "價格為示意。";
const ALT_SUFFIX = "（AI 示意圖）";

/** imageAi === false (public, derived at build from the internal image source) marks a founder/licensed photo. Absent = AI. */
/** Card footer for one entry. Example: image + price disclosure (unchanged copy). Post: image note only, price is shown as 價格待查. */
export function footNote(store) {
  if (store.article) return FOOD_DISCLAIMER;
  const image = isExampleStore(store) || (store.image && store.imageAi !== false) ? FOOT_IMAGE_NOTE : "";
  return image + (isExampleStore(store) ? FOOT_EXAMPLE_PRICE_NOTE : "價格、營業時間可能調整，出發前再確認。");
}

export function imageAlt(store) {
  if (store.article) return store.dish || store.name;
  return `${store.dish || store.name}${isExampleStore(store) || store.imageAi !== false ? ALT_SUFFIX : ""}`;
}

export const FOOD_DISCLAIMER = '營業時間、價格可能調整，出發前再確認';
export const FOOD_DISCLAIMER_EN = 'Hours and prices may change — double-check before you go.';
export const FOOD_DISCLAIMER_BY_LANG = {
  'zh-Hant': FOOD_DISCLAIMER,
  'zh-Hans': '营业时间与价格可能调整，出发前请再次确认。',
  en: FOOD_DISCLAIMER_EN,
  ja: '営業時間や価格は変更になる場合があります。お出かけ前に最新情報をご確認ください。',
  ko: '영업시간과 가격은 변동될 수 있으니 방문 전 다시 확인해 주세요.',
};
export const PRICE_PENDING = '價格待確認';
const present = (value) => typeof value === 'string' && value.trim() !== '';
export function foodShopRows(shop, city = 'taipei') {
  const shanghai = city === 'shanghai';
  return [['推薦菜', shop.dish], [shanghai ? '價格（人民幣）' : '價格', present(shop.price) ? shop.price : shanghai ? null : PRICE_PENDING], ['價格出處', shop.price_source],
    ['地址', shop.address], ['出口／步行', shop.exit_walk], ['營業時間', shop.hours]]
    .filter(([, value]) => typeof value === 'string' && value.trim());
}
