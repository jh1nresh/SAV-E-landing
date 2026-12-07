export const TESTFLIGHT_URL: string;
export const SAVVY_ICON_URL: string;
export const SAVVY_SOCIAL_LINKS: ReadonlyArray<{ label: string; url: string }>;
export const confirmationSubject: string;
export const confirmationText: string;
export function confirmationHtml(
  iconUrl?: string,
  options?: { unsubscribeUrl?: string },
): string;
