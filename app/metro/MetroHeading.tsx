"use client";

import { useSiteLang } from "../SiteChrome";

/** Single localized H1 for /metro and /shanghai so SSR has one H1 and client switches cleanly. */
export function MetroHeading() {
  const { lang } = useSiteLang();
  return <h1>{lang === "en" ? "Metro food map" : "捷運美食地圖"}</h1>;
}
