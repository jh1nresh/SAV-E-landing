import type { Metadata, Viewport } from "next";
import "../public/assets/sakura-theme.css";
import "./globals.css";
import "./sakura-editorial.css";
import "./editorial-sections.css";
import "./editorial-details.css";
import "./reader.css";
import { SiteChrome } from "./SiteChrome";
import AffiliateClickTracker from "./components/AffiliateClickTracker";
import {
  APP_STORE_ID,
  APP_STORE_URL,
  LANG_BOOT_SCRIPT,
  SITE_DESCRIPTION_ZH,
  SITE_TITLE_ZH,
  SUPPORT_EMAIL,
} from "./site";
import { safeJsonLd } from "../lib/metro-guide.mjs";
import { ORG_CONTACT_POINT, SITE_ORIGIN, PRODUCT_TERMS } from "../lib/site-content";

const SITEWIDE_ORGANIZATION_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_ORIGIN}/#organization`,
  name: "Savvy",
  url: `${SITE_ORIGIN}/`,
  logo: `${SITE_ORIGIN}/icon.png`,
  email: SUPPORT_EMAIL,
  contactPoint: ORG_CONTACT_POINT,
  sameAs: [
    APP_STORE_URL,
    "https://jeezlabs.io",
    "https://sav-e.app",
    "https://www.threads.com/@savvysave_",
    "https://www.instagram.com/savvysave_/",
    "https://x.com/savvysave_",
    "https://xhslink.cn/o/19TJXmbP1bp",
    "https://github.com/jh1nresh/SAV-E-landing",
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: SITE_TITLE_ZH,
  description: SITE_DESCRIPTION_ZH,
  keywords: [...PRODUCT_TERMS],
  itunes: {
    appId: APP_STORE_ID,
  },
  openGraph: {
    title: SITE_TITLE_ZH,
    description: SITE_DESCRIPTION_ZH,
    url: SITE_ORIGIN,
    siteName: "Savvy",
    locale: "zh_Hant_TW",
    type: "website",
    images: [
      {
        url: "/assets/savvy-share-monochrome.png",
        width: 1200,
        height: 630,
        alt: "Savvy",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE_ZH,
    description: SITE_DESCRIPTION_ZH,
    images: ["/assets/savvy-share-monochrome.png"],
  },
  ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
    ? { other: { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } }
    : {}),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant" suppressHydrationWarning>
      <head>
        <script
          {...{ nowprocket: "" }}
          data-noptimize="1"
          data-cfasync="false"
          data-wpfc-render="false"
          seraph-accel-crit="1"
          data-no-defer="1"
          data-cmp-ab="2"
          dangerouslySetInnerHTML={{
            // Drive runs after the initial screen's first-party requests.
            __html: `(function () {
    function startDrive() {
        window.setTimeout(function () {
            (function () {
                var script = document.createElement("script");
                script.async = 1;
                script.setAttribute("data-cmp-ab","2");
                script.src = 'https://tp-em.com/NjA1MjIx.js?t=605221';
                document.head.appendChild(script);
            })();
        }, 1000);
    }

    if (document.readyState === "complete") {
        startDrive();
    } else {
        window.addEventListener("load", startDrive, { once: true });
    }
})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(SITEWIDE_ORGANIZATION_SCHEMA) }}
        />
        <link rel="service-desc" href="/openapi.json" type="application/json" />
        <link rel="service-doc" href="/docs" />
        <link rel="describedby" href="/llms.txt" />
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT_SCRIPT }} />
      </head>
      <body>
        <AffiliateClickTracker />
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
