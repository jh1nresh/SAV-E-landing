import { localizedUI, type LocaleQuery } from "../../components/local-ui";
import { cityLabel } from "../../components/food-copy";
import { metroHref, discoveryHref } from "../../site";
import { getCityAtlasArtwork } from "../city-artwork";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getExploreAffiliatesForCity,
  getExploreTopAffiliatesForCity,
} from "../../../lib/affiliates";
import { buildAffiliateOutboundHref } from "../../../lib/affiliate-outbound.mjs";
import { groupCitiesByRegion } from "../../../lib/explore-cities.mjs";
import {
  CITY_HUB_SSR_LIMIT,
  EXPLORE_CATEGORY_LABELS,
  EXPLORE_PRECISION_LABELS,
  buildCityHubFaq,
  buildCityHubMeta,
  buildCityHubSchema,
  buildLocalizedCityHubSeo,
  computeCityHubStats,
  formatChinaKitInlineSummary,
} from "../../../lib/explore-seo.mjs";
import { safeJsonLd } from "../../../lib/metro-guide.mjs";
import {
  cleanPlaceCaveats,
  cleanPlaceHighlights,
  cleanPlaceSourceQuote,
  normalizeZhHantPlaceCopy,
} from "../../../lib/place-seo.mjs";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { resolvePublicSourceHref } from "../../../lib/social-places-filter.mjs";
import {
  buildAppleMapsLink,
  getSocialCities,
  getSocialCityById,
  getSocialPlaceSummary,
  getVerifiedSocialPlaces,
} from "../../../lib/social-places";
import { TESTFLIGHT_STATE, getAppCtaCopy } from "../../../lib/release-state.mjs";
import { APP_STORE_URL, TESTFLIGHT_URL } from "../../site";
import "../../components/booking-cta.css";
import "../../components/unbiased-consensus.css";
import "../../zh-tw/guides/guides.css";
import "../explore.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return getSocialCities().map((city) => ({ city: city.id }));
}

function resolveCityContext(rawCity: string, lang: string = "zh-Hant") {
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
  const localizedSeo = buildLocalizedCityHubSeo({
    city,
    topPlaces,
    stats,
    meta,
    lang,
  });
  const faqs = buildCityHubFaq({ city, topPlaces, stats, lang });
  return {
    city,
    allCities,
    generatedAt: socialSummary.generated_at,
    cityPlaces,
    topPlaces,
    stats,
    meta,
    localizedSeo,
    faqs,
  };
}

