import type { Metadata } from "next";
import {
  EXPLORE_AFFILIATE_BUCKETS,
  getExploreAffiliatesForCity,
  type AffiliateItem,
} from "../../lib/affiliates";
import { buildAffiliateOutboundHref } from "../../lib/affiliate-outbound.mjs";
import { groupCitiesByRegion } from "../../lib/explore-cities.mjs";
import {
  buildExploreIndexFaq,
  buildExploreIndexSchema,
} from "../../lib/explore-seo.mjs";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { getFoodStations, getShanghaiFoodStations } from "../../lib/metro";
import { SITE_ORIGIN } from "../../lib/site-content";
import { parseSiteLangStrict } from "../site";
import {
  getInitialFeaturedSocialPlaces,
  getSocialPlaceSummary,
} from "../../lib/social-places";
import { guideMetadata } from "../zh-tw/guides/content";
import { travelGuides } from "../zh-tw/travel/content";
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

export default async function ExplorePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const params = await searchParams;
  const query = Array.isArray(params.q) ? params.q[0] : params.q;
  const socialSummary = getSocialPlaceSummary();
  const initialPlaces = getInitialFeaturedSocialPlaces(16).map((place) => ({
    ...place,
    links: place.links.slice(0, 3),
  }));
  const creators = socialSummary.top_creators;
  const cities = socialSummary.city_facets;
  const taipeiMetroCount = getFoodStations().length;
  const shanghaiMetroCount = getShanghaiFoodStations().length;
  const travelGuideCount = travelGuides.length;

  // Only serialize the unique affiliate seed buckets (~8 keys) instead of duplicating
  // fallback arrays per city — keeps explore.html well under 500 KB even at 73+ cities.
  // Convert hrefs to same-origin /api/out before RSC serialization so raw tp.media
  // URLs are never embedded in SSR HTML payloads.
  const affiliatesByCity: Record<string, AffiliateItem[]> = {};
  for (const bucket of EXPLORE_AFFILIATE_BUCKETS) {
    affiliatesByCity[bucket] = getExploreAffiliatesForCity(bucket).map((item) => ({
      ...item,
      href: buildAffiliateOutboundHref({
        href: item.href,
        merchant: item.merchant,
        subId: item.subId,
      }),
    }));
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
        initialLang={parseSiteLangStrict(Array.isArray(params.lang) ? params.lang[0] : params.lang)}
        initialQuery={query?.trim()}
        initialCity={Array.isArray(params.city) ? params.city[0] : params.city}
        initialPlaceId={Array.isArray(params.place) ? params.place[0] : params.place}
        initialPlanner={params.tab === "planner"}
        initialPlaces={initialPlaces}
        creators={creators}
        cities={cities}
        summary={socialSummary.summary}
        affiliatesByCity={affiliatesByCity}
        taipeiMetroCount={taipeiMetroCount}
        shanghaiMetroCount={shanghaiMetroCount}
        travelGuideCount={travelGuideCount}
        cityDirectory={
          <nav
            id="explore-all-cities"
            className="explore-city-hubs"
            aria-label={`Browse all ${cities.length} ad-free city food guides`}
          >
            <h2>
              依城市瀏覽無業配美食專頁 · {cities.length} Cities
            </h2>

            {regionGroups.map(({ region, cities: groupCities }) => (
              <details
                key={region.id}
                open
                className="explore-region-group"
              >
                <summary className="explore-region-group__summary">
                  <span>
                    {region.labelZh} · {region.labelEn}{" "}
                    <span className="explore-region-group__meta">
                      ({groupCities.length})
                    </span>
                  </span>
                </summary>
                <ul className="explore-city-hubs__grid">
                  {groupCities.map((city) => (
                    <li key={city.id}>
                      <a
                        className="explore-city-hubs__link"
                        href={`/explore/${city.id}`}
                      >
                        <span>
                          {city.labelZh} · {city.labelEn}
                        </span>
                        <span className="explore-city-hubs__count">{city.count}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </nav>
        }
      >
        <section className="explore-faq" aria-labelledby="explore-faq-heading">
          <h2 id="explore-faq-heading">
            常見問題 · Frequently Asked Questions
          </h2>
          <div className="explore-faq__list">
            {faqs.map((faq) => (
              <details
                key={faq.question}
                className="explore-faq__item"
              >
                <summary className="explore-faq__q" lang="en">
                  <span>{faq.question}</span>
                </summary>
                <p className="explore-faq__a" lang="en">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </ExploreClient>
    </>
  );
}
