import type { Metadata } from "next";
import { getCatalogStats } from "../../lib/clean-review-engine";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { SITE_ORIGIN } from "../../lib/site-content";
import { DocsHubClient } from "./DocsHubClient";
import "../zh-tw/guides/guides.css";
import "./docs.css";

const DOCS_TITLE = "Savvy Clean Review Protocol, REST API & Remote MCP Server";
const DOCS_DESCRIPTION =
  "Read-only Clean Reviews REST API and Streamable HTTP Remote MCP Server covering 5,127+ ad-free verified places across 73 cities and 117 Taipei/Shanghai metro stations. OpenAPI 3.1.1 spec, MCP tools, and cURL quickstart.";

const ORG_SAME_AS = [
  "https://www.threads.com/@savvysave_",
  "https://www.instagram.com/savvysave_/",
  "https://x.com/savvysave_",
  "https://xhslink.cn/o/19TJXmbP1bp",
  "https://github.com/jh1nresh/SAV-E-landing",
];

export const metadata: Metadata = {
  title: DOCS_TITLE,
  description: DOCS_DESCRIPTION,
  alternates: {
    canonical: `${SITE_ORIGIN}/docs`,
    types: { "text/markdown": `${SITE_ORIGIN}/docs.md` },
  },
  openGraph: {
    title: DOCS_TITLE,
    description: DOCS_DESCRIPTION,
    url: `${SITE_ORIGIN}/docs`,
    type: "website",
    images: [{ url: "/assets/savvy-share-monochrome.png", width: 1200, height: 630, alt: "Savvy" }],
  },
};

function docsStructuredData() {
  const url = `${SITE_ORIGIN}/docs`;
  const orgId = `${SITE_ORIGIN}/#organization`;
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
      {
        "@type": "TechArticle",
        "@id": `${url}#article`,
        headline: DOCS_TITLE,
        description: DOCS_DESCRIPTION,
        url,
        inLanguage: "en",
        author: { "@id": orgId },
        publisher: { "@id": orgId },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: DOCS_TITLE, item: url },
        ],
      },
    ],
  };
}

export default function Docs() {
  const stats = getCatalogStats();
  return (
    <main className="guide-shell docs-hub">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(docsStructuredData()) }}
      />
      <DocsHubClient stats={stats} />
    </main>
  );
}
