import { SITE_LANG_ALIASES, localePathPrefix, hrefWithLang, type SiteLang } from "../lib/site-lang.mjs";
import {
  APP_STORE_ID,
  DEFAULT_APP_STORE_URL,
  DEFAULT_TESTFLIGHT_URL,
  APP_STORE_URL,
  TESTFLIGHT_URL,
  APP_RELEASE_STATE,
  TESTFLIGHT_STATE,
  resolveReleaseState,
  resolveTestFlightState,
  getAppCtaCopy,
  type AppReleaseState,
  type TestFlightState,
  type AppCtaCopy,
} from "../lib/release-state.mjs";
export {
  APP_STORE_ID,
  DEFAULT_APP_STORE_URL,
  DEFAULT_TESTFLIGHT_URL,
  APP_STORE_URL,
  TESTFLIGHT_URL,
  APP_RELEASE_STATE,
  TESTFLIGHT_STATE,
  resolveReleaseState,
  resolveTestFlightState,
  getAppCtaCopy,
  type AppReleaseState,
  type TestFlightState,
  type AppCtaCopy,
};
export {
  SITE_LANGS,
  SITE_LANG_OPTIONS,
  SITE_LANG_ALIASES,
  SUPPORT_EMAIL,
  hrefWithLang,
  isSiteLang,
  localeFromPathname,
  localePathPrefix,
  parseSiteLang,
  parseSiteLangStrict,
  pickLang,
  resolveDistinctNavigationUrl,
  resolveLocaleNavigationPath,
  type SiteLang,
  type SiteLangOption,
} from "../lib/site-lang.mjs";

export function discoveryHref(lang: SiteLang) {
  return (lang === "zh-Hant" ? "/" : localePathPrefix(lang)) + "?view=food";
}

export function metroHref(lang: SiteLang) {
  return (lang === "zh-Hant" ? "" : localePathPrefix(lang)) + "/metro";
}

export function contentHref(path:string, lang:SiteLang) {
  if (path === "/metro" || path.startsWith("/metro/")) return metroHref(lang)+path.slice(6);
  if (path === "/shanghai") return lang === "zh-Hant" ? path : metroHref(lang)+"#shanghai";
  if (path === "/zh-tw/travel") return localePathPrefix(lang)+"/travel";
  return hrefWithLang(path,lang);
}

const APPLE_PROVIDER_TOKEN_RE = /^\d{4,16}$/;
const EXISTING_STATIC_ATTR_META_RE =
  /[ \t]*<meta\s+name="(?:savvy-apple-pt|savvy-funnel-beacon)"\s+content="[^"]*"\s*\/?>\r?\n?/gi;

function resolveHttpsUrl(raw: string | undefined, fallback: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

export function sanitizeAppleProviderToken(raw: string | undefined): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return APPLE_PROVIDER_TOKEN_RE.test(trimmed) ? trimmed : undefined;
}

