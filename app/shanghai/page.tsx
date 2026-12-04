import { getFoodStations, getShanghaiFoodStations, type FoodStation } from "../../lib/metro";
import { FOOD_DISCLAIMER } from "../../lib/metro-logic.mjs";
import {
  extractPriceRange,
  extractStationExits,
  guideStationName,
  metroHubSchema,
  safeJsonLd,
  sanitizeDishForDescription,
} from "../../lib/metro-guide.mjs";
import { stationEditorial, stationLineBadges } from "../../lib/metro-editorial";
import { SITE_ORIGIN } from "../../lib/site-content";
import { guideMetadata } from "../zh-tw/guides/content";
import MetroGuideDirectory, {
  type MetroLineMeta,
  type MetroSearchItem,
} from "../metro/MetroGuideDirectory";
import "../zh-tw/guides/guides.css";
import "../metro/food.css";

const shanghaiStations = getShanghaiFoodStations();
const taipeiCount = getFoodStations().length;
const totalShops = shanghaiStations.reduce((sum, s) => sum + s.shops.length, 0);

const SHANGHAI_TITLE = "上海地鐵美食攻略（2026）依站點與出口找本幫菜與人氣小館｜Savvy";
const SHANGHAI_DESCRIPTION = `精選上海地鐵 ${shanghaiStations.length} 大熱門站點（豫園、靜安寺、陸家嘴、打浦橋、南京西路、徐家匯等）共 ${totalShops} 家在地餐廳、本幫菜招牌必點、人民幣參考價與地鐵出口步行指南。`;

export const metadata = guideMetadata(
  SHANGHAI_TITLE,
  SHANGHAI_DESCRIPTION,
  "/shanghai",
);

function topDishesLabel(station: FoodStation): string {
  return station.shops
    .map((shop) => sanitizeDishForDescription(shop.dish) || shop.name?.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(" · ");
}

function extraSearchTerms(station: FoodStation, preview: string): string {
  const seen = new Set(preview.split(" · ").filter(Boolean));
  const terms: string[] = [];
  for (const shop of station.shops) {
    for (const candidate of [sanitizeDishForDescription(shop.dish), shop.dish?.trim(), shop.name?.trim()]) {
      if (candidate && !seen.has(candidate)) {
        seen.add(candidate);
        terms.push(candidate);
      }
    }
  }
  return terms.join(" ");
}

export default function ShanghaiPage() {
  const lineMap = new Map<string, MetroLineMeta>();
  for (const station of shanghaiStations) {
    for (const badge of stationLineBadges(station)) {
      if (!lineMap.has(badge.code)) {
        lineMap.set(badge.code, {
          code: badge.code,
          name: badge.name,
          shortName: badge.shortName,
          color: badge.color,
          textColor: badge.textColor,
        });
      }
    }
  }
  const lineMeta = [...lineMap.values()].sort((a, b) =>
    a.code.localeCompare(b.code, "en", { numeric: true }),
  );

  const searchItems: MetroSearchItem[] = shanghaiStations.map((station) => {
    const { label: exits } = extractStationExits(station, 2);
    const { floorLabel } = extractPriceRange(station);
    const preview = topDishesLabel(station);
    const extra = extraSearchTerms(station, preview);
    return {
      s: station.slug,
      n: station.station,
      ...(station.name_en ? { a: station.name_en } : {}),
      l: station.metro_lines ?? [],
      c: true,
      k: station.shops.length,
      ...(exits ? { e: exits } : {}),
      ...(floorLabel ? { p: floorLabel } : {}),
      d: preview,
      ...(extra ? { q: extra } : {}),
    };
  });

  const schema = metroHubSchema({
    origin: SITE_ORIGIN,
    path: "/shanghai",
    title: SHANGHAI_TITLE,
    description: SHANGHAI_DESCRIPTION,
    stations: shanghaiStations.map((s) => ({ slug: s.slug, name: guideStationName(s) })),
    breadcrumbs: [
      { name: "Savvy", path: "/" },
      { name: "台北捷運美食攻略", path: "/metro" },
      { name: "上海地鐵美食攻略", path: "/shanghai" },
    ],
  });

  return (
    <main className="guide-shell metro-food metro-hub" lang="zh-Hant">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <a className="guide-back" href="/metro">← 台北捷運美食攻略</a>

      <header className="guide-header metro-hub-header">
        <p className="guide-eyebrow">SAVVY · SHANGHAI METRO FOOD GUIDES</p>
        <h1 className="guide-title">上海地鐵美食攻略（2026）</h1>
        <p className="guide-lead">
          收錄上海地鐵 {shanghaiStations.length} 個熱門站點、共 {totalShops} 家本幫菜館、湯包麵食與商場餐廳，附地鐵出口步行與人民幣參考價位。
        </p>
        <p className="guide-small">{FOOD_DISCLAIMER}</p>
        <nav className="food-city-index" aria-label="上海站點導覽">
          <a href="#shanghai">全部上海地鐵站點（{shanghaiStations.length}）</a>
          <a className="metro-city-switch-link" href="/metro">
            台北捷運美食攻略（{taipeiCount} 站）→
          </a>
        </nav>
      </header>

      <MetroGuideDirectory
        items={searchItems}
        lines={lineMeta}
        cityLabel="上海地鐵"
        placeholder="搜尋上海地鐵站名或料理（例：陸家嘴、靜安寺、小籠包、蟹粉）"
        totalLiveCount={shanghaiStations.length}
      >
        <section id="shanghai" className="metro-line-section" aria-labelledby="shanghai-stations-heading">
          <div className="metro-line-section-header">
            <h2 id="shanghai-stations-heading">上海地鐵精選站點一覽</h2>
            <span className="metro-line-count">{shanghaiStations.length} 站</span>
          </div>

          <div className="metro-card-grid">
            {shanghaiStations.map((station) => {
              const badges = stationLineBadges(station);
              const { label: exitLabel } = extractStationExits(station, 2);
              const { floorLabel } = extractPriceRange(station);
              const dishes = topDishesLabel(station);
              const intro = stationEditorial(station).intro;
              return (
                <a
                  className="metro-station-card"
                  href={`/metro/${station.slug}`}
                  key={station.slug}
                >
                  <div className="metro-card-top">
                    <div className="metro-card-badges">
                      {badges.map((badge) => (
                        <span
                          key={badge.code}
                          className="metro-line-badge"
                          style={{ backgroundColor: badge.color, color: badge.textColor }}
                        >
                          {badge.shortName}
                        </span>
                      ))}
                    </div>
                    {floorLabel && <span className="metro-price-tag">{floorLabel}</span>}
                  </div>
                  <h3>
                    {guideStationName(station)}
                    <small>{station.shops.length} 家</small>
                  </h3>
                  {exitLabel && <span className="metro-exit-tag">{exitLabel}</span>}
                  {dishes && <p className="metro-card-dishes">{dishes}</p>}
                  {intro && <p className="metro-card-intro">{intro}</p>}
                  <span className="metro-card-cta">看這站美食攻略 →</span>
                </a>
              );
            })}
          </div>
        </section>
      </MetroGuideDirectory>
    </main>
  );
}
