import { EN_GUIDE_ROOT, SITE_ORIGIN, enGuideMetadata, enGuidePath, enGuides } from "./content";
import { serializeGuideSchema } from "../../../lib/organizing-guide-schema.mjs";
import { GUIDE_ROOT } from "../../zh-tw/guides/content";
import "../../zh-tw/guides/guides.css";

const EN_GUIDE_DESCRIPTION =
  "Practical, transparent guides on saving restaurants from Instagram Reels, TikTok, Threads, and Xiaohongshu onto a private map without pinning the wrong branch.";

export const metadata = enGuideMetadata(
  "Place-Saving & Food Map Guides | Savvy",
  EN_GUIDE_DESCRIPTION,
  EN_GUIDE_ROOT,
  GUIDE_ROOT,
);

export default function EnglishGuidesIndex() {
  const url = `${SITE_ORIGIN}${EN_GUIDE_ROOT}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: "Place-Saving & Food Map Guides | Savvy",
        description: EN_GUIDE_DESCRIPTION,
        url,
        inLanguage: "en",
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        numberOfItems: enGuides.length,
        itemListElement: enGuides.map((guide, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: guide.title.replace(/\s*\|\s*Savvy$/, ""),
          url: `${SITE_ORIGIN}${enGuidePath(guide.slug)}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Guides", item: url },
        ],
      },
    ],
  };

  return (
    <main className="guide-shell preview-index" lang="en">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeGuideSchema(schema) }}
      />
      <a className="guide-back" href="/?lang=en">← Back to Savvy</a>
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">SAVVY GUIDES</p>
          <span className="guide-header-count">
            {enGuides.length} {enGuides.length === 1 ? "Guide" : "Guides"}
          </span>
        </div>
        <h1 className="guide-title">Turn saved links into a map you can actually use</h1>
        <p className="guide-lead">
          Honest app comparisons and practical workflows for saving restaurants from Reels, videos,
          and messages without losing the original source.
        </p>
      </header>

      <nav className="guide-related guide-related--inline" aria-label="Explore other Savvy sections">
        <a href="/en/travel">English Travel Guides</a>
        <a href="/en/metro">Taipei &amp; Shanghai MRT Food Guides</a>
        <a href="/explore?lang=en">Ad-Free Creator Map</a>
        <a href={GUIDE_ROOT} hrefLang="zh-Hant" lang="zh-Hant">繁體中文整理指南 →</a>
      </nav>

      <div className="guide-grid">
        {enGuides.map((guide, index) => (
          <a className="guide-card" href={enGuidePath(guide.slug)} key={guide.slug}>
            <span className="guide-number" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h2>{guide.label}</h2>
            <p className="guide-card-desc">{guide.description}</p>
            <div className="guide-card-foot">
              <span className="guide-read">Read guide →</span>
            </div>
          </a>
        ))}
      </div>

      <p className="guide-small">
        Every comparison discloses that Savvy publishes this site and avoids unverified competitor pricing.
        Looking for more workflows? Browse the{" "}
        <a href={GUIDE_ROOT} hrefLang="zh-Hant" lang="zh-Hant">Traditional Chinese guides</a> or{" "}
        <a href="/en/travel">English travel guides</a>.
      </p>
    </main>
  );
}
