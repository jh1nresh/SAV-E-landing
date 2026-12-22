export const SUPPORT_EMAIL = "savvy@muse.ai";

export const SITE_LANGS = ["zh-Hant", "zh-Hans", "en", "ja", "ko"];

export const SITE_LANG_OPTIONS = [
  { code: "zh-Hant", label: "繁體中文", shortLabel: "繁中", htmlLang: "zh-Hant" },
  { code: "zh-Hans", label: "简体中文", shortLabel: "简中", htmlLang: "zh-Hans" },
  { code: "en", label: "English", shortLabel: "EN", htmlLang: "en" },
  { code: "ja", label: "日本語", shortLabel: "日本語", htmlLang: "ja" },
  { code: "ko", label: "한국어", shortLabel: "한국어", htmlLang: "ko" },
];

const SITE_LANG_SET = new Set(SITE_LANGS);

export const SITE_LANG_ALIASES = Object.freeze(
  Object.assign(Object.create(null), {
    "zh-hant": "zh-Hant",
    "zh-hant-tw": "zh-Hant",
    "zh-hant-hk": "zh-Hant",
    "zh-hant-mo": "zh-Hant",
    "zh-tw": "zh-Hant",
    "zh-hk": "zh-Hant",
    "zh-mo": "zh-Hant",
    "zh-hans": "zh-Hans",
    "zh-hans-cn": "zh-Hans",
    "zh-hans-sg": "zh-Hans",
    "zh-cn": "zh-Hans",
    "zh-sg": "zh-Hans",
    en: "en",
    "en-us": "en",
    "en-gb": "en",
    ja: "ja",
    "ja-jp": "ja",
    jp: "ja",
    ko: "ko",
    "ko-kr": "ko",
    kr: "ko",
  }),
);

function resolveAlias(normalized) {
  if (Object.hasOwn(SITE_LANG_ALIASES, normalized)) return SITE_LANG_ALIASES[normalized];
  if (/^en-[a-z0-9-]+$/.test(normalized)) return "en";
  return null;
}

export function isSiteLang(value) {
  return typeof value === "string" && SITE_LANG_SET.has(value);
}

export function parseSiteLang(value) {
  if (typeof value !== "string") return "zh-Hant";
  const trimmed = value.trim();
  if (!trimmed) return "zh-Hant";
  if (SITE_LANG_SET.has(trimmed)) return trimmed;
  const normalized = trimmed.toLowerCase().replace(/_/g, "-");
  return resolveAlias(normalized) ?? "zh-Hant";
}

export function parseSiteLangStrict(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (SITE_LANG_SET.has(trimmed)) return trimmed;
  const normalized = trimmed.toLowerCase().replace(/_/g, "-");
  return resolveAlias(normalized);
}

export function hrefWithLang(path, lang) {
  const resolved = parseSiteLang(lang);
  if (typeof path !== "string" || !path) return path;
  const trimmed = path.trimStart();
  if (
    trimmed !== path ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
  ) {
    return path;
  }
  const hashIndex = path.indexOf("#");
  const withoutHash = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
  const qIndex = withoutHash.indexOf("?");
  const pathname = qIndex >= 0 ? withoutHash.slice(0, qIndex) : withoutHash;
  const params = new URLSearchParams(qIndex >= 0 ? withoutHash.slice(qIndex + 1) : "");
  if (resolved === "zh-Hant") {
    params.delete("lang");
  } else {
    params.set("lang", resolved);
  }
  const search = params.toString();
  return `${pathname}${search ? `?${search}` : ""}${hash}`;
}

export function pickLang(map, lang) {
  const resolved = parseSiteLang(lang);
  if (map[resolved] !== undefined) return map[resolved];
  if (resolved === "zh-Hans" && map["zh-Hant"] !== undefined) return map["zh-Hant"];
  if (map.en !== undefined) return map.en;
  return map["zh-Hant"];
}

