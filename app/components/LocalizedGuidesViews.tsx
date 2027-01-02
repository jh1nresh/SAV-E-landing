import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SITE_ORIGIN } from "../../lib/site-content";
import {
  organizingGuideSchema,
  serializeGuideSchema,
} from "../../lib/organizing-guide-schema.mjs";
import { GUIDE_EN_SLUGS, GUIDE_ROOT, guidePath } from "../zh-tw/guides/content";
import { EN_GUIDE_ROOT, enGuidePath, enGuides } from "../en/guides/content";
import {
  GUIDES_INDEX_LANGUAGES,
  JA_GUIDE_ROOT,
  KO_GUIDE_ROOT,
  ZH_CN_GUIDE_ROOT,
  guideArticleHreflang,
  zhCnGuidePath,
  zhCnGuides,
} from "../zh-cn/guides/content";
import { getAppCtaCopy } from "../../lib/release-state.mjs";
import { APP_STORE_URL } from "../site";
import BookingCta from "./BookingCta";
import TestList from "../TestList";

export type LocalizedGuidesLocale = "zh-Hans" | "ja" | "ko";
export {
  GUIDES_INDEX_LANGUAGES,
  JA_GUIDE_ROOT,
  KO_GUIDE_ROOT,
  ZH_CN_GUIDE_ROOT,
  guideArticleHreflang,
  zhCnGuidePath,
  zhCnGuides,
};

const OG_LOCALE: Record<LocalizedGuidesLocale, string> = {
  "zh-Hans": "zh_CN",
  ja: "ja_JP",
  ko: "ko_KR",
};

const ROOT_BY_LOCALE: Record<LocalizedGuidesLocale, string> = {
  "zh-Hans": ZH_CN_GUIDE_ROOT,
  ja: JA_GUIDE_ROOT,
  ko: KO_GUIDE_ROOT,
};

const INDEX_COPY: Record<
  LocalizedGuidesLocale,
  {
    title: string;
    description: string;
    eyebrow: string;
    h1: string;
    lead: string;
    backHref: string;
    backLabel: string;
    countLabel: string;
    metroHref: string;
    metroLabel: string;
    travelHref: string;
    travelLabel: string;
    exploreHref: string;
    exploreLabel: string;
    readLabel: string;
  }
