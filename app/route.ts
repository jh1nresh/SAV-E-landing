import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isEnglishLandingLang, renderLandingHtml } from "../lib/landing-ssr.mjs";
import { applyWorkspaceDownloadUrls } from "./site";

const landingZh = applyWorkspaceDownloadUrls(
  readFileSync(join(process.cwd(), "public/landing/index.html"), "utf8"),
);
const landingEn = renderLandingHtml(landingZh, "en");

// Serve the flagship Travel Poster landing page with CDN caching; Markdown
// responses are handled separately in proxy.ts with private, no-store.
export function GET(request?: Request) {
  const lang = request ? new URL(request.url).searchParams.get("lang") : null;
  const html = isEnglishLandingLang(lang) ? landingEn : landingZh;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "Vary": "Accept",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
