export const TESTFLIGHT_URL =
  process.env.NEXT_PUBLIC_TESTFLIGHT_URL ??
  "https://testflight.apple.com/join/aSVm9hRJ";

export const SUPPORT_EMAIL = "support@sav-e.app";

export const SITE_TITLE_ZH = "Savvy：把連結存成地圖上的點";
export const SITE_DESCRIPTION_ZH =
  "Savvy 是地點記憶：存連結、確認地點、蓋在地圖上。另有台北與上海捷運美食。";

export const METRO_MAP_COPY = {
  taipei: {
    "zh-Hant": {
      title: "台北捷運美食地圖｜Savvy",
      description: "在 Savvy 台北捷運與上海地鐵美食地圖選站，一次查看雙連、中山、大安、靜安寺等站點周邊精選餐廳、招牌餐點、參考價格與完整散步攻略。",
    },
    en: {
      title: "Taipei MRT food map | Savvy",
      description: "Explore Taipei MRT and Shanghai metro food maps on Savvy. Pick a station to browse curated nearby restaurants, signature dishes, prices, and walking guides.",
    },
  },
  shanghai: {
    "zh-Hant": {
      title: "上海地鐵美食地圖｜Savvy",
      description: "在 Savvy 上海地鐵美食地圖選擇站點，快速瀏覽靜安寺、南京西路、新天地等站邊人氣餐廳、本幫菜小館、參考價格（人民幣）與完整美食散步攻略。",
    },
    en: {
      title: "Shanghai metro food map | Savvy",
      description: "Explore the Shanghai metro food map on Savvy. Pick a station to browse curated local restaurants, Shanghainese dishes, CNY prices, and station food guides.",
    },
  },
} as const;

export function hreflangAlternates(path: string, siteOrigin = "https://savvy.jeezlabs.io") {
  const normalized = path === "/" ? "" : path;
  return {
    "zh-Hant": `${siteOrigin}${normalized || "/"}`,
    en: `${siteOrigin}${normalized || "/"}?lang=en`,
    "x-default": `${siteOrigin}${normalized || "/"}`,
  };
}

export const isMetroMapPath = (path: string) => path === "/metro" || path === "/shanghai";

export type SiteLang = "zh-Hant" | "en";

export function parseSiteLang(value: string | null | undefined): SiteLang {
  return value === "en" ? "en" : "zh-Hant";
}

export function hrefWithLang(path: string, lang: SiteLang): string {
  if (path.startsWith("mailto:") || path.startsWith("http") || lang !== "en") return path;
  const [withoutHash, hash = ""] = path.split("#");
  const sep = withoutHash.includes("?") ? "&" : "?";
  return `${withoutHash}${sep}lang=en${hash ? `#${hash}` : ""}`;
}

export const LANG_BOOT_SCRIPT = `(() => {
  const root = document.documentElement;
  const query = new URLSearchParams(location.search);
  root.classList.add("js");
  try {
    if (localStorage.getItem("savvy.workspace.theme") === "dark") root.dataset.theme = "dark";
  } catch {}
  const pathEn = location.pathname === "/en" || location.pathname.startsWith("/en/");
  root.lang = query.get("lang") === "en" || (pathEn && query.get("lang") !== "zh-Hant") ? "en" : "zh-Hant";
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
