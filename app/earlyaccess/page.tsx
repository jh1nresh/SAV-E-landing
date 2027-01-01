import parse, { attributesToProps, Element, Text } from "html-react-parser";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderLandingHtml } from "../../lib/landing-ssr.mjs";
import type { Metadata } from "next";
import { WAITLIST } from "./copy";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { PRODUCT_TERMS, SITE_ORIGIN } from "../../lib/site-content";
import { APP_STORE_URL, getAppCtaCopy, parseSiteLang, type SiteLang } from "../site";
import { POSTER_COPY, posterScreens } from "./poster-copy";
import { EarlyAccessPageClient, PosterLanguage } from "./EarlyAccessPageClient";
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

// Keep the first render in sync with the interactive poster after hydration.
function posterBody(lang: SiteLang) {
  const template = readFileSync(join(process.cwd(), "public/landing/index.html"), "utf8");
  const body = renderLandingHtml(template, lang).split("<body>")[1].split("</body>")[0];
  const screens = posterScreens(lang);
  const sources: Record<string, string> = {
    "app-2-img": screens.s2,
    "app-3-img": screens.s3Map,
    "app-4-img": screens.s4,
    "app-5-img": screens.s5,
  };
  return parse(body, {
    replace(node) {
      if (!(node instanceof Element)) return;
      const attrs = node.attribs;
      // Next provides the page shell, attribution and the shared poster controller.
      if (node.name === "script" || attrs.id === "modal-download") return <></>;
      if (node.name === "main") node.name = "div";
      if (attrs.id === "lang-toggle") return <PosterLanguage initialLang={lang} />;
      if (node.name === "img" && sources[attrs.id]) attrs.src = sources[attrs.id];
      const translation = POSTER_COPY[lang]?.[attrs["data-i18n"]];
      if (translation) node.children = [new Text(translation)];
      if (node.name === "a" && attrs.href?.startsWith("/")) attrs["data-poster-path"] = attrs.href;
      if (node.name === "img" && attrs.fetchpriority === "high") {
        const props = attributesToProps(attrs, "img");
        delete props.fetchpriority;
        return <img {...props} alt={attrs.alt} fetchPriority="high" />;
      }
      if (attrs["data-i18n"] === "ctaTestflight") return <></>;
      if (attrs["data-i18n"] === "navCta" || attrs.href?.startsWith("https://apps.apple.com/")) {
        return (
          <button type="button" className={attrs.class} data-waitlist="" aria-haspopup="dialog" aria-controls="early-access">
            {WAITLIST[lang].join}
          </button>
        );
      }
      return undefined;
    },
  });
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
      <link rel="stylesheet" href="/landing/styles.css" />
      <main className="sl-ea-page" id="main-content">
        {posterBody(lang)}
        <EarlyAccessPageClient initialLang={lang} />
      </main>
    </>
  );
}
