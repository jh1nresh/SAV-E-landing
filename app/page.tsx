import type { Metadata } from "next";
import { safeJsonLd } from "../lib/metro-guide.mjs";
import { PRODUCT_TERMS, SITE_ORIGIN } from "../lib/site-content";
import { APP_STORE_URL } from "./site";
import { LandingClient } from "./landing/LandingClient";

const PAGE_TITLE = "Savvy · 存了就忘的好店，直接釘上地圖";
const PAGE_DESCRIPTION =
  "Savvy 是美食地圖收藏 App：儲存 IG、小紅書或 Threads 連結、確認店家與分店後收藏到口袋地圖，抵達時按「我到了」蓋章。免費存 15 個地點，Pro 提供 7 天免費試用。";

const ORG_SAME_AS = [
  "https://www.threads.com/@savvysave_",
  "https://www.instagram.com/savvysave_/",
  "https://x.com/savvysave_",
  "https://xhslink.cn/o/19TJXmbP1bp",
  "https://github.com/jh1nresh/SAV-E-landing",
];

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [...PRODUCT_TERMS],
  alternates: {
    canonical: `${SITE_ORIGIN}/`,
    types: {
      "text/markdown": `${SITE_ORIGIN}/index.md`,
    },
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_ORIGIN}/`,
    siteName: "Savvy",
    locale: "zh_Hant_TW",
    type: "website",
    images: [
      {
        url: "/assets/savvy-share-monochrome.png",
        width: 1200,
        height: 630,
        alt: "Savvy 美食地圖收藏 App",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: ["/assets/savvy-share-monochrome.png"],
  },
};

function homeStructuredData() {
  const orgId = `${SITE_ORIGIN}/#organization`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_ORIGIN}/#website`,
        name: "Savvy",
        url: `${SITE_ORIGIN}/`,
        inLanguage: "zh-Hant",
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
        keywords: PRODUCT_TERMS.join(", "),
        description:
          "Savvy 是美食地圖收藏 App：儲存社群連結，確認店家與分店後收藏到地圖，抵達時蓋章記錄城市足跡。",
        publisher: { "@id": orgId },
      },
    ],
  };
}

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(homeStructuredData()) }}
      />
      <LandingClient />
    </>
  );
}
