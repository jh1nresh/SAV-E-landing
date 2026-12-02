import type { ReactNode } from "react";
import { taipeiDate } from "../../lib/metro-logic.mjs";
import { SITE_ORIGIN } from "../../lib/site-content";
import { CityHeroMap } from "./CityHeroMap";
import { MetroHeading } from "./MetroHeading";
import "./hero-map.css";
import "./map-page.css";

export function metroHubSchema({
  path,
  title,
  description,
  stations,
  breadcrumbs,
}: {
  path: string;
  title: string;
  description: string;
  stations: readonly { slug: string; name: string }[];
  breadcrumbs: readonly { name: string; path: string }[];
}) {
  const url = `${SITE_ORIGIN}${path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: title,
        description,
        url,
        inLanguage: "zh-Hant",
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        numberOfItems: stations.length,
        itemListElement: stations.map((station, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: station.name,
          url: `${SITE_ORIGIN}/metro/${station.slug}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: breadcrumbs.map((crumb, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: crumb.name,
          item: `${SITE_ORIGIN}${crumb.path}`,
        })),
      },
    ],
  };
}

export default function MetroMapPage({ children, city }: { children?: ReactNode; city?: "taipei" | "shanghai" }) {
  return (
    <main className="metro-map-page" id="hero">
      <MetroHeading city={city} />
      <CityHeroMap clock={taipeiDate()} />
      <a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" data-testid="osm-attribution">
        Map data © OpenStreetMap contributors
      </a>
      {children}
    </main>
  );
}
