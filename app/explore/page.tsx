import type { Metadata } from "next";
import {
  EXPLORE_AFFILIATE_BUCKETS,
  getExploreAffiliatesForCity,
  type AffiliateItem,
} from "../../lib/affiliates";
import { groupCitiesByRegion } from "../../lib/explore-cities.mjs";
import {
  buildExploreIndexFaq,
  buildExploreIndexSchema,
} from "../../lib/explore-seo.mjs";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { SITE_ORIGIN } from "../../lib/site-content";
import {
  getInitialFeaturedSocialPlaces,
  getSocialPlaceSummary,
} from "../../lib/social-places";
import { guideMetadata } from "../zh-tw/guides/content";
import ExploreClient from "./ExploreClient";
import "../zh-tw/guides/guides.css";
import "./explore.css";

const EXPLORE_TITLE = "無業配創作者美食地圖｜台灣・大陸・日韓港澳澳美真實口碑｜Savvy";
const EXPLORE_DESCRIPTION =
  "過濾業配與公關文的真實社群美食地圖。整合 @savvysave_、@zeke_6973 與跨平台無業配口碑，涵蓋台北、上海、北京、深圳、成都、廣州、台南與海外熱門城市，一次看中英摘要、必點招牌、好評亮點、老實說注意事項與進大陸打車／地鐵／海外支付資訊。";

export const metadata: Metadata = guideMetadata(
  EXPLORE_TITLE,
  EXPLORE_DESCRIPTION,
  "/explore",
);

export default function ExplorePage() {
  const socialSummary = getSocialPlaceSummary();
  const initialPlaces = getInitialFeaturedSocialPlaces(16).map((place) => ({
    ...place,
    links: place.links.slice(0, 3),
  }));
  const creators = socialSummary.top_creators;
  const cities = socialSummary.city_facets;

  // Only serialize the unique affiliate seed buckets (~8 keys) instead of duplicating
  // fallback arrays per city — keeps explore.html well under 500 KB even at 73+ cities.
  const affiliatesByCity: Record<string, AffiliateItem[]> = {};
  for (const bucket of EXPLORE_AFFILIATE_BUCKETS) {
    affiliatesByCity[bucket] = getExploreAffiliatesForCity(bucket);
  }

  const regionGroups = groupCitiesByRegion(cities);
  const faqs = buildExploreIndexFaq({ summary: socialSummary.summary, cities });
  const schema = buildExploreIndexSchema({
    origin: SITE_ORIGIN,
    title: EXPLORE_TITLE,
    description: EXPLORE_DESCRIPTION,
    generatedAt: socialSummary.generated_at,
    summary: socialSummary.summary,
    initialPlaces,
    faqs,
  });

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
        summary={socialSummary.summary}
        affiliatesByCity={affiliatesByCity}
      >
        <nav
          className="explore-city-hubs"
          aria-label={`Browse all ${cities.length} ad-free city food guides`}
        >
          <h2>
            Browse All {cities.length} Ad-Free City Guides · 依城市看無業配專頁
          </h2>

          {regionGroups.map(({ region, cities: groupCities }) => (
            <div key={region.id}>
              <h3 className="explore-city-hubs__subhead">
                {region.labelEn} ({groupCities.length}{" "}
                {groupCities.length === 1 ? "City" : "Cities"} · {region.labelZh})
              </h3>
              <ul className="explore-city-hubs__grid">
                {groupCities.map((city) => (
                  <li key={city.id}>
                    <a
                      className="explore-city-hubs__link"
                      href={`/explore/${city.id}`}
                    >
                      <span>
                        {city.labelEn} · {city.labelZh}
                      </span>
                      <span className="explore-pill__count">{city.count}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <section className="explore-faq" aria-labelledby="explore-faq-heading">
          <h2 id="explore-faq-heading">
            Frequently Asked Questions · 關於無業配創作者地圖
          </h2>
          <dl className="explore-faq__list">
            {faqs.map((faq) => (
              <div key={faq.question} className="explore-faq__item">
                <dt className="explore-faq__q" lang="en">
                  {faq.question}
                </dt>
                <dd className="explore-faq__a" lang="en">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </ExploreClient>
    </>
  );
}
