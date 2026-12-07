import { notFound } from "next/navigation";
import { EN_TRAVEL_ROOT, TRAVEL_ROOT, enTravelPath, travelGuides, travelMetadata, travelPath } from "../content";
import { getTravelMerchantLink } from "../../../../lib/affiliates";
import { SITE_ORIGIN } from "../../../../lib/site-content";
import { safeJsonLd } from "../../../../lib/metro-guide.mjs";
import BookingCta from "../../../components/BookingCta";
import MobileStickyTicketBar from "../../../components/MobileStickyTicketBar";
import PostGallery from "../../../components/PostGallery";
import TestList from "../../../TestList";
import "../../guides/guides.css";
import "../../posts/post-gallery.css";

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
  const zhPath = travelPath(guide.slug);
  return travelMetadata(guide.title, guide.description, zhPath, {
    locale: "zh-Hant",
    ...(guide.en ? { zhPath, enPath: enTravelPath(guide.slug) } : {}),
    ...(guide.images?.[0] ? { cover: guide.images[0] } : {}),
  });
}

export default async function TravelGuidePage(props: Props) {
  const guide = await findGuide(props);
  const canonical = SITE_ORIGIN + travelPath(guide.slug);
  const ticketPlaces = guide.places?.filter((place) => Boolean(place.ticketHref)) ?? [];
  const isHotelBookingGuide =
    ticketPlaces.length > 0 &&
    ticketPlaces.every((place) => place.ticketHref?.includes("trip.com/hotels"));
  const stickyHookText =
    guide.slug === "taipei-dec-2026-exhibitions"
      ? "6 檔特展早鳥票 $280 起"
      : guide.slug === "shanghai-disney-hotels"
        ? "6 間住宿 NT$1,350 起即時查價"
        : isHotelBookingGuide
          ? `${ticketPlaces.length} 間精選住宿即時查價`
          : `${ticketPlaces.length} 處精選早鳥票線上預訂`;
  const stickyCtaLabel = isHotelBookingGuide ? "挑飯店快速查價 ↓" : "選展快速購票 ↓";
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
  const defaultImage = `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;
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
        image: guide.images?.length
          ? guide.images.map((image) => SITE_ORIGIN + image.src)
          : defaultImage,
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
          {guide.en ? (
            <p className="guide-lang-switch">
              <a href={enTravelPath(guide.slug)} hrefLang="en" lang="en">Read in English →</a>
            </p>
          ) : null}
        </header>
        {guide.images?.length ? (
          <PostGallery
            images={guide.images}
            headingId="travel-gallery-heading"
            heading="特展圖卡總覽"
            subtitle={`共 ${guide.images.length} 張 · 左右滑看，點圖放大`}
            regionLabel="攻略圖卡，可左右捲動"
            locale="zh-Hant"
          />
        ) : null}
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
          <ol>
            {guide.places?.length ? (
              <li><a href="#places">精選地點清單（含當地地址與導航）</a></li>
            ) : null}
            {guide.sections.map((section, index) => (
              <li key={section.heading}><a href={`#section-${index + 1}`}>{section.heading}</a></li>
            ))}
          </ol>
        </nav>
        {guide.places?.length ? (
          <section className="guide-section" id="places">
            <h2>精選地點清單（含當地地址與導航）</h2>
            <div className="guide-places">
              {guide.places.map((place, index) => (
                <div className="guide-place-card" key={place.name}>
                  <div className="guide-place-top">
                    <h3>
                      {place.name}
                      <span className="guide-place-sub" lang="en">{place.nameEn}</span>
                    </h3>
                    <span className="guide-place-badge">{place.category}</span>
                  </div>
                  <p className="guide-place-curation">{place.curation}</p>
                  <p className="guide-place-local">
                    <strong>當地店名與地址（計程車／導航）：</strong>
                    <span>{place.localName} · {place.localAddress}</span>
                  </p>
                  {place.metro ? <p className="guide-place-metro">交通：{place.metro}</p> : null}
                  <div className="guide-place-actions">
                    {place.ticketHref && place.ticketLabel ? (() => {
                      const placeMerchant = new URL(place.ticketHref).hostname.endsWith("trip.com") ? "tripcom" : "klook";
                      return (
                        <a
                          className="guide-place-ticket"
                          href={place.ticketHref}
                          target="_blank"
                          rel="sponsored nofollow noopener noreferrer"
                          data-affiliate-subid={`travel_${guide.slug}_place_${index + 1}_${placeMerchant}`}
                          data-affiliate-merchant={placeMerchant}
                          data-affiliate-surface="travel"
                          data-affiliate-slug={guide.slug}
                          data-affiliate-variant="place_ticket"
                          data-affiliate-position={index}
                          data-affiliate-label={place.ticketLabel}
                        >
                          {place.ticketLabel} <span aria-hidden="true">↗</span>
                        </a>
                      );
                    })() : null}
                    <a
                      className="guide-place-link"
                      href={place.mapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {place.mapLabel} ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}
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
                    <table className={tableHasAffiliate ? "has-action-col" : undefined}>
                      <caption id={`table-caption-${index}`}>{table.caption}</caption>
                      <thead>
                        <tr>
                          {table.columns.map((column) => <th key={column} scope="col">{column}</th>)}
                          {tableHasAffiliate && <th scope="col" className="guide-table-action-col">預訂連結</th>}
                        </tr>
                      </thead>
                      <tbody>{table.rows.map(([name, ...cells], rowIndex) => {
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
                                  data-affiliate-position={rowIndex}
                                  data-affiliate-label={name}
                                >
                                  {name} ↗
                                </a>
                              ) : (
                                name
                              )}
                            </th>
                            {cells.map((cell, i) => <td key={i}>{cell}</td>)}
                            {tableHasAffiliate && (
                              <td className="guide-table-action-cell">
                                {merchantLink ? (
                                  <a
                                    className="guide-table-cta"
                                    href={merchantLink.href}
                                    target="_blank"
                                    rel="sponsored noopener noreferrer"
                                    data-affiliate-subid={merchantLink.subId}
                                    data-affiliate-merchant={merchantLink.merchant}
                                    data-affiliate-surface="travel"
                                    data-affiliate-slug={guide.slug}
                                    data-affiliate-variant="table"
                                    data-affiliate-position={rowIndex}
                                    data-affiliate-label={`${name} 查即時票價`}
                                  >
                                    查即時票價 <span aria-hidden="true">↗</span>
                                  </a>
                                ) : (
                                  <span className="guide-table-cta-muted" aria-hidden="true">—</span>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  </div>
                  {tableHasAffiliate && (
                    <p className="guide-small">
                      表格內預訂連結含聯盟分潤，不影響您的購買價格。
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
          <TestList city={guide.city} guideSlug={guide.slug} lang="zh-Hant" />
        </aside>
      </article>
      <BookingCta surface="travel" slug={guide.slug} locale="zh-Hant" title={`${guide.city}熱門票券與行程預訂`} variant="card" />
      <nav className="guide-related" aria-label="更多旅行攻略">
        <h2>延伸閱讀：更多旅行攻略</h2>
        {relatedGuides.map((entry) => (
          <a key={entry.slug} href={travelPath(entry.slug)}>
            {entry.region}・{entry.city}｜{entry.title}
          </a>
        ))}
        <a href={TRAVEL_ROOT}>所有旅行攻略 →</a>
        <a href={EN_TRAVEL_ROOT} hrefLang="en" lang="en">English Travel Guides →</a>
      </nav>
      {ticketPlaces.length > 0 ? (
        <MobileStickyTicketBar
          locale="zh-Hant"
          hookText={stickyHookText}
          ctaLabel={stickyCtaLabel}
          targetId="places"
        />
      ) : null}
    </main>
  );
}
