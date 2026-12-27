import { NextRequest, NextResponse } from "next/server";
import { negotiate } from "./lib/negotiate.mjs";
import { publicProblem } from "./lib/public-api";
import { getLlmsFullText, getLlmsText, markdownFor, notFoundMarkdown } from "./lib/markdown";
import { resolveCanonicalRedirectPath } from "./lib/canonical-redirects.mjs";
import { localeFromPathname, localePathPrefix, parseSiteLangStrict } from "./lib/site-lang.mjs";
import { SITE_ORIGIN } from "./lib/site-content";

const PUBLIC_STATIC_PATHS = [
  "/BingSiteAuth.xml",
  "/googleca8b7a9a2166aad6.html",
  "/850b3fcf1638fd2912636c027536fcaa.txt",
  "/robots.txt",
  "/sitemap.xml",
  "/sitemap-index.xml",
  "/sitemap-core.xml",
  "/sitemap-travel.xml",
  "/sitemap-metro.xml",
  "/sitemap-posts.xml",
  "/sitemap-places.xml",
  "/openapi.json",
  "/icon.png",
  "/og.png",
];

export const PUBLIC_HTML_CACHE = "public, s-maxage=3600, stale-while-revalidate=86400";
export const PUBLIC_DOC_CACHE = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";

export function isPublicCacheableHtmlPath(path: string): boolean {
  return (
    path === "/" ||
    path === "/app" ||
    path === "/zh-cn" ||
    path === "/en" ||
    path === "/ja" ||
    path === "/ko" ||
    path === "/metro" ||
    path.startsWith("/metro/") ||
    path === "/shanghai" ||
    path.startsWith("/shanghai/") ||
    path === "/threads" ||
    path === "/explore" ||
    path.startsWith("/explore/") ||
    path.startsWith("/place/") ||
    path.startsWith("/zh-tw/") ||
    path.startsWith("/zh-cn/") ||
    path.startsWith("/en/") ||
    path.startsWith("/ja/") ||
    path.startsWith("/ko/") ||
    ["/about", "/docs", "/contact", "/privacy", "/terms", "/support", "/earlyaccess"].includes(path)
  );
}

