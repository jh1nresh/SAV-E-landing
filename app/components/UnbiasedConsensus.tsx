"use client";

import { useState } from "react";
import type {
  PlaceSocialLinkPublic,
  RegionJurisdiction,
  SocialPlatform,
  UnbiasedConsensusData,
} from "../../lib/social-places";
import { resolvePublicSourceHref } from "../../lib/social-places-filter.mjs";
import { pickLang, type SiteLang } from "../site";
import { useSiteLang } from "../SiteChrome";
import PlaceFeedbackStrip from "./PlaceFeedbackStrip";
import "./unbiased-consensus.css";

type LangMap = Record<SiteLang, string>;

const PLATFORM_LABELS: Record<SocialPlatform, LangMap> = {
  threads: { "zh-Hant": "Threads", "zh-Hans": "Threads", en: "Threads", ja: "Threads", ko: "Threads" },
  instagram: { "zh-Hant": "Instagram", "zh-Hans": "Instagram", en: "Instagram", ja: "Instagram", ko: "Instagram" },
  youtube: { "zh-Hant": "YouTube", "zh-Hans": "YouTube", en: "YouTube", ja: "YouTube", ko: "YouTube" },
  xiaohongshu: { "zh-Hant": "小紅書", "zh-Hans": "小红书", en: "Xiaohongshu", ja: "小紅書", ko: "샤오홍슈" },
  douyin: { "zh-Hant": "抖音", "zh-Hans": "抖音", en: "Douyin", ja: "Douyin", ko: "더우인" },
  tiktok: { "zh-Hant": "TikTok", "zh-Hans": "TikTok", en: "TikTok", ja: "TikTok", ko: "TikTok" },
  reddit: { "zh-Hant": "Reddit", "zh-Hans": "Reddit", en: "Reddit", ja: "Reddit", ko: "Reddit" },
  blog: { "zh-Hant": "部落格", "zh-Hans": "博客", en: "Blog", ja: "ブログ", ko: "블로그" },
  other: { "zh-Hant": "公開來源", "zh-Hans": "公开来源", en: "Public source", ja: "公開ソース", ko: "공개 출처" },
};

const PTT_LABEL: LangMap = {
  "zh-Hant": "PTT 食記",
  "zh-Hans": "PTT 食记",
  en: "PTT Food",
  ja: "PTT グルメ投稿",
  ko: "PTT 맛집 후기",
};

function resolvePlatformLabel(link: PlaceSocialLinkPublic, lang: SiteLang): string {
  if (link.canonical_url.startsWith("https://www.ptt.cc/")) {
    return pickLang(PTT_LABEL, lang);
  }
  const map = PLATFORM_LABELS[link.platform];
  return map ? pickLang(map, lang) : link.platform;
}

function tierLabel(link: PlaceSocialLinkPublic, lang: SiteLang): string {
  if (link.ownership === "owned") {
    return pickLang(
      { "zh-Hant": "Savvy 精選", "zh-Hans": "Savvy 精选", en: "Savvy Editorial", ja: "Savvy 編集部", ko: "Savvy 에디토리얼" },
      lang,
    );
  }
  if (link.trust_tier === "verified_creator") {
    return pickLang(
      { "zh-Hant": "核實創作者", "zh-Hans": "核实创作者", en: "Verified Creator", ja: "認証クリエイター", ko: "인증 크리에이터" },
      lang,
    );
  }
  return pickLang(
    { "zh-Hant": "社群熱議", "zh-Hans": "社区热议", en: "Verified Viral", ja: "SNS話題", ko: "커뮤니티 인기" },
    lang,
  );
}

