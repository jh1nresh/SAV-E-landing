import type { SiteLang } from "./site-lang.mjs";

export declare const LEGACY_WORKSPACE_HASH_RE: RegExp;
export declare const LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT: string;
export declare const HOME_HREFLANG: Record<SiteLang | "x-default", string>;
export declare function homePathForLocale(locale: SiteLang): string;
export declare function resolveLegacyWorkspaceRedirect(
  pathname: string,
  search: string,
  hash: string,
): string | null;
