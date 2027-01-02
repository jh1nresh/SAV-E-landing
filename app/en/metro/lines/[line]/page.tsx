import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { getFoodStations } from "../../../../../lib/metro";
import {
  TAIPEI_LINES,
  TAIPEI_LINE_SLUGS,
  getLineStations,
  getTaipeiLineBySlug,
  taipeiLineHubPath,
} from "../../../../../lib/metro-lines-network.mjs";
import { FOOD_DISCLAIMER_EN } from "../../../../../lib/metro-logic.mjs";
import {
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  safeJsonLd,
  shopPhoto,
} from "../../../../../lib/metro-guide.mjs";
import {
  TAIPEI_LINE_TRAVEL_SLUGS,
  enLineHubDescription,
  enLineHubFaq,
  enLineHubIntro,
  enLineHubSchema,
  enLineHubTitle,
  getTaipeiLineHubData,
  topDishesEn,
  type LineHubStationEntry,
} from "../../../../../lib/metro-editorial";
import { SITE_ORIGIN } from "../../../../../lib/site-content";
import { metroLineHubHreflang } from "../../../../../lib/metro-lines-zh";
import BookingCta from "../../../../components/BookingCta";
import { getAppCtaCopy } from "../../../../../lib/release-state.mjs";
import { APP_STORE_URL } from "../../../../site";
import { enTravelGuides, enTravelPath } from "../../../../zh-tw/travel/content";
import "../../../../zh-tw/guides/guides.css";
import "../../../../metro/food.css";

export const dynamicParams = false;

const taipeiStations = getFoodStations();
const taipeiStationSlugs = new Set(taipeiStations.map((s) => s.slug));
const LINE_STATION_COUNTS = new Map(
  TAIPEI_LINES.map((l) => [
    l.code,
    getLineStations(l.code).filter((net) => taipeiStationSlugs.has(net.slug)).length,
  ]),
);

export function generateStaticParams() {
  return TAIPEI_LINE_SLUGS.map((line) => ({ line }));
}

function absoluteAssetUrl(path: string): string {
  return /^https?:\/\//.test(path) ? path : `${SITE_ORIGIN}${path}`;
}

function relatedTravelGuidesForLine(lineCode: keyof typeof TAIPEI_LINE_TRAVEL_SLUGS) {
  const bySlug = new Map(enTravelGuides.map((g) => [g.slug, g]));
  const slugs = TAIPEI_LINE_TRAVEL_SLUGS[lineCode] ?? [];
  return slugs
    .map((slug) => bySlug.get(slug))
    .filter((g): g is (typeof enTravelGuides)[number] => Boolean(g));
}

