export type SiteLang = "zh-Hant" | "en" | "zh-Hans" | "ja" | "ko";

export interface SiteLangOption {
  readonly code: SiteLang;
  readonly label: string;
  readonly shortLabel: string;
  readonly htmlLang: SiteLang;
}

export const SUPPORT_EMAIL: string;
export const SITE_LANGS: readonly SiteLang[];
export const SITE_LANG_OPTIONS: readonly SiteLangOption[];
export const SITE_LANG_ALIASES: Readonly<Record<string, SiteLang>>;

export function isSiteLang(value: unknown): value is SiteLang;
export function parseSiteLang(value: string | null | undefined): SiteLang;
export function parseSiteLangStrict(value: string | null | undefined): SiteLang | null;
export function hrefWithLang(path: string, lang: SiteLang): string;
export function pickLang<T>(
  map: Partial<Record<SiteLang, T>> & { "zh-Hant": T; en: T },
  lang: SiteLang,
): T;
export function localeFromPathname(pathname: string | null | undefined): SiteLang | null;
export function localePathPrefix(lang: SiteLang): "/zh-tw" | "/zh-cn" | "/en" | "/ja" | "/ko";
export function resolveLocaleNavigationPath(
  currentPathname: string,
  targetLang: SiteLang,
  alternatePathByLang?: Partial<Record<SiteLang, string>>,
): string | null;
export function resolveDistinctNavigationUrl(currentHref: string, targetUrl: string): string | null;
