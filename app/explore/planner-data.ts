import type { SiteLang } from "../site";

export const PLANNER_STORAGE_KEY = "savvy.workspace.trips.v1";
export const PLANNER_CUSTOM_PLACES_KEY = "savvy.workspace.custom-places.v1";

export type CurrencyCode = "TWD" | "CNY" | "USD" | "JPY";

export const PLANNER_CURRENCIES: readonly CurrencyCode[] = ["TWD", "CNY", "USD", "JPY"];

// ExchangeRate-API TWD snapshot, 2026-11-24 UTC. Keep the displayed date with the rates.
export const PLANNER_FX_DATE = "2026/11/24";
export const PLANNER_FX_RATES: Readonly<Record<CurrencyCode, number>> = Object.freeze({
  TWD: 1,
  CNY: 0.2026,
  USD: 0.030437,
  JPY: 4.829894,
});

export const MAX_TRIP_TITLE_LEN = 80;
export const MAX_TRIP_CITY_LEN = 40;
export const MAX_STOP_NOTE_LEN = 140;
export const MAX_DAYS_PER_TRIP = 30;
export const MAX_STOPS_PER_DAY = 50;
export const MAX_FX_AMOUNT = 1_000_000_000;

const BANNED_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "tostring",
  "valueof",
  "hasownproperty",
]);

export function isSafePlannerKey(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128) return false;
  return !BANNED_KEYS.has(trimmed.toLowerCase());
}

function truncateUtf16Safe(str: string, maxLen: number): string {
  if (maxLen <= 0) return "";
  if (str.length <= maxLen) return str;
  let end = maxLen;
  const lastCode = str.charCodeAt(end - 1);
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    end -= 1;
  }
  return str.slice(0, end);
}

export function sanitizePlannerText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  return truncateUtf16Safe(cleaned, maxLen).trim();
}

function sanitizeLiveNote(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, " ");
  return truncateUtf16Safe(cleaned, maxLen);
}

export function sanitizePlannerUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return undefined;
  // Allow root-relative paths (reject protocol-relative "//evil.com", backslashes "/\evil", or control chars)
  if (trimmed.startsWith("/")) {
    return trimmed.startsWith("//") ||
      trimmed.includes("\\") ||
      /[\u0000-\u001F\u007F]/.test(trimmed)
      ? undefined
      : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export type PlannerHashAction =
  | { kind: "app" }
  | { kind: "trips" }
  | { kind: "new-trip" }
  | { kind: "trip"; tripId: string };

export function parsePlannerHashRoute(rawHash: string): PlannerHashAction | null {
  if (typeof rawHash !== "string" || !rawHash) return null;
  const cleaned = rawHash.replace(/^#/, "").split("?")[0]?.trim() ?? "";
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (lower === "app") return { kind: "app" };
  if (lower === "planner" || lower === "trips") return { kind: "trips" };
  if (lower === "new-trip") return { kind: "new-trip" };
  if (lower.startsWith("trip/")) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(cleaned.slice(5));
    } catch {
      return null;
    }
    if (!isSafePlannerKey(decoded)) return null;
    return { kind: "trip", tripId: decoded.trim() };
  }
  return null;
}

function normalizeRedirectLang(raw: string | null): string | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase().replaceAll("_", "-");
  if (!lower) return null;
  if (lower === "zh-hant" || lower === "zh-tw" || lower === "zh-hk" || lower === "zh-mo") {
    return "zh-Hant";
  }
  if (lower === "zh-hans" || lower === "zh-cn" || lower === "zh-sg") return "zh-Hans";
  if (lower === "en" || lower.startsWith("en-")) return "en";
  if (lower === "ja" || lower === "jp" || lower.startsWith("ja-")) return "ja";
  if (lower === "ko" || lower === "kr" || lower.startsWith("ko-")) return "ko";
  return null;
}

export function buildAppRedirectUrl(rawSearch: string): string {
  try {
    const params = new URLSearchParams(rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch);
    const normalized = normalizeRedirectLang(params.get("lang"));
    if (normalized && normalized !== "zh-Hant") {
      return `/app?lang=${encodeURIComponent(normalized)}`;
    }
  } catch {
    /* ignore malformed query strings */
  }
  return "/app";
}

export type ExploreTabResolution =
  | { kind: "redirect"; to: string }
  | { kind: "tab"; tab: "discover" | "planner"; hashRoute: Exclude<PlannerHashAction, { kind: "app" }> | null };

export function resolveExploreTabState(search: string, hash: string): ExploreTabResolution {
  const hashAction = parsePlannerHashRoute(hash);
  if (hashAction?.kind === "app") {
    return { kind: "redirect", to: buildAppRedirectUrl(search) };
  }
  let tabParam = "";
  try {
    const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    tabParam = params.get("tab")?.trim().toLowerCase() ?? "";
  } catch {
    /* ignore */
  }
  if (tabParam === "planner" || hashAction !== null) {
    return { kind: "tab", tab: "planner", hashRoute: hashAction };
  }
  return { kind: "tab", tab: "discover", hashRoute: null };
}

