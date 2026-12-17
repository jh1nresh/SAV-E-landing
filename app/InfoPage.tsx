import { safeJsonLd } from "../lib/metro-guide.mjs";
import {
  ABOUT_FAQ_BY_LOCALE,
  buildOrganizationNode,
  infoPages,
  SITE_ORIGIN,
} from "../lib/site-content";
import { InfoPageClient } from "./InfoPageClient";

function infoStructuredData(name: keyof typeof infoPages) {
  const page = infoPages[name];
  const url = `${SITE_ORIGIN}/${name}`;
  const orgId = `${SITE_ORIGIN}/#organization`;
  const entityType = name === "docs" ? "TechArticle" : name === "about" ? "AboutPage" : "ContactPage";
  const primaryNode =
    name === "docs"
      ? {
          "@type": "TechArticle",
          "@id": `${url}#article`,
          headline: page.title,
          description: page.description,
          url,
          inLanguage: "en",
          author: { "@id": orgId },
          publisher: { "@id": orgId },
        }
      : {
          "@type": entityType,
          "@id": `${url}#webpage`,
          name: page.title,
          description: page.description,
          url,
          inLanguage: "en",
          mainEntity: { "@id": orgId },
        };
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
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
              inLanguage: "en",
              mainEntity: ABOUT_FAQ_BY_LOCALE.en.map((item) => ({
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

export function infoMetadata(key: keyof typeof infoPages) {
  const { title, description } = infoPages[key];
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
      type: "website",
      images: [{ url: "/assets/savvy-share-monochrome.png", width: 1200, height: 630, alt: "Savvy" }],
    },
  };
}

export function InfoPage({ name }: { name: keyof typeof infoPages }) {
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
