import { GUIDE_ROOT, SITE_ORIGIN, guideMetadata, guidePath, guides } from "./content";
import { EN_GUIDE_ROOT } from "../../en/guides/content";
import { serializeGuideSchema } from "../../../lib/organizing-guide-schema.mjs";
import "./guides.css";

const GUIDE_DESCRIPTION =
  "從 IG 餐廳貼文、Google Maps 收藏和已確認地點開始，學會保留來源、核對位置，再放到自己的地圖上。";

export const metadata = guideMetadata(
  "收藏整理指南：從餐廳貼文到自己的地圖｜Savvy",
  GUIDE_DESCRIPTION,
  GUIDE_ROOT,
  EN_GUIDE_ROOT,
);

export default function GuidesIndex() {
  const url = `${SITE_ORIGIN}${GUIDE_ROOT}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: "收藏整理指南：從餐廳貼文到自己的地圖｜Savvy",
        description: GUIDE_DESCRIPTION,
        url,
        inLanguage: "zh-Hant",
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        numberOfItems: guides.length,
        itemListElement: guides.map((guide, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: guide.title.replace(/｜Savvy$/, ""),
          url: `${SITE_ORIGIN}${guidePath(guide.slug)}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "收藏整理指南", item: url },
        ],
      },
    ],
  };

  return (
    <main className="guide-shell preview-index" lang="zh-Hant">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeGuideSchema(schema) }} />
      <a className="guide-back" href="/metro">← 回到捷運美食地圖</a>
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">Savvy 收藏整理指南</p>
          <span className="guide-header-count">{guides.length} 篇整理指南</span>
        </div>
        <h1 className="guide-title">把想去的地方，一步步整理回來</h1>
        <p className="guide-lead">先留下來源，再確認地點。從你手上的一則貼文或一份收藏開始。</p>
      </header>
      <nav className="guide-related guide-related--inline" aria-label="更多資源">
        <a href="/zh-tw/travel">旅行攻略</a>
        <a href="/zh-tw/posts">城市貼文</a>
        <a href="/metro">台北、上海捷運美食</a>
      </nav>
      <div className="guide-grid">
        {guides.map((guide, index) => (
          <a className="guide-card" href={guidePath(guide.slug)} key={guide.slug}>
            <span className="guide-number">{String(index + 1).padStart(2, "0")}</span>
            <h2>{guide.label}</h2>
            <p className="guide-card-desc">{guide.description}</p>
            <div className="guide-card-foot">
              <span className="guide-read">閱讀指南 →</span>
            </div>
          </a>
        ))}
      </div>
      <p className="guide-small">指南目前提供繁體中文。示例均清楚標示；不需要在網站上傳私人收藏或 Takeout 檔案。</p>
    </main>
  );
}
