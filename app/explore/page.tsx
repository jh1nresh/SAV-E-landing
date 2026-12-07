import type { Metadata } from "next";
import {
  getExploreAffiliatesForCity,
  type AffiliateItem,
} from "../../lib/affiliates";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { SITE_ORIGIN } from "../../lib/site-content";
import {
  getInitialFeaturedSocialPlaces,
  getSocialCities,
  getSocialCreators,
  getSocialPlacePack,
} from "../../lib/social-places";
import { guideMetadata } from "../zh-tw/guides/content";
import ExploreClient from "./ExploreClient";
import "../zh-tw/guides/guides.css";
import "./explore.css";

const EXPLORE_TITLE = "無業配創作者美食地圖｜台北・上海・北京・廣深蓉真實口碑｜Savvy";
const EXPLORE_DESCRIPTION =
  "過濾業配與公關文的真實社群美食地圖。整合 @savvysave_、@zeke_6973 與跨平台無業配口碑，涵蓋台北、上海、北京、深圳、成都、廣州，一次看好評亮點、老實說注意事項與進大陸打車／地鐵／海外支付資訊。";

export const metadata: Metadata = guideMetadata(
  EXPLORE_TITLE,
  EXPLORE_DESCRIPTION,
  "/explore",
);

export default function ExplorePage() {
  const pack = getSocialPlacePack();
  const initialPlaces = getInitialFeaturedSocialPlaces(16).map((place) => ({
    ...place,
    links: place.links.slice(0, 3),
  }));
  const creators = getSocialCreators(24);
  const cities = getSocialCities();

  const affiliatesByCity: Record<string, AffiliateItem[]> = {
    all: getExploreAffiliatesForCity("all"),
  };
  for (const city of cities) {
    affiliatesByCity[city.id] = getExploreAffiliatesForCity(city.id);
  }

  const canonicalUrl = `${SITE_ORIGIN}/explore`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonicalUrl}#collection`,
        name: EXPLORE_TITLE,
        description: EXPLORE_DESCRIPTION,
        url: canonicalUrl,
        inLanguage: "zh-Hant",
        dateModified: pack.generated_at,
        mainEntity: { "@id": `${canonicalUrl}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${canonicalUrl}#itemlist`,
        numberOfItems: pack.summary.total_places,
        itemListElement: initialPlaces.slice(0, 20).map((place, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: place.canonical_name,
          url: `${canonicalUrl}#${place.savvy_place_id}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "無業配創作者地圖", item: canonicalUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <ExploreClient
        initialPlaces={initialPlaces}
        creators={creators}
        cities={cities}
        summary={pack.summary}
        affiliatesByCity={affiliatesByCity}
      />
    </>
  );
}