export function isAppShareRewritePath(path: string): boolean {
  return (
    path === "/p" ||
    path.startsWith("/p/") ||
    path === "/trip" ||
    path.startsWith("/trip/") ||
    path === "/list" ||
    path.startsWith("/list/") ||
    path === "/r" ||
    path.startsWith("/r/") ||
    path === "/u" ||
    path.startsWith("/u/") ||
    path === "/my" ||
    path.startsWith("/my/")
  );
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/api/public" || path.startsWith("/api/public/")) {
    if (path !== "/api/public/content") {
      const result = publicProblem(404, "endpoint_not_found", "This public API route does not exist.",
        "Use one of the routes listed in /openapi.json.");
      return request.method === "HEAD" ? new Response(null, { status: result.status, headers: result.headers }) : result;
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      return publicProblem(405, "method_not_allowed", "This endpoint only reads public content.",
        "Use GET with the path query parameter.", { Allow: "GET, HEAD, OPTIONS" });
    }
    return NextResponse.next();
  }
  if (path === "/api/v1" || path.startsWith("/api/v1/") || path === "/api/mcp" || path === "/api/out" || path.startsWith("/api/out/")) return NextResponse.next();
  if (!["GET", "HEAD"].includes(request.method)) return NextResponse.next();
  // Leave Next's transport, well-known metadata, and fixed-format resources to their existing handlers.
  if (path === "/.well-known" || path.startsWith("/.well-known/")) return NextResponse.next();
  if (/^\/posts\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9-]+\.(webp|png|jpg)$/.test(path)) return NextResponse.next();
  if (request.headers.has("rsc") || PUBLIC_STATIC_PATHS.includes(path)) return NextResponse.next();
  const respond = (
    body: string,
    status: number,
    type = "text/markdown",
    cacheControl = "private, no-store",
    extraHeaders?: Record<string, string>,
  ) =>
    new NextResponse(request.method === "HEAD" ? null : body, {
      status,
      headers: {
        "Content-Type": `${type}; charset=utf-8`,
        "Vary": "Accept",
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
        "Link": '</llms.txt>; rel="describedby"',
        ...extraHeaders,
      },
    });
  if (path === "/llms.txt") return respond(getLlmsText(), 200, "text/plain", PUBLIC_DOC_CACHE);
  if (path === "/llms-full.txt") return respond(getLlmsFullText(), 200, "text/plain", PUBLIC_DOC_CACHE);
  const explicit = path.endsWith(".md");
  const format = explicit ? "markdown" : negotiate(request.headers.get("accept"));
  if (!explicit && format !== "markdown" && isAppShareRewritePath(path)) return NextResponse.next();
  if (format === null) return respond("Available representations: text/html and text/markdown.\n", 406, "text/plain");
  if (format === "markdown") {
    const normalized =
      path === "/index.md"
        ? "/"
        : explicit
          ? path.endsWith("/.md") ? "" : path.slice(0, -3)
          : path === "/"
            ? "/"
            : path.replace(/\/$/, "");
    const redirectedDest = normalized ? resolveCanonicalRedirectPath(normalized) : null;
    if (redirectedDest) {
      const targetPath = explicit ? `${redirectedDest}.md` : redirectedDest;
      return NextResponse.redirect(new URL(targetPath, request.url), 301);
    }
    const body = normalized ? markdownFor(normalized) : null;
    const cacheControl = body && explicit ? PUBLIC_DOC_CACHE : "private, no-store";
    const canonicalUrl = normalized
      ? normalized === "/"
        ? `${SITE_ORIGIN}/`
        : `${SITE_ORIGIN}${normalized}`
      : null;
    const mdHeaders: Record<string, string> = {
      "X-Robots-Tag": "noindex, follow",
      ...(body && canonicalUrl
        ? { "Link": `</llms.txt>; rel="describedby", <${canonicalUrl}>; rel="canonical"` }
        : {}),
    };
    return respond(body ?? notFoundMarkdown, body ? 200 : 404, "text/markdown", cacheControl, mdHeaders);
  }
  // Canonicalize legacy `/?lang=` and `/app?lang=` entry links (e.g. US App Store sellerUrl
  // `https://savvy.jeezlabs.io?lang=en`, `/en/*` back-links, and `#app` redirects) onto their
  // locale-prefixed SSR routes (`/en`, `/en/app`, `/zh-cn`, `/ja`, `/ko`) while keeping UTMs.
  if (path === "/" || path === "/app") {
    const queryLang = parseSiteLangStrict(request.nextUrl.searchParams.get("lang"));
    if (
      queryLang &&
      queryLang !== "zh-Hant" &&
      !(path === "/" && /^(?:taipei|shanghai)$/.test(request.nextUrl.searchParams.get("city") ?? ""))
    ) {
      const targetUrl = new URL(request.url);
      const prefix = localePathPrefix(queryLang);
      targetUrl.pathname = path === "/" ? prefix : `${prefix}/app`;
      targetUrl.searchParams.delete("lang");
      const redirectResponse = NextResponse.redirect(targetUrl, 301);
      redirectResponse.headers.set("Vary", "Accept");
      return redirectResponse;
    }
  }
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(
    "x-savvy-locale",
    localeFromPathname(path) ?? "zh-Hant",
  );
  // Keep the app homepage static. Food discovery has its own date-sensitive render.
  if (request.nextUrl.searchParams.get("view") === "food" && ["/","/en","/ja","/ko","/zh-cn"].includes(path)) {
    const target = request.nextUrl.clone();
    target.pathname = "/discover/" + (localeFromPathname(path) ?? "zh-Hant");
    const food = NextResponse.rewrite(target, { request: { headers: requestHeaders } });
    food.headers.set("Vary", "Accept");
    food.headers.set("Cache-Control", "private, no-store");
    return food;
  }
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Vary", "Accept");
  if (!isPublicCacheableHtmlPath(path)) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  response.headers.set("Link", '</llms.txt>; rel="describedby"');
  return response;
}

export const config = { matcher: ["/((?!_next/|_expo/|assets/|landing/|metro/images/|trips/).*)"] };
