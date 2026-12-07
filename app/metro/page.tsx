import { getFoodStations, getShanghaiFoodStations } from '../../lib/metro';
import {
  TAIPEI_LINES,
  TAIPEI_NETWORK_STATIONS,
  getLineStations,
  getNearestCoveredStations,
  type TaipeiLineCode,
} from '../../lib/metro-lines-network.mjs';
import { FOOD_DISCLAIMER, FOOD_DISCLAIMER_EN } from '../../lib/metro-logic.mjs';
import {
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  guideStationName,
  metroHubSchema,
  safeJsonLd,
  stationNameEn,
} from '../../lib/metro-guide.mjs';
import { extraSearchTerms, topDishesEn, topDishesLabel } from '../../lib/metro-editorial';
import { SITE_ORIGIN } from '../../lib/site-content';
import { LangHref } from '../LangHref';
import { LocalizedText } from '../SiteChrome';
import { guideMetadata } from '../zh-tw/guides/content';
import MetroGuideDirectory, {
  type MetroLineMeta,
  type MetroLineSectionGroup,
  type MetroSearchItem,
} from './MetroGuideDirectory';
import '../zh-tw/guides/guides.css';
import './food.css';

const taipeiStations = getFoodStations();
const shanghaiCount = getShanghaiFoodStations().length;
const totalShops = taipeiStations.reduce((sum, s) => sum + s.shops.length, 0);

const HUB_TITLE = '台北捷運美食攻略（2026）依路線與出口找在地餐廳｜Savvy';
const HUB_TITLE_EN = 'Taipei MRT Food Guide (2026) — Best Eats by Line & Exit | Savvy';
const HUB_DESCRIPTION = `依台北捷運淡水信義線、板南線、松山新店線、中和新蘆線、文湖線整理各站出口美食攻略：收錄 ${taipeiStations.length} 站、${totalShops} 家在地餐廳、招牌必點、參考價位與出口步行距離。`;

export const metadata = guideMetadata(HUB_TITLE, HUB_DESCRIPTION, '/metro');

