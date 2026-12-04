import { EN_TRAVEL_ROOT, TRAVEL_ROOT, travelGuides, travelMetadata, travelPath } from "./content";
import { getTravelCover } from "../../../lib/editorial-covers";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { safeJsonLd } from "../../../lib/metro-guide.mjs";
import "../guides/guides.css";

const TRAVEL_DESCRIPTION =
  "精選上海、台北、釜山、福岡、巴黎與凱恩斯等城市的自由行攻略，整理必吃名店清單、住宿選區、Klook 與 Trip.com 門票住宿預訂及散步動線。";

export const metadata = travelMetadata("旅行攻略", TRAVEL_DESCRIPTION, TRAVEL_ROOT, {
  locale: "zh-Hant",
  zhPath: TRAVEL_ROOT,
  enPath: EN_TRAVEL_ROOT,
});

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
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">Savvy 城市與旅行特輯</p>
          <span className="guide-header-count">{travelGuides.length} 篇攻略</span>
        </div>
        <h1 className="guide-title">旅行攻略</h1>
        <p className="guide-lead">精選上海、台北、釜山、福岡、巴黎與凱恩斯的散步動線、美食清單與票券交通比較。</p>
      </header>
      <nav className="guide-related guide-related--inline" aria-label="更多攻略">
        <a href="/explore">無業配創作者地圖</a>
        <a href={EN_TRAVEL_ROOT} hrefLang="en" lang="en">English Travel Guides →</a>
        <a href="/metro">台北、上海捷運美食</a>
        <a href="/zh-tw/posts">城市貼文</a>
        <a href="/zh-tw/guides">收藏整理指南</a>
      </nav>
      {travelGuides.length ? (
        <div className="guide-grid">
          {travelGuides.map((guide, index) => {
            const cover = getTravelCover(guide.slug, guide.region, guide.city);
            return (
              <a className="guide-card guide-card--visual" key={guide.slug} href={travelPath(guide.slug)}>
                {cover.kind === "photo" ? (
                  <div className="guide-card-media">
                    <img
                      src={cover.src}
                      alt={cover.alt}
                      width={cover.width}
                      height={cover.height}
                      style={cover.objectPosition ? { objectPosition: cover.objectPosition } : undefined}
                      loading={index < 3 ? "eager" : "lazy"}
                      decoding="async"
                    />
                    <span className="guide-card-tag">{guide.region} · {guide.city}</span>
                  </div>
                ) : (
                  <div className="guide-card-plate" data-tone={cover.tone}>
                    <span className="guide-card-tag">{guide.region} · {guide.city}</span>
                    <span className="guide-card-plate-code" aria-hidden="true">{cover.code}</span>
                    <span className="guide-card-plate-sub">{cover.subtitle}</span>
                  </div>
                )}
                <div className="guide-card-body">
                  <h2>{guide.title}</h2>
                  <p className="guide-card-desc">{guide.description}</p>
                  <div className="guide-card-foot">
                    <span className="guide-read">閱讀攻略 →</span>
                    <time className="guide-card-date" dateTime={guide.date}>{guide.date}</time>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      ) : <p>旅行攻略整理中。</p>}
    </main>
  );
}
