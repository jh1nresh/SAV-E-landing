export declare const DUPLICATE_TRAVEL_CANONICAL_REDIRECTS: Readonly<Record<string, string>>;
export declare const LEGACY_GUIDE_TRAVEL_REDIRECTS: Readonly<Record<string, string>>;
export declare const STATION_POST_CANONICAL_REDIRECTS: Readonly<Record<string, string>>;
export declare function resolveCanonicalRedirectPath(normalizedPath: string): string | null;
