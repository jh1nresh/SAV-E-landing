import {
  EN_TRAVEL_ROOT,
  TRAVEL_ROOT,
  enTravelGuides,
  enTravelPath,
  travelMetadata,
} from "../../zh-tw/travel/content";
import { getTravelCover } from "../../../lib/editorial-covers";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { safeJsonLd } from "../../../lib/metro-guide.mjs";
import "../../zh-tw/guides/guides.css";

const EN_TRAVEL_DESCRIPTION =
  "Curated Shanghai and Taipei food & city guides with local Chinese taxi addresses, Metro exits, Trip.com hotel picks, Klook Shanghai Disneyland & pass comparisons, and Savvy early-access map lists.";

export const metadata = travelMetadata("Travel Guides", EN_TRAVEL_DESCRIPTION, EN_TRAVEL_ROOT, {
  locale: "en",
  zhPath: TRAVEL_ROOT,
  enPath: EN_TRAVEL_ROOT,
});

export default function EnglishTravelIndex() {
  const url = `${SITE_ORIGIN}${EN_TRAVEL_ROOT}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: "Travel Guides | Savvy",
        description: EN_TRAVEL_DESCRIPTION,
        url,
        inLanguage: "en",
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        numberOfItems: enTravelGuides.length,
        itemListElement: enTravelGuides.map((guide, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: guide.en.title,
          url: `${SITE_ORIGIN}${enTravelPath(guide.slug)}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Travel Guides", item: url },
        ],
      },
    ],
  };

  return (
    <main className="guide-shell" lang="en">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href="/?lang=en">← Back to Savvy</a>
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">Savvy Cross-Strait Food &amp; City Curation</p>
          <span className="guide-header-count">{enTravelGuides.length} Guides</span>
        </div>
        <h1 className="guide-title">Travel Guides</h1>
        <p className="guide-lead">Walkable Shanghai and Taipei food itineraries with local taxi addresses, Metro exits, and ticket comparisons.</p>
      </header>
      <nav className="guide-related guide-related--inline" aria-label="More resources">
        <a href={TRAVEL_ROOT} hrefLang="zh-Hant" lang="zh-Hant">繁體中文旅行攻略 →</a>
        <a href="/metro?lang=en">Taipei &amp; Shanghai Metro Food Maps →</a>
      </nav>
      {enTravelGuides.length ? (
        <div className="guide-grid">
          {enTravelGuides.map((guide, index) => {
            const cover = getTravelCover(guide.slug, guide.region, guide.city);
            return (
              <a className="guide-card guide-card--visual" key={guide.slug} href={enTravelPath(guide.slug)}>
                {cover.kind === "photo" ? (
                  <div className="guide-card-media">
                    <img
                      src={cover.src}
                      alt={cover.altEn ?? cover.alt}
                      width={cover.width}
                      height={cover.height}
                      style={cover.objectPosition ? { objectPosition: cover.objectPosition } : undefined}
                      loading={index < 3 ? "eager" : "lazy"}
                      decoding="async"
                    />
                    <span className="guide-card-tag">{guide.en.region} · {guide.en.city}</span>
                  </div>
                ) : (
                  <div className="guide-card-plate" data-tone={cover.tone}>
                    <span className="guide-card-tag">{guide.en.region} · {guide.en.city}</span>
                    <span className="guide-card-plate-code" aria-hidden="true">{cover.code}</span>
                    <span className="guide-card-plate-sub">{cover.subtitleEn ?? cover.subtitle}</span>
                  </div>
                )}
                <div className="guide-card-body">
                  <h2>{guide.en.title}</h2>
                  <p className="guide-card-desc">{guide.en.description}</p>
                  <div className="guide-card-foot">
                    <span className="guide-read">Read guide →</span>
                    <time className="guide-card-date" dateTime={guide.date}>{guide.date}</time>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      ) : (
        <p>English guides are being prepared.</p>
      )}
    </main>
  );
}
