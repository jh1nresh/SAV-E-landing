import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import {
  getFoodStations,
  getShanghaiFoodStations,
  type FoodStation,
} from "../../../../lib/metro";
import { FOOD_DISCLAIMER_EN } from "../../../../lib/metro-logic.mjs";
import {
  enShopDisplayName,
  enShopMapLabel,
  enStationDescription,
  enStationIntro,
  enStationTitle,
  formatShopExitEn,
  formatShopHoursEn,
  formatShopPriceEn,
  guideStructuredDataEn,
  relatedEnglishTravelGuidesForStation,
  relatedStations,
  stationFaqEn,
  stationLineBadges,
  stationPrevNextByLine,
} from "../../../../lib/metro-editorial";
import {
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  guideHeadingEn,
  guideStationName,
  guideUpdatedAt,
  safeJsonLd,
  sanitizeDishForDescription,
  shopAnchor,
  shopMapLink,
  shopPhoto,
  stationNameEn,
} from "../../../../lib/metro-guide.mjs";
import { findSocialPlaceForMetroShop } from "../../../../lib/social-places";
import { SITE_ORIGIN } from "../../../../lib/site-content";
import { getAppCtaCopy } from "../../../../lib/release-state.mjs";
import { APP_STORE_URL } from "../../../site";
import TestList from "../../../TestList";
import BookingCta from "../../../components/BookingCta";
import ShanghaiPlanningHub from "../../../components/ShanghaiPlanningHub";
import UnbiasedConsensus from "../../../components/UnbiasedConsensus";
import {
  enTravelGuides,
  enTravelPath,
  getFeaturedTravelGuideForStation,
  travelPath,
  type TravelPlace,
} from "../../../zh-tw/travel/content";
import "../../../zh-tw/guides/guides.css";
import "../../../metro/food.css";

export const dynamicParams = false;

const stations = [...getFoodStations(), ...getShanghaiFoodStations()];
const stationBySlug = new Map(stations.map((s) => [s.slug, s]));

export function generateStaticParams() {
  return stations.map((s) => ({ slug: s.slug }));
}

function absoluteAssetUrl(path: string): string {
  return /^https?:\/\//.test(path) ? path : `${SITE_ORIGIN}${path}`;
}

function buildEnMetroSeoTitle(station: FoodStation): string {
  const base = enStationTitle(station);
  const { label: exitZh } = extractStationExits(station, 2);
  const exitEn = formatExitsEn(exitZh);
  if (!exitEn || /exit/i.test(base)) return base;
  const enStation = stationNameEn(station.slug, station.name_en);
  const transit = station.city === "shanghai" ? "Metro" : "MRT";
  return `${enStation} ${transit} Food (${exitEn} · ${station.shops.length} Spots) | Savvy`;
}

