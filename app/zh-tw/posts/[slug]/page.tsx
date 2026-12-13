import { notFound } from "next/navigation";
import { POSTS_ROOT, postDate, postMetadata, postPath, stationThreads, threadPosts } from "../content";
import { hasCustomPostAffiliates } from "../../../../lib/affiliates";
import { getFoodStations, getShanghaiFoodStations } from "../../../../lib/metro";
import { SITE_ORIGIN } from "../../../../lib/site-content";
import { guideHeading, safeJsonLd } from "../../../../lib/metro-guide.mjs";
import BookingCta from "../../../components/BookingCta";
import EmailCaptureBar from "../../../components/EmailCaptureBar";
import PostGallery from "../../../components/PostGallery";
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
  if (cover) {
    const coverUrl = SITE_ORIGIN + cover.src;
    metadata.openGraph = { ...metadata.openGraph, images: [{ ...cover, url: coverUrl }] };
    metadata.twitter = { ...metadata.twitter, images: [coverUrl] };
  }
  return metadata;
}

export default async function PostPage(props: Props) {
  const post = await getPost(props);
  const canonical = SITE_ORIGIN + postPath(post);
  const defaultImage = `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;
  const description = post.text.replace(/\s+/g, " ").trim().slice(0, 145);
  const allStations = [...getFoodStations(), ...getShanghaiFoodStations()];
  const matchedStation = allStations.find(station => {
    const slugPrefix = station.city === "shanghai" ? `${station.slug}-` : `taipei-${station.slug}-`;
    return post.slug.startsWith(slugPrefix);
  });
  const related = stationThreads.find(item => item.code === post.code) ?? (
    matchedStation ? { href: `/metro/${matchedStation.slug}`, title: guideHeading(matchedStation) } : undefined
  );
  const cityMetroFallback = !related
    ? post.city === "台北"
      ? { href: "/metro", title: "台北捷運美食地圖攻略" }
      : post.city === "上海"
        ? { href: "/shanghai", title: "上海地鐵美食地圖攻略" }
        : undefined
    : undefined;
  const hasCustomCta = hasCustomPostAffiliates(post.slug);
  const relatedPosts = [
    ...threadPosts.filter(
      (item) => item.slug !== post.slug && item.city === post.city,
    ),
    ...threadPosts.filter(
      (item) =>
        item.slug !== post.slug &&
        item.city !== post.city &&
        item.region === post.region,
    ),
  ].slice(0, 4);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${canonical}#article`,
        headline: post.title,
        description,
        datePublished: post.date,
        dateModified: post.date,
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: "zh-Hant",
        isBasedOn: post.url,
        image: post.images?.length
          ? post.images.map(image => SITE_ORIGIN + image.src)
          : [defaultImage],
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
          { "@type": "ListItem", position: 2, name: "城市貼文", item: `${SITE_ORIGIN}${POSTS_ROOT}` },
          { "@type": "ListItem", position: 3, name: post.title, item: canonical },
        ],
      },
    ],
  };
  const firstLine = post.text.split("\n", 1)[0];
  const titleInBody = firstLine.replace(/^[《【]|[】》]$/g, "") === post.title;
  const body = titleInBody ? post.text.slice(firstLine.length).trimStart() : post.text;
  const paragraphs = body.split(/\n\n/);
  const customCtaTitle =
    post.slug === "taipei-coffee-festival-top-10"
      ? "線上購票"
      : `${post.city === "跨城市" ? post.region : post.city}行程票券與上網`;
  const inlineCtaTitle =
    post.city === "台北"
      ? "順逛台北近期特展與在地優惠"
      : `${post.city === "跨城市" ? post.region : post.city}順遊票券、上網與住宿`;

  let bodyBeforeCta = paragraphs;
  let bodyAfterCta: string[] = [];
  if (!hasCustomCta) {
    if (paragraphs.length >= 4) {
      bodyBeforeCta = paragraphs.slice(0, 2);
      bodyAfterCta = paragraphs.slice(2);
    } else {
      const totalLines = paragraphs.reduce(
        (sum, chunk) => sum + chunk.split("\n").filter((line) => line.trim()).length,
        0,
      );
      if (totalLines >= 7) {
        const firstLines = paragraphs[0]?.split("\n") ?? [];
        if (firstLines.length >= 6) {
          const splitAt = Math.min(4, Math.ceil(firstLines.length / 2));
          bodyBeforeCta = [firstLines.slice(0, splitAt).join("\n")];
          bodyAfterCta = [firstLines.slice(splitAt).join("\n"), ...paragraphs.slice(1)];
        } else if (paragraphs.length >= 2) {
          bodyBeforeCta = paragraphs.slice(0, 1);
          bodyAfterCta = paragraphs.slice(1);
        }
      }
    }
  }
  const showMidArticleCta = !hasCustomCta && bodyAfterCta.length > 0;
  const renderParagraph = (paragraph: string, key: string) => {
    if (paragraph.startsWith("## ")) {
      return <h2 key={key}>{paragraph.slice(3)}</h2>;
    }
    return <p key={key} style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{paragraph}</p>;
  };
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
          <PostGallery
            images={post.images}
            headingId="post-gallery-heading"
            heading="貼文圖集"
            subtitle={`共 ${post.images.length} 張 · 左右滑看，點圖放大`}
            regionLabel="貼文圖片，可左右捲動"
            locale="zh-Hant"
          />
        ) : null}
        {hasCustomCta && (
          <BookingCta surface="post" slug={post.slug} variant="pill" title={customCtaTitle} />
        )}
        <div className="guide-section">
          {bodyBeforeCta.map((paragraph, index) => renderParagraph(paragraph, `before-${index}`))}
          {showMidArticleCta && (
            <BookingCta surface="post" slug={post.slug} variant="pill" title={inlineCtaTitle} />
          )}
          {bodyAfterCta.map((paragraph, index) => renderParagraph(paragraph, `after-${index}`))}
        </div>
      </article>
      <nav className="guide-related" aria-label="原始貼文">
        {related && <a href={related.href}>看{related.title}（含地圖與出口走法） →</a>}
        {cityMetroFallback && <a href={cityMetroFallback.href}>逛{cityMetroFallback.title} →</a>}
        <a href={post.url}>在 Threads 查看原文與圖片 ↗</a>
      </nav>
      {!hasCustomCta && (
        <BookingCta surface="post" slug={post.slug} variant="footer" />
      )}
      <EmailCaptureBar source="post-footer" guideSlug={post.slug} city={post.city} pagePath={postPath(post)} lang="zh-Hant" />
      {relatedPosts.length > 0 && (
        <nav className="guide-related" aria-label="相關貼文">
          <h2>更多{post.city === "跨城市" ? post.region : post.city}貼文</h2>
          {relatedPosts.map((item) => (
            <a key={item.slug} href={postPath(item)}>
              {item.city}｜{item.title}
            </a>
          ))}
          <a href={POSTS_ROOT}>所有城市貼文 →</a>
        </nav>
      )}
    </main>
  );
}
