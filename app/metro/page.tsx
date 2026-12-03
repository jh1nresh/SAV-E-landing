import { getFoodStations, getShanghaiFoodStations, type FoodStation } from '../../lib/metro';
import {
  TAIPEI_LINES,
  TAIPEI_NETWORK_STATIONS,
  getLineStations,
  getNearestCoveredStations,
  type TaipeiLineCode,
} from '../../lib/metro-lines-network.mjs';
import { FOOD_DISCLAIMER } from '../../lib/metro-logic.mjs';
import {
  extractPriceRange,
  extractStationExits,
  guideStationName,
  metroHubSchema,
  safeJsonLd,
  sanitizeDishForDescription,
} from '../../lib/metro-guide.mjs';
import { stationLineBadges } from '../../lib/metro-editorial';
import { SITE_ORIGIN } from '../../lib/site-content';
import { guideMetadata } from '../zh-tw/guides/content';
import MetroGuideDirectory, {
  type MetroLineMeta,
  type MetroSearchItem,
} from './MetroGuideDirectory';
import '../zh-tw/guides/guides.css';
import './food.css';

const taipeiStations = getFoodStations();
const shanghaiCount = getShanghaiFoodStations().length;
const totalShops = taipeiStations.reduce((sum, s) => sum + s.shops.length, 0);

const HUB_TITLE = '台北捷運美食攻略（2026）依路線與出口找在地餐廳｜Savvy';
const HUB_DESCRIPTION = `依台北捷運淡水信義線、板南線、松山新店線、中和新蘆線、文湖線整理各站出口美食攻略：收錄 ${taipeiStations.length} 站、${totalShops} 家在地餐廳、招牌必點、參考價位與出口步行距離。`;

export const metadata = guideMetadata(HUB_TITLE, HUB_DESCRIPTION, '/metro');

