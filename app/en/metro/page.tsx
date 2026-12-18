import type { Metadata } from "next";
import type { CSSProperties } from "react";
import {
  getFoodStations,
  getShanghaiFoodStations,
  type FoodStation,
} from "../../../lib/metro";
import {
  TAIPEI_LINES,
  getLineStations,
  type TaipeiLineCode,
} from "../../../lib/metro-lines-network.mjs";
import { FOOD_DISCLAIMER_EN } from "../../../lib/metro-logic.mjs";
import {
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  safeJsonLd,
  shopPhoto,
  stationNameEn,
} from "../../../lib/metro-guide.mjs";
import {
  enMetroHubSchema,
  stationLineBadges,
  topDishesEn,
} from "../../../lib/metro-editorial";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { APP_STORE_URL } from "../../site";
import { enTravelGuides, enTravelPath } from "../../zh-tw/travel/content";
import "../../zh-tw/guides/guides.css";
import "../../metro/food.css";

const taipeiStations = getFoodStations();
const shanghaiStations = getShanghaiFoodStations();
const allStations = [...taipeiStations, ...shanghaiStations];
const totalTaipeiShops = taipeiStations.reduce((sum, s) => sum + s.shops.length, 0);
const totalShanghaiShops = shanghaiStations.reduce((sum, s) => sum + s.shops.length, 0);
const totalShops = totalTaipeiShops + totalShanghaiShops;

const HUB_TITLE = "Taipei & Shanghai MRT Food Guide (2026) — Best Local Eats by Station | Savvy";
const HUB_DESCRIPTION = `Browse ${totalShops} curated local restaurants across ${taipeiStations.length} Taipei MRT stations and ${shanghaiStations.length} Shanghai Metro stops — organized by transit line, exit walk time, and reference prices.`;

export const metadata: Metadata = {
  title: HUB_TITLE,
  description: HUB_DESCRIPTION,
  alternates: {
    canonical: `${SITE_ORIGIN}/en/metro`,
    types: { "text/markdown": `${SITE_ORIGIN}/en/metro.md` },
    languages: {
      "zh-Hant": `${SITE_ORIGIN}/metro`,
      "zh-Hans": `${SITE_ORIGIN}/zh-cn/metro`,
      en: `${SITE_ORIGIN}/en/metro`,
      ja: `${SITE_ORIGIN}/ja/metro`,
      ko: `${SITE_ORIGIN}/ko/metro`,
      "x-default": `${SITE_ORIGIN}/metro`,
    },
  },
  openGraph: {
    title: HUB_TITLE,
    description: HUB_DESCRIPTION,
    url: `${SITE_ORIGIN}/en/metro`,
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "/assets/savvy-share-monochrome.png",
        width: 1200,
        height: 630,
        alt: "Savvy — Taipei & Shanghai MRT Food Guide",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: HUB_TITLE,
    description: HUB_DESCRIPTION,
  },
};

function EnStationCard({
  station,
  eager = false,
}: {
  station: FoodStation;
  eager?: boolean;
}) {
  const enName = stationNameEn(station.slug, station.name_en);
  const badges = stationLineBadges(station);
  const { label: exitsZh } = extractStationExits(station, 2);
  const exitsEn = formatExitsEn(exitsZh);
  const { floorLabel } = extractPriceRange(station);
  const priceEn = formatPriceEn(floorLabel);
  const dishesEn = topDishesEn(station);
  const photo = shopPhoto(station, station.shops[0]);
  const primaryColor = badges[0]?.color ?? "var(--sakura-ink, #1e1d1b)";
  const spotLabel = `${station.shops.length} ${station.shops.length === 1 ? "spot" : "spots"}`;

  return (
    <a
      className={
        photo
          ? "metro-station-card metro-station-card--photo"
          : "metro-station-card metro-station-card--compact"
      }
      href={`/en/metro/${station.slug}`}
      style={!photo ? ({ "--metro-accent": primaryColor } as CSSProperties) : undefined}
    >
      {photo && (
        <div className="metro-card-thumb">
          <img
            src={photo}
            alt={`${enName} Station local food`}
            width={640}
            height={400}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
          />
        </div>
      )}
      <div className="metro-card-body">
        <div className="metro-card-top">
          <div className="metro-card-badges">
            {badges.map((badge) => (
              <span key={badge.code} className="metro-line-badge">
                <span
                  className="metro-line-badge-dot"
                  style={{ backgroundColor: badge.color }}
                  aria-hidden="true"
                />
                {badge.shortNameEn}
              </span>
            ))}
          </div>
          {priceEn && <span className="metro-price-tag">{priceEn}</span>}
        </div>
        <h3>
          <span>{enName}</span>
          <small>{spotLabel}</small>
        </h3>
        {exitsEn && <p className="metro-exit-tag">{exitsEn}</p>}
        {dishesEn && <p className="metro-card-dishes">{dishesEn}</p>}
        <span className="metro-card-cta">View station guide →</span>
      </div>
    </a>
  );
}

