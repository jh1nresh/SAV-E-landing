import { notFound } from "next/navigation";
import TestList from "../../../TestList";
import { getAppCtaCopy } from "../../../../lib/release-state.mjs";
import { APP_STORE_URL } from "../../../site";
import {
  EN_GUIDE_ROOT,
  SITE_ORIGIN,
  enGuideMetadata,
  enGuidePath,
  enGuides,
  zhCounterpartPath,
} from "../content";
import "../../../zh-tw/guides/guides.css";
import { organizingGuideSchema, serializeGuideSchema } from "../../../../lib/organizing-guide-schema.mjs";
import BookingCta from "../../../components/BookingCta";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return enGuides.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const guide = enGuides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  return enGuideMetadata(
    guide.title,
    guide.description,
    enGuidePath(slug),
    zhCounterpartPath(guide.zhSlug),
  );
}

export default async function EnglishGuidePage({ params }: Props) {
  const { slug } = await params;
  const guide = enGuides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  const zhPath = zhCounterpartPath(guide.zhSlug);

  return (
    <main className="guide-shell guide-article" lang="en">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeGuideSchema(organizingGuideSchema(guide, SITE_ORIGIN, { locale: "en" })),
        }}
      />
      <a className="guide-back" href={EN_GUIDE_ROOT}>← Guides</a>
      <article>
        <header className="guide-header">
          <p className="guide-eyebrow">SAVVY FIELD NOTES</p>
          <h1 className="guide-title">{guide.title.replace(/\s*\|\s*Savvy$/, "")}</h1>
          <p className="guide-lead">{guide.directAnswer}</p>
          <p className="guide-small">
            Curated &amp; field-verified by <a href="/about">Jhin (Savvy Editorial)</a> · Updated{" "}
            <time dateTime={guide.updatedAt}>{guide.updatedAt}</time>
          </p>
          {zhPath ? (
            <p className="guide-lang-switch">
              <a href={zhPath} hrefLang="zh-Hant" lang="zh-Hant">閱讀繁體中文版 →</a>
            </p>
          ) : null}
          <p className="guide-version">{guide.disclosure}</p>
        </header>
        {"tldr" in guide && Array.isArray(guide.tldr) && guide.tldr.length > 0 ? (
          <aside className="guide-tldr" aria-label="TL;DR Key Findings">
            <h2>TL;DR Key Findings ({guide.updatedAt})</h2>
            <ul>
              {guide.tldr.map((point: string) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </aside>
        ) : null}
        {guide.sections.length > 0 ? (
          <nav className="guide-toc" aria-label="Table of contents">
            <p>In this guide</p>
            <ol>
              {guide.sections.map((section, index) => (
                <li key={section.heading}>
                  <a href={`#step-${index}`}>{section.heading}</a>
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        {guide.sections.map((section, index) => (
          <section className="guide-section" id={`step-${index}`} key={section.heading}>
            <h2>{section.heading}</h2>
            {section.blocks.map((block, blockIndex) => {
              const key = `${index}-${blockIndex}`;
              if (block.type === "steps" && "items" in block) {
                return (
                  <ol key={key}>
                    {block.items?.map((item, itemIndex) => (
                      <li id={`instruction-${index}-${blockIndex}-${itemIndex}`} key={item}>
                        {item}
                      </li>
                    ))}
                  </ol>
                );
              }
              if (block.type === "question" && "text" in block) {
                return <h3 key={key}>{block.text}</h3>;
              }
              if (block.type === "subheading" && "text" in block) {
                return <h3 key={key}>{block.text}</h3>;
              }
              if (block.type === "figure" && "src" in block && block.src) {
                return (
                  <figure className="guide-figure" key={key}>
                    <img
                      src={block.src}
                      alt={"alt" in block && block.alt ? block.alt : ""}
                      width={"width" in block && block.width ? block.width : 851}
                      height={"height" in block && block.height ? block.height : 1848}
                      loading="lazy"
                    />
                    {"caption" in block && block.caption ? (
                      <figcaption>{block.caption}</figcaption>
                    ) : null}
                  </figure>
                );
              }
              if (block.type === "table" && "rows" in block && block.rows?.length) {
                const caption =
                  "caption" in block && block.caption
                    ? block.caption
                    : "Comparison of Reels-to-map restaurant apps";
                const cols = block.rows[0].length;
                return (
                  <div
                    className={cols >= 5 ? "guide-table-scroll guide-table-scroll--wide" : "guide-table-scroll"}
                    role="region"
                    aria-labelledby={`en-guide-table-${index}-${blockIndex}`}
                    tabIndex={0}
                    key={key}
                  >
                    <table className={cols > 2 ? "guide-table--multi" : undefined}>
                      <caption id={`en-guide-table-${index}-${blockIndex}`}>{caption}</caption>
                      <thead>
                        <tr>
                          {block.rows[0].map((cell) => (
                            <th scope="col" key={cell}>{cell}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.rows.slice(1).map((row) => (
                          <tr key={row[0]}>
                            <th scope="row">{row[0]}</th>
                            {row.slice(1).map((cell, cellIndex) => (
                              <td key={cellIndex}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }
              return <p key={key}>{"text" in block ? block.text : ""}</p>;
            })}
          </section>
        ))}
        <aside className="guide-next" aria-label="Try Savvy">
          <h2>Test it with one saved Reel</h2>
          <p>
            Savvy: Save Places (iOS, zero ads) turns Reels, TikTok, Threads, Xiaohongshu,
            screenshots, and notes into one private map—confirming every branch before it pins.
            Free includes 50 saved places and 10 daily Savvy AI requests; optional Savvy Pro
            ($6.99/mo or $39.99/yr US base, 7-day free trial) unlocks unlimited places and AI. You
            can also open the <a href="/explore?tab=planner">no-login browser trip planner</a> right now.
          </p>
          <div className="food-map-actions">
            <a
              className="guide-button"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {getAppCtaCopy("en").storePrimaryLabel} ↗
            </a>
            <TestList guideSlug={slug} lang="en" />
          </div>
          <p className="guide-small">
            {getAppCtaCopy("en").storeSubnote} No private collections are uploaded on this website.
          </p>
        </aside>
      </article>
      <BookingCta surface="guide" slug={slug} locale="en" variant="card" />
      <nav className="guide-related" aria-label="Continue exploring">
        <h2>Explore more on Savvy</h2>
        {zhPath ? (
          <a href={zhPath} hrefLang="zh-Hant" lang="zh-Hant">
            閱讀繁體中文版 →
          </a>
        ) : null}
        {enGuides
          .filter((entry) => entry.slug !== slug)
          .map((entry) => (
            <a key={entry.slug} href={enGuidePath(entry.slug)}>
              {entry.label} →
            </a>
          ))}
        <a href="/en/travel">English Food &amp; Travel Guides →</a>
        <a href="/explore?lang=en">Unbiased Creator Food Map →</a>
        <a href="/en/metro">Taipei &amp; Shanghai MRT Food Guides →</a>
      </nav>
    </main>
  );
}
