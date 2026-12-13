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

export function isSiteLang(value) {
  return typeof value === "string" && SITE_LANG_SET.has(value);
}

export function parseSiteLang(value) {
  if (typeof value !== "string") return "zh-Hant";
  const trimmed = value.trim();
  if (!trimmed) return "zh-Hant";
  if (SITE_LANG_SET.has(trimmed)) return trimmed;
  const normalized = trimmed.toLowerCase().replace(/_/g, "-");
  return Object.hasOwn(SITE_LANG_ALIASES, normalized) ? SITE_LANG_ALIASES[normalized] : "zh-Hant";
}

export function parseSiteLangStrict(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (SITE_LANG_SET.has(trimmed)) return trimmed;
  const normalized = trimmed.toLowerCase().replace(/_/g, "-");
  return Object.hasOwn(SITE_LANG_ALIASES, normalized) ? SITE_LANG_ALIASES[normalized] : null;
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
