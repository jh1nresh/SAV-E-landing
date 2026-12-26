import { Fragment } from "react";
import {
  getAffiliatesForPage,
  type AffiliateItem,
  type AffiliateLocale,
  type AffiliateMerchant,
  type AffiliateSurface,
} from "../../lib/affiliates";
import { buildAffiliateOutboundHref } from "../../lib/affiliate-outbound.mjs";
import { pickLang } from "../site";
import AffiliateClickTracker from "./AffiliateClickTracker";
import "./booking-cta.css";

export type BookingCtaProps = {
  surface: AffiliateSurface;
  slug: string;
  title?: string;
  locale?: AffiliateLocale;
  variant?: "card" | "pill" | "footer";
  subIdPrefix?: string;
  offers?: AffiliateItem[];
  ticketPill?: { subId: string; intro: React.ReactNode; label: string };
  showReassurance?: boolean;
  featuredMerchant?: AffiliateMerchant;
};

type ExtendedAffiliateItem = AffiliateItem & {
  primary?: boolean;
  ctaText?: string;
};

const DEFAULT_TITLES: Record<AffiliateLocale, Record<AffiliateSurface, string>> = {
  "zh-Hant": {
    travel: "行前預訂與交通票券",
    guide: "出發前順手備齊這些工具",
    post: "順遊票券、體驗與出遊比價",
    metro: "周邊精選票券與出遊優惠",
    explore: "出發前備妥票券與免翻牆上網",
  },
  "zh-Hans": {
    travel: "行前预订与交通票券",
    guide: "出发前顺手备齐这些工具",
    post: "顺游票券、体验与出游比价",
    metro: "周边精选票券与出游优惠",
    explore: "出发前备妥票券与免翻墙上网",
  },
  en: {
    travel: "Book Hotels, Tickets & Connectivity Before You Go",
    guide: "Helpful Trip Tools Before Departure",
    post: "Compare Tickets, Transport & Nearby Stays",
    metro: "Nearby Hotels & Experience Passes",
    explore: "Travel Essentials & No-VPN eSIM",
  },
  ja: {
    travel: "出発前に予約できるチケット・ホテル・eSIM",
    guide: "出発前にそろえておきたい旅行ツール",
    post: "周辺チケット・体験・ホテル比較",
    metro: "駅周辺の体験パス・ホテル予約",
    explore: "旅行チケット・VPN不要のeSIM",
  },
  ko: {
    travel: "출발 전 미리 예약하는 티켓·숙소·eSIM",
    guide: "출발 전 챙겨두면 좋은 여행 필수품",
    post: "주변 티켓·액티비티·숙소 비교",
    metro: "역 주변 인기 티켓 및 숙소 특가",
    explore: "여행 필수 티켓 및 VPN 불필요 eSIM",
  },
};

const REASSURANCE = {
  "zh-Hant": "含早鳥優惠・電子憑證",
  "zh-Hans": "含早鸟优惠 · 电子凭证",
  en: "Instant e-tickets & live rates",
  ja: "即時発券・最新料金",
  ko: "모바일 즉시 발권 · 실시간 요금",
} as const;

const TOP_PICK = {
  "zh-Hant": "推薦首選",
  "zh-Hans": "推荐首选",
  en: "Top pick",
  ja: "おすすめ",
  ko: "추천",
} as const;

const DISCLOSURE = {
  "zh-Hant": "含聯盟連結，預訂不影響售價",
  "zh-Hans": "含联盟链接，预订不影响售价",
  en: "Affiliate links at no extra cost to you",
  ja: "アフィリエイトリンクを含みます（追加料金はかかりません）",
  ko: "제휴 링크가 포함되어 있으며 추가 비용은 발생하지 않습니다",
} as const;