export function localeFromPathname(pathname) {
  if (typeof pathname !== "string") return null;
  if (pathname === "/zh-cn" || pathname.startsWith("/zh-cn/")) return "zh-Hans";
  if (pathname === "/en" || pathname.startsWith("/en/")) return "en";
  if (pathname === "/ja" || pathname.startsWith("/ja/")) return "ja";
  if (pathname === "/ko" || pathname.startsWith("/ko/")) return "ko";
  if (pathname === "/zh-tw" || pathname.startsWith("/zh-tw/")) return "zh-Hant";
  return null;
}

export function localePathPrefix(lang) {
  switch (parseSiteLang(lang)) {
    case "zh-Hans":
      return "/zh-cn";
    case "en":
      return "/en";
    case "ja":
      return "/ja";
    case "ko":
      return "/ko";
    default:
      return "/zh-tw";
  }
}

/**
 * Resolve the canonical target pathname when switching languages on a locale-prefixed
 * route (`/zh-tw/*`, `/zh-cn/*`, `/en/*`, `/ja/*`, `/ko/*`).
 * Returns `null` on non-prefixed pages (`/`, `/explore`, `/metro`, etc.) so interactive
 * pages keep fast client-side `?lang=` switching without full page reloads.
 */
export function resolveLocaleNavigationPath(currentPathname, targetLang, alternatePathByLang) {
  if (typeof currentPathname !== "string" || !currentPathname) return null;
  const next = parseSiteLang(targetLang);
  const nextPrefix = localePathPrefix(next);

  if (currentPathname === "/") {
    return next === "zh-Hant" ? "/" : nextPrefix;
  }

  const currentLocale = localeFromPathname(currentPathname);
  if (!currentLocale) return null;

  if (alternatePathByLang && typeof alternatePathByLang === "object") {
    const alt = alternatePathByLang[next];
    if (typeof alt === "string" && alt.startsWith("/") && !alt.startsWith("//")) {
      return alt;
    }
  }

  if (/^\/(?:zh-tw|zh-cn|en|ja|ko)$/.test(currentPathname)) {
    return next === "zh-Hant" ? "/" : nextPrefix;
  }

  if (/^\/(?:zh-tw|zh-cn|en|ja|ko)\/app$/.test(currentPathname)) {
    return next === "zh-Hant" ? "/app" : `${nextPrefix}/app`;
  }

  const travelMatch = currentPathname.match(/^\/(?:zh-tw|zh-cn|en|ja|ko)\/travel(?:\/([^/?#]+))?$/);
  if (travelMatch) {
    const slug = travelMatch[1];
    if (slug && (next === "zh-Hant" || next === "zh-Hans")) {
      return `${nextPrefix}/travel/${slug}`;
    }
    return `${nextPrefix}/travel`;
  }

  const metroMatch = currentPathname.match(/^\/(?:zh-cn|en|ja|ko)\/metro(?:\/(.+))?$/);
  if (metroMatch) {
    const rest = metroMatch[1];
    if (!rest || rest.startsWith("lines/")) {
      return next === "zh-Hant" ? "/metro" : `${nextPrefix}/metro`;
    }
    return next === "zh-Hant" ? `/metro/${rest}` : `${nextPrefix}/metro/${rest}`;
  }

  const guidesMatch = currentPathname.match(/^\/(?:zh-tw|zh-cn|en|ja|ko)\/guides(?:\/([^/?#]+))?$/);
  if (guidesMatch) {
    const slug = guidesMatch[1];
    if (
      slug &&
      (currentLocale === "zh-Hant" || currentLocale === "zh-Hans") &&
      (next === "zh-Hant" || next === "zh-Hans")
    ) {
      return `${nextPrefix}/guides/${slug}`;
    }
    return `${nextPrefix}/guides`;
  }

  return null;
}

/**
 * Resolve `targetUrl` against `currentHref` and return the same-origin href only
 * when it differs from `currentHref`, avoiding redundant same-URL page reloads
 * and cross-origin redirects.
 */
export function resolveDistinctNavigationUrl(currentHref, targetUrl) {
  if (typeof currentHref !== "string" || typeof targetUrl !== "string" || !targetUrl) {
    return null;
  }
  try {
    const current = new URL(currentHref);
    const target = new URL(targetUrl, current);
    if (target.origin !== current.origin) return null;
    return target.href === current.href ? null : target.href;
  } catch {
    return null;
  }
}
