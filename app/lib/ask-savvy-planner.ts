import type { SiteLang } from "../site";
import { hrefWithLang } from "../../lib/site-lang.mjs";
import {
  MAX_DAYS_PER_TRIP,
  MAX_STOP_NOTE_LEN,
  MAX_STOPS_PER_DAY,
  MAX_TRIP_CITY_LEN,
  MAX_TRIP_TITLE_LEN,
  PLANNER_CUSTOM_PLACES_KEY,
  PLANNER_STORAGE_KEY,
  addDayToTrip,
  addStopToTripDay,
  createPlannerTrip,
  isSafePlannerKey,
  parseStoredCustomPlaces,
  parseStoredTrips,
  sanitizePlannerText,
  sanitizePlannerUrl,
  type PlannerPlace,
  type PlannerTrip,
} from "../explore/planner-data";
import type { AskSavvyPlace } from "./ask-savvy-data";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export type PlannerTargetKind =
  | "existing-same-city"
  | "will-create-local"
  | "other-city-only"
  | "storage-blocked";

export interface PlannerTargetInspection {
  kind: PlannerTargetKind;
  city: string;
  cityEn: string;
  targetTripId: string | null;
  targetTripTitle: string | null;
  suggestedTripTitle: string;
  otherCities: readonly string[];
  isDefaultSeedTrip: boolean;
  plannerWorkspaceHref: string;
  plannerCreateHref: string;
}

export type AskSavvySaveFailureReason =
  | "trip-full"
  | "storage-blocked"
  | "write-failed"
  | "readback-missing"
  | "cross-city-blocked"
  | "invalid-place";

export interface AskSavvySaveFailedItem {
  place: AskSavvyPlace;
  reason: AskSavvySaveFailureReason;
}

export type AskSavvySaveStatus =
  | "saved"
  | "already-exists"
  | "partial"
  | "failed"
  | "cross-city-blocked"
  | "storage-blocked";

export interface AskSavvySaveReport {
  status: AskSavvySaveStatus;
  targetTripId: string | null;
  targetTripTitle: string | null;
  createdNewTrip: boolean;
  added: readonly AskSavvyPlace[];
  alreadyExists: readonly AskSavvyPlace[];
  failed: readonly AskSavvySaveFailedItem[];
  sourceGuideHref: string | null;
  plannerWorkspaceHref: string;
  plannerCreateHref: string;
}

export interface AskSavvyPlannerOptions {
  locale?: SiteLang;
  storage?: StorageLike | null;
  /** Default false: never silently add into another city's trip. */
  createNewTripOnCrossCity?: boolean;
}

const CITY_CANONICAL_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  台北: "taipei",
  taipei: "taipei",
  타이베이: "taipei",
  上海: "shanghai",
  shanghai: "shanghai",
  상하이: "shanghai",
  東京: "tokyo",
  东京: "tokyo",
  tokyo: "tokyo",
  도쿄: "tokyo",
  首爾: "seoul",
  首尔: "seoul",
  seoul: "seoul",
  서울: "seoul",
  高雄: "kaohsiung",
  kaohsiung: "kaohsiung",
  台南: "tainan",
  tainan: "tainan",
  台中: "taichung",
  taichung: "taichung",
});

function canonicalCityKey(raw: string): string {
  const base = raw.trim().replaceAll("臺", "台").replace(/市$/, "").toLowerCase();
  if (!base) return "";
  return Object.hasOwn(CITY_CANONICAL_ALIASES, base)
    ? CITY_CANONICAL_ALIASES[base]
    : base;
}

function citiesMatch(tripCity: string, placeCity: string, placeCityEn?: string): boolean {
  const tc = canonicalCityKey(tripCity);
  if (!tc) return false;
  const pc = canonicalCityKey(placeCity);
  const pcEn = placeCityEn ? canonicalCityKey(placeCityEn) : "";
  return (pc !== "" && tc === pc) || (pcEn !== "" && tc === pcEn);
}

function resolveStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) return explicit;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function buildSuggestedTripTitle(city: string, cityEn: string, locale: SiteLang): string {
  switch (locale) {
    case "zh-Hans":
      return `${city || "台北"} 美食行程`;
    case "en":
      return `${cityEn || city || "Taipei"} Food Trip`;
    case "ja":
      return `${city || "台北"} グルメ旅程`;
    case "ko":
      return `${cityEn === "Taipei" ? "타이베이" : city || "타이베이"} 맛집 일정`;
    default:
      return `${city || "台北"} 美食行程`;
  }
}

export function getPlannerWorkspaceHref(
  locale: SiteLang,
  opts: { createNew?: boolean; tripId?: string } = {},
): string {
  const base = hrefWithLang("/explore?tab=planner", locale);
  if (opts.createNew) {
    return `${base}#new-trip`;
  }
  if (opts.tripId && isSafePlannerKey(opts.tripId)) {
    return `${base}#trip/${encodeURIComponent(opts.tripId.trim())}`;
  }
  return base;
}

export function toPlannerPlace(place: AskSavvyPlace): PlannerPlace {
  return {
    id: place.saveKey.trim(),
    name: sanitizePlannerText(place.originalName, MAX_TRIP_TITLE_LEN) || place.saveKey.trim(),
    nameEn: sanitizePlannerText(place.displayName, MAX_TRIP_TITLE_LEN) || undefined,
    city: sanitizePlannerText(place.city, MAX_TRIP_CITY_LEN) || "台北",
    cityEn: sanitizePlannerText(place.cityEn, MAX_TRIP_CITY_LEN) || undefined,
    note: sanitizePlannerText(place.curation, MAX_STOP_NOTE_LEN),
    address: sanitizePlannerText(place.localAddress, 160) || undefined,
    image: sanitizePlannerUrl(place.photoSrc ?? undefined),
    guideUrl: sanitizePlannerUrl(place.guideHref),
    guideTitle: sanitizePlannerText(place.guideTitle, MAX_TRIP_TITLE_LEN) || undefined,
  };
}

function safeReadStorageItem(
  storage: StorageLike,
  key: string,
): { ok: true; value: string | null } | { ok: false } {
  try {
    return { ok: true, value: storage.getItem(key) };
  } catch {
    return { ok: false };
  }
}