function topDishesLabel(station: FoodStation): string {
  return station.shops
    .map(shop => sanitizeDishForDescription(shop.dish) || shop.name?.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(' · ');
}

function extraSearchTerms(station: FoodStation, preview: string): string {
  const seen = new Set(preview.split(' · ').filter(Boolean));
  const terms: string[] = [];
  for (const shop of station.shops) {
    for (const candidate of [sanitizeDishForDescription(shop.dish), shop.dish?.trim(), shop.name?.trim()]) {
      if (candidate && !seen.has(candidate)) {
        seen.add(candidate);
        terms.push(candidate);
      }
    }
  }
  return terms.join(' ');
}

export default function MetroFoodPage() {
  const liveBySlug = new Map(taipeiStations.map(station => [station.slug, station]));
  const liveSlugs = new Set(liveBySlug.keys());

  const lineMeta: MetroLineMeta[] = TAIPEI_LINES.map(line => ({
    code: line.code,
    name: line.name,
    shortName: line.shortName,
    color: line.color,
    textColor: line.textColor,
  }));

  // Compact search index covering ALL 119 Taipei MRT stations (zero full JSON bloat!)
  const searchItems: MetroSearchItem[] = TAIPEI_NETWORK_STATIONS.map(net => {
    const live = liveBySlug.get(net.slug);
    if (live) {
      const { label: exits } = extractStationExits(live, 2);
      const { floorLabel } = extractPriceRange(live);
      const preview = topDishesLabel(live);
      const extra = extraSearchTerms(live, preview);
      return {
        s: net.slug,
        n: net.name,
        ...(net.aliases?.length ? { a: net.aliases.join(' ') } : {}),
        l: [...net.lines],
        c: true,
        k: live.shops.length,
        ...(exits ? { e: exits } : {}),
        ...(floorLabel ? { p: floorLabel } : {}),
        d: preview,
        ...(extra ? { q: extra } : {}),
      };
    }
    const near = getNearestCoveredStations(net.slug, liveSlugs, 2).map(n => ({
      s: n.slug,
      n: n.name,
      l: n.line,
      st: n.stops,
    }));
    return {
      s: net.slug,
      n: net.name,
      ...(net.aliases?.length ? { a: net.aliases.join(' ') } : {}),
      l: [...net.lines],
      c: false,
      ...(near.length ? { near } : {}),
    };
  });

  // Group live stations by MRT line in true station order for crawlable SSR H2 sections
  const lineSections = TAIPEI_LINES.map(line => {
    const orderedLive = getLineStations(line.code as TaipeiLineCode)
      .map(net => liveBySlug.get(net.slug))
      .filter((station): station is FoodStation => Boolean(station));
    return { line, stations: orderedLive };
  }).filter(section => section.stations.length > 0);

  const schema = metroHubSchema({
    origin: SITE_ORIGIN,
    path: '/metro',
    title: HUB_TITLE,
    description: HUB_DESCRIPTION,
    stations: taipeiStations.map(s => ({ slug: s.slug, name: guideStationName(s) })),
    breadcrumbs: [
      { name: 'Savvy', path: '/' },
      { name: '台北捷運美食攻略', path: '/metro' },
    ],
  });
  return (
    <main className="guide-shell metro-food metro-hub" lang="zh-Hant">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <a className="guide-back" href="/">← 回到首頁</a>

      <header className="guide-header metro-hub-header">
        <p className="guide-eyebrow">SAVVY · TAIPEI MRT FOOD GUIDES</p>
        <h1 className="guide-title">台北捷運美食攻略：依路線與出口找在地餐廳（2026）</h1>
        <p className="guide-lead">
          收錄台北捷運 {taipeiStations.length} 個熱門站點、共 {totalShops} 家精選小吃與在地餐廳。輸入站名或想吃的料理快速搜尋，或依捷運路線直接挑出口餐廳。
        </p>
        <p className="guide-small">{FOOD_DISCLAIMER}</p>
        <nav className="food-city-index" aria-label="快速切換路線與城市">
          {lineSections.map(({ line, stations }) => (
            <a key={line.code} href={`#line-${line.code}`}>
              <span
                className="metro-line-dot"
                style={{ backgroundColor: line.color }}
                aria-hidden="true"
              />
              {line.name}（{stations.length}）
            </a>
          ))}
          <a className="metro-city-switch-link" href="/shanghai">
            上海地鐵美食攻略（{shanghaiCount} 站）→
          </a>
          <a className="metro-city-switch-link" href="/explore">
            無業配創作者地圖 →
          </a>
        </nav>
      </header>

      <MetroGuideDirectory
        items={searchItems}
        lines={lineMeta}
        cityLabel="台北捷運"
        totalLiveCount={taipeiStations.length}
      />

      <div id="taipei" className="metro-line-sections">
        {lineSections.map(({ line, stations }) => (
          <section
            key={line.code}
            id={`line-${line.code}`}
            className="metro-line-section"
            aria-labelledby={`line-heading-${line.code}`}
          >
            <div className="metro-line-section-header">
              <span
                className="metro-line-badge metro-line-badge-lg"
                style={{ backgroundColor: line.color, color: line.textColor }}
              >
                {line.code}
              </span>
              <h2 id={`line-heading-${line.code}`}>
                {line.name}（{line.shortName}）美食攻略
              </h2>
              <span className="metro-line-count">{stations.length} 站</span>
            </div>

            <div className="metro-card-grid">
              {stations.map(station => {
                const badges = stationLineBadges(station);
                const { label: exitLabel } = extractStationExits(station, 2);
                const { floorLabel } = extractPriceRange(station);
                const dishes = topDishesLabel(station);
                return (
                  <a
                    className="metro-station-card"
                    href={`/metro/${station.slug}`}
                    key={`${line.code}-${station.slug}`}
                  >
                    <div className="metro-card-top">
                      <div className="metro-card-badges">
                        {badges.map(badge => (
                          <span
                            key={badge.code}
                            className="metro-line-badge"
                            style={{ backgroundColor: badge.color, color: badge.textColor }}
                          >
                            {badge.shortName}
                          </span>
                        ))}
                        {exitLabel && <span className="metro-exit-tag">{exitLabel}</span>}
                      </div>
                      {floorLabel && <span className="metro-price-tag">{floorLabel}</span>}
                    </div>
                    <h3>
                      {guideStationName(station)}
                      <small>{station.shops.length} 家</small>
                    </h3>
                    {dishes && <p className="metro-card-dishes">{dishes}</p>}
                    <span className="metro-card-cta">看這站美食攻略 →</span>
                  </a>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <section className="food-plan metro-hub-crosslink" aria-labelledby="shanghai-crosslink-heading">
        <h2 id="shanghai-crosslink-heading">也在找上海地鐵美食嗎？</h2>
        <p>另外收錄 {shanghaiCount} 個上海地鐵站（豫園、靜安寺、陸家嘴、打浦橋、南京西路、徐家匯等）周邊本幫菜與人氣小館攻略。</p>
        <div className="food-map-actions">
          <a className="food-search-link" href="/shanghai">前往上海地鐵美食攻略 →</a>
          <a className="food-search-link" href="/explore">看無業配創作者地圖 →</a>
          <a className="food-search-link" href="/zh-tw/travel">看台北與上海旅行攻略 →</a>
        </div>
      </section>
    </main>
  );
}
