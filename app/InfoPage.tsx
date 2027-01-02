import { safeJsonLd } from "../lib/metro-guide.mjs";
import {
  ABOUT_FAQ_BY_LOCALE,
  buildEditorialPersonNode,
  buildOrganizationNode,
  EDITOR_JHIN_PATH,
  infoPagesByLang,
  type InfoPageKey,
  SITE_ORIGIN,
} from "../lib/site-content";
import { InfoPageClient } from "./InfoPageClient";

const DEFAULT_INFO_LOCALE = "zh-Hant" as const;

export function infoStructuredData(name: InfoPageKey) {
  const page = infoPagesByLang[DEFAULT_INFO_LOCALE][name];
  const url = `${SITE_ORIGIN}/${name}`;
  const orgId = `${SITE_ORIGIN}/#organization`;
  const editorId = `${SITE_ORIGIN}${EDITOR_JHIN_PATH}`;
  const entityType = name === "docs" ? "TechArticle" : name === "about" ? "AboutPage" : "ContactPage";
  const primaryNode =
    name === "docs"
      ? {
          "@type": "TechArticle",
          "@id": `${url}#article`,
          headline: page.title,
          description: page.description,
          url,
          inLanguage: DEFAULT_INFO_LOCALE,
          author: { "@id": orgId },
          publisher: { "@id": orgId },
        }
      : {
          "@type": entityType,
          "@id": `${url}#webpage`,
          name: page.title,
          description: page.description,
          url,
          inLanguage: DEFAULT_INFO_LOCALE,
          mainEntity: { "@id": orgId },
          ...(name === "about" ? { accountablePerson: { "@id": editorId } } : {}),
        };
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      ...(name === "about" ? [buildEditorialPersonNode(SITE_ORIGIN)] : []),
      primaryNode,
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: page.title, item: url },
        ],
      },
      ...(name === "about"
        ? [
            {
              "@type": "FAQPage",
              "@id": `${url}#faq`,
              url,
              inLanguage: DEFAULT_INFO_LOCALE,
              mainEntity: ABOUT_FAQ_BY_LOCALE[DEFAULT_INFO_LOCALE].map((item) => ({
                "@type": "Question",
                name: item.question,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: item.answer,
                },
              })),
            },
          ]
        : []),
    ],
  };
}

export function infoMetadata(key: InfoPageKey) {
  const { title, description } = infoPagesByLang[DEFAULT_INFO_LOCALE][key];
  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_ORIGIN}/${key}`,
      types: { "text/markdown": `${SITE_ORIGIN}/${key}.md` },
    },
    openGraph: {
      title,
      description,
      url: `${SITE_ORIGIN}/${key}`,
      locale: "zh_TW",
      alternateLocale: ["en_US"],
      type: "website",
      images: [{ url: "/assets/savvy-share-monochrome.png", width: 1200, height: 630, alt: "Savvy" }],
    },
  };
}

export function InfoPage({ name }: { name: InfoPageKey }) {
  return (
    <main className="legal">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(infoStructuredData(name)) }}
      />
      <InfoPageClient name={name} />
    </main>
  );
}
