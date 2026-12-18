import { buildSitemapXmlResponse, getCoreSitemapEntries } from "../sitemap";

export const dynamic = "force-static";

export function GET(): Response {
  return buildSitemapXmlResponse(getCoreSitemapEntries());
}
