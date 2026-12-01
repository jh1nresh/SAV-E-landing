import { safeJsonLd } from "../lib/metro-guide.mjs";
import { infoPages, SITE_ORIGIN } from "../lib/site-content";
import { hreflangAlternates } from "./site";

const ORG_SAME_AS = [
  "https://www.threads.com/@savvysave_",
  "https://www.instagram.com/savvysave_/",
  "https://x.com/savvysave_",
  "https://xhslink.cn/o/19TJXmbP1bp",
  "https://github.com/jh1nresh/SAV-E-landing",
];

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
      {
        "@type": "Organization",
        "@id": orgId,
        name: "Savvy",
        url: SITE_ORIGIN,
        logo: `${SITE_ORIGIN}/icon.png`,
        sameAs: ORG_SAME_AS,
      },
      primaryNode,
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: page.title, item: url },
        ],
      },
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
      languages: hreflangAlternates(`/${key}`),
      types: { "text/markdown": `${SITE_ORIGIN}/${key}.md` },
    },
    openGraph: {
      title,
      description,
      url: `${SITE_ORIGIN}/${key}`,
      type: "website",
      images: [{ url: "/assets/savvy-share-sakura.png", width: 1732, height: 908, alt: "Savvy" }],
    },
  };
}

export function InfoPage({ name }: { name: keyof typeof infoPages }) {
  const page = infoPages[name];
  return <main className="legal" lang="en">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(infoStructuredData(name)) }} />
    <h1 className="h">{page.title}</h1>
    {page.sections.map(section => <div key={section.heading}>
      <h2>{section.heading}</h2><p>{section.text}</p>
    </div>)}
    <p><a href="/support">Savvy Support</a> · <a href="/privacy">Privacy</a> · <a href="/zh-tw/guides">繁體中文指南</a> · <a href="/llms.txt">Agent instructions</a></p>
    {name === "docs" && <>
      <p><a href="/openapi.json">Savvy Public Content API OpenAPI specification</a> · <a href="/trips/library.json">Public guide catalog (JSON)</a></p>
      <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><code>{`curl -i -H 'Accept: text/markdown' ${SITE_ORIGIN}/`}</code></pre>
      <p><a href="https://github.com/jh1nresh/SAV-E-landing">SAV-E-landing on GitHub</a></p>
    </>}
  </main>;
}
