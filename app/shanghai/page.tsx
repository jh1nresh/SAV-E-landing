import { getFoodStations, getShanghaiFoodStations } from "../../lib/metro";
import { FOOD_DISCLAIMER, FOOD_DISCLAIMER_BY_LANG, FOOD_DISCLAIMER_EN } from "../../lib/metro-logic.mjs";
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
const SHANGHAI_TITLE_ZH_HANS = "上海地铁美食攻略（2026）按站点与出口找本帮菜与人气小馆｜Savvy";
const SHANGHAI_TITLE_EN = "Shanghai Metro Food Guide (2026) — Local Eats by Station & Exit | Savvy";
const SHANGHAI_TITLE_JA = "上海地下鉄グルメガイド（2026）駅・出口別の上海料理＆人気店｜Savvy";
const SHANGHAI_TITLE_KO = "상하이 지하철 맛집 가이드 (2026) — 역·출구별 로컬 맛집 | Savvy";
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
        <LocalizedText
          zh="← 台北捷運美食攻略"
          zhHans="← 台北捷运美食攻略"
          en="← Taipei MRT Food Guide"
          ja="← 台北MRTグルメガイド"
          ko="← 타이베이 MRT 맛집 가이드"
        />
      </LangHref>

      <header className="guide-header metro-hub-header">
        <p className="guide-eyebrow">SAVVY · SHANGHAI METRO FOOD GUIDES</p>
        <h1 className="guide-title">
          <LocalizedText
            zh="上海地鐵美食攻略（2026）"
            zhHans="上海地铁美食攻略（2026）"
            en="Shanghai Metro Food Guide (2026)"
            ja="上海地下鉄グルメガイド（2026）"
            ko="상하이 지하철 맛집 가이드 (2026)"
          />
        </h1>
        <p className="guide-lead">
          <LocalizedText
            zh={`收錄上海地鐵 ${shanghaiStations.length} 個熱門站點、共 ${totalShops} 家本幫菜館、湯包麵食與商場餐廳，附地鐵出口步行與人民幣參考價位。`}
            zhHans={`收录上海地铁 ${shanghaiStations.length} 个热门站点、共 ${totalShops} 家本帮菜馆、汤包面食与商场餐厅，附地铁出口步行与人民币参考价位。`}
            en={`Curated local restaurants across ${shanghaiStations.length} popular Shanghai Metro stations (${totalShops} Shanghainese diners, soup-dumpling spots & noodle houses) with metro exits and CNY reference prices.`}
            ja={`上海地下鉄の人気 ${shanghaiStations.length}駅・計${totalShops}件の上海料理店・小籠包・麺処を収録。地下鉄出口からの徒歩案内と人民元の目安価格付きです。`}
            ko={`상하이 지하철 인기 ${shanghaiStations.length}개 역, 총 ${totalShops}곳의 본방 요리·샤오롱바오·면 맛집을 지하철 출구 안내 및 위안화 참고 가격과 함께 정리했습니다.`}
          />
        </p>
        <p className="guide-small">
          <LocalizedText
            zh={FOOD_DISCLAIMER}
            zhHans={FOOD_DISCLAIMER_BY_LANG["zh-Hans"]}
            en={FOOD_DISCLAIMER_EN}
            ja={FOOD_DISCLAIMER_BY_LANG.ja}
            ko={FOOD_DISCLAIMER_BY_LANG.ko}
          />
        </p>
        <nav className="food-city-index" aria-label="上海站點導覽">
          <a href="#shanghai">
            <LocalizedText
              zh={`全部上海地鐵站點（${shanghaiStations.length}）`}
              zhHans={`全部上海地铁站点（${shanghaiStations.length}）`}
              en={`All Shanghai Metro Stations (${shanghaiStations.length})`}
              ja={`すべての上海地下鉄駅（${shanghaiStations.length}駅）`}
              ko={`상하이 지하철 전체 역 (${shanghaiStations.length}개)`}
            />
          </a>
          <LangHref className="metro-city-switch-link" href="/metro">
            <LocalizedText
              zh={`台北捷運美食攻略（${taipeiCount} 站）→`}
              zhHans={`台北捷运美食攻略（${taipeiCount} 站）→`}
              en={`Taipei MRT Food Guide (${taipeiCount} stations) →`}
              ja={`台北MRTグルメガイド（${taipeiCount}駅）→`}
              ko={`타이베이 MRT 맛집 가이드 (${taipeiCount}개 역) →`}
            />
          </LangHref>
          <LangHref className="metro-city-switch-link" href="/explore">
            <LocalizedText
              zh="無業配創作者地圖 →"
              zhHans="无广创作者地图 →"
              en="Ad-Free Creator Map →"
              ja="広告なしクリエイターマップ →"
              ko="광고 없는 크리에이터 지도 →"
            />
          </LangHref>
        </nav>
      </header>

      <MetroGuideDirectory
        items={searchItems}
        lines={lineMeta}
        sectionId="shanghai"
        sectionHeadingZh="上海地鐵精選站點一覽"
        sectionHeadingZhHans="上海地铁精选站点一览"
        sectionHeadingEn="Featured Shanghai Metro Stations"
        sectionHeadingJa="上海地下鉄おすすめ駅一覧"
        sectionHeadingKo="상하이 지하철 주요 역 목록"
        titleZh={SHANGHAI_TITLE}
        titleZhHans={SHANGHAI_TITLE_ZH_HANS}
        titleEn={SHANGHAI_TITLE_EN}
        titleJa={SHANGHAI_TITLE_JA}
        titleKo={SHANGHAI_TITLE_KO}
        cityLabel="上海地鐵"
        cityLabelZhHans="上海地铁"
        cityLabelEn="Shanghai Metro"
        cityLabelJa="上海地下鉄"
        cityLabelKo="상하이 지하철"
        placeholder="搜尋上海地鐵站名或料理（例：陸家嘴、靜安寺、小籠包、蟹粉）"
        placeholderZhHans="搜索上海地铁站名或料理（例：陆家嘴、静安寺、小笼包、蟹粉）"
        placeholderEn="Search Shanghai Metro station or dish (e.g., Lujiazui, Jing'an Temple, xiaolongbao, crab roe)"
        placeholderJa="上海地下鉄の駅名や料理で検索（例：陸家嘴、静安寺、小籠包、蟹みそ）"
        placeholderKo="상하이 지하철 역 이름 또는 메뉴 검색 (예: 루자쭈이, 징안쓰, 샤오롱바오)"
        totalLiveCount={shanghaiStations.length}
      />
    </main>
  );
}
