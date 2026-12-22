import type { Metadata } from "next";
import { getCuratedHomeData, type CuratedHomeData } from "../../lib/home-curated";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { buildOrganizationNode, ORG_SAME_AS, PRODUCT_TERMS, SITE_ORIGIN } from "../../lib/site-content";
import {
  TESTFLIGHT_STATE,
  getAppCtaCopy,
} from "../../lib/release-state.mjs";
import {
  APP_STORE_URL,
  TESTFLIGHT_URL,
  getFeaturedBofuGuideLinks,
  hrefWithLang,
  localePathPrefix,
  type SiteLang,
} from "../site";
import { BilingualText, DocumentTitleSync } from "../SiteChrome";
import { cityLabel, foodCopy, stationLabel } from "./food-copy";
import "./explore-home.css";

export { ORG_SAME_AS };

// Preserve compatibility redirects for legacy homepage planner hashes
// (/#trips, /#new-trip, /#trip/<id>, /#collection, /#atlas, /#journey) straight into /explore?tab=planner,
// and route legacy /#app cleanly to the dedicated iOS App Showcase page (/app or /<locale>/app)
// across all 5 localized homepages.
export const LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT = `(() => {
  const LOCALE_BY_PATH = { "/zh-cn": "zh-Hans", "/en": "en", "/ja": "ja", "/ko": "ko" };
  const redirect = () => {
    const p = location.pathname;
    const pathLang = LOCALE_BY_PATH[p] || "";
    if (p !== "/" && !pathLang) return;
    const params = new URLSearchParams(location.search);
    if (params.get("screenshot") === "1") return;
    if (/^#app(?:[/?].*)?$/i.test(location.hash)) {
      const search = params.toString();
      const target = pathLang ? p + "/app" : "/app";
      location.replace(target + (search ? "?" + search : ""));
      return;
    }
    if (/^#(?:trips|new-trip|trip\\/[^?\\s]+|collection|atlas|journey)(?:\\?.*)?$/i.test(location.hash)) {
      if (pathLang && !params.has("lang")) params.set("lang", pathLang);
      params.set("tab", "planner");
      location.replace("/explore?" + params.toString() + location.hash);
    }
  };
  redirect();
  if (!window.__savvyLegacyHashBound) {
    window.__savvyLegacyHashBound = true;
    window.addEventListener("hashchange", redirect);
  }
})();`;

export const HOME_HREFLANG: Record<SiteLang | "x-default", string> = {
  "zh-Hant": `${SITE_ORIGIN}/`,
  "zh-Hans": `${SITE_ORIGIN}/zh-cn`,
  en: `${SITE_ORIGIN}/en`,
  ja: `${SITE_ORIGIN}/ja`,
  ko: `${SITE_ORIGIN}/ko`,
  "x-default": `${SITE_ORIGIN}/`,
};

export function homePathForLocale(locale: SiteLang): string {
  return locale === "zh-Hant" ? "/" : localePathPrefix(locale);
}

export function appPathForLocale(locale: SiteLang): string {
  return locale === "zh-Hant" ? "/app" : `${localePathPrefix(locale)}/app`;
}

export function metroPathForLocale(locale: SiteLang): string {
  return locale === "zh-Hant" ? "/metro" : `${localePathPrefix(locale)}/metro`;
}

export function travelRootForSiteLang(locale: SiteLang): string {
  return `${localePathPrefix(locale)}/travel`;
}

interface HomeLocaleMeta {
  title: string;
  description: string;
  ogLocale: string;
  imageAlt: string;
}

export const EXPLORE_HOME_META: Record<SiteLang, HomeLocaleMeta> = {
  "zh-Hant": {
    title: "Savvy · 無業配創作者美食地圖、捷運出口美食與 81 城旅行攻略",
    description:
      "探索 81 座城市、7,166+ 處零業配創作者核實好店，涵蓋台北捷運與上海地鐵 117 站出口美食、當季展覽節慶企劃與旅行攻略，並搭配 Savvy iOS 地點記憶 App 一鍵釘上地圖。",
    ogLocale: "zh_TW",
    imageAlt: "Savvy 無業配美食地圖與旅行攻略",
  },
  "zh-Hans": {
    title: "Savvy · 无广创作者美食地图、地铁出口美食与 81 城旅行攻略",
    description:
      "探索 81 座城市、7,166+ 处零广告创作者核实好店，涵盖台北捷运与上海地铁 117 站出口美食、当季展览节庆企划与旅行攻略，搭配 Savvy iOS 地点记忆 App 一键钉上地图。",
    ogLocale: "zh_CN",
    imageAlt: "Savvy 无广美食地图与旅行攻略",
  },
  en: {
    title: "Savvy · Ad-Free Creator Food Maps, Metro Exit Eats & 81-City Travel Guides",
    description:
      "Explore 7,166+ ad-free, multi-creator verified restaurants across 81 cities, 117 Taipei MRT & Shanghai Metro station food guides, and seasonal travel picks — paired with the Savvy iOS place-memory app.",
    ogLocale: "en_US",
    imageAlt: "Savvy Ad-Free Food Maps and Travel Guides",
  },
  ja: {
    title: "Savvy · PRなし81都市グルメ地図・台北/上海駅グルメ＆季節の旅ガイド",
    description:
      "81都市・7,166件以上のPRなしクリエイター推薦グルメ、台北MRT・上海地下鉄117駅の出口別グルメ、季節のイベント＆旅ガイドを収録。Savvy iOSアプリでそのまま地図に保存できます。",
    ogLocale: "ja_JP",
    imageAlt: "Savvy PRなしグルメ地図と旅ガイド",
  },
  ko: {
    title: "Savvy · 광고 없는 81개 도시 맛집 지도 · 역세권 맛집 & 시즌 여행 가이드",
    description:
      "81개 도시 7,166곳 이상의 광고 없는 크리에이터 검증 맛집, 타이베이 MRT·상하이 지하철 117역 출구별 맛집, 시즌 여행 가이드를 한곳에서 탐색하고 Savvy iOS 앱으로 지도에 저장하세요.",
    ogLocale: "ko_KR",
    imageAlt: "Savvy 광고 없는 맛집 지도 및 여행 가이드",
  },
};