export function convertCurrency(
  amountRaw: string,
  from: CurrencyCode,
  to: CurrencyCode,
): string {
  const fromRate = Object.hasOwn(PLANNER_FX_RATES, from) ? PLANNER_FX_RATES[from] : null;
  const toRate = Object.hasOwn(PLANNER_FX_RATES, to) ? PLANNER_FX_RATES[to] : null;
  if (!fromRate || !toRate) return "0.00";
  const parsed = Number.parseFloat(amountRaw);
  const safeAmount =
    Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, MAX_FX_AMOUNT) : 0;
  const converted = (safeAmount / fromRate) * toRate;
  const digits = to === "JPY" ? 0 : 2;
  return converted.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export interface PlannerClockZone {
  id: string;
  timeZone: string;
  label: Record<SiteLang, string>;
  offset: Record<SiteLang, string>;
}

export const PLANNER_CLOCK_ZONES: readonly PlannerClockZone[] = [
  {
    id: "shanghai",
    timeZone: "Asia/Shanghai",
    label: {
      "zh-Hant": "上海",
      "zh-Hans": "上海",
      en: "Shanghai",
      ja: "上海",
      ko: "상하이",
    },
    offset: {
      "zh-Hant": "UTC+8",
      "zh-Hans": "UTC+8",
      en: "UTC+8",
      ja: "UTC+8",
      ko: "UTC+8",
    },
  },
  {
    id: "tokyo",
    timeZone: "Asia/Tokyo",
    label: {
      "zh-Hant": "東京",
      "zh-Hans": "东京",
      en: "Tokyo",
      ja: "東京",
      ko: "도쿄",
    },
    offset: {
      "zh-Hant": "UTC+9",
      "zh-Hans": "UTC+9",
      en: "UTC+9",
      ja: "UTC+9",
      ko: "UTC+9",
    },
  },
  {
    id: "new-york",
    timeZone: "America/New_York",
    label: {
      "zh-Hant": "紐約",
      "zh-Hans": "纽约",
      en: "New York",
      ja: "ニューヨーク",
      ko: "뉴욕",
    },
    offset: {
      "zh-Hant": "美東時間",
      "zh-Hans": "美东时间",
      en: "US Eastern",
      ja: "米国東部",
      ko: "미국 동부",
    },
  },
];

export interface PlannerPlace {
  id: string;
  name: string;
  nameEn?: string;
  city: string;
  cityEn?: string;
  note: string;
  address?: string;
  image?: string;
  guideUrl?: string;
  guideTitle?: string;
}

export interface PlannerTrip {
  id: string;
  title: string;
  city: string;
  image?: string | null;
  days: string[][];
  notes?: Record<string, string>;
}

const POCKET_CITY_SCENES: ReadonlyMap<string, string> = new Map([
  ["上海", "Shanghai"],
  ["shanghai", "Shanghai"],
  ["台北", "Taipei"],
  ["taipei", "Taipei"],
  ["東京", "Tokyo"],
  ["东京", "Tokyo"],
  ["tokyo", "Tokyo"],
  ["北京", "Beijing"],
  ["beijing", "Beijing"],
  ["京都", "Kyoto"],
  ["kyoto", "Kyoto"],
  ["重慶", "Chongqing"],
  ["重庆", "Chongqing"],
  ["chongqing", "Chongqing"],
  ["首爾", "Seoul"],
  ["首尔", "Seoul"],
  ["seoul", "Seoul"],
  ["洛杉磯", "Los-Angeles"],
  ["洛杉矶", "Los-Angeles"],
  ["los angeles", "Los-Angeles"],
  ["紐約", "New-York"],
  ["纽约", "New-York"],
  ["new york", "New-York"],
]);

interface LandmarkCover {
  keys: readonly string[];
  src: string;
  alt: string;
  objectPosition: string;
}

const LANDMARK_COVERS: readonly LandmarkCover[] = [
  {
    keys: ["上海", "shanghai"],
    src: "/trips/news-assets/discovery-motion-shanghai.webp",
    alt: "Shanghai skyline",
    objectPosition: "40% 8%",
  },
  {
    keys: ["台北", "taipei"],
    src: "/trips/news-assets/discovery-live-taipei.webp",
    alt: "Taipei skyline",
    objectPosition: "49% 0%",
  },
  {
    keys: ["北京", "beijing"],
    src: "/trips/news-assets/discovery-yonghe-clear.webp",
    alt: "Beijing Yonghe Temple",
    objectPosition: "50% 20%",
  },
  {
    keys: ["東京", "东京", "tokyo"],
    src: "/trips/news-assets/discovery-live-tokyo.webp",
    alt: "Tokyo Tower",
    objectPosition: "38% 10%",
  },
  {
    keys: ["重慶", "重庆", "chongqing"],
    src: "/trips/news-assets/discovery-live-chongqing.webp",
    alt: "Chongqing bridge",
    objectPosition: "50% 45%",
  },
  {
    keys: ["首爾", "首尔", "seoul"],
    src: "/assets/editorial/city-seoul.webp",
    alt: "Seoul dining",
    objectPosition: "50% 50%",
  },
  {
    keys: ["洛杉磯", "洛杉矶", "los angeles"],
    src: "/trips/news-assets/discovery-hollywood-clear.webp",
    alt: "Los Angeles",
    objectPosition: "50% 36%",
  },
  {
    keys: ["紐約", "纽约", "new york"],
    src: "/trips/news-assets/discovery-live-new-york.webp",
    alt: "New York",
    objectPosition: "48% 12%",
  },
];

