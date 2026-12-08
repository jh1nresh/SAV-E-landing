import type { RegionJurisdiction } from "./social-places-filter.mjs";

export type ExploreRegionId = "tw" | "cn" | "hk_mo" | "jp" | "kr" | "au" | "us";

export type ExploreCountryCode = "TW" | "CN" | "HK" | "MO" | "JP" | "KR" | "AU" | "US";

export interface ExploreRegionMeta {
  readonly id: ExploreRegionId | string;
  readonly labelEn: string;
  readonly labelZh: string;
  readonly countryCode: ExploreCountryCode | string;
  readonly jurisdiction: RegionJurisdiction;
}

export interface CityRegistryEntry {
  readonly id: string;
  readonly labelZh: string;
  readonly labelEn: string;
  readonly regionId: ExploreRegionId;
  readonly countryCode: ExploreCountryCode;
  readonly countryNameEn: string;
  readonly countryNameZh: string;
  readonly jurisdiction: RegionJurisdiction;
  readonly isMainland: boolean;
  readonly isEnglishSpeaking: boolean;
  readonly priority: number;
}

export const EXPLORE_REGIONS: readonly ExploreRegionMeta[];
export const EXPLORE_REGION_BY_ID: ReadonlyMap<string, ExploreRegionMeta & { order: number }>;
export const EXPLORE_CITY_REGISTRY: readonly CityRegistryEntry[];
export const EXPLORE_CITY_BY_ID: ReadonlyMap<string, CityRegistryEntry>;

export function normalizeExploreCitySlug(rawCity: string): string;
export function getCityRegistryEntry(rawCity: string): CityRegistryEntry | null;
export function formatUnknownCityLabel(rawCity: string): { zh: string; en: string };
export function getExploreCityLabel(rawCity: string): { zh: string; en: string };
export function groupCitiesByRegion<
  T extends { id: string; regionId?: string; isMainland?: boolean },
>(cities: readonly T[]): Array<{ region: ExploreRegionMeta; cities: T[] }>;
