import type { Metadata } from "next";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { PRODUCT_TERMS, SITE_ORIGIN } from "../../lib/site-content";
import { APP_STORE_URL, getAppCtaCopy, parseSiteLang, type SiteLang } from "../site";
import { EarlyAccessPageClient } from "../landing/LandingClient";

type EarlyAccessSearchParams = Promise<{ lang?: string | string[] }>;

interface EarlyAccessLocaleMeta {
  title: string;
  description: string;
  ogLocale: string;
}

const EARLY_ACCESS_META: Record<SiteLang, EarlyAccessLocaleMeta> = {
  "zh-Hant": {
    title: "加入 Savvy TestFlight 搶先測試 · App Store 免費預購",
    description:
      "今天即可透過 iOS TestFlight 立即安裝試用 Savvy，並前往 Apple App Store 免費預購（上架自動下載），也可選填 Email 接收上架通知與每週無業配新店。",
    ogLocale: "zh_TW",
  },
  "zh-Hans": {
    title: "加入 Savvy TestFlight 抢先测试 · App Store 免费预订",
    description:
      "今天即可通过 iOS TestFlight 立即安装试用 Savvy，并前往 Apple App Store 免费预订（上架自动下载），也可选填 Email 接收上线通知与每周无广新店。",
    ogLocale: "zh_CN",
  },
  en: {
    title: "Savvy Early Access: Try on TestFlight & Pre-Order on App Store",
    description:
      "Install Savvy today via public iOS TestFlight or pre-order free on the Apple App Store (auto-installs on launch), plus optional launch & weekly ad-free food alerts.",
    ogLocale: "en_US",
  },
  ja: {
    title: "Savvy 先行テスト参加 · TestFlight & App Store 予約",
    description:
      "公開 iOS TestFlight で今すぐ試用、または Apple App Store で無料予約できます。任意でリリース通知メールも受け取れます。",
    ogLocale: "ja_JP",
  },
  ko: {
    title: "Savvy 얼리 액세스 · TestFlight 체험 및 App Store 사전 예약",
    description:
      "공개 iOS TestFlight로 오늘 바로 체험하거나 Apple App Store에서 무료 사전 예약하세요. 출시 알림 이메일도 선택 등록할 수 있습니다.",
    ogLocale: "ko_KR",
  },
};

function resolveEarlyAccessLang(raw: string | string[] | undefined): SiteLang {
  const first = Array.isArray(raw) ? raw[0] : raw;
  return parseSiteLang(first);
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: EarlyAccessSearchParams;
}): Promise<Metadata> {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const lang = resolveEarlyAccessLang(resolvedParams?.lang);
  const copy = EARLY_ACCESS_META[lang];
  const ogUrl =
    lang === "zh-Hant"
      ? `${SITE_ORIGIN}/earlyaccess`
      : `${SITE_ORIGIN}/earlyaccess?lang=${lang}`;

  return {
    title: copy.title,
    description: copy.description,
    keywords: [...PRODUCT_TERMS],
    alternates: {
      canonical: `${SITE_ORIGIN}/earlyaccess`,
      types: {
        "text/markdown": `${SITE_ORIGIN}/earlyaccess.md`,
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
          alt: "Savvy TestFlight Early Access",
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

function earlyAccessStructuredData(lang: SiteLang) {
  const copy = EARLY_ACCESS_META[lang];
  const cta = getAppCtaCopy(lang);
  const url = `${SITE_ORIGIN}/earlyaccess`;
  const orgId = `${SITE_ORIGIN}/#organization`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        name: copy.title,
        description: copy.description,
        url,
        inLanguage: lang,
        isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
        mainEntity: { "@id": `${SITE_ORIGIN}/app#app` },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_ORIGIN}/app#app`,
        name: "Savvy",
        url: `${SITE_ORIGIN}/app`,
        downloadUrl: APP_STORE_URL,
        installUrl: APP_STORE_URL,
        operatingSystem: "iOS",
        applicationCategory: "TravelApplication",
        publisher: { "@id": orgId },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          availability: cta.schemaAvailability,
        },
      },
    ],
  };
}

export default async function EarlyAccessPage({
  searchParams,
}: {
  searchParams?: EarlyAccessSearchParams;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const lang = resolveEarlyAccessLang(resolvedParams?.lang);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(earlyAccessStructuredData(lang)) }}
      />
      <EarlyAccessPageClient />
    </>
  );
}
