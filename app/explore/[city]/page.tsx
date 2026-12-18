import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getExploreAffiliatesForCity,
  getExploreTopAffiliatesForCity,
} from "../../../lib/affiliates";
import { groupCitiesByRegion } from "../../../lib/explore-cities.mjs";
import {
  CITY_HUB_SSR_LIMIT,
  EXPLORE_CATEGORY_LABELS,
  EXPLORE_PRECISION_LABELS,
  buildCityHubFaq,
  buildCityHubMeta,
  buildCityHubSchema,
  computeCityHubStats,
  formatChinaKitInlineSummary,
} from "../../../lib/explore-seo.mjs";
import { safeJsonLd } from "../../../lib/metro-guide.mjs";
import { SITE_ORIGIN } from "../../../lib/site-content";
import {
  buildAppleMapsLink,
  getSocialCities,
  getSocialCityById,
  getSocialPlaceSummary,
  getVerifiedSocialPlaces,
} from "../../../lib/social-places";
import { APP_STORE_URL, TESTFLIGHT_URL } from "../../site";
import "../../components/booking-cta.css";
import "../../components/unbiased-consensus.css";
import "../../zh-tw/guides/guides.css";
import "../explore.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return getSocialCities().map((city) => ({ city: city.id }));
}

function resolveCityContext(rawCity: string) {
  const city = getSocialCityById(rawCity);
  if (!city) return null;
  const allCities = getSocialCities();

  const socialSummary = getSocialPlaceSummary();
  const cityPlaces = getVerifiedSocialPlaces({ city: city.id });
  const topPlaces = cityPlaces.slice(0, CITY_HUB_SSR_LIMIT).map((place) => ({
    ...place,
    links: place.links.slice(0, 2),
  }));
  const stats = computeCityHubStats(cityPlaces);
  const meta = buildCityHubMeta({
    origin: SITE_ORIGIN,
    city,
    topPlaces,
    stats,
  });
  const faqs = buildCityHubFaq({ city, topPlaces, stats });
  return {
    city,
    allCities,
    generatedAt: socialSummary.generated_at,
    cityPlaces,
    topPlaces,
    stats,
    meta,
    faqs,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city: rawCity } = await params;
  const ctx = resolveCityContext(rawCity);
  if (!ctx) notFound();

  const { meta } = ctx;
  const ogImageUrl = `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;

  return {
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical: meta.canonicalUrl,
      types: { "text/markdown": `${meta.canonicalUrl}.md` },
    },
    openGraph: {
      title: meta.title,
      description: meta.description,
      url: meta.canonicalUrl,
      type: "website",
      locale: "en_US",
      alternateLocale: ["zh_TW"],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${ctx.city.labelEn} (${ctx.city.labelZh}) — Savvy`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.description,
      images: [ogImageUrl],
    },
  };
}

