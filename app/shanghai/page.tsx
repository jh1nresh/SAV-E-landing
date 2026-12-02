import { getShanghaiFoodStations } from "../../lib/metro";
import { FOOD_DISCLAIMER } from "../../lib/metro-logic.mjs";
import { guideStationName, safeJsonLd } from "../../lib/metro-guide.mjs";
import { stationEditorial, stationLines } from "../../lib/metro-editorial";
import { guideMetadata } from "../zh-tw/guides/content";
import { METRO_MAP_COPY } from "../site";
import MetroGuideDirectory from "../metro/MetroGuideDirectory";
import MetroMapPage, { metroHubSchema } from "../metro/MetroMapPage";
import "../zh-tw/guides/guides.css";
import "../metro/food.css";

const shanghaiCopy = METRO_MAP_COPY.shanghai["zh-Hant"];
export const metadata = guideMetadata(
  shanghaiCopy.title,
  shanghaiCopy.description,
  "/shanghai",
);

export default function ShanghaiPage() {
  const shanghaiStations = getShanghaiFoodStations().map((station) => ({
    slug: station.slug,
    name: guideStationName(station),
    cover: station.images.slides[0],
    lines: stationLines(station),
    ...stationEditorial(station),
  }));
  const cities = [{ id: "shanghai", name: "上海地鐵美食", stations: shanghaiStations }];
  const schema = metroHubSchema({
    path: "/shanghai",
    title: shanghaiCopy.title,
    description: shanghaiCopy.description,
    stations: shanghaiStations.map((s) => ({ slug: s.slug, name: s.name })),
    breadcrumbs: [
      { name: "Savvy", path: "/" },
      { name: "捷運美食地圖", path: "/metro" },
      { name: "上海地鐵美食地圖", path: "/shanghai" },
    ],
  });
  return (
    <MetroMapPage city="shanghai">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <section className="guide-shell metro-food metro-directory" lang="zh-Hant" aria-labelledby="shanghai-directory-title">
        <a className="guide-back" href="/metro">← 台北與上海捷運美食總覽</a>
        <header className="guide-header">
          <p className="guide-eyebrow">SAVVY · SHANGHAI METRO FOOD GUIDES</p>
          <h2 className="guide-title" id="shanghai-directory-title">上海地鐵美食攻略</h2>
          <p className="guide-lead">收錄上海 {shanghaiStations.length} 個地鐵站周邊餐廳、本幫菜小館與參考價格（人民幣）。</p>
          <p className="guide-small">{FOOD_DISCLAIMER}</p>
          <nav className="food-city-index" aria-label="上海站點導覽">
            <a href="#shanghai">上海地鐵站點</a>
            <a href="#hero">回到上海地圖</a>
            <a href="/metro">台北捷運美食</a>
          </nav>
        </header>
        <MetroGuideDirectory cities={cities} />
      </section>
    </MetroMapPage>
  );
}