function withEnEditorialPersonAuthor(schema: Record<string, unknown>, origin: string) {
  const graph = Array.isArray(schema["@graph"]) ? schema["@graph"] : [];
  const personAuthor = {
    "@type": "Person",
    "@id": `${origin}/about#editor-jhin`,
    name: "Jhin (Savvy Editorial)",
    url: `${origin}/about`,
    sameAs: [
      "https://www.threads.com/@savvysave_",
      "https://github.com/jh1nresh/SAV-E-landing",
    ],
  };
  return {
    ...schema,
    "@graph": graph.map((node: Record<string, unknown>) =>
      node && node["@type"] === "Article"
        ? { ...node, author: personAuthor }
        : node,
    ),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const station = stationBySlug.get(slug);
  if (!station) notFound();

  const title = buildEnMetroSeoTitle(station);
  const description = enStationDescription(station);
  const url = `${SITE_ORIGIN}/en/metro/${station.slug}`;
  const zhUrl = `${SITE_ORIGIN}/metro/${station.slug}`;
  const photo = shopPhoto(station, station.shops[0]);
  const ogImageUrl = absoluteAssetUrl(photo ?? "/assets/savvy-share-monochrome.png");
  const enStation = stationNameEn(station.slug, station.name_en);
  const ogImageAlt = `${enStation} Station local food guide — Savvy`;

  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      languages: {
        "zh-Hant": zhUrl,
        "zh-Hans": `${SITE_ORIGIN}/zh-cn/metro/${station.slug}`,
        en: url,
        ja: `${SITE_ORIGIN}/ja/metro/${station.slug}`,
        ko: `${SITE_ORIGIN}/ko/metro/${station.slug}`,
        "x-default": zhUrl,
      },
    },
    openGraph: {
      title,
      description,
      url,
      locale: "en_US",
      type: "article",
      publishedTime: station.date,
      modifiedTime: guideUpdatedAt(station),
      images: [{ url: ogImageUrl, alt: ogImageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

function normalizeEnShopMatchKey(name: string): string {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\u3000\-－—–・·（）()【】「」『』.,、/\\|:：]/g, "");
}

function extractEnShopBaseKey(name: string): string {
  const stripped = name
    .normalize("NFKC")
    .trim()
    .replace(/[（(][^）)]*[）)]\s*$/, "")
    .replace(/\s*[-－—–]\s*[^\s]+(?:總店|本店|創始店|旗艦店|分店|門市|店)\s*$/, "")
    .replace(/\s+[^\s]+(?:總店|本店|創始店|旗艦店|分店|門市|店)\s*$/, "");
  return normalizeEnShopMatchKey(stripped || name);
}

function buildEnFeaturedShopKeySet(places: readonly TravelPlace[]): Set<string> {
  const keys = new Set<string>();
  for (const place of places) {
    for (const candidate of [place.name, place.localName, place.nameEn]) {
      if (!candidate) continue;
      const full = normalizeEnShopMatchKey(candidate);
      const base = extractEnShopBaseKey(candidate);
      if (full) keys.add(full);
      if (base.length >= 2) keys.add(base);
    }
  }
  return keys;
}

function isEnClassicShopInFeatured(
  shopName: string | null | undefined,
  featuredKeys: Set<string>,
): boolean {
  if (!shopName || featuredKeys.size === 0) return false;
  const full = normalizeEnShopMatchKey(shopName);
  if (full && featuredKeys.has(full)) return true;
  const base = extractEnShopBaseKey(shopName);
  return base.length >= 2 && featuredKeys.has(base);
}

function formatEnFeaturedAddressSnippet(place: TravelPlace): string {
  const raw = (place.formattedAddress ?? place.localAddress ?? "").trim();
  if (!raw) return "";
  return raw.replace(/^\d{3,6}\s*(?:台灣|臺灣)\s*/, "").trim();
}

export default async function EnglishStationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const station = stationBySlug.get(slug);
  if (!station) notFound();

  const featuredGuide = getFeaturedTravelGuideForStation(station.slug);
  const featuredPlaces = featuredGuide?.places ?? [];
  const featuredGuideHref = featuredGuide
    ? featuredGuide.en
      ? enTravelPath(featuredGuide.slug)
      : travelPath(featuredGuide.slug)
    : null;
  const featuredGuideTitle = featuredGuide?.en?.title ?? featuredGuide?.title ?? "";
  const featuredShopKeys = buildEnFeaturedShopKeySet(featuredPlaces);

  const shanghai = station.city === "shanghai";
  const enCityName = shanghai ? "Shanghai" : "Taipei";
  const enTransitName = shanghai ? "Metro" : "MRT";
  const enStationName = stationNameEn(station.slug, station.name_en);
  const enHeading = guideHeadingEn(station);
  const enIntro = enStationIntro(station);
  const lineBadges = stationLineBadges(station);
  const lineNeighbors = stationPrevNextByLine(station, stations);
  const moreStations = relatedStations(station, stations, 6);
  const nearbyHubs = (station.nearby_hubs ?? [])
    .map((hubSlug) => stationBySlug.get(hubSlug))
    .filter((hub): hub is FoodStation => Boolean(hub && hub.slug !== station.slug));
  const faqs = stationFaqEn(station);
  const travelGuides = relatedEnglishTravelGuidesForStation(station, enTravelGuides);

  const { label: exitSummaryZh } = extractStationExits(station, 3);
  const exitSummaryEn = formatExitsEn(exitSummaryZh);
  const { rangeLabel: priceSummaryZh } = extractPriceRange(station);
  const priceSummaryEn = formatPriceEn(priceSummaryZh);

  const shopViews = station.shops.map((shop, index) => {
    const matchedSocial = findSocialPlaceForMetroShop(station.city, {
      name: shop.name,
      address: shop.address,
    });
    const displayName = enShopDisplayName(shop, matchedSocial?.localized_names?.en);
    const consensusDishesEn = (matchedSocial?.unbiased_consensus?.must_order ?? [])
      .slice(0, 3)
      .map((d) => d.en)
      .filter(Boolean);
    const localDish = sanitizeDishForDescription(shop.dish) || shop.dish?.trim() || "";
    const dishPrimary = consensusDishesEn.length > 0 ? consensusDishesEn.join(" · ") : localDish;
    const priceEn = formatShopPriceEn(shop.price, station.city);
    const exitEn = formatShopExitEn(shop.exit_walk, station.city, guideStationName(station));
    const hoursEn = formatShopHoursEn(shop.hours);
    const photo = shopPhoto(station, shop);
    const map = shopMapLink(station, shop);
    const anchor = shopAnchor(shop, index);
    const safeSources = Array.isArray(shop.sources)
      ? shop.sources.filter(
          (u): u is string => typeof u === "string" && /^https?:\/\//.test(u),
        )
      : [];

    return {
      shop,
      index,
      anchor,
      displayName,
      dishPrimary,
      hasConsensusEnDish: consensusDishesEn.length > 0,
      localDish,
      priceEn,
      exitEn,
      hoursEn,
      photo,
      mapHref: map.href,
      mapLabel: enShopMapLabel(station),
      matchedSocial,
      safeSources,
      isInFeaturedThreads: isEnClassicShopInFeatured(shop.name, featuredShopKeys),
    };
  });

  const stripPhotos = shopViews
    .filter((view) => Boolean(view.photo))
    .slice(0, 4);

  const trackAccent =
    lineBadges.length > 1
      ? `linear-gradient(90deg, ${lineBadges.map((b) => b.color).join(", ")})`
      : lineBadges[0]?.color ?? "var(--sakura-ink, #1e1d1b)";

  const schema = withEnEditorialPersonAuthor(
    guideStructuredDataEn(station, SITE_ORIGIN, faqs) as Record<string, unknown>,
    SITE_ORIGIN,
  );

  const renderEnShopCard = (view: (typeof shopViews)[number]) => (
    <article
      className={view.photo ? "guide-card" : "guide-card nophoto"}
      id={view.anchor}
      tabIndex={-1}
      key={view.shop.key ?? view.index}
    >
      {view.photo ? (
        <figure className="food-shop-photo">
          <img
            src={view.photo}
            alt={`${view.displayName} near ${enStationName} ${enTransitName} Station`}
            width={800}
            height={600}
            loading={view.index === 0 ? "eager" : "lazy"}
            fetchPriority={view.index === 0 ? "high" : undefined}
          />
          <figcaption>{view.displayName}</figcaption>
        </figure>
      ) : (
        <div className="food-nophoto-header">
          <span className="food-shop-num">
            {String(view.index + 1).padStart(2, "0")}
          </span>
          {view.exitEn && <span className="food-exit-pill">{view.exitEn}</span>}
        </div>
      )}

      <h2>{view.displayName}</h2>
      {view.isInFeaturedThreads && (
        <p className="metro-threads-overlap-badge">Also in latest Threads photo picks</p>
      )}

      {!view.photo && view.dishPrimary && (
        <p className="food-dish-highlight">Signature: {view.dishPrimary}</p>
      )}

      <dl>
        {view.dishPrimary && (
          <div className="food-row">
            <dt>What to order</dt>
            <dd>{view.dishPrimary}</dd>
          </div>
        )}
        {view.hasConsensusEnDish &&
          view.localDish &&
          view.localDish !== view.dishPrimary && (
            <div className="food-row">
              <dt>Local menu name</dt>
              <dd>{view.localDish}</dd>
            </div>
          )}
        {view.priceEn && (
          <div className="food-row">
            <dt>{shanghai ? "Reference price (CNY)" : "Reference price (TWD)"}</dt>
            <dd>{view.priceEn}</dd>
          </div>
        )}
        {view.exitEn && (
          <div className="food-row">
            <dt>Exit &amp; walk</dt>
            <dd>{view.exitEn}</dd>
          </div>
        )}
        {view.hoursEn && (
          <div className="food-row">
            <dt>Hours</dt>
            <dd>{view.hoursEn}</dd>
          </div>
        )}
        {view.shop.address && (
          <div className="food-row">
            <dt>Local address (show taxi / map)</dt>
            <dd>{view.shop.address}</dd>
          </div>
        )}
      </dl>

      <div className="food-map-actions">
        <a
          className="food-map-link"
          href={view.mapHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${view.mapLabel} for ${view.displayName}`}
        >
          {view.mapLabel} ↗
        </a>
        {view.matchedSocial?.savvy_place_id && (
          <a
            className="food-search-link"
            href={`/place/${view.matchedSocial.savvy_place_id}`}
          >
            Ad-free local reviews →
          </a>
        )}
      </div>

      {view.matchedSocial && (
        <UnbiasedConsensus
          savvyPlaceId={view.matchedSocial.savvy_place_id}
          regionJurisdiction={view.matchedSocial.region_jurisdiction}
          consensus={view.matchedSocial.unbiased_consensus}
          links={view.matchedSocial.links}
          lang="en"
          compact
        />
      )}

      {view.safeSources.length > 0 && (
        <details className="food-sources">
          <summary>Public reference sources ({view.safeSources.length})</summary>
          <ul className="food-source-list">
            {view.safeSources.map((url, srcIdx) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  Public source {srcIdx + 1} ↗
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );

  return (
    <main className="guide-shell metro-food metro-detail detail-station">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />

      <div className="metro-detail-topbar">
        <a className="guide-back" href="/en/metro">
          ← All Taipei &amp; Shanghai MRT Food Guides
        </a>
        <nav className="food-breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Savvy</a>
          <span aria-hidden="true">/</span>
          <a href="/en/metro">MRT Food Guide</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{enStationName}</span>
          <span aria-hidden="true">·</span>
          <a href={`/metro/${station.slug}`} hrefLang="zh-Hant">
            繁體中文
          </a>
        </nav>
      </div>

      <header
        className="guide-header metro-detail-header"
        style={{ "--metro-track": trackAccent } as CSSProperties}
      >
        <div className="detail-intro">
        <h1 className="guide-title">{enHeading}</h1>
        <p className="guide-lead food-intro">{enIntro}</p>

        <div className="food-meta-chips" aria-label="Station overview">
          <span className="food-meta-chip">{enCityName}</span>
          {lineBadges.map((badge) =>
            badge.hubPath ? (
              <a
                key={badge.code}
                href={badge.hubPath}
                className="metro-line-badge metro-line-badge--link"
              >
                <span
                  className="metro-line-badge-dot"
                  style={{ backgroundColor: badge.color }}
                  aria-hidden="true"
                />
                {badge.nameEn} ({badge.shortNameEn})
              </a>
            ) : (
              <span key={badge.code} className="metro-line-badge">
                <span
                  className="metro-line-badge-dot"
                  style={{ backgroundColor: badge.color }}
                  aria-hidden="true"
                />
                {badge.nameEn} ({badge.shortNameEn})
              </span>
            ),
          )}
          <span className="food-meta-chip">
            {station.shops.length} curated {station.shops.length === 1 ? "spot" : "spots"}
          </span>
          {exitSummaryEn && (
            <span className="food-meta-chip">Main exits: {exitSummaryEn}</span>
          )}
          {priceSummaryEn && (
            <span className="food-meta-chip">Prices: {priceSummaryEn}</span>
          )}
          <span className="food-meta-chip">
            {shanghai ? "Prices in CNY" : "Prices in TWD"}
          </span>
        </div>

        <div className="metro-detail-meta-bar">
          <p className="guide-small">
            Curated &amp; field-verified by <a href="/about">Jhin (Savvy Editorial)</a> · Original
            notes <time dateTime={station.date}>{station.date}</time> · Updated{" "}
            <time dateTime={guideUpdatedAt(station)}>{guideUpdatedAt(station)}</time>
          </p>
          <p className="guide-small">{FOOD_DISCLAIMER_EN}</p>
        </div>

        </div>
        {stripPhotos.length > 0 && (
          <div
            className={`metro-station-strip metro-station-strip--${stripPhotos.length}`}
            aria-label="Featured dishes near this station"
          >
            {stripPhotos.map((item, idx) => (
              <a key={item.anchor} className="metro-strip-tile" href={`#${item.anchor}`}>
                <div className="metro-strip-frame">
                  <img
                    src={item.photo!}
                    alt={item.displayName}
                    width={640}
                    height={480}
                    loading={idx < 2 ? "eager" : "lazy"}
                    decoding="async"
                  />
                </div>
                <span className="metro-strip-caption">{item.displayName}</span>
              </a>
            ))}
          </div>
        )}
      </header>

      {featuredGuide && featuredGuideHref && featuredPlaces.length > 0 && (
        <section
          className="metro-threads-featured"
          aria-labelledby="en-metro-threads-featured-heading"
        >
          <div className="metro-threads-featured-header">
            <div className="metro-threads-featured-copy">
              <span className="metro-threads-featured-eyebrow">
                Latest Threads Real-Photo Picks · {featuredGuide.date}
              </span>
              <h2 id="en-metro-threads-featured-heading">{featuredGuideTitle}</h2>
              <p className="guide-small metro-threads-featured-sub">
                {featuredPlaces.length} fresh real-photo picks from Threads, shown alongside the
                classic station directory below.
              </p>
            </div>
            <a
              className="metro-threads-featured-cta"
              href={featuredGuideHref}
              hrefLang={featuredGuide.en ? "en" : "zh-Hant"}
            >
              {featuredGuide.en ? "View full photo guide →" : "View full photo guide (ZH) →"}
            </a>
          </div>
          <div className="metro-threads-featured-grid">
            {featuredPlaces.map((place, idx) => {
              const thumb =
                place.photoSrc ??
                featuredGuide.images?.[idx + 1]?.src ??
                featuredGuide.images?.[0]?.src;
              const addrSnippet = formatEnFeaturedAddressSnippet(place);
              return (
                <a
                  key={`${place.name}-${idx}`}
                  className="metro-threads-featured-card"
                  href={`${featuredGuideHref}#places`}
                  hrefLang={featuredGuide.en ? "en" : "zh-Hant"}
                >
                  {thumb && (
                    <div className="metro-threads-featured-thumb">
                      <img
                        src={thumb}
                        alt={place.nameEn || place.name}
                        width={108}
                        height={135}
                        loading={idx < 6 ? "eager" : "lazy"}
                        decoding="async"
                      />
                    </div>
                  )}
                  <div className="metro-threads-featured-body">
                    <span className="metro-threads-featured-num">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <strong className="metro-threads-featured-name">
                      {place.nameEn || place.name}
                    </strong>
                    {addrSnippet && (
                      <span className="metro-threads-featured-addr">{addrSnippet}</span>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {shopViews.length > 0 && (
        <section
          className="food-comparison guide-section food-quick-index"
          aria-labelledby="en-food-comparison-heading"
        >
          <h2 id="en-food-comparison-heading">
            Quick Comparison ({station.shops.length}{" "}
            {station.shops.length === 1 ? "Spot" : "Spots"})
          </h2>
          <p className="food-table-hint guide-small" id="en-food-table-hint">
            Scroll horizontally to compare signature dishes, reference prices, exit walks, and
            hours.
          </p>
          <div
            className="guide-table-scroll"
            role="region"
            aria-labelledby="en-food-comparison-caption"
            aria-describedby="en-food-table-hint"
            tabIndex={0}
          >
            <table className="food-comparison-table">
              <caption id="en-food-comparison-caption">
                {enStationName} {enTransitName} Station Quick Directory
              </caption>
              <colgroup>
                {["22%", "24%", "14%", "20%", "20%"].map((width, idx) => (
                  <col key={idx} style={{ width }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Spot</th>
                  <th scope="col">Signature dish</th>
                  <th scope="col">Price</th>
                  <th scope="col">Exit &amp; walk</th>
                  <th scope="col">Hours</th>
                </tr>
              </thead>
              <tbody>
                {shopViews.map((view) => (
                  <tr key={view.anchor}>
                    <th scope="row">
                      <a href={`#${view.anchor}`}>{view.displayName}</a>
                    </th>
                    <td>{view.dishPrimary || "—"}</td>
                    <td>{view.priceEn || "Check on site"}</td>
                    <td>{view.exitEn || "—"}</td>
                    <td>{view.hoursEn || "Check hours"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="guide-small">
            Reference prices are collected from public menus and notes; confirm in-store prices and
            holiday hours on site.
          </p>
        </section>
      )}

      {exitSummaryEn && (
        <section className="food-plan" aria-labelledby="en-food-exit-walk-heading">
          <h2 id="en-food-exit-walk-heading">
            {enStationName} {enTransitName} Exit-Walk Quick Guide ({exitSummaryEn})
          </h2>
          <ul>
            {shopViews.map((view) =>
              view.exitEn ? (
                <li key={view.anchor}>
                  <a href={`#${view.anchor}`}>
                    <strong>{view.displayName}</strong>
                  </a>
                  {" — "}
                  {view.exitEn}
                  {view.priceEn ? ` (${view.priceEn})` : ""}
                </li>
              ) : null,
            )}
          </ul>
        </section>
      )}

      <div className="guide-grid food-shops">
        {shopViews.slice(0, 2).map((view) => renderEnShopCard(view))}
      </div>

      <BookingCta
        surface="metro"
        slug={slug}
        locale="en"
        variant="pill"
        title={
          shanghai
            ? "Shanghai Hotels, Tickets & No-VPN eSIM"
            : "Taipei Day Tours, Hot Springs, Hotels & eSIM"
        }
      />

      {shopViews.length > 2 && (
        <div className="guide-grid food-shops">
          {shopViews.slice(2).map((view) => renderEnShopCard(view))}
        </div>
      )}

      {shanghai && (
        <ShanghaiPlanningHub
          currentPath={`/en/metro/${station.slug}`}
          currentSlug={station.slug}
          locale="en"
          compact
        />
      )}

      {lineNeighbors.length > 0 && (
        <nav
          className="food-before-going guide-related"
          aria-label="Previous and next MRT stations on the same line"
        >
          <h2>Previous &amp; Next Stops on This Line</h2>
          {lineNeighbors.map(({ line, prev, next }) => (
            <div key={line.code} className="food-related-links">
              {line.hubPath ? (
                <a
                  href={line.hubPath}
                  className="metro-line-badge metro-line-badge--link"
                >
                  <span
                    className="metro-line-badge-dot"
                    style={{ backgroundColor: line.color }}
                    aria-hidden="true"
                  />
                  {line.nameEn} ({line.shortNameEn} Line)
                </a>
              ) : (
                <span className="metro-line-badge">
                  <span
                    className="metro-line-badge-dot"
                    style={{ backgroundColor: line.color }}
                    aria-hidden="true"
                  />
                  {line.nameEn}:
                </span>
              )}
              {prev && (
                <a href={`/en/metro/${prev.slug}`}>
                  ← {stationNameEn(prev.slug, prev.name_en)}
                </a>
              )}
              <span className="food-meta-chip" aria-current="page">
                {enStationName}
              </span>
              {next && (
                <a href={`/en/metro/${next.slug}`}>
                  {stationNameEn(next.slug, next.name_en)} →
                </a>
              )}
              {line.hubPath && (
                <a href={line.hubPath}>
                  All {line.shortNameEn} Line stops →
                </a>
              )}
            </div>
          ))}
        </nav>
      )}

      {faqs.length > 0 && (
        <section
          className="guide-section food-faq"
          id="faq"
          aria-labelledby="en-food-faq-heading"
        >
          <h2 id="en-food-faq-heading">
            {enStationName} {enTransitName} Food Guide FAQ
          </h2>
          {faqs.map(({ question, answer }) => (
            <div className="food-faq-item" key={question}>
              <h3>{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </section>
      )}

      <section className="food-plan" aria-labelledby="en-food-save-heading">
        <h2 id="en-food-save-heading">
          Save all {station.shops.length} spots to your Savvy map
        </h2>
        <p>
          Share any restaurant post or link from your iPhone to Savvy, confirm the exact branch,
          and save it to your personal map so it is ready the moment you walk out of{" "}
          {enStationName} {enTransitName} Station.
        </p>
        <div className="food-map-actions">
          <a
            className="guide-button"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            target="_blank"
            rel="noopener noreferrer"
          >
            {getAppCtaCopy("en").storePrimaryLabel} ↗
          </a>
          <TestList city={station.city} guideSlug={station.slug} lang="en" />
        </div>
        <p className="guide-small">{getAppCtaCopy("en").storeSubnote}</p>
        <div className="food-map-actions food-secondary-links">
          <a className="food-search-link" href="/en/app">
            Explore Savvy App features →
          </a>
          <a className="food-search-link" href="/explore">
            Browse Ad-Free Creator Map →
          </a>
          <a className="food-search-link" href="/en/travel">
            Read English Travel Guides →
          </a>
        </div>
      </section>

      {nearbyHubs.length > 0 && (
        <nav
          className="food-before-going guide-related food-nearby-hubs"
          aria-label="Nearby Food Hubs"
        >
          <h2>Nearby Food Hubs</h2>
          <p className="guide-small">
            Looking for even denser dining options? Try these adjacent stations:
          </p>
          <div className="food-related-links">
            {nearbyHubs.map((hub) => (
              <a key={hub.slug} href={`/en/metro/${hub.slug}`}>
                {stationNameEn(hub.slug, hub.name_en)} Food Guide →
              </a>
            ))}
          </div>
        </nav>
      )}

      {moreStations.length > 0 && (
        <nav
          className="food-before-going guide-related"
          aria-label="More stations along connected lines"
        >
          <h2>More Stations on Connected Lines</h2>
          <div className="food-related-links">
            {moreStations.map((other) => (
              <a key={other.slug} href={`/en/metro/${other.slug}`}>
                {stationNameEn(other.slug, other.name_en)} Food Guide →
              </a>
            ))}
            <a href="/en/metro">Browse all {stations.length} MRT food stations →</a>
          </div>
        </nav>
      )}

      {travelGuides.length > 0 && (
        <nav
          className="food-before-going guide-related"
          aria-label="Related English travel guides"
        >
          <h2>Related {enCityName} Food &amp; Travel Guides</h2>
          <div className="food-related-links">
            {travelGuides.map((guide) => (
              <a key={guide.slug} href={enTravelPath(guide.slug)}>
                {guide.en.title} →
              </a>
            ))}
            <a href="/en/travel">View all English travel guides →</a>
          </div>
        </nav>
      )}

      <details className="food-before-going food-sources">
        <summary>Before you go</summary>
        <p>
          Reference prices compiled from menus, delivery listings, and dining notes may differ from
          current in-store pricing. Always check same-day opening hours, weekly rest days, and
          dine-in rules before visiting.
        </p>
        <p>
          Map links search by store name and local address via{" "}
          {shanghai ? "Amap" : "Apple Maps"}. Walking times are estimates from station exits.
        </p>
      </details>
    </main>
  );
}
