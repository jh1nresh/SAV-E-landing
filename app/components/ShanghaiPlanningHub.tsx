import {
  getShanghaiFunnelLinks,
  type ShanghaiFunnelLocale,
} from "../../lib/shanghai-funnel.mjs";
import "./shanghai-planning-hub.css";

export type ShanghaiPlanningHubProps = {
  currentPath: string;
  currentSlug?: string;
  locale?: ShanghaiFunnelLocale;
  compact?: boolean;
};

const HUB_COPY: Record<
  ShanghaiFunnelLocale,
  {
    aria: string;
    eyebrow: string;
    heading: string;
    lead: string;
    openLabel: string;
    moreLabel: string;
  }
> = {
  "zh-Hant": {
    aria: "上海行前與下一步規劃",
    eyebrow: "上海行前／下一步規劃",
    heading: "順手把上海住宿、迪士尼與上網一次排好",
    lead: "逛完武康路、徐家匯與在地美食後，直接接續免費接駁飯店、早享門票、浦東接送與進大陸上網工具。",
    openLabel: "查看攻略 →",
    moreLabel: "更多上海延伸攻略：",
  },
  "zh-Hans": {
    aria: "上海行前与下一步规划",
    eyebrow: "上海行前／下一步规划",
    heading: "顺手把上海住宿、迪士尼与上网一次排好",
    lead: "逛完武康路、徐家汇与本地美食后，直接衔接免费接驳酒店、早享门票、浦东接送与出行工具。",
    openLabel: "查看攻略 →",
    moreLabel: "更多上海延伸攻略：",
  },
  en: {
    aria: "Shanghai next-step planning",
    eyebrow: "Shanghai Trip Planning Hub",
    heading: "Plan Your Next Step: Hotels, Disneyland & China eSIM",
    lead: "Move smoothly from Shanghai neighborhoods and local eats into free-shuttle Disney hotels, Early Park Entry tickets, Pudong transfers, and no-VPN connectivity.",
    openLabel: "Open guide →",
    moreLabel: "More Shanghai guides:",
  },
  ja: {
    aria: "上海旅行の次のステップ",
    eyebrow: "上海旅行・次のステップ",
    heading: "上海ホテル・ディズニー・中国eSIMをまとめて計画",
    lead: "武康路やローカルグルメのあとは、無料送迎ホテル・ディズニーチケット・浦東空港アクセス・VPN不要eSIMまで一気に確認できます。",
    openLabel: "ガイドを見る →",
    moreLabel: "その他の上海ガイド：",
  },
  ko: {
    aria: "상하이 여행 다음 단계 계획",
    eyebrow: "상하이 여행 다음 단계",
    heading: "상하이 숙소·디즈니·중국 eSIM 한 번에 준비하기",
    lead: "우캉루·로컬 맛집 일정에 이어 무료 셔틀 호텔, 디즈니 얼리 엔트리 티켓, 푸둥 공항 이동, VPN 불필요 eSIM까지 이어서 확인하세요.",
    openLabel: "가이드 보기 →",
    moreLabel: "더 많은 상하이 가이드:",
  },
};

export default function ShanghaiPlanningHub({
  currentPath,
  currentSlug,
  locale = "zh-Hant",
  compact = false,
}: ShanghaiPlanningHubProps) {
  const copy = HUB_COPY[locale] ?? HUB_COPY["zh-Hant"];
  const { primaryCards, quickLinks } = getShanghaiFunnelLinks({
    currentPath,
    currentSlug,
    locale,
  });

  if (primaryCards.length === 0) return null;

  const headingId = `shanghai-planning-hub-${(currentSlug || currentPath).replace(/[^a-zA-Z0-9_-]/g, "-")}`;

  return (
    <section
      className={compact ? "sh-funnel sh-funnel--compact" : "sh-funnel"}
      aria-labelledby={headingId}
      aria-label={copy.aria}
    >
      <div className="sh-funnel__head">
        <span className="sh-funnel__eyebrow">{copy.eyebrow}</span>
        <h2 className="sh-funnel__heading" id={headingId}>
          {copy.heading}
        </h2>
        <p className="sh-funnel__lead">{copy.lead}</p>
      </div>

      <div className="sh-funnel__grid">
        {primaryCards.map((card) => (
          <a key={card.id} className="sh-funnel__card" href={card.href}>
            <span className="sh-funnel__tag">{card.tag}</span>
            <strong className="sh-funnel__title">{card.title}</strong>
            <span className="sh-funnel__summary">{card.summary}</span>
            <span className="sh-funnel__cta">{copy.openLabel}</span>
          </a>
        ))}
      </div>

      {!compact && quickLinks.length > 0 && (
        <div className="sh-funnel__more">
          <span className="sh-funnel__more-label">{copy.moreLabel}</span>
          <div className="sh-funnel__links">
            {quickLinks.map((item) => (
              <a key={item.id} className="sh-funnel__chip" href={item.href}>
                {item.label} →
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