export function getExploreHomeMetadata(locale: SiteLang = "zh-Hant"): Metadata {
  const copy = EXPLORE_HOME_META[locale];
  const path = homePathForLocale(locale);
  const canonicalUrl = `${SITE_ORIGIN}${path}?view=food`;
  const markdownUrl = path === "/" ? `${SITE_ORIGIN}/index.md` : `${SITE_ORIGIN}${path}.md`;

  return {
    title: copy.title,
    description: copy.description,
    keywords: [...PRODUCT_TERMS],
    alternates: {
      canonical: canonicalUrl,
      types: {
        "text/markdown": markdownUrl,
      },
      languages: Object.fromEntries(Object.entries(HOME_HREFLANG).map(([lang, href]) => [lang, href+"?view=food"])),
    },
    openGraph: {
      title: copy.title,
      description: copy.description,
      url: canonicalUrl,
      siteName: "Savvy",
      locale: copy.ogLocale,
      type: "website",
      images: [
        {
          url: "/assets/savvy-share-monochrome.png",
          width: 1200,
          height: 630,
          alt: copy.imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
      images: ["/assets/savvy-share-monochrome.png"],
    },
  };
}

export function buildExploreHomeSchema(locale: SiteLang, data: CuratedHomeData) {
  const copy = EXPLORE_HOME_META[locale];
  const path = homePathForLocale(locale);
  const pageUrl = `${SITE_ORIGIN}${path}?view=food`;
  const orgId = `${SITE_ORIGIN}/#organization`;
  const allCities = [...data.flagshipCities, ...data.moreCities];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_ORIGIN}/#website`,
        name: "Savvy",
        url: `${SITE_ORIGIN}/`,
        inLanguage: locale,
        publisher: { "@id": orgId },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_ORIGIN}/explore?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      buildOrganizationNode(),
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        name: copy.title,
        description: copy.description,
        url: pageUrl,
        inLanguage: locale,
        isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
        mentions: {
          "@type": "SoftwareApplication",
          "@id": `${SITE_ORIGIN}/app#app`,
          name: "Savvy",
          url: `${SITE_ORIGIN}/app`,
        },
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl}#featured-cities`,
        name: foodCopy[locale].popular,
        itemListElement: allCities.map((city, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: cityLabel(city, locale),
          url: `${SITE_ORIGIN}${hrefWithLang(city.href, locale)}`,
        })),
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl}#featured-stations`,
        name: foodCopy[locale].metro,
        itemListElement: data.metroPicks.map((station, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: stationLabel(station.slug, locale, station.nameEn),
          url: `${SITE_ORIGIN}${station.href}`,
        })),
      },
    ],
  };
}

const SEARCH_PLACEHOLDER: Record<SiteLang, string> = {
  "zh-Hant": "搜尋城市、餐廳、捷運站或必點料理（例：永康牛肉麵、靜安寺）",
  "zh-Hans": "搜索城市、餐厅、地铁站或必点料理（例：永康牛肉面、静安寺）",
  en: "Search city, restaurant, MRT station, or dish (e.g. Yongkang, Jing'an)",
  ja: "都市・お店・駅名・料理で検索（例：永康牛肉麺、静安寺）",
  ko: "도시, 맛집, 지하철역, 메뉴 검색 (예: 융캉 우육면, 징안쓰)",
};

const SEARCH_ARIA: Record<SiteLang, string> = {
  "zh-Hant": "搜尋 Savvy 美食與城市攻略",
  "zh-Hans": "搜索 Savvy 美食与城市攻略",
  en: "Search Savvy food places and city guides",
  ja: "Savvy のグルメ・都市ガイドを検索",
  ko: "Savvy 맛집 및 도시 가이드 검색",
};

