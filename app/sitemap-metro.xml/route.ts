import { buildSitemapXmlResponse, getMetroSitemapEntries } from "../sitemap";

export const dynamic = "force-static";

export function GET(): Response {
  return buildSitemapXmlResponse(getMetroSitemapEntries());
}
