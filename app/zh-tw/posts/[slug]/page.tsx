import { notFound } from "next/navigation";
import { POSTS_ROOT, postDate, postMetadata, postPath, stationThreads, threadPosts } from "../content";
import { hasCustomPostAffiliates } from "../../../../lib/affiliates";
import { SITE_ORIGIN } from "../../../../lib/site-content";
import { safeJsonLd } from "../../../../lib/metro-guide.mjs";
import BookingCta from "../../../components/BookingCta";
import "../../guides/guides.css";
import "../post-gallery.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return threadPosts.map(({ slug }) => ({ slug }));
}

async function getPost({ params }: Props) {
  const { slug } = await params;
  const post = threadPosts.find((item) => item.slug === slug);
  if (!post) notFound();
  return post;
}

export async function generateMetadata(props: Props) {
  const post = await getPost(props);
  const metadata = postMetadata(post.title, post.text.replace(/\s+/g, " ").trim().slice(0, 145), postPath(post));
  const cover = post.images?.[0];
  if (cover) metadata.openGraph = { ...metadata.openGraph, images: [{ ...cover, url: SITE_ORIGIN + cover.src }] };
  return metadata;
}

export default async function PostPage(props: Props) {
  const post = await getPost(props);
  const canonical = SITE_ORIGIN + postPath(post);
  const related = stationThreads.find(item => item.code === post.code);
  const hasCustomCta = hasCustomPostAffiliates(post.slug);
  const schema = {
    "@context": "https://schema.org", "@type": "Article",
    headline: post.title, datePublished: post.date, url: canonical, mainEntityOfPage: canonical,
    inLanguage: "zh-Hant", isBasedOn: post.url,
    ...(post.images?.length ? { image: post.images.map(image => SITE_ORIGIN + image.src) } : {}),
    author: { "@type": "Organization", name: "Savvy", url: SITE_ORIGIN },
  };
  const firstLine = post.text.split("\n", 1)[0];
  const titleInBody = firstLine.replace(/^[《【]|[】》]$/g, "") === post.title;
  const body = titleInBody ? post.text.slice(firstLine.length).trimStart() : post.text;
  return (
    <main className="guide-shell guide-article" lang="zh-Hant">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href={POSTS_ROOT}>← 城市貼文</a>
      <article>
        <header className="guide-header">
          <p className="guide-eyebrow">{post.region} · {post.city}</p>
          <h1 className="guide-title">{titleInBody ? firstLine : post.title}</h1>
          <p className="guide-small">
            @savvysave_ · <time dateTime={post.date}>{postDate(post.date)}</time>
          </p>
          {post.publishedExcerpt && <p className="guide-small">節錄，兩筆評論價格請見 Threads 原文。</p>}
        </header>
        {post.images?.length ? (
          <section className="post-gallery" aria-labelledby="post-gallery-heading">
            <div className="post-gallery-heading">
              <h2 id="post-gallery-heading">貼文圖集</h2>
              <p className="guide-small">共 {post.images.length} 張 · 左右滑看，點圖放大</p>
            </div>
            <div className="post-gallery-track" tabIndex={0} role="region" aria-label="貼文圖片，可左右捲動">
              <ol>
                {post.images.map((image, index) => (
                  <li key={image.src}>
                    <figure>
                      <a href={image.src} aria-label={`放大第 ${index + 1} 張：${image.alt}`}>
                        <img src={image.src} alt={image.alt} width={image.width} height={image.height}
                          loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "low"} />
                      </a>
                      <figcaption>
                        <span className="post-gallery-count">{index + 1} / {post.images!.length}</span>
                        <span className="post-gallery-caption">{image.alt}</span>
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        ) : null}
        {hasCustomCta && (
          <BookingCta surface="post" slug={post.slug} variant="pill" title="線上購票" />
        )}
        <div className="guide-section">
          {body.split(/\n\n/).map((paragraph, index) => {
            if (paragraph.startsWith("## ")) {
              return <h2 key={index}>{paragraph.slice(3)}</h2>;
            }
            return <p key={index} style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{paragraph}</p>;
          })}
        </div>
      </article>
      <nav className="guide-related" aria-label="原始貼文">
        {related && <a href={related.href}>看{related.title}</a>}
        <a href={post.url}>在 Threads 查看原文與圖片 ↗</a>
      </nav>
      <BookingCta surface="post" slug={post.slug} variant="footer" />
    </main>
  );
}
