import type { Metadata } from "next";
import { isEnglishLandingLang } from "../lib/landing-ssr.mjs";
import { safeJsonLd } from "../lib/metro-guide.mjs";
import { PRODUCT_TERMS, SITE_ORIGIN } from "../lib/site-content";
import { APP_STORE_URL, parseSiteLang, type SiteLang } from "./site";
import { LandingClient } from "./landing/LandingClient";

type HomeSearchParams = Promise<{ lang?: string | string[] }>;

interface HomeLocaleMeta {
  title: string;
  description: string;
  ogLocale: string;
  imageAlt: string;
  appDescription: string;
  appKeywords: string;
}

const HOME_META: Record<SiteLang, HomeLocaleMeta> = {
  "zh-Hant": {
    title: "Savvy · 存了就忘的好店，直接釘上地圖",
    description:
      "Savvy 是美食地圖收藏 App：儲存 IG、小紅書或 Threads 連結、確認店家與分店後收藏到口袋地圖，抵達時按「我到了」蓋章。免費存 15 個地點，Pro 提供 7 天免費試用。",
    ogLocale: "zh_TW",
    imageAlt: "Savvy 美食地圖收藏 App",
    appDescription:
      "Savvy 是美食地圖收藏 App：儲存社群連結，確認店家與分店後收藏到地圖，抵達時蓋章記錄城市足跡。",
    appKeywords: "美食地圖收藏 App, 美食地圖, 旅行攻略, place memory",
  },
  "zh-Hans": {
    title: "Savvy · 存了就忘的好店，直接钉上地图",
    description:
      "Savvy 是美食地图收藏 App：保存 IG、小红书或 Threads 链接、确认店铺与分店后收藏到口袋地图，抵达时点「我到了」盖章。免费存 15 个地点，Pro 提供 7 天免费试用。",
    ogLocale: "zh_CN",
    imageAlt: "Savvy 美食地图收藏 App",
    appDescription:
      "Savvy 是美食地图收藏 App：保存社交链接，确认店铺与分店后收藏到地图，抵达时盖章记录城市足迹。",
    appKeywords: "美食地图收藏 App, 美食地图, 旅行攻略, place memory",
  },
  en: {
    title: "Savvy · Turn Forgotten Saves Into Your Food Map",
    description:
      "Savvy is a private saved-place map app for iOS: save links from Instagram, RedNote, Threads, or TikTok, confirm the exact branch, pin it on your photo map, and tap Arrived to stamp your walk passport. 15 free places + 7-day Pro trial, zero ads.",
    ogLocale: "en_US",
    imageAlt: "Savvy saved-place food map app for iOS",
    appDescription:
      "Savvy is a private place-memory map app for iOS: save social links, confirm the exact venue, pin it on your photo map, and stamp real visits.",
    appKeywords: "saved places, food map app, place memory, links to pins",
  },
  ja: {
    title: "Savvy · 保存して忘れたお店を、すぐ地図ピンへ",
    description:
      "Savvy はグルメ地図コレクションアプリ：IG・小紅書・Threads のリンクを保存し、正確な支店を確認して写真ピン地図へ。到着時にスタンプで記録できます。15か所まで無料・Pro は7日間無料体験。",
    ogLocale: "ja_JP",
    imageAlt: "Savvy グルメ地図コレクション iOS アプリ",
    appDescription:
      "Savvy は SNS の投稿リンクから正確な店舗を特定して写真ピン地図に保存し、訪問スタンプで記録する iOS アプリです。",
    appKeywords: "グルメ地図, 保存スポット, 地図ピン, place memory",
  },
  ko: {
    title: "Savvy · 저장만 해둔 맛집을 바로 지도 핀으로",
    description:
      "Savvy 는 맛집 지도 저장 앱입니다. IG·샤오홍슈·Threads 링크를 저장하고 정확한 지점을 확인해 사진 핀 지도에 모아두세요. 도착 시 스탬프로 기록하며 15곳 무료 저장과 Pro 7일 무료 체험을 제공합니다.",
    ogLocale: "ko_KR",
    imageAlt: "Savvy 맛집 지도 저장 iOS 앱",
    appDescription:
      "Savvy 는 SNS 링크에서 정확한 매장과 지점을 찾아 사진 핀 지도로 정리하고 방문 스탬프를 남기는 iOS 앱입니다.",
    appKeywords: "맛집 지도, 저장 장소, 지도 핀, place memory",
  },
};

const ORG_SAME_AS = [
  "https://www.threads.com/@savvysave_",
  "https://www.instagram.com/savvysave_/",
  "https://x.com/savvysave_",
  "https://xhslink.cn/o/19TJXmbP1bp",
  "https://github.com/jh1nresh/SAV-E-landing",
];

// Preserve compatibility redirects for legacy homepage planner hashes
// (/#trips, /#new-trip, /#trip/<id>, /#collection, /#atlas, /#journey) straight into /explore?tab=planner.
// Legacy /#app stays on flagship / (no redirect loop).
const LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT = `(() => {
  const params = new URLSearchParams(location.search);
  if (params.get("screenshot") === "1") return;
  if (/^#(?:trips|new-trip|trip\\/[^?\\s]+|collection|atlas|journey)(?:\\?.*)?$/i.test(location.hash)) {
    params.set("tab", "planner");
    location.replace("/explore?" + params.toString() + location.hash);
  }
})();`;

function resolveLandingLang(raw: string | string[] | undefined): SiteLang {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (typeof first === "string" && isEnglishLandingLang(first)) return "en";
  return parseSiteLang(first);
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: HomeSearchParams;
}): Promise<Metadata> {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const lang = resolveLandingLang(resolvedParams?.lang);
  const copy = HOME_META[lang];
  const ogUrl = lang === "zh-Hant" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}/?lang=${lang}`;

  return {
    title: copy.title,
    description: copy.description,
    keywords: [...PRODUCT_TERMS],
    alternates: {
      canonical: `${SITE_ORIGIN}/`,
      types: {
        "text/markdown": `${SITE_ORIGIN}/index.md`,
      },
    },
    openGraph: {
      title: copy.title,
      description: copy.description,
      url: ogUrl,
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

function homeStructuredData(lang: SiteLang) {
  const copy = HOME_META[lang];
  const orgId = `${SITE_ORIGIN}/#organization`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_ORIGIN}/#website`,
        name: "Savvy",
        url: `${SITE_ORIGIN}/`,
        inLanguage: lang,
        publisher: { "@id": orgId },
      },
      {
        "@type": "Organization",
        "@id": orgId,
        name: "Savvy",
        url: `${SITE_ORIGIN}/`,
        logo: `${SITE_ORIGIN}/icon.png`,
        sameAs: ORG_SAME_AS,
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_ORIGIN}/#app`,
        name: "Savvy",
        url: `${SITE_ORIGIN}/`,
        downloadUrl: APP_STORE_URL,
        installUrl: APP_STORE_URL,
        operatingSystem: "iOS",
        applicationCategory: "TravelApplication",
        keywords: copy.appKeywords,
        description: copy.appDescription,
        publisher: { "@id": orgId },
      },
    ],
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: HomeSearchParams;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const lang = resolveLandingLang(resolvedParams?.lang);

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(homeStructuredData(lang)) }}
      />
      <LandingClient />
    </>
  );
}