function fallbackCtaText(merchant: AffiliateMerchant, locale: AffiliateLocale): string {
  switch (merchant) {
    case "klook":
      return pickLang(
        { "zh-Hant": "買早鳥票", "zh-Hans": "买早鸟票", en: "Check tickets", ja: "チケットを見る", ko: "티켓 보기" },
        locale,
      );
    case "kkday":
      return pickLang(
        { "zh-Hant": "看優惠票", "zh-Hans": "看优惠票", en: "View deals", ja: "お得に予約", ko: "특가 보기" },
        locale,
      );
    case "tripcom":
      return pickLang(
        { "zh-Hant": "查即時價", "zh-Hans": "查实时价", en: "Check rates", ja: "料金を見る", ko: "요금 확인" },
        locale,
      );
    case "airalo":
      return pickLang(
        { "zh-Hant": "買 eSIM", "zh-Hans": "买 eSIM", en: "Get eSIM", ja: "eSIMを購入", ko: "eSIM 보기" },
        locale,
      );
    case "tiqets":
      return pickLang(
        { "zh-Hant": "買免排隊票", "zh-Hans": "买免排队票", en: "Book mobile tickets", ja: "チケットを見る", ko: "티켓 예매" },
        locale,
      );
    case "gocity":
      return pickLang(
        { "zh-Hant": "看城市通票", "zh-Hans": "看城市通票", en: "See city passes", ja: "パスを見る", ko: "패스 보기" },
        locale,
      );
    case "radicalstorage":
      return pickLang(
        { "zh-Hant": "查寄放據點", "zh-Hans": "查寄存网点", en: "Find bag storage", ja: "荷物預かりを探す", ko: "짐 보관 찾기" },
        locale,
      );
    case "welcomepickups":
      return pickLang(
        { "zh-Hant": "預約機場接送", "zh-Hans": "预约机场接送", en: "Book airport pickup", ja: "空港送迎を予約", ko: "공항 픽업 예약" },
        locale,
      );
    default:
      return pickLang(
        { "zh-Hant": "查看優惠", "zh-Hans": "查看优惠", en: "Check price", ja: "詳細を見る", ko: "가격 확인" },
        locale,
      );
  }
}