function normalizeCityKey(city: string): string {
  return city.trim().replaceAll("臺", "台").replace(/市$/, "").toLowerCase();
}

const POCKET_CITY_STILLS = new Set(["Shanghai", "Taipei"]);

export function resolvePocketCityScene(city: string): string | null {
  const normalized = normalizeCityKey(city);
  return normalized ? (POCKET_CITY_SCENES.get(normalized) ?? null) : null;
}

export function resolvePocketCityPreview(
  trip: PlannerTrip,
  scene: string,
): { htmlHref: string; previewImg: string } {
  return {
    htmlHref: `/trips/pocket-city/${scene}/index.html`,
    previewImg: POCKET_CITY_STILLS.has(scene)
      ? `/trips/pocket-city/${scene}/still.png`
      : resolveTripCover(trip).src,
  };
}

export function resolveTripCover(trip: PlannerTrip): {
  src: string;
  alt: string;
  objectPosition: string;
} {
  const normalized = normalizeCityKey(trip.city);
  const match = LANDMARK_COVERS.find((item) => item.keys.includes(normalized));
  if (match) {
    return {
      src: match.src,
      alt: match.alt,
      objectPosition: match.objectPosition,
    };
  }
  const safeImg = sanitizePlannerUrl(trip.image);
  if (safeImg) {
    return { src: safeImg, alt: trip.title, objectPosition: "50% 40%" };
  }
  return {
    src: "/assets/editorial/city-taipei.webp",
    alt: trip.title,
    objectPosition: "50% 50%",
  };
}

export const SHANGHAI_STREET_PINS: Readonly<
  Record<string, { x: number; y: number; tx: number; ty: number; label: string; kind: "walk" | "food" }>
> = Object.freeze({
  wukang: { x: 71.55, y: 524.42, tx: 96, ty: 548, label: "武康大樓", kind: "walk" },
  anfu: { x: 110.95, y: 295.95, tx: 139, ty: 279, label: "安福路口", kind: "walk" },
  "lan-xin": { x: 557.22, y: 67.83, tx: 463, ty: 46, label: "蘭心", kind: "food" },
  chun: { x: 560.14, y: 68.66, tx: 595, ty: 104, label: "春餐廳", kind: "food" },
});