> = {
  "zh-Hans": {
    title: "收藏整理指南：从餐厅贴文到自己的地图｜Savvy",
    description:
      "从 IG 餐厅贴文、小红书、TikTok 与收藏清单开始，学会保留来源、核对分店位置，再整理成属于自己的美食地图。",
    eyebrow: "Savvy 收藏整理指南",
    h1: "把想去的地方，一步步整理回来",
    lead: "先留下来源，再确认分店。从你手上的一则贴文或一份收藏开始，打造零广告的个人地点记忆。",
    backHref: "/zh-cn/metro",
    backLabel: "← 回到地铁美食地图",
    countLabel: `${zhCnGuides.length} 篇整理指南`,
    metroHref: "/zh-cn/metro",
    metroLabel: "台北、上海地铁美食",
    travelHref: "/zh-cn/travel",
    travelLabel: "旅行攻略",
    exploreHref: "/explore?lang=zh-Hans",
    exploreLabel: "无广创作者地图",
    readLabel: "阅读指南 →",
  },
  ja: {
    title: "スポット保存・整理ガイド：SNS投稿から自分だけのグルメマップへ｜Savvy",
    description:
      "Instagram Reels・TikTok・Threads・小紅書・YouTubeで見つけたお店を、元投稿リンク付きで正確に自分の地図へ保存・整理する実践ガイド。",
    eyebrow: "SAVVY スポット整理ガイド",
    h1: "保存したSNS投稿を、歩ける自分だけのマップへ",
    lead: "元投稿を Clue として残し、支店を Review で確認してからプライベートマップに Map Stamp。無料プランは50件・1日10回のAI抽出まで広告なしで使えます。",
    backHref: "/ja/metro",
    backLabel: "← 駅グルメマップへ戻る",
    countLabel: "日本語ガイドハブ",
    metroHref: "/ja/metro",
    metroLabel: "台北MRT・上海地下鉄グルメ（117駅）",
    travelHref: "/ja/travel",
    travelLabel: "旅行・グルメガイド",
    exploreHref: "/explore?lang=ja",
    exploreLabel: "広告なしクリエイターマップ",
    readLabel: "詳細を見る →",
  },
  ko: {
    title: "장소 저장·정리 가이드: SNS 맛집 링크를 나만의 지도로 | Savvy",
    description:
      "인스타그램 릴스·틱톡·스레드·샤오홍슈·유튜브에서 발견한 맛집을 원본 링크 그대로 보존하고 정확한 지점을 확인해 나만의 지도로 정리하는 실전 가이드.",
    eyebrow: "SAVVY 장소 정리 가이드",
    h1: "저장만 해둔 SNS 링크를 바로 걸어가는 지도로",
    lead: "원본 링크를 Clue로 남기고 정확한 지점을 Review로 확인한 뒤 프라이빗 지도에 Map Stamp하세요. 무료 플랜은 50곳 저장·일 10회 AI 추출을 광고 없이 제공합니다.",
    backHref: "/ko/metro",
    backLabel: "← 역세권 맛집 지도로 돌아가기",
    countLabel: "한국어 가이드 허브",
    metroHref: "/ko/metro",
    metroLabel: "타이베이 MRT·상하이 지하철 맛집 (117역)",
    travelHref: "/ko/travel",
    travelLabel: "여행 & 맛집 가이드",
    exploreHref: "/explore?lang=ko",
    exploreLabel: "광고 없는 크리에이터 지도",
    readLabel: "자세히 보기 →",
  },
};

const INDEXABLE_GUIDES_LANGUAGES: Record<string, string> = {
  "zh-Hant": `${SITE_ORIGIN}${GUIDE_ROOT}`,
  "zh-Hans": `${SITE_ORIGIN}${ZH_CN_GUIDE_ROOT}`,
  en: `${SITE_ORIGIN}${EN_GUIDE_ROOT}`,
  "x-default": `${SITE_ORIGIN}${EN_GUIDE_ROOT}`,
};

