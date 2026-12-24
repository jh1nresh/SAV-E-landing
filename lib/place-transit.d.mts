import type { SocialPlaceWithLinks } from "./social-places";

export const WALK_METERS_PER_MINUTE: number;
export const MAX_WALK_CLAIM_METERS: number;
export const MAX_SHORT_WALK_CLAIM_METERS: number;
export const MAX_METRO_LINK_METERS: number;
export const MAX_TRANSIT_REFERENCE_METERS: number;

export interface VerifiedTaiwanStation {
  readonly id: string;
  readonly nameZh: string;
  readonly city: string;
  readonly lat: number;
  readonly lng: number;
  readonly kind: "mrt" | "tra" | "thsr";
  readonly metroSlug: string | null;
  readonly aliases: readonly string[];
}

export type TransitValidationStatus =
  | "verified_kept"
  | "recomputed_walk"
  | "recomputed_distance"
  | "stripped_bogus"
  | "stripped_too_far"
  | "cleaned_format"
  | "empty";

export interface PlaceTransitResolution {
  transit: string | null;
  status: TransitValidationStatus;
  nearestStation: VerifiedTaiwanStation | null;
  distanceMeters: number | null;
  walkMinutes: number | null;
  metroSlug: string | null;
  metroStation: VerifiedTaiwanStation | null;
  reason?: string;
}

export const TAIWAN_VERIFIED_STATIONS: readonly VerifiedTaiwanStation[];

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number;

export function isBogusOrDefunctTransitText(text: unknown): boolean;

export function parseTransitWalkMinutes(text: unknown): number | null;

export function parseTransitDistanceMeters(text: unknown): number | null;

export function matchKnownTaiwanStation(
  text: unknown,
  city?: string,
): VerifiedTaiwanStation | null;

export function findNearestVerifiedTaiwanStation(
  lat: number,
  lng: number,
  options?: { maxMeters?: number; onlyWithMetroSlug?: boolean },
): { station: VerifiedTaiwanStation; distanceMeters: number } | null;

export function formatVerifiedTaiwanTransit(
  station: VerifiedTaiwanStation,
  distanceMeters: number,
): string | null;

export function isWalkClaimConsistentWithDistance(
  claimedMinutes: number | null | undefined,
  distanceMeters: number,
): boolean;

export function validateAndResolvePlaceTransit(
  place: Pick<
    SocialPlaceWithLinks,
    "city" | "region_jurisdiction" | "nearest_transit" | "canonical_wgs84"
  > | null | undefined,
): PlaceTransitResolution;

export function isInvalidTransitClaimForPlace(
  text: unknown,
  place: Pick<
    SocialPlaceWithLinks,
    "city" | "region_jurisdiction" | "canonical_wgs84"
  > | null | undefined,
): boolean;
