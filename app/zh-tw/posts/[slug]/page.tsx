import { existsSync } from "node:fs";
import { join } from "node:path";
import ReaderTitle from "../../../components/ReaderTitle";
import { localizedUI, postLabels, type LocaleQuery } from "../../../components/local-ui";
import { notFound } from "next/navigation";
import {
  POSTS_ROOT,
  POST_SEO_OVERRIDES,
  STATION_POST_REDIRECTS,
  postDate,
  postMetadata,
  postPath,
  postUpdatedAt,
  sanitizePostMetaText,
  stationThreads,
  threadPosts,
  type PostCoverImage,
  type ThreadPost,
} from "../content";
import { hasCustomPostAffiliates } from "../../../../lib/affiliates";
import { getFoodStations, getShanghaiFoodStations } from "../../../../lib/metro";
import { SITE_ORIGIN } from "../../../../lib/site-content";
import { guideHeading, safeJsonLd } from "../../../../lib/metro-guide.mjs";
import SaveMapCta from "../../../components/SaveMapCta";
import BookingCta from "../../../components/BookingCta";
import EmailCaptureBar from "../../../components/EmailCaptureBar";
import DetailCover from "../../../components/DetailCover";
import { getPostCover, type EditorialCover } from "../../../../lib/editorial-covers";
import PostGallery from "../../../components/PostGallery";
import ShanghaiPlanningHub from "../../../components/ShanghaiPlanningHub";
import DirectAnswerBlock from "../../../components/DirectAnswerBlock";
import { getDirectAnswer } from "../../../../lib/seo-direct-answers";
import { isShanghaiPost } from "../../../../lib/shanghai-funnel.mjs";
import "../../guides/guides.css";
import "../post-gallery.css";

type Props = { searchParams: LocaleQuery; params: Promise<{ slug: string }> };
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

type ParsedPostEntry = {
  rank: string;
  name: string;
  detail: string;
};