export function getLocalizedGuidesIndexMetadata(locale: LocalizedGuidesLocale): Metadata {
  const copy = INDEX_COPY[locale];
  const root = ROOT_BY_LOCALE[locale];
  const url = `${SITE_ORIGIN}${root}`;
  const isEmptyGuideShell = locale === "ja" || locale === "ko";
  return {
    title: copy.title,
    description: copy.description,
    ...(isEmptyGuideShell ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      languages: INDEXABLE_GUIDES_LANGUAGES,
    },
    openGraph: {
      title: copy.title,
      description: copy.description,
      url,
      locale: OG_LOCALE[locale],
      type: "website",
      images: [
        {
          url: "/assets/savvy-share-monochrome.png",
          width: 1200,
          height: 630,
          alt: "Savvy",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
    },
  };
}

export function LocalizedGuidesIndexView({ locale }: { locale: LocalizedGuidesLocale }) {
  const copy = INDEX_COPY[locale];
  const root = ROOT_BY_LOCALE[locale];
  const url = `${SITE_ORIGIN}${root}`;
  const isZhHans = locale === "zh-Hans";

  const langNav = [
    { code: "zh-Hant", href: GUIDE_ROOT, label: "繁體中文" },
    { code: "zh-Hans", href: ZH_CN_GUIDE_ROOT, label: "简体中文" },
    { code: "en", href: EN_GUIDE_ROOT, label: "English" },
    { code: "ja", href: JA_GUIDE_ROOT, label: "日本語" },
    { code: "ko", href: KO_GUIDE_ROOT, label: "한국어" },
  ].filter((item) => item.code !== locale);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: copy.title,
        description: copy.description,
        url,
        inLanguage: locale,
        ...(isZhHans ? { mainEntity: { "@id": `${url}#itemlist` } } : {}),
      },
      ...(isZhHans
        ? [
            {
              "@type": "ItemList",
              "@id": `${url}#itemlist`,
              numberOfItems: zhCnGuides.length,
              itemListElement: zhCnGuides.map((guide, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: guide.title.replace(/[｜|]\s*Savvy$/, ""),
                url: `${SITE_ORIGIN}${zhCnGuidePath(guide.slug)}`,
              })),
            },
          ]
        : []),
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: copy.eyebrow, item: url },
        ],
      },
    ],
  };

  return (
    <main className="guide-shell preview-index" lang={locale}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeGuideSchema(schema) }}
      />
      <a className="guide-back" href={copy.backHref}>
        {copy.backLabel}
      </a>
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">{copy.eyebrow}</p>
          <span className="guide-header-count">{copy.countLabel}</span>
        </div>
        <h1 className="guide-title">{copy.h1}</h1>
        <p className="guide-lead">{copy.lead}</p>
      </header>

      <nav className="guide-related guide-related--inline" aria-label={copy.eyebrow}>
        <a href={copy.travelHref}>{copy.travelLabel}</a>
        <a href={copy.metroHref}>{copy.metroLabel}</a>
        <a href={copy.exploreHref}>{copy.exploreLabel}</a>
        {langNav.map((item) => (
          <a key={item.code} href={item.href} hrefLang={item.code} lang={item.code}>
            {item.label} →
          </a>
        ))}
      </nav>

      {isZhHans ? (
        <div className="guide-grid">
          {zhCnGuides.map((guide, index) => (
            <a className="guide-card" href={zhCnGuidePath(guide.slug)} key={guide.slug}>
              <span className="guide-number" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2>{guide.label}</h2>
              <p className="guide-card-desc">{guide.description}</p>
              <div className="guide-card-foot">
                <span className="guide-read">{copy.readLabel}</span>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <>
          <section className="guide-section">
            <h2>
              {locale === "ja"
                ? "Savvy の3ステップ整理フロー（広告なし・プライベート）"
                : "Savvy 3단계 장소 정리 흐름 (광고 없음 · 프라이빗)"}
            </h2>
            <ol>
              <li>
                {locale === "ja"
                  ? "Clue（手がかり保存）：Instagram Reels・TikTok・Threads・小紅書・YouTube の投稿リンクやスクショを iPhone から Savvy へ共有。"
                  : "Clue (단서 저장): 인스타그램 릴스·틱톡·스레드·샤오홍슈·유튜브 링크나 스크린샷을 iPhone에서 Savvy로 바로 공유."}
              </li>
              <li>
                {locale === "ja"
                  ? "Review Candidate（支店確認）：AIが店名・エリアを抽出し、別支店への誤ピン留めを防ぐためユーザー確認を挟みます。"
                  : "Review Candidate (지점 확인): AI가 매장명과 위치를 추출하며, 잘못된 지점이 자동 핀되지 않도록 직접 확인 후 확정합니다."}
              </li>
              <li>
                {locale === "ja"
                  ? "Map Stamp（マイマップ登録）：確定したお店は元投稿リンク付きでプライベート地図に保存し、そのまま旅程プランへ。"
                  : "Map Stamp (내 지도 스탬프): 확정된 장소는 원본 출처 링크와 함께 프라이빗 지도에 저장되고 여행 일정으로 바로 연결됩니다."}
              </li>
            </ol>
          </section>

          <section className="guide-section">
            <h2>
              {locale === "ja"
                ? "今すぐ使える日本語コンテンツ＆詳細レポート"
                : "지금 바로 이용할 수 있는 한국어 허브 & 심층 리포트"}
            </h2>
            <div className="guide-grid">
              <a className="guide-card" href={copy.metroHref}>
                <span className="guide-number" aria-hidden="true">01</span>
                <h2>{copy.metroLabel}</h2>
                <p className="guide-card-desc">
                  {locale === "ja"
                    ? "台北MRT109駅・上海地下鉄8駅の出口徒歩案内・目安価格・現地住所を日本語で収録。"
                    : "타이베이 MRT 109역·상하이 지하철 8역의 출구 도보 안내, 참고 가격, 현지 주소를 한국어로 정리."}
                </p>
                <div className="guide-card-foot">
                  <span className="guide-read">{copy.readLabel}</span>
                </div>
              </a>
              <a className="guide-card" href={copy.exploreHref}>
                <span className="guide-number" aria-hidden="true">02</span>
                <h2>{copy.exploreLabel}</h2>
                <p className="guide-card-desc">
                  {locale === "ja"
                    ? "81都市・7,166スポットのステマ除外口コミマップとログイン不要のブラウザ旅程プランナー。"
                    : "81개 도시 7,166곳의 협찬 제외 실제 추천 지도와 로그인 없는 브라우저 여행 플래너."}
                </p>
                <div className="guide-card-foot">
                  <span className="guide-read">{copy.readLabel}</span>
                </div>
              </a>
              {enGuides.map((guide, idx) => (
                <a
                  className="guide-card"
                  href={enGuidePath(guide.slug)}
                  hrefLang="en"
                  lang="en"
                  key={guide.slug}
                >
                  <span className="guide-number" aria-hidden="true">
                    {String(idx + 3).padStart(2, "0")}
                  </span>
                  <h2>{guide.label} (EN)</h2>
                  <p className="guide-card-desc">{guide.description}</p>
                  <div className="guide-card-foot">
                    <span className="guide-read">Read in English →</span>
                  </div>
                </a>
              ))}
            </div>
          </section>
        </>
      )}

      <aside className="guide-next">
        <h2>
          {locale === "zh-Hans"
            ? "免费版即享 50 个收藏地点与每日 10 次 AI 识别"
            : locale === "ja"
              ? "無料プランで50スポット・1日10回のAI抽出から始められます"
              : "무료 플랜으로 50곳 저장 · 일 10회 AI 추출을 바로 시작하세요"}
        </h2>
        <div className="food-map-actions">
          <a
            className="guide-button"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            target="_blank"
            rel="noopener noreferrer"
          >
            {getAppCtaCopy(locale).storePrimaryLabel} ↗
          </a>
          <TestList guideSlug={`guides-${locale}`} lang={locale} />
        </div>
        <p className="guide-small">{getAppCtaCopy(locale).storeSubnote}</p>
      </aside>
    </main>
  );
}

export function getZhCnGuideMetadata(slug: string): Metadata {
  const guide = zhCnGuides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  const enSlug = GUIDE_EN_SLUGS[slug];
  const url = `${SITE_ORIGIN}${zhCnGuidePath(slug)}`;
  return {
    title: guide.title,
    description: guide.description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      languages: guideArticleHreflang(slug, enSlug),
    },
    openGraph: {
      title: guide.title,
      description: guide.description,
      url,
      locale: "zh_CN",
      type: "article",
      images: [
        {
          url: "/assets/savvy-share-monochrome.png",
          width: 1200,
          height: 630,
          alt: "Savvy",
        },
      ],
    },
    twitter: { card: "summary_large_image", title: guide.title, description: guide.description },
  };
}

