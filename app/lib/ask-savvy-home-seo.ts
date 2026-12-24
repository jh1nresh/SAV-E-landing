import type { Metadata } from "next";
import { buildOrganizationNode, PRODUCT_TERMS, SITE_ORIGIN } from "../../lib/site-content";
import type { SiteLang } from "../site";

interface AskSavvyHomeSeoLocale {
  path: string;
  appPath: string;
  title: string;
  description: string;
  ogLocale: string;
  imageAlt: string;
}

export const ASK_SAVVY_HOME_HREFLANG: Readonly<Record<SiteLang | "x-default", string>> = {
  "zh-Hant": `${SITE_ORIGIN}/`,
  "zh-Hans": `${SITE_ORIGIN}/zh-cn`,
  en: `${SITE_ORIGIN}/en`,
  ja: `${SITE_ORIGIN}/ja`,
  ko: `${SITE_ORIGIN}/ko`,
  "x-default": `${SITE_ORIGIN}/`,
};

const ASK_SAVVY_HOME_SEO_BY_LOCALE: Readonly<Record<SiteLang, AskSavvyHomeSeoLocale>> = {
  "zh-Hant": {
    path: "/",
    appPath: "/app",
    title: "Savvy · 今天想去哪裡？互動實拍美食地圖與網頁行程",
    description:
      "選一個問題，看看地圖怎麼變。免登入、免下載，直接從台北景美實拍美食攻略挑店、加下一站並存進本機網頁行程，也能瀏覽 81 座城市美食地圖與 Savvy iOS App。",
    ogLocale: "zh_TW",
    imageAlt: "Savvy Ask Savvy 互動實拍美食地圖",
  },
  "zh-Hans": {
    path: "/zh-cn",
    appPath: "/zh-cn/app",
    title: "Savvy · 今天想去哪里？互动实拍美食地图与网页行程",
    description:
      "选一个问题，看看地图怎么变。免登录、免下载，直接从台北景美实拍美食攻略挑店、加下一站并存进本机网页行程，也能浏览 81 座城市美食地图与 Savvy iOS App。",
    ogLocale: "zh_CN",
    imageAlt: "Savvy Ask Savvy 互动实拍美食地图",
  },
  en: {
    path: "/en",
    appPath: "/en/app",
    title: "Savvy · Where to Eat Today? Interactive Real-Photo Food Map",
    description:
      "Pick a question and watch the map update. Explore real-photo Taipei Jingmei food picks, add your next stop, and save directly to your local web trip planner — no login required.",
    ogLocale: "en_US",
    imageAlt: "Savvy Ask Savvy Interactive Real-Photo Food Map",
  },
  ja: {
    path: "/ja",
    appPath: "/ja/app",
    title: "Savvy · 今日はどこへ行く？実写グルメ地図をインタラクティブに探索",
    description:
      "質問を選ぶだけで実写グルメ地図が連動。ログイン・インストール不要で台北・景美のおすすめ店を選び、次の1軒を追加してブラウザの旅程表へそのまま保存できます。",
    ogLocale: "ja_JP",
    imageAlt: "Savvy Ask Savvy インタラクティブ実写グルメ地図",
  },
  ko: {
    path: "/ko",
    appPath: "/ko/app",
    title: "Savvy · 오늘 어디로 갈까요? 인터랙티브 실사 맛집 지도",
    description:
      "질문을 고르면 실사 맛집 지도가 바로 바뀝니다. 로그인 없이 타이베이 징메이 추천 가게를 고르고 다음 코스를 추가해 브라우저 여행 일정에 저장하세요.",
    ogLocale: "ko_KR",
    imageAlt: "Savvy Ask Savvy 인터랙티브 실사 맛집 지도",
  },
};

export function getAskSavvyHomeMetadata(locale: SiteLang = "zh-Hant"): Metadata {
  const copy = ASK_SAVVY_HOME_SEO_BY_LOCALE[locale];
  const pageUrl = `${SITE_ORIGIN}${copy.path}`;
  const markdownUrl = copy.path === "/" ? `${SITE_ORIGIN}/index.md` : `${pageUrl}.md`;

  return {
    title: copy.title,
    description: copy.description,
    keywords: [...PRODUCT_TERMS],
    alternates: {
      canonical: pageUrl,
      types: {
        "text/markdown": markdownUrl,
      },
      languages: { ...ASK_SAVVY_HOME_HREFLANG },
    },
    openGraph: {
      title: copy.title,
      description: copy.description,
      url: pageUrl,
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

export function buildAskSavvyHomeSchema(locale: SiteLang = "zh-Hant") {
  const copy = ASK_SAVVY_HOME_SEO_BY_LOCALE[locale];
  const pageUrl = `${SITE_ORIGIN}${copy.path}`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_ORIGIN}/#website`,
        name: "Savvy",
        url: `${SITE_ORIGIN}/`,
        inLanguage: locale,
        publisher: { "@id": `${SITE_ORIGIN}/#organization` },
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
          url: `${SITE_ORIGIN}${copy.appPath}`,
        },
      },
    ],
  };
}
