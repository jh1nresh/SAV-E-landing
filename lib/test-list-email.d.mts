import type { AppReleaseState, TestFlightState } from "./release-state.mjs";

export const APP_STORE_ID: string;
export const DEFAULT_APP_STORE_URL: string;
export const APP_STORE_URL: string;
export const DEFAULT_TESTFLIGHT_URL: string;
export const TESTFLIGHT_URL: string;
export const SAVVY_ICON_URL: string;
export type SavvySocialPlatform = "threads" | "instagram" | "xiaohongshu" | "substack";
export const SAVVY_SOCIAL_LINKS: ReadonlyArray<{
  id: SavvySocialPlatform;
  label: string;
  url: string;
  iconUrl: string;
}>;
export const confirmationSubject: string;
export const confirmationText: string;
export function normalizeSameOriginPagePath(value: unknown): string | null;
export function confirmationTextFor(
  testflightUrl?: string,
  appStoreUrl?: string,
  pagePath?: string | null,
  options?: {
    releaseState?: AppReleaseState;
    testflightState?: TestFlightState;
  },
): string;
export function confirmationHtml(
  iconUrl?: string,
  options?: {
    unsubscribeUrl?: string;
    socialIconUrls?: Partial<Record<SavvySocialPlatform, string>>;
    appStoreUrl?: string;
    testflightUrl?: string;
    pagePath?: string | null;
    releaseState?: AppReleaseState;
    testflightState?: TestFlightState;
  },
): string;
