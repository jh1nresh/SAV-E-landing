import ReaderTitle from "./ReaderTitle";
import MetroDirectory from "./MetroDirectory";
import SectionMark from "./SectionMark";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import {
  getFoodStations,
  getShanghaiFoodStations,
  type FoodStation,
} from "../../lib/metro";
import {
  TAIPEI_LINES,
  getLineStations,
  type TaipeiLineCode,
} from "../../lib/metro-lines-network.mjs";
import { FOOD_DISCLAIMER_BY_LANG } from "../../lib/metro-logic.mjs";
import {
  compactExitWalk,
  compactHours,
  compactPrice,
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  guideDescription,
  guideHeading,
  guideStationName,
  guideUpdatedAt,
  safeJsonLd,
  sanitizeDishForDescription,
  shopAnchor,
  shopMapLink,
  shopPhoto,
  stationNameEn,
} from "../../lib/metro-guide.mjs";
import {
  enShopDisplayName,
  formatShopExitEn,
  formatShopHoursEn,
  formatShopPriceEn,
  relatedStations,
  stationEditorial,
  stationFaq,
  stationLineBadges,
  stationPrevNextByLine,
  topDishesEn,
  topDishesLabel,
} from "../../lib/metro-editorial";
import { findSocialPlaceForMetroShop } from "../../lib/social-places";
import { SITE_ORIGIN } from "../../lib/site-content";
import { toZhHans } from "../../lib/zh-convert.mjs";
import { getAppCtaCopy } from "../../lib/release-state.mjs";
import { APP_STORE_URL } from "../site";
import TestList from "../TestList";
import BookingCta from "./BookingCta";
import ShanghaiPlanningHub from "./ShanghaiPlanningHub";
import UnbiasedConsensus from "./UnbiasedConsensus";
import DirectAnswerBlock from "./DirectAnswerBlock";
import { getDirectAnswer } from "../../lib/seo-direct-answers";

export type LocalizedMetroLocale = "zh-Hans" | "ja" | "ko";

const taipeiStations = getFoodStations();
const shanghaiStations = getShanghaiFoodStations();
const allStations = [...taipeiStations, ...shanghaiStations];
const stationBySlug = new Map(allStations.map((s) => [s.slug, s]));
const totalTaipeiShops = taipeiStations.reduce((sum, s) => sum + s.shops.length, 0);
const totalShanghaiShops = shanghaiStations.reduce((sum, s) => sum + s.shops.length, 0);
const totalShops = totalTaipeiShops + totalShanghaiShops;

export function metroStaticStationParams() {
  return allStations.map((s) => ({ slug: s.slug }));
}

export function metroRootForLocale(locale: LocalizedMetroLocale): string {
  switch (locale) {
    case "zh-Hans":
      return "/zh-cn/metro";
    case "ja":
      return "/ja/metro";
    case "ko":
      return "/ko/metro";
  }
}

export function metroHubHreflang(): Record<string, string> {
  return {
    "zh-Hant": `${SITE_ORIGIN}/metro`,
    "zh-Hans": `${SITE_ORIGIN}/zh-cn/metro`,
    en: `${SITE_ORIGIN}/en/metro`,
    ja: `${SITE_ORIGIN}/ja/metro`,
    ko: `${SITE_ORIGIN}/ko/metro`,
    "x-default": `${SITE_ORIGIN}/metro`,
  };
}

export function metroStationHreflang(slug: string): Record<string, string> {
  const isShanghai = slug.startsWith("shanghai-");
  return {
    "zh-Hant": `${SITE_ORIGIN}/metro/${slug}`,
    ...(isShanghai ? { "zh-Hans": `${SITE_ORIGIN}/zh-cn/metro/${slug}` } : {}),
    en: `${SITE_ORIGIN}/en/metro/${slug}`,
    ja: `${SITE_ORIGIN}/ja/metro/${slug}`,
    ko: `${SITE_ORIGIN}/ko/metro/${slug}`,
    "x-default": `${SITE_ORIGIN}/metro/${slug}`,
  };
}

const OG_LOCALE: Record<LocalizedMetroLocale, string> = {
  "zh-Hans": "zh_CN",
  ja: "ja_JP",
  ko: "ko_KR",
};

const LINE_LABELS_BY_LOCALE: Record<
  LocalizedMetroLocale,
  Record<string, { name: string; short: string }>
> = {
  "zh-Hans": {
    R: { name: "淡水信义线", short: "红线" },
    BL: { name: "板南线", short: "蓝线" },
    G: { name: "松山新店线", short: "绿线" },
    O: { name: "中和新芦线", short: "橘线" },
    BR: { name: "文湖线", short: "棕线" },
    Y: { name: "环状线", short: "黄线" },
  },
  ja: {
    R: { name: "淡水信義線（レッドライン）", short: "レッド" },
    BL: { name: "板南線（ブルーライン）", short: "ブルー" },
    G: { name: "松山新店線（グリーンライン）", short: "グリーン" },
    O: { name: "中和新蘆線（オレンジライン）", short: "オレンジ" },
    BR: { name: "文湖線（ブラウンライン）", short: "ブラウン" },
    Y: { name: "環状線（イエローライン）", short: "イエロー" },
  },
  ko: {
    R: { name: "단수이신이선 (레드라인)", short: "레드" },
    BL: { name: "반난선 (블루라인)", short: "블루" },
    G: { name: "쑹산신뎬선 (그린라인)", short: "그린" },
    O: { name: "중허신루선 (오렌지라인)", short: "오렌지" },
    BR: { name: "원후선 (브라운라인)", short: "브라운" },
    Y: { name: "환상선 (옐로라인)", short: "옐로" },
  },
};

function localizedLineLabel(
  code: string,
  fallbackZh: string,
  fallbackEn: string,
  locale: LocalizedMetroLocale,
): { name: string; short: string } {
  const known = LINE_LABELS_BY_LOCALE[locale][code];
  if (known) return known;
  if (locale === "zh-Hans") {
    const simplified = toZhHans(fallbackZh);
    return { name: simplified, short: simplified };
  }
  return { name: fallbackEn, short: fallbackEn };
}

export function localizedStationName(station: FoodStation, locale: LocalizedMetroLocale): string {
  const enName = stationNameEn(station.slug, station.name_en);
  const zhName = guideStationName(station);
  if (locale === "zh-Hans") {
    return toZhHans(zhName);
  }
  if (locale === "ja") {
    const bareKanji = toZhHans(zhName).replace(/站$/, "");
    return `${bareKanji}駅（${enName}）`;
  }
  return `${enName} (${zhName})`;
}

export function localizedStationShortName(station: FoodStation, locale: LocalizedMetroLocale): string {
  const enName = stationNameEn(station.slug, station.name_en);
  const zhName = guideStationName(station);
  if (locale === "zh-Hans") {
    return toZhHans(zhName);
  }
  if (locale === "ja") {
    return `${zhName.replace(/站$/, "")}駅`;
  }
  return `${enName}역`;
}

