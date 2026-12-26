import { notFound } from "next/navigation";
import TestList from "../../../TestList";
import { getAppCtaCopy } from "../../../../lib/release-state.mjs";
import { APP_STORE_URL } from "../../../site";
import { GUIDE_EN_SLUGS, GUIDE_ROOT, SITE_ORIGIN, guideMetadata, guidePath, guides } from "../content";
import { enGuidePath } from "../../../en/guides/content";
import "../guides.css";
import { organizingGuideSchema, serializeGuideSchema } from "../../../../lib/organizing-guide-schema.mjs";
import BookingCta from "../../../components/BookingCta";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const guide = guides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  const enSlug = GUIDE_EN_SLUGS[slug];
  return guideMetadata(guide.title, guide.description, guidePath(slug), enSlug ? enGuidePath(enSlug) : undefined);
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params;
  const guide = guides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  const enSlug = GUIDE_EN_SLUGS[slug];
  const enHref = enSlug ? enGuidePath(enSlug) : undefined;
  return (
    <main className="guide-shell guide-article" lang="zh-Hant">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeGuideSchema(organizingGuideSchema(guide, SITE_ORIGIN)) }} />
      <a className="guide-back" href={GUIDE_ROOT}>← 收藏整理指南</a>
      <article>
        <header className="guide-header">
          <p className="guide-eyebrow">SAVVY FIELD NOTES</p>
          <h1 className="guide-title">{guide.title.replace(/｜Savvy$/, "")}</h1>
          <p className="guide-lead">{guide.description}</p>
          <p className="guide-small">
            實測整理與核對：<a href="/about">Jhin（Savvy 編輯部）</a> · 更新於{" "}
            <time dateTime={guide.updatedAt}>{guide.updatedAt}</time> · iOS 操作參考
          </p>
          {enHref ? (
            <p className="guide-lang-switch">
              <a href={enHref} hrefLang="en" lang="en">Read in English →</a>
            </p>
          ) : null}
          <p className="guide-version">各項入口可能依測試版本而異。若你的版本沒有文中功能，先<a href="/support">查看支援資訊</a>；不要為了套用步驟而分享完整私人資料。</p>
        </header>
        {"tldr" in guide && Array.isArray(guide.tldr) && guide.tldr.length > 0 ? (
          <aside className="guide-tldr" aria-label="TL;DR 核心數據摘要">
            <h2>TL;DR 核心數據摘要（{guide.updatedAt}）</h2>
            <ul>
              {guide.tldr.map((point: string) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </aside>
        ) : null}
        <nav className="guide-toc" aria-label="本篇目錄">
          <p>這篇可以幫你</p>
          <ol>{guide.sections.map((section, index) => <li key={section.heading}><a href={`#step-${index}`}>{section.heading}</a></li>)}</ol>
        </nav>
        {guide.sections.map((section, index) => (
          <section className="guide-section" id={`step-${index}`} key={section.heading}>
            <h2>{section.heading}</h2>
            {section.blocks.map((block, blockIndex) => {
              const key = `${index}-${blockIndex}`;
              if (block.type === "steps" && "items" in block) return <ol key={key}>{block.items?.map((item, itemIndex) => <li id={`instruction-${index}-${blockIndex}-${itemIndex}`} key={item}>{item}</li>)}</ol>;
              if ((block.type === "question" || block.type === "subheading") && "text" in block) return <h3 key={key}>{block.text}</h3>;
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
                    {"caption" in block && block.caption ? <figcaption>{block.caption}</figcaption> : null}
                  </figure>
                );
              }
              if (block.type === "table" && "rows" in block && block.rows?.length) {
                const caption = "caption" in block && block.caption ? block.caption : "匯入資料與支援範圍";
                const cols = block.rows[0].length;
                const captionId = `zh-guide-table-${index}-${blockIndex}`;
                const tableEl = (
                  <table className={cols > 2 ? "guide-table--multi" : undefined} key={cols >= 5 ? undefined : key}>
                    <caption id={captionId}>{caption}</caption>
                    <thead>
                      <tr>{block.rows[0].map((cell) => <th scope="col" key={cell}>{cell}</th>)}</tr>
                    </thead>
                    <tbody>
                      {block.rows.slice(1).map((row) => (
                        <tr key={row[0]}>
                          <th scope="row">{row[0]}</th>
                          {row.slice(1).map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
                if (cols >= 5) {
                  return (
                    <div
                      className="guide-table-scroll guide-table-scroll--wide"
                      role="region"
                      aria-labelledby={captionId}
                      tabIndex={0}
                      key={key}
                    >
                      {tableEl}
                    </div>
                  );
                }
                return tableEl;
              }
              return <p key={key}>{"text" in block ? block.text : ""}</p>;
            })}
          </section>
        ))}
        <aside className="guide-next" aria-label="下一步">
          <h2>從一個小步驟開始</h2>
          <p>Savvy 免費版含 50 個收藏地點與每日 10 次 Savvy AI 擷取（Pro 享 7 天免費試用與無上限，全程零廣告）。也可以先在<a href="/">免登入瀏覽器工作區</a>試排行程。</p>
          <div className="food-map-actions">
            <a
              className="guide-button"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {getAppCtaCopy("zh-Hant").storePrimaryLabel} ↗
            </a>
            <TestList guideSlug={slug} lang="zh-Hant" />
          </div>
          <p className="guide-small">{getAppCtaCopy("zh-Hant").storeSubnote} 不需在網站上傳私人收藏。</p>
        </aside>
      </article>
      <BookingCta surface="guide" slug={slug} variant="card" />
      <nav className="guide-related" aria-label="延伸閱讀">
        <h2>接著整理下一步</h2>
        {guides.filter((entry) => entry.slug !== slug).map((entry) => <a key={entry.slug} href={guidePath(entry.slug)}>{entry.label} →</a>)}
        <a href="/metro">回到捷運美食地圖 →</a>
      </nav>
    </main>
  );
}
