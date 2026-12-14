import { readFileSync } from "node:fs";
import { join } from "node:path";
import { applyWorkspaceDownloadUrls, injectStaticAttributionMeta } from "../site";

const plannerHtml = applyWorkspaceDownloadUrls(
  readFileSync(join(process.cwd(), "public/trips/index.html"), "utf8"),
).replace(
  '<link rel="canonical" href="https://savvy.jeezlabs.io/">',
  '<link rel="canonical" href="https://savvy.jeezlabs.io/planner">',
);

export function GET() {
  return new Response(injectStaticAttributionMeta(plannerHtml), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "Vary": "Accept",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
