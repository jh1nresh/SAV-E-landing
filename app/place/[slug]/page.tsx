import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getExploreAffiliatesForCity } from "../../../lib/affiliates";
import { EXPLORE_PRECISION_LABELS } from "../../../lib/explore-seo.mjs";
import { safeJsonLd } from "../../../lib/metro-guide.mjs";
import {
  PLACE_STATIC_LIMIT,
  buildPlaceFaq,
  buildPlaceMeta,
  buildPlaceSchema,
  cleanPlaceCaveats,
  cleanPlaceHighlights,
  formatOfficialSocialLabel,
  getVerifiedPlaceLinks,
  isSafeExternalUrl,
  isSafeImageUrl,
  isVerifiedPlaceIndexable,
  resolvePlaceCityFacet,
} from "../../../lib/place-seo.mjs";
import { SITE_ORIGIN } from "../../../lib/site-content";
import {
  buildAppleMapsLink,
  getRelatedVerifiedPlacesInCity,
  getSocialCityById,
  getSocialPlaceSummary,
  getTopVerifiedSocialPlacesForStaticGen,
  getVerifiedSocialPlaceBySlug,
  type PlaceSocialLinkPublic,
} from "../../../lib/social-places";
import { APP_STORE_URL, TESTFLIGHT_URL } from "../../site";
import BookingCta from "../../components/BookingCta";
import ChinaSurvivalKit from "../../components/ChinaSurvivalKit";
import "../../components/unbiased-consensus.css";
import "../../zh-tw/guides/guides.css";
import "../../explore/explore.css";
import "../place.css";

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
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const base = resolvePlaceBase(slug);
  if (!base) notFound();

  const { meta, place, city } = base;
  const coverUrl = isSafeImageUrl(place.cover_image?.url) ? place.cover_image!.url : null;
  const ogImageUrl = coverUrl
    ? coverUrl.startsWith("/")
      ? `${SITE_ORIGIN}${coverUrl}`
      : coverUrl
    : `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;

  const indexable = isVerifiedPlaceIndexable(place);

  return {
    title: meta.title,
    description: meta.description,
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    alternates: {
      canonical: meta.canonicalUrl,
      types: { "text/markdown": `${meta.canonicalUrl}.md` },
    },
    openGraph: {
      title: meta.title,
      description: meta.description,
      url: meta.canonicalUrl,
      type: "article",
      locale: "en_US",
      alternateLocale: ["zh_TW"],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${meta.bilingualName} — ${city.labelEn} | Savvy`,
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

