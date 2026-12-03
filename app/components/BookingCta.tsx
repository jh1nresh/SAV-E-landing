import {
  getAffiliatesForPage,
  type AffiliateLocale,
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

const DEFAULT_TITLES: Record<AffiliateLocale, Record<AffiliateSurface, string>> = {
  "zh-Hant": {
    travel: "行前預訂與交通票券",
    guide: "出發前順手備齊這些工具",
    post: "順遊票券、交通與住宿比價",
    metro: "這站周邊住宿與行程票券",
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

export default function BookingCta({
  surface,
  slug,
  title,
  locale = "zh-Hant",
  variant = "card",
}: BookingCtaProps) {
  const items = getAffiliatesForPage(surface, slug, { locale });
  if (items.length === 0) return null;

  const isEn = locale === "en";
  const heading = title ?? DEFAULT_TITLES[locale][surface];
  const headingId = `booking-cta-${surface}-${slug}-${locale}-${variant}`.replace(/[^a-zA-Z0-9_-]/g, "-");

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
        <span className="booking-cta__tag">
          {isEn ? "Partner Links" : "合作預訂｜Partner Links"}
        </span>
      </div>

      {variant === "pill" ? (
        <div className="booking-cta__pills">
          {items.map((item) => (
            <a
              key={item.subId}
              className="booking-cta__pill"
              href={item.href}
              target="_blank"
              rel="sponsored noopener noreferrer"
              data-affiliate-subid={item.subId}
              data-affiliate-merchant={item.merchant}
              data-affiliate-surface={surface}
              data-affiliate-slug={slug}
              data-affiliate-variant={variant}
            >
              <span>{item.label}</span>
              <span aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      ) : (
        <div className="booking-cta__grid">
          {items.map((item) => (
            <a
              key={item.subId}
              className="booking-cta__item"
              href={item.href}
              target="_blank"
              rel="sponsored noopener noreferrer"
              data-affiliate-subid={item.subId}
              data-affiliate-merchant={item.merchant}
              data-affiliate-surface={surface}
              data-affiliate-slug={slug}
              data-affiliate-variant={variant}
            >
              <span className="booking-cta__item-top">
                <span className="booking-cta__merchant">
                  {item.merchantLabel}
                </span>
                {item.badge && (
                  <span className="booking-cta__badge">{item.badge}</span>
                )}
              </span>
              <span className="booking-cta__label">{item.label} ↗</span>
              {item.sublabel && (
                <span className="booking-cta__sublabel">{item.sublabel}</span>
              )}
            </a>
          ))}
        </div>
      )}

      <p className="booking-cta__disclosure">
        {isEn
          ? "Affiliate links: we may earn a commission at no extra cost to you."
          : "含合作夥伴連結，透過連結預訂我們可能獲得分潤，不影響您的購買價格。Affiliate links: we may earn a commission at no extra cost to you."}
      </p>
    </section>
  );
}