function TopStopCard({
  entry,
  lineColor,
  eager = false,
}: {
  entry: LineHubStationEntry;
  lineColor: string;
  eager?: boolean;
}) {
  const { station, enName, stationCode, tier } = entry;
  const { label: exitsZh } = extractStationExits(station, 2);
  const exitsEn = formatExitsEn(exitsZh);
  const { floorLabel } = extractPriceRange(station);
  const priceEn = formatPriceEn(floorLabel);
  const dishesEn = topDishesEn(station);
  const photo = shopPhoto(station, station.shops[0]);
  const spotLabel = `${station.shops.length} ${station.shops.length === 1 ? "spot" : "spots"}`;

  return (
    <a
      className={
        photo
          ? "metro-station-card metro-station-card--photo"
          : "metro-station-card metro-station-card--compact"
      }
      href={`/en/metro/${station.slug}`}
      style={!photo ? ({ "--metro-accent": lineColor } as CSSProperties) : undefined}
    >
      {photo && (
        <div className="metro-card-thumb">
          <img
            src={photo}
            alt={`${enName} MRT Station local food`}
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
            <span className="metro-line-badge">
              <span
                className="metro-line-badge-dot"
                style={{ backgroundColor: lineColor }}
                aria-hidden="true"
              />
              {stationCode}
            </span>
            {tier === 1 && <span className="metro-tier-pill">Top Hub</span>}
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ line: string }>;
}): Promise<Metadata> {
  const { line: lineSlug } = await params;
  const line = getTaipeiLineBySlug(lineSlug);
  if (!line) notFound();

  const data = getTaipeiLineHubData(line, taipeiStations);
  const title = enLineHubTitle(line);
  const description = enLineHubDescription(line, data);
  const url = `${SITE_ORIGIN}/en/metro/lines/${line.slug}`;
  const leadPhoto = data.topFoodStops
    .map((entry) => shopPhoto(entry.station, entry.station.shops[0]))
    .find(Boolean);
  const ogImageUrl = absoluteAssetUrl(leadPhoto ?? "/assets/savvy-share-monochrome.png");

  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      languages: metroLineHubHreflang(line.slug),
    },
    openGraph: {
      title,
      description,
      url,
      locale: "en_US",
      type: "website",
      images: [
        {
          url: ogImageUrl,
          alt: `Taipei ${line.nameEn} (${line.shortNameEn} Line) Local Food Guide — Savvy`,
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

export default async function TaipeiMetroLineHubPage({
  params,
}: {
  params: Promise<{ line: string }>;
}) {
  const { line: lineSlug } = await params;
  const line = getTaipeiLineBySlug(lineSlug);
  if (!line) notFound();

  const data = getTaipeiLineHubData(line, taipeiStations);
  const title = enLineHubTitle(line);
  const description = enLineHubDescription(line, data);
  const intro = enLineHubIntro(line, data);
  const faqs = enLineHubFaq(line, data);
  const travelGuides = relatedTravelGuidesForLine(line.code);
  const schema = enLineHubSchema({
    origin: SITE_ORIGIN,
    line,
    title,
    description,
    entries: data.covered,
    faqs,
  });

  return (
    <main className="guide-shell metro-food metro-detail metro-line-hub">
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
          <span aria-current="page">
            {line.nameEn} ({line.shortNameEn} Line)
          </span>
          <span>
            {" · "}
            <a href={`/metro/lines/${line.slug}`} hrefLang="zh-TW" lang="zh-Hant">
              繁體中文
            </a>
          </span>
        </nav>
      </div>

      <header
        className="guide-header metro-detail-header"
        style={{ "--metro-track": line.color } as CSSProperties}
      >
        <div className="metro-detail-track" aria-hidden="true" />
        <div className="food-eyebrow-row">
          <span
            className="metro-line-badge metro-line-badge-lg"
            style={{ backgroundColor: line.color, color: line.textColor }}
          >
            {line.code} · {line.shortNameEn} Line
          </span>
          <p className="guide-eyebrow">TAIPEI MRT LINE FOOD HUB</p>
        </div>
        <h1 className="guide-title">
          Best Local Food Along Taipei {line.nameEn} ({line.shortNameEn} Line)
        </h1>
        <p className="guide-lead food-intro">{intro}</p>

        <div className="food-meta-chips" aria-label="Line overview">
          <span className="food-meta-chip">
            {data.uncoveredCount > 0
              ? `${data.covered.length} of ${data.totalNetworkStations} stations covered`
              : `${data.covered.length} covered stations`}
          </span>
          <span className="food-meta-chip">{data.totalShops} curated spots</span>
          {data.tier1.length > 0 && (
            <span className="food-meta-chip">
              {data.tier1.length} Tier-1 {data.tier1.length === 1 ? "food hub" : "food hubs"}
            </span>
          )}
          {data.priceRangeEn && (
            <span className="food-meta-chip">Prices: {data.priceRangeEn}</span>
          )}
          <span className="food-meta-chip">Prices in TWD</span>
        </div>

        <div className="metro-detail-meta-bar">
          <p className="guide-small">
            Updated <time dateTime={data.updatedAt}>{data.updatedAt}</time> ·{" "}
            <a href={`/en/metro/lines/${line.slug}.md`}>Markdown edition</a>
          </p>
          <p className="guide-small">{FOOD_DISCLAIMER_EN}</p>
        </div>
      </header>

      {data.topFoodStops.length > 0 && (
        <section
          className="metro-line-section"
          aria-labelledby="line-top-stops-heading"
        >
          <div className="metro-line-section-header">
            <span
              className="metro-line-swatch"
              style={{ backgroundColor: line.color }}
              aria-hidden="true"
            />
            <h2 id="line-top-stops-heading">Top Food Stops on This Line</h2>
            <span className="metro-line-count">
              {data.tier1.length >= 3
                ? `${data.topFoodStops.length} of ${data.tier1.length} Tier-1 hubs`
                : `${data.topFoodStops.length} covered transfer hubs`}
            </span>
          </div>
          <div className="metro-card-grid">
            {data.topFoodStops.map((entry, idx) => (
              <TopStopCard
                key={entry.station.slug}
                entry={entry}
                lineColor={line.color}
                eager={idx < 3}
              />
            ))}
          </div>
        </section>
      )}

      <BookingCta
        surface="metro"
        slug={`line-${line.slug}`}
        locale="en"
        variant="pill"
        title={`Taipei ${line.shortNameEn} Line — Hotels, Day Tours & Taiwan eSIM`}
      />

      <section
        className="metro-line-section metro-line-directory-section"
        aria-labelledby="line-directory-heading"
      >
        <div className="metro-line-section-header">
          <span
            className="metro-line-swatch"
            style={{ backgroundColor: line.color }}
            aria-hidden="true"
          />
          <h2 id="line-directory-heading">
            All Covered Stations Along the {line.nameEn} (In Station Order)
          </h2>
          <span className="metro-line-count">
            {data.covered.length} {data.covered.length === 1 ? "station" : "stations"} ·{" "}
            {data.totalShops} spots
          </span>
        </div>

        <ol className="metro-line-hub-list">
          {data.covered.map((entry) => {
            const { station, enName, stationCode, tier, transferLines } = entry;
            const { label: exitsZh } = extractStationExits(station, 2);
            const exitsEn = formatExitsEn(exitsZh);
            const { floorLabel } = extractPriceRange(station);
            const priceEn = formatPriceEn(floorLabel);
            const dishesEn = topDishesEn(station);
            const spotLabel = `${station.shops.length} ${station.shops.length === 1 ? "spot" : "spots"}`;

            return (
              <li key={station.slug} className="metro-line-hub-row">
                <div className="metro-line-hub-row-main">
                  <div className="metro-line-hub-row-title">
                    <span
                      className="metro-station-code"
                      style={{ borderColor: line.color }}
                    >
                      {stationCode}
                    </span>
                    <a
                      className="metro-line-hub-station-link"
                      href={`/en/metro/${station.slug}`}
                    >
                      {enName}
                    </a>
                    <span className="metro-price-tag">{spotLabel}</span>
                    {tier === 1 && <span className="metro-tier-pill">Tier 1</span>}
                  </div>
                  {(exitsEn || priceEn || dishesEn) && (
                    <p className="metro-line-hub-row-meta">
                      {[exitsEn, priceEn, dishesEn].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>

                <div className="metro-line-hub-row-actions">
                  {transferLines.length > 0 && (
                    <div
                      className="metro-line-hub-transfers"
                      aria-label={`Transfers from ${enName}`}
                    >
                      {transferLines.map((other) => {
                        const hubHref = taipeiLineHubPath(other.code);
                        return hubHref ? (
                          <a
                            key={other.code}
                            href={hubHref}
                            className="metro-line-badge metro-line-badge--link"
                          >
                            <span
                              className="metro-line-badge-dot"
                              style={{ backgroundColor: other.color }}
                              aria-hidden="true"
                            />
                            {other.shortNameEn}
                          </a>
                        ) : null;
                      })}
                    </div>
                  )}
                  <a
                    className="metro-line-hub-cta"
                    href={`/en/metro/${station.slug}`}
                  >
                    Station guide →
                  </a>
                </div>
              </li>
            );
          })}
        </ol>

        {data.uncoveredCount > 0 && (
          <p className="guide-small metro-line-hub-note">
            Note: Savvy currently publishes full station food guides for the {data.covered.length}{" "}
            major transfer hubs above along the {data.totalNetworkStations}-station {line.nameEn}.
            Use the transfer badges above to continue into the Green, Orange, or Blue line food
            corridors.
          </p>
        )}
      </section>

      {travelGuides.length > 0 && (
        <nav
          className="food-before-going guide-related"
          aria-label={`Related English travel guides along the ${line.nameEn}`}
        >
          <h2>Related English Travel Guides Along This Line</h2>
          <div className="food-related-links">
            {travelGuides.map((guide) => (
              <a key={guide.slug} href={enTravelPath(guide.slug)}>
                {guide.en.title} →
              </a>
            ))}
            <a href="/en/travel">Browse all English travel guides →</a>
          </div>
        </nav>
      )}

      <nav
        className="food-before-going guide-related"
        aria-label="Browse all Taipei MRT line food hubs"
      >
        <h2>Browse All 6 Taipei MRT Line Food Hubs</h2>
        <div className="metro-line-chips metro-line-hub-strip">
          {TAIPEI_LINES.map((sibling) => {
            const isCurrent = sibling.code === line.code;
            const count = LINE_STATION_COUNTS.get(sibling.code) ?? 0;
            return (
              <a
                key={sibling.code}
                className="metro-line-chip"
                href={`/en/metro/lines/${sibling.slug}`}
                aria-current={isCurrent ? "page" : undefined}
              >
                <span
                  className="metro-line-dot"
                  style={{ backgroundColor: sibling.color }}
                  aria-hidden="true"
                />
                {sibling.shortNameEn} · {sibling.nameEn} ({count})
              </a>
            );
          })}
          <a className="metro-line-chip" href="/en/metro">
            All Taipei &amp; Shanghai Stations →
          </a>
        </div>
      </nav>

      {faqs.length > 0 && (
        <section
          className="guide-section food-faq"
          id="faq"
          aria-labelledby="line-hub-faq-heading"
        >
          <h2 id="line-hub-faq-heading">
            Taipei {line.nameEn} ({line.shortNameEn} Line) Food FAQ
          </h2>
          {faqs.map(({ question, answer }) => (
            <div className="food-faq-item" key={question}>
              <h3>{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </section>
      )}

      <section className="food-plan metro-hub-crosslink" aria-labelledby="line-hub-save-heading">
        <h2 id="line-hub-save-heading">
          Save Taipei {line.shortNameEn} Line food stops to your Savvy map
        </h2>
        <p>
          Share any restaurant link or social post from your iPhone to Savvy, confirm the exact
          branch, and keep your Taipei {line.nameEn} dining list ready before you tap out of the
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
            {getAppCtaCopy("en").storePrimaryLabel} ↗
          </a>
          <a className="food-search-link" href="/en/metro">
            All MRT Station Guides →
          </a>
          <a className="food-search-link" href="/explore">
            Browse Ad-Free Creator Map →
          </a>
        </div>
        <p className="guide-small">{getAppCtaCopy("en").storeSubnote}</p>
      </section>
    </main>
  );
}
