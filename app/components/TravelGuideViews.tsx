import { notFound } from "next/navigation";
import {
  EN_TRAVEL_ROOT,
  TRAVEL_ROOT,
  enTravelGuides,
  enTravelPath,
  travelGuides,
  travelMetadata,
  travelPath,
  type TravelGuide,
  type TravelGuideTranslation,
} from "../zh-tw/travel/content";
import {
  getTravelMerchantLink,
  resolveAffiliateParagraphLink,
} from "../../lib/affiliates";
import { getTravelCover } from "../../lib/editorial-covers";
import { DUPLICATE_TRAVEL_CANONICAL_REDIRECTS } from "../../lib/canonical-redirects.mjs";
import { SITE_ORIGIN } from "../../lib/site-content";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import BookingCta from "./BookingCta";
import MobileStickyTicketBar from "./MobileStickyTicketBar";
import PostGallery from "./PostGallery";
import TestList from "../TestList";
import { APP_STORE_URL } from "../site";

export type TravelLocale = "zh-Hant" | "en";

const DEFAULT_SHARE_IMAGE = `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;

const INDEX_COPY: Record<
  TravelLocale,
  {
    root: string;
    title: string;
    schemaName: string;
    description: string;
    backHref: string;
    backLabel: string;
    eyebrow: string;
    countLabel: (n: number) => string;
    lead: string;
    relatedAria: string;
    readLabel: string;
    emptyText: string;
  }
> = {
  "zh-Hant": {
    root: TRAVEL_ROOT,
    title: "旅行攻略",
    schemaName: "旅行攻略｜Savvy",
    description:
      "精選上海、台北、釜山、福岡、巴黎與凱恩斯等城市的自由行攻略，整理必吃名店清單、住宿選區、Klook 與 Trip.com 門票住宿預訂及散步動線。",
    backHref: "/",
    backLabel: "← 回到 Savvy",
    eyebrow: "Savvy 城市與旅行特輯",
    countLabel: (n) => `${n} 篇攻略`,
    lead: "精選上海、台北、釜山、福岡、巴黎與凱恩斯的散步動線、美食清單與票券交通比較。",
    relatedAria: "更多攻略",
    readLabel: "閱讀攻略 →",
    emptyText: "旅行攻略整理中。",
  },
  en: {
    root: EN_TRAVEL_ROOT,
    title: "Travel Guides",
    schemaName: "Travel Guides | Savvy",
    description:
      "Curated Shanghai and Taipei food & city guides with local Chinese taxi addresses, Metro exits, Trip.com hotel picks, Klook Shanghai Disneyland & pass comparisons, and Savvy early-access map lists.",
    backHref: "/?lang=en",
    backLabel: "← Back to Savvy",
    eyebrow: "Savvy Cross-Strait Food & City Curation",
    countLabel: (n) => `${n} Guides`,
    lead: "Walkable Shanghai and Taipei food itineraries with local taxi addresses, Metro exits, and ticket comparisons.",
    relatedAria: "More resources",
    readLabel: "Read guide →",
    emptyText: "English guides are being prepared.",
  },
};

export function getTravelIndexMetadata(locale: TravelLocale) {
  const copy = INDEX_COPY[locale];
  return travelMetadata(copy.title, copy.description, copy.root, {
    locale,
    zhPath: TRAVEL_ROOT,
    enPath: EN_TRAVEL_ROOT,
  });
}

export function TravelIndexView({ locale }: { locale: TravelLocale }) {
  const isEn = locale === "en";
  const copy = INDEX_COPY[locale];
  const guides = (isEn ? enTravelGuides : travelGuides).filter(
    (entry) => !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, entry.slug),
  );
  const url = `${SITE_ORIGIN}${copy.root}`;
  const itemPath = (slug: string) => (isEn ? enTravelPath(slug) : travelPath(slug));
  const pick = (guide: TravelGuide) => (isEn && guide.en ? guide.en : guide);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: copy.schemaName,
        description: copy.description,
        url,
        inLanguage: locale,
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        numberOfItems: guides.length,
        itemListElement: guides.map((guide, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: pick(guide).title,
          url: `${SITE_ORIGIN}${itemPath(guide.slug)}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: copy.title, item: url },
        ],
      },
    ],
  };

  return (
    <main className="guide-shell" lang={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href={copy.backHref}>{copy.backLabel}</a>
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">{copy.eyebrow}</p>
          <span className="guide-header-count">{copy.countLabel(guides.length)}</span>
        </div>
        <h1 className="guide-title">{copy.title}</h1>
        <p className="guide-lead">{copy.lead}</p>
      </header>
      <nav className="guide-related guide-related--inline" aria-label={copy.relatedAria}>
        {isEn ? (
          <>
            <a href={TRAVEL_ROOT} hrefLang="zh-Hant" lang="zh-Hant">繁體中文旅行攻略 →</a>
            <a href="/metro?lang=en">Taipei &amp; Shanghai Metro Food Maps →</a>
          </>
        ) : (
          <>
            <a href="/explore">無業配創作者地圖</a>
            <a href={EN_TRAVEL_ROOT} hrefLang="en" lang="en">English Travel Guides →</a>
            <a href="/metro">台北、上海捷運美食</a>
            <a href="/zh-tw/posts">城市貼文</a>
            <a href="/zh-tw/guides">收藏整理指南</a>
          </>
        )}
      </nav>
      {guides.length ? (
        <div className="guide-grid">
          {guides.map((guide, index) => {
            const localized = pick(guide);
            const cover = getTravelCover(guide.slug, guide.region, guide.city);
            return (
              <a className="guide-card guide-card--visual" key={guide.slug} href={itemPath(guide.slug)}>
                {cover.kind === "photo" ? (
                  <div className="guide-card-media">
                    <img
                      src={cover.src}
                      alt={isEn ? (cover.altEn ?? cover.alt) : cover.alt}
                      width={cover.width}
                      height={cover.height}
                      style={cover.objectPosition ? { objectPosition: cover.objectPosition } : undefined}
                      loading={index < 3 ? "eager" : "lazy"}
                      decoding="async"
                    />
                    <span className="guide-card-tag">{localized.region} · {localized.city}</span>
                  </div>
                ) : (
                  <div className="guide-card-plate" data-tone={cover.tone}>
                    <span className="guide-card-tag">{localized.region} · {localized.city}</span>
                    <span className="guide-card-plate-code" aria-hidden="true">{cover.code}</span>
                    <span className="guide-card-plate-sub">
                      {isEn ? (cover.subtitleEn ?? cover.subtitle) : cover.subtitle}
                    </span>
                  </div>
                )}
                <div className="guide-card-body">
                  <h2>{localized.title}</h2>
                  <p className="guide-card-desc">{localized.description}</p>
                  <div className="guide-card-foot">
                    <span className="guide-read">{copy.readLabel}</span>
                    <time className="guide-card-date" dateTime={guide.date}>{guide.date}</time>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      ) : (
        <p>{copy.emptyText}</p>
      )}
    </main>
  );
}

function findGuideForLocale(slug: string, locale: TravelLocale): {
  guide: TravelGuide;
  content: TravelGuideTranslation;
} {
  if (locale === "en") {
    const guide = enTravelGuides.find((entry) => entry.slug === slug);
    if (!guide) notFound();
    return { guide, content: guide.en };
  }
  const guide = travelGuides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  return { guide, content: guide };
}

export function getTravelGuideMetadata(slug: string, locale: TravelLocale) {
  const { guide, content } = findGuideForLocale(slug, locale);
  const zhPath = travelPath(guide.slug);
  const enPath = enTravelPath(guide.slug);
  const canonicalPath = locale === "en" ? enPath : zhPath;
  return travelMetadata(content.title, content.description, canonicalPath, {
    locale,
    ...(!guide.enOnly && (locale === "en" || guide.en) ? { zhPath, enPath } : {}),
    ...(guide.images?.[0] ? { cover: guide.images[0] } : {}),
  });
}

function getStickyCopy(slug: string, ticketCount: number, isHotel: boolean, isEn: boolean) {
  const isExhibition = slug === "taipei-dec-2026-exhibitions";
  if (isEn) {
    const hookText = isExhibition
      ? "6 exhibitions from NT$280"
      : slug === "shanghai-disney-hotels"
        ? "6 Disney hotels from ¥300/night"
        : slug === "taiwan-theme-parks"
          ? "5 Taiwan theme parks + 4 resort stays"
          : slug === "north-taiwan-hot-springs"
            ? "6 North Taiwan hot springs + 3 resorts"
            : isHotel
              ? `${ticketCount} curated hotels`
              : `${ticketCount} curated booking picks`;
    return {
      hookText,
      ctaLabel: isHotel
        ? "Compare hotels ↓"
        : isExhibition
          ? "Pick exhibition ↓"
          : "Compare tickets ↓",
    };
  }
  const hookText = isExhibition
    ? "6 檔特展早鳥票 $280 起"
    : slug === "shanghai-disney-hotels"
      ? "6 間住宿 NT$1,350 起即時查價"
      : slug === "taiwan-theme-parks"
        ? "5 大樂園優惠票＋4 間園區飯店"
        : slug === "north-taiwan-hot-springs"
          ? "6 間泡湯湯屋＋3 間溫泉飯店"
          : slug === "taipei-nye-101-hotels"
            ? "5 間 101 跨年煙火飯店即時查價"
            : slug === "shanghai-nye-hotels"
              ? "6 間外灘／靜安跨年飯店查價"
              : slug === "harbin-ice-snow-world"
                ? "冰雪大世界門票＋5 間中央大街飯店"
                : isHotel
                  ? `${ticketCount} 間精選住宿即時查價`
                  : `${ticketCount} 處精選票券線上預訂`;
  return {
    hookText,
    ctaLabel: isHotel
      ? "挑飯店快速查價 ↓"
      : isExhibition
        ? "選展快速購票 ↓"
        : "看精選票券 ↓",
  };
}

const REGION_TO_COUNTRY_CODE: Record<string, string> = {
  台灣: "TW",
  Taiwan: "TW",
  中國: "CN",
  China: "CN",
  日本: "JP",
  Japan: "JP",
  韓國: "KR",
  "South Korea": "KR",
  法國: "FR",
  France: "FR",
  英國: "GB",
  UK: "GB",
  美國: "US",
  USA: "US",
  義大利: "IT",
  Italy: "IT",
  西班牙: "ES",
  Spain: "ES",
  澳洲: "AU",
  Australia: "AU",
  香港: "HK",
  "Hong Kong": "HK",
};

function inferPlaceSchemaType(
  place: NonNullable<TravelGuide["places"]>[number],
  slug: string,
): "Hotel" | "TouristAttraction" | "Restaurant" | "Place" {
  const hint = `${place.category} ${place.categoryEn} ${place.name} ${place.nameEn} ${slug}`.toLowerCase();
  if (/飯店|酒店|旅館|旅宿|住宿|民宿|hotel|resort|stay|inn/.test(hint)) {
    return "Hotel";
  }
  if (/樂園|特展|展覽|溫泉|湯屋|景點|纜車|鐵塔|遊船|博物館|park|exhibition|museum|hot spring|spa|attraction|tower|cruise/.test(hint)) {
    return "TouristAttraction";
  }
  if (/美食|麵|早餐|豆漿|飯|火鍋|夜市|餐廳|小吃|甜湯|湯圓|咖啡|市場|冰|food|noodle|breakfast|restaurant|market|soup|ramen|cafe|eats|dining|bistro|tapas/.test(hint)) {
    return "Restaurant";
  }
  return "Place";
}

function extractPriceRangeHint(text: string): string | undefined {
  const match = text.match(/(?:NT\$|¥|€|£|\$|RMB)\s?\d[\d,]*(?:\s*[–\-~～]\s*(?:NT\$|¥|€|£|\$|RMB)?\s?\d[\d,]*)?\+?/);
  return match ? match[0].trim() : undefined;
}

function buildTravelPlacesItemList(
  guide: TravelGuide,
  content: TravelGuideTranslation,
  canonical: string,
  isEn: boolean,
) {
  if (!guide.places?.length) return [];
  const countryCode = REGION_TO_COUNTRY_CODE[guide.region] ?? REGION_TO_COUNTRY_CODE[content.region];
  return [
    {
      "@type": "ItemList",
      "@id": `${canonical}#places-list`,
      name: content.title,
      numberOfItems: guide.places.length,
      itemListElement: guide.places.map((place, index) => {
        const schemaType = inferPlaceSchemaType(place, guide.slug);
        const primaryName = isEn ? place.nameEn : place.name;
        const altName = isEn ? place.name : place.nameEn;
        const curation = isEn ? place.curationEn : place.curation;
        const priceRange = extractPriceRangeHint(curation);
        const item: Record<string, unknown> = {
          "@type": schemaType,
          name: primaryName,
          ...(altName && altName !== primaryName ? { alternateName: altName } : {}),
          description: curation,
          address: {
            "@type": "PostalAddress",
            streetAddress: place.localAddress,
            addressLocality: content.city,
            ...(countryCode ? { addressCountry: countryCode } : {}),
          },
          url: place.mapHref,
          ...(priceRange ? { priceRange } : {}),
          ...(schemaType === "Restaurant"
            ? { servesCuisine: isEn ? place.categoryEn : place.category }
            : {}),
        };
        return {
          "@type": "ListItem",
          position: index + 1,
          item,
        };
      }),
    },
  ];
}

export function TravelGuideView({ slug, locale }: { slug: string; locale: TravelLocale }) {
  const isEn = locale === "en";
  const { guide, content } = findGuideForLocale(slug, locale);
  const root = isEn ? EN_TRAVEL_ROOT : TRAVEL_ROOT;
  const canonical = SITE_ORIGIN + (isEn ? enTravelPath(guide.slug) : travelPath(guide.slug));
  const ticketPlaces = guide.places?.filter((place) => Boolean(place.ticketHref)) ?? [];
  const isHotelBookingGuide =
    ticketPlaces.length > 0 &&
    ticketPlaces.every((place) => place.ticketHref?.includes("trip.com/hotels"));
  const { hookText: stickyHookText, ctaLabel: stickyCtaLabel } = getStickyCopy(
    guide.slug,
    ticketPlaces.length,
    isHotelBookingGuide,
    isEn,
  );

  const liveZhGuides = travelGuides.filter(
    (entry) => !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, entry.slug),
  );
  const relatedGuides = isEn
    ? enTravelGuides
        .filter(
          (entry) =>
            entry.slug !== guide.slug &&
            !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, entry.slug),
        )
        .slice(0, 4)
        .map((entry) => ({
          slug: entry.slug,
          href: enTravelPath(entry.slug),
          label: `${entry.en.region} · ${entry.en.city} | ${entry.en.title}`,
        }))
    : [
        ...liveZhGuides.filter(
          (entry) =>
            entry.slug !== guide.slug &&
            (entry.city === guide.city || entry.region === guide.region),
        ),
        ...liveZhGuides.filter(
          (entry) =>
            entry.slug !== guide.slug &&
            entry.city !== guide.city &&
            entry.region !== guide.region,
        ),
      ]
        .slice(0, 4)
        .map((entry) => ({
          slug: entry.slug,
          href: travelPath(entry.slug),
          label: `${entry.region}・${entry.city}｜${entry.title}`,
        }));

  const faqNodes = content.faqs?.length
    ? [
        {
          "@type": "FAQPage",
          "@id": `${canonical}#faq`,
          url: canonical,
          inLanguage: locale,
          mainEntity: content.faqs.map(({ q, a }) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        },
      ]
    : [];

  const placesItemListNodes = buildTravelPlacesItemList(guide, content, canonical, isEn);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${canonical}#article`,
        headline: content.title,
        description: content.description,
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: locale,
        datePublished: guide.date,
        dateModified: guide.date,
        image: guide.images?.length
          ? guide.images.map((image) => SITE_ORIGIN + image.src)
          : DEFAULT_SHARE_IMAGE,
        author: { "@type": "Organization", name: "Savvy", url: SITE_ORIGIN },
        publisher: {
          "@type": "Organization",
          name: "Savvy",
          url: SITE_ORIGIN,
          logo: { "@type": "ImageObject", url: DEFAULT_SHARE_IMAGE },
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: isEn ? "Travel Guides" : "旅行攻略",
            item: `${SITE_ORIGIN}${root}`,
          },
          { "@type": "ListItem", position: 3, name: content.title, item: canonical },
        ],
      },
      ...placesItemListNodes,
      ...faqNodes,
    ],
  };

  const isChineseRegion = guide.region === "中國" || guide.region === "台灣";
  const placesHeading = isEn
    ? isChineseRegion
      ? "Curated Places (with Local Chinese Taxi Addresses)"
      : "Curated Places (with Local Addresses & Transit)"
    : "精選地點清單（含當地地址與導航）";
  const merchantOpts = isEn ? { locale: "en" as const } : undefined;
  let paragraphAffiliateCounter = 0;

  return (
    <main className="guide-shell guide-article" lang={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href={root}>{isEn ? "← Travel Guides" : "← 旅行攻略"}</a>
      <article>
        <header className="guide-header">
          <p className="guide-eyebrow">{content.region} · {content.city}</p>
          <h1 className="guide-title">{content.title}</h1>
          <p className="guide-lead">{content.description}</p>
          <p className="guide-small">
            {isEn ? "Savvy · Curated " : "Savvy · 資料整理於 "}
            <time dateTime={guide.date}>{guide.date}</time>
          </p>
          {isEn ? (
            !guide.enOnly ? (
              <p className="guide-lang-switch">
                <a href={travelPath(guide.slug)} hrefLang="zh-Hant" lang="zh-Hant">閱讀繁體中文版 →</a>
              </p>
            ) : null
          ) : guide.en ? (
            <p className="guide-lang-switch">
              <a href={enTravelPath(guide.slug)} hrefLang="en" lang="en">Read in English →</a>
            </p>
          ) : null}
        </header>
        {guide.images?.length ? (
          <PostGallery
            images={guide.images}
            headingId="travel-gallery-heading"
            heading={isEn ? "Visual Guide Cards" : "特展圖卡總覽"}
            subtitle={
              isEn
                ? `${guide.images.length} cards · Swipe to browse, click to enlarge`
                : `共 ${guide.images.length} 張 · 左右滑看，點圖放大`
            }
            regionLabel={isEn ? "Guide gallery cards, scroll horizontally" : "攻略圖卡，可左右捲動"}
            locale={locale}
          />
        ) : null}
        {content.tldr?.length ? (
          <aside className="guide-tldr" aria-label={isEn ? "TL;DR Quick Takeaways" : "TL;DR 快速結論"}>
            <h2>{isEn ? "TL;DR Quick Takeaways" : "TL;DR 快速結論"}</h2>
            <ul>
              {content.tldr.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </aside>
        ) : null}
        <BookingCta
          surface="travel"
          slug={guide.slug}
          locale={locale}
          title={isEn ? `Quick ${content.city} Tickets, Hotels & eSIM` : `${content.city}快速訂票與上網`}
          variant="pill"
        />
        <nav className="guide-toc" aria-label={isEn ? "Table of contents" : "文章目錄"}>
          <ol>
            {guide.places?.length ? (
              <li><a href="#places">{placesHeading}</a></li>
            ) : null}
            {content.sections.map((section, index) => (
              <li key={section.heading}><a href={`#section-${index + 1}`}>{section.heading}</a></li>
            ))}
          </ol>
        </nav>
        {guide.places?.length ? (
          <section className="guide-section" id="places">
            <h2>{placesHeading}</h2>
            <div className="guide-places">
              {guide.places.map((place, index) => {
                const ticketLabel = isEn ? place.ticketLabelEn : place.ticketLabel;
                const metroText = isEn ? place.metroEn : place.metro;
                const resolvedTicket = place.ticketHref
                  ? resolveAffiliateParagraphLink(place.ticketHref, {
                      slug: guide.slug,
                      index: index + 1,
                      locale,
                    })
                  : null;
                const placeMerchant = resolvedTicket?.merchant ?? null;
                const ticketHref = resolvedTicket?.href ?? place.ticketHref;
                const ticketSubId =
                  resolvedTicket?.subId ?? `travel_${guide.slug}_place_${index + 1}_${placeMerchant ?? "ext"}`;
                return (
                  <div className="guide-place-card" key={isEn ? place.nameEn : place.name}>
                    <div className="guide-place-top">
                      <h3>
                        {isEn ? place.nameEn : place.name}
                        <span className="guide-place-sub" lang={isEn ? "zh-Hant" : "en"}>
                          {isEn ? place.name : place.nameEn}
                        </span>
                      </h3>
                      <span className="guide-place-badge">{isEn ? place.categoryEn : place.category}</span>
                    </div>
                    <p className="guide-place-curation">{isEn ? place.curationEn : place.curation}</p>
                    <p className="guide-place-local">
                      {isEn ? (
                        isChineseRegion ? (
                          <>
                            <strong>Show driver / Amap:</strong>{" "}
                            <span lang="zh">{place.localName} · {place.localAddress}</span>
                          </>
                        ) : (
                          <>
                            <strong>Address:</strong>{" "}
                            <span>{place.localName} · {place.localAddress}</span>
                          </>
                        )
                      ) : (
                        <>
                          <strong>當地店名與地址（計程車／導航）：</strong>
                          <span>{place.localName} · {place.localAddress}</span>
                        </>
                      )}
                    </p>
                    {metroText ? (
                      <p className="guide-place-metro">{isEn ? `Transit: ${metroText}` : `交通：${metroText}`}</p>
                    ) : null}
                    <div className="guide-place-actions">
                      {ticketHref && ticketLabel && placeMerchant ? (
                        <a
                          className="guide-place-ticket"
                          href={ticketHref}
                          target="_blank"
                          rel="sponsored noopener noreferrer"
                          data-affiliate-subid={ticketSubId}
                          data-affiliate-merchant={placeMerchant}
                          data-affiliate-surface="travel"
                          data-affiliate-slug={guide.slug}
                          data-affiliate-variant="place_ticket"
                          data-affiliate-position={index}
                          data-affiliate-label={ticketLabel}
                        >
                          {ticketLabel} <span aria-hidden="true">↗</span>
                        </a>
                      ) : null}
                      <a
                        className="guide-place-link"
                        href={place.mapHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {isEn ? place.mapLabelEn : place.mapLabel} ↗
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}
        {content.sections.map(({ heading, paragraphs, table }, index) => {
          const tableHasAffiliate = Boolean(
            table?.rows.some(([name]) => Boolean(getTravelMerchantLink(guide.slug, name, merchantOpts))),
          );
          return (
            <section className="guide-section" id={`section-${index + 1}`} key={heading}>
              <h2>{heading}</h2>
              {paragraphs.map(({ text, links }) => (
                <p key={text}>
                  {text}
                  {links?.map(({ label, href }) => {
                    const resolved = resolveAffiliateParagraphLink(href, {
                      slug: guide.slug,
                      index: paragraphAffiliateCounter + 1,
                      locale,
                    });
                    if (resolved) {
                      const pos = paragraphAffiliateCounter;
                      paragraphAffiliateCounter += 1;
                      return (
                        <span key={href}>
                          {" "}
                          <a
                            href={resolved.href}
                            target="_blank"
                            rel="sponsored noopener noreferrer"
                            data-affiliate-subid={resolved.subId}
                            data-affiliate-merchant={resolved.merchant}
                            data-affiliate-surface="travel"
                            data-affiliate-slug={guide.slug}
                            data-affiliate-variant="paragraph"
                            data-affiliate-position={pos}
                            data-affiliate-label={label}
                          >
                            {label} <span aria-hidden="true">↗</span>
                          </a>
                        </span>
                      );
                    }
                    const isExternal = /^https?:\/\//i.test(href) && !href.startsWith(SITE_ORIGIN);
                    return (
                      <span key={href}>
                        {" "}
                        {isExternal ? (
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            {label} <span aria-hidden="true">↗</span>
                          </a>
                        ) : (
                          <a href={href}>{label}</a>
                        )}
                      </span>
                    );
                  })}
                </p>
              ))}
              {table && (
                <>
                  <div className="guide-table-scroll" role="region" aria-labelledby={`table-caption-${index}`} tabIndex={0}>
                    <table className={tableHasAffiliate ? "has-action-col" : undefined}>
                      <caption id={`table-caption-${index}`}>{table.caption}</caption>
                      <thead>
                        <tr>
                          {table.columns.map((column) => (
                            <th key={column} scope="col">{column}</th>
                          ))}
                          {tableHasAffiliate && (
                            <th scope="col" className="guide-table-action-col">{isEn ? "Book" : "預訂連結"}</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map(([name, ...cells], rowIndex) => {
                          const merchantLink = getTravelMerchantLink(guide.slug, name, merchantOpts);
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
                              {cells.map((cell, i) => (
                                <td key={i}>{cell}</td>
                              ))}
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
                                      data-affiliate-label={isEn ? `${name} Check price` : `${name} 查即時票價`}
                                    >
                                      {isEn ? "Check price" : "查即時票價"} <span aria-hidden="true">↗</span>
                                    </a>
                                  ) : (
                                    <span className="guide-table-cta-muted" aria-hidden="true">—</span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {tableHasAffiliate && (
                    <p className="guide-small">
                      {isEn
                        ? "Booking links in this table include affiliate links at no extra cost to you."
                        : "表格內預訂連結含聯盟分潤，不影響您的購買價格。"}
                    </p>
                  )}
                </>
              )}
            </section>
          );
        })}
        {content.faqs?.length ? (
          <section className="guide-section" id="faq">
            <h2>{isEn ? "Frequently Asked Questions" : "常見問題"}</h2>
            {content.faqs.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}
          </section>
        ) : null}
        <aside className="guide-next" aria-label={isEn ? "Next step" : "下一步"}>
          <h2>{isEn ? "Save Every Spot to Your Own Map" : "把想去的地點存進自己的地圖"}</h2>
          <p>
            {isEn
              ? "Pre-order Savvy on the App Store for launch day, or join TestFlight today to turn food guides and social saves into one clean personal map."
              : "現在就到 App Store 免費預購 Savvy，或加入 TestFlight 搶先試用，把社群與攻略裡的地點整理成你的私人地圖。"}
          </p>
          <div className="food-map-actions">
            <a
              className="guide-button"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {isEn ? "Pre-Order on the App Store ↗" : "App Store 免費預購 ↗"}
            </a>
            <TestList city={content.city} guideSlug={guide.slug} lang={locale} />
          </div>
        </aside>
      </article>
      <BookingCta
        surface="travel"
        slug={guide.slug}
        locale={locale}
        title={isEn ? `Book ${content.city} Hotels, Tickets & eSIM` : `${content.city}熱門票券與行程預訂`}
        variant="card"
      />
      <nav className="guide-related" aria-label={isEn ? "More travel guides" : "更多旅行攻略"}>
        <h2>{isEn ? "Related Travel Guides" : "延伸閱讀：更多旅行攻略"}</h2>
        {relatedGuides.map((entry) => (
          <a key={entry.slug} href={entry.href}>{entry.label}</a>
        ))}
        {isEn ? (
          <>
            <a href={EN_TRAVEL_ROOT}>All English Travel Guides →</a>
            <a href={travelPath(guide.slug)} hrefLang="zh-Hant" lang="zh-Hant">閱讀繁體中文版 →</a>
          </>
        ) : (
          <>
            <a href={TRAVEL_ROOT}>所有旅行攻略 →</a>
            <a href={EN_TRAVEL_ROOT} hrefLang="en" lang="en">English Travel Guides →</a>
          </>
        )}
      </nav>
      {ticketPlaces.length > 0 ? (
        <MobileStickyTicketBar
          locale={locale}
          hookText={stickyHookText}
          ctaLabel={stickyCtaLabel}
          targetId="places"
        />
      ) : null}
    </main>
  );
}