function parsePostEntries(body: string): ParsedPostEntry[] {
  const lines = body.split("\n").map((line) => line.trim()).filter(Boolean);
  const entries: ParsedPostEntry[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const headingMatch = line.match(/^##\s*(\d{1,2})\s+(.+)$/);
    const numberedMatch = !headingMatch ? line.match(/^(\d{2})[.、\s]+(.+)$/) : null;
    const matched = headingMatch ?? numberedMatch;
    if (!matched) continue;

    const rank = matched[1].padStart(2, "0");
    const rest = matched[2].replace(/\*\*/g, "").trim();
    const pipeParts = rest.split(/[｜|]/).map((p) => p.trim()).filter(Boolean);
    const name = pipeParts[0] ?? rest;
    let detail = pipeParts.slice(1).join(" · ");
    if (!detail && i + 1 < lines.length) {
      const nextLine = lines[i + 1];
      if (nextLine.startsWith("📍") || nextLine.startsWith("推薦") || !/^(?:##|\d{2})/.test(nextLine)) {
        detail = nextLine.replace(/^📍\s*/, "").replace(/\*\*/g, "").trim();
      }
    }
    if (name) {
      entries.push({ rank, name, detail: detail || "詳見內文與現場公告" });
    }
  }
  return entries;
}

function buildPostTldr(post: ThreadPost, entries: ParsedPostEntry[], cleanDesc: string): string {
  const override = POST_SEO_OVERRIDES[post.slug]?.tldr;
  if (override) return override;
  if (entries.length >= 3) {
    const topNames = entries.slice(0, 5).map((e) => e.name).join("、");
    return `${post.city === "跨城市" ? post.region : post.city}實測整理共 ${entries.length} 家重點名單：包含 ${topNames}${entries.length > 5 ? " 等" : ""}。下方附完整速查對照表、門牌／重點整理與 Savvy 地圖延伸站點。`;
  }
  return cleanDesc;
}

function buildPostFaqs(post: ThreadPost, entries: ParsedPostEntry[]) {
  const placeLabel = post.city === "跨城市" ? post.region : post.city;
  const faqs: { question: string; answer: string }[] = [];
  if (entries.length >= 2) {
    faqs.push({
      question: `「${post.title}」共收錄哪些必吃重點名單？`,
      answer: `本篇共整理 ${entries.length} 處推薦名單：${entries.map((e) => `${e.rank} ${e.name}`).join("、")}。排序編號僅供分類查找，非名次高低。`,
    });
  }
  faqs.push({
    question: `出發前如何確認這份${placeLabel}清單的營業時間與最新價格？`,
    answer: `文中價格與公休日依整理當時之公開資訊記錄，實際售價、候位規則與臨時公休請於出發前核對店家最新公告，並可透過 Savvy 地圖留存原貼文出處方便現場對照。`,
  });
  return faqs;
}

function resolvePostHeroPhoto(post: ThreadPost): PostCoverImage | null {
  const seo = POST_SEO_OVERRIDES[post.slug];
  if (seo?.coverImage) {
    return seo.coverImage;
  }
  if (post.images?.[0]) {
    return post.images[0];
  }
  if (/^[a-z0-9-]+$/.test(post.slug)) {
    const rel = `/posts/${post.slug}/01.webp`;
    if (existsSync(join(process.cwd(), "public", "posts", post.slug, "01.webp"))) {
      return {
        src: rel,
        alt: seo?.title ?? post.title,
        width: 1080,
        height: 1440,
      };
    }
  }
  const editorialCover = getPostCover(post);
  if (editorialCover.kind === "photo") {
    return {
      src: editorialCover.src,
      alt: editorialCover.alt,
      width: editorialCover.width,
      height: editorialCover.height,
    };
  }
  return null;
}

function resolvePostDetailCover(post: ThreadPost, heroPhoto: PostCoverImage | null): EditorialCover {
  const baseCover = getPostCover(post);
  if (baseCover.kind === "photo") return baseCover;
  if (heroPhoto) {
    return {
      kind: "photo",
      src: heroPhoto.src,
      alt: heroPhoto.alt,
      width: heroPhoto.width,
      height: heroPhoto.height,
      objectPosition: "50% 48%",
    };
  }
  return baseCover;
}

export async function generateMetadata(props: Props) {
  const post = await getPost(props);
  const seo = POST_SEO_OVERRIDES[post.slug];
  const metaTitle = seo?.title ?? post.title;
  const metaDesc = seo?.description ?? sanitizePostMetaText(post.text, post.title);
  const metadata = postMetadata(metaTitle, metaDesc, postPath(post));
  const modifiedAt = postUpdatedAt(post);
  const cover = resolvePostHeroPhoto(post);
  metadata.openGraph = {
    ...metadata.openGraph,
    type: "article",
    publishedTime: post.date,
    modifiedTime: modifiedAt,
    ...(cover ? { images: [{ ...cover, url: SITE_ORIGIN + cover.src }] } : {}),
  };
  if (cover) {
    metadata.twitter = { ...metadata.twitter, images: [SITE_ORIGIN + cover.src] };
  }
  return metadata;
}

export default async function PostPage(props: Props) {
  const {lang,link,local,text,international} = localizedUI(await props.searchParams);
  const labels = postLabels(lang);
  const post = await getPost(props);
  const seo = POST_SEO_OVERRIDES[post.slug];
  const canonical = SITE_ORIGIN + postPath(post);
  const defaultImage = `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;
  const description = seo?.description ?? sanitizePostMetaText(post.text, post.title);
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
      (item) =>
        item.slug !== post.slug &&
        !Object.hasOwn(STATION_POST_REDIRECTS, item.slug) &&
        item.city === post.city,
    ),
    ...threadPosts.filter(
      (item) =>
        item.slug !== post.slug &&
        !Object.hasOwn(STATION_POST_REDIRECTS, item.slug) &&
        item.city !== post.city &&
        item.region === post.region,
    ),
  ].slice(0, 4);

  const firstLine = post.text.split("\n", 1)[0];
  const titleInBody = firstLine.replace(/^[《【]|[】》]$/g, "") === post.title;
  const body = titleInBody ? post.text.slice(firstLine.length).trimStart() : post.text;
  const paragraphs = body.split(/\n\n/);
  const entries = parsePostEntries(body);
  const tldr = buildPostTldr(post, entries, description);
  const faqs = buildPostFaqs(post, entries);
  const directAnswer = lang === "zh-Hant" ? getDirectAnswer("post", post.slug, "zh-Hant") : null;
  const schemaFaqs =
    directAnswer && faqs.length > 0 && !faqs.some((item) => item.question === directAnswer.heading)
      ? [{ question: directAnswer.heading, answer: directAnswer.answer }, ...faqs]
      : faqs;
  const metroLinks = seo?.metroLinks ?? [];
  const heroPhoto = resolvePostHeroPhoto(post);
  const detailCover = resolvePostDetailCover(post, heroPhoto);
  const articleImages = post.images?.length
    ? post.images.map((image) => SITE_ORIGIN + image.src)
    : heroPhoto
      ? [SITE_ORIGIN + heroPhoto.src]
      : [defaultImage];

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${canonical}#article`,
        headline: seo?.title ?? post.title,
        description,
        datePublished: post.date,
        dateModified: postUpdatedAt(post),
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: "zh-Hant",
        isBasedOn: post.url,
        image: articleImages,
        author: {
          "@type": "Person",
          "@id": `${SITE_ORIGIN}/about#editor-jhin`,
          name: "Jhin（Savvy 編輯部）",
          url: `${SITE_ORIGIN}/about`,
          sameAs: [
            "https://www.threads.com/@savvysave_",
            "https://github.com/jh1nresh/SAV-E-landing",
          ],
        },
        publisher: {
          "@type": "Organization",
          "@id": `${SITE_ORIGIN}/#organization`,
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
      ...(entries.length >= 2
        ? [
            {
              "@type": "ItemList",
              "@id": `${canonical}#list`,
              name: seo?.title ?? post.title,
              numberOfItems: entries.length,
              itemListElement: entries.map((entry, idx) => ({
                "@type": "ListItem",
                position: idx + 1,
                name: entry.name,
                description: entry.detail,
              })),
            },
          ]
        : []),
      ...(schemaFaqs.length > 0
        ? [
            {
              "@type": "FAQPage",
              "@id": `${canonical}#faq`,
              url: canonical,
              inLanguage: "zh-Hant",
              mainEntity: schemaFaqs.map((item) => ({
                "@type": "Question",
                name: item.question,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: item.answer,
                },
              })),
            },
          ]
        : []),
    ],
  };

  const winterFood =
    lang === "zh-Hant" &&
    [
      "taipei-lamb-hot-pot-top-6",
      "taipei-sesame-oil-chicken-top-6",
      "taipei-ginger-duck-hot-pot-top-6",
    ].includes(post.slug);
  const customCtaTitle =
    post.slug === "taipei-coffee-festival-top-10"
      ? "線上購票"
      : `${post.city === "跨城市" ? post.region : post.city}行程票券與上網`;
  const inlineCtaTitle =
    post.city === "台北"
      ? "順遊台北溫泉、樂園與住宿優惠"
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
      return <h2 key={key}>{local(paragraph.slice(3))}</h2>;
    }
    return <p key={key} style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{local(paragraph)}</p>;
  };
  return (
    <main className="guide-shell guide-article" lang={lang}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href={link(POSTS_ROOT)}>← {labels.title}</a>
      <article>
        <header className="guide-header">
          <div className="detail-intro">
          <p className="guide-eyebrow">{labels.area(post.region)} · {labels.area(post.city)}{international && " · "+text("繁體中文","Traditional Chinese","繁体字中国語","중국어 번체")}</p>
          <h1 lang={lang==="zh-Hans"?lang:"zh-Hant"} className="guide-title"><ReaderTitle title={local(seo?.title ?? (titleInBody ? firstLine : post.title))} /></h1>
          <p className="guide-small">
            <a href={link("/about")}>Jhin · Savvy</a> · @savvysave_ ·{" "}
            <time dateTime={post.date}>{international?post.date:postDate(post.date)}</time>
          </p>
          {post.publishedExcerpt && <p className="guide-small">節錄，兩筆評論價格請見 Threads 原文。</p>}
          </div>
          <DetailCover locale={lang} cover={detailCover} />
        </header>
        {directAnswer && <DirectAnswerBlock entry={directAnswer} />}
        <section className="guide-section" aria-labelledby="post-tldr-heading">
          <h2 id="post-tldr-heading">{text("快速看重點", "Key takeaways", "ポイント", "핵심 요약")}</h2>
          <p className="guide-lead" lang={lang==="zh-Hans"?lang:"zh-Hant"}>{local(tldr)}</p>
        </section>
        {winterFood && (
          <SaveMapCta
            hint={seo?.ctaHint ?? "把想吃的店存進 Savvy 地圖，下次聚餐就能找附近的選擇。"}
            intent={seo?.ctaIntent}
            ideaId={seo?.ideaId}
          />
        )}
        {entries.length >= 3 && (
          <section className="guide-section" aria-labelledby="post-summary-table-heading">
            <h2 id="post-summary-table-heading">{text("完整名單速查表","At a glance","一覧","한눈에 보기")} ({entries.length})</h2>
            <div className="guide-table-scroll" tabIndex={0}>
              <table className="guide-table--multi">
                <caption>{post.title}</caption>
                <thead>
                  <tr>
                    <th scope="col">{text("編號", "No.", "番号", "번호")}</th>
                    <th scope="col">{text("店家／景點", "Place", "スポット", "장소")}</th>
                    <th scope="col">{text("地址與重點", "Address and notes", "住所とメモ", "주소와 메모")}</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={`${entry.rank}-${entry.name}`}>
                      <th scope="row">{entry.rank}</th>
                      <td>{entry.name}</td>
                      <td>{entry.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {post.images?.length ? (
          <PostGallery
            images={post.images}
            headingId="post-gallery-heading"
            heading={text("貼文圖集","Gallery","ギャラリー","사진 모음")}
            subtitle={post.images.length+text(" 張 · 左右滑看，點圖放大"," images · Swipe or tap to enlarge"," 枚 · タップで拡大","장 · 눌러서 확대")}
            regionLabel={text("貼文圖片，可左右捲動","Post images, scroll horizontally","投稿画像、横にスクロール","게시물 이미지, 가로로 스크롤")}
            locale={lang}
          />
        ) : null}
        {hasCustomCta && (
          <BookingCta locale={lang} surface="post" slug={post.slug} variant="pill" title={customCtaTitle} />
        )}
        <div className="guide-section">
          {bodyBeforeCta.map((paragraph, index) => renderParagraph(paragraph, `before-${index}`))}
          {winterFood && (
            <BookingCta surface="post" slug={post.slug} featuredMerchant="kkday"
              title="查台北餐券與適用餐廳" subIdPrefix="inline" />
          )}
          {showMidArticleCta && !winterFood && (
            <BookingCta locale={lang} surface="post" slug={post.slug} variant="pill" title={inlineCtaTitle} />
          )}
          {bodyAfterCta.map((paragraph, index) => renderParagraph(paragraph, `after-${index}`))}
        </div>
        {faqs.length > 0 && (
          <section className="guide-section" id="faq" aria-labelledby="post-faq-heading">
            <h2 id="post-faq-heading">{text("常見問題", "FAQ", "よくある質問", "자주 묻는 질문")}</h2>
            {faqs.map((item) => (
              <div key={item.question}>
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </div>
            ))}
          </section>
        )}
      </article>
      {isShanghaiPost(post) && (
        <ShanghaiPlanningHub
          currentPath={postPath(post)}
          currentSlug={post.slug}
          locale={lang}
        />
      )}
      <nav className="guide-related" aria-label="捷運攻略與原始貼文">
        {metroLinks.map((item) => (
          <a key={item.href} href={link(item.href)}>{local(item.label)} →</a>
        ))}
        {related && <a href={link(related.href)}>{text("查看捷運攻略","Metro guide","駅ガイド","지하철 가이드")} · {local(related.title)} →</a>}
        {cityMetroFallback && <a href={link(cityMetroFallback.href)}>{text("捷運美食","Metro food guide","駅近グルメ","역 주변 맛집")} →</a>}
        <a href={post.url}>{labels.source} ↗</a>
      </nav>
      {!hasCustomCta && (
        <BookingCta locale={lang} surface="post" slug={post.slug} variant="footer" showReassurance={!winterFood} />
      )}
      <EmailCaptureBar source="post-footer" guideSlug={post.slug} city={post.city} pagePath={postPath(post)} lang={lang} />
      {relatedPosts.length > 0 && (
        <nav className="guide-related" aria-label="相關貼文">
          <h2>{labels.title} · {labels.area(post.city === "跨城市" ? post.region : post.city)}</h2>
          {relatedPosts.map((item) => (
            <a key={item.slug} href={link(postPath(item))}>
              {item.city}｜{item.title}
            </a>
          ))}
          <a href={link(POSTS_ROOT)}>{labels.title} →</a>
        </nav>
      )}
    </main>
  );
}