export function sanitizeFunnelBeaconUrl(raw: string | undefined): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  if (/[\u0000-\u001f\u007f\s"'<>]/.test(trimmed)) return undefined;
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("\\") || trimmed.length > 200) {
      return undefined;
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return undefined;
    if (parsed.username || parsed.password) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function jsonStringLiteral(value: string): string {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

/**
 * Rewrites default App Store / TestFlight URLs inside static workspace HTML
 * (both JSON-LD and HTML attributes) to match the configured environment URLs.
 */
export function applyWorkspaceDownloadUrls(
  html: string,
  {
    appStoreUrl = APP_STORE_URL,
    testflightUrl = TESTFLIGHT_URL,
  }: { appStoreUrl?: string; testflightUrl?: string } = {},
): string {
  const safeAppStore = resolveHttpsUrl(appStoreUrl, DEFAULT_APP_STORE_URL);
  const safeTestFlight = resolveHttpsUrl(testflightUrl, DEFAULT_TESTFLIGHT_URL);
  let out = html;
  if (safeAppStore !== DEFAULT_APP_STORE_URL) {
    out = out.replaceAll(
      `"downloadUrl":"${DEFAULT_APP_STORE_URL}","installUrl":"${DEFAULT_APP_STORE_URL}"`,
      `"downloadUrl":${jsonStringLiteral(safeAppStore)},"installUrl":${jsonStringLiteral(safeAppStore)}`,
    );
    out = out.replaceAll(
      `href="${DEFAULT_APP_STORE_URL}"`,
      `href="${escapeHtmlAttr(safeAppStore)}"`,
    );
  }
  if (safeTestFlight !== DEFAULT_TESTFLIGHT_URL) {
    out = out.replaceAll(
      `href="${DEFAULT_TESTFLIGHT_URL}"`,
      `href="${escapeHtmlAttr(safeTestFlight)}"`,
    );
  }
  return out;
}

/**
 * Injects sanitized `<meta name="savvy-apple-pt">` and `<meta name="savvy-funnel-beacon">`
 * tags into standalone static HTML before `</head>`.
 * Invalid, non-HTTPS, or XSS-bearing values are strictly dropped.
 */
export function injectStaticAttributionMeta(
  html: string,
  options: {
    providerToken?: string;
    funnelBeaconUrl?: string;
    env?: NodeJS.ProcessEnv;
  } = {},
): string {
  const env = options.env ?? process.env;
  const rawPt =
    options.providerToken !== undefined
      ? options.providerToken
      : (env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN?.trim() ||
        env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN);
  const rawFunnel =
    options.funnelBeaconUrl !== undefined
      ? options.funnelBeaconUrl
      : (env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL?.trim() ||
        env.NEXT_PUBLIC_FUNNEL_BEACON_URL);

  const safePt = sanitizeAppleProviderToken(rawPt);
  const safeFunnel = sanitizeFunnelBeaconUrl(rawFunnel);

  const hasExisting = EXISTING_STATIC_ATTR_META_RE.test(html);
  EXISTING_STATIC_ATTR_META_RE.lastIndex = 0;
  if (!safePt && !safeFunnel && !hasExisting) return html;

  const cleaned = hasExisting ? html.replace(EXISTING_STATIC_ATTR_META_RE, "") : html;
  const tags: string[] = [];
  if (safePt) {
    tags.push(`  <meta name="savvy-apple-pt" content="${escapeHtmlAttr(safePt)}">`);
  }
  if (safeFunnel) {
    tags.push(`  <meta name="savvy-funnel-beacon" content="${escapeHtmlAttr(safeFunnel)}">`);
  }
  if (tags.length === 0) return cleaned;

  const headCloseIdx = cleaned.search(/<\/head>/i);
  if (headCloseIdx === -1) return cleaned;
  return `${cleaned.slice(0, headCloseIdx)}${tags.join("\n")}\n${cleaned.slice(headCloseIdx)}`;
}
export const SITE_TITLE_ZH = "Savvy：把連結存成地圖上的點";
export const SITE_DESCRIPTION_ZH =
  "Savvy 是地點記憶：存連結、確認地點、蓋在地圖上。另有台北與上海捷運美食。";

export const METRO_MAP_COPY = {
  taipei: {
    "zh-Hant": {
      title: "台北捷運美食地圖｜Savvy",
      description:
        "在 Savvy 台北捷運與上海地鐵美食地圖選站，一次查看雙連、中山、大安、靜安寺等站點周邊精選餐廳、招牌餐點、參考價格與完整散步攻略。",
    },
    "zh-Hans": {
      title: "台北捷运美食地图｜Savvy",
      description:
        "在 Savvy 台北捷运与上海地铁美食地图选站，一次查看双连、中山、大安、静安寺等站点周边精选餐厅、招牌餐点、参考价格与完整散步攻略。",
    },
    en: {
      title: "Taipei MRT food map | Savvy",
      description:
        "Explore Taipei MRT and Shanghai metro food maps on Savvy. Pick a station to browse curated nearby restaurants, signature dishes, prices, and walking guides.",
    },
    ja: {
      title: "台北MRTグルメマップ｜Savvy",
      description:
        "Savvyの台北MRT・上海地下鉄グルメマップで駅を選び、双連・中山・大安・静安寺などの周辺おすすめ店、看板メニュー、目安価格、散策ガイドを一覧で確認できます。",
    },
    ko: {
      title: "타이베이 MRT 맛집 지도｜Savvy",
      description:
        "Savvy 타이베이 MRT·상하이 지하철 맛집 지도에서 역을 선택해 솽롄·중산·다안·징안쓰 주변 엄선 맛집, 대표 메뉴, 참고 가격, 도보 가이드를 한눈에 확인하세요.",
    },
  },
  shanghai: {
    "zh-Hant": {
      title: "上海地鐵美食地圖｜Savvy",
      description:
        "在 Savvy 上海地鐵美食地圖選擇站點，快速瀏覽靜安寺、南京西路、新天地等站邊人氣餐廳、本幫菜小館、參考價格（人民幣）與完整美食散步攻略。",
    },
    "zh-Hans": {
      title: "上海地铁美食地图｜Savvy",
      description:
        "在 Savvy 上海地铁美食地图选择站点，快速浏览静安寺、南京西路、新天地等站边人气餐厅、本帮菜小馆、参考价格（人民币）与完整美食散步攻略。",
    },
    en: {
      title: "Shanghai metro food map | Savvy",
      description:
        "Explore the Shanghai metro food map on Savvy. Pick a station to browse curated local restaurants, Shanghainese dishes, CNY prices, and station food guides.",
    },
    ja: {
      title: "上海地下鉄グルメマップ｜Savvy",
      description:
        "Savvyの上海地下鉄グルメマップで駅を選び、静安寺・南京西路・新天地など駅近の人気店や上海料理、人民元の目安価格、駅別グルメガイドを素早くチェックできます。",
    },
    ko: {
      title: "상하이 지하철 맛집 지도｜Savvy",
      description:
        "Savvy 상하이 지하철 맛집 지도에서 역을 선택해 징안쓰·난징시루·신톈디 등 역세권 인기 맛집, 상하이 본방 요리, 위안화 참고 가격과 역별 맛집 가이드를 확인하세요.",
    },
  },
} as const;

export const LANG_BOOT_SCRIPT = `(() => {
  const root = document.documentElement;
  const query = new URLSearchParams(location.search);
  root.classList.add("js");
  try {
    const savedTheme = localStorage.getItem("savvy.workspace.theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      root.dataset.theme = savedTheme;
      const themeColor = savedTheme === "dark" ? "#0a0a0a" : "#ffffff";
      document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
        meta.setAttribute("content", themeColor);
      });
    }
  } catch {}
  const aliases = Object.assign(Object.create(null), ${JSON.stringify(SITE_LANG_ALIASES)});
  const rawLang = (query.get("lang") || "").trim().toLowerCase().replace(/_/g, "-");
  const queryLang = Object.hasOwn(aliases, rawLang)
    ? aliases[rawLang]
    : /^en-[a-z0-9-]+$/.test(rawLang)
      ? "en"
      : "";
  const p = location.pathname;
  const pathLang =
    p === "/zh-cn" || p.startsWith("/zh-cn/")
      ? "zh-Hans"
      : p === "/en" || p.startsWith("/en/")
        ? "en"
        : p === "/ja" || p.startsWith("/ja/")
          ? "ja"
          : p === "/ko" || p.startsWith("/ko/")
            ? "ko"
            : "zh-Hant";
  root.lang = queryLang || pathLang;
  if (query.get("embed") !== "atlas" || !["/metro", "/shanghai"].includes(location.pathname)) return;
  try {
    if (window.parent === window || window.parent.location.origin !== location.origin) return;
    root.dataset.atlasMetro = "";
    // Open station articles in the main browser window, outside the small map frame.
    const base = document.createElement("base");
    base.target = "_top";
    document.head.append(base);
  } catch {}
})();`;

export type FeaturedBofuGuideLink = {
  href: string;
  label: string;
  lang?: "en";
};

/**
 * Single source of truth for flagship BoFu comparison & GEO primary-data report links
 * rendered in both the 5-locale homepage (ExploreHomeView) and global footer (SiteChrome).
 */
export function getFeaturedBofuGuideLinks(lang: SiteLang): readonly FeaturedBofuGuideLink[] {
  if (lang === "zh-Hant") {
    const prefix = localePathPrefix(lang);
    return [
      { href: `${prefix}/guides/food-map-apps-comparison-2026`, label: "2026 美食地圖 App 比較" },
      { href: `${prefix}/guides/food-creator-consensus-data-report-2026`, label: "2026 無業配口碑數據報告" },
    ];
  }
  if (lang === "zh-Hans") {
    const prefix = localePathPrefix(lang);
    return [
      { href: `${prefix}/guides/food-map-apps-comparison-2026`, label: "2026 美食地图 App 对比" },
      { href: `${prefix}/guides/food-creator-consensus-data-report-2026`, label: "2026 无广口碑数据报告" },
    ];
  }
  return [
    { href: "/en/guides/mapstr-alternatives", label: "Mapstr Alternatives (2026)", lang: "en" },
    {
      href: "/en/guides/google-maps-saved-places-alternatives",
      label: "Google Maps Saved Places Alternatives",
      lang: "en",
    },
    { href: "/en/guides/triply-vs-savvy", label: "Triply vs Savvy", lang: "en" },
    { href: "/en/guides/food-creator-consensus-data-report-2026", label: "2026 Ad-Free Data Report", lang: "en" },
  ];
}
