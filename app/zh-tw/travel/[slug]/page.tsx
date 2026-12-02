import { notFound } from "next/navigation";
import { TRAVEL_ROOT, travelGuides, travelMetadata, travelPath } from "../content";
import { getTravelMerchantLink } from "../../../../lib/affiliates";
import { SITE_ORIGIN } from "../../../../lib/site-content";
import { safeJsonLd } from "../../../../lib/metro-guide.mjs";
import BookingCta from "../../../components/BookingCta";
import TestList from "../../../TestList";
import "../../guides/guides.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return travelGuides.map(({ slug }) => ({ slug }));
}

async function findGuide({ params }: Props) {
  const { slug } = await params;
  const guide = travelGuides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  return guide;
}

export async function generateMetadata(props: Props) {
  const guide = await findGuide(props);
  return travelMetadata(guide.title, guide.description, travelPath(guide.slug));
}

export default async function TravelGuidePage(props: Props) {
  const guide = await findGuide(props);
  const canonical = SITE_ORIGIN + travelPath(guide.slug);
  const faqNodes = guide.faqs?.length
    ? [
        {
          "@type": "FAQPage",
          "@id": `${canonical}#faq`,
          url: canonical,
          inLanguage: "zh-Hant",
          mainEntity: guide.faqs.map(({ q, a }) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        },
      ]
    : [];
  const defaultImage = `${SITE_ORIGIN}/assets/savvy-share-sakura.png`;
  const relatedGuides = [
    ...travelGuides.filter(
      (entry) =>
        entry.slug !== guide.slug &&
        (entry.city === guide.city || entry.region === guide.region),
    ),
    ...travelGuides.filter(
      (entry) =>
        entry.slug !== guide.slug &&
        entry.city !== guide.city &&
        entry.region !== guide.region,
    ),
  ].slice(0, 4);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${canonical}#article`,
        headline: guide.title,
        description: guide.description,
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: "zh-Hant",
        datePublished: guide.date,
        dateModified: guide.date,
        image: defaultImage,
        author: { "@type": "Organization", name: "Savvy", url: SITE_ORIGIN },
        publisher: {
          "@type": "Organization",
          name: "Savvy",
          url: SITE_ORIGIN,
          logo: { "@type": "ImageObject", url: defaultImage },
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "旅行攻略", item: `${SITE_ORIGIN}${TRAVEL_ROOT}` },
          { "@type": "ListItem", position: 3, name: guide.title, item: canonical },
        ],
      },
      ...faqNodes,
    ],
  };
  return (
    <main className="guide-shell guide-article" lang="zh-Hant">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href={TRAVEL_ROOT}>← 旅行攻略</a>
      <article>
        <header className="guide-header">
          <p className="guide-eyebrow">{guide.region} · {guide.city}</p>
          <h1 className="guide-title">{guide.title}</h1>
          <p className="guide-lead">{guide.description}</p>
          <p className="guide-small">Savvy · 資料整理於 <time dateTime={guide.date}>{guide.date}</time></p>
        </header>
        {guide.tldr?.length ? (
          <aside className="guide-tldr" aria-label="TL;DR 快速結論">
            <h2>TL;DR 快速結論</h2>
            <ul>
              {guide.tldr.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </aside>
        ) : null}
        <BookingCta
          surface="travel"
          slug={guide.slug}
          title={`${guide.city}快速訂票與上網`}
          variant="pill"
        />
        <nav className="guide-toc" aria-label="文章目錄">
          <ol>{guide.sections.map((section, index) => (
            <li key={section.heading}><a href={`#section-${index + 1}`}>{section.heading}</a></li>
          ))}</ol>
        </nav>
        {guide.sections.map(({ heading, paragraphs, table }, index) => {
          const tableHasAffiliate = Boolean(
            table?.rows.some(([name]) => Boolean(getTravelMerchantLink(guide.slug, name))),
          );
          return (
            <section className="guide-section" id={`section-${index + 1}`} key={heading}>
              <h2>{heading}</h2>
              {paragraphs.map(({ text, links }) => (
                <p key={text}>
                  {text}
                  {links?.map(({ label, href }) => <span key={href}> <a href={href}>{label}</a></span>)}
                </p>
              ))}
              {table && (
                <>
                  <div className="guide-table-scroll" role="region" aria-labelledby={`table-caption-${index}`} tabIndex={0}>
                    <table>
                      <caption id={`table-caption-${index}`}>{table.caption}</caption>
                      <thead><tr>{table.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
                      <tbody>{table.rows.map(([name, ...cells]) => {
                        const merchantLink = getTravelMerchantLink(guide.slug, name);
                        return (
                          <tr key={[name, ...cells].join("|")}>
                            <th scope="row">
                              {merchantLink ? (
                                <a
                                  href={merchantLink.href}
                                  target="_blank"
                                  rel="sponsored noopener noreferrer"
                                  data-affiliate-subid={merchantLink.subId}
                                  data-affiliate-merchant={merchantLink.merchant}
                                  data-affiliate-surface="travel"
                                  data-affiliate-slug={guide.slug}
                                  data-affiliate-variant="table"
                                >
                                  {name} ↗
                                </a>
                              ) : (
                                name
                              )}
                            </th>
                            {cells.map((cell, i) => <td key={i}>{cell}</td>)}
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  </div>
                  {tableHasAffiliate && (
                    <p className="guide-small">
                      表格內合作平台名稱含合作夥伴分潤連結，不影響您的購買價格。
                    </p>
                  )}
                </>
              )}
            </section>
          );
        })}
        {guide.faqs?.length ? (
          <section className="guide-section" id="faq">
            <h2>常見問題</h2>
            {guide.faqs.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}
          </section>
        ) : null}
        <aside className="guide-next" aria-label="下一步">
          <h2>把想去的地點存進自己的地圖</h2>
          <p>留下 Email 加入 Savvy 測試名單，開放試用時即可把社群與攻略裡的地點整理成你的私人地圖。</p>
          <TestList />
        </aside>
      </article>
      <BookingCta surface="travel" slug={guide.slug} title={`${guide.city}熱門票券與行程預訂`} variant="card" />
      <nav className="guide-related" aria-label="更多旅行攻略">
        <h2>延伸閱讀：更多旅行攻略</h2>
        {relatedGuides.map((entry) => (
          <a key={entry.slug} href={travelPath(entry.slug)}>
            {entry.region}・{entry.city}｜{entry.title}
          </a>
        ))}
        <a href={TRAVEL_ROOT}>所有旅行攻略 →</a>
      </nav>
    </main>
  );
}