const COPY = {
  aria: {
    "zh-Hant": "無業配口碑共識",
    "zh-Hans": "无广口碑共识",
    en: "Unbiased social consensus",
    ja: "広告なし口コミコンセンサス",
    ko: "광고 없는 실제 후기 요약",
  },
  heading: {
    "zh-Hant": "無業配口碑共識",
    "zh-Hans": "无广口碑共识",
    en: "Ad-free consensus",
    ja: "広告なし口コミ要約",
    ko: "광고 없는 후기 요약",
  },
  pointOrder: {
    "zh-Hant": "必點招牌",
    "zh-Hans": "必点招牌",
    en: "Must-order",
    ja: "名物メニュー",
    ko: "추천 메뉴",
  },
  highlights: {
    "zh-Hant": "好評亮點",
    "zh-Hans": "好评亮点",
    en: "Highlights",
    ja: "好評ポイント",
    ko: "좋은 점",
  },
  highlightsEmpty: {
    "zh-Hant": "已核實為真實推薦來源，切換來源頁籤可看原文。",
    "zh-Hans": "已核实为真实推荐来源，切换来源标签可看原文。",
    en: "Verified mention with core location details.",
    ja: "認証済みの実体験投稿です。詳細は出典タブをご覧ください。",
    ko: "검증된 실제 추천 출처입니다. 자세한 내용은 출처 탭을 확인하세요.",
  },
  watchOuts: {
    "zh-Hant": "老實說避雷",
    "zh-Hans": "老实说避坑",
    en: "Honest watch-outs",
    ja: "正直な注意点",
    ko: "솔직한 주의사항",
  },
  watchOutsEmpty: {
    "zh-Hant": "目前未回報明顯雷點，出發前建議確認當日營業與候位。",
    "zh-Hans": "目前未反馈明显雷点，出发前建议确认当日营业与排队。",
    en: "No major caveats flagged yet; double-check hours and wait times.",
    ja: "大きな注意点は報告されていません。お出かけ前に営業時間をご確認ください。",
    ko: "확인된 주요 주의사항은 없습니다. 방문 전 영업시간과 대기를 확인하세요.",
  },
  tabHighlights: {
    "zh-Hant": "好評與避雷",
    "zh-Hans": "好评与避坑",
    en: "Highlights & caveats",
    ja: "好評・注意点",
    ko: "장점 및 주의사항",
  },
  sourcesAria: {
    "zh-Hant": "創作者來源出處",
    "zh-Hans": "创作者来源出处",
    en: "Creator sources",
    ja: "投稿ソース",
    ko: "크리에이터 출처",
  },
  sourcesLabel: {
    "zh-Hant": "來源",
    "zh-Hans": "来源",
    en: "Sources",
    ja: "出典",
    ko: "출처",
  },
  reportToggle: {
    "zh-Hant": "回報實況",
    "zh-Hans": "反馈实况",
    en: "Report status",
    ja: "現地状況を報告",
    ko: "현장 상황 제보",
  },
} as const;

function formatCreatorCount(creatorCount: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `${creatorCount} ${creatorCount === 1 ? "creator" : "creators"}`;
    case "zh-Hans":
      return `${creatorCount} 位创作者`;
    case "ja":
      return `クリエイター ${creatorCount}名`;
    case "ko":
      return `크리에이터 ${creatorCount}명`;
    default:
      return `${creatorCount} 位創作者`;
  }
}

function formatFiltered(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `${count} ${count === 1 ? "ad" : "ads"} filtered`;
    case "zh-Hans":
      return `已滤除 ${count} 条推广`;
    case "ja":
      return `PR ${count}件除外`;
    case "ko":
      return `광고 ${count}건 제외`;
    default:
      return `已濾除 ${count} 則業配`;
  }
}

function formatLensDrawerSummary(
  highlightCount: number,
  caveatCount: number,
  sourceCount: number,
  lang: SiteLang,
): string {
  switch (lang) {
    case "en":
      return `Highlights (${highlightCount}) · Watch-outs (${caveatCount}) · ${sourceCount} ${sourceCount === 1 ? "source" : "sources"}`;
    case "zh-Hans":
      return `展开好评亮点 (${highlightCount}) · 老实说避坑 (${caveatCount}) · ${sourceCount} 条来源`;
    case "ja":
      return `好評 (${highlightCount})・注意点 (${caveatCount})・出典 ${sourceCount}件を見る`;
    case "ko":
      return `좋은 점 (${highlightCount}) · 주의사항 (${caveatCount}) · 출처 ${sourceCount}건 보기`;
    default:
      return `展開好評亮點 (${highlightCount}) · 老實說避雷 (${caveatCount}) · ${sourceCount} 則來源`;
  }
}

function formatTabSources(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `Sources (${count})`;
    case "zh-Hans":
      return `创作者来源 (${count})`;
    case "ja":
      return `出典 (${count})`;
    case "ko":
      return `출처 (${count})`;
    default:
      return `創作者來源 (${count})`;
  }
}

