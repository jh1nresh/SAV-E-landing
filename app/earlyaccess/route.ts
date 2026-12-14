import { readFileSync } from "node:fs";
import { join } from "node:path";
import { applyWorkspaceDownloadUrls, injectStaticAttributionMeta } from "../site";

const rawWorkspace = applyWorkspaceDownloadUrls(
  readFileSync(join(process.cwd(), "public/trips/index.html"), "utf8"),
);

const earlyAccessHtml = rawWorkspace
  .replace(
    '<link rel="canonical" href="https://savvy.jeezlabs.io/">',
    '<link rel="canonical" href="https://savvy.jeezlabs.io/earlyaccess">',
  )
  .replace(
    '<link rel="alternate" type="text/markdown" href="https://savvy.jeezlabs.io/index.md">',
    '<link rel="alternate" type="text/markdown" href="https://savvy.jeezlabs.io/earlyaccess.md">',
  )
  .replace(
    '<meta property="og:url" content="https://savvy.jeezlabs.io/">',
    '<meta property="og:url" content="https://savvy.jeezlabs.io/earlyaccess">',
  )
  .replace(
    '<meta property="og:title" content="Savvy 美食地圖收藏 App｜把想去的地方存成地圖">',
    '<meta property="og:title" content="加入 Savvy TestFlight 搶先測試 · Pre-Order on App Store">',
  )
  .replace(
    '<meta property="og:description" content="用 Savvy 儲存社群貼文連結，確認地點後收藏到地圖，把想去的地方排進行程。">',
    '<meta property="og:description" content="留下 Email 立即取得 Savvy iOS TestFlight 搶先試用邀請，同時前往 App Store 免費預購。">',
  );

// Serve the homepage workspace HTML at /earlyaccess; savvy-workspace-motion.js
// automatically opens the waitlist email modal on this route.
export function GET() {
  return new Response(injectStaticAttributionMeta(earlyAccessHtml), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "Vary": "Accept",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