export const PLANNER_SEED_PLACES: readonly PlannerPlace[] = [
  {
    id: "wukang",
    name: "武康大樓・武康路",
    nameEn: "Wukang Mansion & Wukang Rd",
    city: "上海",
    cityEn: "Shanghai",
    note: "梧桐老洋房散步起點",
    address: "上海市徐匯區淮海中路1850號",
    image: "/trips/news-assets/wukang-mansion.webp",
    guideUrl: "/zh-tw/travel/shanghai-wukang-walk#walk-1",
    guideTitle: "上海慢慢走：街道散步指南",
  },
  {
    id: "anfu",
    name: "安福路",
    nameEn: "Anfu Road",
    city: "上海",
    cityEn: "Shanghai",
    note: "獨立咖啡、麵包坊與街區選物",
    address: "上海市徐匯區安福路",
    image: "/trips/news-assets/wukang-wide.webp",
    guideUrl: "/zh-tw/travel/shanghai-wukang-walk#walk-2",
    guideTitle: "上海慢慢走：街道散步指南",
  },
  {
    id: "lan-xin",
    name: "蘭心",
    nameEn: "Lan Xin Restaurant",
    city: "上海",
    cityEn: "Shanghai",
    note: "紅燒肉",
    address: "黃浦區進賢路130號",
    image: "/trips/assets/thumb-05.webp",
    guideUrl: "/zh-tw/travel/shanghai-benbang?place=lan-xin",
    guideTitle: "第一次吃上海本幫菜，這 7 家怎麼選？",
  },
  {
    id: "chun",
    name: "春餐廳",
    nameEn: "Chun Restaurant",
    city: "上海",
    cityEn: "Shanghai",
    note: "油爆蝦",
    address: "黃浦區進賢路124號",
    image: "/trips/assets/thumb-04.webp",
    guideUrl: "/zh-tw/travel/shanghai-benbang?place=chun",
    guideTitle: "第一次吃上海本幫菜，這 7 家怎麼選？",
  },
  {
    id: "lao-zheng-xing",
    name: "老正興菜館",
    nameEn: "Lao Zheng Xing",
    city: "上海",
    cityEn: "Shanghai",
    note: "草頭圈子",
    address: "黃浦區福州路556號",
    image: "/trips/assets/thumb-02.webp",
    guideUrl: "/zh-tw/travel/shanghai-benbang?place=lao-zheng-xing",
    guideTitle: "第一次吃上海本幫菜，這 7 家怎麼選？",
  },
  {
    id: "jianguo-328",
    name: "建國328小館",
    nameEn: "Jianguo 328",
    city: "上海",
    cityEn: "Shanghai",
    note: "開洋蔥油拌麵",
    address: "徐匯區建國西路328號",
    image: "/trips/assets/thumb-03.webp",
    guideUrl: "/zh-tw/travel/shanghai-benbang?place=jianguo-328",
    guideTitle: "第一次吃上海本幫菜，這 7 家怎麼選？",
  },
  {
    id: "fu-1088",
    name: "福一零八八",
    nameEn: "Fu 1088",
    city: "上海",
    cityEn: "Shanghai",
    note: "上海燻魚",
    address: "鎮寧路375號",
    image: "/trips/assets/thumb-06.webp",
    guideUrl: "/zh-tw/travel/shanghai-benbang?place=fu-1088",
    guideTitle: "第一次吃上海本幫菜，這 7 家怎麼選？",
  },
  {
    id: "homes",
    name: "HOMES 上海本幫菜",
    nameEn: "HOMES Shanghai",
    city: "上海",
    cityEn: "Shanghai",
    note: "熟醉膏蟹",
    address: "徐匯區新樂路47號",
    image: "/trips/assets/thumb-07.webp",
    guideUrl: "/zh-tw/travel/shanghai-benbang?place=homes",
    guideTitle: "第一次吃上海本幫菜，這 7 家怎麼選？",
  },
  {
    id: "xiao-shao-xing",
    name: "小紹興",
    nameEn: "Xiao Shao Xing",
    city: "上海",
    cityEn: "Shanghai",
    note: "白斬雞／原汁雞粥",
    address: "黃浦區山西南路185–191號",
    image: "/trips/assets/thumb-08.webp",
    guideUrl: "/zh-tw/travel/shanghai-benbang?place=xiao-shao-xing",
    guideTitle: "第一次吃上海本幫菜，這 7 家怎麼選？",
  },
  {
    id: "shop-suyi",
    name: "蘇阿姨比薩屋",
    nameEn: "Auntie Su's Pizza",
    city: "台北",
    cityEn: "Taipei",
    note: "東貝拉特選松厚（小份）",
    address: "台北市大安區光復南路300號",
    image: "/trips/news-assets/sun-yat-sen-memorial-hall.webp",
    guideUrl: "/metro/sun-yat-sen-memorial-hall#shop-suyi",
    guideTitle: "國父紀念館站美食攻略",
  },
  {
    id: "shop-qingzhen",
    name: "清真中國牛肉麵食館",
    nameEn: "Halal Chinese Beef Noodles",
    city: "台北",
    cityEn: "Taipei",
    note: "招牌清燉牛肉麵",
    address: "台北市大安區延吉街137巷7弄1號",
    image: "/trips/news-assets/sun-yat-sen-memorial-hall.webp",
    guideUrl: "/metro/sun-yat-sen-memorial-hall#shop-qingzhen",
    guideTitle: "國父紀念館站美食攻略",
  },
  {
    id: "shop-tianfu",
    name: "天府麵庄",
    nameEn: "Tianfu Noodles",
    city: "台北",
    cityEn: "Taipei",
    note: "宜賓燃麵",
    address: "台北市大安區光復南路290巷51號",
    image: "/trips/news-assets/sun-yat-sen-memorial-hall.webp",
    guideUrl: "/metro/sun-yat-sen-memorial-hall#shop-tianfu",
    guideTitle: "國父紀念館站美食攻略",
  },
  {
    id: "shop-kokuraya",
    name: "小倉屋鰻魚飯 光復本店",
    nameEn: "Kokuraya Unagi",
    city: "台北",
    cityEn: "Taipei",
    note: "鰻重定食竹",
    address: "台北市大安區光復南路280巷27號",
    image: "/trips/news-assets/sun-yat-sen-memorial-hall.webp",
    guideUrl: "/metro/sun-yat-sen-memorial-hall#shop-kokuraya",
    guideTitle: "國父紀念館站美食攻略",
  },
  {
    id: "shop-pindu",
    name: "品都串燒攤 忠孝店",
    nameEn: "Pindu Skewers",
    city: "台北",
    cityEn: "Taipei",
    note: "串燒",
    address: "台北市大安區忠孝東路四段299號",
    image: "/trips/news-assets/sun-yat-sen-memorial-hall.webp",
    guideUrl: "/metro/sun-yat-sen-memorial-hall#shop-pindu",
    guideTitle: "國父紀念館站美食攻略",
  },
  {
    id: "shop-xiaowang",
    name: "小王煮瓜",
    nameEn: "Wang's Broth",
    city: "台北",
    cityEn: "Taipei",
    note: "黑金滷肉飯（小）",
    address: "台北市萬華區華西街17之4號",
    image: "/trips/news-assets/longshan-temple.webp",
    guideUrl: "/metro/longshan-temple#shop-xiaowang",
    guideTitle: "龍山寺站美食攻略",
  },
  {
    id: "shop-yuanfang",
    name: "源芳刈包",
    nameEn: "Yuan Fang Guabao",
    city: "台北",
    cityEn: "Taipei",
    note: "刈包、四神湯",
    address: "台北市萬華區華西街17-2號",
    image: "/trips/news-assets/longshan-temple.webp",
    guideUrl: "/metro/longshan-temple#shop-yuanfang",
    guideTitle: "龍山寺站美食攻略",
  },
  {
    id: "shop-zhouji",
    name: "周記肉粥店",
    nameEn: "Zhouji Meat Porridge",
    city: "台北",
    cityEn: "Taipei",
    note: "炸紅燒肉（可點 $100 一份）配肉粥",
    address: "台北市萬華區廣州街104號",
    image: "/trips/news-assets/longshan-temple.webp",
    guideUrl: "/metro/longshan-temple#shop-zhouji",
    guideTitle: "龍山寺站美食攻略",
  },
  {
    id: "shop-sanliu",
    name: "三六食粑（原36圓仔店）",
    nameEn: "San Liu Mochi",
    city: "台北",
    cityEn: "Taipei",
    note: "黃金燒麻糬（包起司）",
    address: "台北市萬華區三水街92號",
    image: "/trips/news-assets/longshan-temple.webp",
    guideUrl: "/metro/longshan-temple#shop-sanliu",
    guideTitle: "龍山寺站美食攻略",
  },
  {
    id: "shop-liangxi",
    name: "兩喜號 西園店",
    nameEn: "Liang Xi Hao Squid Soup",
    city: "台北",
    cityEn: "Taipei",
    note: "魷魚羹",
    address: "台北市萬華區西園路一段194號",
    image: "/trips/news-assets/longshan-temple.webp",
    guideUrl: "/metro/longshan-temple#shop-liangxi",
    guideTitle: "龍山寺站美食攻略",
  },
  {
    id: "shop-liushandong",
    name: "劉山東小吃店",
    nameEn: "Liu Shandong Beef Noodles",
    city: "台北",
    cityEn: "Taipei",
    note: "紅燒牛肉麵",
    address: "台北市中正區開封街一段14巷2號",
    image: "/trips/news-assets/taipei-main-station.webp",
    guideUrl: "/metro/taipei-main-station#shop-liushandong",
    guideTitle: "台北車站美食攻略",
  },
  {
    id: "shop-fantuanba",
    name: "飯糰霸",
    nameEn: "Fan Tuan Ba",
    city: "台北",
    cityEn: "Taipei",
    note: "招牌總匯飯糰",
    address: "台北市中正區許昌街2號",
    image: "/trips/news-assets/taipei-main-station.webp",
    guideUrl: "/metro/taipei-main-station#shop-fantuanba",
    guideTitle: "台北車站美食攻略",
  },
  {
    id: "shop-itouya",
    name: "伊藤屋",
    nameEn: "Itouya Tonkatsu",
    city: "台北",
    cityEn: "Taipei",
    note: "厚切豬排飯",
    address: "台北市中正區懷寧街6號1樓",
    image: "/trips/news-assets/taipei-main-station.webp",
    guideUrl: "/metro/taipei-main-station#shop-itouya",
    guideTitle: "台北車站美食攻略",
  },
  {
    id: "shop-laotaike",
    name: "老台客食麵",
    nameEn: "Lao Tai Ke Noodles",
    city: "台北",
    cityEn: "Taipei",
    note: "特製椒麻拌麵",
    address: "台北市中正區懷寧街42號",
    image: "/trips/news-assets/taipei-main-station.webp",
    guideUrl: "/metro/taipei-main-station#shop-laotaike",
    guideTitle: "台北車站美食攻略",
  },
  {
    id: "shop-beibeiche",
    name: "北北車魯肉飯",
    nameEn: "Bei Bei Che Braised Pork Rice",
    city: "台北",
    cityEn: "Taipei",
    note: "魯肉飯（小）",
    address: "台北市中正區公園路20巷21號",
    image: "/trips/news-assets/taipei-main-station.webp",
    guideUrl: "/metro/taipei-main-station#shop-beibeiche",
    guideTitle: "台北車站美食攻略",
  },
  {
    id: "tokyo-tower",
    name: "東京鐵塔",
    nameEn: "Tokyo Tower",
    city: "東京",
    cityEn: "Tokyo",
    note: "展望台與周邊散步",
    address: "日本東京・港區",
    image: "/trips/news-assets/discovery-live-tokyo.webp",
    guideUrl: "/explore/tokyo",
    guideTitle: "東京無業配美食專頁",
  },
  {
    id: "liberty-island",
    name: "自由女神像",
    nameEn: "Statue of Liberty",
    city: "紐約",
    cityEn: "New York",
    note: "自由島渡輪與入島資訊",
    address: "美國紐約・自由島",
    image: "/trips/news-assets/discovery-live-new-york.webp",
    guideUrl: "/explore/new_york",
    guideTitle: "紐約無業配美食專頁",
  },
];