function formatReadOriginal(platform: string, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `Read on ${platform} ↗`;
    case "zh-Hans":
      return `前往 ${platform} 查看原文 ↗`;
    case "ja":
      return `${platform} の元投稿を見る ↗`;
    case "ko":
      return `${platform} 원문 보기 ↗`;
    default:
      return `前往 ${platform} 查看原文 ↗`;
  }
}

export interface UnbiasedConsensusProps {
  savvyPlaceId?: string;
  regionJurisdiction?: RegionJurisdiction;
  consensus: UnbiasedConsensusData;
  links: PlaceSocialLinkPublic[];
  lang?: SiteLang;
  compact?: boolean;
  resultPreview?: boolean;
  onSelectCreator?: (handle: string) => void;
}

export default function UnbiasedConsensus({
  savvyPlaceId,
  regionJurisdiction,
  consensus,
  links,
  lang,
  compact = false,
  resultPreview = false,
  onSelectCreator,
}: UnbiasedConsensusProps) {
  const { lang: siteLang } = useSiteLang();
  const [compactFeedbackOpen, setCompactFeedbackOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"highlights" | "sources">("highlights");
  const activeLang: SiteLang = lang ?? siteLang;
  const preferEnBody = activeLang === "en" || activeLang === "ja" || activeLang === "ko";
  const badge = consensus.anti_ad_badge;

  const verifiedLinks = links.filter(
    (link) =>
      (link.trust_tier === "verified_creator" || link.trust_tier === "verified_viral") &&
      link.anti_shill_flags.length === 0,
  );

  // Fail-closed: if a place declared sources but all links were stripped/quarantined, render nothing.
  // For genuine Tier-3 catalog directory listings (source_count === 0, zero links), show honest unreviewed card + feedback strip.
  if (verifiedLinks.length === 0) {
    if (consensus.source_count > 0 || links.length > 0) return null;
    const directoryHeading = pickLang(
      {
        "zh-Hant": "地圖收錄 · 尚無實測口碑",
        "zh-Hans": "地图收录 · 尚无实测口碑",
        en: "Map directory · awaiting first review",
        ja: "マップ収録・最初の実体験募集中",
        ko: "지도 수록 · 첫 실방문 후기 대기 중",
      },
      activeLang,
    );
    const directoryBadge = pickLang(
      {
        "zh-Hant": "成為首位實測者",
        "zh-Hans": "成为首位实测者",
        en: "Be first to verify",
        ja: "最初の検証者になる",
        ko: "첫 검증자 되기",
      },
      activeLang,
    );
    return (
      <section
        className={`consensus-box${compact ? " consensus-box--compact" : ""}`}
        aria-label={directoryHeading}
      >
        <div className="consensus-box__head">
          <span className="consensus-box__title">
            <span>{directoryHeading}</span>
          </span>
          <span className="consensus-box__meta" data-zero-ad="false">
            <span>{directoryBadge}</span>
          </span>
        </div>
        {consensus.summary && <p className="consensus-box__summary">{consensus.summary}</p>}
        {savvyPlaceId && (
          <PlaceFeedbackStrip
            savvyPlaceId={savvyPlaceId}
            regionJurisdiction={regionJurisdiction ?? "GLOBAL"}
            lang={activeLang}
          />
        )}
      </section>
    );
  }

  const summaryText =
    preferEnBody && consensus.summary_en ? consensus.summary_en : consensus.summary;
  const sourceHighlights =
    preferEnBody && consensus.highlights_en && consensus.highlights_en.length > 0
      ? consensus.highlights_en
      : consensus.highlights;
  const sourceCaveats =
    preferEnBody && consensus.caveats_en && consensus.caveats_en.length > 0
      ? consensus.caveats_en
      : consensus.caveats;
  const visibleHighlights = sourceHighlights.slice(0, 3);
  const visibleCaveats = sourceCaveats.slice(0, 2);
  const dishes = consensus.must_order ?? [];
  const brief = resultPreview && activeLang === "zh-Hant";
  const mustOrder = brief ? dishes.flatMap((dish, i) => {
    // The search catalog may split a parenthesized YYYY/MM note at the slash.
    const left = (value: string) => /（\d{4}$/.test(value);
    const right = (value: string) => /^\d{1,2}\s*食記）/.test(value);
    if (right(dish.local) && left(dishes[i-1]?.local ?? "")) return [];
    if (left(dish.local) && right(dishes[i+1]?.local ?? "")) {
      return [{...dish, local: dish.local + "/" + dishes[i+1].local}];
    }
    if (dishes.slice(0,i).some(prev => prev.local.includes(dish.local))) return [];
    return [dish];
  }) : dishes;
  const showSummary = !brief || !/^(已濾除|彙整|已過濾)/.test(summaryText ?? "");

  return (
    <section
      className={`consensus-box${compact ? " consensus-box--compact" : ""}`}
      aria-label={pickLang(COPY.aria, activeLang)}
    >
      <div className="consensus-lens-bar" aria-hidden="true" />

      <div className="consensus-box__head">
        <span className="consensus-box__title">
          <svg
            className="consensus-lens-spark"
            viewBox="0 0 16 16"
            width="14"
            height="14"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M8 1.25c.45 2.9 1.85 4.3 4.75 4.75-2.9.45-4.3 1.85-4.75 4.75-.45-2.9-1.85-4.3-4.75-4.75 2.9-.45 4.3-1.85 4.75-4.75Z" />
          </svg>
          <span>{pickLang(COPY.heading, activeLang)}</span>
        </span>
        <span className="consensus-box__meta" data-zero-ad={badge.zero_paid_ads ? "true" : "false"}>
          <span>{formatCreatorCount(consensus.creator_count, activeLang)}</span>
          {badge.quarantined_count > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="consensus-box__filtered">
                {formatFiltered(badge.quarantined_count, activeLang)}
              </span>
            </>
          )}
        </span>
      </div>

      {showSummary && <p className="consensus-box__summary">{summaryText}</p>}

      {mustOrder.length > 0 && (
        <div className="consensus-must-order" aria-label={pickLang(COPY.pointOrder, activeLang)}>
          <span className="consensus-must-order__label">
            {pickLang(COPY.pointOrder, activeLang)}
          </span>
          <ul className="consensus-must-order__list">
            {mustOrder.slice(0, compact ? 3 : 4).map((dish) => (
              <li className="consensus-must-order__item" key={`${dish.local}|${dish.en}`}>
                {preferEnBody ? (
                  <>
                    <span className="consensus-must-order__name">{dish.en}</span>
                    {dish.local && dish.local !== dish.en && (
                      <span className="consensus-must-order__local">{dish.local}</span>
                    )}
                  </>
                ) : (
                  <span className="consensus-must-order__name">{dish.local}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {compact ? (
        <>
          <div className="consensus-box__columns">
            <div className="consensus-box__col consensus-box__col--highlights">
              <h4 className="consensus-box__col-title">{pickLang(COPY.highlights, activeLang)}</h4>
              {visibleHighlights.length > 0 ? (
                <ul>
                  {visibleHighlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="consensus-box__empty">{pickLang(COPY.highlightsEmpty, activeLang)}</p>
              )}
            </div>

            <div className="consensus-box__col consensus-box__col--caveats">
              <h4 className="consensus-box__col-title">{pickLang(COPY.watchOuts, activeLang)}</h4>
              {visibleCaveats.length > 0 ? (
                <ul>
                  {visibleCaveats.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="consensus-box__empty">{pickLang(COPY.watchOutsEmpty, activeLang)}</p>
              )}
            </div>
          </div>

          <div className="consensus-compact-foot">
            <div className="consensus-sources-compact" aria-label={pickLang(COPY.sourcesAria, activeLang)}>
              <span className="consensus-sources-compact__label">
                {pickLang(COPY.sourcesLabel, activeLang)}
              </span>
              {verifiedLinks.map((link) => {
                const platformText = resolvePlatformLabel(link, activeLang);
                const sourceHref = resolvePublicSourceHref(
                  link.canonical_url,
                  link.savvy_place_id || savvyPlaceId,
                );
                return sourceHref ? (
                  <a
                    key={link.link_id || link.canonical_url}
                    className="consensus-source-inline"
                    href={sourceHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {link.creator_handle} ({platformText}) ↗
                  </a>
                ) : (
                  <span
                    key={link.link_id || link.canonical_url}
                    className="consensus-source-inline"
                  >
                    {link.creator_handle} ({platformText})
                  </span>
                );
              })}
            </div>
            {savvyPlaceId && (
              <div className="consensus-disclosure">
                <button
                  type="button"
                  className="consensus-disclosure__summary consensus-disclosure__trigger"
                  aria-expanded={compactFeedbackOpen}
                  onClick={() => setCompactFeedbackOpen((prev) => !prev)}
                >
                  <span>{pickLang(COPY.reportToggle, activeLang)}</span>
                </button>
                {compactFeedbackOpen && (
                  <div className="consensus-disclosure__body">
                    <PlaceFeedbackStrip
                      savvyPlaceId={savvyPlaceId}
                      regionJurisdiction={regionJurisdiction}
                      primaryLinkId={verifiedLinks[0]?.link_id ?? null}
                      lang={activeLang}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        <details className="consensus-disclosure">
          <summary className="consensus-disclosure__summary">
            <span className="consensus-disclosure__label">
              {formatLensDrawerSummary(
                visibleHighlights.length,
                visibleCaveats.length,
                verifiedLinks.length,
                activeLang,
              )}
            </span>
          </summary>

          <div className="consensus-disclosure__body">
            <div className="consensus-tabs" role="tablist" aria-label={pickLang(COPY.aria, activeLang)}>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "highlights"}
                className="consensus-tab"
                onClick={() => setActiveTab("highlights")}
              >
                {pickLang(COPY.tabHighlights, activeLang)}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "sources"}
                className="consensus-tab"
                onClick={() => setActiveTab("sources")}
              >
                {formatTabSources(verifiedLinks.length, activeLang)}
              </button>
            </div>

            {activeTab === "highlights" ? (
              <div className="consensus-box__columns" role="tabpanel">
                <div className="consensus-box__col consensus-box__col--highlights">
                  <h4 className="consensus-box__col-title">{pickLang(COPY.highlights, activeLang)}</h4>
                  {visibleHighlights.length > 0 ? (
                    <ul>
                      {visibleHighlights.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="consensus-box__empty">{pickLang(COPY.highlightsEmpty, activeLang)}</p>
                  )}
                </div>

                <div className="consensus-box__col consensus-box__col--caveats">
                  <h4 className="consensus-box__col-title">{pickLang(COPY.watchOuts, activeLang)}</h4>
                  {visibleCaveats.length > 0 ? (
                    <ul>
                      {visibleCaveats.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="consensus-box__empty">{pickLang(COPY.watchOutsEmpty, activeLang)}</p>
                  )}
                </div>
              </div>
            ) : (
              <div role="tabpanel">
                <div
                  className="consensus-box__sources"
                  aria-label={pickLang(COPY.sourcesAria, activeLang)}
                >
                  {verifiedLinks.map((link) => {
                    const platformText = resolvePlatformLabel(link, activeLang);
                    const sourceHref = resolvePublicSourceHref(
                      link.canonical_url,
                      link.savvy_place_id || savvyPlaceId,
                    );
                    return (
                      <div className="consensus-source" key={link.link_id || link.canonical_url}>
                        <div className="consensus-source__top">
                          {onSelectCreator ? (
                            <button
                              type="button"
                              className="consensus-source__creator consensus-source__creator--btn"
                              onClick={() => onSelectCreator(link.creator_handle)}
                            >
                              <strong>{link.creator_handle}</strong>
                              {link.creator_display_name &&
                                link.creator_display_name !== link.creator_handle && (
                                  <span> ({link.creator_display_name})</span>
                                )}
                            </button>
                          ) : (
                            <span className="consensus-source__creator">
                              <strong>{link.creator_handle}</strong>
                              {link.creator_display_name &&
                                link.creator_display_name !== link.creator_handle && (
                                  <span> ({link.creator_display_name})</span>
                                )}
                            </span>
                          )}
                          <span className="consensus-source__meta">
                            {platformText} · {tierLabel(link, activeLang)}
                          </span>
                        </div>
                        <p className="consensus-source__quote">「{link.evidence_quote}」</p>
                        {sourceHref && (
                          <a
                            className="consensus-source__link"
                            href={sourceHref}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {formatReadOriginal(platformText, activeLang)}
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>

                {savvyPlaceId && (
                  <PlaceFeedbackStrip
                    savvyPlaceId={savvyPlaceId}
                    regionJurisdiction={regionJurisdiction}
                    primaryLinkId={verifiedLinks[0]?.link_id ?? null}
                    lang={activeLang}
                  />
                )}
              </div>
            )}
          </div>
        </details>
      )}
    </section>
  );
}
