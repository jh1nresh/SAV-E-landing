import type { SiteLang } from "./site-lang.mjs";

export type AppReleaseState = "prelaunch" | "live";
export type TestFlightState = "open" | "full" | "closed";

export const APP_STORE_ID: string;
export const DEFAULT_APP_STORE_URL: string;
export const DEFAULT_TESTFLIGHT_URL: string;
export const APP_STORE_URL: string;
export const TESTFLIGHT_URL: string;

export const APP_RELEASE_STATE: AppReleaseState;
export const TESTFLIGHT_STATE: TestFlightState;

export type AppCtaCopy = {
  navbarLabel: string;
  storePrimaryLabel: string;
  storeSubnote: string;
  testflightLabel: string;
  testflightDirectEnabled: boolean;
  saveIntentLabel: string;
  saveIntentHref: string;
  saveIntentSwap: "testflight-url" | "appstore-url";
  schemaAvailability: "https://schema.org/PreOrder" | "https://schema.org/InStock";
  iosOnlyBadge: string;
};

export function resolveReleaseState(raw?: string | null): AppReleaseState;
export function resolveTestFlightState(
  raw?: string | null,
  releaseState?: AppReleaseState | string | null,
): TestFlightState;
export function getAppCtaCopy(
  lang: SiteLang,
  releaseState?: AppReleaseState,
  tfState?: TestFlightState,
): AppCtaCopy;