export default async function VerifiedPlacePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const base = resolvePlaceBase(slug);
  if (!base) notFound();

  const { place, city, meta } = base;
  const generatedAt = getSocialPlaceSummary().generated_at;
  const highlights = cleanPlaceHighlights(place);
  const caveats = cleanPlaceCaveats(place);
  const faqs = buildPlaceFaq({ place, city, meta, highlights, caveats });
  const related = getRelatedVerifiedPlacesInCity(place, 6);
  const schema = buildPlaceSchema({
    origin: SITE_ORIGIN,
    place,
    city,
    meta,
    faqs,
    generatedAt,
  });

  const consensus = place.unbiased_consensus;
  const precLabel =
    EXPLORE_PRECISION_LABELS[place.coord_precision] ?? EXPLORE_PRECISION_LABELS.street;
  const mustOrder = consensus.must_order ?? [];
  const verifiedLinks = getVerifiedPlaceLinks(place);
  const appleMapsUrl = buildAppleMapsLink(place);
  const updatedDate = (place.updated_at || generatedAt).slice(0, 10);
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
  const safeCoverUrl = isSafeImageUrl(place.cover_image?.url) ? place.cover_image!.url : null;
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
  const hasCityAffiliates = getExploreAffiliatesForCity(city.id, { locale: "en" }).length > 0;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <main className="guide-shell place-shell" lang={consensus.summary_en ? "en" : "zh-Hant"}>
        <nav className="place-breadcrumb" aria-label="Breadcrumb">
          <a href="/explore">Explore 無業配地圖</a>
          <span className="place-breadcrumb__sep" aria-hidden="true">/</span>
          <a href={`/explore/${city.id}`}>
            {city.labelEn} · {city.labelZh}
          </a>
          <span className="place-breadcrumb__sep" aria-hidden="true">/</span>
          <span className="place-breadcrumb__current" aria-current="page">
            {meta.displayName}
          </span>
        </nav>

        <header className="guide-header">
          <p className="guide-eyebrow">
            AD-FREE VERIFIED PLACE · {meta.countryNameEn.toUpperCase()} · {city.labelZh}無業配核實口碑
          </p>

          <div className="place-hero-tags">
            <span className="explore-tag">
              {meta.categoryLabelEn} · {meta.categoryLabelZh}
            </span>
            {place.district && <span className="explore-tag">{place.district}</span>}
            <span className="explore-tag">{precLabel.en}</span>
            <span className="consensus-box__badge" data-zero-ad="true">
              <span aria-hidden="true">✓</span>
              <span>{consensus.anti_ad_badge.label_en}</span>
            </span>
            {meta.isMainland && place.inbound_china_kit && (
              <span className="explore-tag explore-tag--cn">China Survival Kit</span>
            )}
          </div>

          <h1 className="guide-title">{meta.displayName}</h1>
          {meta.hasDistinctEnglishName && meta.englishName && (
            <p className="place-hero-sub" lang="en">
              {meta.englishName}
            </p>
          )}

          {consensus.summary_en ? (
            <>
              <p className="guide-lead" lang="en">
                {consensus.summary_en}
              </p>
              {consensus.summary &&
                consensus.summary.trim() !== consensus.summary_en.trim() && (
                  <p className="place-hero-lead-zh">{consensus.summary}</p>
                )}
            </>
          ) : (
            <p className="guide-lead">{consensus.summary}</p>
          )}

          <div className="explore-hub-cta-row">
            <a
              className="guide-button"
              href={appleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open in Apple Maps ↗
            </a>
            {safeAmapUrl && (
              <a
                className="explore-funnel__secondary"
                href={safeAmapUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open in Amap 高德地圖 ↗
              </a>
            )}
            <a
              className="explore-funnel__secondary"
              href={`/explore?city=${city.id}&place=${place.savvy_place_id}`}
            >
              View on {city.labelEn} Map →
            </a>
            <a
              className="explore-funnel__secondary"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              Save in Savvy iOS ↗
            </a>
          </div>

          <div
            className="explore-stats"
            aria-label={`${meta.displayName} verification statistics`}
          >
            <div className="explore-stat">
              <span className="explore-stat__num">{consensus.source_count}</span>
              <span className="explore-stat__label">Real Sources · 無業配來源</span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{consensus.creator_count}</span>
              <span className="explore-stat__label">Creators · 獨立創作者</span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">
                {consensus.anti_ad_badge.quarantined_count}
              </span>
              <span className="explore-stat__label">Ads Filtered · 攔截業配</span>
            </div>
            <div className="explore-stat">
              <span className="explore-stat__num">{updatedDate}</span>
              <span className="explore-stat__label">Verified · 最近核對</span>
            </div>
          </div>
        </header>

        {safeCoverUrl && (
          <figure className="place-cover">
            <img
              src={safeCoverUrl}
              alt={meta.bilingualName}
              width={960}
              height={540}
            />
            {place.cover_image?.attribution && (
              <figcaption>{place.cover_image.attribution}</figcaption>
            )}
          </figure>
        )}

        <section className="place-section-card" aria-labelledby="place-facts-heading">
          <div className="place-section-card__head">
            <h2 id="place-facts-heading" className="place-section-card__title">
              Location &amp; Practical Info · 地址與交通資訊
            </h2>
            <span className="place-section-card__meta">
              {city.labelEn} · {city.labelZh}
            </span>
          </div>

          <dl className="place-facts-grid">
            <div className="place-fact">
              <dt>City &amp; District · 城市區域</dt>
              <dd>
                {city.labelEn} ({city.labelZh})
                {place.district ? ` · ${place.district}` : ""}
              </dd>
            </div>
            {place.address && (
              <div className="place-fact">
                <dt>Address · 地址</dt>
                <dd>{place.address}</dd>
              </div>
            )}
            {place.nearest_transit && (
              <div className="place-fact">
                <dt>Nearest Transit · 鄰近捷運／地鐵</dt>
                <dd>{place.nearest_transit}</dd>
              </div>
            )}
            {place.place_info?.opening_hours && (
              <div className="place-fact">
                <dt>Opening Hours · 營業時間</dt>
                <dd>{place.place_info.opening_hours}</dd>
              </div>
            )}
            {place.place_info?.phone && (
              <div className="place-fact">
                <dt>Phone · 電話</dt>
                <dd>{place.place_info.phone}</dd>
              </div>
            )}
            {hasValidCoords && (
              <div className="place-fact">
                <dt>WGS-84 Coordinates · 座標</dt>
                <dd>
                  {lat.toFixed(6)}, {lng.toFixed(6)} ({precLabel.en})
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
                  Official Website ↗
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
                Point &amp; Order · 必點招牌
              </h2>
              <span className="place-section-card__meta">
                Show local name when ordering
              </span>
            </div>
            <ul className="place-dishes-grid">
              {mustOrder.map((dish) => (
                <li key={`${dish.local}|${dish.en}`} className="place-dish-card">
                  <span className="place-dish-card__en" lang="en">
                    {dish.en || dish.local}
                  </span>
                  {dish.local && dish.local !== dish.en && (
                    <span className="place-dish-card__local">{dish.local}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="place-section-card" aria-labelledby="place-consensus-heading">
          <div className="place-section-card__head">
            <h2 id="place-consensus-heading" className="place-section-card__title">
              Ad-Free Highlights &amp; Honest Watch-Outs · 好評亮點與老實說避雷
            </h2>
            <span className="place-section-card__meta">
              Zero paid promos · {consensus.creator_count} creators
            </span>
          </div>

          <div className="place-consensus-cols">
            <div className="place-consensus-col">
              <h3>Highlights · 好評亮點</h3>
              {highlights.length > 0 ? (
                <ul>
                  {highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="consensus-box__empty">
                  Verified organic recommendation across {consensus.source_count} creator source
                  {consensus.source_count === 1 ? "" : "s"}.
                </p>
              )}
            </div>

            <div className="place-consensus-col place-consensus-col--caveats">
              <h3>Honest Watch-Outs · 老實說避雷</h3>
              {caveats.length > 0 ? (
                <ul>
                  {caveats.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="consensus-box__empty">
                  No major caveats flagged yet — verify current hours and queue times before visiting.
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
                Verifiable Creator Sources · 獨立創作者出處
              </h2>
              <span className="place-section-card__meta">
                {verifiedLinks.length} verified link{verifiedLinks.length === 1 ? "" : "s"} · facts &amp; attribution only
              </span>
            </div>

            <ul className="place-sources-list">
              {verifiedLinks.slice(0, 12).map((link) => {
                const platformLabel = formatPlatformDisplay(link);
                return (
                  <li key={link.link_id || link.canonical_url} className="place-source-item">
                    <div className="place-source-item__top">
                      <span className="place-source-item__creator">
                        {link.creator_handle}
                        {link.creator_display_name &&
                        link.creator_display_name !== link.creator_handle
                          ? ` (${link.creator_display_name})`
                          : ""}
                      </span>
                      <span className="place-source-item__platform">
                        {platformLabel}
                      </span>
                    </div>
                    {link.evidence_quote && (
                      <p className="place-source-item__quote">「{link.evidence_quote}」</p>
                    )}
                    <a
                      className="place-source-item__link"
                      href={link.canonical_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Read original post on {platformLabel} ↗
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {hasCityAffiliates && (
          <BookingCta
            surface="explore"
            slug={city.id}
            locale="en"
            variant="pill"
            title={`${city.labelEn} Travel Essentials & No-VPN eSIM · ${city.labelZh}行前預訂`}
          />
        )}

        <section className="explore-faq" aria-labelledby="place-faq-heading">
          <h2 id="place-faq-heading">
            {meta.displayName} FAQ · 常見問題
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

        {related.length > 0 && (
          <section className="place-section-card" aria-labelledby="place-related-heading">
            <div className="place-section-card__head">
              <h2 id="place-related-heading" className="place-section-card__title">
                More Verified Spots in {city.labelEn} · {city.labelZh}同城口碑好店
              </h2>
              <a className="explore-card__action-link" href={`/explore/${city.id}`}>
                All {city.count} {city.labelEn} spots →
              </a>
            </div>
            <ul className="place-related-grid">
              {related.map((other) => {
                const otherEn = other.localized_names?.en?.trim();
                const showOtherEn =
                  otherEn && otherEn.toLowerCase() !== other.canonical_name.trim().toLowerCase();
                return (
                  <li key={other.savvy_place_id}>
                    <a
                      className="place-related-card"
                      href={`/place/${other.savvy_place_id}`}
                    >
                      <span className="place-related-card__title">
                        {other.canonical_name}
                        {showOtherEn ? ` (${otherEn})` : ""}
                      </span>
                      <span className="place-related-card__meta">
                        {other.district ? `${other.district} · ` : ""}
                        {other.unbiased_consensus.source_count} sources ·{" "}
                        {other.unbiased_consensus.creator_count} creators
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
            Save {meta.displayName} to your personal map in Savvy iOS
          </h2>
          <p>
            Share any Instagram Reel, Threads post, Xiaohongshu note, or TikTok link to Savvy on
            iPhone to verify the exact branch, strip paid promos, and organize your walkable trip
            itinerary — with zero ads.
          </p>
          <div className="explore-funnel__actions">
            <a
              className="guide-button"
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
            <a className="explore-funnel__secondary" href={`/explore/${city.id}`}>
              Browse {city.labelEn} ({city.labelZh}) Guide →
            </a>
          </div>
        </section>

        <nav className="guide-related" aria-label="More Savvy guides">
          <h2>Explore more Savvy guides · 延伸探索</h2>
          <a href={`/explore/${city.id}`}>
            {city.labelEn} ({city.labelZh}) ad-free food &amp; local reviews →
          </a>
          <a href="/explore">All verified cities interactive map · 全部城市無業配地圖 →</a>
          {city.id === "taipei" && (
            <a href="/metro">Taipei MRT 109-station food map · 台北捷運美食地圖 →</a>
          )}
          {city.id === "shanghai" && (
            <a href="/shanghai">Shanghai Metro food map · 上海地鐵美食地圖 →</a>
          )}
        </nav>
      </main>
    </>
  );
}
