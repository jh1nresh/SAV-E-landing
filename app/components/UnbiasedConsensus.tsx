"use client";

import type {
  PlaceSocialLinkPublic,
  RegionJurisdiction,
  SocialPlatform,
  UnbiasedConsensusData,
} from "../../lib/social-places";
import type { SiteLang } from "../site";
import { useSiteLang } from "../SiteChrome";
import PlaceFeedbackStrip from "./PlaceFeedbackStrip";
import "./unbiased-consensus.css";

const PLATFORM_LABELS: Record<SocialPlatform, { zh: string; en: string }> = {
  threads: { zh: "Threads", en: "Threads" },
  instagram: { zh: "Instagram", en: "Instagram" },
  youtube: { zh: "YouTube", en: "YouTube" },
  xiaohongshu: { zh: "小紅書", en: "Xiaohongshu" },
  reddit: { zh: "Reddit", en: "Reddit" },
  blog: { zh: "部落格", en: "Blog" },
  other: { zh: "公開來源", en: "Public source" },
};

function resolvePlatformLabel(link: PlaceSocialLinkPublic, isEn: boolean): string {
  if (link.canonical_url.startsWith("https://www.ptt.cc/")) {
    return isEn ? "PTT Food" : "PTT 食記";
  }
  return PLATFORM_LABELS[link.platform]?.[isEn ? "en" : "zh"] ?? link.platform;
}

function tierLabel(link: PlaceSocialLinkPublic, lang: SiteLang): string {
  if (link.ownership === "owned") {
    return lang === "en" ? "Savvy Editorial" : "Savvy 精選";
  }
  if (link.trust_tier === "verified_creator") {
    return lang === "en" ? "Verified Creator" : "核實創作者";
  }
  return lang === "en" ? "Verified Viral" : "社群熱議";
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
  const isEn = activeLang === "en";
  const badge = consensus.anti_ad_badge;
  const badgeLabel = isEn ? badge.label_en : badge.label_zh;
  const verifiedLinks = links.filter(
    (link) =>
      (link.trust_tier === "verified_creator" || link.trust_tier === "verified_viral") &&
      link.anti_shill_flags.length === 0,
  );

  if (verifiedLinks.length === 0) return null;

  const summaryText = isEn && consensus.summary_en ? consensus.summary_en : consensus.summary;
  const sourceHighlights =
    isEn && consensus.highlights_en && consensus.highlights_en.length > 0
      ? consensus.highlights_en
      : consensus.highlights;
  const sourceCaveats =
    isEn && consensus.caveats_en && consensus.caveats_en.length > 0
      ? consensus.caveats_en
      : consensus.caveats;
  const visibleHighlights = compact
    ? sourceHighlights.slice(0, 3)
    : sourceHighlights;
  const visibleCaveats = compact
    ? sourceCaveats.slice(0, 2)
    : sourceCaveats;
  const mustOrder = consensus.must_order ?? [];

  return (
    <section
      className={`consensus-box${compact ? " consensus-box--compact" : ""}`}
      aria-label={isEn ? "Unbiased social consensus" : "別人怎麼說（無業配共識）"}
    >
      <div className="consensus-box__head">
        <div className="consensus-box__heading-group">
          <span className="consensus-box__eyebrow">
            {isEn ? "WHAT PEOPLE SAY" : "別人怎麼說"}
          </span>
          <span className="consensus-box__badge" data-zero-ad={badge.zero_paid_ads ? "true" : "false"}>
            <span aria-hidden="true">✓</span>
            <span>{badgeLabel}</span>
          </span>
        </div>
        <span className="consensus-box__meta">
          {isEn
            ? `${consensus.source_count} verified ${consensus.source_count === 1 ? "source" : "sources"} · ${consensus.creator_count} ${consensus.creator_count === 1 ? "creator" : "creators"}`
            : `已核實 ${consensus.source_count} 則來源 · ${consensus.creator_count} 位創作者`}
          {badge.quarantined_count > 0 && (
            <>
              {" · "}
              {isEn
                ? `${badge.quarantined_count} ad/shill filtered`
                : `已過濾 ${badge.quarantined_count} 則疑似業配`}
            </>
          )}
        </span>
      </div>

      <p className="consensus-box__summary">{summaryText}</p>

      {isEn && consensus.summary_en && (
        <p className="consensus-box__translated-note">
          Distilled into English from local 2025–2026 Threads, Xiaohongshu, IG &amp; YouTube reviews — zero paid ads.
        </p>
      )}

      {mustOrder.length > 0 && (
        <div
          className="consensus-must-order"
          aria-label={isEn ? "Point and order dishes" : "必點招牌"}
        >
          <span className="consensus-must-order__label">
            {isEn ? "Point & Order" : "必點招牌"}
          </span>
          <div className="consensus-must-order__chips">
            {mustOrder.slice(0, compact ? 3 : 4).map((dish) => (
              <span className="consensus-must-order__chip" key={`${dish.local}|${dish.en}`}>
                {isEn ? (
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
          <h4 className="consensus-box__col-title">
            {isEn ? "Highlights" : "好評亮點"}
          </h4>
          {visibleHighlights.length > 0 ? (
            <ul>
              {visibleHighlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="consensus-box__empty">
              {isEn ? "Verified mention with core location details." : "已核實為真實推薦來源，點擊原文看詳細餐點。"}
            </p>
          )}
        </div>

        <div className="consensus-box__col consensus-box__col--caveats">
          <h4 className="consensus-box__col-title">
            {isEn ? "Honest Watch-outs" : "老實說・出發前注意"}
          </h4>
          {visibleCaveats.length > 0 ? (
            <ul>
              {visibleCaveats.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="consensus-box__empty">
              {isEn
                ? "No major caveats flagged yet; double-check hours & wait times before heading out."
                : "目前核實來源未回報明顯雷點；出發前仍建議確認當日營業時間與候位狀況。"}
            </p>
          )}
        </div>
      </div>

      {compact ? (
        <div className="consensus-sources-compact" aria-label={isEn ? "Creator sources" : "來源出處"}>
          {verifiedLinks.map((link) => {
            const platformText = resolvePlatformLabel(link, isEn);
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
        <div className="consensus-box__sources" aria-label={isEn ? "Creator sources" : "來源出處"}>
          {verifiedLinks.map((link) => {
            const platformText = resolvePlatformLabel(link, isEn);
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
                  {isEn
                    ? `Read original on ${platformText} ↗`
                    : `前往 ${platformText} 查看原文 ↗`}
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
