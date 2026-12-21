import { localizedUI, postLabels, type LocaleQuery } from "../../components/local-ui";
import SectionMark from "../../components/SectionMark";
import { POSTS_ROOT, postDate, postMetadata, postPath, sourceOnlyPosts, threadPosts } from "./content";
import { getPostCover } from "../../../lib/editorial-covers";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { safeJsonLd } from "../../../lib/metro-guide.mjs";
import "../guides/guides.css";

const POSTS_DESCRIPTION = "收錄 Savvy 在 Threads 分享的美食清單與散步筆記。";

export async function generateMetadata({searchParams}:{searchParams:LocaleQuery}) {
  const {lang} = localizedUI(await searchParams);
  const copy = postLabels(lang);
  return postMetadata(copy.title, copy.description, POSTS_ROOT);
}

export default async function PostsIndex({searchParams}:{searchParams:LocaleQuery}) {
  const { lang, link, local, text } = localizedUI(await searchParams);
  const labels = postLabels(lang);
  const destinations = [...new Set(threadPosts.map((post) => post.region + " · " + post.city))];
  const totalCount = threadPosts.length + sourceOnlyPosts.length;
  const url = `${SITE_ORIGIN}${POSTS_ROOT}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: "城市貼文｜Savvy",
        description: POSTS_DESCRIPTION,
        url,
        inLanguage: "zh-Hant",
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        numberOfItems: threadPosts.length,
        itemListElement: threadPosts.map((post, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: post.title,
          url: `${SITE_ORIGIN}${postPath(post)}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "城市貼文", item: url },
        ],
      },
    ],
  };

  let renderedIndex = 0;

  return (
    <main className="guide-shell preview-index preview-posts" lang={lang}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a href="/" className="guide-back">← 回到 Savvy</a>
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">@savvysave_ · Threads 城市筆記</p>
          <span className="guide-header-count">{labels.count(totalCount)}</span>
        </div>
        <h1 className="guide-title">{labels.title}<SectionMark kind="posts"/></h1>
        <p className="guide-lead">{labels.description}</p>

      </header>
      {destinations.length ? (
        <nav className="guide-toc guide-toc--pills" aria-label={text("按目的地瀏覽","Destinations","目的地","여행지")}>
          <ul>
            {destinations.map((name, index) => {
              const count = threadPosts.filter((post) => post.region + " · " + post.city === name).length;
              return (
                <li key={name}>
                  <a href={`#destination-${index + 1}`}>
                    <span>{labels.area(name.endsWith("跨城市") ? name : name.split(" · ").at(-1)!)}</span>
                    <span className="pill-count">{count}</span>
                  </a>
                </li>
              );
            })}
            {sourceOnlyPosts.length > 0 && (
              <li>
                <a href="#station-threads">
                  <span>{labels.source}</span>
                  <span className="pill-count">{sourceOnlyPosts.length}</span>
                </a>
              </li>
            )}
          </ul>
        </nav>
      ) : <p>城市貼文整理中。</p>}
      {destinations.map((name, index) => {
        const postsInGroup = threadPosts.filter((post) => post.region + " · " + post.city === name)
          .sort((a,b) => Number(getPostCover(b).kind === "photo") - Number(getPostCover(a).kind === "photo"));
        return (
          <section className="guide-section" id={`destination-${index + 1}`} key={name}>
            <div className="guide-section-head">
              <h2>{labels.area(name)}</h2>
              <span className="guide-section-count">{labels.count(postsInGroup.length)}</span>
            </div>
            <div className="guide-grid">
              {postsInGroup.map((post) => {
                const cover = getPostCover(post);
                const isEager = renderedIndex < 3;
                renderedIndex += 1;
                return (
                  <article className="guide-card guide-card--visual" key={post.code}>
                    <a className="post-card-link" href={link(postPath(post))}>
                      {cover.kind === "photo" ? (
                        <div className="guide-card-media">
                          <img
                            src={cover.src}
                            alt={cover.alt}
                            width={cover.width}
                            height={cover.height}
                            style={cover.objectPosition ? { objectPosition: cover.objectPosition } : undefined}
                            loading={isEager ? "eager" : "lazy"}
                            decoding="async"
                          />
                          <span className="guide-card-tag">{labels.area(post.region)} · {labels.area(post.city)}</span>
                        </div>
                      ) : (
                        <div className="guide-card-plate" data-tone={cover.tone}>
                          <span className="guide-card-tag">{labels.area(post.region)} · {labels.area(post.city)}</span>
                          <span className="guide-card-plate-code" aria-hidden="true">{cover.code}</span>
                          <span className="guide-card-plate-sub">{cover.subtitle}</span>
                        </div>
                      )}
                      <div className="guide-card-body">
                        <h3 lang={lang==="zh-Hans"?lang:"zh-Hant"}>{local(post.title)}</h3>
                      </div>
                    </a>
                    <div className="post-card-foot">
                      <time className="guide-card-date" dateTime={post.date}>{lang.startsWith("zh")?postDate(post.date):post.date.slice(0,10)}</time>
                      <a href={post.url} className="post-card-source">{labels.source} ↗</a>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
      {sourceOnlyPosts.length > 0 && (
        <section className="guide-section" id="station-threads">
          <div className="guide-section-head">
            <h2>{labels.source}</h2>
            <span className="guide-section-count">{labels.count(sourceOnlyPosts.length)}</span>
          </div>
          <ul className="source-only-grid">
            {sourceOnlyPosts.map((post) => (
              <li className="source-only-item" key={post.code}>
                <a className="source-only-title" href={post.href}>{post.title}</a>
                <a className="post-card-source" href={post.url}>{labels.source} ↗</a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