function safeWriteStorageItem(storage: StorageLike, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function findMatchingTrip(
  trips: readonly PlannerTrip[],
  city: string,
  cityEn: string,
): PlannerTrip | null {
  return trips.find((trip) => citiesMatch(trip.city, city, cityEn)) ?? null;
}

function hasOpenSlotInTrip(trip: PlannerTrip): boolean {
  if (trip.days.some((day) => day.length < MAX_STOPS_PER_DAY)) return true;
  return trip.days.length < MAX_DAYS_PER_TRIP;
}

/**
 * Inspects local planner storage before writing so the UI can clearly tell the user
 * whether items will go into an existing same-city trip, create a new local trip,
 * require creating a trip because only other-city trips exist, or fail due to blocked storage.
 */
export function inspectPlannerTarget(
  city: string,
  cityEn = "",
  options: AskSavvyPlannerOptions = {},
): PlannerTargetInspection {
  const locale: SiteLang = options.locale ?? "zh-Hant";
  const cleanCity = sanitizePlannerText(city, MAX_TRIP_CITY_LEN) || "台北";
  const cleanCityEn = sanitizePlannerText(cityEn, MAX_TRIP_CITY_LEN) || cleanCity;
  const suggestedTripTitle = buildSuggestedTripTitle(cleanCity, cleanCityEn, locale);
  const plannerWorkspaceHref = getPlannerWorkspaceHref(locale);
  const plannerCreateHref = getPlannerWorkspaceHref(locale, { createNew: true });

  const storage = resolveStorage(options.storage);
  if (!storage) {
    return {
      kind: "storage-blocked",
      city: cleanCity,
      cityEn: cleanCityEn,
      targetTripId: null,
      targetTripTitle: null,
      suggestedTripTitle,
      otherCities: [],
      isDefaultSeedTrip: false,
      plannerWorkspaceHref,
      plannerCreateHref,
    };
  }

  const rawRead = safeReadStorageItem(storage, PLANNER_STORAGE_KEY);
  if (!rawRead.ok) {
    return {
      kind: "storage-blocked",
      city: cleanCity,
      cityEn: cleanCityEn,
      targetTripId: null,
      targetTripTitle: null,
      suggestedTripTitle,
      otherCities: [],
      isDefaultSeedTrip: false,
      plannerWorkspaceHref,
      plannerCreateHref,
    };
  }

  const isUnseeded = rawRead.value === null;
  const trips = parseStoredTrips(rawRead.value);

  if (trips.length === 0) {
    return {
      kind: "will-create-local",
      city: cleanCity,
      cityEn: cleanCityEn,
      targetTripId: null,
      targetTripTitle: null,
      suggestedTripTitle,
      otherCities: [],
      isDefaultSeedTrip: false,
      plannerWorkspaceHref,
      plannerCreateHref,
    };
  }

  const match = findMatchingTrip(trips, cleanCity, cleanCityEn);
  if (match) {
    return {
      kind: "existing-same-city",
      city: cleanCity,
      cityEn: cleanCityEn,
      targetTripId: match.id,
      targetTripTitle: match.title,
      suggestedTripTitle,
      otherCities: [],
      isDefaultSeedTrip: isUnseeded,
      plannerWorkspaceHref: getPlannerWorkspaceHref(locale, { tripId: match.id }),
      plannerCreateHref,
    };
  }

  const otherCities = Array.from(
    new Set(trips.map((t) => t.city.trim()).filter((c) => c.length > 0)),
  );

  return {
    kind: "other-city-only",
    city: cleanCity,
    cityEn: cleanCityEn,
    targetTripId: null,
    targetTripTitle: null,
    suggestedTripTitle,
    otherCities,
    isDefaultSeedTrip: isUnseeded,
    plannerWorkspaceHref,
    plannerCreateHref,
  };
}

function verifyPersistedPlace(
  storage: StorageLike,
  tripId: string,
  saveKey: string,
): boolean {
  const verifyTripsRead = safeReadStorageItem(storage, PLANNER_STORAGE_KEY);
  const verifyCustomRead = safeReadStorageItem(storage, PLANNER_CUSTOM_PLACES_KEY);
  if (!verifyTripsRead.ok || !verifyCustomRead.ok) {
    return false;
  }
  const verifiedTrips = parseStoredTrips(verifyTripsRead.value);
  const verifiedCustom = parseStoredCustomPlaces(verifyCustomRead.value);
  const verifiedTarget = verifiedTrips.find((t) => t.id === tripId);
  const confirmedInTrip = Boolean(
    verifiedTarget && verifiedTarget.days.some((day) => day.includes(saveKey)),
  );
  const confirmedInCustom = Object.hasOwn(verifiedCustom, saveKey);
  return confirmedInTrip && confirmedInCustom;
}

function classifySaveStatus(
  addedCount: number,
  alreadyExistsCount: number,
  failed: readonly AskSavvySaveFailedItem[],
): AskSavvySaveStatus {
  if (failed.length === 0) {
    if (addedCount > 0) return "saved";
    return "already-exists";
  }
  if (addedCount > 0 || alreadyExistsCount > 0) {
    return "partial";
  }
  if (failed.every((item) => item.reason === "cross-city-blocked")) {
    return "cross-city-blocked";
  }
  if (failed.every((item) => item.reason === "storage-blocked")) {
    return "storage-blocked";
  }
  return "failed";
}

/**
 * Saves selected places item-by-item into local planner storage using exact
 * `ed-<slug>-<originalIndex>` keys, then reads back storage per item to verify
 * persistence. Preserves existing trip days, notes, and other stops.
 */
export function savePlacesToPlanner(
  places: readonly AskSavvyPlace[],
  options: AskSavvyPlannerOptions = {},
): AskSavvySaveReport {
  const locale: SiteLang = options.locale ?? "zh-Hant";
  const plannerWorkspaceHref = getPlannerWorkspaceHref(locale);
  const plannerCreateHref = getPlannerWorkspaceHref(locale, { createNew: true });
  const sourceGuideHref = places[0]?.guideHref ?? null;

  if (places.length === 0) {
    return {
      status: "failed",
      targetTripId: null,
      targetTripTitle: null,
      createdNewTrip: false,
      added: [],
      alreadyExists: [],
      failed: [],
      sourceGuideHref,
      plannerWorkspaceHref,
      plannerCreateHref,
    };
  }

  // Deduplicate incoming request by saveKey while preserving order.
  const uniquePlaces: AskSavvyPlace[] = [];
  const seenKeys = new Set<string>();
  for (const place of places) {
    const key = place.saveKey?.trim();
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    uniquePlaces.push(place);
  }

  const firstPlace = uniquePlaces[0];
  const inspection = inspectPlannerTarget(firstPlace.city, firstPlace.cityEn, options);

  if (inspection.kind === "storage-blocked") {
    return {
      status: "storage-blocked",
      targetTripId: null,
      targetTripTitle: null,
      createdNewTrip: false,
      added: [],
      alreadyExists: [],
      failed: uniquePlaces.map((place) => ({ place, reason: "storage-blocked" })),
      sourceGuideHref,
      plannerWorkspaceHref,
      plannerCreateHref,
    };
  }

  if (inspection.kind === "other-city-only" && !options.createNewTripOnCrossCity) {
    return {
      status: "cross-city-blocked",
      targetTripId: null,
      targetTripTitle: null,
      createdNewTrip: false,
      added: [],
      alreadyExists: [],
      failed: uniquePlaces.map((place) => ({ place, reason: "cross-city-blocked" })),
      sourceGuideHref,
      plannerWorkspaceHref,
      plannerCreateHref,
    };
  }

  const storage = resolveStorage(options.storage);
  if (!storage) {
    return {
      status: "storage-blocked",
      targetTripId: null,
      targetTripTitle: null,
      createdNewTrip: false,
      added: [],
      alreadyExists: [],
      failed: uniquePlaces.map((place) => ({ place, reason: "storage-blocked" })),
      sourceGuideHref,
      plannerWorkspaceHref,
      plannerCreateHref,
    };
  }

  const added: AskSavvyPlace[] = [];
  const alreadyExists: AskSavvyPlace[] = [];
  const failed: AskSavvySaveFailedItem[] = [];

  let resolvedTripId: string | null = inspection.targetTripId;
  let resolvedTripTitle: string | null = inspection.targetTripTitle;
  let createdNewTrip = false;

  for (const place of uniquePlaces) {
    if (!isSafePlannerKey(place.saveKey)) {
      failed.push({ place, reason: "invalid-place" });
      continue;
    }

    const tripsRead = safeReadStorageItem(storage, PLANNER_STORAGE_KEY);
    const customRead = safeReadStorageItem(storage, PLANNER_CUSTOM_PLACES_KEY);
    if (!tripsRead.ok || !customRead.ok) {
      failed.push({ place, reason: "storage-blocked" });
      continue;
    }

    let trips = parseStoredTrips(tripsRead.value);
    const customPlaces = parseStoredCustomPlaces(customRead.value);

    // Resolve or create target trip cleanly.
    let targetTrip: PlannerTrip | null =
      resolvedTripId ? trips.find((t) => t.id === resolvedTripId) ?? null : null;

    if (!targetTrip) {
      targetTrip = findMatchingTrip(trips, place.city, place.cityEn);
    }

    if (!targetTrip) {
      if (trips.length === 0 || options.createNewTripOnCrossCity) {
        const createdRes = createPlannerTrip(trips, {
          title: inspection.suggestedTripTitle,
          city: inspection.city,
          daysCount: 1,
        });
        if (!createdRes.created) {
          failed.push({ place, reason: "write-failed" });
          continue;
        }
        trips = createdRes.trips;
        targetTrip = createdRes.created;
        createdNewTrip = true;
      } else {
        failed.push({ place, reason: "cross-city-blocked" });
        continue;
      }
    }

    resolvedTripId = targetTrip.id;
    resolvedTripTitle = targetTrip.title;

    const saveKey = place.saveKey.trim();
    const alreadyInTrip = targetTrip.days.some((day) => day.includes(saveKey));

    if (alreadyInTrip) {
      // Ensure custom place card metadata exists without mutating trip days/notes,
      // and verify BOTH trip stop key and custom-place metadata via read-back.
      if (!Object.hasOwn(customPlaces, saveKey)) {
        const repairedCustomPlaces: Record<string, PlannerPlace> = {
          ...customPlaces,
          [saveKey]: toPlannerPlace(place),
        };
        const repairWritten = safeWriteStorageItem(
          storage,
          PLANNER_CUSTOM_PLACES_KEY,
          JSON.stringify(repairedCustomPlaces),
        );
        if (!repairWritten) {
          failed.push({ place, reason: "write-failed" });
          continue;
        }
        if (!verifyPersistedPlace(storage, targetTrip.id, saveKey)) {
          failed.push({ place, reason: "readback-missing" });
          continue;
        }
      }
      alreadyExists.push(place);
      continue;
    }

    if (!hasOpenSlotInTrip(targetTrip)) {
      failed.push({ place, reason: "trip-full" });
      continue;
    }

    // Write custom place metadata first.
    const nextCustomPlaces: Record<string, PlannerPlace> = {
      ...customPlaces,
      [saveKey]: toPlannerPlace(place),
    };
    const customWritten = safeWriteStorageItem(
      storage,
      PLANNER_CUSTOM_PLACES_KEY,
      JSON.stringify(nextCustomPlaces),
    );
    if (!customWritten) {
      failed.push({ place, reason: "storage-blocked" });
      continue;
    }

    // Append stop into first open day (or add a day if under MAX_DAYS_PER_TRIP), preserving all existing days & notes.
    const openDayIdx = targetTrip.days.findIndex((day) => day.length < MAX_STOPS_PER_DAY);
    let updatedTrips: PlannerTrip[];
    if (openDayIdx >= 0) {
      updatedTrips = addStopToTripDay(trips, targetTrip.id, openDayIdx, saveKey);
    } else {
      const withExtraDay = addDayToTrip(trips, targetTrip.id);
      updatedTrips = addStopToTripDay(
        withExtraDay,
        targetTrip.id,
        targetTrip.days.length,
        saveKey,
      );
    }

    const tripsWritten = safeWriteStorageItem(
      storage,
      PLANNER_STORAGE_KEY,
      JSON.stringify(updatedTrips),
    );
    if (!tripsWritten) {
      failed.push({ place, reason: "write-failed" });
      continue;
    }

    // Strict per-item read-back verification from storage.
    if (verifyPersistedPlace(storage, targetTrip.id, saveKey)) {
      added.push(place);
    } else {
      failed.push({ place, reason: "readback-missing" });
    }
  }

  const status = classifySaveStatus(added.length, alreadyExists.length, failed);
  const finalWorkspaceHref = resolvedTripId
    ? getPlannerWorkspaceHref(locale, { tripId: resolvedTripId })
    : plannerWorkspaceHref;

  return {
    status,
    targetTripId: resolvedTripId,
    targetTripTitle: resolvedTripTitle,
    createdNewTrip,
    added,
    alreadyExists,
    failed,
    sourceGuideHref,
    plannerWorkspaceHref: finalWorkspaceHref,
    plannerCreateHref,
  };
}

/**
 * Retries ONLY the failed items from a previous save report, preserving already-added
 * items without re-writing or duplicating them.
 */
export function retryFailedPlannerSave(
  previousReport: AskSavvySaveReport,
  options: AskSavvyPlannerOptions = {},
): AskSavvySaveReport {
  const failedPlaces = previousReport.failed.map((item) => item.place);
  if (failedPlaces.length === 0) {
    return previousReport;
  }
  return savePlacesToPlanner(failedPlaces, options);
}
