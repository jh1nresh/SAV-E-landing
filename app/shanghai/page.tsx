import { getFoodStations, getShanghaiFoodStations } from "../../lib/metro";
import { FOOD_DISCLAIMER, FOOD_DISCLAIMER_EN } from "../../lib/metro-logic.mjs";
import {
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  guideStationName,
  metroHubSchema,
  safeJsonLd,
  stationNameEn,
} from "../../lib/metro-guide.mjs";
import {
  extraSearchTerms,
  stationEditorial,
  stationIntroEn,
  stationLineBadges,
  topDishesEn,
  topDishesLabel,
} from "../../lib/metro-editorial";
import { SITE_ORIGIN } from "../../lib/site-content";
import { LangHref } from "../LangHref";
import { LocalizedText } from "../SiteChrome";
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
const SHANGHAI_TITLE_EN = "Shanghai Metro Food Guide (2026) — Local Eats by Station & Exit | Savvy";
const SHANGHAI_DESCRIPTION = `精選上海地鐵 ${shanghaiStations.length} 大熱門站點（豫園、靜安寺、陸家嘴、打浦橋、南京西路、徐家匯等）共 ${totalShops} 家在地餐廳、本幫菜招牌必點、人民幣參考價與地鐵出口步行指南。`;

export const metadata = guideMetadata(
  SHANGHAI_TITLE,
  SHANGHAI_DESCRIPTION,
  "/shanghai",
);

export default function ShanghaiPage() {
  const lineMap = new Map<string, MetroLineMeta>();
  for (const station of shanghaiStations) {
    for (const badge of stationLineBadges(station)) {
      if (!lineMap.has(badge.code)) {
        lineMap.set(badge.code, {
          code: badge.code,
          name: badge.name,
          nameEn: badge.nameEn,
          shortName: badge.shortName,
          shortNameEn: badge.shortNameEn,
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
    const previewEn = topDishesEn(station);
    const extra = extraSearchTerms(station, preview);
    const intro = stationEditorial(station).intro;
    const introEn = stationIntroEn(station);
    return {
      s: station.slug,
      n: station.station,
      ne: stationNameEn(station.slug, station.name_en),
      ...(station.name_en ? { a: station.name_en } : {}),
      l: station.metro_lines ?? [],
      c: true,
      k: station.shops.length,
      ...(exits ? { e: exits, ee: formatExitsEn(exits) } : {}),
      ...(floorLabel ? { p: floorLabel, pe: formatPriceEn(floorLabel) } : {}),
      d: preview,
      ...(previewEn ? { de: previewEn } : {}),
      ...(intro ? { i: intro } : {}),
      ...(introEn ? { ie: introEn } : {}),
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
    <main className="guide-shell metro-food metro-hub">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <LangHref className="guide-back" href="/metro">
        <LocalizedText zh="← 台北捷運美食攻略" en="← Taipei MRT Food Guide" />
      </LangHref>

      <header className="guide-header metro-hub-header">
        <p className="guide-eyebrow">SAVVY · SHANGHAI METRO FOOD GUIDES</p>
        <h1 className="guide-title">
          <LocalizedText
            zh="上海地鐵美食攻略（2026）"
            en="Shanghai Metro Food Guide (2026)"
          />
        </h1>
        <p className="guide-lead">
          <LocalizedText
            zh={`收錄上海地鐵 ${shanghaiStations.length} 個熱門站點、共 ${totalShops} 家本幫菜館、湯包麵食與商場餐廳，附地鐵出口步行與人民幣參考價位。`}
            en={`Curated local restaurants across ${shanghaiStations.length} popular Shanghai Metro stations (${totalShops} Shanghainese diners, soup-dumpling spots & noodle houses) with metro exits and CNY reference prices.`}
          />
        </p>
        <p className="guide-small">
          <LocalizedText zh={FOOD_DISCLAIMER} en={FOOD_DISCLAIMER_EN} />
        </p>
        <nav className="food-city-index" aria-label="上海站點導覽">
          <a href="#shanghai">
            <LocalizedText
              zh={`全部上海地鐵站點（${shanghaiStations.length}）`}
              en={`All Shanghai Metro Stations (${shanghaiStations.length})`}
            />
          </a>
          <LangHref className="metro-city-switch-link" href="/metro">
            <LocalizedText
              zh={`台北捷運美食攻略（${taipeiCount} 站）→`}
              en={`Taipei MRT Food Guide (${taipeiCount} stations) →`}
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
        sectionId="shanghai"
        sectionHeadingZh="上海地鐵精選站點一覽"
        sectionHeadingEn="Featured Shanghai Metro Stations"
        titleZh={SHANGHAI_TITLE}
        titleEn={SHANGHAI_TITLE_EN}
        cityLabel="上海地鐵"
        cityLabelEn="Shanghai Metro"
        placeholder="搜尋上海地鐵站名或料理（例：陸家嘴、靜安寺、小籠包、蟹粉）"
        placeholderEn="Search Shanghai Metro station or dish (e.g., Lujiazui, Jing'an Temple, xiaolongbao, crab roe)"
        totalLiveCount={shanghaiStations.length}
      />
    </main>
  );
}
