import { localizedUI, type LocaleQuery } from "../../components/local-ui";
import { cityLabel } from "../../components/food-copy";
import { metroHref, discoveryHref } from "../../site";
import SectionMark from "../../components/SectionMark";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getExploreAffiliatesForCity } from "../../../lib/affiliates";
import { EXPLORE_PRECISION_LABELS } from "../../../lib/explore-seo.mjs";
import { safeJsonLd } from "../../../lib/metro-guide.mjs";
import {
  PLACE_STATIC_LIMIT,
  buildLocalizedPlaceSeo,
  buildPlaceFaq,
  buildPlaceMeta,
  buildPlaceSchema,
  cleanPlaceCaveats,
  cleanPlaceHighlights,
  cleanPlaceSourceQuote,
  extractPlaceStructuredFacts,
  formatOfficialSocialLabel,
  formatPlaceDistanceLabel,
  getVerifiedPlaceLinks,
  isSafeExternalUrl,
  isSafeImageUrl,
  isVerifiedPlaceIndexable,
  normalizeZhHantPlaceCopy,
  resolvePlaceCityFacet,
} from "../../../lib/place-seo.mjs";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { resolvePublicSourceHref } from "../../../lib/social-places-filter.mjs";
import {
  buildAppleMapsLink,
  getRelatedVerifiedPlacesInCity,
  getSocialCityById,
  getSocialPlaceSummary,
  getTopVerifiedSocialPlacesForStaticGen,
  getVerifiedSocialPlaceBySlug,
  type PlaceSocialLinkPublic,
} from "../../../lib/social-places";
import { TESTFLIGHT_STATE, getAppCtaCopy } from "../../../lib/release-state.mjs";
import { APP_STORE_URL, TESTFLIGHT_URL } from "../../site";
import SaveMapCta from "../../components/SaveMapCta";
import BookingCta from "../../components/BookingCta";
import ChinaSurvivalKit from "../../components/ChinaSurvivalKit";
import "../../components/unbiased-consensus.css";
import "../../zh-tw/guides/guides.css";
import "../../explore/explore.css";
import "../place.css";

// Match the photographed branch, never a similarly named shop in another district.
const storefronts: Record<string, string> = {
  svp_taipei_poi_05776f90: "/assets/venues/yong-kang.webp",
  svp_taipei_poi_e16986c0: "/assets/venues/fu-hang-soy-milk.webp",
  svp_taipei_poi_8e8b5254: "/assets/venues/ay-chung-ximen.webp",
  svp_taipei_poi_3c60625d: "/assets/venues/ay-chung-ximen.webp",
};

export const dynamicParams = true;
export const revalidate = 86400;

export function generateStaticParams() {
  return getTopVerifiedSocialPlacesForStaticGen(PLACE_STATIC_LIMIT).map((place) => ({
    slug: place.savvy_place_id,
  }));
}

const resolvePlaceBase = cache((rawSlug: string) => {
  const place = getVerifiedSocialPlaceBySlug(rawSlug);
  if (!place) return null;
  const city = resolvePlaceCityFacet(place, getSocialCityById(place.city));
  const meta = buildPlaceMeta({ origin: SITE_ORIGIN, place, city });
  return { place, city, meta };
});

function formatPlatformDisplay(link: PlaceSocialLinkPublic): string {
  if (link.canonical_url.startsWith("https://www.ptt.cc/")) return "PTT Food";
  switch (link.platform) {
    case "threads":
      return "Threads";
    case "instagram":
      return "Instagram";
    case "youtube":
      return "YouTube";
    case "xiaohongshu":
      return "Xiaohongshu 小紅書";
    case "douyin":
      return "Douyin";
    case "tiktok":
      return "TikTok";
    case "reddit":
      return "Reddit";
    case "blog":
      return "Blog";
    default:
      return "Public source";
  }
}

