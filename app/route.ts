import { readFileSync } from "node:fs";
import { join } from "node:path";
import { applyWorkspaceDownloadUrls } from "./site";

const landing = applyWorkspaceDownloadUrls(
  readFileSync(join(process.cwd(), "public/landing/index.html"), "utf8"),
);

// Serve the flagship Travel Poster landing page with CDN caching; Markdown
// responses are handled separately in proxy.ts with private, no-store.
export function GET() {
  return new Response(landing, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "Vary": "Accept",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
