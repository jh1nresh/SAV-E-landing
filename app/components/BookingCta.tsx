import {
  getAffiliatesForPage,
  type AffiliateItem,
  type AffiliateLocale,
  type AffiliateMerchant,
  type AffiliateSurface,
} from "../../lib/affiliates";
import AffiliateClickTracker from "./AffiliateClickTracker";
import "./booking-cta.css";

export type BookingCtaProps = {
  surface: AffiliateSurface;
  slug: string;
  title?: string;
  locale?: AffiliateLocale;
  variant?: "card" | "pill" | "footer";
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
  en: {
    travel: "Book Hotels, Tickets & Connectivity Before You Go",
    guide: "Helpful Trip Tools Before Departure",
    post: "Compare Tickets, Transport & Nearby Stays",
    metro: "Nearby Hotels & Experience Passes",
    explore: "Travel Essentials & No-VPN eSIM",
  },
};

function fallbackCtaText(merchant: AffiliateMerchant, isEn: boolean): string {
  switch (merchant) {
    case "klook":
      return isEn ? "Check tickets" : "買早鳥票";
    case "kkday":
      return isEn ? "View deals" : "看優惠票";
    case "tripcom":
      return isEn ? "Check rates" : "查即時價";
    case "airalo":
      return isEn ? "Get eSIM" : "買 eSIM";
    default:
      return isEn ? "Check price" : "查看優惠";
  }
}

export default function BookingCta({
  surface,
  slug,
  title,
  locale = "zh-Hant",
  variant = "card",
}: BookingCtaProps) {
  const items = getAffiliatesForPage(surface, slug, { locale }) as ExtendedAffiliateItem[];
  if (items.length === 0) return null;

  const isEn = locale === "en";
  const heading = title ?? DEFAULT_TITLES[locale][surface];
  const headingId = `booking-cta-${surface}-${slug}-${locale}-${variant}`.replace(/[^a-zA-Z0-9_-]/g, "-");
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
        <span className="booking-cta__reassurance">
          {isEn ? "Instant e-tickets & live rates" : "含早鳥優惠・電子憑證"}
        </span>
      </div>

      {variant === "pill" ? (
        <div className="booking-cta__pills">
          {items.map((item, index) => {
            const isPrimary = Boolean(
              item.primary ?? (!hasExplicitPrimary && index === 0),
            );
            const actionText =
              item.ctaText?.trim() || fallbackCtaText(item.merchant, isEn);

            return (
              <a
                key={item.subId}
                className={
                  isPrimary
                    ? "booking-cta__pill booking-cta__pill--primary"
                    : "booking-cta__pill"
                }
                href={item.href}
                target="_blank"
                rel="sponsored noopener noreferrer"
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
                    {isEn ? "Top pick" : "推薦首選"}
                  </span>
                )}
                <span className="booking-cta__pill-label">{item.label}</span>
                <span className="booking-cta__pill-action">
                  {actionText} <span aria-hidden="true">↗</span>
                </span>
              </a>
            );
          })}
        </div>
      ) : (
        <div className={`booking-cta__grid ${gridColsClass}`}>
          {items.map((item, index) => {
            const isPrimary = Boolean(
              item.primary ?? (!hasExplicitPrimary && index === 0),
            );
            const actionText =
              item.ctaText?.trim() || fallbackCtaText(item.merchant, isEn);

            return (
              <a
                key={item.subId}
                className={
                  isPrimary
                    ? "booking-cta__item booking-cta__item--primary"
                    : "booking-cta__item"
                }
                href={item.href}
                target="_blank"
                rel="sponsored noopener noreferrer"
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
                          {isEn ? "Top pick" : "推薦首選"}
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
        {isEn
          ? "Affiliate links at no extra cost to you"
          : "含聯盟連結，預訂不影響售價"}
      </p>
    </section>
  );
}