export default async function ExploreCityHubPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city: rawCity } = await params;
  const ctx = resolveCityContext(rawCity);
  if (!ctx) notFound();

  const { city, allCities, generatedAt, topPlaces, stats, meta, faqs } = ctx;
  const schema = buildCityHubSchema({
    origin: SITE_ORIGIN,
    city,
    topPlaces,
    stats,
    meta,
    faqs,
    generatedAt,
  });
  const affiliateLocale =
    city.regionId === "tw" || city.regionId === "cn" ? "zh-Hant" : "en";
  const topAffiliates = getExploreTopAffiliatesForCity(city.id, { locale: affiliateLocale });
  const affiliates = getExploreAffiliatesForCity(city.id, { locale: affiliateLocale });

  const sameRegionCities = allCities.filter(
    (other) => other.id !== city.id && other.regionId === meta.regionId,
  );
  const otherRegionGroups = groupCitiesByRegion(
    allCities.filter((other) => other.id !== city.id && other.regionId !== meta.regionId),
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <main className="guide-shell explore-shell" lang="zh-Hant">
        <a className="guide-back" href="/explore">
          ← All {allCities.length} Cities · 返回無業配創作者地圖
        </a>

        <header className="guide-header">
          <p className="guide-eyebrow">
            AD-FREE LOCAL CONSENSUS · {meta.countryNameEn.toUpperCase()} · {city.labelZh}無業配美食地圖
          </p>
          <h1 className="guide-title">
            {meta.h1En} — {city.labelZh}無業配口碑
          </h1>
          <p className="guide-lead">
            {stats.totalPlaces} ad-free local spots in {city.labelEn} ({city.labelZh}) distilled from{" "}
            {stats.verifiedLinks} real 2025–2026 reviews across {stats.uniqueCreators} independent
            creators, with {stats.quarantinedLinks} suspected paid ads quarantined. Showing the top{" "}
            {topPlaces.length} consensus picks with English summaries and bilingual Point &amp; Order
            dishes.
          </p>
          <div className="explore-hub-cta-row">
            <a className="guide-button" href={`/explore?city=${city.id}`}>
              Search all {stats.totalPlaces} {city.labelEn} spots interactively →
            </a>
            {city.id === "taipei" && (
              <a className="explore-funnel__secondary" href="/metro">
                Taipei MRT 109-Station Food Guide →
              </a>
            )}
            {city.id === "shanghai" && (
              <a className="explore-funnel__secondary" href="/shanghai">
                Shanghai Metro Food Guide →
              </a>
            )}
            <a
              className="explore-funnel__secondary"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              Pre-Order on App Store ↗
            </a>
            <a
              className="explore-funnel__secondary"
              href={TESTFLIGHT_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Try Now on TestFlight ↗
            </a>
          </div>

          <div
            className="explore-stats"
            aria-label={`${city.labelEn} verification statistics`}
          >
            <div className="explore-stat">
              <span className="explore-stat__num">{stats.totalPlaces}</span>
              <span className="explore-stat__label">
                Verified Spots · 已核實地點
              </span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{stats.verifiedLinks}</span>
              <span className="explore-stat__label">
                Real Reviews · 無業配來源
              </span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{stats.uniqueCreators}</span>
              <span className="explore-stat__label">
                Creators · 獨立創作者
              </span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{stats.quarantinedLinks}</span>
              <span className="explore-stat__label">
                Ads Filtered · 攔截疑似業配
              </span>
            </div>
          </div>
        </header>

        {topAffiliates.length > 0 && (
          <aside
            className="booking-strip"
            aria-labelledby="city-top-booking-heading"
          >
            <div className="booking-strip__head">
              <div className="booking-strip__title-row">
                <span className="booking-strip__eyebrow" id="city-top-booking-heading">
                  {city.labelEn} Travel Essentials · {city.labelZh}行前快訂
                </span>
                <span className="booking-strip__disclosure">
                  Affiliate · 含合作連結，不影響售價
                </span>
              </div>
              <a className="booking-strip__more" href="#city-booking-heading">
                All partners ↓
              </a>
            </div>
            <div className="booking-strip__grid">
              {topAffiliates.map((item, index) => (
                <a
                  key={item.subId}
                  className={
                    index === 0
                      ? "booking-strip__card booking-strip__card--primary"
                      : "booking-strip__card"
                  }
                  href={item.href}
                  target="_blank"
                  rel="sponsored noopener noreferrer"
                  data-affiliate-subid={item.subId}
                  data-affiliate-merchant={item.merchant}
                  data-affiliate-surface="explore"
                  data-affiliate-slug={city.id}
                  data-affiliate-variant="top_strip"
                  data-affiliate-position={index}
                  data-affiliate-label={item.label}
                  data-affiliate-locale={affiliateLocale}
                >
                  <span className="booking-strip__body">
                    <span className="booking-strip__meta">
                      <span className="booking-strip__merchant">{item.merchantLabel}</span>
                      {item.badge && (
                        <span className="booking-strip__badge">{item.badge}</span>
                      )}
                    </span>
                    <span className="booking-strip__label">{item.label}</span>
                  </span>
                  <span
                    className={
                      index === 0
                        ? "booking-strip__cta booking-strip__cta--primary"
                        : "booking-strip__cta"
                    }
                  >
                    {item.ctaText ?? (affiliateLocale === "en" ? "Check price" : "查即時票價")}{" "}
                    <span aria-hidden="true">↗</span>
                  </span>
                </a>
              ))}
            </div>
          </aside>
        )}

        <section className="explore-hub-results" aria-labelledby="city-top-places-heading">
          <div className="explore-results-meta">
            <h2 id="city-top-places-heading" className="explore-hub-section-title">
              Top {topPlaces.length} Verified Spots in {city.labelEn} ({city.labelZh}精選排行)
            </h2>
            <a className="explore-card__action-link" href={`/explore?city=${city.id}`}>
              Filter all {stats.totalPlaces} {city.labelEn} spots →
            </a>
          </div>

          <div className="explore-grid">
            {topPlaces.map((place) => {
              const catLabel =
                EXPLORE_CATEGORY_LABELS[place.category] ?? EXPLORE_CATEGORY_LABELS.other;
              const precLabel =
                EXPLORE_PRECISION_LABELS[place.coord_precision] ??
                EXPLORE_PRECISION_LABELS.street;
              const enName = place.localized_names.en?.trim();
              const showSecondaryEn =
                enName &&
                enName.toLowerCase() !== place.canonical_name.trim().toLowerCase();
              const mustOrder = (place.unbiased_consensus.must_order ?? []).slice(0, 4);
              const highlightsEn = (
                place.unbiased_consensus.highlights_en?.length
                  ? place.unbiased_consensus.highlights_en
                  : place.unbiased_consensus.highlights
              ).slice(0, 2);
              const caveatsEn = (
                place.unbiased_consensus.caveats_en?.length
                  ? place.unbiased_consensus.caveats_en
                  : place.unbiased_consensus.caveats
              ).slice(0, 2);
              const kitSummary = formatChinaKitInlineSummary(place.inbound_china_kit);

              return (
                <article
                  key={place.savvy_place_id}
                  id={place.savvy_place_id}
                  className="explore-card explore-card--hub"
                >
                  <div className="explore-card__top">
                    <span className="explore-tag">
                      {catLabel.en} · {catLabel.zh}
                    </span>
                    {place.district && (
                      <span className="explore-tag">{place.district}</span>
                    )}
                    {place.region_jurisdiction === "CN_MAINLAND" && (
                      <span className="explore-tag explore-tag--cn">
                        China Survival Kit
                      </span>
                    )}
                    <span className="explore-tag">{precLabel.en}</span>
                  </div>

                  <h3 className="explore-card__title">
                    <a
                      className="explore-card__title-link"
                      href={`/place/${place.savvy_place_id}`}
                    >
                      {place.canonical_name}
                    </a>
                  </h3>
                  {showSecondaryEn && (
                    <p className="explore-card__sub" lang="en">
                      {enName}
                    </p>
                  )}

                  <ul className="explore-card__facts">
                    {place.nearest_transit && (
                      <li>
                        <strong>Transit: </strong>
                        {place.nearest_transit}
                      </li>
                    )}
                    {place.address && (
                      <li>
                        <strong>Address: </strong>
                        {place.address}
                      </li>
                    )}
                    {place.place_info?.opening_hours && (
                      <li>
                        <strong>Hours: </strong>
                        {place.place_info.opening_hours}
                      </li>
                    )}
                  </ul>

                  {place.region_jurisdiction === "CN_MAINLAND" &&
                    place.inbound_china_kit && (
                      <div className="explore-hub-cn-strip" aria-label="Mainland China Survival Kit">
                        <span className="explore-hub-cn-strip__eyebrow">
                          MAINLAND CHINA SURVIVAL KIT · 進大陸安心條
                        </span>
                        {place.inbound_china_kit.zh_taxi_card &&
                          place.inbound_china_kit.zh_taxi_card !== "unknown" && (
                            <p className="explore-hub-cn-strip__line" lang="zh-Hans">
                              <strong>Taxi Card: </strong>
                              {place.inbound_china_kit.zh_taxi_card}
                            </p>
                          )}
                        {place.inbound_china_kit.nearest_metro_exit &&
                          place.inbound_china_kit.nearest_metro_exit !== "unknown" && (
                            <p className="explore-hub-cn-strip__line">
                              <strong>Metro Exit: </strong>
                              {place.inbound_china_kit.nearest_metro_exit}
                            </p>
                          )}
                        {kitSummary && (
                          <p className="explore-hub-cn-strip__line">{kitSummary}</p>
                        )}
                      </div>
                    )}

                  <section
                    className="consensus-box consensus-box--compact"
                    aria-label="Ad-free consensus summary"
                  >
                    <div className="consensus-box__head">
                      <div className="consensus-box__heading-group">
                        <span className="consensus-box__eyebrow">WHAT PEOPLE SAY</span>
                        <span className="consensus-box__badge" data-zero-ad="true">
                          <span aria-hidden="true">✓</span>
                          <span>{place.unbiased_consensus.anti_ad_badge.label_en}</span>
                        </span>
                      </div>
                      <span className="consensus-box__meta">
                        {place.unbiased_consensus.source_count} sources ·{" "}
                        {place.unbiased_consensus.creator_count} creators
                      </span>
                    </div>

                    {place.unbiased_consensus.summary_en ? (
                      <p className="consensus-box__summary" lang="en">
                        {place.unbiased_consensus.summary_en}
                      </p>
                    ) : (
                      <p className="consensus-box__summary">
                        {place.unbiased_consensus.summary}
                      </p>
                    )}

                    {mustOrder.length > 0 && (
                      <div
                        className="consensus-must-order"
                        aria-label="Point and order dishes"
                      >
                        <span className="consensus-must-order__label">
                          Point &amp; Order · 必點招牌
                        </span>
                        <div className="consensus-must-order__chips">
                          {mustOrder.map((dish) => (
                            <span
                              className="consensus-must-order__chip"
                              key={`${dish.local}|${dish.en}`}
                            >
                              <strong>{dish.en}</strong>
                              <span className="consensus-must-order__local">
                                {dish.local}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {(highlightsEn.length > 0 || caveatsEn.length > 0) && (
                      <div className="consensus-box__columns">
                        {highlightsEn.length > 0 && (
                          <div className="consensus-box__col consensus-box__col--highlights">
                            <h4 className="consensus-box__col-title">Highlights</h4>
                            <ul>
                              {highlightsEn.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {caveatsEn.length > 0 && (
                          <div className="consensus-box__col consensus-box__col--caveats">
                            <h4 className="consensus-box__col-title">Honest Watch-outs</h4>
                            <ul>
                              {caveatsEn.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {place.links.length > 0 && (
                      <div className="consensus-sources-compact" aria-label="Verified sources">
                        {place.links.map((link) => (
                          <a
                            key={link.link_id || link.canonical_url}
                            className="consensus-source-chip"
                            href={link.canonical_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <strong>{link.creator_handle}</strong>
                            <span>{link.platform} ↗</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </section>

                  <div className="explore-card__actions">
                    <a
                      className="explore-card__action-link"
                      href={buildAppleMapsLink(place)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Apple Maps ↗
                    </a>
                    {place.region_jurisdiction === "CN_MAINLAND" &&
                      place.inbound_china_kit?.amap_map_url && (
                        <a
                          className="explore-card__action-link"
                          href={place.inbound_china_kit.amap_map_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Amap 高德地圖 ↗
                        </a>
                      )}
                    <a
                      className="explore-card__action-link"
                      href={`/place/${place.savvy_place_id}`}
                    >
                      Place Guide →
                    </a>
                    <a
                      className="explore-card__action-link"
                      href={`/explore?city=${city.id}#${place.savvy_place_id}`}
                    >
                      Interactive View →
                    </a>
                    <a
                      className="explore-card__save-btn"
                      href={APP_STORE_URL}
                      data-swap="appstore-url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Save in Savvy ↗
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="explore-funnel" aria-labelledby="city-interactive-cta">
          <h2 id="city-interactive-cta">
            Explore all {stats.totalPlaces} ad-free spots in {city.labelEn} ({city.labelZh})
          </h2>
          <p>
            Search by dish name, creator handle, district, or transit stop across all{" "}
            {stats.totalPlaces} verified {city.labelEn} listings in Savvy&apos;s interactive
            directory — or save your favorite spots to your personal map in the Savvy iOS app.
          </p>
          <div className="explore-funnel__actions">
            <a className="guide-button" href={`/explore?city=${city.id}`}>
              Open Interactive {city.labelEn} Search ({stats.totalPlaces} spots) →
            </a>
            <a
              className="explore-funnel__secondary"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              Pre-Order on App Store ↗
            </a>
            <a
              className="explore-funnel__secondary"
              href={TESTFLIGHT_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Try Now on TestFlight ↗
            </a>
          </div>
        </section>

        <section className="explore-faq" aria-labelledby="city-faq-heading">
          <h2 id="city-faq-heading">
            {city.labelEn} Food &amp; Travel FAQ ({city.labelZh}常見問題)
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

        {affiliates.length > 0 && (
          <section
            className="booking-cta booking-cta--card"
            aria-labelledby="city-booking-heading"
          >
            <div className="booking-cta__head">
              <h2 className="booking-cta__title" id="city-booking-heading">
                {city.isMainland
                  ? `${city.labelEn} Travel Essentials & China eSIM`
                  : `${city.labelEn} Travel Essentials & Instant eSIM`}{" "}
                · {city.labelZh}行前必備
              </h2>
              <span className="booking-cta__tag">合作預訂｜Active Partners</span>
            </div>
            <div className="booking-cta__grid">
              {affiliates.map((item, index) => (
                <a
                  key={item.subId}
                  className={
                    index === 0
                      ? "booking-cta__item booking-cta__item--primary"
                      : "booking-cta__item"
                  }
                  href={item.href}
                  target="_blank"
                  rel="sponsored noopener noreferrer"
                  data-affiliate-subid={item.subId}
                  data-affiliate-merchant={item.merchant}
                  data-affiliate-surface="explore"
                  data-affiliate-slug={city.id}
                  data-affiliate-variant="card"
                  data-affiliate-position={index}
                  data-affiliate-label={item.label}
                  data-affiliate-locale={affiliateLocale}
                >
                  <span className="booking-cta__item-body">
                    <span className="booking-cta__item-top">
                      <span className="booking-cta__merchant">{item.merchantLabel}</span>
                      {item.badge && (
                        <span className="booking-cta__badge">{item.badge}</span>
                      )}
                    </span>
                    <span className="booking-cta__label">{item.label}</span>
                    {item.sublabel && (
                      <span className="booking-cta__sublabel">{item.sublabel}</span>
                    )}
                  </span>
                  <span className="booking-cta__item-foot">
                    <span
                      className={
                        index === 0
                          ? "booking-cta__action booking-cta__action--primary"
                          : "booking-cta__action"
                      }
                    >
                      {item.ctaText ?? (affiliateLocale === "en" ? "Check deals" : "查看優惠")}{" "}
                      <span aria-hidden="true">↗</span>
                    </span>
                  </span>
                </a>
              ))}
            </div>
            <p className="booking-cta__disclosure">
              含合作夥伴連結（僅顯示啟用中之合作平台），透過連結預訂我們可能獲得分潤，不影響您的購買價格。Affiliate
              links: we may earn a commission at no extra cost to you.
            </p>
          </section>
        )}

        <nav
          className="explore-city-hubs"
          aria-label="Browse other ad-free city hubs"
        >
          {sameRegionCities.length > 0 && (
            <>
              <h2>
                More Ad-Free City Guides in {meta.countryNameEn} ({meta.countryNameZh}其他城市)
              </h2>
              <ul className="explore-city-hubs__grid">
                {sameRegionCities.map((other) => (
                  <li key={other.id}>
                    <a className="explore-city-hubs__link" href={`/explore/${other.id}`}>
                      <span>
                        {other.labelEn} · {other.labelZh}
                      </span>
                      <span className="explore-pill__count">{other.count}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}

          {otherRegionGroups.map(({ region, cities: groupCities }) => (
            <div key={region.id}>
              <h3 className="explore-city-hubs__subhead">
                {region.labelEn} Ad-Free City Guides ({region.labelZh} {groupCities.length} 城市)
              </h3>
              <ul className="explore-city-hubs__grid">
                {groupCities.map((other) => (
                  <li key={other.id}>
                    <a className="explore-city-hubs__link" href={`/explore/${other.id}`}>
                      <span>
                        {other.labelEn} · {other.labelZh}
                      </span>
                      <span className="explore-pill__count">{other.count}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <nav className="guide-related" aria-label="More Savvy guides">
          <h2>Explore more Savvy guides · 延伸探索</h2>
          <a href="/explore">All {allCities.length} cities interactive search · 全部城市互動篩選 →</a>
          <a href="/metro">Taipei MRT 109-station food map · 台北捷運美食地圖 →</a>
          <a href="/shanghai">Shanghai Metro food map · 上海地鐵美食地圖 →</a>
          <a href="/en/travel">English travel guides · 英文自由行攻略 →</a>
          <a href="/zh-tw/travel">Traditional Chinese travel guides · 自由行攻略總覽 →</a>
        </nav>
      </main>
    </>
  );
}