export const PLANNER_SEED_TRIPS: readonly PlannerTrip[] = [
  {
    id: "shanghai-walk",
    title: "上海弄堂散步",
    city: "上海",
    image: "/trips/news-assets/wukang-wide.webp",
    days: [
      ["wukang", "anfu"],
      ["lan-xin", "chun"],
    ],
  },
  {
    id: "taipei-food",
    title: "台北小吃一日走",
    city: "台北",
    image: "/trips/news-assets/discovery-live-taipei.webp",
    days: [["shop-xiaowang", "shop-yuanfang", "shop-zhouji"]],
  },
];

export const SEED_TRIP_LOCALIZED_TITLES: Readonly<Record<string, Record<SiteLang, string>>> =
  Object.freeze({
    "shanghai-walk": {
      "zh-Hant": "上海弄堂散步",
      "zh-Hans": "上海弄堂散步",
      en: "Shanghai Lane Walk",
      ja: "上海・路地裏さんぽ",
      ko: "상하이 골목 산책",
    },
    "taipei-food": {
      "zh-Hant": "台北小吃一日走",
      "zh-Hans": "台北小吃一日走",
      en: "Taipei Street-Food Day",
      ja: "台北ローカルグルメ1日コース",
      ko: "타이베이 로컬 맛집 하루 코스",
    },
  });

