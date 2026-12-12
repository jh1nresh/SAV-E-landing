import { POSTS_ROOT, postDate, postMetadata, postPath, sourceOnlyPosts, threadPosts } from "./content";
import { getPostCover } from "../../../lib/editorial-covers";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { safeJsonLd } from "../../../lib/metro-guide.mjs";
import "../guides/guides.css";

const POSTS_DESCRIPTION = "按地區和城市瀏覽 Savvy 在 Threads 發布的美食清單和散步筆記。";

export const metadata = postMetadata("城市貼文", POSTS_DESCRIPTION, POSTS_ROOT);

export default function PostsIndex() {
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
    <main className="guide-shell" lang="zh-Hant">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a href="/" className="guide-back">← 回到 Savvy</a>
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">@savvysave_ · Threads 城市筆記</p>
          <span className="guide-header-count">{totalCount} 篇貼文</span>
        </div>
        <h1 className="guide-title">城市貼文</h1>
        <p className="guide-lead">{POSTS_DESCRIPTION}</p>
        <p className="guide-small"><a href="/explore">看跨創作者無業配地圖 →</a></p>
      </header>
      {destinations.length ? (
        <nav className="guide-toc guide-toc--pills" aria-label="按目的地瀏覽">
          <ul>
            {destinations.map((name, index) => {
              const count = threadPosts.filter((post) => post.region + " · " + post.city === name).length;
              return (
                <li key={name}>
                  <a href={`#destination-${index + 1}`}>
                    <span>{name}</span>
                    <span className="pill-count">{count}</span>
                  </a>
                </li>
              );
            })}
            {sourceOnlyPosts.length > 0 && (
              <li>
                <a href="#station-threads">
                  <span>捷運攻略原文</span>
                  <span className="pill-count">{sourceOnlyPosts.length}</span>
                </a>
              </li>
            )}
          </ul>
        </nav>
      ) : <p>城市貼文整理中。</p>}
      {destinations.map((name, index) => {
        const postsInGroup = threadPosts.filter((post) => post.region + " · " + post.city === name);
        return (
          <section className="guide-section" id={`destination-${index + 1}`} key={name}>
            <div className="guide-section-head">
              <h2>{name}</h2>
              <span className="guide-section-count">{postsInGroup.length} 篇</span>
            </div>
            <div className="guide-grid guide-grid--stagger">
              {postsInGroup.map((post) => {
                const cover = getPostCover(post);
                const isEager = renderedIndex < 3;
                renderedIndex += 1;
                return (
                  <article className="guide-card guide-card--visual" key={post.code}>
                    <a className="post-card-link" href={postPath(post)}>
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
                          <span className="guide-card-tag">{post.region} · {post.city}</span>
                        </div>
                      ) : (
                        <div className="guide-card-plate" data-tone={cover.tone}>
                          <span className="guide-card-tag">{post.region} · {post.city}</span>
                          <span className="guide-card-plate-code" aria-hidden="true">{cover.code}</span>
                          <span className="guide-card-plate-sub">{cover.subtitle}</span>
                        </div>
                      )}
                      <div className="guide-card-body">
                        <h3>{post.title}</h3>
                      </div>
                    </a>
                    <div className="post-card-foot">
                      <time className="guide-card-date" dateTime={post.date}>{postDate(post.date)}</time>
                      <a href={post.url} className="post-card-source">Threads 原文 ↗</a>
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
            <h2>捷運攻略的 Threads 原文</h2>
            <span className="guide-section-count">{sourceOnlyPosts.length} 則</span>
          </div>
          <ul className="source-only-grid">
            {sourceOnlyPosts.map((post) => (
              <li className="source-only-item" key={post.code}>
                <a className="source-only-title" href={post.href}>{post.title}</a>
                <a className="post-card-source" href={post.url}>Threads 原文 ↗</a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
