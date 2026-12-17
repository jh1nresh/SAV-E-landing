import type { Metadata } from "next";
import { safeJsonLd } from "../lib/metro-guide.mjs";
import { PRODUCT_TERMS, SITE_ORIGIN } from "../lib/site-content";
import { APP_STORE_URL, TESTFLIGHT_URL, type SiteLang } from "./site";
import { LandingClient } from "./landing/LandingClient";

interface HomeLocaleMeta {
  title: string;
  description: string;
  ogLocale: string;
  imageAlt: string;
  appDescription: string;
  appKeywords: string;
}

const HOME_META_ZH: HomeLocaleMeta = {
  title: "Savvy · 存了就忘的好店，直接釘上地圖",
  description:
    "Savvy 是美食地圖收藏 App：儲存 IG、小紅書或 Threads 連結、確認店家與分店後收藏到口袋地圖，抵達時按「我到了」蓋章。免費存 15 個地點，Pro 提供 7 天免費試用。",
  ogLocale: "zh_TW",
  imageAlt: "Savvy 美食地圖收藏 App",
  appDescription:
    "Savvy 是美食地圖收藏 App：儲存社群連結，確認店家與分店後收藏到地圖，抵達時蓋章記錄城市足跡。",
  appKeywords: "美食地圖收藏 App, 美食地圖, 旅行攻略, place memory",
};

const ORG_SAME_AS = [
  "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
  "https://jeezlabs.io",
  "https://sav-e.app",
  "https://www.threads.com/@savvysave_",
  "https://www.instagram.com/savvysave_/",
  "https://x.com/savvysave_",
  "https://xhslink.cn/o/19TJXmbP1bp",
  "https://github.com/jh1nresh/SAV-E-landing",
];

const HOME_FAQ_ITEMS = [
  {
    question: "Savvy 跟一般地圖收藏夾有什麼不同？",
    answer:
      "一般地圖存滿愛心後，往往忘記是誰推薦、必點哪道菜。Savvy 永久保留原始社群貼文與創作者出處，用圓形實景照片圖釘呈現，並把「想去」與「去過」的散步郵票清楚分開。",
  },
  {
    question: "免費版可以用到哪些功能？Pro 方案怎麼算？",
    answer:
      "免費版即可收藏 15 個已確認地點，AI 連結解析完全免費不鎖牆，所有收藏與印章永久保留、零廣告。需要無限收藏與完整 1–3 天行程排程時，可開啟 7 天免費 Pro 試用。",
  },
  {
    question: "附近收藏提醒或「我到了」會把背景定位上傳嗎？",
    answer:
      "不會。預設不啟用背景定位；按下「我到了」只在當下做單次距離確認。若你主動開啟選配的「200m 附近收藏提醒」，系統只在手機本機比對營業中的收藏店（每日上限 2 則、搭車不打擾），背景座標絕不上傳伺服器。",
  },
  {
    question: "如何預購或用 TestFlight 搶先試用 Savvy？",
    answer: `你可以前往 Apple App Store 免費預購 Savvy（${APP_STORE_URL}）（正式上架日自動下載）；如果想今天先安裝體驗，可直接加入 iOS TestFlight 公開測試（${TESTFLIGHT_URL}）或前往 /earlyaccess 領取邀請連結。`,
  },
] as const;

// Preserve compatibility redirects for legacy homepage planner hashes
// (/#trips, /#new-trip, /#trip/<id>, /#collection, /#atlas, /#journey) straight into /explore?tab=planner.
// Legacy /#app stays on flagship / (no redirect loop).
const LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT = `(() => {
  const redirect = () => {
    if (location.pathname !== "/") return;
    const params = new URLSearchParams(location.search);
    if (params.get("screenshot") === "1") return;
    if (/^#(?:trips|new-trip|trip\\/[^?\\s]+|collection|atlas|journey)(?:\\?.*)?$/i.test(location.hash)) {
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

export async function generateMetadata(): Promise<Metadata> {
  const copy = HOME_META_ZH;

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
      url: `${SITE_ORIGIN}/`,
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

function homeStructuredData(lang: SiteLang = "zh-Hant") {
  const copy = HOME_META_ZH;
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
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_ORIGIN}/explore?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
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
        offers: [
          {
            "@type": "Offer",
            name: "Savvy Free",
            price: "0",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            description:
              "Free tier includes 15 saved places, 10 daily Savvy AI requests, and zero ads.",
          },
          {
            "@type": "Offer",
            name: "Savvy Pro (Monthly)",
            price: "6.99",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            description: "Unlimited saved places and Savvy AI requests.",
          },
          {
            "@type": "Offer",
            name: "Savvy Pro (Yearly)",
            price: "39.99",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            description:
              "Unlimited saved places and Savvy AI requests with a 7-day free trial.",
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_ORIGIN}/#faq`,
        url: `${SITE_ORIGIN}/`,
        inLanguage: lang,
        mainEntity: HOME_FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };
}

export default function HomePage() {
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(homeStructuredData()) }}
      />
      <LandingClient />
    </>
  );
}
