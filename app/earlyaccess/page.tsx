import type { Metadata } from "next";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { PRODUCT_TERMS, SITE_ORIGIN } from "../../lib/site-content";
import { APP_STORE_URL } from "../site";
import { EarlyAccessPageClient } from "../landing/LandingClient";

const PAGE_TITLE = "加入 Savvy TestFlight 搶先測試 · App Store 免費預購";
const PAGE_DESCRIPTION =
  "留下 Email 立即取得 Savvy iOS TestFlight 搶先試用邀請，同時前往 Apple App Store 免費預購。免費版收藏 15 個地點，Pro 提供 7 天免費試用。";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [...PRODUCT_TERMS],
  alternates: {
    canonical: `${SITE_ORIGIN}/earlyaccess`,
    types: {
      "text/markdown": `${SITE_ORIGIN}/earlyaccess.md`,
    },
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_ORIGIN}/earlyaccess`,
    siteName: "Savvy",
    locale: "zh_Hant_TW",
    type: "website",
    images: [
      {
        url: "/assets/savvy-share-monochrome.png",
        width: 1200,
        height: 630,
        alt: "Savvy TestFlight Early Access",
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

function earlyAccessStructuredData() {
  const url = `${SITE_ORIGIN}/earlyaccess`;
  const orgId = `${SITE_ORIGIN}/#organization`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        name: PAGE_TITLE,
        description: PAGE_DESCRIPTION,
        url,
        inLanguage: "zh-Hant",
        isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
        mainEntity: { "@id": `${SITE_ORIGIN}/#app` },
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
        publisher: { "@id": orgId },
      },
    ],
  };
}

export default function EarlyAccessPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(earlyAccessStructuredData()) }}
      />
      <EarlyAccessPageClient />
    </>
  );
}
