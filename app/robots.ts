import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "./zh-tw/guides/content";

export const PRIVATE_DISALLOW_PATHS = [
  "/r/",
  "/u/",
  "/my/",
  "/api/affiliate-click/",
  "/api/ai-referral/",
  "/api/out",
  "/api/out/",
] as const;

// Parameterized filter/locale/view duplicates that waste crawl budget without unique canonical content.
export const PARAMETER_DISALLOW_PATHS = [
  "/*?*place=",
  "/*?*city=",
  "/*?*lang=",
  "/*?*view=",
] as const;

// Explicit opt-in for major AI search, retrieval, and training crawlers.
// User-agent: * with Allow: / also permits crawlers not listed individually.
export const EXPLICIT_AI_CRAWLERS = [
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "Claude-SearchBot",
  "Claude-User",
  "ClaudeBot",
  "PerplexityBot",
  "Perplexity-User",
  "Bravebot",
  "Applebot",
  "Applebot-Extended",
  "Meta-ExternalAgent",
  "meta-webindexer",
  "meta-externalfetcher",
  "DuckAssistBot",
] as const;

export default function robots(): MetadataRoute.Robots {
  const disallow = [...PRIVATE_DISALLOW_PATHS, ...PARAMETER_DISALLOW_PATHS];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      ...EXPLICIT_AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow,
      })),
    ],
    sitemap: `${SITE_ORIGIN}/sitemap-index.xml`,
  };
}
