import { buildSitemapXmlResponse, getPlaceSitemapEntries } from "../sitemap";

export const dynamic = "force-static";

export function GET(): Response {
  return buildSitemapXmlResponse(getPlaceSitemapEntries());
}
