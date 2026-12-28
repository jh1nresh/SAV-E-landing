import { localeFromPathname, localePathPrefix } from "./site-lang.mjs";

const SITE_ORIGIN = "https://savvy.jeezlabs.io";

export const LEGACY_WORKSPACE_HASH_RE =
  /^#(?:trips|new-trip|trip\/[^?\s]+|collection|atlas|journey)(?:\?.*)?$/i;

// Preserve compatibility redirects for legacy homepage planner hashes
// (/#trips, /#new-trip, /#trip/<id>, /#collection, /#atlas, /#journey) straight into /explore?tab=planner,
// and route legacy /#app cleanly to the dedicated iOS App Showcase page (/app or /<locale>/app)
// across all 5 localized homepages.
export const LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT = `(() => {
  const LOCALE_BY_PATH = { "/zh-cn": "zh-Hans", "/en": "en", "/ja": "ja", "/ko": "ko" };
  const redirect = () => {
    const p = location.pathname;
    const pathLang = LOCALE_BY_PATH[p] || "";
    if (p !== "/" && !pathLang) return;
    const params = new URLSearchParams(location.search);
    if (params.get("screenshot") === "1") return;
    if (/^#app(?:[/?].*)?$/i.test(location.hash)) {
      const search = params.toString();
      const target = pathLang ? p + "/app" : "/app";
      location.replace(target + (search ? "?" + search : ""));
      return;
    }
    if (/^#(?:trips|new-trip|trip\\/[^?\\s]+|collection|atlas|journey)(?:\\?.*)?$/i.test(location.hash)) {
      if (pathLang && !params.has("lang")) params.set("lang", pathLang);
      params.set("tab", "planner");
      location.replace("/explore?" + params.toString() + location.hash);
    }
  };
  redirect();
  if (!window.__savvyLegacyHashBound) {
    window.__savvyLegacyHashBound = true;
    window.addEventListener("hashchange", redirect);
  }
})();`;

export const HOME_HREFLANG = {
  "zh-Hant": `${SITE_ORIGIN}/`,
  "zh-Hans": `${SITE_ORIGIN}/zh-cn`,
  en: `${SITE_ORIGIN}/en`,
  ja: `${SITE_ORIGIN}/ja`,
  ko: `${SITE_ORIGIN}/ko`,
  "x-default": `${SITE_ORIGIN}/`,
};

export function homePathForLocale(locale) {
  return locale === "zh-Hant" ? "/" : localePathPrefix(locale);
}

/**
 * Resolve a legacy workspace hash redirect (#trips, #new-trip, #trip/<id>, #collection,
 * #atlas, #journey) into /explore?tab=planner while preserving the route's locale prefix
 * (for both /<locale> and /<locale>/app) and existing query parameters.
 */
export function resolveLegacyWorkspaceRedirect(pathname, search, hash) {
  if (typeof hash !== "string" || !LEGACY_WORKSPACE_HASH_RE.test(hash)) return null;
  const params = new URLSearchParams(typeof search === "string" ? search : "");
  if (params.get("screenshot") === "1") return null;
  const pathLang = localeFromPathname(pathname);
  if (pathLang && pathLang !== "zh-Hant" && !params.has("lang")) {
    params.set("lang", pathLang);
  }
  params.set("tab", "planner");
  return `/explore?${params.toString()}${hash}`;
}
