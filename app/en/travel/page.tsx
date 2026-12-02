import {
  EN_TRAVEL_ROOT,
  TRAVEL_ROOT,
  enTravelGuides,
  enTravelPath,
  travelMetadata,
} from "../../zh-tw/travel/content";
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
      <header className="guide-header">
        <p className="guide-eyebrow">Cross-Strait Food &amp; City Curation</p>
        <h1 className="guide-title">Travel Guides</h1>
        <p className="guide-lead">{EN_TRAVEL_DESCRIPTION}</p>
      </header>
      <nav className="guide-related" aria-label="More resources">
        <a href={TRAVEL_ROOT} hrefLang="zh-Hant" lang="zh-Hant">繁體中文旅行攻略 →</a>
        <a href="/metro?lang=en">Taipei &amp; Shanghai Metro Food Maps →</a>
      </nav>
      {enTravelGuides.length ? (
        <div className="guide-grid">
          {enTravelGuides.map((guide) => (
            <a className="guide-card" key={guide.slug} href={enTravelPath(guide.slug)}>
              <span className="guide-small">{guide.en.region} · {guide.en.city}</span>
              <h2>{guide.en.title}</h2>
              <p>{guide.en.description}</p>
              <span className="guide-read">Read guide →</span>
            </a>
          ))}
        </div>
      ) : (
        <p>English guides are being prepared.</p>
      )}
    </main>
  );
}