export default function BookingCta({
  surface,
  slug,
  title,
  locale = "zh-Hant",
  variant = "card",
  subIdPrefix,
  offers,
  ticketPill,
  showReassurance = true,
  featuredMerchant,
}: BookingCtaProps) {
  const items = offers ?? getAffiliatesForPage(surface, slug, {
    locale,
    ...(subIdPrefix ? { subIdPrefix } : {}),
  }) as ExtendedAffiliateItem[];
  if (items.length === 0) return null;

  if (featuredMerchant) {
    const item = items.find(offer => offer.merchant === featuredMerchant);
    if (!item) return null;
    return (
      <div className="guide-action">
        <a className="guide-button" href={buildAffiliateOutboundHref({ href: item.href, merchant: item.merchant, subId: item.subId })} target="_blank" rel="nofollow sponsored noopener noreferrer"
          data-affiliate-subid={item.subId} data-affiliate-merchant={item.merchant}
          data-affiliate-surface={surface} data-affiliate-slug={slug}
          data-affiliate-variant="featured" data-affiliate-position={0} data-affiliate-label={item.label}>
          {title ?? item.label} ↗
        </a>
        <small>{item.merchantLabel} · {pickLang(DISCLOSURE, locale)}</small>
      </div>
    );
  }
  const heading = title ?? DEFAULT_TITLES[locale][surface];
  const headingId = `booking-cta-${surface}-${slug}-${locale}-${variant}${subIdPrefix ? `-${subIdPrefix}` : ""}`.replace(/[^a-zA-Z0-9_-]/g, "-");
  const hasExplicitPrimary = items.some((item) => item.primary === true);

  const primaryIndex = hasExplicitPrimary
    ? items.findIndex((item) => item.primary === true)
    : 0;
  const secondaryCount = Math.max(0, items.length - (primaryIndex >= 0 ? 1 : 0));
  const gridColsClass =
    secondaryCount === 3
      ? "booking-cta__grid--cols-3"
      : secondaryCount === 1
        ? "booking-cta__grid--cols-1"
        : "booking-cta__grid--cols-2";

  return (
    <section
      className={`booking-cta booking-cta--${variant}`}
      aria-labelledby={headingId}
    >
      <AffiliateClickTracker />
      <div className="booking-cta__head">
        <h2 className="booking-cta__title" id={headingId}>
          {heading}
        </h2>
        {showReassurance && (
          <span className="booking-cta__reassurance">
            {pickLang(REASSURANCE, locale)}
          </span>
        )}
      </div>

      {variant === "pill" ? (
        <div className="booking-cta__pills">
          {items.map((item, index) => {
            const isPrimary = Boolean(
              item.primary ?? (!hasExplicitPrimary && index === 0),
            );
            const actionText =
              item.ctaText?.trim() || fallbackCtaText(item.merchant, locale);

            const ticket = ticketPill?.subId === item.subId ? ticketPill : undefined;
            const link = (
              <a
                key={item.subId}
                className={
                  isPrimary
                    ? "booking-cta__pill booking-cta__pill--primary"
                    : "booking-cta__pill"
                }
                href={buildAffiliateOutboundHref({ href: item.href, merchant: item.merchant, subId: item.subId })}
                target="_blank"
                rel="nofollow sponsored noopener noreferrer"
                data-affiliate-subid={item.subId}
                data-affiliate-merchant={item.merchant}
                data-affiliate-surface={surface}
                data-affiliate-slug={slug}
                data-affiliate-variant={variant}
                data-affiliate-position={index}
                data-affiliate-label={item.label}
              >
                {isPrimary && (
                  <span className="booking-cta__pill-badge">
                    {pickLang(TOP_PICK, locale)}
                  </span>
                )}
                {ticket ? (
                  <span className="booking-cta__ticket">{ticket.label} <span aria-hidden="true">↗</span></span>
                ) : (
                  <>
                    <span className="booking-cta__pill-label">{item.label}</span>
                    <span className="booking-cta__pill-action">
                      {actionText} <span aria-hidden="true">↗</span>
                    </span>
                  </>
                )}
              </a>
            );
            return ticket
              ? <Fragment key={item.subId}>{ticket.intro}{link}</Fragment>
              : link;
          })}
        </div>
      ) : (
        <div className={`booking-cta__grid ${gridColsClass}`}>
          {items.map((item, index) => {
            const isPrimary = Boolean(
              item.primary ?? (!hasExplicitPrimary && index === 0),
            );
            const actionText =
              item.ctaText?.trim() || fallbackCtaText(item.merchant, locale);

            return (
              <a
                key={item.subId}
                className={
                  isPrimary
                    ? "booking-cta__item booking-cta__item--primary"
                    : "booking-cta__item"
                }
                href={buildAffiliateOutboundHref({ href: item.href, merchant: item.merchant, subId: item.subId })}
                target="_blank"
                rel="nofollow sponsored noopener noreferrer"
                data-affiliate-subid={item.subId}
                data-affiliate-merchant={item.merchant}
                data-affiliate-surface={surface}
                data-affiliate-slug={slug}
                data-affiliate-variant={variant}
                data-affiliate-position={index}
                data-affiliate-label={item.label}
              >
                <span className="booking-cta__item-body">
                  <span className="booking-cta__item-top">
                    <span className="booking-cta__merchant">
                      {item.merchantLabel}
                    </span>
                    <span className="booking-cta__badges">
                      {isPrimary && (
                        <span className="booking-cta__top-pick">
                          {pickLang(TOP_PICK, locale)}
                        </span>
                      )}
                      {item.badge && (
                        <span className="booking-cta__badge">{item.badge}</span>
                      )}
                    </span>
                  </span>
                  <span className="booking-cta__label">{item.label}</span>
                  {item.sublabel && (
                    <span className="booking-cta__sublabel">{item.sublabel}</span>
                  )}
                </span>
                <span className="booking-cta__item-foot">
                  <span
                    className={
                      isPrimary
                        ? "booking-cta__action booking-cta__action--primary"
                        : "booking-cta__action"
                    }
                  >
                    {actionText} <span aria-hidden="true">↗</span>
                  </span>
                </span>
              </a>
            );
          })}
        </div>
      )}

      <p className="booking-cta__disclosure">
        {pickLang(DISCLOSURE, locale)}
      </p>
    </section>
  );
}
