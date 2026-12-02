import { notFound } from "next/navigation";
import {
  EN_TRAVEL_ROOT,
  enTravelGuides,
  enTravelPath,
  travelMetadata,
  travelPath,
} from "../../../zh-tw/travel/content";
import { SITE_ORIGIN } from "../../../../lib/site-content";
import { safeJsonLd } from "../../../../lib/metro-guide.mjs";
import BookingCta from "../../../components/BookingCta";
import TestList from "../../../TestList";
import "../../../zh-tw/guides/guides.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return enTravelGuides.map(({ slug }) => ({ slug }));
}

async function findEnglishGuide({ params }: Props) {
  const { slug } = await params;
  const guide = enTravelGuides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  return guide;
}

export async function generateMetadata(props: Props) {
  const guide = await findEnglishGuide(props);
  const enPath = enTravelPath(guide.slug);
  return travelMetadata(guide.en.title, guide.en.description, enPath, {
    locale: "en",
    zhPath: travelPath(guide.slug),
    enPath,
  });
}

export default async function EnglishTravelGuidePage(props: Props) {
  const guide = await findEnglishGuide(props);
  const { en } = guide;
  const canonical = SITE_ORIGIN + enTravelPath(guide.slug);
  const faqNodes = en.faqs?.length
    ? [
        {
          "@type": "FAQPage",
          "@id": `${canonical}#faq`,
          url: canonical,
          inLanguage: "en",
          mainEntity: en.faqs.map(({ q, a }) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        },
      ]
    : [];
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${canonical}#article`,
        headline: en.title,
        description: en.description,
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: "en",
        dateModified: guide.date,
        author: { "@type": "Organization", name: "Savvy", url: SITE_ORIGIN },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Travel Guides", item: `${SITE_ORIGIN}${EN_TRAVEL_ROOT}` },
          { "@type": "ListItem", position: 3, name: en.title, item: canonical },
        ],
      },
      ...faqNodes,
    ],
  };

  return (
    <main className="guide-shell guide-article" lang="en">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href={EN_TRAVEL_ROOT}>← Travel Guides</a>
      <article>
        <header className="guide-header">
          <p className="guide-eyebrow">{en.region} · {en.city}</p>
          <h1 className="guide-title">{en.title}</h1>
          <p className="guide-lead">{en.description}</p>
          <p className="guide-small">
            Savvy · Curated <time dateTime={guide.date}>{guide.date}</time>
          </p>
          <p className="guide-lang-switch">
            <a href={travelPath(guide.slug)} hrefLang="zh-Hant" lang="zh-Hant">閱讀繁體中文版 →</a>
          </p>
        </header>
        {en.tldr?.length ? (
          <aside className="guide-tldr" aria-label="TL;DR Quick Takeaways">
            <h2>TL;DR Quick Takeaways</h2>
            <ul>
              {en.tldr.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </aside>
        ) : null}
        <nav className="guide-toc" aria-label="Table of contents">
          <ol>
            {guide.places?.length ? (
              <li><a href="#places">Curated Places (with Local Chinese Taxi Addresses)</a></li>
            ) : null}
            {en.sections.map((section, index) => (
              <li key={section.heading}><a href={`#section-${index + 1}`}>{section.heading}</a></li>
            ))}
          </ol>
        </nav>
        {guide.places?.length ? (
          <section className="guide-section" id="places">
            <h2>Curated Places (with Local Chinese Taxi Addresses)</h2>
            <div className="guide-places">
              {guide.places.map((place) => (
                <div className="guide-place-card" key={place.nameEn}>
                  <div className="guide-place-top">
                    <h3>
                      {place.nameEn}
                      <span className="guide-place-sub" lang="zh-Hant">{place.name}</span>
                    </h3>
                    <span className="guide-place-badge">{place.categoryEn}</span>
                  </div>
                  <p className="guide-place-curation">{place.curationEn}</p>
                  <p className="guide-place-local">
                    <strong>Show driver / Amap:</strong>{" "}
                    <span lang="zh">{place.localName} · {place.localAddress}</span>
                  </p>
                  {place.metroEn ? <p className="guide-place-metro">Transit: {place.metroEn}</p> : null}
                  <a
                    className="guide-place-link"
                    href={place.mapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {place.mapLabelEn} ↗
                  </a>
                </div>
              ))}
            </div>
          </section>
        ) : null}
        {en.sections.map(({ heading, paragraphs, table }, index) => (
          <section className="guide-section" id={`section-${index + 1}`} key={heading}>
            <h2>{heading}</h2>
            {paragraphs.map(({ text, links }) => (
              <p key={text}>
                {text}
                {links?.map(({ label, href }) => (
                  <span key={href}> <a href={href}>{label}</a></span>
                ))}
              </p>
            ))}
            {table && (
              <div className="guide-table-scroll" role="region" aria-labelledby={`table-caption-${index}`} tabIndex={0}>
                <table>
                  <caption id={`table-caption-${index}`}>{table.caption}</caption>
                  <thead>
                    <tr>
                      {table.columns.map((column) => (
                        <th key={column} scope="col">{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map(([name, ...cells]) => (
                      <tr key={[name, ...cells].join("|")}>
                        <th scope="row">{name}</th>
                        {cells.map((cell, i) => (
                          <td key={i}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
        {en.faqs?.length ? (
          <section className="guide-section" id="faq">
            <h2>Frequently Asked Questions</h2>
            {en.faqs.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}
          </section>
        ) : null}
        <aside className="guide-next" aria-label="Next step">
          <h2>Save Every Spot to Your Own Map</h2>
          <p>
            Join the Savvy early-access list and turn cross-strait food guides and social saves into one clean personal map.
          </p>
          <TestList city={en.city} guideSlug={guide.slug} lang="en" />
        </aside>
      </article>
      <BookingCta
        surface="travel"
        slug={guide.slug}
        locale="en"
        title={`Book ${en.city} Hotels, Tickets & eSIM`}
        variant="card"
      />
      <nav className="guide-related" aria-label="More travel guides">
        <a href={EN_TRAVEL_ROOT}>All English Travel Guides →</a>
        <a href={travelPath(guide.slug)} hrefLang="zh-Hant" lang="zh-Hant">閱讀繁體中文版 →</a>
      </nav>
    </main>
  );
}