function renderLabel(
  locale: SiteLang,
  dynamicClient: boolean,
  copy: { zh: string; zhHans: string; en: string; ja: string; ko: string },
) {
  if (dynamicClient) {
    return <BilingualText {...copy} />;
  }
  switch (locale) {
    case "zh-Hans":
      return copy.zhHans;
    case "en":
      return copy.en;
    case "ja":
      return copy.ja;
    case "ko":
      return copy.ko;
    default:
      return copy.zh;
  }
}

export function ExploreHomeView({ locale = "zh-Hant" }: { locale?: SiteLang }) {
  const data = getCuratedHomeData(locale);
  const schema = buildExploreHomeSchema(locale, data);
  const dynamic = locale === "zh-Hant";
  const travelRoot = travelRootForSiteLang(locale);
  const metroRoot = metroPathForLocale(locale);
  const appRoot = appPathForLocale(locale);
  const exploreHref = locale === "zh-Hant" ? "/explore" : `/explore?lang=${locale}`;
  const plannerHref =
    locale === "zh-Hant" ? "/explore?tab=planner" : `/explore?tab=planner&lang=${locale}`;
  const totalMetroStations = data.stats.taipeiMetroCount + data.stats.shanghaiMetroCount;

  return (
    <main className="guide-shell eh-page" id="main-content">
      <script
        dangerouslySetInnerHTML={{ __html: LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      {dynamic && (
        <DocumentTitleSync
          zh={EXPLORE_HOME_META["zh-Hant"].title}
          zhHans={EXPLORE_HOME_META["zh-Hans"].title}
          en={EXPLORE_HOME_META.en.title}
          ja={EXPLORE_HOME_META.ja.title}
          ko={EXPLORE_HOME_META.ko.title}
        />
      )}

      {/* 1. Clean Editorial Hero + Native GET Search Form */}
      <section className="eh-hero" aria-labelledby="eh-hero-heading">
        <div className="eh-hero-inner">
          <p className="eh-eyebrow">
            <span className="eh-eyebrow-dot" aria-hidden="true" />
            {renderLabel(locale, dynamic, {
              zh: `零業配創作者口碑 · ${data.stats.totalCities} 座城市 · ${data.stats.totalPlaces.toLocaleString()}+ 核實好店`,
              zhHans: `零广创作者口碑 · ${data.stats.totalCities} 座城市 · ${data.stats.totalPlaces.toLocaleString()}+ 核实好店`,
              en: `Zero paid ads · ${data.stats.totalCities} cities · ${data.stats.totalPlaces.toLocaleString()}+ verified spots`,
              ja: `PRなし実地口碑 · ${data.stats.totalCities}都市 · ${data.stats.totalPlaces.toLocaleString()}+ 厳選スポット`,
              ko: `광고 없는 실사 검증 · ${data.stats.totalCities}개 도시 · ${data.stats.totalPlaces.toLocaleString()}+ 맛집`,
            })}
          </p>

          <h1 id="eh-hero-heading" className="eh-hero-title">
            {renderLabel(locale, dynamic, {
              zh: `探索 ${data.stats.totalCities} 座城市的無業配美食與旅行攻略`,
              zhHans: `探索 ${data.stats.totalCities} 座城市的无广美食与旅行攻略`,
              en: `Explore ad-free food maps & guides across ${data.stats.totalCities} cities`,
              ja: `${data.stats.totalCities}都市のPRなしグルメ地図と旅ガイド`,
              ko: `${data.stats.totalCities}개 도시의 광고 없는 맛집 지도와 여행 가이드`,
            })}
          </h1>

          <p className="eh-hero-sub">
            {renderLabel(locale, dynamic, {
              zh: `整合 ${data.stats.totalVerifiedLinks.toLocaleString()} 則跨平台創作者真實出處、${totalMetroStations} 站台北與上海捷運出口美食，以及即時更新的當季展覽與節慶攻略。`,
              zhHans: `整合 ${data.stats.totalVerifiedLinks.toLocaleString()} 条跨平台创作者真实出处、${totalMetroStations} 站台北与上海地铁出口美食，以及实时更新的当季展览与节庆攻略。`,
              en: `Built from ${data.stats.totalVerifiedLinks.toLocaleString()} verified creator sources, ${totalMetroStations} Taipei & Shanghai metro exit guides, and daily-synced seasonal travel guides.`,
              ja: `${data.stats.totalVerifiedLinks.toLocaleString()}件の検証済みクリエイター投稿、台北MRT・上海地下鉄${totalMetroStations}駅の出口別グルメ、季節の最新ガイドをまとめて探せます。`,
              ko: `${data.stats.totalVerifiedLinks.toLocaleString()}건의 검증된 크리에이터 출처, 타이베이·상하이 지하철 ${totalMetroStations}역 출구 맛집, 시즌 여행 가이드를 한곳에서 탐색하세요.`,
            })}
          </p>

          <form
            action="/explore"
            method="GET"
            className="eh-search-form"
            role="search"
            aria-label={SEARCH_ARIA[locale]}
          >
            {locale !== "zh-Hant" && <input type="hidden" name="lang" value={locale} />}
            <input
              type="search"
              name="q"
              className="eh-search-input"
              placeholder={SEARCH_PLACEHOLDER[locale]}
              aria-label={SEARCH_ARIA[locale]}
              autoComplete="off"
            />
            <button type="submit" className="eh-search-submit">
              {renderLabel(locale, dynamic, {
                zh: "搜尋好店",
                zhHans: "搜索好店",
                en: "Search",
                ja: "検索する",
                ko: "검색",
              })}
            </button>
          </form>

          <nav className="eh-quick-pills" aria-label="Quick explore links">
            <a className="eh-pill" href={exploreHref}>
              <span>
                {renderLabel(locale, dynamic, {
                  zh: "探索地圖",
                  zhHans: "探索地图",
                  en: "Explore Map",
                  ja: "探索マップ",
                  ko: "탐색 지도",
                })}
              </span>
              <span className="eh-pill-count">{data.stats.totalCities}</span>
            </a>
            <a className="eh-pill" href={travelRoot}>
              <span>
                {renderLabel(locale, dynamic, {
                  zh: "旅行攻略",
                  zhHans: "旅行攻略",
                  en: "Travel Guides",
                  ja: "旅ガイド",
                  ko: "여행 가이드",
                })}
              </span>
              <span className="eh-pill-count">{data.stats.totalTravelGuides}</span>
            </a>
            <a className="eh-pill" href={metroRoot}>
              <span>
                {renderLabel(locale, dynamic, {
                  zh: "捷運美食",
                  zhHans: "地铁美食",
                  en: "Metro Food",
                  ja: "駅グルメ",
                  ko: "역 맛집",
                })}
              </span>
              <span className="eh-pill-count">{totalMetroStations}</span>
            </a>
            <a className="eh-pill" href={appRoot}>
              <span>
                {renderLabel(locale, dynamic, {
                  zh: "Savvy iOS App",
                  zhHans: "Savvy iOS App",
                  en: "Savvy iOS App",
                  ja: "Savvy iOS アプリ",
                  ko: "Savvy iOS 앱",
                })}
              </span>
            </a>
          </nav>
        </div>
      </section>

      {/* 2. Auto-Driven Seasonal Events & High-EPC Featured Travel Guides */}
      <section className="eh-section eh-seasonal" aria-labelledby="eh-seasonal-heading">
        <div className="eh-section-head">
          <div>
            <h2 id="eh-seasonal-heading" className="eh-section-title">
              {renderLabel(locale, dynamic, {
                zh: "當季活動與企劃精選",
                zhHans: "当季活动与企划精选",
                en: "Seasonal Events & Featured Guides",
                ja: "季節イベント＆注目ガイド",
                ko: "시즌 이벤트 & 추천 가이드",
              })}
            </h2>
            <p className="eh-section-sub">
              {renderLabel(locale, dynamic, {
                zh: "依展覽、跨年春節與冬季企劃自動排序，同步最新旅遊票券、住宿與步行路線。",
                zhHans: "按展览、跨年春节与冬季企划自动排序，同步最新旅游票券、住宿与步行路线。",
                en: "Automatically ranked from live seasonal events, exhibitions, winter & holiday guides.",
                ja: "季節イベント・展示・冬旅の最新ガイドから自動ピックアップして更新します。",
                ko: "전시·연말·겨울 시즌 가이드와 도보 코스를 최신순과 시즌 우선순위로 자동 선별합니다.",
              })}
            </p>
          </div>
          <a className="eh-section-link" href={travelRoot}>
            {renderLabel(locale, dynamic, {
              zh: "查看全部旅行攻略 →",
              zhHans: "查看全部旅行攻略 →",
              en: "All travel guides →",
              ja: "すべての旅ガイド →",
              ko: "전체 여행 가이드 →",
            })}
          </a>
        </div>

        <div className="eh-seasonal-strip">
          {data.seasonalGuides.map((guide, index) => (
            <a key={guide.slug} className="eh-guide-card" href={guide.href}>
              <div className="eh-guide-media">
                {guide.cover.kind === "photo" ? (
                  <img
                    src={guide.cover.src}
                    alt={locale === "en" && guide.cover.altEn ? guide.cover.altEn : guide.cover.alt}
                    width={guide.cover.width}
                    height={guide.cover.height}
                    loading={index < 2 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? "high" : undefined}
                    decoding="async"
                    style={
                      guide.cover.objectPosition
                        ? { objectPosition: guide.cover.objectPosition }
                        : undefined
                    }
                  />
                ) : (
                  <div className="eh-guide-plate">
                    <span className="eh-guide-plate-code">{guide.cover.code}</span>
                    <span className="eh-guide-plate-sub">
                      {locale === "en" && guide.cover.subtitleEn
                        ? guide.cover.subtitleEn
                        : guide.cover.subtitle}
                    </span>
                  </div>
                )}
              </div>
              <div className="eh-guide-body">
                <div className="eh-guide-meta">
                  <span className="eh-guide-badge">
                    {guide.badge}
                    {guide.isFallbackEn ? " · EN" : ""}
                  </span>
                  <span>
                    {guide.city} · {guide.date}
                  </span>
                </div>
                <h3 className="eh-guide-title">{guide.title}</h3>
                <p className="eh-guide-desc">{guide.description}</p>
              </div>
            </a>
          ))}
        </div>

        <nav className="eh-locale-bar" aria-label="Travel guides by language">
          <span className="eh-locale-label">
            {renderLabel(locale, dynamic, {
              zh: "多語系攻略：",
              zhHans: "多语言攻略：",
              en: "Travel hubs:",
              ja: "言語別ガイド：",
              ko: "언어별 가이드:",
            })}
          </span>
          <a className="eh-locale-chip" href="/zh-tw/travel" lang="zh-Hant">
            繁體中文
          </a>
          <a className="eh-locale-chip" href="/zh-cn/travel" lang="zh-Hans">
            简体中文
          </a>
          <a className="eh-locale-chip" href="/en/travel" lang="en">
            English
          </a>
          <a className="eh-locale-chip" href="/ja/travel" lang="ja">
            日本語
          </a>
          <a className="eh-locale-chip" href="/ko/travel" lang="ko">
            한국어
          </a>
        </nav>
      </section>

      {/* 3. Featured Cities Grid */}
      <section className="eh-section eh-cities" aria-labelledby="eh-cities-heading">
        <div className="eh-section-head">
          <div>
            <h2 id="eh-cities-heading" className="eh-section-title">
              {renderLabel(locale, dynamic, {
                zh: "熱門美食城市",
                zhHans: "热门美食城市",
                en: "Featured Food Cities",
                ja: "注目のグルメ都市",
                ko: "인기 맛집 도시",
              })}
            </h2>
            <p className="eh-section-sub">
              {renderLabel(locale, dynamic, {
                zh: "從台北、上海、東京到首爾，每座城市都已過濾疑似業配並附原創作者出處。",
                zhHans: "从台北、上海、东京到首尔，每座城市都已过滤疑似广告并附原创作者出处。",
                en: "From Taipei and Shanghai to Tokyo and Seoul — every city hub filters out paid promos.",
                ja: "台北・上海・東京・ソウルまで、広告投稿を除いた実地レビューを都市別に整理。",
                ko: "타이베이·상하이·도쿄·서울까지 협찬을 걸러낸 실제 크리에이터 추천을 도시별로 확인하세요.",
              })}
            </p>
          </div>
          <a className="eh-section-link" href={exploreHref}>
            {renderLabel(locale, dynamic, {
              zh: `瀏覽全部 ${data.stats.totalCities} 座城市 →`,
              zhHans: `浏览全部 ${data.stats.totalCities} 座城市 →`,
              en: `Explore all ${data.stats.totalCities} cities →`,
              ja: `全 ${data.stats.totalCities} 都市を見る →`,
              ko: `전체 ${data.stats.totalCities}개 도시 보기 →`,
            })}
          </a>
        </div>

        <div className="eh-cities-flagship">
          {data.flagshipCities.map((city) => (
            <a key={city.id} className="eh-city-photo-card" href={hrefWithLang(city.href, locale)}>
              {city.artwork && (
                <div className="eh-city-photo-wrap">
                  <img
                    src={city.artwork.src}
                    alt={locale === "en" ? city.artwork.altEn : city.artwork.altZh}
                    width={640}
                    height={480}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              )}
              <div className="eh-city-photo-meta">
                <span className="eh-city-name">
                  {renderLabel(locale, dynamic, {
                    zh: city.labelZh,
                    zhHans: city.labelZhHans,
                    en: city.labelEn,
                    ja: `${city.labelZh} · ${city.labelEn}`,
                    ko: city.labelEn,
                  })}
                </span>
                <span className="eh-city-count">
                  {city.count.toLocaleString()}{" "}
                  {renderLabel(locale, dynamic, {
                    zh: "處",
                    zhHans: "处",
                    en: "spots",
                    ja: "件",
                    ko: "곳",
                  })}
                </span>
              </div>
            </a>
          ))}
        </div>

        <div className="eh-cities-more">
          {data.moreCities.map((city) => (
            <a key={city.id} className="eh-city-tile" href={hrefWithLang(city.href, locale)}>
              <span>
                {renderLabel(locale, dynamic, {
                  zh: `${city.labelZh} · ${city.labelEn}`,
                  zhHans: `${city.labelZhHans} · ${city.labelEn}`,
                  en: city.labelEn,
                  ja: `${city.labelZh} (${city.labelEn})`,
                  ko: city.labelEn,
                })}
              </span>
              <span className="eh-city-count">{city.count.toLocaleString()}</span>
            </a>
          ))}
        </div>
      </section>

      {/* 4. Taipei & Shanghai Metro Exit Food Picks */}
      <section className="eh-section eh-metro" aria-labelledby="eh-metro-heading">
        <div className="eh-section-head">
          <div>
            <h2 id="eh-metro-heading" className="eh-section-title">
              {renderLabel(locale, dynamic, {
                zh: "台北捷運・上海地鐵出口美食",
                zhHans: "台北捷运・上海地铁出口美食",
                en: "Taipei MRT & Shanghai Metro Exit Food",
                ja: "台北MRT・上海地下鉄 出口グルメ",
                ko: "타이베이 MRT · 상하이 지하철 출구 맛집",
              })}
            </h2>
            <p className="eh-section-sub">
              {renderLabel(locale, dynamic, {
                zh: `收錄台北 ${data.stats.taipeiMetroCount} 站與上海 ${data.stats.shanghaiMetroCount} 站出口步行餐廳、招牌菜色與參考價格。`,
                zhHans: `收录台北 ${data.stats.taipeiMetroCount} 站与上海 ${data.stats.shanghaiMetroCount} 站出口步行餐厅、招牌菜色与参考价格。`,
                en: `${data.stats.taipeiMetroCount} Taipei MRT and ${data.stats.shanghaiMetroCount} Shanghai Metro stations with exit walk cues and local dishes.`,
                ja: `台北MRT ${data.stats.taipeiMetroCount}駅・上海地下鉄 ${data.stats.shanghaiMetroCount}駅の出口徒歩圏グルメと看板メニューを網羅。`,
                ko: `타이베이 MRT ${data.stats.taipeiMetroCount}역과 상하이 지하철 ${data.stats.shanghaiMetroCount}역 출구 도보 맛집과 대표 메뉴를 정리했습니다.`,
              })}
            </p>
          </div>
          <a className="eh-section-link" href={metroRoot}>
            {renderLabel(locale, dynamic, {
              zh: `全部 ${totalMetroStations} 站捷運美食 →`,
              zhHans: `全部 ${totalMetroStations} 站地铁美食 →`,
              en: `All ${totalMetroStations} metro stations →`,
              ja: `全 ${totalMetroStations} 駅グルメを見る →`,
              ko: `전체 ${totalMetroStations}개 역 보기 →`,
            })}
          </a>
        </div>

        <div className="eh-metro-grid">
          {data.metroPicks.map((station) => (
            <a key={station.slug} className="eh-metro-card" href={station.href}>
              <div className="eh-metro-thumb">
                <img
                  src={station.photo}
                  alt={
                    locale === "en"
                      ? `${station.nameEn} Station local food`
                      : `${station.nameZh}美食`
                  }
                  width={640}
                  height={400}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="eh-metro-body">
                <div className="eh-metro-line-row">
                  <span className="eh-metro-badge">
                    <span
                      className="eh-metro-dot"
                      style={{ backgroundColor: station.lineColor }}
                      aria-hidden="true"
                    />
                    {station.city === "shanghai" ? "SH" : station.lineCode}
                  </span>
                  <span>
                    {station.shopCount}{" "}
                    {renderLabel(locale, dynamic, {
                      zh: "家",
                      zhHans: "家",
                      en: "spots",
                      ja: "軒",
                      ko: "곳",
                    })}
                  </span>
                </div>
                <h3 className="eh-metro-name">
                  {renderLabel(locale, dynamic, {
                    zh: station.nameZh,
                    zhHans: station.nameZhHans,
                    en: station.nameEn,
                    ja: `${station.nameZh} (${station.nameEn})`,
                    ko: station.nameEn,
                  })}
                </h3>
                {(station.exitHintZh || station.exitHintEn) && (
                  <p className="eh-metro-exit">
                    {renderLabel(locale, dynamic, {
                      zh: station.exitHintZh,
                      zhHans: station.exitHintZh,
                      en: station.exitHintEn || station.exitHintZh,
                      ja: station.exitHintEn || station.exitHintZh,
                      ko: station.exitHintEn || station.exitHintZh,
                    })}
                  </p>
                )}
              </div>
            </a>
          ))}
        </div>

        <nav className="eh-locale-bar" aria-label="Metro food guides by language">
          <span className="eh-locale-label">
            {renderLabel(locale, dynamic, {
              zh: "多語系捷運美食：",
              zhHans: "多语言地铁美食：",
              en: "Metro food hubs:",
              ja: "言語別駅グルメ：",
              ko: "언어별 역세권 맛집:",
            })}
          </span>
          <a className="eh-locale-chip" href="/metro" lang="zh-Hant">
            繁體中文
          </a>
          <a className="eh-locale-chip" href="/en/metro" lang="en">
            English MRT
          </a>
          <a className="eh-locale-chip" href="/shanghai" lang="zh-Hant">
            上海地鐵
          </a>
          <a className="eh-locale-chip" href="/zh-cn/metro" lang="zh-Hans">
            简体中文
          </a>
          <a className="eh-locale-chip" href="/ja/metro" lang="ja">
            日本語
          </a>
          <a className="eh-locale-chip" href="/ko/metro" lang="ko">
            한국어
          </a>
        </nav>
      </section>

      {/* 5. Ad-Free Multi-Creator Verified Places Picks */}
      <section className="eh-section eh-places" aria-labelledby="eh-places-heading">
        <div className="eh-section-head">
          <div>
            <h2 id="eh-places-heading" className="eh-section-title">
              {renderLabel(locale, dynamic, {
                zh: "無業配・多創作者認證好店",
                zhHans: "无广・多创作者认证好店",
                en: "Ad-Free Multi-Creator Verified Picks",
                ja: "PRなし・複数クリエイター推薦店",
                ko: "광고 없는 다수 크리에이터 검증 맛집",
              })}
            </h2>
            <p className="eh-section-sub">
              {renderLabel(locale, dynamic, {
                zh: `已隔離 ${data.stats.totalQuarantinedLinks.toLocaleString()} 則疑似業配貼文，只留多位創作者交叉提及的真實好評與老實說提醒。`,
                zhHans: `已隔离 ${data.stats.totalQuarantinedLinks.toLocaleString()} 条疑似广告帖子，只留多位创作者交叉提及的真实好评与老实说提醒。`,
                en: `${data.stats.totalQuarantinedLinks.toLocaleString()} suspected sponsored posts quarantined. Direct links to verified consensus pages.`,
                ja: `PR疑いの投稿 ${data.stats.totalQuarantinedLinks.toLocaleString()}件を除外。複数クリエイターが推す定番メニューと注意点を収録。`,
                ko: `협찬 의심 게시물 ${data.stats.totalQuarantinedLinks.toLocaleString()}건을 격리하고 여러 크리에이터가 공통 추천한 맛집만 모았습니다.`,
              })}
            </p>
          </div>
          <a className="eh-section-link" href={exploreHref}>
            {renderLabel(locale, dynamic, {
              zh: "開啟完整探索地圖 →",
              zhHans: "打开完整探索地图 →",
              en: "Open full Explore map →",
              ja: "探索マップをすべて開く →",
              ko: "전체 탐색 지도 열기 →",
            })}
          </a>
        </div>

        <div className="eh-places-grid">
          {data.verifiedPlaces.map((place) => (
            <a key={place.slug} className="eh-place-card" href={hrefWithLang(place.href, locale)}>
              <div>
                <div className="eh-place-top">
                  <span>
                    {renderLabel(locale, dynamic, {
                      zh: place.cityZh,
                      zhHans: place.cityZhHans,
                      en: place.cityEn,
                      ja: place.cityZh,
                      ko: place.cityEn,
                    })}
                  </span>
                  <span className="eh-place-consensus">
                    <span className="eh-eyebrow-dot" aria-hidden="true" />
                    {place.creatorCount}{" "}
                    {renderLabel(locale, dynamic, {
                      zh: "位創作者",
                      zhHans: "位创作者",
                      en: place.creatorCount === 1 ? "creator" : "creators",
                      ja: "名推薦",
                      ko: "명 추천",
                    })}
                  </span>
                </div>
                <h3 className="eh-place-name">{place.name}</h3>
                <p className="eh-place-summary">
                  {renderLabel(locale, dynamic, {
                    zh: place.summaryZh,
                    zhHans: place.summaryZhHans,
                    en: place.summaryEn,
                    ja: place.summaryEn,
                    ko: place.summaryEn,
                  })}
                </p>
              </div>
              <div className="eh-place-foot">
                {place.mustOrderZh
                  ? renderLabel(locale, dynamic, {
                      zh: `必點：${place.mustOrderZh}`,
                      zhHans: `必点：${place.mustOrderZh}`,
                      en: `Order: ${place.mustOrderEn ?? place.mustOrderZh}`,
                      ja: `名物：${place.mustOrderZh}`,
                      ko: `추천: ${place.mustOrderEn ?? place.mustOrderZh}`,
                    })
                  : place.transitHint || place.cityEn}
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* 6. Compact Obsidian iOS App CTA Card */}
      <section className="eh-section eh-section--last" aria-labelledby="eh-app-cta-heading">
        <div className="eh-app-card">
          <div>
            <p className="eh-app-kicker">
              SAVVY FOR iOS ·{" "}
              {renderLabel(locale, dynamic, {
                zh: "免費存 15 個地點＋每日 10 次 AI · Pro $6.99/月或 $39.99/年（7 天試用）· 200m 附近收藏提醒",
                zhHans: "免费存 15 个地点＋每日 10 次 AI · Pro $6.99/月或 $39.99/年（7 天试用）· 200m 附近收藏提醒",
                en: "Free: 15 places & 10 daily AI · Pro $6.99/mo or $39.99/yr (7-day trial) · 200m nearby alerts",
                ja: "無料 15か所・1日10回AI · Pro $6.99/月・$39.99/年（7日間無料体験）· 200m 付近スポット通知",
                ko: "무료 15곳·일 10회 AI · Pro $6.99/월·$39.99/년(7일 체험) · 200m 근처 저장 장소 알림",
              })}
            </p>
            <h2 id="eh-app-cta-heading" className="eh-app-title">
              {renderLabel(locale, dynamic, {
                zh: "把 IG / Threads / 小紅書好店直接存進地圖",
                zhHans: "把 IG / Threads / 小红书好店直接存进地图",
                en: "Save IG, Threads & RedNote spots straight onto your map",
                ja: "IG・Threads・小紅書で見つけたお店を、そのまま地図に保存",
                ko: "IG · Threads · 샤오홍슈 맛집을 나만의 지도에 바로 저장",
              })}
            </h2>
            <p className="eh-app-desc">
              {renderLabel(locale, dynamic, {
                zh: "分享連結自動核對正確分店與原貼文出處，用實景圓形照片圖釘排好 1–3 天順路步行行程，抵達時按「我到了」蓋下郵票。",
                zhHans: "分享链接自动核对正确分店与原帖子出处，用实景圆形照片图钉排好 1–3 天顺路步行行程，抵达时点「我到了」盖下邮票。",
                en: "Verify the exact branch from any social link, browse real-photo pins, plan walkable 1–3 day loops, and stamp places on arrival.",
                ja: "SNSリンクから正確な支店を特定し、実写ピン地図と1〜3日の徒歩順路を作成。到着したらワンタップでスタンプ記録。",
                ko: "SNS 링크에서 정확한 지점을 확인하고 실사 사진 핀 지도와 1~3일 도보 동선을 만든 뒤 도착 시 스탬프로 남기세요.",
              })}
            </p>
            <p className="eh-app-desc">
              {renderLabel(locale, dynamic, {
                zh: getAppCtaCopy("zh-Hant").storeSubnote,
                zhHans: getAppCtaCopy("zh-Hans").storeSubnote,
                en: getAppCtaCopy("en").storeSubnote,
                ja: getAppCtaCopy("ja").storeSubnote,
                ko: getAppCtaCopy("ko").storeSubnote,
              })}
            </p>
          </div>

          <div className="eh-app-actions">
            <a className="eh-app-btn-primary" href={appRoot}>
              {renderLabel(locale, dynamic, {
                zh: "認識 Savvy iOS App →",
                zhHans: "了解 Savvy iOS App →",
                en: "Explore Savvy iOS App →",
                ja: "Savvy iOS アプリを見る →",
                ko: "Savvy iOS 앱 자세히 보기 →",
              })}
            </a>
            <a
              className="eh-app-btn-ghost"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {renderLabel(locale, dynamic, {
                zh: getAppCtaCopy("zh-Hant").storePrimaryLabel,
                zhHans: getAppCtaCopy("zh-Hans").storePrimaryLabel,
                en: getAppCtaCopy("en").storePrimaryLabel,
                ja: getAppCtaCopy("ja").storePrimaryLabel,
                ko: getAppCtaCopy("ko").storePrimaryLabel,
              })}
            </a>
            <div className="eh-app-sublinks">
              {getAppCtaCopy("zh-Hant").testflightDirectEnabled ? (
                <a
                  className="eh-app-sublink"
                  href={TESTFLIGHT_URL}
                  data-swap="testflight-url"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {renderLabel(locale, dynamic, {
                    zh: `${getAppCtaCopy("zh-Hant").testflightLabel} ↗`,
                    zhHans: `${getAppCtaCopy("zh-Hans").testflightLabel} ↗`,
                    en: `${getAppCtaCopy("en").testflightLabel} ↗`,
                    ja: `${getAppCtaCopy("ja").testflightLabel} ↗`,
                    ko: `${getAppCtaCopy("ko").testflightLabel} ↗`,
                  })}
                </a>
              ) : TESTFLIGHT_STATE === "full" ? (
                <a className="eh-app-sublink" href={hrefWithLang("/earlyaccess", locale)}>
                  {renderLabel(locale, dynamic, {
                    zh: getAppCtaCopy("zh-Hant").testflightLabel,
                    zhHans: getAppCtaCopy("zh-Hans").testflightLabel,
                    en: getAppCtaCopy("en").testflightLabel,
                    ja: getAppCtaCopy("ja").testflightLabel,
                    ko: getAppCtaCopy("ko").testflightLabel,
                  })}
                </a>
              ) : null}
              <a className="eh-app-sublink" href={plannerHref}>
                {renderLabel(locale, dynamic, {
                  zh: "免登入網頁行程工作台",
                  zhHans: "免登录网页行程工作台",
                  en: "No-login Web Trip Planner",
                  ja: "ログイン不要の旅程プランナー",
                  ko: "로그인 없는 웹 여행 플래너",
                })}
              </a>
              {getFeaturedBofuGuideLinks(locale).map((item) => (
                <a key={item.href} className="eh-app-sublink" href={item.href} lang={item.lang}>
                  {item.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
