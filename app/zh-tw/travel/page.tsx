import { TRAVEL_ROOT, travelGuides, travelMetadata, travelPath } from "./content";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { safeJsonLd } from "../../../lib/metro-guide.mjs";
import "../guides/guides.css";

const TRAVEL_DESCRIPTION =
  "精選釜山、福岡、上海、台北、巴黎與凱恩斯等城市的自由行攻略，整理住宿選區、官方與 Klook/Trip.com/KKday 門票比價、機場交通與半日散步路線，幫你把想去的地方排成順路行程。";

export const metadata = travelMetadata("旅行攻略", TRAVEL_DESCRIPTION, TRAVEL_ROOT);

export default function TravelIndex() {
  const url = `${SITE_ORIGIN}${TRAVEL_ROOT}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: "旅行攻略｜Savvy",
        description: TRAVEL_DESCRIPTION,
        url,
        inLanguage: "zh-Hant",
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        numberOfItems: travelGuides.length,
        itemListElement: travelGuides.map((guide, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: guide.title,
          url: `${SITE_ORIGIN}${travelPath(guide.slug)}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "旅行攻略", item: url },
        ],
      },
    ],
  };
  return (
    <main className="guide-shell" lang="zh-Hant">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href="/">← 回到 Savvy</a>
      <header className="guide-header"><h1 className="guide-title">旅行攻略</h1></header>
      <nav className="guide-related" aria-label="更多攻略">
        <a href="/metro">台北、上海捷運美食</a><a href="/zh-tw/posts">城市貼文</a><a href="/zh-tw/guides">收藏整理指南</a>
      </nav>
      {travelGuides.length ? (
        <div className="guide-grid">
          {travelGuides.map((guide) => (
            <a className="guide-card" key={guide.slug} href={travelPath(guide.slug)}>
              <span className="guide-small">{guide.region} · {guide.city}</span>
              <h2>{guide.title}</h2>
              <p>{guide.description}</p>
              <span className="guide-read">閱讀攻略 →</span>
            </a>
          ))}
        </div>
      ) : <p>旅行攻略整理中。</p>}
    </main>
  );
}
