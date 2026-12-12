"use client";

import type {
  PlaceSocialLinkPublic,
  RegionJurisdiction,
  SocialPlatform,
  UnbiasedConsensusData,
} from "../../lib/social-places";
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
  douyin: { "zh-Hant": "抖音", "zh-Hans": "抖音", en: "Douyin", ja: "Douyin", ko: "도우인" },
  tiktok: { "zh-Hant": "TikTok", "zh-Hans": "TikTok", en: "TikTok", ja: "TikTok", ko: "틱톡" },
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

const ZERO_AD_BADGE: LangMap = {
  "zh-Hant": "無業配過濾",
  "zh-Hans": "无广过滤",
  en: "Zero Paid Ads",
  ja: "PR除外済み",
  ko: "광고 필터링 완료",
};

const COPY = {
  aria: {
    "zh-Hant": "別人怎麼說（無業配共識）",
    "zh-Hans": "大家怎么说（无广共识）",
    en: "Unbiased social consensus",
    ja: "みんなのリアルな口コミ（広告なし）",
    ko: "실제 방문자 평가 (광고 없음)",
  },
  eyebrow: {
    "zh-Hant": "別人怎麼說",
    "zh-Hans": "大家怎么说",
    en: "WHAT PEOPLE SAY",
    ja: "みんなのリアルな声",
    ko: "실제 후기 요약",
  },
  pointOrder: {
    "zh-Hant": "必點招牌",
    "zh-Hans": "必点招牌",
    en: "Point & Order",
    ja: "名物メニュー",
    ko: "추천 대표 메뉴",
  },
  highlights: {
    "zh-Hant": "好評亮點",
    "zh-Hans": "好评亮点",
    en: "Highlights",
    ja: "好評ポイント",
    ko: "좋은 점",
  },
  highlightsEmpty: {
    "zh-Hant": "已核實為真實推薦來源，點擊原文看詳細餐點。",
    "zh-Hans": "已核实为真实推荐来源，点击原文看详细餐点。",
    en: "Verified mention with core location details.",
    ja: "認証済みの実体験投稿です。詳細は元投稿をご覧ください。",
    ko: "검증된 실제 추천 출처입니다. 자세한 메뉴는 원문을 확인하세요.",
  },
  watchOuts: {
    "zh-Hant": "老實說・出發前注意",
    "zh-Hans": "老实说 · 出发前注意",
    en: "Honest Watch-outs",
    ja: "正直メモ・注意点",
    ko: "방문 전 참고·주의사항",
  },
  watchOutsEmpty: {
    "zh-Hant": "目前核實來源未回報明顯雷點；出發前仍建議確認當日營業時間與候位狀況。",
    "zh-Hans": "目前核实来源未反馈明显雷点；出发前仍建议确认当日营业时间与排队情况。",
    en: "No major caveats flagged yet; double-check hours & wait times before heading out.",
    ja: "今のところ大きな注意点は報告されていません。お出かけ前に最新の営業時間をご確認ください。",
    ko: "현재 확인된 주요 주의사항은 없습니다. 방문 전 영업시간과 대기 상황을 확인해 주세요.",
  },
  sourcesAria: {
    "zh-Hant": "來源出處",
    "zh-Hans": "来源出处",
    en: "Creator sources",
    ja: "投稿ソース",
    ko: "출처 목록",
  },
} as const;

function formatMeta(sourceCount: number, creatorCount: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `${sourceCount} verified ${sourceCount === 1 ? "source" : "sources"} · ${creatorCount} ${creatorCount === 1 ? "creator" : "creators"}`;
    case "zh-Hans":
      return `已核实 ${sourceCount} 条来源 · ${creatorCount} 位创作者`;
    case "ja":
      return `認証ソース ${sourceCount}件 · クリエイター ${creatorCount}名`;
    case "ko":
      return `검증된 출처 ${sourceCount}건 · 크리에이터 ${creatorCount}명`;
    default:
      return `已核實 ${sourceCount} 則來源 · ${creatorCount} 位創作者`;
  }
}

function formatFiltered(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `${count} ad/shill filtered`;
    case "zh-Hans":
      return `已过滤 ${count} 条疑似推广`;
    case "ja":
      return `PR疑い ${count}件を除外`;
    case "ko":
      return `광고 의심 ${count}건 필터링`;
    default:
      return `已過濾 ${count} 則疑似業配`;
  }
}

function formatReadOriginal(platform: string, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `Read original on ${platform} ↗`;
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
  onSelectCreator?: (handle: string) => void;
}