export function cloneSeedTrips(): PlannerTrip[] {
  return PLANNER_SEED_TRIPS.map((trip) => ({
    ...trip,
    days: trip.days.map((day) => [...day]),
    notes: trip.notes ? { ...trip.notes } : undefined,
  }));
}

function sanitizeStoredTrip(raw: unknown): PlannerTrip | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!isSafePlannerKey(obj.id)) return null;
  const title = sanitizePlannerText(obj.title, MAX_TRIP_TITLE_LEN);
  if (!title) return null;
  const city = sanitizePlannerText(obj.city, MAX_TRIP_CITY_LEN);
  if (!Array.isArray(obj.days)) return null;

  const cleanDays: string[][] = [];
  for (const rawDay of obj.days.slice(0, MAX_DAYS_PER_TRIP)) {
    if (!Array.isArray(rawDay)) return null;
    const seen = new Set<string>();
    const stops: string[] = [];
    for (const rawStop of rawDay) {
      if (!isSafePlannerKey(rawStop)) continue;
      const stopId = rawStop.trim();
      if (!seen.has(stopId)) {
        seen.add(stopId);
        stops.push(stopId);
        if (stops.length >= MAX_STOPS_PER_DAY) break;
      }
    }
    cleanDays.push(stops);
  }
  if (cleanDays.length === 0) cleanDays.push([]);

  let notes: Record<string, string> | undefined;
  if (obj.notes && typeof obj.notes === "object" && !Array.isArray(obj.notes)) {
    const cleanNotes: Record<string, string> = Object.create(null);
    let hasNotes = false;
    for (const [k, v] of Object.entries(obj.notes as Record<string, unknown>)) {
      if (!isSafePlannerKey(k)) continue;
      const text = sanitizePlannerText(v, MAX_STOP_NOTE_LEN);
      if (text) {
        cleanNotes[k.trim()] = text;
        hasNotes = true;
      }
    }
    if (hasNotes) notes = cleanNotes;
  }

  return {
    id: obj.id.trim(),
    title,
    city,
    image: sanitizePlannerUrl(obj.image) ?? null,
    days: cleanDays,
    ...(notes ? { notes } : {}),
  };
}

export function parseStoredTrips(raw: string | null): PlannerTrip[] {
  if (raw === null) return cloneSeedTrips();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return cloneSeedTrips();
    if (parsed.length === 0) return [];
    const seenIds = new Set<string>();
    const sanitized: PlannerTrip[] = [];
    for (const entry of parsed) {
      const clean = sanitizeStoredTrip(entry);
      if (clean && !seenIds.has(clean.id)) {
        seenIds.add(clean.id);
        sanitized.push(clean);
      }
    }
    return sanitized.length > 0 ? sanitized : cloneSeedTrips();
  } catch {
    return cloneSeedTrips();
  }
}

export function parseStoredCustomPlaces(raw: string | null): Record<string, PlannerPlace> {
  const result: Record<string, PlannerPlace> = Object.create(null);
  if (!raw) return result;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return result;
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!isSafePlannerKey(key) || !val || typeof val !== "object" || Array.isArray(val)) continue;
      const obj = val as Record<string, unknown>;
      if (!isSafePlannerKey(obj.id)) continue;
      const name = sanitizePlannerText(obj.name, MAX_TRIP_TITLE_LEN);
      if (!name) continue;
      const cleanId = obj.id.trim();
      result[cleanId] = {
        id: cleanId,
        name,
        nameEn: sanitizePlannerText(obj.nameEn, MAX_TRIP_TITLE_LEN) || undefined,
        city: sanitizePlannerText(obj.city, MAX_TRIP_CITY_LEN),
        cityEn: sanitizePlannerText(obj.cityEn, MAX_TRIP_CITY_LEN) || undefined,
        note: sanitizePlannerText(obj.note, MAX_STOP_NOTE_LEN),
        address: sanitizePlannerText(obj.address, 160) || undefined,
        image: sanitizePlannerUrl(obj.image),
        guideUrl: sanitizePlannerUrl(obj.guideUrl),
        guideTitle: sanitizePlannerText(obj.guideTitle, MAX_TRIP_TITLE_LEN) || undefined,
      };
    }
  } catch {
    /* ignore malformed JSON */
  }
  return result;
}