export async function generateMetadata({
  params, searchParams,
}: {
  searchParams: LocaleQuery;
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city: rawCity } = await params;
  const { lang } = localizedUI(await searchParams);
  const ctx = resolveCityContext(rawCity, lang);
  if (!ctx) notFound();

  const { meta, localizedSeo } = ctx;
  const { title, description, ogLocale, alternateLocale } = localizedSeo;
  const ogImageUrl = `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;

  return {
    title,
    description,
    alternates: {
      canonical: meta.canonicalUrl,
      types: { "text/markdown": `${meta.canonicalUrl}.md` },
    },
    openGraph: {
      title,
      description,
      url: meta.canonicalUrl,
      type: "website",
      locale: ogLocale,
      alternateLocale,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: lang.startsWith("zh")
            ? `${ctx.city.labelZh}無業配美食地圖（2027）｜Savvy`
            : `${ctx.city.labelEn} (${ctx.city.labelZh}) — Savvy`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function ExploreCityHubPage({
  params, searchParams,
}: {
  searchParams: LocaleQuery;
  params: Promise<{ city: string }>;
}) {
  const { city: rawCity } = await params;
  const {lang,link,text,local,international}=localizedUI(await searchParams);
  const ctx = resolveCityContext(rawCity, lang);
  if (!ctx) notFound();

  const { city, allCities, generatedAt, topPlaces, stats, meta, localizedSeo, faqs } = ctx;
  const artwork = getCityAtlasArtwork(city.id);
  const appCta = getAppCtaCopy(lang);
  const cityName=cityLabel(city,lang);
  const schema = buildCityHubSchema({
    origin: SITE_ORIGIN,
    city,
    topPlaces,
    stats,
    meta: { ...meta, title: localizedSeo.title, description: localizedSeo.description },
    faqs,
    generatedAt,
    lang,
  });
  const affiliateLocale =
    lang;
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
      <main className="guide-shell explore-shell detail-city" lang={lang}>
        <a className="guide-back" href={discoveryHref(lang)}>
          ← {text("探索全部城市","Explore cities","都市を探す","도시 탐색")} ({allCities.length})
        </a>

        <header className="guide-header">
          <div className="detail-intro">
          <p className="guide-eyebrow">
            {international ? `${meta.countryNameEn} · ${city.labelEn}` : `${local(meta.countryNameZh)} · ${cityName}`}
          </p>
          <h1 className="guide-title">{cityName}{text("美食地圖", " food map", "グルメマップ", " 맛집 지도")}</h1>
          <p className="guide-lead">
            {text(`從 ${stats.uniqueCreators} 位創作者的 ${stats.verifiedLinks} 則口碑，整理出 ${stats.totalPlaces} 個地點。`,`Explore ${stats.totalPlaces} places reviewed by ${stats.uniqueCreators} creators. Filter by neighborhood or dish.`,`${stats.uniqueCreators}人の投稿者による${stats.totalPlaces}件のスポットをエリアや料理で検索できます。`,`크리에이터 ${stats.uniqueCreators}명이 소개한 ${stats.totalPlaces}곳을 지역과 메뉴로 검색해 보세요.`)}
          </p>
          <div className="explore-hub-cta-row">
            <a className="guide-button" href={link(`/explore?city=${city.id}`)}>
              {text("搜尋全部地點","Search all places","すべて検索","전체 검색")} ({stats.totalPlaces}) →
            </a>
            {city.id === "taipei" && (
              <a className="explore-funnel__secondary" href={metroHref(lang)}>
                {text("台北捷運美食", "Taipei MRT guide", "台北MRTグルメ", "타이베이 MRT 맛집")} →
              </a>
            )}
            {city.id === "shanghai" && (
              <a className="explore-funnel__secondary" href={lang==="zh-Hant"?"/shanghai":metroHref(lang)+"#shanghai"}>
                {text("上海地鐵美食", "Shanghai metro guide", "上海地下鉄グルメ", "상하이 지하철 맛집")} →
              </a>
            )}
          </div>

          </div>
          {artwork && <figure className="detail-cover">
            <img src={artwork.src} alt={artwork.altZh} width="640" height="480" />
          </figure>}
        </header>
          <div
            className="explore-stats"
            aria-label={`${city.labelEn} verification statistics`}
          >
            <div className="explore-stat">
              <span className="explore-stat__num">{stats.totalPlaces}</span>
              <span className="explore-stat__label">
                {text("已核實地點", "Verified places", "確認済みスポット", "확인된 장소")}
              </span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{stats.verifiedLinks}</span>
              <span className="explore-stat__label">
                {text("無業配來源", "Independent reviews", "広告なしの口コミ", "광고 없는 후기")}
              </span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{stats.uniqueCreators}</span>
              <span className="explore-stat__label">
                {text("獨立創作者", "Creators", "投稿者", "크리에이터")}
              </span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{stats.quarantinedLinks}</span>
              <span className="explore-stat__label">
                {text("攔截疑似業配", "Promotions filtered", "広告の可能性で除外", "광고 의심 제외")}
              </span>
            </div>
          </div>

        {topAffiliates.length > 0 && (
          <aside
            className="booking-strip"
            aria-labelledby="city-top-booking-heading"
          >
            <div className="booking-strip__head">
              <div className="booking-strip__title-row">
                <span className="booking-strip__eyebrow" id="city-top-booking-heading">
                  {cityName}{text("行前快訂", " travel essentials", "旅行の予約", " 여행 예약")}
                </span>
                <span className="booking-strip__disclosure">
                  {text("含合作連結，不影響售價", "Affiliate links at no extra cost", "追加料金なしの提携リンク", "추가 요금 없는 제휴 링크")}
                </span>
              </div>
              <a className="booking-strip__more" href="#city-booking-heading">
                {text("所有合作夥伴", "All partners", "提携先一覧", "전체 제휴사")} ↓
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
                  href={buildAffiliateOutboundHref({ href: item.href, merchant: item.merchant, subId: item.subId })}
                  target="_blank"
                  rel="nofollow sponsored noopener noreferrer"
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
                    {item.ctaText ?? (text("查即時票價","Check price","料金を見る","가격 보기"))}{" "}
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
              {text("精選地點","Top picks","おすすめ","추천 장소")} · {topPlaces.length}
            </h2>
            <a className="explore-card__action-link" href={link(`/explore?city=${city.id}`)}>
              {text("篩選全部地點", "All filters", "絞り込む", "필터 보기")} →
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
              const highlights = cleanPlaceHighlights(place, 2, lang);
              const caveats = cleanPlaceCaveats(place, 2, lang);
              const kitSummary = formatChinaKitInlineSummary(place.inbound_china_kit);

              return (
                <article
                  key={place.savvy_place_id}
                  id={place.savvy_place_id}
                  className="explore-card explore-card--hub"
                >
                  <div className="explore-card__top">
                    <span className="explore-tag">
                      {catLabel[lang==="zh-Hant"?"zh":lang==="zh-Hans"?"zhHans":lang]}
                    </span>
                    {place.district && (
                      <span className="explore-tag">{place.district}</span>
                    )}
                    {place.region_jurisdiction === "CN_MAINLAND" && (
                      <span className="explore-tag explore-tag--cn">
                        China Survival Kit
                      </span>
                    )}
                    <span className="explore-tag">{precLabel[lang==="zh-Hant"?"zh":lang==="zh-Hans"?"zhHans":lang]}</span>
                  </div>

                  <h3 className="explore-card__title">
                    <a
                      className="explore-card__title-link"
                      href={link(`/place/${place.savvy_place_id}`)}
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
                        <strong>{text("交通　", "Transit · ", "アクセス　", "교통　")}</strong>
                        {place.nearest_transit}
                      </li>
                    )}
                    {place.address && (
                      <li>
                        <strong>{text("地址", "Address", "住所", "주소")}　</strong>
                        {place.address}
                      </li>
                    )}
                    {place.place_info?.opening_hours && (
                      <li>
                        <strong>{text("營業時間", "Hours", "営業時間", "영업시간")}　</strong>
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
                        <span className="consensus-box__eyebrow">{text("大家怎麼說", "What people say", "口コミ", "방문 후기")}</span>
                        <span className="consensus-box__badge" data-zero-ad="true">
                          <span aria-hidden="true">✓</span>
                          <span>{text("無業配","Ad-free","広告なし","광고 없음")}</span>
                        </span>
                      </div>
                      <span className="consensus-box__meta">
                        {place.unbiased_consensus.source_count}{text(" 則來源 ·", " reviews ·", "件の投稿 ·", "개 후기 ·")}{" "}
                        {place.unbiased_consensus.creator_count}{text(" 位創作者", " creators", "人の投稿者", "명 크리에이터")}
                      </span>
                    </div>

                    <p className="consensus-box__summary">
                      {(international && place.unbiased_consensus.summary_en) ||
                        cleanPlaceSourceQuote(place.unbiased_consensus.summary, lang) ||
                        local(
                          `彙整 ${place.unbiased_consensus.creator_count} 位創作者、${place.unbiased_consensus.source_count} 則無業配公開實測整理。`,
                        )}
                    </p>
                    {mustOrder.length > 0 && (
                      <div
                        className="consensus-must-order"
                        aria-label="Point and order dishes"
                      >
                        <span className="consensus-must-order__label">
                          {text("必點招牌", "What to order", "おすすめメニュー", "추천 메뉴")}
                        </span>
                        <div className="consensus-must-order__chips">
                          {mustOrder.map((dish) => {
                            const zhDish = local(normalizeZhHantPlaceCopy(dish.local || ""));
                            const enDish = (dish.en || "").trim();
                            const showZhPrimary = !international && Boolean(zhDish);
                            return (
                              <span
                                className="consensus-must-order__chip"
                                key={`${dish.local}|${dish.en}`}
                              >
                                {showZhPrimary ? (
                                  <>
                                    <strong>{zhDish}</strong>
                                    {enDish && enDish !== dish.local && (
                                      <span className="consensus-must-order__local" lang="en">
                                        {enDish}
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <strong>{enDish || zhDish}</strong>
                                    {zhDish && dish.local !== enDish && (
                                      <span className="consensus-must-order__local">
                                        {zhDish}
                                      </span>
                                    )}
                                  </>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {(highlights.length > 0 || caveats.length > 0) && (
                      <div className="consensus-box__columns">
                        {highlights.length > 0 && (
                          <div className="consensus-box__col consensus-box__col--highlights">
                            <h4 className="consensus-box__col-title">{text("好評亮點", "Highlights", "おすすめポイント", "추천 포인트")}</h4>
                            <ul>
                              {highlights.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {caveats.length > 0 && (
                          <div className="consensus-box__col consensus-box__col--caveats">
                            <h4 className="consensus-box__col-title">{text("出發前留意", "Before you go", "訪問前に", "방문 전 확인")}</h4>
                            <ul>
                              {caveats.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {place.links.length > 0 && (
                      <div className="consensus-sources-compact" aria-label="Verified sources">
                        {place.links.map((link) => {
                          const sourceHref = resolvePublicSourceHref(
                            link.canonical_url,
                            link.savvy_place_id || place.savvy_place_id,
                          );
                          return sourceHref ? (
                            <a
                              key={link.link_id || link.canonical_url}
                              className="consensus-source-chip"
                              href={sourceHref}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <strong>{link.creator_handle}</strong>
                              <span>{link.platform} ↗</span>
                            </a>
                          ) : (
                            <span
                              key={link.link_id || link.canonical_url}
                              className="consensus-source-chip"
                            >
                              <strong>{link.creator_handle}</strong>
                              <span>{link.platform}</span>
                            </span>
                          );
                        })}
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
                      {text("Apple 地圖導航", "Apple Maps", "Appleマップ", "Apple 지도")} ↗
                    </a>
                    {place.region_jurisdiction === "CN_MAINLAND" &&
                      place.inbound_china_kit?.amap_map_url && (
                        <a
                          className="explore-card__action-link"
                          href={place.inbound_china_kit.amap_map_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {text("高德地圖", "Amap", "高徳地図", "고덕지도")} ↗
                        </a>
                      )}
                    <a
                      className="explore-card__action-link"
                      href={link(`/place/${place.savvy_place_id}`)}
                    >
                      {text(
                        `${place.canonical_name.trim()}菜單與必點評價`,
                        `${enName || place.canonical_name.trim()} menu & reviews`,
                        `${place.canonical_name.trim()}のメニュー・口コミ評判`,
                        `${enName || place.canonical_name.trim()} 메뉴 및 후기`,
                      )}{" "}
                      →
                    </a>
                    <a
                      className="explore-card__action-link"
                      href={link(`/explore?city=${city.id}&place=${place.savvy_place_id}`)}
                    >
                      {text("查看口碑", "See reviews", "口コミを見る", "후기 보기")} →
                    </a>
                    <a
                      className="explore-card__save-btn"
                      href={appCta.saveIntentHref}
                      data-swap={appCta.saveIntentSwap}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {appCta.saveIntentLabel} ↗
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="explore-funnel" aria-labelledby="city-interactive-cta">
          <h2 id="city-interactive-cta">
            {cityName} · {stats.totalPlaces}
          </h2>
          <p>
            {text("依料理、創作者、區域或車站搜尋，也可以用 Savvy 把想去的店存進自己的地圖。", "Search by dish, creator, area or station and save places to your map.", "料理やエリア、駅で検索して地図に保存。", "음식, 지역, 역으로 검색하고 지도에 저장하세요.")}
          </p>
          <div className="explore-funnel__actions">
            <a className="guide-button" href={link(`/explore?city=${city.id}`)}>
              {text("搜尋","Search","検索","검색")} · {cityName} →
            </a>
            <a
              className="explore-funnel__secondary"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {appCta.storePrimaryLabel} ↗
            </a>
            {appCta.testflightDirectEnabled ? (
              <a
                className="explore-funnel__secondary"
                href={TESTFLIGHT_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {appCta.testflightLabel} ↗
              </a>
            ) : TESTFLIGHT_STATE === "full" ? (
              <a className="explore-funnel__secondary" href={link("/earlyaccess")}>
                {appCta.testflightLabel} →
              </a>
            ) : null}
          </div>
          <p className="guide-small">{appCta.storeSubnote}</p>
        </section>

        <section className="explore-faq" aria-labelledby="city-faq-heading">
          <h2 id="city-faq-heading">
            {cityName}{text("常見問題", " FAQ", " よくある質問", " 자주 묻는 질문")}
          </h2>
          <dl className="explore-faq__list">
            {faqs.map((faq) => (
              <div key={faq.question} className="explore-faq__item">
                <dt className="explore-faq__q" lang={international ? "en" : lang}>
                  {faq.question}
                </dt>
                <dd className="explore-faq__a" lang={international ? "en" : lang}>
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
                {cityName} · {text("行前必備","Travel essentials","旅行の準備","여행 준비")}
              </h2>
              <span className="booking-cta__tag">{text("合作預訂｜Active Partners", "Booking partners", "提携先", "제휴사")}</span>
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
                  href={buildAffiliateOutboundHref({ href: item.href, merchant: item.merchant, subId: item.subId })}
                  target="_blank"
                  rel="nofollow sponsored noopener noreferrer"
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
                      {item.ctaText ?? (text("查看優惠","Check deals","特典を見る","혜택 보기"))}{" "}
                      <span aria-hidden="true">↗</span>
                    </span>
                  </span>
                </a>
              ))}
            </div>
            <p className="booking-cta__disclosure">
              {text("透過合作連結預訂，我們可能獲得分潤，不影響您的購買價格。","We may earn a commission when you book through these links, at no extra cost to you.","提携リンクから予約すると当サイトに報酬が支払われる場合があります。追加料金はかかりません。","제휴 링크를 통해 예약하면 추가 비용 없이 저희가 수수료를 받을 수 있습니다.")}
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
                {international ? meta.countryNameEn : local(meta.countryNameZh)} · {text("其他城市","More cities","他の都市","다른 도시")}
              </h2>
              <ul className="explore-city-hubs__grid">
                {sameRegionCities.map((other) => (
                  <li key={other.id}>
                    <a className="explore-city-hubs__link" href={link(`/explore/${other.id}`)}>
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
                {international ? region.labelEn : local(region.labelZh)} ({groupCities.length})
              </h3>
              <ul className="explore-city-hubs__grid">
                {groupCities.map((other) => (
                  <li key={other.id}>
                    <a className="explore-city-hubs__link" href={link(`/explore/${other.id}`)}>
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
          <a href={discoveryHref(lang)}>All {allCities.length} cities interactive search · 全部城市互動篩選 →</a>
          <a href={metroHref(lang)}>Taipei MRT 109-station food map · 台北捷運{text("美食地圖", " food map", "グルメマップ", " 맛집 지도")} →</a>
          <a href={lang==="zh-Hant"?"/shanghai":metroHref(lang)+"#shanghai"}>Shanghai Metro food map · 上海地鐵{text("美食地圖", " food map", "グルメマップ", " 맛집 지도")} →</a>
          <a href="/en/travel">English travel guides · 英文自由行攻略 →</a>
          <a href="/zh-tw/travel">Traditional Chinese travel guides · 自由行攻略總覽 →</a>
        </nav>
      </main>
    </>
  );
}
