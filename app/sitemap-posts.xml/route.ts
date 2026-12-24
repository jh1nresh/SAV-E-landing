import { buildSitemapXmlResponse, getPostsSitemapEntries } from "../sitemap";

export const dynamic = "force-static";

export function GET(): Response {
  return buildSitemapXmlResponse(getPostsSitemapEntries());
}