export function formatExitsForLocale(rawExitsZh: string, locale: LocalizedMetroLocale): string {
  if (!rawExitsZh) return "";
  if (locale === "zh-Hans") return toZhHans(rawExitsZh);
  const en = formatExitsEn(rawExitsZh);
  if (!en) return "";
  if (locale === "ja") {
    return en
      .replace(/^Exits?\s+/i, "")
      .replace(/,\s*/g, "・")
      .concat("番出口");
  }
  return en
    .replace(/^Exits?\s+/i, "")
    .replace(/,\s*/g, "·")
    .concat("번 출구");
}

export function formatShopExitForLocale(
  rawExit: string | null | undefined,
  city: "taipei" | "shanghai" | undefined,
  stationName: string,
  locale: LocalizedMetroLocale,
): string {
  if (!rawExit) return "";
  if (locale === "zh-Hans") return toZhHans(compactExitWalk(rawExit));
  const en = formatShopExitEn(rawExit, city, stationName);
  if (!en) return "";
  if (locale === "ja") {
    return en
      .replace(/\bFrom\s+/g, "")
      .replace(/\bStation\s+/g, "駅 ")
      .replace(/\bExit\s+([0-9A-Za-z]+)/g, "$1番出口")
      .replace(/~(\d+(?:[–-]\d+)?)\s*min walk/g, "徒歩約$1分")
      .replace(/~(\d+)\s*m walk/g, "徒歩約$1m");
  }
  return en
    .replace(/\bFrom\s+/g, "")
    .replace(/\bStation\s+/g, "역 ")
    .replace(/\bExit\s+([0-9A-Za-z]+)/g, "$1번 출구")
    .replace(/~(\d+(?:[–-]\d+)?)\s*min walk/g, "도보 약 $1분")
    .replace(/~(\d+)\s*m walk/g, "도보 약 $1m");
}

export function formatPriceForLocale(
  rawPrice: string | null | undefined,
  city: "taipei" | "shanghai" | undefined,
  locale: LocalizedMetroLocale,
): string {
  if (!rawPrice) return "";
  if (locale === "zh-Hans") return toZhHans(compactPrice(rawPrice));
  const en = formatShopPriceEn(rawPrice, city) || formatPriceEn(rawPrice);
  if (!en) return "";
  if (locale === "ja") return en.replace(/^From\s+/i, "").replace(/–/g, "〜");
  return en.replace(/^From\s+/i, "약 ");
}

export function formatHoursForLocale(
  rawHours: string | null | undefined,
  locale: LocalizedMetroLocale,
): string {
  if (!rawHours) return "";
  if (locale === "zh-Hans") return toZhHans(compactHours(rawHours));
  const en = formatShopHoursEn(rawHours);
  if (!en) return "";
  if (locale === "ja") {
    return en
      .replace(/\bMon\b/g, "月")
      .replace(/\bTue\b/g, "火")
      .replace(/\bWed\b/g, "水")
      .replace(/\bThu\b/g, "木")
      .replace(/\bFri\b/g, "金")
      .replace(/\bSat\b/g, "土")
      .replace(/\bSun\b/g, "日")
      .replace(/\bClosed\s+/g, "定休：");
  }
  return en
    .replace(/\bMon\b/g, "월")
    .replace(/\bTue\b/g, "화")
    .replace(/\bWed\b/g, "수")
    .replace(/\bThu\b/g, "목")
    .replace(/\bFri\b/g, "금")
    .replace(/\bSat\b/g, "토")
    .replace(/\bSun\b/g, "일")
    .replace(/\bClosed\s+/g, "휴무: ");
}

const HUB_COPY: Record<
  LocalizedMetroLocale,
  {
    title: string;
    description: string;
    eyebrow: string;
    h1: string;
    lead: string;
    backHref: string;
    backLabel: string;
    taipeiTab: string;
    shanghaiTab: string;
    travelHref: string;
    travelLabel: string;
    exploreHref: string;
    exploreLabel: string;
    shanghaiHeading: string;
    spotLabel: (n: number) => string;
    stationCount: (n: number) => string;
    cardCta: string;
    saveHeading: string;
    saveBody: string;
  }
> = {
  "zh-Hans": {
    title: "台北捷运与上海地铁美食攻略（2027）按线路与出口找地道餐厅｜Savvy",
    description: `按台北捷运五大主线与上海地铁整理各站出口美食攻略：收录 ${taipeiStations.length} 个台北站点与 ${shanghaiStations.length} 个上海站点、共 ${totalShops} 家本地餐厅、必点招牌、参考价位与出口步行距离。`,
    eyebrow: "SAVVY 地铁美食攻略",
    h1: "台北捷运与上海地铁美食攻略（2027）",
    lead: `收录 ${taipeiStations.length} 个台北捷运站与 ${shanghaiStations.length} 个上海地铁站、共 ${totalShops} 家本地餐厅，按线路、出口步行距离与参考价位快速查找。`,
    backHref: "/?lang=zh-Hans",
    backLabel: "← 返回 Savvy",
    taipeiTab: `台北捷运（${taipeiStations.length} 站）`,
    shanghaiTab: `上海地铁（${shanghaiStations.length} 站）`,
    travelHref: "/zh-cn/travel",
    travelLabel: "旅行攻略",
    exploreHref: "/explore?lang=zh-Hans",
    exploreLabel: "无广创作者地图 →",
    shanghaiHeading: "上海地铁美食攻略",
    spotLabel: (n) => `${n} 家店`,
    stationCount: (n) => `${n} 站`,
    cardCta: "查看站点攻略 →",
    saveHeading: "把每一站想吃的好店存进自己的 Savvy 地图",
    saveBody: "在 iPhone 上把餐厅链接或社媒贴文分享给 Savvy，确认分店后即可收入私人地图，出站就能直接开吃。",
  },
  ja: {
    title: "台北MRT・上海地下鉄グルメガイド（2027）路線・出口別ローカル名店｜Savvy",
    description: `台北MRT ${taipeiStations.length} 駅と上海地下鉄 ${shanghaiStations.length} 駅の厳選ローカルグルメ全 ${totalShops} 店を路線・最寄り出口・目安価格別に収録。`,
    eyebrow: "SAVVY 駅グルメガイド",
    h1: "台北MRT・上海地下鉄グルメガイド（2027）",
    lead: `台北MRT ${taipeiStations.length} 駅・上海地下鉄 ${shanghaiStations.length} 駅の厳選ローカル店 ${totalShops} 軒を、路線・出口からの徒歩時間・目安価格別にわかりやすく整理しました。`,
    backHref: "/?lang=ja",
    backLabel: "← Savvy へ戻る",
    taipeiTab: `台北MRT（${taipeiStations.length}駅）`,
    shanghaiTab: `上海地下鉄（${shanghaiStations.length}駅）`,
    travelHref: "/ja/travel",
    travelLabel: "旅行ガイド",
    exploreHref: "/explore?lang=ja",
    exploreLabel: "広告なしマップ →",
    shanghaiHeading: "上海地下鉄グルメガイド",
    spotLabel: (n) => `${n} 軒`,
    stationCount: (n) => `${n} 駅`,
    cardCta: "駅ガイドを見る →",
    saveHeading: "気になる駅グルメを自分の Savvy マップに保存",
    saveBody: "SNS投稿やお店のリンクを iPhone から Savvy に送るだけ。支店を確認してから自分専用の地図にピン留めできます。",
  },
  ko: {
    title: "타이베이 MRT·상하이 지하철 맛집 가이드 (2027) — 노선·출구별 로컬 맛집 | Savvy",
    description: `타이베이 MRT ${taipeiStations.length}개 역과 상하이 지하철 ${shanghaiStations.length}개 역의 엄선 로컬 맛집 ${totalShops}곳을 노선, 출구 도보 시간, 참고 가격별로 정리했습니다.`,
    eyebrow: "SAVVY 역세권 맛집 가이드",
    h1: "타이베이 MRT·상하이 지하철 맛집 가이드 (2027)",
    lead: `타이베이 MRT ${taipeiStations.length}개 역과 상하이 지하철 ${shanghaiStations.length}개 역의 검증된 로컬 맛집 ${totalShops}곳을 노선·출구·가격대별로 한눈에 확인하세요.`,
    backHref: "/?lang=ko",
    backLabel: "← Savvy로 돌아가기",
    taipeiTab: `타이베이 MRT (${taipeiStations.length}역)`,
    shanghaiTab: `상하이 지하철 (${shanghaiStations.length}역)`,
    travelHref: "/ko/travel",
    travelLabel: "여행 가이드",
    exploreHref: "/explore?lang=ko",
    exploreLabel: "광고 없는 지도 →",
    shanghaiHeading: "상하이 지하철 맛집 가이드",
    spotLabel: (n) => `${n}곳`,
    stationCount: (n) => `${n}개 역`,
    cardCta: "역 가이드 보기 →",
    saveHeading: "가고 싶은 역 맛집을 나만의 Savvy 지도에 저장하세요",
    saveBody: "인스타그램·유튜브·SNS 맛집 링크를 iPhone에서 Savvy로 공유하면 정확한 지점을 확인한 뒤 나만의 지도에 깔끔하게 정리할 수 있습니다.",
  },
};