export default function UnbiasedConsensus({
  savvyPlaceId,
  regionJurisdiction,
  consensus,
  links,
  lang,
  compact = false,
  onSelectCreator,
}: UnbiasedConsensusProps) {
  const { lang: siteLang } = useSiteLang();
  const activeLang: SiteLang = lang ?? siteLang;
  const preferEnBody = activeLang === "en" || activeLang === "ja" || activeLang === "ko";
  const badge = consensus.anti_ad_badge;
  const badgeLabel =
    activeLang === "en"
      ? badge.label_en
      : activeLang === "zh-Hant"
        ? badge.label_zh
        : pickLang(ZERO_AD_BADGE, activeLang);
  const verifiedLinks = links.filter(
    (link) =>
      (link.trust_tier === "verified_creator" || link.trust_tier === "verified_viral") &&
      link.anti_shill_flags.length === 0,
  );

  // Fail-closed: if a place declared sources or had links that were all stripped/quarantined, render nothing.
  // For genuine Tier-3 98k directory listings (source_count === 0 && links.length === 0), render honest unreviewed card + feedback strip.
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
    const dirSummary =
      preferEnBody && consensus.summary_en ? consensus.summary_en : consensus.summary;
    return (
      <section
        className={`consensus-box${compact ? " consensus-box--compact" : ""}`}
        aria-label={directoryHeading}
      >
        <div className="consensus-box__head">
          <div className="consensus-box__heading-group">
            <span className="consensus-box__eyebrow">{directoryHeading}</span>
            <span className="consensus-box__badge" data-zero-ad="false">
              <span>{directoryBadge}</span>
            </span>
          </div>
        </div>
        {dirSummary && <p className="consensus-box__summary">{dirSummary}</p>}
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
  const visibleHighlights = compact ? sourceHighlights.slice(0, 3) : sourceHighlights;
  const visibleCaveats = compact ? sourceCaveats.slice(0, 2) : sourceCaveats;
  const mustOrder = consensus.must_order ?? [];

  return (
    <section
      className={`consensus-box${compact ? " consensus-box--compact" : ""}`}
      aria-label={pickLang(COPY.aria, activeLang)}
    >
      <div className="consensus-box__head">
        <div className="consensus-box__heading-group">
          <span className="consensus-box__eyebrow">{pickLang(COPY.eyebrow, activeLang)}</span>
          <span
            className="consensus-box__badge"
            data-zero-ad={badge.zero_paid_ads ? "true" : "false"}
          >
            <span aria-hidden="true">✓</span>
            <span>{badgeLabel}</span>
          </span>
        </div>
        <span className="consensus-box__meta">
          {formatMeta(consensus.source_count, consensus.creator_count, activeLang)}
          {badge.quarantined_count > 0 && (
            <>
              {" · "}
              {formatFiltered(badge.quarantined_count, activeLang)}
            </>
          )}
        </span>
      </div>

      <p className="consensus-box__summary">{summaryText}</p>

      {preferEnBody && consensus.summary_en && (
        <p className="consensus-box__translated-note">
          {pickLang(
            {
              "zh-Hant": "",
              "zh-Hans": "",
              en: "Distilled into English from local 2025–2026 Threads, Xiaohongshu, IG & YouTube reviews — zero paid ads.",
              ja: "2025〜2026年の現地投稿（Threads・小紅書・IG・YouTube）から広告を除外して要約しています（要約本文は英語表示）。",
              ko: "2025–2026년 현지 후기(Threads·샤오홍슈·IG·YouTube)에서 광고를 제외하고 요약했습니다 (요약 본문은 영어로 제공됩니다).",
            },
            activeLang,
          )}
        </p>
      )}

      {mustOrder.length > 0 && (
        <div className="consensus-must-order" aria-label={pickLang(COPY.pointOrder, activeLang)}>
          <span className="consensus-must-order__label">
            {pickLang(COPY.pointOrder, activeLang)}
          </span>
          <div className="consensus-must-order__chips">
            {mustOrder.slice(0, compact ? 3 : 4).map((dish) => (
              <span className="consensus-must-order__chip" key={`${dish.local}|${dish.en}`}>
                {preferEnBody ? (
                  <>
                    <strong>{dish.en}</strong>
                    <span className="consensus-must-order__local">{dish.local}</span>
                  </>
                ) : (
                  <strong>{dish.local}</strong>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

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

      {compact ? (
        <div className="consensus-sources-compact" aria-label={pickLang(COPY.sourcesAria, activeLang)}>
          {verifiedLinks.map((link) => {
            const platformText = resolvePlatformLabel(link, activeLang);
            return (
              <a
                key={link.link_id || link.canonical_url}
                className="consensus-source-chip"
                href={link.canonical_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <strong>{link.creator_handle}</strong>
                <span>{platformText} ↗</span>
              </a>
            );
          })}
        </div>
      ) : (
        <div className="consensus-box__sources" aria-label={pickLang(COPY.sourcesAria, activeLang)}>
          {verifiedLinks.map((link) => {
            const platformText = resolvePlatformLabel(link, activeLang);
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
                          <span> · {link.creator_display_name}</span>
                        )}
                    </button>
                  ) : (
                    <span className="consensus-source__creator">
                      <strong>{link.creator_handle}</strong>
                      {link.creator_display_name &&
                        link.creator_display_name !== link.creator_handle && (
                          <span> · {link.creator_display_name}</span>
                        )}
                    </span>
                  )}
                  <span className="consensus-source__pill">{platformText}</span>
                  <span className="consensus-source__tier">{tierLabel(link, activeLang)}</span>
                </div>
                <p className="consensus-source__quote">「{link.evidence_quote}」</p>
                <a
                  className="consensus-source__link"
                  href={link.canonical_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {formatReadOriginal(platformText, activeLang)}
                </a>
              </div>
            );
          })}
        </div>
      )}

      {savvyPlaceId && (
        <PlaceFeedbackStrip
          savvyPlaceId={savvyPlaceId}
          regionJurisdiction={regionJurisdiction}
          primaryLinkId={verifiedLinks[0]?.link_id ?? null}
          lang={activeLang}
        />
      )}
    </section>
  );
}
