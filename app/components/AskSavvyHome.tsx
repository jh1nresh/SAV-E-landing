import { loadAskSavvyDataset } from "../lib/ask-savvy-data";
import { getAskSavvyCopy } from "../lib/ask-savvy-i18n";
import { hrefWithLang, localePathPrefix, type SiteLang } from "../site";
import AskSavvyClient from "./AskSavvyClient";
import RecentFoodMapsStrip from "./RecentFoodMapsStrip";
import "./ask-savvy-home.css";

// Preserves legacy homepage hash redirects without importing ExploreHomeView
// (which would pull lib/home-curated and sitewide place packs into the homepage graph).
const ASK_SAVVY_LEGACY_HASH_SCRIPT = `(() => {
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

type SecondaryEntryCopy = {
  guideKicker: string;
  guideDesc: string;
  exploreKicker: string;
  exploreDesc: string;
  appKicker: string;
  appDesc: string;
};

const SECONDARY_ENTRIES_COPY: Readonly<Record<SiteLang, SecondaryEntryCopy>> = {
  "zh-Hant": {
    guideKicker: "完整實拍攻略",
    guideDesc: "閱讀每家店的實拍圖卡、價格重點、營業提醒與互動地圖。",
    exploreKicker: "81 座城市 · 網頁地圖",
    exploreDesc: "瀏覽完整無業配創作者地圖與本機行程工作台。",
    appKicker: "iOS 美食地圖 App",
    appDesc: "儲存 IG、小紅書、Threads 連結，直接釘上實拍地圖並蓋章記錄。",
  },
  "zh-Hans": {
    guideKicker: "完整实拍攻略",
    guideDesc: "阅读每家店的实拍图卡、价格重点、营业提醒与互动地图。",
    exploreKicker: "81 座城市 · 网页地图",
    exploreDesc: "浏览完整无广创作者地图与本机行程工作台。",
    appKicker: "iOS 美食地图 App",
    appDesc: "保存 IG、小红书、Threads 链接，直接钉上实拍地图并盖章记录。",
  },
  en: {
    guideKicker: "Full photo guide",
    guideDesc: "Read storefront cards, dish notes, hours caveats, and the full interactive map.",
    exploreKicker: "81 cities · Web map",
    exploreDesc: "Browse the full ad-free creator map and local browser trip planner.",
    appKicker: "Savvy iOS App",
    appDesc: "Turn Instagram, RedNote, and Threads links into real-photo map pins and arrival stamps.",
  },
  ja: {
    guideKicker: "実写ガイド全文",
    guideDesc: "各店舗の写真カード、おすすめポイント、営業時間メモと地図をまとめて確認できます。",
    exploreKicker: "81都市 · Webマップ",
    exploreDesc: "PRなしのクリエイター厳選マップとローカル旅程プランナーを開く。",
    appKicker: "Savvy iOS アプリ",
    appDesc: "IG・小紅書・Threads のリンクを実写写真マップピンと到着スタンプに整理。",
  },
  ko: {
    guideKicker: "실사 가이드 전문",
    guideDesc: "가게별 실사 카드, 추천 메뉴, 영업 주의사항과 인터랙티브 지도를 확인하세요.",
    exploreKicker: "81개 도시 · 웹 지도",
    exploreDesc: "광고 없는 크리에이터 전체 지도와 브라우저 일정 플래너를 열어보세요.",
    appKicker: "Savvy iOS 앱",
    appDesc: "인스타그램·샤오홍슈·Threads 링크를 실사 사진 핀과 방문 스탬프로 저장하세요.",
  },
};

export interface AskSavvyHomeProps {
  locale?: SiteLang;
}

export default function AskSavvyHome({ locale = "zh-Hant" }: AskSavvyHomeProps) {
  const dataset = loadAskSavvyDataset({ locale });
  const copy = getAskSavvyCopy(locale);
  const entryCopy = SECONDARY_ENTRIES_COPY[locale] ?? SECONDARY_ENTRIES_COPY["zh-Hant"];

  const defaultGuide = dataset.defaultGuideSlug
    ? dataset.guidesBySlug[dataset.defaultGuideSlug] ?? null
    : null;
  const exploreHref = hrefWithLang("/explore", locale);
  const appHref = locale === "zh-Hant" ? "/app" : `${localePathPrefix(locale)}/app`;

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: ASK_SAVVY_LEGACY_HASH_SCRIPT }} />
      <main className="ask-home" id="main-content" data-testid="ask-savvy-home">
        <AskSavvyClient dataset={dataset} locale={locale} />

        {/* No-JS SSR fallback with direct guide & place links */}
        {defaultGuide ? (
          <noscript>
            <section className="ask-noscript-guide" data-testid="ask-noscript-fallback">
              <h2>{defaultGuide.title}</h2>
              <p>{copy.noJsFallbackNote}</p>
              <ul>
                {defaultGuide.places.map((place) => (
                  <li key={place.placeId}>
                    <strong>{place.originalName}</strong>
                    {place.localAddress ? ` — ${place.localAddress}` : ""}
                    {place.mapHref ? (
                      <>
                        {" "}
                        <a href={place.mapHref} rel="noopener noreferrer">
                          {copy.viewLocationLabel}
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
              <a className="ask-inline-link" href={defaultGuide.guideHref}>
                {copy.sourceGuideLabel} →
              </a>
            </section>
          </noscript>
        ) : null}

        {/* Persistent entry links (usable with or without JavaScript) */}
        <section className="ask-entries" aria-label={copy.nextStepsHeading} data-testid="ask-entries">
          {defaultGuide ? (
            <a className="ask-entry-card" href={defaultGuide.guideHref} data-testid="ask-entry-guide">
              <p className="ask-entry-kicker">{entryCopy.guideKicker}</p>
              <h2 className="ask-entry-title">{defaultGuide.title} →</h2>
              <p className="ask-entry-desc">{entryCopy.guideDesc}</p>
            </a>
          ) : null}

          <a className="ask-entry-card" href={exploreHref} data-testid="ask-entry-explore">
            <p className="ask-entry-kicker">{entryCopy.exploreKicker}</p>
            <h2 className="ask-entry-title">{copy.exploreFullMapLabel} →</h2>
            <p className="ask-entry-desc">{entryCopy.exploreDesc}</p>
          </a>

          <a className="ask-entry-card" href={appHref} data-testid="ask-entry-app">
            <p className="ask-entry-kicker">{entryCopy.appKicker}</p>
            <h2 className="ask-entry-title">{copy.appEntryLabel} →</h2>
            <p className="ask-entry-desc">{entryCopy.appDesc}</p>
          </a>
        </section>

        {/* Latest real-photo food maps strip (preserved on all 5 locale homepages) */}
        <RecentFoodMapsStrip locale={locale} variant="home" />
      </main>
    </>
  );
}