export default function EnglishMetroDirectoryPage() {
  const taipeiBySlug = new Map(taipeiStations.map((s) => [s.slug, s]));
  const placedTaipeiSlugs = new Set<string>();

  const taipeiLineGroups = TAIPEI_LINES.map((line) => {
    const stations = getLineStations(line.code as TaipeiLineCode)
      .map((net) => taipeiBySlug.get(net.slug))
      .filter((s): s is FoodStation => Boolean(s));
    for (const s of stations) placedTaipeiSlugs.add(s.slug);
    return { line, stations };
  }).filter((group) => group.stations.length > 0);

  const extraTaipeiStations = taipeiStations.filter((s) => !placedTaipeiSlugs.has(s.slug));

  const relatedTravelGuides = enTravelGuides
    .filter((g) => g.en.city === "Taipei" || g.en.city === "Shanghai")
    .slice(0, 6);

  const schema = enMetroHubSchema({
    origin: SITE_ORIGIN,
    title: HUB_TITLE,
    description: HUB_DESCRIPTION,
    stations: allStations,
  });

  return (
    <main className="guide-shell metro-food metro-hub">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />

      <a className="guide-back" href="/?lang=en">
        ← Back to Savvy
      </a>

      <header className="guide-header metro-hub-header">
        <p className="guide-eyebrow">SAVVY METRO FOOD GUIDE</p>
        <h1 className="guide-title">
          Taipei &amp; Shanghai MRT Food Guide (2026)
        </h1>
        <p className="guide-lead">
          {totalShops} verified local eateries across {taipeiStations.length} Taipei MRT stations
          and {shanghaiStations.length} Shanghai Metro stops — organized by line, exit walk cues,
          and reference prices.
        </p>
        <nav className="food-city-index" aria-label="Transit lines and language navigation">
          <a href="#taipei" aria-current="page">
            Taipei MRT ({taipeiStations.length})
          </a>
          <a className="metro-city-switch-link" href="#shanghai">
            Shanghai Metro ({shanghaiStations.length})
          </a>
          <a className="metro-city-switch-link" href="/en/travel">
            Travel Guides
          </a>
          <a className="metro-city-switch-link" href="/metro" hrefLang="zh-Hant">
            繁體中文
          </a>
        </nav>
      </header>

      <nav className="metro-line-hub-band" aria-label="Browse by Taipei MRT line">
        <p className="metro-line-hub-band-label">Browse by Taipei MRT Line</p>
        <div className="metro-line-chips">
          {taipeiLineGroups.map(({ line, stations }) => (
            <a
              key={line.code}
              className="metro-line-chip"
              href={`/en/metro/lines/${line.slug}`}
            >
              <span
                className="metro-line-dot"
                style={{ backgroundColor: line.color }}
                aria-hidden="true"
              />
              {line.shortNameEn} · {line.nameEn} ({stations.length})
            </a>
          ))}
        </div>
      </nav>

      <nav className="metro-search-panel" aria-label="Jump to MRT line on this page">
        <div className="metro-line-chips">
          {taipeiLineGroups.map(({ line, stations }) => (
            <a key={line.code} className="metro-line-chip" href={`#line-${line.code}`}>
              <span
                className="metro-line-dot"
                style={{ backgroundColor: line.color }}
                aria-hidden="true"
              />
              {line.shortNameEn} ({stations.length})
            </a>
          ))}
          <a className="metro-line-chip" href="#shanghai">
            Shanghai ({shanghaiStations.length})
          </a>
        </div>
      </nav>

      <div id="taipei" className="metro-line-sections">
        {taipeiLineGroups.map(({ line, stations }, groupIdx) => {
          const photoStations = stations.filter((s) => Boolean(shopPhoto(s, s.shops[0])));
          const compactStations = stations.filter((s) => !shopPhoto(s, s.shops[0]));
          return (
            <section
              key={line.code}
              id={`line-${line.code}`}
              className="metro-line-section"
              aria-labelledby={`en-line-heading-${line.code}`}
            >
              <div className="metro-line-section-header">
                <span
                  className="metro-line-swatch"
                  style={{ backgroundColor: line.color }}
                  aria-hidden="true"
                />
                <h2 id={`en-line-heading-${line.code}`}>
                  Taipei {line.nameEn} ({line.shortNameEn} Line) Food Guide
                </h2>
                <span className="metro-line-count">
                  {stations.length} {stations.length === 1 ? "station" : "stations"}
                </span>
                <a
                  className="metro-line-section-link"
                  href={`/en/metro/lines/${line.slug}`}
                >
                  Full {line.shortNameEn} Line guide →
                </a>
              </div>

              {photoStations.length > 0 && (
                <div className="metro-card-grid metro-card-grid--visual">
                  {photoStations.map((station, idx) => (
                    <EnStationCard
                      key={`${line.code}-${station.slug}`}
                      station={station}
                      eager={groupIdx === 0 && idx < 3}
                    />
                  ))}
                </div>
              )}

              {compactStations.length > 0 && (
                <div className="metro-card-grid metro-card-grid--compact">
                  {compactStations.map((station) => (
                    <EnStationCard key={`${line.code}-${station.slug}`} station={station} />
                  ))}
                </div>
              )}
            </section>
          );
        })}

        {extraTaipeiStations.length > 0 && (
          <section className="metro-line-section" aria-labelledby="en-line-heading-extra-taipei">
            <div className="metro-line-section-header">
              <h2 id="en-line-heading-extra-taipei">More Taipei MRT Stations</h2>
              <span className="metro-line-count">{extraTaipeiStations.length} stations</span>
            </div>
            <div className="metro-card-grid metro-card-grid--compact">
              {extraTaipeiStations.map((station) => (
                <EnStationCard key={station.slug} station={station} />
              ))}
            </div>
          </section>
        )}

        <section
          id="shanghai"
          className="metro-line-section"
          aria-labelledby="en-line-heading-shanghai"
        >
          <div className="metro-line-section-header">
            <h2 id="en-line-heading-shanghai">Shanghai Metro Food Guide</h2>
            <span className="metro-line-count">
              {shanghaiStations.length} {shanghaiStations.length === 1 ? "station" : "stations"} ·{" "}
              {totalShanghaiShops} spots
            </span>
          </div>
          <div className="metro-card-grid metro-card-grid--visual">
            {shanghaiStations.map((station) => (
              <EnStationCard key={station.slug} station={station} />
            ))}
          </div>
        </section>
      </div>

      <p className="guide-small metro-hub-disclaimer">{FOOD_DISCLAIMER_EN}</p>

      {relatedTravelGuides.length > 0 && (
        <nav className="food-before-going guide-related" aria-label="Taipei and Shanghai travel guides">
          <h2>In-Depth Taipei &amp; Shanghai Food Guides</h2>
          <div className="food-related-links">
            {relatedTravelGuides.map((guide) => (
              <a key={guide.slug} href={enTravelPath(guide.slug)}>
                {guide.en.title} →
              </a>
            ))}
            <a href="/en/travel">Browse all English travel guides →</a>
          </div>
        </nav>
      )}

      <section className="food-plan metro-hub-crosslink" aria-labelledby="en-metro-save-heading">
        <h2 id="en-metro-save-heading">Save every MRT stop to your personal Savvy map</h2>
        <p>
          Share any restaurant link or social post from your iPhone to Savvy, confirm the exact
          branch, and keep your Taipei and Shanghai food map ready as soon as you step out of the
          station.
        </p>
        <div className="food-map-actions">
          <a
            className="guide-button"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            target="_blank"
            rel="noopener noreferrer"
          >
            Pre-Order on the App Store ↗
          </a>
          <a className="food-search-link" href="/explore">
            Browse Ad-Free Creator Map →
          </a>
          <a className="food-search-link" href="/metro" hrefLang="zh-Hant">
            Read Traditional Chinese Edition →
          </a>
        </div>
      </section>
    </main>
  );
}