export function loadPlannerTrips(): PlannerTrip[] {
  if (typeof window === "undefined") return cloneSeedTrips();
  try {
    return parseStoredTrips(window.localStorage.getItem(PLANNER_STORAGE_KEY));
  } catch {
    return cloneSeedTrips();
  }
}

export function savePlannerTrips(trips: PlannerTrip[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(trips));
    return true;
  } catch {
    return false;
  }
}

export function loadCustomPlannerPlaces(): Record<string, PlannerPlace> {
  if (typeof window === "undefined") return Object.create(null);
  try {
    return parseStoredCustomPlaces(window.localStorage.getItem(PLANNER_CUSTOM_PLACES_KEY));
  } catch {
    return Object.create(null);
  }
}

export function saveCustomPlannerPlaces(places: Record<string, PlannerPlace>): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PLANNER_CUSTOM_PLACES_KEY, JSON.stringify(places));
    return true;
  } catch {
    return false;
  }
}

let nextTripSeq = 0;

export function createPlannerTrip(
  trips: readonly PlannerTrip[],
  input: { title: string; city: string; daysCount: number; id?: string },
): { trips: PlannerTrip[]; created: PlannerTrip | null } {
  const title = sanitizePlannerText(input.title, MAX_TRIP_TITLE_LEN);
  if (!title) return { trips: [...trips], created: null };
  const city = sanitizePlannerText(input.city, MAX_TRIP_CITY_LEN) || "台北";
  const clampedDays = Math.max(
    1,
    Math.min(MAX_DAYS_PER_TRIP, Math.floor(Number.isFinite(input.daysCount) ? input.daysCount : 1)),
  );
  const existingIds = new Set(trips.map((t) => t.id));
  let id =
    input.id && isSafePlannerKey(input.id) && !existingIds.has(input.id.trim())
      ? input.id.trim()
      : `trip-${Date.now().toString(36)}-${(++nextTripSeq).toString(36)}`;
  while (existingIds.has(id)) {
    id = `trip-${Date.now().toString(36)}-${(++nextTripSeq).toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  }
  const created: PlannerTrip = {
    id,
    title,
    city,
    image: null,
    days: Array.from({ length: clampedDays }, () => []),
  };
  return { trips: [created, ...trips], created };
}

export function deletePlannerTrip(trips: readonly PlannerTrip[], tripId: string): PlannerTrip[] {
  if (!isSafePlannerKey(tripId)) return [...trips];
  const cleanTripId = tripId.trim();
  return trips.filter((t) => t.id !== cleanTripId);
}

export function addDayToTrip(trips: readonly PlannerTrip[], tripId: string): PlannerTrip[] {
  if (!isSafePlannerKey(tripId)) return [...trips];
  const cleanTripId = tripId.trim();
  return trips.map((trip) => {
    if (trip.id !== cleanTripId || trip.days.length >= MAX_DAYS_PER_TRIP) return trip;
    return { ...trip, days: [...trip.days, []] };
  });
}

export function addStopToTripDay(
  trips: readonly PlannerTrip[],
  tripId: string,
  dayIdx: number,
  stopId: string,
): PlannerTrip[] {
  if (!isSafePlannerKey(tripId) || !isSafePlannerKey(stopId)) return [...trips];
  const cleanTripId = tripId.trim();
  const cleanStop = stopId.trim();
  return trips.map((trip) => {
    if (trip.id !== cleanTripId) return trip;
    if (!Number.isInteger(dayIdx) || dayIdx < 0 || dayIdx >= trip.days.length) return trip;
    const targetDay = trip.days[dayIdx];
    if (targetDay.includes(cleanStop) || targetDay.length >= MAX_STOPS_PER_DAY) return trip;
    return {
      ...trip,
      days: trip.days.map((day, idx) => (idx === dayIdx ? [...day, cleanStop] : day)),
    };
  });
}

export function reorderStopInTripDay(
  trips: readonly PlannerTrip[],
  tripId: string,
  dayIdx: number,
  stopIdx: number,
  delta: -1 | 1,
): PlannerTrip[] {
  if (!isSafePlannerKey(tripId)) return [...trips];
  const cleanTripId = tripId.trim();
  return trips.map((trip) => {
    if (trip.id !== cleanTripId) return trip;
    if (!Number.isInteger(dayIdx) || dayIdx < 0 || dayIdx >= trip.days.length) return trip;
    const targetDay = trip.days[dayIdx];
    const nextIdx = stopIdx + delta;
    if (
      !Number.isInteger(stopIdx) ||
      stopIdx < 0 ||
      stopIdx >= targetDay.length ||
      nextIdx < 0 ||
      nextIdx >= targetDay.length
    ) {
      return trip;
    }
    const reordered = [...targetDay];
    const [moved] = reordered.splice(stopIdx, 1);
    reordered.splice(nextIdx, 0, moved);
    return {
      ...trip,
      days: trip.days.map((day, idx) => (idx === dayIdx ? reordered : day)),
    };
  });
}

export function removeStopFromTripDay(
  trips: readonly PlannerTrip[],
  tripId: string,
  dayIdx: number,
  stopId: string,
): PlannerTrip[] {
  if (!isSafePlannerKey(tripId) || !isSafePlannerKey(stopId)) return [...trips];
  const cleanTripId = tripId.trim();
  const cleanStop = stopId.trim();
  return trips.map((trip) => {
    if (trip.id !== cleanTripId) return trip;
    if (!Number.isInteger(dayIdx) || dayIdx < 0 || dayIdx >= trip.days.length) return trip;
    return {
      ...trip,
      days: trip.days.map((day, idx) => (idx === dayIdx ? day.filter((id) => id !== cleanStop) : day)),
    };
  });
}

export function updateTripStopNote(
  trips: readonly PlannerTrip[],
  tripId: string,
  stopId: string,
  rawNote: string,
): PlannerTrip[] {
  if (!isSafePlannerKey(tripId) || !isSafePlannerKey(stopId)) return [...trips];
  const cleanTripId = tripId.trim();
  const cleanNote = sanitizeLiveNote(rawNote, MAX_STOP_NOTE_LEN);
  const cleanStop = stopId.trim();
  return trips.map((trip) => {
    if (trip.id !== cleanTripId) return trip;
    const nextNotes: Record<string, string> = Object.assign(Object.create(null), trip.notes ?? {});
    if (cleanNote.trim().length > 0) nextNotes[cleanStop] = cleanNote;
    else delete nextNotes[cleanStop];
    return { ...trip, notes: nextNotes };
  });
}

export function appendVerifiedPlaceToPlanner(place: PlannerPlace): {
  tripId: string;
  tripTitle: string;
  alreadyPresent: boolean;
  saved: boolean;
} {
  if (!isSafePlannerKey(place.id)) {
    return { tripId: "", tripTitle: "", alreadyPresent: false, saved: false };
  }
  const cleanPlace: PlannerPlace = {
    id: place.id.trim(),
    name: sanitizePlannerText(place.name, MAX_TRIP_TITLE_LEN) || place.id.trim(),
    nameEn: sanitizePlannerText(place.nameEn, MAX_TRIP_TITLE_LEN) || undefined,
    city: sanitizePlannerText(place.city, MAX_TRIP_CITY_LEN),
    cityEn: sanitizePlannerText(place.cityEn, MAX_TRIP_CITY_LEN) || undefined,
    note: sanitizePlannerText(place.note, MAX_STOP_NOTE_LEN),
    address: sanitizePlannerText(place.address, 160) || undefined,
    image: sanitizePlannerUrl(place.image),
    guideUrl: sanitizePlannerUrl(place.guideUrl),
    guideTitle: sanitizePlannerText(place.guideTitle, MAX_TRIP_TITLE_LEN) || undefined,
  };

  const customPlaces = loadCustomPlannerPlaces();
  customPlaces[cleanPlace.id] = cleanPlace;
  const savedCustom = saveCustomPlannerPlaces(customPlaces);
  if (!savedCustom) {
    return { tripId: "", tripTitle: "", alreadyPresent: false, saved: false };
  }

  let trips = loadPlannerTrips();
  if (trips.length === 0) {
    const cityLabel = cleanPlace.city || cleanPlace.cityEn || "台北";
    const createdResult = createPlannerTrip([], {
      title: `${cityLabel} 美食行程`,
      city: cityLabel,
      daysCount: 1,
    });
    trips = createdResult.trips;
  }
  const normalizedCity = normalizeCityKey(cleanPlace.city);
  const normalizedCityEn = normalizeCityKey(cleanPlace.cityEn ?? "");

  let targetIdx = trips.findIndex((trip) => {
    const tc = normalizeCityKey(trip.city);
    return (
      (normalizedCity !== "" && tc === normalizedCity) ||
      (normalizedCityEn !== "" && tc === normalizedCityEn)
    );
  });
  if (targetIdx < 0) targetIdx = 0;

  const target = trips[targetIdx];
  const alreadyPresent = target.days.some((day) => day.includes(cleanPlace.id));
  let savedTrips = true;
  if (!alreadyPresent) {
    const openDayIdx = target.days.findIndex((day) => day.length < MAX_STOPS_PER_DAY);
    let updated: PlannerTrip[] = trips;
    if (openDayIdx >= 0) {
      updated = addStopToTripDay(trips, target.id, openDayIdx, cleanPlace.id);
    } else if (target.days.length < MAX_DAYS_PER_TRIP) {
      const withExtraDay = addDayToTrip(trips, target.id);
      updated = addStopToTripDay(withExtraDay, target.id, target.days.length, cleanPlace.id);
    }
    savedTrips = savePlannerTrips(updated);
  }

  return {
    tripId: target.id,
    tripTitle: target.title,
    alreadyPresent,
    saved: savedCustom && savedTrips,
  };
}