export default function MetroFoodPage() {
  const liveBySlug = new Map(taipeiStations.map(station => [station.slug, station]));
  const liveSlugs = new Set(liveBySlug.keys());

  const lineMeta: MetroLineMeta[] = TAIPEI_LINES.map(line => ({
    code: line.code,
    name: line.name,
    nameEn: line.nameEn,
    shortName: line.shortName,
    shortNameEn: line.shortNameEn,
    color: line.color,
    textColor: line.textColor,
  }));

  // Compact search index covering ALL 119 Taipei MRT stations (zero full JSON bloat!)
  const searchItems: MetroSearchItem[] = TAIPEI_NETWORK_STATIONS.map(net => {
    const live = liveBySlug.get(net.slug);
    const nameEn = stationNameEn(net.slug, live?.name_en);
    if (live) {
      const { label: exits } = extractStationExits(live, 2);
      const { floorLabel } = extractPriceRange(live);
      const preview = topDishesLabel(live);
      const previewEn = topDishesEn(live);
      const extra = extraSearchTerms(live, preview);
      return {
        s: net.slug,
        n: net.name,
        ne: nameEn,
        ...(net.aliases?.length ? { a: net.aliases.join(' ') } : {}),
        l: [...net.lines],
        c: true,
        k: live.shops.length,
        ...(exits ? { e: exits, ee: formatExitsEn(exits) } : {}),
        ...(floorLabel ? { p: floorLabel, pe: formatPriceEn(floorLabel) } : {}),
        d: preview,
        ...(previewEn ? { de: previewEn } : {}),
        ...(extra ? { q: extra } : {}),
      };
    }
    const near = getNearestCoveredStations(net.slug, liveSlugs, 2).map(n => ({
      s: n.slug,
      n: n.name,
      ne: stationNameEn(n.slug),
      l: n.line,
      st: n.stops,
    }));
    return {
      s: net.slug,
      n: net.name,
      ne: nameEn,
      ...(net.aliases?.length ? { a: net.aliases.join(' ') } : {}),
      l: [...net.lines],
      c: false,
      ...(near.length ? { near } : {}),
    };
  });

  // Group live stations by MRT line in true station order for crawlable SSR H2 sections
  const lineSections: MetroLineSectionGroup[] = TAIPEI_LINES.map(line => {
    const slugs = getLineStations(line.code as TaipeiLineCode)
      .filter(net => liveSlugs.has(net.slug))
      .map(net => net.slug);
    return { code: line.code, slugs };
  }).filter(section => section.slugs.length > 0);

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
    <main className="guide-shell metro-food metro-hub">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <LangHref className="guide-back" href="/">
        <LocalizedText zh="← 回到首頁" en="← Back to Home" />
      </LangHref>

      <header className="guide-header metro-hub-header">
        <p className="guide-eyebrow">SAVVY · TAIPEI MRT FOOD GUIDES</p>
        <h1 className="guide-title">
          <LocalizedText
            zh="台北捷運美食攻略：依路線與出口找在地餐廳（2026）"
            en="Taipei MRT Food Guide: Local Eats by Line & Exit (2026)"
          />
        </h1>
        <p className="guide-lead">
          <LocalizedText
            zh={`收錄台北捷運 ${taipeiStations.length} 個熱門站點、共 ${totalShops} 家精選小吃與在地餐廳。輸入站名或想吃的料理快速搜尋，或依捷運路線直接挑出口餐廳。`}
            en={`Curated local eateries across ${taipeiStations.length} Taipei MRT stations (${totalShops} restaurants & street-food spots). Search by station or dish, or filter by MRT line to pick right outside the exit.`}
          />
        </p>
        <p className="guide-small">
          <LocalizedText zh={FOOD_DISCLAIMER} en={FOOD_DISCLAIMER_EN} />
        </p>
        <nav className="food-city-index" aria-label="台北站點導覽與城市切換">
          <a href="#taipei">
            <LocalizedText
              zh={`各線站點總覽（${taipeiStations.length} 站）`}
              en={`Browse All Lines (${taipeiStations.length} stations)`}
            />
          </a>
          <LangHref className="metro-city-switch-link" href="/shanghai">
            <LocalizedText
              zh={`上海地鐵美食攻略（${shanghaiCount} 站）→`}
              en={`Shanghai Metro Food Guide (${shanghaiCount} stations) →`}
            />
          </LangHref>
          <LangHref className="metro-city-switch-link" href="/explore">
            <LocalizedText zh="無業配創作者地圖 →" en="Ad-Free Creator Map →" />
          </LangHref>
        </nav>
      </header>

      <MetroGuideDirectory
        items={searchItems}
        lines={lineMeta}
        lineSections={lineSections}
        sectionId="taipei"
        titleZh={HUB_TITLE}
        titleEn={HUB_TITLE_EN}
        cityLabel="台北捷運"
        cityLabelEn="Taipei MRT"
        totalLiveCount={taipeiStations.length}
      />

      <section className="food-plan metro-hub-crosslink" aria-labelledby="shanghai-crosslink-heading">
        <h2 id="shanghai-crosslink-heading">
          <LocalizedText zh="也在找上海地鐵美食嗎？" en="Also exploring Shanghai Metro eats?" />
        </h2>
        <p>
          <LocalizedText
            zh={`另外收錄 ${shanghaiCount} 個上海地鐵站（豫園、靜安寺、陸家嘴、打浦橋、南京西路、徐家匯等）周邊本幫菜與人氣小館攻略。`}
            en={`Browse ${shanghaiCount} Shanghai Metro stations (Yuyuan Garden, Jing'an Temple, Lujiazui, Dapuqiao, Nanjing West Road, Xujiahui & more) with local Shanghainese restaurants and exit walks.`}
          />
        </p>
        <div className="food-map-actions">
          <LangHref className="food-search-link" href="/shanghai">
            <LocalizedText zh="前往上海地鐵美食攻略 →" en="Shanghai Metro Food Guide →" />
          </LangHref>
          <LangHref className="food-search-link" href="/explore">
            <LocalizedText zh="看無業配創作者地圖 →" en="Browse Ad-Free Creator Map →" />
          </LangHref>
          <LangHref className="food-search-link" href="/zh-tw/travel" enHref="/en/travel">
            <LocalizedText zh="看台北與上海旅行攻略 →" en="Taipei & Shanghai Travel Guides →" />
          </LangHref>
        </div>
      </section>
    </main>
  );
}