export async function generateMetadata({
  params, searchParams,
}: {
  searchParams: LocaleQuery;
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const base = resolvePlaceBase(slug);
  if (!base) notFound();

  const { meta, place, city } = base;
  const { lang } = localizedUI(await searchParams);
  const facts = extractPlaceStructuredFacts(place);
  const localizedSeo = buildLocalizedPlaceSeo({ place, city, meta, lang, facts });
  const title = localizedSeo.title;
  const description = localizedSeo.description;
  const coverUrl = isSafeImageUrl(place.cover_image?.url) ? place.cover_image!.url : storefronts[place.savvy_place_id];
  const ogImageUrl = coverUrl
    ? coverUrl.startsWith("/")
      ? `${SITE_ORIGIN}${coverUrl}`
      : coverUrl
    : `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;

  const indexable = isVerifiedPlaceIndexable(place);

  return {
    title,
    description,
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    alternates: {
      canonical: meta.canonicalUrl,
      types: { "text/markdown": `${meta.canonicalUrl}.md` },
    },
    openGraph: {
      title,
      description,
      url: meta.canonicalUrl,
      type: "article",
      locale:
        lang === "en"
          ? "en_US"
          : lang === "zh-Hans"
            ? "zh_CN"
            : lang === "ja"
              ? "ja_JP"
              : lang === "ko"
                ? "ko_KR"
                : "zh_TW",
      alternateLocale: lang === "en" ? ["zh_TW"] : ["en_US"],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: lang.startsWith("zh")
            ? `${meta.displayName} — ${city.labelZh}｜Savvy`
            : `${meta.bilingualName} — ${city.labelEn} | Savvy`,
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

export default async function VerifiedPlacePage({
  params, searchParams,
}: {
  searchParams: LocaleQuery;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const base = resolvePlaceBase(slug);
  if (!base) notFound();

  const { place, city, meta } = base;
  const generatedAt = getSocialPlaceSummary().generated_at;
  const {lang,link,text,local,international}=localizedUI(await searchParams);
  const highlights = cleanPlaceHighlights(place, 5, lang);
  const caveats = cleanPlaceCaveats(place, 5, lang);
  const faqs = buildPlaceFaq({ place, city, meta, highlights, caveats, lang });
  const related = getRelatedVerifiedPlacesInCity(place, 6);
  const appCta = getAppCtaCopy(lang);
  const cityName=cityLabel(city,lang);
  const consensus = place.unbiased_consensus;
  const structured = extractPlaceStructuredFacts(place, generatedAt);
  const localizedSeo = buildLocalizedPlaceSeo({ place, city, meta, lang, facts: structured });
  const schema = buildPlaceSchema({
    origin: SITE_ORIGIN,
    place,
    city,
    meta: { ...meta, title: localizedSeo.title, description: localizedSeo.description },
    faqs,
    generatedAt,
    lang,
  });

  const verifiedTransit = structured.transitInfo.transit;
  const nearbyMetroSlug = structured.transitInfo.metroSlug;
  const nearbyMetroName = structured.transitInfo.metroStation?.nameZh ?? null;
  const nearbyMetroHref = nearbyMetroSlug ? `${metroHref(lang)}/${nearbyMetroSlug}` : null;
  const precLabel =
    EXPLORE_PRECISION_LABELS[place.coord_precision] ?? EXPLORE_PRECISION_LABELS.street;
  const mustOrder = structured.mustOrder;
  const verifiedLinks = getVerifiedPlaceLinks(place);
  const enrichedSourceItems = verifiedLinks.map((linkItem) => ({
    link: linkItem,
    platformLabel: formatPlatformDisplay(linkItem),
    sourceHref: resolvePublicSourceHref(
      linkItem.canonical_url,
      linkItem.savvy_place_id || place.savvy_place_id,
      place.savvy_place_id,
    ),
    cleanedQuote: cleanPlaceSourceQuote(linkItem.evidence_quote, lang),
  }));
  const nonEmptySourceItems = enrichedSourceItems.filter(
    (entry) => Boolean(entry.cleanedQuote || entry.sourceHref),
  );
  const visibleSourceItems = (
    nonEmptySourceItems.length > 0 ? nonEmptySourceItems : enrichedSourceItems
  ).slice(0, 12);
  const appleMapsUrl = buildAppleMapsLink(place);
  const updatedDate = structured.updatedDate || generatedAt.slice(0, 10);
  const lat = place.canonical_wgs84?.lat;
  const lng = place.canonical_wgs84?.lng;
  const hasValidCoords =
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;
  const safeCoverUrl = isSafeImageUrl(place.cover_image?.url) ? place.cover_image!.url : storefronts[place.savvy_place_id];
  const safeAmapUrl =
    meta.isMainland && isSafeExternalUrl(place.inbound_china_kit?.amap_map_url)
      ? place.inbound_china_kit!.amap_map_url!
      : null;
  const safeWebsiteUrl = isSafeExternalUrl(place.place_info?.website)
    ? place.place_info!.website!
    : null;
  const safeOfficialSocials = (place.place_info?.official_socials ?? [])
    .filter(isSafeExternalUrl)
    .slice(0, 4);
  const offers = getExploreAffiliatesForCity(city.id, { locale: lang, placeId: place.savvy_place_id });
  const booking = (
    <BookingCta
      surface="explore"
      slug={city.id}
      offers={offers}
      showReassurance={!localizedSeo.reference}
      locale={lang}
      variant="pill"
      title={localizedSeo.reference ? `${cityName}行程與票券` : `${cityName}行前預訂`}
    />
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <main className="guide-shell place-shell" lang={lang}>
        <nav className="place-breadcrumb" aria-label="Breadcrumb">
          <a href={discoveryHref(lang)}>{text("探索","Explore","探索","탐색")}</a>
          <span className="place-breadcrumb__sep" aria-hidden="true">/</span>
          <a href={link(`/explore/${city.id}`)}>
            {cityName}
          </a>
          {nearbyMetroHref && nearbyMetroName && (
            <>
              <span className="place-breadcrumb__sep" aria-hidden="true">/</span>
              <a href={nearbyMetroHref}>
                {nearbyMetroName}
              </a>
            </>
          )}
          <span className="place-breadcrumb__sep" aria-hidden="true">/</span>
          <span className="place-breadcrumb__current" aria-current="page">
            {meta.displayName}
          </span>
        </nav>

        <header className="guide-header">
          <div className="detail-intro">
          <p className="guide-eyebrow">
            {local(place.district || cityName)} · {international ? meta.categoryLabelEn : local(meta.categoryLabelZh)}
          </p>
          <h1 className="guide-title">{meta.displayName}</h1>
          {meta.hasDistinctEnglishName && meta.englishName && (
            <p className="place-hero-sub" lang="en">
              {meta.englishName}
            </p>
          )}

          <p className="guide-lead">{international
            ? consensus.summary_en || text("口碑來源","Independent reviews","広告なしの口コミ","광고 없는 후기")+" · "+consensus.source_count
            : local(normalizeZhHantPlaceCopy(localizedSeo.zhLead || consensus.summary || ""))}</p>
          {localizedSeo.reference && (
            <p className="guide-small">
              <a href={localizedSeo.reference.href} target="_blank" rel="noopener noreferrer">
                {localizedSeo.reference.label} ↗
              </a>
            </p>
          )}
          {localizedSeo.reference && <SaveMapCta hint={`用 Savvy 收藏「${meta.displayName}」，下次到附近就能在地圖上找到。`} />}
          {safeCoverUrl && verifiedTransit && <p className="detail-access"><SectionMark kind="train" />{verifiedTransit}</p>}
          <div className="explore-hub-cta-row">
            <a
              className={localizedSeo.reference ? "explore-funnel__secondary" : "guide-button"}
              href={appleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {text("Apple 地圖導航", "Apple Maps", "Appleマップ", "Apple 지도")} ↗
            </a>
            {safeAmapUrl && (
              <a
                className="explore-funnel__secondary"
                href={safeAmapUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {text("高德地圖", "Amap", "高徳地図", "고덕지도")} ↗
              </a>
            )}
            <a
              className="explore-funnel__secondary"
              href={link(`/explore?city=${city.id}&place=${place.savvy_place_id}`)}
            >
              {text("查看口碑", "See reviews", "口コミを見る", "후기 보기")} →
            </a>

          </div>

          </div>
          {safeCoverUrl ? (
            <figure className="detail-cover">
              <img src={safeCoverUrl} alt={meta.bilingualName} width={960} height={720} />
              {place.cover_image?.url === safeCoverUrl && place.cover_image.attribution && (
                <figcaption>{place.cover_image.attribution}</figcaption>
              )}
            </figure>
          ) : (
            <aside className="detail-location">
              <SectionMark kind="map" />
              <h2>{cityName}{place.district && place.district !== city.labelZh ? " · " + place.district : ""}</h2>
              {place.address && <p>{place.address}</p>}
              {verifiedTransit && <p>{verifiedTransit}</p>}
              <small>{precLabel[lang==="zh-Hant"?"zh":lang==="zh-Hans"?"zhHans":lang]}</small>
            </aside>
          )}
        </header>
          <div
            className="explore-stats"
            aria-label={`${meta.displayName} verification statistics`}
          >
            <div className="explore-stat">
              <span className="explore-stat__num">{consensus.source_count}</span>
              <span className="explore-stat__label">{text("無業配來源", "Independent reviews", "広告なしの口コミ", "광고 없는 후기")}</span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{consensus.creator_count}</span>
              <span className="explore-stat__label">{text("獨立創作者", "Creators", "投稿者", "크리에이터")}</span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">
                {consensus.anti_ad_badge.quarantined_count}
              </span>
              <span className="explore-stat__label">{text("排除疑似業配", "Promotions filtered", "広告の可能性で除外", "광고 의심 제외")}</span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{updatedDate}</span>
              <span className="explore-stat__label">{text("最近核對", "Last checked", "最終確認", "최근 확인")}</span>
            </div>
          </div>
        <section className="place-section-card" aria-labelledby="place-facts-heading">
          <div className="place-section-card__head">
            <h2 id="place-facts-heading" className="place-section-card__title">
              {text("店家資訊", "Place details", "店舗情報", "매장 정보")}
            </h2>
            <span className="place-section-card__meta">
              {cityName}
            </span>
          </div>

          <dl className="place-facts-grid">
            <div className="place-fact">
              <dt>{text("城市區域", "Area", "エリア", "지역")}</dt>
              <dd>
                <a href={link(`/explore/${city.id}`)}>
                  {international ? `${city.labelEn} (${cityName})` : cityName}
                </a>
                {place.district && place.district !== city.labelZh ? ` · ${local(place.district)}` : ""}
              </dd>
            </div>
            {place.address && (
              <div className="place-fact">
                <dt>{text("地址", "Address", "住所", "주소")}</dt>
                <dd>{place.address}</dd>
              </div>
            )}
            {verifiedTransit && (
              <div className="place-fact">
                <dt>{text("交通方式", "Transit access", "アクセス", "교통편")}</dt>
                <dd>
                  {verifiedTransit}
                  {nearbyMetroHref && nearbyMetroName && (
                    <>
                      {" · "}
                      <a href={nearbyMetroHref}>
                        {text("看周邊捷運美食", "Station food guide", "駅グルメを見る", "역 맛집 보기")} →
                      </a>
                    </>
                  )}
                </dd>
              </div>
            )}
            {structured.openingHours && (
              <div className="place-fact">
                <dt>{text("營業時間", "Hours", "営業時間", "영업시간")}</dt>
                <dd>{structured.openingHours}</dd>
              </div>
            )}
            {structured.priceNote && (
              <div className="place-fact">
                <dt>{text("參考價位／一人預算", "Price guidance", "予算目安", "가격대")}</dt>
                <dd>{structured.priceNote}</dd>
              </div>
            )}
            {structured.phone && (
              <div className="place-fact">
                <dt>{text("電話", "Phone", "電話", "전화")}</dt>
                <dd>{structured.phone}</dd>
              </div>
            )}
            <div className="place-fact">
              <dt>{text("資料確認日期", "Last verified", "最終確認日", "최근 확인일")}</dt>
              <dd>{updatedDate}</dd>
            </div>
            {hasValidCoords && (
              <div className="place-fact">
                <dt>{text("地圖定位", "Coordinates", "座標", "좌표")}</dt>
                <dd>
                  {international
                    ? `${lat.toFixed(6)}, ${lng.toFixed(6)} (${precLabel[lang === "zh-Hant" ? "zh" : lang === "zh-Hans" ? "zhHans" : lang]})`
                    : `${precLabel[lang === "zh-Hans" ? "zhHans" : "zh"]}（${local("支援 Apple 地圖導航")}）`}
                </dd>
              </div>
            )}
          </dl>

          {(safeWebsiteUrl || safeOfficialSocials.length > 0) && (
            <div className="place-official-row">
              {safeWebsiteUrl && (
                <a
                  className="explore-card__official-link"
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {text("官方網站", "Official website", "公式サイト", "공식 웹사이트")} ↗
                </a>
              )}
              {safeOfficialSocials.map((socialUrl) => (
                <a
                  key={socialUrl}
                  className="explore-card__official-link"
                  href={socialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {formatOfficialSocialLabel(socialUrl)}
                </a>
              ))}
            </div>
          )}
        </section>

        {mustOrder.length > 0 && (
          <section className="place-section-card" aria-labelledby="place-must-order-heading">
            <div className="place-section-card__head">
              <h2 id="place-must-order-heading" className="place-section-card__title">
                {text("菜單必點與招牌推薦", "Menu & What to Order", "おすすめメニュー", "추천 메뉴")}
              </h2>
              <span className="place-section-card__meta">
                {structured.priceNote
                  ? `${text("參考價位", "Price", "予算目安", "가격대")}：${structured.priceNote}`
                  : text("實際菜單與價格以現場公告為準", "Show the local name when ordering · check on-site menu for current prices", "注文時に現地名を提示（最新価格は店頭でご確認ください）", "주문 시 현지 이름을 보여주세요 · 최신 가격은 매장 확인")}
              </span>
            </div>
            <ul className="place-dishes-grid">
              {mustOrder.map((dish) => {
                const zhDish = local(normalizeZhHantPlaceCopy(dish.local || ""));
                const enDish = (dish.en || "").trim();
                const showZhPrimary = !international && Boolean(zhDish);
                return (
                  <li key={`${dish.local}|${dish.en}`} className="place-dish-card">
                    {showZhPrimary ? (
                      <>
                        <span className="place-dish-card__en">{zhDish}</span>
                        {enDish && enDish !== dish.local && (
                          <span className="place-dish-card__local" lang="en">
                            {enDish}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="place-dish-card__en" lang="en">
                          {enDish || zhDish}
                        </span>
                        {zhDish && dish.local !== enDish && (
                          <span className="place-dish-card__local">{zhDish}</span>
                        )}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {localizedSeo.reference && booking}

        <section className="place-section-card" aria-labelledby="place-consensus-heading">
          <div className="place-section-card__head">
            <h2 id="place-consensus-heading" className="place-section-card__title">
              {text("大家怎麼說", "What people say", "口コミ", "방문 후기")}
            </h2>
            <span className="place-section-card__meta">
              {text("創作者","Creators","投稿者","크리에이터")} · {consensus.creator_count}
            </span>
          </div>

          <div className="place-consensus-cols">
            <div className="place-consensus-col">
              <h3>{text("好評亮點", "Highlights", "おすすめポイント", "추천 포인트")}</h3>
              {highlights.length > 0 ? (
                <ul>
                  {highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="consensus-box__empty">
                  {text("推薦數","Recommendations","おすすめ件数","추천 수")} · {consensus.source_count}
                </p>
              )}
            </div>

            <div className="place-consensus-col place-consensus-col--caveats">
              <h3>{text("出發前留意", "Before you go", "訪問前に", "방문 전 확인")}</h3>
              {caveats.length > 0 ? (
                <ul>
                  {caveats.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="consensus-box__empty">
                  {text("出發前可先確認當天營業時間和排隊狀況。", "Check opening hours and wait times before visiting.", "お出かけ前に営業時間と待ち時間をご確認ください。", "방문 전 영업시간과 대기 시간을 확인하세요.")}
                </p>
              )}
            </div>
          </div>
        </section>

        {meta.isMainland && place.inbound_china_kit && (
          <div className="place-china-wrap">
            <ChinaSurvivalKit
              kit={place.inbound_china_kit}
              placeName={meta.displayName}
              defaultOpen
            />
          </div>
        )}

        {verifiedLinks.length > 0 && (
          <section className="place-section-card" aria-labelledby="place-sources-heading">
            <div className="place-section-card__head">
              <h2 id="place-sources-heading" className="place-section-card__title">
                {text("推薦來源", "Sources", "出典", "출처")}
              </h2>
              <span className="place-section-card__meta">
                {text("已核對","Verified","確認済み","확인됨")} · {verifiedLinks.length}
              </span>
            </div>

            <ul className="place-sources-list">
              {visibleSourceItems.map(({ link: sourceLink, platformLabel, sourceHref, cleanedQuote }) => (
                <li key={sourceLink.link_id || sourceLink.canonical_url} className="place-source-item">
                  <div className="place-source-item__top">
                    <span className="place-source-item__creator">
                      {sourceLink.creator_handle}
                      {sourceLink.creator_display_name &&
                      sourceLink.creator_display_name !== sourceLink.creator_handle
                        ? ` (${sourceLink.creator_display_name})`
                        : ""}
                    </span>
                    <span className="place-source-item__platform">
                      {platformLabel}
                    </span>
                  </div>
                  {cleanedQuote && (
                    <p className="place-source-item__quote">「{cleanedQuote}」</p>
                  )}
                  {sourceHref && (
                    <a
                      className="place-source-item__link"
                      href={sourceHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {platformLabel} ↗
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {!localizedSeo.reference && booking}

        <section className="explore-faq" aria-labelledby="place-faq-heading">
          <h2 id="place-faq-heading">
            {meta.displayName}{text("常見問題", " FAQ", " よくある質問", " 자주 묻는 질문")}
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

        {related.length > 0 && (
          <section className="place-section-card" aria-labelledby="place-related-heading">
            <div className="place-section-card__head">
              <h2 id="place-related-heading" className="place-section-card__title">
                {cityName} · {text("附近順吃與同城好店","Nearby & more places","周辺・他のおすすめ","주변 및 다른 맛집")}
              </h2>
              <a className="explore-card__action-link" href={link(`/explore/${city.id}`)}>
                {text("查看全部","All places","すべて見る","전체 보기")} ({city.count}) →
              </a>
            </div>
            <ul className="place-related-grid">
              {related.map((other) => {
                const otherEn = other.localized_names?.en?.trim();
                const showOtherEn =
                  international &&
                  otherEn &&
                  otherEn.toLowerCase() !== other.canonical_name.trim().toLowerCase();
                const distLabel = formatPlaceDistanceLabel(place, other, lang);
                return (
                  <li key={other.savvy_place_id}>
                    <a
                      className="place-related-card"
                      href={link(`/place/${other.savvy_place_id}`)}
                    >
                      <span className="place-related-card__title">
                        {other.canonical_name}
                        {showOtherEn ? ` (${otherEn})` : ""}
                      </span>
                      <span className="place-related-card__meta">
                        {other.district ? `${local(other.district)} · ` : ""}
                        {distLabel ? `${distLabel} · ` : ""}
                        {international
                          ? `${other.unbiased_consensus.source_count} sources · ${other.unbiased_consensus.creator_count} creators`
                          : `${other.unbiased_consensus.source_count} ${local("則無業配來源")} · ${other.unbiased_consensus.creator_count} ${local("位創作者")}`}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="explore-funnel" aria-labelledby="place-savvy-cta">
          <h2 id="place-savvy-cta">
            {text("存進 Savvy","Save in Savvy","Savvy に保存","Savvy에 저장")} · {meta.displayName}
          </h2>
          <p>
            {text("分享 IG、Threads 或小紅書貼文到 Savvy，確認分店後就能存到自己的地圖。", "Share a post with Savvy and confirm the branch to save it on your map.", "投稿を Savvy に共有し、店舗を確認して地図に保存。", "게시물을 Savvy에 공유하고 지점을 확인한 후 지도에 저장하세요.")}
          </p>
          <div className="explore-funnel__actions">
            <a
              className="guide-button"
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
            <a className="explore-funnel__secondary" href={link(`/explore/${city.id}`)}>
              {text("探索","Explore","探索","탐색")} · {cityName} →
            </a>
          </div>
          <p className="guide-small">{appCta.storeSubnote}</p>
        </section>

        <nav className="guide-related" aria-label="More Savvy guides">
          <h2>{text("延伸探索", "Explore more", "もっと見る", "더 둘러보기")}</h2>
          <a href={link(`/explore/${city.id}`)}>
            {cityName}{text("美食地圖", " food map", "グルメマップ", " 맛집 지도")} →
          </a>
          {nearbyMetroHref && nearbyMetroName && (
            <a href={nearbyMetroHref}>
              {nearbyMetroName}{text("周邊美食指南", " food guide", "周辺グルメガイド", " 주변 맛집 가이드")} →
            </a>
          )}
          <a href={link("/explore")}>{text("全部城市無業配地圖", "All cities", "すべての都市", "모든 도시")} →</a>
          {(city.id === "taipei" || city.id === "new_taipei") && (
            <a href={metroHref(lang)}>{text("台北捷運美食地圖", "Taipei MRT food guide", "台北MRTグルメ", "타이베이 MRT 맛집")} →</a>
          )}
          {city.id === "shanghai" && (
            <a href={lang==="zh-Hant"?"/shanghai":metroHref(lang)+"#shanghai"}>{text("上海地鐵美食地圖", "Shanghai metro food guide", "上海地下鉄グルメ", "상하이 지하철 맛집")} →</a>
          )}
        </nav>
      </main>
    </>
  );
}
