import type { Metadata } from "next";
import { WAITLIST } from "./copy";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { PRODUCT_TERMS, SITE_ORIGIN } from "../../lib/site-content";
import { APP_STORE_URL, getAppCtaCopy, parseSiteLang, type SiteLang } from "../site";
import { EarlyAccessPageClient } from "./EarlyAccessPageClient";
import "./waitlist.css";

type EarlyAccessSearchParams = Promise<{ lang?: string | string[] }>;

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
  const copy = WAITLIST[lang];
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
          alt: copy.title,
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
  const copy = WAITLIST[lang];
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
      <EarlyAccessPageClient initialLang={lang} />
    </>
  );
}