export function ZhCnGuidePageView({ slug }: { slug: string }) {
  const guide = zhCnGuides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  const enSlug = GUIDE_EN_SLUGS[slug];
  const enHref = enSlug ? enGuidePath(enSlug) : undefined;
  const zhTwHref = guidePath(slug);

  return (
    <main className="guide-shell guide-article" lang="zh-Hans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeGuideSchema(organizingGuideSchema(guide, SITE_ORIGIN, { locale: "zh-Hans" })),
        }}
      />
      <a className="guide-back" href={ZH_CN_GUIDE_ROOT}>
        ← 收藏整理指南
      </a>
      <article>
        <header className="guide-header">
          <p className="guide-eyebrow">SAVVY FIELD NOTES</p>
          <h1 className="guide-title">{guide.title.replace(/[｜|]\s*Savvy$/, "")}</h1>
          <p className="guide-lead">{guide.description}</p>
          <p className="guide-small">
            实测整理与核对：<a href="/about?lang=zh-Hans">Jhin（Savvy 编辑部）</a> · 更新于{" "}
            <time dateTime={guide.updatedAt}>{guide.updatedAt}</time> · iOS 操作参考
          </p>
          <p className="guide-lang-switch">
            <a href={zhTwHref} hrefLang="zh-Hant" lang="zh-Hant">
              閱讀繁體中文版 →
            </a>
            {enHref ? (
              <>
                {" · "}
                <a href={enHref} hrefLang="en" lang="en">
                  Read in English →
                </a>
              </>
            ) : null}
          </p>
        </header>
        {"tldr" in guide && Array.isArray(guide.tldr) && guide.tldr.length > 0 ? (
          <aside className="guide-tldr" aria-label="TL;DR 核心数据摘要">
            <h2>TL;DR 核心数据摘要（{guide.updatedAt}）</h2>
            <ul>
              {guide.tldr.map((point: string) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </aside>
        ) : null}
        <nav className="guide-toc" aria-label="本篇目录">
          <p>这篇可以帮你</p>
          <ol>
            {guide.sections.map((section, index) => (
              <li key={section.heading}>
                <a href={`#step-${index}`}>{section.heading}</a>
              </li>
            ))}
          </ol>
        </nav>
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
              if ((block.type === "question" || block.type === "subheading") && "text" in block) {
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
                  "caption" in block && block.caption ? block.caption : "对比与支持范围";
                const cols = block.rows[0].length;
                const captionId = `zh-cn-guide-table-${index}-${blockIndex}`;
                const tableEl = (
                  <table className={cols > 2 ? "guide-table--multi" : undefined}>
                    <caption id={captionId}>{caption}</caption>
                    <thead>
                      <tr>
                        {block.rows[0].map((cell) => (
                          <th scope="col" key={cell}>
                            {cell}
                          </th>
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
                return <div key={key}>{tableEl}</div>;
              }
              return <p key={key}>{"text" in block ? block.text : ""}</p>;
            })}
          </section>
        ))}
        <aside className="guide-next" aria-label="下一步">
          <h2>从一个小步骤开始</h2>
          <p>
            Savvy 免费版含 50 个收藏地点与每日 10 次 Savvy AI 识别（Pro 享 7 天免费试用与无限次，全程零广告）。
          </p>
          <div className="food-map-actions">
            <a
              className="guide-button"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {getAppCtaCopy("zh-Hans").storePrimaryLabel} ↗
            </a>
            <TestList guideSlug={slug} lang="zh-Hans" />
          </div>
          <p className="guide-small">{getAppCtaCopy("zh-Hans").storeSubnote}</p>
        </aside>
      </article>
      <BookingCta surface="guide" slug={slug} locale="zh-Hans" variant="card" />
      <nav className="guide-related" aria-label="延伸阅读">
        <h2>接着整理下一步</h2>
        {zhCnGuides
          .filter((entry) => entry.slug !== slug)
          .map((entry) => (
            <a key={entry.slug} href={zhCnGuidePath(entry.slug)}>
              {entry.label} →
            </a>
          ))}
        <a href="/zh-cn/metro">回到地铁美食地图 →</a>
      </nav>
    </main>
  );
}
