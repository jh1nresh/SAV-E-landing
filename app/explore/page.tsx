import type { Metadata } from "next";
import {
  getExploreAffiliatesForCity,
  type AffiliateItem,
} from "../../lib/affiliates";
import {
  buildExploreIndexFaq,
  buildExploreIndexSchema,
} from "../../lib/explore-seo.mjs";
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
  "過濾業配與公關文的真實社群美食地圖。整合 @savvysave_、@zeke_6973 與跨平台無業配口碑，涵蓋台灣與中國大陸 30 城市（台北、上海、北京、深圳、成都、廣州、台南等），一次看英文摘要、必點招牌、好評亮點、老實說注意事項與進大陸打車／地鐵／海外支付資訊。";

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

  const mainlandCityIds = new Set<string>();
  for (const place of pack.places) {
    if (place.region_jurisdiction === "CN_MAINLAND") {
      mainlandCityIds.add(place.city);
    }
  }
  const taiwanCities = cities.filter((city) => !mainlandCityIds.has(city.id));
  const mainlandCities = cities.filter((city) => mainlandCityIds.has(city.id));

  const cityLabelsById: Record<string, { labelEn: string }> = {};
  for (const city of cities) {
    cityLabelsById[city.id] = { labelEn: city.labelEn };
  }

  const faqs = buildExploreIndexFaq({ summary: pack.summary, cities });
  const schema = buildExploreIndexSchema({
    origin: SITE_ORIGIN,
    title: EXPLORE_TITLE,
    description: EXPLORE_DESCRIPTION,
    generatedAt: pack.generated_at,
    summary: pack.summary,
    initialPlaces,
    cityLabelsById,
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
        summary={pack.summary}
        affiliatesByCity={affiliatesByCity}
      >
        <nav
          className="explore-city-hubs"
          aria-label="Browse all 30 ad-free city food guides"
        >
          <h2>
            Browse All {cities.length} Ad-Free City Guides · 依城市看無業配專頁
          </h2>

          <h3 className="explore-city-hubs__subhead">
            Taiwan ({taiwanCities.length} Cities · 台灣縣市)
          </h3>
          <ul className="explore-city-hubs__grid">
            {taiwanCities.map((city) => (
              <li key={city.id}>
                <a className="explore-city-hubs__link" href={`/explore/${city.id}`}>
                  <span>
                    {city.labelEn} · {city.labelZh}
                  </span>
                  <span className="explore-pill__count">{city.count}</span>
                </a>
              </li>
            ))}
          </ul>

          <h3 className="explore-city-hubs__subhead">
            Mainland China ({mainlandCities.length} Cities · 中國大陸城市)
          </h3>
          <ul className="explore-city-hubs__grid">
            {mainlandCities.map((city) => (
              <li key={city.id}>
                <a className="explore-city-hubs__link" href={`/explore/${city.id}`}>
                  <span>
                    {city.labelEn} · {city.labelZh}
                  </span>
                  <span className="explore-pill__count">{city.count}</span>
                </a>
              </li>
            ))}
          </ul>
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