export function getLocalizedMetroIndexMetadata(locale: LocalizedMetroLocale): Metadata {
  const copy = HUB_COPY[locale];
  const root = metroRootForLocale(locale);
  const url = `${SITE_ORIGIN}${root}`;
  return {
    title: copy.title,
    description: copy.description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      languages: metroHubHreflang(),
    },
    openGraph: {
      title: copy.title,
      description: copy.description,
      url,
      locale: OG_LOCALE[locale],
      type: "website",
      images: [
        {
          url: "/assets/savvy-share-monochrome.png",
          width: 1200,
          height: 630,
          alt: copy.h1,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
    },
  };
}

function LocalizedStationCard({
  station,
  locale,
  eager = false,
}: {
  station: FoodStation;
  locale: LocalizedMetroLocale;
  eager?: boolean;
}) {
  const root = metroRootForLocale(locale);
  const copy = HUB_COPY[locale];
  const displayName = localizedStationShortName(station, locale);
  const badges = stationLineBadges(station);
  const { label: exitsZh } = extractStationExits(station, 2);
  const exits = formatExitsForLocale(exitsZh, locale);
  const { floorLabel } = extractPriceRange(station);
  const price = formatPriceForLocale(floorLabel, station.city, locale);
  const dishes =
    locale === "zh-Hans"
      ? toZhHans(topDishesLabel(station))
      : topDishesEn(station) || topDishesLabel(station);
  const photo = shopPhoto(station, station.shops[0]);
  const primaryColor = badges[0]?.color ?? "var(--sakura-ink, #1e1d1b)";

  return (
    <a
      className={
        photo
          ? "metro-station-card metro-station-card--photo"
          : "metro-station-card metro-station-card--compact"
      }
      href={`${root}/${station.slug}`}
      style={!photo ? ({ "--metro-accent": primaryColor } as CSSProperties) : undefined}
    >
      {photo && (
        <div className="metro-card-thumb">
          <img
            src={photo}
            alt={displayName}
            width={640}
            height={400}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
          />
        </div>
      )}
      <div className="metro-card-body">
        <div className="metro-card-top">
          <div className="metro-card-badges">
            {badges.map((badge) => {
              const locLine = localizedLineLabel(badge.code, badge.shortName, badge.shortNameEn, locale);
              return (
                <span key={badge.code} className="metro-line-badge">
                  <span
                    className="metro-line-badge-dot"
                    style={{ backgroundColor: badge.color }}
                    aria-hidden="true"
                  />
                  {locLine.short}
                </span>
              );
            })}
          </div>
          {price && <span className="metro-price-tag">{price}</span>}
        </div>
        <h3>
          <span>{displayName}</span>
          <small>{copy.spotLabel(station.shops.length)}</small>
        </h3>
        {exits && <p className="metro-exit-tag">{exits}</p>}
        {dishes && <p className="metro-card-dishes">{dishes}</p>}
        <span className="metro-card-cta">{copy.cardCta}</span>
      </div>
    </a>
  );
}

export function LocalizedMetroIndexView({ locale }: { locale: LocalizedMetroLocale }) {
  const copy = HUB_COPY[locale];
  const root = metroRootForLocale(locale);
  const url = `${SITE_ORIGIN}${root}`;
  const taipeiBySlug = new Map(taipeiStations.map((s) => [s.slug, s]));
  const placedTaipeiSlugs = new Set<string>();

  const taipeiLineGroups = TAIPEI_LINES.map((line) => {
    const stations = getLineStations(line.code as TaipeiLineCode)
      .map((net) => taipeiBySlug.get(net.slug))
      .filter((s): s is FoodStation => Boolean(s));
    for (const s of stations) placedTaipeiSlugs.add(s.slug);
    return { line, stations };
  }).filter((group) => group.stations.length > 0);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: copy.title,
        description: copy.description,
        url,
        inLanguage: locale,
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        numberOfItems: allStations.length,
        itemListElement: allStations.map((station, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: localizedStationName(station, locale),
          url: `${SITE_ORIGIN}${root}/${station.slug}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: copy.h1, item: url },
        ],
      },
    ],
  };

  const langNav = [
    { code: "zh-Hant", href: "/metro", label: "繁體中文" },
    { code: "zh-Hans", href: "/zh-cn/metro", label: "简体中文" },
    { code: "en", href: "/en/metro", label: "English" },
    { code: "ja", href: "/ja/metro", label: "日本語" },
    { code: "ko", href: "/ko/metro", label: "한국어" },
  ].filter((item) => item.code !== locale);

  return (
    <main className="guide-shell metro-food metro-hub preview-metro" lang={locale}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <a className="guide-back" href={copy.backHref}>
        {copy.backLabel}
      </a>

      <header className="guide-header metro-hub-header">
        <p className="guide-eyebrow">{copy.eyebrow}</p>
        <h1 className="guide-title">{locale==="ja"?"駅近グルメ":locale==="ko"?"역 주변 맛집":"地铁美食"}<SectionMark kind="train"/></h1>
        <p className="guide-lead">{copy.lead}</p>
        <nav className="food-city-index" aria-label={copy.eyebrow}>
          <a href="#taipei" aria-current="page">
            {copy.taipeiTab}
          </a>
          <a className="metro-city-switch-link" href="#shanghai">
            {copy.shanghaiTab}
          </a>
          <a className="metro-city-switch-link" href={copy.travelHref}>
            {copy.travelLabel}
          </a>
          {langNav.map((item) => (
            <a
              key={item.code}
              className="metro-city-switch-link"
              href={item.href}
              hrefLang={item.code}
              lang={item.code}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <MetroDirectory stations={allStations} locale={locale} lineLabels={LINE_LABELS_BY_LOCALE[locale]}>
      <div id="taipei" className="metro-line-sections">
        {taipeiLineGroups.map(({ line, stations }, groupIdx) => {
          const locLine = localizedLineLabel(line.code, line.name, line.nameEn, locale);
          const photoStations = stations.filter((s) => Boolean(shopPhoto(s, s.shops[0])));
          const compactStations = stations.filter((s) => !shopPhoto(s, s.shops[0]));
          return (
            <section
              key={line.code}
              id={`line-${line.code}`}
              className="metro-line-section"
              aria-labelledby={`loc-line-heading-${line.code}`}
            >
              <div className="metro-line-section-header">
                <span
                  className="metro-line-swatch"
                  style={{ backgroundColor: line.color }}
                  aria-hidden="true"
                />
                <h2 id={`loc-line-heading-${line.code}`}>{locLine.name}</h2>
                <span className="metro-line-count">{copy.stationCount(stations.length)}</span>
              </div>

              {photoStations.length > 0 && (
                <div className="metro-card-grid metro-card-grid--visual">
                  {photoStations.map((station, idx) => (
                    <LocalizedStationCard
                      key={`${line.code}-${station.slug}`}
                      station={station}
                      locale={locale}
                      eager={groupIdx === 0 && idx < 3}
                    />
                  ))}
                </div>
              )}

              {compactStations.length > 0 && (
                <div className="metro-card-grid metro-card-grid--compact">
                  {compactStations.map((station) => (
                    <LocalizedStationCard
                      key={`${line.code}-${station.slug}`}
                      station={station}
                      locale={locale}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}

        <section
          id="shanghai"
          className="metro-line-section"
          aria-labelledby="loc-line-heading-shanghai"
        >
          <div className="metro-line-section-header">
            <h2 id="loc-line-heading-shanghai">{copy.shanghaiHeading}</h2>
            <span className="metro-line-count">
              {copy.stationCount(shanghaiStations.length)} · {copy.spotLabel(totalShanghaiShops)}
            </span>
          </div>
          <div className="metro-card-grid metro-card-grid--visual">
            {shanghaiStations.map((station) => (
              <LocalizedStationCard key={station.slug} station={station} locale={locale} />
            ))}
          </div>
        </section>
      </div>

      </MetroDirectory>
      <p className="guide-small metro-hub-disclaimer">{FOOD_DISCLAIMER_BY_LANG[locale]}</p>

      <section className="food-plan metro-hub-crosslink" aria-labelledby="loc-metro-save-heading">
        <h2 id="loc-metro-save-heading">{copy.saveHeading}</h2>
        <p>{copy.saveBody}</p>
        <div className="food-map-actions">
          <a
            className="guide-button"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            target="_blank"
            rel="noopener noreferrer"
          >
            {getAppCtaCopy(locale).storePrimaryLabel} ↗
          </a>
          <a className="food-search-link" href={copy.exploreHref}>
            {copy.exploreLabel}
          </a>
        </div>
        <p className="guide-small">{getAppCtaCopy(locale).storeSubnote}</p>
      </section>
    </main>
  );
}

function buildLocalizedStationTitle(station: FoodStation, locale: LocalizedMetroLocale): string {
  const shortName = localizedStationShortName(station, locale);
  const { label: exitZh } = extractStationExits(station, 2);
  const exits = formatExitsForLocale(exitZh, locale);
  const shanghai = station.city === "shanghai";
  if (locale === "zh-Hans") {
    const cityPrefix = shanghai ? "上海地铁" : "台北捷运";
    return exits
      ? `${cityPrefix}${shortName}美食推荐｜${exits}步行必吃 ${station.shops.length} 家｜Savvy`
      : `${cityPrefix}${shortName}美食攻略（${station.shops.length} 家必吃）｜Savvy`;
  }
  if (locale === "ja") {
    const cityPrefix = shanghai ? "上海地下鉄" : "台北MRT";
    return exits
      ? `${cityPrefix} ${shortName}グルメ（${exits}・厳選${station.shops.length}店）｜Savvy`
      : `${cityPrefix} ${shortName}グルメガイド（厳選${station.shops.length}店）｜Savvy`;
  }
  const cityPrefix = shanghai ? "상하이 지하철" : "타이베이 MRT";
  return exits
    ? `${cityPrefix} ${shortName} 맛집 (${exits} · ${station.shops.length}곳) | Savvy`
    : `${cityPrefix} ${shortName} 맛집 가이드 (${station.shops.length}곳) | Savvy`;
}

function buildLocalizedStationDescription(station: FoodStation, locale: LocalizedMetroLocale): string {
  if (locale === "zh-Hans") {
    return toZhHans(guideDescription(station));
  }
  const name = localizedStationName(station, locale);
  const { label: exitZh } = extractStationExits(station, 2);
  const exits = formatExitsForLocale(exitZh, locale);
  const { rangeLabel } = extractPriceRange(station);
  const price = formatPriceForLocale(rangeLabel, station.city, locale);
  const dishes = topDishesEn(station);
  if (locale === "ja") {
    return `${name}周辺の厳選ローカルグルメ${station.shops.length}軒まとめ。${exits ? `${exits}すぐ、` : ""}${price ? `目安価格${price}、` : ""}${dishes ? `名物：${dishes}。` : ""}営業時間・現地住所・地図リンク付き。`;
  }
  return `${name} 주변 엄선 로컬 맛집 ${station.shops.length}곳 가이드. ${exits ? `${exits} 인근, ` : ""}${price ? `참고 가격 ${price}, ` : ""}${dishes ? `대표 메뉴: ${dishes}. ` : ""}영업시간·현지 주소·지도 링크 포함.`;
}

function buildLocalizedStationIntro(station: FoodStation, locale: LocalizedMetroLocale): string {
  if (locale === "zh-Hans") {
    return toZhHans(stationEditorial(station).intro);
  }
  const name = localizedStationName(station, locale);
  const { label: exitZh } = extractStationExits(station, 2);
  const exits = formatExitsForLocale(exitZh, locale);
  const { rangeLabel } = extractPriceRange(station);
  const price = formatPriceForLocale(rangeLabel, station.city, locale);
  if (locale === "ja") {
    return `${name}周辺で地元の人にも人気の${station.shops.length}店舗を厳選しました。${exits ? `主な出口は${exits}、` : ""}${price ? `参考価格帯は${price}です。` : ""}現地住所（タクシー提示用）と営業時間をまとめて確認できます。`;
  }
  return `${name} 인근에서 현지인들에게 사랑받는 맛집 ${station.shops.length}곳을 엄선했습니다. ${exits ? `주요 출구는 ${exits}이며, ` : ""}${price ? `참고 가격대는 ${price}입니다. ` : ""}택시 기사님께 보여줄 현지 주소와 영업시간을 한눈에 확인하세요.`;
}

function buildLocalizedStationFaqs(
  station: FoodStation,
  locale: LocalizedMetroLocale,
): Array<{ question: string; answer: string }> {
  if (locale === "zh-Hans") {
    return stationFaq(station).map(({ question, answer }) => ({
      question: toZhHans(question),
      answer: toZhHans(answer),
    }));
  }
  const name = localizedStationShortName(station, locale);
  const { label: exitZh } = extractStationExits(station, 3);
  const exits = formatExitsForLocale(exitZh, locale);
  const { rangeLabel } = extractPriceRange(station);
  const price = formatPriceForLocale(rangeLabel, station.city, locale);
  const topNames = station.shops
    .slice(0, 3)
    .map((s) => enShopDisplayName(s))
    .join(", ");

  if (locale === "ja") {
    return [
      {
        question: `${name}周辺のおすすめローカルグルメは？`,
        answer: `${name}周辺では ${topNames} など計 ${station.shops.length} 店を収録しています。各店舗の看板メニュー、最寄り出口からの徒歩時間、現地住所を確認できます。`,
      },
      {
        question: `${name}のグルメ巡りはどの出口が便利ですか？`,
        answer: exits
          ? `主に ${exits} 周辺に人気店が集まっています。各店舗カードの地図リンクから徒歩ルートをそのまま開けます。`
          : `各店舗カードに記載された最寄り出口と現地住所をご参照ください。`,
      },
      {
        question: `${name}周辺の食事の予算はどれくらいですか？`,
        answer: price
          ? `公開メニューに基づく参考価格帯は ${price} です。最新価格と営業時間は訪問前に店舗でご確認ください。`
          : `メニューや時間帯により異なります。最新価格と営業時間は訪問前に店舗でご確認ください。`,
      },
    ];
  }

  return [
    {
      question: `${name} 주변에서 꼭 가봐야 할 맛집은 어디인가요?`,
      answer: `${name} 인근에서는 ${topNames} 등 총 ${station.shops.length}곳의 로컬 맛집을 엄선해 정리했습니다. 대표 메뉴, 출구 도보 거리, 현지 주소를 바로 확인할 수 있습니다.`,
    },
    {
      question: `${name} 맛집 탐방은 어느 출구로 나가면 편한가요?`,
      answer: exits
        ? `주로 ${exits} 주변에 추천 매장이 모여 있습니다. 각 매장 카드의 지도 링크로 바로 길찾기를 시작할 수 있습니다.`
        : `각 매장 카드의 출구 안내와 현지 주소를 참고해 이동해 보세요.`,
    },
    {
      question: `${name} 주변 식사 예산은 어느 정도인가요?`,
      answer: price
        ? `공개 메뉴 기준 참고 가격대는 ${price}입니다. 최신 가격과 영업시간은 방문 전 매장에서 확인해 주세요.`
        : `메뉴와 시간대에 따라 다릅니다. 방문 전 최신 가격과 영업시간을 확인해 주세요.`,
    },
  ];
}

export function getLocalizedMetroStationMetadata(
  slug: string,
  locale: LocalizedMetroLocale,
): Metadata {
  const station = stationBySlug.get(slug);
  if (!station) notFound();
  const root = metroRootForLocale(locale);
  const title = buildLocalizedStationTitle(station, locale);
  const description = buildLocalizedStationDescription(station, locale);
  const url = `${SITE_ORIGIN}${root}/${station.slug}`;
  const photo = shopPhoto(station, station.shops[0]);
  const ogImageUrl = photo
    ? /^https?:\/\//.test(photo)
      ? photo
      : `${SITE_ORIGIN}${photo}`
    : `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;

  const isNonIndexedZhHansTaiwan = locale === "zh-Hans" && station.city !== "shanghai";
  const canonicalUrl = isNonIndexedZhHansTaiwan
    ? `${SITE_ORIGIN}/metro/${station.slug}`
    : url;

  return {
    title,
    description,
    ...(isNonIndexedZhHansTaiwan ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: canonicalUrl,
      types: { "text/markdown": `${url}.md` },
      languages: metroStationHreflang(station.slug),
    },
    openGraph: {
      title,
      description,
      url,
      locale: OG_LOCALE[locale],
      type: "article",
      publishedTime: station.date,
      modifiedTime: guideUpdatedAt(station),
      images: [{ url: ogImageUrl, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

const STATION_UI: Record<
  LocalizedMetroLocale,
  {
    backLabel: string;
    breadcrumbIndex: string;
    cityName: (shanghai: boolean) => string;
    spotsBadge: (n: number) => string;
    exitsBadge: (v: string) => string;
    pricesBadge: (v: string) => string;
    byline: string;
    updated: string;
    tableHeading: (n: number) => string;
    colSpot: string;
    colDish: string;
    colPrice: string;
    colExit: string;
    colHours: string;
    dtDish: string;
    dtLocalDish: string;
    dtPrice: (shanghai: boolean) => string;
    dtExit: string;
    dtHours: string;
    dtAddress: string;
    mapLabel: (shanghai: boolean) => string;
    reviewsLink: string;
    ctaTitle: (shanghai: boolean) => string;
    prevNextHeading: string;
    faqHeading: (name: string) => string;
    saveHeading: (n: number) => string;
    saveBody: (name: string) => string;
    moreHeading: string;
    allStationsLabel: (n: number) => string;
  }
> = {
  "zh-Hans": {
    backLabel: "← 全部台北捷运与上海地铁美食",
    breadcrumbIndex: "地铁美食攻略",
    cityName: (sh) => (sh ? "上海" : "台北"),
    spotsBadge: (n) => `收录 ${n} 家店`,
    exitsBadge: (v) => `主要出口：${v}`,
    pricesBadge: (v) => `参考价位：${v}`,
    byline: "实测整理与核对：Jhin（Savvy 编辑部）",
    updated: "更新于",
    tableHeading: (n) => `快速对比表（${n} 家）`,
    colSpot: "店家",
    colDish: "必点招牌",
    colPrice: "参考价",
    colExit: "出口步行",
    colHours: "营业时间",
    dtDish: "必点招牌",
    dtLocalDish: "本地菜单名",
    dtPrice: (sh) => (sh ? "参考价（人民币）" : "参考价（新台币）"),
    dtExit: "出口／步行",
    dtHours: "营业时间",
    dtAddress: "本地地址（打车／导航）",
    mapLabel: (sh) => (sh ? "打开高德地图" : "打开 Apple Maps"),
    reviewsLink: "查看无广口碑 →",
    ctaTitle: (sh) => (sh ? "上海酒店、门票与免翻墙 eSIM" : "台北一日游、温泉、酒店与 eSIM"),
    prevNextHeading: "同线路前后站延伸",
    faqHeading: (name) => `${name}美食常见问题`,
    saveHeading: (n) => `把这 ${n} 家店存进你的 Savvy 地图`,
    saveBody: (name) => `在 iPhone 分享餐厅链接给 Savvy，确认分店后即可收藏到私人地图，走出 ${name} 就能直接按图打卡。`,
    moreHeading: "更多同线车站攻略",
    allStationsLabel: (n) => `浏览全部 ${n} 个地铁美食站 →`,
  },
  ja: {
    backLabel: "← 台北MRT・上海地下鉄グルメ一覧",
    breadcrumbIndex: "駅グルメガイド",
    cityName: (sh) => (sh ? "上海" : "台北"),
    spotsBadge: (n) => `厳選 ${n} 軒`,
    exitsBadge: (v) => `主な出口：${v}`,
    pricesBadge: (v) => `予算目安：${v}`,
    byline: "編集・現地確認：Jhin（Savvy 編集部）",
    updated: "更新日",
    tableHeading: (n) => `クイック比較表（${n} 軒）`,
    colSpot: "店名",
    colDish: "看板メニュー",
    colPrice: "目安価格",
    colExit: "出口・徒歩",
    colHours: "営業時間",
    dtDish: "おすすめメニュー",
    dtLocalDish: "現地メニュー表記",
    dtPrice: (sh) => (sh ? "目安価格（人民元）" : "目安価格（台湾ドル）"),
    dtExit: "最寄り出口・徒歩",
    dtHours: "営業時間",
    dtAddress: "現地住所（タクシー提示用）",
    mapLabel: (sh) => (sh ? "高徳地図で開く" : "Apple Maps で開く"),
    reviewsLink: "広告なし口コミを見る →",
    ctaTitle: (sh) => (sh ? "上海ホテル・チケット・VPN不要eSIM" : "台北ツアー・温泉・ホテル・eSIM"),
    prevNextHeading: "同じ路線の前後の駅",
    faqHeading: (name) => `${name}グルメ よくある質問`,
    saveHeading: (n) => `全 ${n} 軒を自分の Savvy マップに保存`,
    saveBody: (name) => `SNS投稿やお店リンクを iPhone から Savvy へ送るだけで、支店を確認して自分の地図に保存。${name}を出たらすぐ向かえます。`,
    moreHeading: "周辺・乗換路線の駅ガイド",
    allStationsLabel: (n) => `全 ${n} 駅のグルメガイドを見る →`,
  },
  ko: {
    backLabel: "← 타이베이 MRT·상하이 지하철 맛집 전체",
    breadcrumbIndex: "역 맛집 가이드",
    cityName: (sh) => (sh ? "상하이" : "타이베이"),
    spotsBadge: (n) => `엄선 ${n}곳`,
    exitsBadge: (v) => `주요 출구: ${v}`,
    pricesBadge: (v) => `참고 가격: ${v}`,
    byline: "에디토리얼 정리 · 검증: Jhin (Savvy 에디토리얼)",
    updated: "업데이트",
    tableHeading: (n) => `한눈에 비교하기 (${n}곳)`,
    colSpot: "매장",
    colDish: "대표 메뉴",
    colPrice: "참고 가격",
    colExit: "출구 · 도보",
    colHours: "영업시간",
    dtDish: "추천 메뉴",
    dtLocalDish: "현지 메뉴명",
    dtPrice: (sh) => (sh ? "참고 가격 (위안)" : "참고 가격 (대만달러)"),
    dtExit: "출구 · 도보",
    dtHours: "영업시간",
    dtAddress: "현지 주소 (택시 기사님께 보여주기)",
    mapLabel: (sh) => (sh ? "고덕지도(Amap)로 열기" : "Apple 지도로 열기"),
    reviewsLink: "광고 없는 실제 후기 →",
    ctaTitle: (sh) => (sh ? "상하이 호텔 · 티켓 · VPN 불필요 eSIM" : "타이베이 투어 · 온천 · 호텔 · eSIM"),
    prevNextHeading: "같은 노선 이전·다음 역",
    faqHeading: (name) => `${name} 맛집 자주 묻는 질문`,
    saveHeading: (n) => `${n}곳을 모두 나만의 Savvy 지도에 저장`,
    saveBody: (name) => `인스타그램·SNS 링크를 iPhone에서 Savvy로 공유하면 지점을 확인해 내 지도에 저장할 수 있어 ${name}에서 내리자마자 바로 찾아갈 수 있습니다.`,
    moreHeading: "연결 노선 추천 역 가이드",
    allStationsLabel: (n) => `전체 ${n}개 역 맛집 가이드 보기 →`,
  },
};

export function LocalizedMetroStationView({
  slug,
  locale,
}: {
  slug: string;
  locale: LocalizedMetroLocale;
}) {
  const station = stationBySlug.get(slug);
  if (!station) notFound();

  const root = metroRootForLocale(locale);
  const ui = STATION_UI[locale];
  const shanghai = station.city === "shanghai";
  const shortName = localizedStationShortName(station, locale);
  const fullName = localizedStationName(station, locale);
  const heading =
    locale === "zh-Hans"
      ? toZhHans(guideHeading(station))
      : locale === "ja"
        ? `${shortName} グルメガイド（${shanghai ? "上海地下鉄" : "台北MRT"}）`
        : `${shortName} 맛집 가이드 (${shanghai ? "상하이 지하철" : "타이베이 MRT"})`;
  const intro = buildLocalizedStationIntro(station, locale);
  const lineBadges = stationLineBadges(station);
  const lineNeighbors = stationPrevNextByLine(station, allStations);
  const moreStations = relatedStations(station, allStations, 6);
  const faqs = buildLocalizedStationFaqs(station, locale);
  const directAnswer = getDirectAnswer("metro", station.slug, locale);
  const schemaFaqs =
    directAnswer && faqs.length > 0 && !faqs.some((item) => item.question === directAnswer.heading)
      ? [{ question: directAnswer.heading, answer: directAnswer.answer }, ...faqs]
      : faqs;

  const { label: exitSummaryZh } = extractStationExits(station, 3);
  const exitSummary = formatExitsForLocale(exitSummaryZh, locale);
  const { rangeLabel: priceSummaryZh } = extractPriceRange(station);
  const priceSummary = formatPriceForLocale(priceSummaryZh, station.city, locale);

  const shopViews = station.shops.map((shop, index) => {
    const matchedSocial = findSocialPlaceForMetroShop(station.city, {
      name: shop.name,
      address: shop.address,
    });
    const displayName =
      locale === "zh-Hans"
        ? toZhHans(shop.name ?? "店家")
        : enShopDisplayName(shop, matchedSocial?.localized_names?.en);
    const consensusDishesEn = (matchedSocial?.unbiased_consensus?.must_order ?? [])
      .slice(0, 3)
      .map((d) => d.en)
      .filter(Boolean);
    const localDish = sanitizeDishForDescription(shop.dish) || shop.dish?.trim() || "";
    const dishPrimary =
      locale === "zh-Hans"
        ? toZhHans(localDish)
        : consensusDishesEn.length > 0
          ? consensusDishesEn.join(" · ")
          : localDish;
    const price = formatPriceForLocale(shop.price, station.city, locale);
    const exit = formatShopExitForLocale(shop.exit_walk, station.city, guideStationName(station), locale);
    const hours = formatHoursForLocale(shop.hours, locale);
    const photo = shopPhoto(station, shop);
    const map = shopMapLink(station, shop);
    const anchor = shopAnchor(shop, index);
    return {
      shop,
      index,
      anchor,
      displayName,
      dishPrimary,
      localDish,
      hasDistinctLocalDish: locale !== "zh-Hans" && consensusDishesEn.length > 0 && Boolean(localDish) && localDish !== dishPrimary,
      price,
      exit,
      hours,
      photo,
      mapHref: map.href,
      mapLabel: ui.mapLabel(shanghai),
      matchedSocial,
    };
  });

  const canonical = `${SITE_ORIGIN}${root}/${station.slug}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${canonical}#article`,
        headline: heading,
        description: buildLocalizedStationDescription(station, locale),
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: locale,
        datePublished: station.date,
        dateModified: guideUpdatedAt(station),
        author: {
          "@type": "Person",
          "@id": `${SITE_ORIGIN}/about#editor-jhin`,
          name: "Jhin (Savvy Editorial)",
          url: `${SITE_ORIGIN}/about`,
        },
        publisher: {
          "@type": "Organization",
          "@id": `${SITE_ORIGIN}/#organization`,
          name: "Savvy",
          url: SITE_ORIGIN,
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: ui.breadcrumbIndex, item: `${SITE_ORIGIN}${root}` },
          { "@type": "ListItem", position: 3, name: fullName, item: canonical },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${canonical}#faq`,
        url: canonical,
        inLanguage: locale,
        mainEntity: schemaFaqs.map(({ question, answer }) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
  };

  const trackAccent =
    lineBadges.length > 1
      ? `linear-gradient(90deg, ${lineBadges.map((b) => b.color).join(", ")})`
      : lineBadges[0]?.color ?? "var(--sakura-ink, #1e1d1b)";

  const langNav = [
    { code: "zh-Hant", href: `/metro/${station.slug}`, label: "繁體中文" },
    { code: "zh-Hans", href: `/zh-cn/metro/${station.slug}`, label: "简体中文" },
    { code: "en", href: `/en/metro/${station.slug}`, label: "English" },
    { code: "ja", href: `/ja/metro/${station.slug}`, label: "日本語" },
    { code: "ko", href: `/ko/metro/${station.slug}`, label: "한국어" },
  ].filter((item) => item.code !== locale);

  const featured = shopViews.find(view => view.photo);
  return (
    <main className="guide-shell metro-food metro-detail detail-station" lang={locale}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />

      <div className="metro-detail-topbar">
        <a className="guide-back" href={root}>
          {ui.backLabel}
        </a>
        <nav className="food-breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Savvy</a>
          <span aria-hidden="true">/</span>
          <a href={root}>{ui.breadcrumbIndex}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{shortName}</span>
          {langNav.map((item) => (
            <span key={item.code}>
              {" · "}
              <a
                href={item.href}
                hrefLang={item.code === "zh-Hans" && !shanghai ? undefined : item.code}
                lang={item.code}
              >
                {item.label}
              </a>
            </span>
          ))}
        </nav>
      </div>

      <header
        className="guide-header metro-detail-header"
        style={{ "--metro-track": trackAccent } as CSSProperties}
      >
        <div className="detail-intro">
        <h1 className="guide-title"><ReaderTitle title={heading} /></h1>
        <p className="guide-lead food-intro">{intro}</p>

        <div className="food-meta-chips">
          <span className="food-meta-chip">{ui.cityName(shanghai)}</span>
          {lineBadges.map((badge) => {
            const locLine = localizedLineLabel(badge.code, badge.name, badge.nameEn, locale);
            return (
              <span key={badge.code} className="metro-line-badge">
                <span
                  className="metro-line-badge-dot"
                  style={{ backgroundColor: badge.color }}
                  aria-hidden="true"
                />
                {locLine.name}
              </span>
            );
          })}
          <span className="food-meta-chip">{ui.spotsBadge(station.shops.length)}</span>
          {exitSummary && <span className="food-meta-chip">{ui.exitsBadge(exitSummary)}</span>}
          {priceSummary && <span className="food-meta-chip">{ui.pricesBadge(priceSummary)}</span>}
        </div>

        <div className="metro-detail-meta-bar">
          <p className="guide-small">
            {ui.byline} · {ui.updated}{" "}
            <time dateTime={guideUpdatedAt(station)}>{guideUpdatedAt(station)}</time>
          </p>
          <p className="guide-small">{FOOD_DISCLAIMER_BY_LANG[locale]}</p>
        </div>
        </div>
        {featured?.photo && (
          <figure className="detail-cover">
            <img src={featured.photo} alt={featured.displayName} width="800" height="600" />
            <figcaption>{featured.displayName} · {locale === "ja" ? "イメージ" : locale === "ko" ? "예시 이미지" : "料理示意图"}</figcaption>
          </figure>
        )}
      </header>

      {directAnswer && <DirectAnswerBlock entry={directAnswer} />}

      {shopViews.length > 0 && (
        <section
          className="food-comparison guide-section food-quick-index"
          aria-labelledby="loc-food-comparison-heading"
        >
          <h2 id="loc-food-comparison-heading">{ui.tableHeading(station.shops.length)}</h2>
          <div className="guide-table-scroll" role="region" tabIndex={0}>
            <table className="food-comparison-table">
              <thead>
                <tr>
                  <th scope="col">{ui.colSpot}</th>
                  <th scope="col">{ui.colDish}</th>
                  <th scope="col">{ui.colPrice}</th>
                  <th scope="col">{ui.colExit}</th>
                  <th scope="col">{ui.colHours}</th>
                </tr>
              </thead>
              <tbody>
                {shopViews.map((view) => (
                  <tr key={view.anchor}>
                    <th scope="row">
                      <a href={`#${view.anchor}`}>{view.displayName}</a>
                    </th>
                    <td>{view.dishPrimary || "—"}</td>
                    <td>{view.price || "—"}</td>
                    <td>{view.exit || "—"}</td>
                    <td>{view.hours || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="guide-grid food-shops">
        {shopViews.slice(0, 2).map((view) => (
          <article
            className={view.photo ? "guide-card" : "guide-card nophoto"}
            id={view.anchor}
            tabIndex={-1}
            key={view.shop.key ?? view.index}
          >
            {view.photo ? (
              <figure className="food-shop-photo">
                <img
                  src={view.photo}
                  alt={view.displayName}
                  width={800}
                  height={600}
                  loading={view.index === 0 ? "eager" : "lazy"}
                />
                <figcaption>{view.displayName}</figcaption>
              </figure>
            ) : (
              <div className="food-nophoto-header">
                <span className="food-shop-num">{String(view.index + 1).padStart(2, "0")}</span>
                {view.exit && <span className="food-exit-pill">{view.exit}</span>}
              </div>
            )}
            <h2>{view.displayName}</h2>
            <dl>
              {view.dishPrimary && (
                <div className="food-row">
                  <dt>{ui.dtDish}</dt>
                  <dd>{view.dishPrimary}</dd>
                </div>
              )}
              {view.hasDistinctLocalDish && (
                <div className="food-row">
                  <dt>{ui.dtLocalDish}</dt>
                  <dd>{view.localDish}</dd>
                </div>
              )}
              {view.price && (
                <div className="food-row">
                  <dt>{ui.dtPrice(shanghai)}</dt>
                  <dd>{view.price}</dd>
                </div>
              )}
              {view.exit && (
                <div className="food-row">
                  <dt>{ui.dtExit}</dt>
                  <dd>{view.exit}</dd>
                </div>
              )}
              {view.hours && (
                <div className="food-row">
                  <dt>{ui.dtHours}</dt>
                  <dd>{view.hours}</dd>
                </div>
              )}
              {view.shop.address && (
                <div className="food-row">
                  <dt>{ui.dtAddress}</dt>
                  <dd>{view.shop.address}</dd>
                </div>
              )}
            </dl>
            <div className="food-map-actions">
              <a
                className="food-map-link"
                href={view.mapHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                {view.mapLabel} ↗
              </a>
              {view.matchedSocial?.savvy_place_id && (
                <a className="food-search-link" href={`/place/${view.matchedSocial.savvy_place_id}`}>
                  {ui.reviewsLink}
                </a>
              )}
            </div>
            {view.matchedSocial && (
              <UnbiasedConsensus
                savvyPlaceId={view.matchedSocial.savvy_place_id}
                regionJurisdiction={view.matchedSocial.region_jurisdiction}
                consensus={view.matchedSocial.unbiased_consensus}
                links={view.matchedSocial.links}
                lang={locale}
                compact
              />
            )}
          </article>
        ))}
      </div>

      <BookingCta
        surface="metro"
        slug={slug}
        locale={locale}
        variant="pill"
        title={ui.ctaTitle(shanghai)}
      />

      {shopViews.length > 2 && (
        <div className="guide-grid food-shops">
          {shopViews.slice(2).map((view) => (
            <article
              className={view.photo ? "guide-card" : "guide-card nophoto"}
              id={view.anchor}
              tabIndex={-1}
              key={view.shop.key ?? view.index}
            >
              {view.photo ? (
                <figure className="food-shop-photo">
                  <img
                    src={view.photo}
                    alt={view.displayName}
                    width={800}
                    height={600}
                    loading="lazy"
                  />
                  <figcaption>{view.displayName}</figcaption>
                </figure>
              ) : (
                <div className="food-nophoto-header">
                  <span className="food-shop-num">{String(view.index + 1).padStart(2, "0")}</span>
                  {view.exit && <span className="food-exit-pill">{view.exit}</span>}
                </div>
              )}
              <h2>{view.displayName}</h2>
              <dl>
                {view.dishPrimary && (
                  <div className="food-row">
                    <dt>{ui.dtDish}</dt>
                    <dd>{view.dishPrimary}</dd>
                  </div>
                )}
                {view.hasDistinctLocalDish && (
                  <div className="food-row">
                    <dt>{ui.dtLocalDish}</dt>
                    <dd>{view.localDish}</dd>
                  </div>
                )}
                {view.price && (
                  <div className="food-row">
                    <dt>{ui.dtPrice(shanghai)}</dt>
                    <dd>{view.price}</dd>
                  </div>
                )}
                {view.exit && (
                  <div className="food-row">
                    <dt>{ui.dtExit}</dt>
                    <dd>{view.exit}</dd>
                  </div>
                )}
                {view.hours && (
                  <div className="food-row">
                    <dt>{ui.dtHours}</dt>
                    <dd>{view.hours}</dd>
                  </div>
                )}
                {view.shop.address && (
                  <div className="food-row">
                    <dt>{ui.dtAddress}</dt>
                    <dd>{view.shop.address}</dd>
                  </div>
                )}
              </dl>
              <div className="food-map-actions">
                <a
                  className="food-map-link"
                  href={view.mapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {view.mapLabel} ↗
                </a>
                {view.matchedSocial?.savvy_place_id && (
                  <a className="food-search-link" href={`/place/${view.matchedSocial.savvy_place_id}`}>
                    {ui.reviewsLink}
                  </a>
                )}
              </div>
              {view.matchedSocial && (
                <UnbiasedConsensus
                  savvyPlaceId={view.matchedSocial.savvy_place_id}
                  regionJurisdiction={view.matchedSocial.region_jurisdiction}
                  consensus={view.matchedSocial.unbiased_consensus}
                  links={view.matchedSocial.links}
                  lang={locale}
                  compact
                />
              )}
            </article>
          ))}
        </div>
      )}

      {shanghai && (
        <ShanghaiPlanningHub
          currentPath={`${metroRootForLocale(locale)}/${station.slug}`}
          currentSlug={station.slug}
          locale={locale}
          compact
        />
      )}

      {lineNeighbors.length > 0 && (
        <nav className="food-before-going guide-related" aria-label={ui.prevNextHeading}>
          <h2>{ui.prevNextHeading}</h2>
          {lineNeighbors.map(({ line, prev, next }) => {
            const locLine = localizedLineLabel(line.code, line.name, line.nameEn, locale);
            return (
              <div key={line.code} className="food-related-links">
                <span className="metro-line-badge">
                  <span
                    className="metro-line-badge-dot"
                    style={{ backgroundColor: line.color }}
                    aria-hidden="true"
                  />
                  {locLine.name}
                </span>
                {prev && (
                  <a href={`${root}/${prev.slug}`}>
                    ← {localizedStationShortName(prev, locale)}
                  </a>
                )}
                <span className="food-meta-chip" aria-current="page">
                  {shortName}
                </span>
                {next && (
                  <a href={`${root}/${next.slug}`}>
                    {localizedStationShortName(next, locale)} →
                  </a>
                )}
              </div>
            );
          })}
        </nav>
      )}

      {faqs.length > 0 && (
        <section className="guide-section food-faq" id="faq">
          <h2>{ui.faqHeading(shortName)}</h2>
          {faqs.map(({ question, answer }) => (
            <div className="food-faq-item" key={question}>
              <h3>{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </section>
      )}

      <section className="food-plan">
        <h2>{ui.saveHeading(station.shops.length)}</h2>
        <p>{ui.saveBody(shortName)}</p>
        <div className="food-map-actions">
          <a
            className="guide-button"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            target="_blank"
            rel="noopener noreferrer"
          >
            {getAppCtaCopy(locale).storePrimaryLabel} ↗
          </a>
          <TestList city={station.city} guideSlug={station.slug} lang={locale} />
        </div>
        <p className="guide-small">{getAppCtaCopy(locale).storeSubnote}</p>
      </section>

      {moreStations.length > 0 && (
        <nav className="food-before-going guide-related" aria-label={ui.moreHeading}>
          <h2>{ui.moreHeading}</h2>
          <div className="food-related-links">
            {moreStations.map((other) => (
              <a key={other.slug} href={`${root}/${other.slug}`}>
                {localizedStationShortName(other, locale)} →
              </a>
            ))}
            <a href={root}>{ui.allStationsLabel(allStations.length)}</a>
          </div>
        </nav>
      )}
    </main>
  );
}
