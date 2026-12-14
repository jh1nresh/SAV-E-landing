import type { Metadata } from "next";
import { isEnglishLandingLang } from "../../lib/landing-ssr.mjs";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { PRODUCT_TERMS, SITE_ORIGIN } from "../../lib/site-content";
import { APP_STORE_URL, parseSiteLang, type SiteLang } from "../site";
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
      "留下 Email 立即取得 Savvy iOS TestFlight 搶先試用邀請，同時前往 Apple App Store 免費預購。免費版收藏 15 個地點，Pro 提供 7 天免費試用。",
    ogLocale: "zh_TW",
  },
  "zh-Hans": {
    title: "加入 Savvy TestFlight 抢先测试 · App Store 免费预订",
    description:
      "留下 Email 立即获取 Savvy iOS TestFlight 抢先试用邀请，同时前往 Apple App Store 免费预订。免费版收藏 15 个地点，Pro 提供 7 天免费试用。",
    ogLocale: "zh_CN",
  },
  en: {
    title: "Savvy Early Access: Try on TestFlight & Pre-Order on App Store",
    description:
      "Leave your email for an instant Savvy iOS TestFlight invite and pre-order free on the Apple App Store. 15 free saved places + 7-day Pro trial.",
    ogLocale: "en_US",
  },
  ja: {
    title: "Savvy 先行テスト参加 · TestFlight & App Store 予約",
    description:
      "メールアドレスを登録して Savvy iOS TestFlight の招待をすぐ受け取り、Apple App Store でも無料予約できます。15か所無料・Pro 7日間無料体験。",
    ogLocale: "ja_JP",
  },
  ko: {
    title: "Savvy 얼리 액세스 · TestFlight 체험 및 App Store 사전 예약",
    description:
      "이메일을 남기고 Savvy iOS TestFlight 초대를 바로 받아보세요. Apple App Store 무료 사전 예약도 가능합니다. 15곳 무료 저장 · Pro 7일 무료 체험.",
    ogLocale: "ko_KR",
  },
};

function resolveEarlyAccessLang(raw: string | string[] | undefined): SiteLang {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (typeof first === "string" && isEnglishLandingLang(first)) return "en";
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
