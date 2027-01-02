import ReaderTitle from "./ReaderTitle";
import SectionMark from "./SectionMark";
import TravelShelf from "./TravelShelf";
import { notFound } from "next/navigation";
import {
  EN_TRAVEL_ROOT,
  JA_TRAVEL_ROOT,
  KO_TRAVEL_ROOT,
  TRAVEL_INDEX_LANGUAGES,
  TRAVEL_ROOT,
  ZH_CN_TRAVEL_ROOT,
  enTravelGuides,
  enTravelPath,
  jaTravelGuides,
  jaTravelPath,
  koTravelGuides,
  koTravelPath,
  travelGuideHreflang,
  travelGuides,
  travelMetadata,
  travelPath,
  travelPathForLocale,
  travelRootForLocale,
  zhCnTravelGuides,
  zhCnTravelPath,
  type TravelGuide,
  type TravelGuideTranslation,
  type TravelLocale,
} from "../zh-tw/travel/content";
import {
  getAffiliatesForPage,
  getTravelMerchantLink,
  resolveAffiliateParagraphLink,
} from "../../lib/affiliates";
import { buildAffiliateOutboundHref } from "../../lib/affiliate-outbound.mjs";
import DetailCover from "./DetailCover";
import { getTravelCover } from "../../lib/editorial-covers";
import { DUPLICATE_TRAVEL_CANONICAL_REDIRECTS } from "../../lib/canonical-redirects.mjs";
import { EXPLORE_CITY_BY_ID, EXPLORE_CITY_REGISTRY } from "../../lib/explore-cities.mjs";
import { getFoodStations, getShanghaiFoodStations, type FoodStation } from "../../lib/metro";
import { guideStationName, safeJsonLd, stationNameEn } from "../../lib/metro-guide.mjs";
import {
  buildEditorialPersonNode,
  EDITOR_JHIN_PATH,
  SITE_ORIGIN,
} from "../../lib/site-content";
import {
  getSocialCityById,
  getVerifiedEligibleSocialPlaces,
  getVerifiedSocialPlaceBySlug,
} from "../../lib/social-places";
import { toZhHans } from "../../lib/zh-convert.mjs";
import BookingCta from "./BookingCta";
import DirectAnswerBlock from "./DirectAnswerBlock";
import MobileStickyTicketBar from "./MobileStickyTicketBar";
import { getDirectAnswer } from "../../lib/seo-direct-answers";
import PostGallery from "./PostGallery";
import ShanghaiPlanningHub from "./ShanghaiPlanningHub";
import TestList from "../TestList";
import { isShanghaiTravelGuide } from "../../lib/shanghai-funnel.mjs";
import { getAppCtaCopy } from "../../lib/release-state.mjs";
import { APP_STORE_URL } from "../site";
import {
  encodeGuideToSwiftListUrl,
  isValidCoord,
} from "../../lib/editorial-list-payload";
import InteractivePhotoMapMount, {
  type InteractivePhotoMapPlace,
} from "./InteractivePhotoMapMount";

export type { TravelLocale };

const DEFAULT_SHARE_IMAGE = `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;

const LOCALE_SWITCH_LABELS: Record<TravelLocale, string> = {
  "zh-Hant": "繁體中文",
  "zh-Hans": "简体中文",
  en: "English",
  ja: "日本語",
  ko: "한국어",
};

const INDEX_COPY: Record<
  TravelLocale,
  {
    root: string;
    title: string;
    schemaName: string;
    description: string;
    backHref: string;
    backLabel: string;
    eyebrow: string;
    countLabel: (n: number) => string;
    lead: string;
    relatedAria: string;
    readLabel: string;
    emptyText: string;
    metroHref: string;
    metroLabel: string;
    guidesHref: string;
    guidesLabel: string;
    exploreHref: string;
    exploreLabel: string;
  }
> = {
  "zh-Hant": {
    root: TRAVEL_ROOT,
    title: "旅行攻略",
    schemaName: "旅行攻略｜Savvy",
    description:
      "精選上海、台北、釜山、福岡、巴黎與凱恩斯等城市的自由行攻略，整理必吃名店清單、住宿選區、Klook 與 Trip.com 門票住宿預訂及散步動線。",
    backHref: "/",
    backLabel: "← 回到 Savvy",
    eyebrow: "Savvy 城市與旅行特輯",
    countLabel: (n) => `${n} 篇攻略`,
    lead: "精選上海、台北、釜山、福岡、巴黎與凱恩斯的散步動線、美食清單與票券交通比較。",
    relatedAria: "更多攻略",
    readLabel: "閱讀攻略 →",
    emptyText: "旅行攻略整理中。",
    metroHref: "/metro",
    metroLabel: "台北、上海捷運美食",
    guidesHref: "/zh-tw/guides",
    guidesLabel: "收藏整理指南",
    exploreHref: "/explore",
    exploreLabel: "無業配創作者地圖",
  },
  "zh-Hans": {
    root: ZH_CN_TRAVEL_ROOT,
    title: "旅行攻略",
    schemaName: "旅行攻略｜Savvy",
    description:
      "精选上海、台北、釜山、福冈、巴黎与凯恩斯等城市的自由行攻略，整理必吃名店清单、酒店选区、Klook 与 Trip.com 门票住宿预订及步行路线。",
    backHref: "/?lang=zh-Hans",
    backLabel: "← 返回 Savvy",
    eyebrow: "Savvy 城市与旅行特辑",
    countLabel: (n) => `${n} 篇攻略`,
    lead: "精选上海、台北、釜山、福冈、巴黎与凯恩斯的步行路线、美食清单与票券交通比较。",
    relatedAria: "更多攻略",
    readLabel: "阅读攻略 →",
    emptyText: "旅行攻略整理中。",
    metroHref: "/zh-cn/metro",
    metroLabel: "台北、上海地铁美食",
    guidesHref: "/zh-cn/guides",
    guidesLabel: "收藏整理指南",
    exploreHref: "/explore?lang=zh-Hans",
    exploreLabel: "无广创作者地图",
  },
  en: {
    root: EN_TRAVEL_ROOT,
    title: "Travel Guides",
    schemaName: "Travel Guides | Savvy",
    description:
      "Curated Shanghai and Taipei food & city guides with local Chinese taxi addresses, Metro exits, Trip.com hotel picks, Klook Shanghai Disneyland & pass comparisons, and Savvy early-access map lists.",
    backHref: "/?lang=en",
    backLabel: "← Back to Savvy",
    eyebrow: "Savvy Cross-Strait Food & City Curation",
    countLabel: (n) => `${n} Guides`,
    lead: "Walkable Shanghai and Taipei food itineraries with local taxi addresses, Metro exits, and ticket comparisons.",
    relatedAria: "More resources",
    readLabel: "Read guide →",
    emptyText: "English guides are being prepared.",
    metroHref: "/en/metro",
    metroLabel: "Taipei & Shanghai Metro Food Maps →",
    guidesHref: "/en/guides",
    guidesLabel: "Place-Saving Guides",
    exploreHref: "/explore?lang=en",
    exploreLabel: "Ad-Free Creator Map",
  },
  ja: {
    root: JA_TRAVEL_ROOT,
    title: "旅行・グルメガイド",
    schemaName: "旅行・グルメガイド｜Savvy",
    description:
      "台北・上海・福岡・釜山・パリなどの街歩きグルメと観光ガイド。駅出口からの徒歩案内、現地住所、チケット・ホテル・eSIM比較をまとめて確認できます。",
    backHref: "/?lang=ja",
    backLabel: "← Savvy へ戻る",
    eyebrow: "Savvy 都市・グルメ特集",
    countLabel: (n) => (n > 0 ? `${n} 件のガイド` : "日本語版順次公開中"),
    lead: "台北・上海・日本・韓国・欧州の街歩きルート、現地住所付きグルメ一覧、チケット・ホテル比較を日本語でチェック。",
    relatedAria: "関連コンテンツ",
    readLabel: "ガイドを読む →",
    emptyText:
      "日本語の旅行特集ガイドは順次公開しています。今すぐ使える台北MRT・上海地下鉄117駅ガイドや広告なしグルメマップもあわせてご覧ください。",
    metroHref: "/ja/metro",
    metroLabel: "台北MRT・上海地下鉄グルメ（117駅）→",
    guidesHref: "/ja/guides",
    guidesLabel: "スポット保存・整理ガイド →",
    exploreHref: "/explore?lang=ja",
    exploreLabel: "広告なしクリエイターマップ →",
  },
  ko: {
    root: KO_TRAVEL_ROOT,
    title: "여행 & 맛집 가이드",
    schemaName: "여행 & 맛집 가이드 | Savvy",
    description:
      "타이베이·상하이·후쿠오카·부산·파리 등 주요 도시의 도보 맛집 동선, 현지 주소, 지하철 출구 안내, 티켓·숙소·eSIM 비교를 한눈에 확인하세요.",
    backHref: "/?lang=ko",
    backLabel: "← Savvy로 돌아가기",
    eyebrow: "Savvy 도시 & 미식 큐레이션",
    countLabel: (n) => (n > 0 ? `${n}개 가이드` : "한국어판 순차 공개 중"),
    lead: "타이베이·상하이·일본·한국·유럽의 도보 맛집 동선, 현지 주소, 티켓·호텔 비교를 한국어로 간편하게 확인하세요.",
    relatedAria: "관련 리소스",
    readLabel: "가이드 보기 →",
    emptyText:
      "한국어 여행 특집 가이드는 순차적으로 공개되고 있습니다. 지금 바로 이용할 수 있는 타이베이 MRT·상하이 지하철 117개 역 맛집 가이드와 광고 없는 지도를 먼저 둘러보세요.",
    metroHref: "/ko/metro",
    metroLabel: "타이베이 MRT·상하이 지하철 맛집 (117역) →",
    guidesHref: "/ko/guides",
    guidesLabel: "장소 저장·정리 가이드 →",
    exploreHref: "/explore?lang=ko",
    exploreLabel: "광고 없는 크리에이터 지도 →",
  },
};

const ARTICLE_UI: Record<
  TravelLocale,
  {
    backLabel: string;
    breadcrumbIndex: string;
    bylinePrefix: string;
    galleryHeading: string;
    gallerySubtitle: (n: number) => string;
    galleryRegion: string;
    tldrHeading: string;
    tocAria: string;
    placesHeadingCn: string;
    placesHeadingOther: string;
    localAddressLabelCn: string;
    localAddressLabelOther: string;
    transitPrefix: string;
    tableActionCol: string;
    tableCheckPrice: string;
    tableDisclosure: string;
    faqHeading: string;
    nextAria: string;
    nextHeading: string;
    nextBody: string;
    pillCtaTitle: (city: string) => string;
    cardCtaTitle: (city: string) => string;
    relatedAria: string;
    relatedHeading: string;
    allGuidesLabel: string;
    langSwitchPrefix: string;
  }
> = {
  "zh-Hant": {
    backLabel: "← 旅行攻略",
    breadcrumbIndex: "旅行攻略",
    bylinePrefix: "Savvy · 資料整理於 ",
    galleryHeading: "特展圖卡總覽",
    gallerySubtitle: (n) => `共 ${n} 張 · 左右滑看，點圖放大`,
    galleryRegion: "攻略圖卡，可左右捲動",
    tldrHeading: "快速看重點",
    tocAria: "文章目錄",
    placesHeadingCn: "精選地點清單（含當地地址與導航）",
    placesHeadingOther: "精選地點清單（含當地地址與導航）",
    localAddressLabelCn: "當地店名與地址（計程車／導航）：",
    localAddressLabelOther: "當地店名與地址（計程車／導航）：",
    transitPrefix: "交通：",
    tableActionCol: "預訂連結",
    tableCheckPrice: "查即時票價",
    tableDisclosure: "表格內預訂連結含聯盟分潤，不影響您的購買價格。",
    faqHeading: "常見問題",
    nextAria: "下一步",
    nextHeading: "把想去的地點存進自己的地圖",
    nextBody:
      "把社群與攻略裡的地點整理成你的私人地圖，核對正確分店、出門順路打卡。",
    pillCtaTitle: (city) => `${city}快速訂票與上網`,
    cardCtaTitle: (city) => `${city}熱門票券與行程預訂`,
    relatedAria: "更多旅行攻略",
    relatedHeading: "延伸閱讀：更多旅行攻略",
    allGuidesLabel: "所有旅行攻略 →",
    langSwitchPrefix: "其他語言：",
  },
  "zh-Hans": {
    backLabel: "← 旅行攻略",
    breadcrumbIndex: "旅行攻略",
    bylinePrefix: "Savvy · 资料整理于 ",
    galleryHeading: "攻略图卡总览",
    gallerySubtitle: (n) => `共 ${n} 张 · 左右滑动，点击放大`,
    galleryRegion: "攻略图卡，可左右滚动",
    tldrHeading: "TL;DR 快速结论",
    tocAria: "文章目录",
    placesHeadingCn: "精选地点清单（含本地地址与导航）",
    placesHeadingOther: "精选地点清单（含本地地址与导航）",
    localAddressLabelCn: "本地店名与地址（打车／导航）：",
    localAddressLabelOther: "本地店名与地址（打车／导航）：",
    transitPrefix: "交通：",
    tableActionCol: "预订链接",
    tableCheckPrice: "查实时票价",
    tableDisclosure: "表格内预订链接含联盟返佣，不影响您的购买价格。",
    faqHeading: "常见问题",
    nextAria: "下一步",
    nextHeading: "把想去的地点存进自己的地图",
    nextBody:
      "把社媒与攻略里的地点整理成你的私人地图，核对准确分店、出门顺路打卡。",
    pillCtaTitle: (city) => `${city}快速订票与上网`,
    cardCtaTitle: (city) => `${city}热门票券与行程预订`,
    relatedAria: "更多旅行攻略",
    relatedHeading: "延伸阅读：更多旅行攻略",
    allGuidesLabel: "全部旅行攻略 →",
    langSwitchPrefix: "其他语言：",
  },
  en: {
    backLabel: "← Travel Guides",
    breadcrumbIndex: "Travel Guides",
    bylinePrefix: "Savvy · Curated ",
    galleryHeading: "Visual Guide Cards",
    gallerySubtitle: (n) => `${n} cards · Swipe to browse, click to enlarge`,
    galleryRegion: "Guide gallery cards, scroll horizontally",
    tldrHeading: "TL;DR Quick Takeaways",
    tocAria: "Table of contents",
    placesHeadingCn: "Curated Places (with Local Chinese Taxi Addresses)",
    placesHeadingOther: "Curated Places (with Local Addresses & Transit)",
    localAddressLabelCn: "Show driver / Amap:",
    localAddressLabelOther: "Address:",
    transitPrefix: "Transit: ",
    tableActionCol: "Book",
    tableCheckPrice: "Check price",
    tableDisclosure: "Booking links in this table include affiliate links at no extra cost to you.",
    faqHeading: "Frequently Asked Questions",
    nextAria: "Next step",
    nextHeading: "Save Every Spot to Your Own Map",
    nextBody:
      "Turn food guides and social saves into one clean personal map, with verified branches ready before you head out.",
    pillCtaTitle: (city) => `Quick ${city} Tickets, Hotels & eSIM`,
    cardCtaTitle: (city) => `Book ${city} Hotels, Tickets & eSIM`,
    relatedAria: "More travel guides",
    relatedHeading: "Related Travel Guides",
    allGuidesLabel: "All English Travel Guides →",
    langSwitchPrefix: "Languages:",
  },
  ja: {
    backLabel: "← 旅行・グルメガイド",
    breadcrumbIndex: "旅行・グルメガイド",
    bylinePrefix: "Savvy 編集部まとめ · 更新日 ",
    galleryHeading: "ガイド図解カード",
    gallerySubtitle: (n) => `全 ${n} 枚 · 横スワイプで閲覧、タップで拡大`,
    galleryRegion: "ガイド画像ギャラリー（横スクロール対応）",
    tldrHeading: "TL;DR 要点まとめ",
    tocAria: "目次",
    placesHeadingCn: "厳選スポット一覧（現地住所・タクシー提示用）",
    placesHeadingOther: "厳選スポット一覧（現地住所・アクセス）",
    localAddressLabelCn: "現地店名・住所（タクシー提示用）：",
    localAddressLabelOther: "住所：",
    transitPrefix: "アクセス：",
    tableActionCol: "予約",
    tableCheckPrice: "料金を見る",
    tableDisclosure: "表内の予約リンクにはアフィリエイトリンクが含まれます（追加料金はかかりません）。",
    faqHeading: "よくある質問（FAQ）",
    nextAria: "次のステップ",
    nextHeading: "行きたいお店を自分のマップに保存しよう",
    nextBody:
      "SNS投稿やガイドのスポットを自分だけの地図に整理して、正しい支店を確認してから出かけましょう。",
    pillCtaTitle: (city) => `${city}のチケット・ホテル・eSIM`,
    cardCtaTitle: (city) => `${city}の人気チケット・ホテル・eSIM予約`,
    relatedAria: "関連旅行ガイド",
    relatedHeading: "あわせて読みたい旅行ガイド",
    allGuidesLabel: "日本語の旅行ガイド一覧 →",
    langSwitchPrefix: "他言語版：",
  },
  ko: {
    backLabel: "← 여행 & 맛집 가이드",
    breadcrumbIndex: "여행 & 맛집 가이드",
    bylinePrefix: "Savvy 에디토리얼 정리 · 업데이트 ",
    galleryHeading: "비주얼 가이드 카드",
    gallerySubtitle: (n) => `총 ${n}장 · 좌우로 넘기고 탭하여 확대`,
    galleryRegion: "가이드 카드 갤러리 (가로 스크롤)",
    tldrHeading: "TL;DR 핵심 요약",
    tocAria: "목차",
    placesHeadingCn: "엄선 장소 목록 (현지 주소 & 택시용)",
    placesHeadingOther: "엄선 장소 목록 (현지 주소 & 교통)",
    localAddressLabelCn: "현지 상호·주소 (택시 기사님께 보여주기):",
    localAddressLabelOther: "주소:",
    transitPrefix: "교통: ",
    tableActionCol: "예약",
    tableCheckPrice: "가격 확인",
    tableDisclosure: "표의 예약 링크에는 제휴 링크가 포함되어 있으며 추가 비용은 발생하지 않습니다.",
    faqHeading: "자주 묻는 질문 (FAQ)",
    nextAria: "다음 단계",
    nextHeading: "가고 싶은 장소를 내 지도에 저장하세요",
    nextBody:
      "SNS와 가이드 속 맛집을 나만의 지도에 깔끔하게 정리하고, 정확한 지점을 확인한 뒤 바로 찾아가세요.",
    pillCtaTitle: (city) => `${city} 티켓 · 호텔 · eSIM 빠른 예약`,
    cardCtaTitle: (city) => `${city} 인기 티켓 · 호텔 · eSIM 예약`,
    relatedAria: "관련 여행 가이드",
    relatedHeading: "함께 보면 좋은 여행 가이드",
    allGuidesLabel: "한국어 여행 가이드 전체 보기 →",
    langSwitchPrefix: "다른 언어:",
  },
};

function guidesForLocale(locale: TravelLocale): TravelGuide[] {
  switch (locale) {
    case "zh-Hans":
      return zhCnTravelGuides;
    case "en":
      return enTravelGuides;
    case "ja":
      return jaTravelGuides;
    case "ko":
      return koTravelGuides;
    default:
      return travelGuides;
  }
}

function pickLocalizedContent(guide: TravelGuide, locale: TravelLocale): TravelGuideTranslation {
  switch (locale) {
    case "zh-Hans":
      return guide.zhHans ?? guide;
    case "en":
      return guide.en ?? guide;
    case "ja":
      return guide.ja ?? guide.en ?? guide;
    case "ko":
      return guide.ko ?? guide.en ?? guide;
    default:
      return guide;
  }
}

export function getTravelIndexMetadata(locale: TravelLocale) {
  const copy = INDEX_COPY[locale];
  return travelMetadata(copy.title, copy.description, copy.root, {
    locale,
    languages: TRAVEL_INDEX_LANGUAGES,
  });
}

export function TravelIndexView({ locale }: { locale: TravelLocale }) {
  const isIntl = locale === "en" || locale === "ja" || locale === "ko";
  const isZhHans = locale === "zh-Hans";
  const copy = INDEX_COPY[locale];
  const guides = guidesForLocale(locale).filter(
    (entry) => !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, entry.slug),
  );
  {
    const picks = ["shanghai-streets-disney","taipei-traditional-breakfast","taipei-dec-2026-exhibitions"];
    const rank = (slug:string) => picks.includes(slug) ? picks.indexOf(slug) : picks.length;
    guides.sort((a,b)=>rank(a.slug)-rank(b.slug) ||
      Number(getTravelCover(b.slug,b.region,b.city).kind==="photo")-Number(getTravelCover(a.slug,a.region,a.city).kind==="photo"));
  }
  const url = `${SITE_ORIGIN}${copy.root}`;
  const itemPath = (slug: string) => travelPathForLocale(slug, locale);

  const otherLocales: TravelLocale[] = (
    ["zh-Hant", "zh-Hans", "en", "ja", "ko"] as const
  ).filter((code) => code !== locale);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: copy.schemaName,
        description: copy.description,
        url,
        inLanguage: locale,
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        numberOfItems: guides.length,
        itemListElement: guides.map((guide, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: pickLocalizedContent(guide, locale).title,
          url: `${SITE_ORIGIN}${itemPath(guide.slug)}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: copy.title, item: url },
        ],
      },
    ],
  };

  const cards = guides.map((guide, index) => {
            const localized = pickLocalizedContent(guide, locale);
            const cover = getTravelCover(guide.slug, guide.region, guide.city);
            const coverAlt = isIntl
              ? (cover.kind === "photo" ? cover.altEn ?? cover.alt : "")
              : isZhHans && cover.kind === "photo"
                ? toZhHans(cover.alt)
                : cover.kind === "photo"
                  ? cover.alt
                  : "";
            const plateSub =
              cover.kind === "plate"
                ? isIntl
                  ? (cover.subtitleEn ?? cover.subtitle)
                  : isZhHans
                    ? toZhHans(cover.subtitle)
                    : cover.subtitle
                : "";
            return (
              <a className="guide-card guide-card--visual" key={guide.slug} href={itemPath(guide.slug)}>
                {cover.kind === "photo" ? (
                  <div className="guide-card-media">
                    <img
                      src={cover.src}
                      alt={coverAlt}
                      width={cover.width}
                      height={cover.height}
                      style={cover.objectPosition ? { objectPosition: cover.objectPosition } : undefined}
                      loading={index < 3 ? "eager" : "lazy"}
                      decoding="async"
                    />
                    <span className="guide-card-tag">{localized.region} · {localized.city}</span>
                  </div>
                ) : (
                  <div className="guide-card-plate" data-tone={cover.tone}>
                    <span className="guide-card-tag">{localized.region} · {localized.city}</span>
                    <span className="guide-card-plate-code" aria-hidden="true">{cover.code}</span>
                    <span className="guide-card-plate-sub">{plateSub}</span>
                  </div>
                )}
                <div className="guide-card-body">
                  <h2>{localized.title}</h2>
                  <p className="guide-card-desc">{localized.description}</p>
                  <div className="guide-card-foot">
                    <span className="guide-read">{copy.readLabel}</span>
                    <time className="guide-card-date" dateTime={guide.date}>{guide.date}</time>
                  </div>
                </div>
              </a>
            );
          });
  const related = (
      <nav className="guide-related guide-related--inline" aria-label={copy.relatedAria}>
        <a href={copy.exploreHref}>{copy.exploreLabel}</a>
        <a href={copy.metroHref}>{copy.metroLabel}</a>
        <a href={copy.guidesHref}>{copy.guidesLabel}</a>
        {locale === "zh-Hant" ? <a href="/zh-tw/posts">城市貼文</a> : null}
        {otherLocales.map((code) => (
          <a key={code} href={travelRootForLocale(code)} hrefLang={code} lang={code}>
            {LOCALE_SWITCH_LABELS[code]} →
          </a>
        ))}
      </nav>
  );
  return (
    <main className="guide-shell preview-index preview-travel" lang={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href={copy.backHref}>{copy.backLabel}</a>
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">{copy.eyebrow}</p>
          <span className="guide-header-count">{copy.countLabel(guides.length)}</span>
        </div>
        <h1 className="guide-title">{copy.title}<SectionMark kind="map"/></h1>
        <p className="guide-lead">{locale === "zh-Hant" ? "從街邊早餐到週末小旅行，找下一趟出門的靈感。" : copy.lead}</p>
      </header>
      {guides.length ? (
        <TravelShelf locale={locale} entries={guides.map(g=>{
          const local=pickLocalizedContent(g,locale);
          const region = local.region === "Taiwan" && !isIntl ? (isZhHans ? "台湾" : "台灣") : local.region;
          return { region, title:[region,local.city,local.title,g.city,g.title].join(" ") };
        })}>{cards}</TravelShelf>
      ) : (
        <section className="guide-section">
          <p>{copy.emptyText}</p>
          <div className="guide-grid">
            <a className="guide-card" href={copy.metroHref}>
              <h2>{copy.metroLabel}</h2>
              <p className="guide-card-desc">
                {locale === "ja"
                  ? "台北MRT109駅・上海地下鉄8駅の出口別ローカルグルメ・価格・営業時間・地図リンクを日本語で収録。"
                  : "타이베이 MRT 109역·상하이 지하철 8역의 출구별 로컬 맛집, 참고 가격, 영업시간 및 지도 링크를 한국어로 제공합니다."}
              </p>
              <div className="guide-card-foot">
                <span className="guide-read">{copy.readLabel}</span>
              </div>
            </a>
            <a className="guide-card" href={copy.exploreHref}>
              <h2>{copy.exploreLabel}</h2>
              <p className="guide-card-desc">
                {locale === "ja"
                  ? "PR・ステマ投稿を除外した81都市・7,166スポットのリアル口コミマップと旅程プランナー。"
                  : "광고·협찬을 걸러낸 81개 도시 7,166곳의 실제 크리에이터 추천 지도와 무료 여행 플래너."}
              </p>
              <div className="guide-card-foot">
                <span className="guide-read">{copy.readLabel}</span>
              </div>
            </a>
            <a className="guide-card" href={EN_TRAVEL_ROOT} hrefLang="en" lang="en">
              <h2>English Travel Guides ({enTravelGuides.length})</h2>
              <p className="guide-card-desc">
                {locale === "ja"
                  ? "台北・上海・福岡・釜山・欧州の厳選旅行ガイド英語版を今すぐ読む。"
                  : "타이베이·상하이·후쿠오카·부산·유럽 엄선 여행 가이드 영문판을 바로 확인하세요."}
              </p>
              <div className="guide-card-foot">
                <span className="guide-read">Read in English →</span>
              </div>
            </a>
          </div>
        </section>
      )}
      {related}
    </main>
  );
}

function findGuideForLocale(slug: string, locale: TravelLocale): {
  guide: TravelGuide;
  content: TravelGuideTranslation;
} {
  if (locale === "en") {
    const guide = enTravelGuides.find((entry) => entry.slug === slug);
    if (!guide) notFound();
    return { guide, content: guide.en };
  }
  if (locale === "zh-Hans") {
    const guide = zhCnTravelGuides.find((entry) => entry.slug === slug);
    if (!guide) notFound();
    return { guide, content: guide.zhHans };
  }
  if (locale === "ja") {
    const guide = jaTravelGuides.find((entry) => entry.slug === slug);
    if (!guide) notFound();
    return { guide, content: guide.ja };
  }
  if (locale === "ko") {
    const guide = koTravelGuides.find((entry) => entry.slug === slug);
    if (!guide) notFound();
    return { guide, content: guide.ko };
  }
  const guide = travelGuides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  return { guide, content: guide };
}

export function getTravelGuideMetadata(slug: string, locale: TravelLocale) {
  const { guide, content } = findGuideForLocale(slug, locale);
  const canonicalPath = travelPathForLocale(guide.slug, locale);
  const languages = travelGuideHreflang(guide);
  return travelMetadata(content.title, content.description, canonicalPath, {
    locale,
    languages,
    ...(guide.images?.[0] ? { cover: guide.images[0] } : {}),
  });
}

function getStickyCopy(slug: string, ticketCount: number, isHotel: boolean, locale: TravelLocale) {
  const isExhibition = slug === "taipei-dec-2026-exhibitions";
  const isPixar = slug === "kaohsiung-mundo-pixar";
  if (locale === "en") {
    const hookText = isExhibition
      ? "6 exhibitions from NT$280"
      : isPixar
        ? "Mundo Pixar tickets from NT$890"
        : slug === "shanghai-disney-hotels"
          ? "6 Disney hotels from ¥300/night"
          : slug === "taiwan-theme-parks"
            ? "5 Taiwan theme parks + 4 resort stays"
            : slug === "north-taiwan-hot-springs"
              ? "6 North Taiwan hot springs + 3 resorts"
              : isHotel
                ? `${ticketCount} curated hotels`
                : `${ticketCount} curated booking picks`;
    return {
      hookText,
      ctaLabel: isHotel
        ? "Compare hotels ↓"
        : isExhibition
          ? "Pick exhibition ↓"
          : isPixar
            ? "Check tickets ↓"
            : "Compare tickets ↓",
    };
  }
  if (locale === "ja") {
    return {
      hookText: isHotel
        ? `厳選ホテル ${ticketCount} 軒の料金比較`
        : `厳選チケット・予約スポット ${ticketCount} 件`,
      ctaLabel: isHotel ? "ホテル料金を比較 ↓" : "チケットを比較 ↓",
    };
  }
  if (locale === "ko") {
    return {
      hookText: isHotel
        ? `엄선 호텔 ${ticketCount}곳 실시간 요금`
        : `엄선 티켓·예약 스팟 ${ticketCount}곳`,
      ctaLabel: isHotel ? "호텔 요금 비교 ↓" : "티켓 가격 비교 ↓",
    };
  }
  const hookTextZh = isExhibition
    ? "6 檔特展早鳥票 $280 起"
    : isPixar
      ? "皮克斯展平日 $890・線上省 $60"
      : slug === "shanghai-disney-hotels"
        ? "6 間住宿 NT$1,350 起即時查價"
        : slug === "taiwan-theme-parks"
          ? "5 大樂園優惠票＋4 間園區飯店"
          : slug === "north-taiwan-hot-springs"
            ? "6 間泡湯湯屋＋3 間溫泉飯店"
            : slug === "taipei-nye-101-hotels"
              ? "5 間 101 跨年煙火飯店即時查價"
              : slug === "shanghai-nye-hotels"
                ? "6 間外灘／靜安跨年飯店查價"
                : slug === "harbin-ice-snow-world"
                  ? "冰雪大世界門票＋5 間中央大街飯店"
                  : isHotel
                    ? `${ticketCount} 間精選住宿即時查價`
                    : `${ticketCount} 處精選票券線上預訂`;
  const ctaLabelZh = isHotel
    ? "挑飯店快速查價 ↓"
    : isExhibition
      ? "選展快速購票 ↓"
      : isPixar
        ? "查門票與場次 ↓"
        : "看精選票券 ↓";
  if (locale === "zh-Hans") {
    return {
      hookText: toZhHans(hookTextZh),
      ctaLabel: toZhHans(ctaLabelZh),
    };
  }
  return {
    hookText: hookTextZh,
    ctaLabel: ctaLabelZh,
  };
}

const REGION_TO_COUNTRY_CODE: Record<string, string> = {
  台灣: "TW",
  台湾: "TW",
  Taiwan: "TW",
  中國: "CN",
  中国: "CN",
  China: "CN",
  日本: "JP",
  Japan: "JP",
  韓國: "KR",
  韩国: "KR",
  "South Korea": "KR",
  法國: "FR",
  法国: "FR",
  France: "FR",
  英國: "GB",
  英国: "GB",
  UK: "GB",
  美國: "US",
  美国: "US",
  USA: "US",
  義大利: "IT",
  意大利: "IT",
  Italy: "IT",
  西班牙: "ES",
  Spain: "ES",
  澳洲: "AU",
  澳大利亚: "AU",
  Australia: "AU",
  香港: "HK",
  "Hong Kong": "HK",
  泰國: "TH",
  泰国: "TH",
  Thailand: "TH",
  越南: "VN",
  Vietnam: "VN",
};

function inferPlaceSchemaType(
  place: NonNullable<TravelGuide["places"]>[number],
  slug: string,
): "Hotel" | "TouristAttraction" | "Restaurant" | "Place" {
  const hint = `${place.category} ${place.categoryEn} ${place.name} ${place.nameEn} ${slug}`.toLowerCase();
  if (/飯店|酒店|旅館|旅宿|住宿|民宿|hotel|resort|stay|inn/.test(hint)) {
    return "Hotel";
  }
  if (/樂園|特展|展覽|溫泉|湯屋|景點|纜車|鐵塔|遊船|博物館|park|exhibition|museum|hot spring|spa|attraction|tower|cruise/.test(hint)) {
    return "TouristAttraction";
  }
  if (/美食|麵|早餐|豆漿|飯|火鍋|夜市|餐廳|小吃|甜湯|湯圓|咖啡|市場|冰|food|noodle|breakfast|restaurant|market|soup|ramen|cafe|eats|dining|bistro|tapas/.test(hint)) {
    return "Restaurant";
  }
  return "Place";
}

function extractPriceRangeHint(text: string): string | undefined {
  const match = text.match(/(?:NT\$|¥|€|£|\$|RMB)\s?\d[\d,]*(?:\s*[–\-~～]\s*(?:NT\$|¥|€|£|\$|RMB)?\s?\d[\d,]*)?\+?/);
  return match ? match[0].trim() : undefined;
}

/* O(1) Precomputed Hub & Verified Store Link Indexes (Zero Hot-Path Loops) */
let cachedStationBySlug: Map<string, FoodStation> | null = null;
let cachedExploreCityLookup: Map<string, string> | null = null;
let cachedPlaceLookup: {
  fullMap: Map<string, { id: string; normAddr: string } | null>;
  baseMap: Map<string, { id: string; branch: string; normAddr: string } | null>;
} | null = null;

function getStationBySlugIndex(): Map<string, FoodStation> {
  if (!cachedStationBySlug) cachedStationBySlug = new Map([...getFoodStations(), ...getShanghaiFoodStations()].map((s) => [s.slug, s]));
  return cachedStationBySlug;
}

const SUB_AREA_TO_EXPLORE_CITY: Readonly<Record<string, string>> = {
  信義: "taipei", 北台灣: "taipei", 北台湾: "taipei", 鹿港: "changhua", 那霸: "okinawa", 北谷: "okinawa", 北海道: "sapporo",
};

function getExploreCityLookupIndex(): Map<string, string> {
  if (!cachedExploreCityLookup) {
    const lookup = new Map<string, string>();
    for (const e of EXPLORE_CITY_REGISTRY) {
      if (!getSocialCityById(e.id)) continue;
      for (const k of [e.id.toLowerCase(), e.labelZh, toZhHans(e.labelZh), e.labelEn.toLowerCase()]) lookup.set(k, e.id);
    }
    for (const [alias, cid] of Object.entries(SUB_AREA_TO_EXPLORE_CITY)) {
      if (EXPLORE_CITY_BY_ID.has(cid) && getSocialCityById(cid)) lookup.set(alias, cid);
    }
    cachedExploreCityLookup = lookup;
  }
  return cachedExploreCityLookup;
}

export function resolveStationHubHref(stationSlug: string, locale: TravelLocale): string {
  if (locale === "en" || locale === "ja" || locale === "ko") return `/${locale}/metro/${stationSlug}`;
  return locale === "zh-Hans" && stationSlug.startsWith("shanghai-") ? `/zh-cn/metro/${stationSlug}` : `/metro/${stationSlug}`;
}

export function resolveTravelGuideStationHub(guide: Pick<TravelGuide, "stationSlug">, locale: TravelLocale) {
  const station = guide.stationSlug ? getStationBySlugIndex().get(guide.stationSlug.trim()) : undefined;
  if (!station) return null;
  const isSh = station.city === "shanghai" || station.slug.startsWith("shanghai-");
  const zh = guideStationName(station);
  const en = stationNameEn(station.slug, station.name_en);
  const labels: Record<TravelLocale, string> = {
    "zh-Hant": `${zh}${isSh ? "地鐵" : "捷運"}美食總整理（出口步行與必吃清單） →`,
    "zh-Hans": `${toZhHans(zh)}${isSh ? "地铁" : "捷运"}美食总整理（出口步行与必吃清单） →`,
    en: `${en} ${isSh ? "Shanghai Metro" : "MRT Station"} Food Guide (Exits & Must-Eats) →`,
    ja: `${zh.replace(/站$/, "")}駅 ${isSh ? "上海地下鉄" : "台北MRT"}グルメ総まとめ（出口徒歩・必食リスト）→`,
    ko: `${en}역 ${isSh ? "상하이 지하철" : "타이베이 MRT"} 맛집 총정리 (출구 도보 & 필수 메뉴) →`,
  };
  return { stationSlug: station.slug, href: resolveStationHubHref(station.slug, locale), label: labels[locale] };
}

export function resolveTravelGuideCityIds(rawCity: string | undefined): string[] {
  const trimmed = rawCity?.trim();
  if (!trimmed) return [];
  const lookup = getExploreCityLookupIndex();
  const direct = lookup.get(trimmed) ?? lookup.get(trimmed.toLowerCase());
  if (direct) return [direct];
  const matched: string[] = [];
  for (const token of trimmed.split(/[・·／/、,，（）()\s]+/).filter(Boolean)) {
    const cid = lookup.get(token) ?? lookup.get(token.toLowerCase());
    if (cid && !matched.includes(cid) && matched.push(cid) >= 3) break;
  }
  return matched;
}

export function resolveTravelGuideCityHubs(guide: Pick<TravelGuide, "city">, locale: TravelLocale) {
  return resolveTravelGuideCityIds(guide.city).flatMap((cityId) => {
    const entry = EXPLORE_CITY_BY_ID.get(cityId);
    const facet = getSocialCityById(cityId);
    if (!entry || !facet) return [];
    const labels: Record<TravelLocale, string> = {
      "zh-Hant": `${entry.labelZh}無業配美食地圖總覽（${facet.count} 家實測好店） →`,
      "zh-Hans": `${toZhHans(entry.labelZh)}无广美食地图总览（${facet.count} 家实测好店） →`,
      en: `${entry.labelEn} Ad-Free Food Map (${facet.count} Verified Spots) →`,
      ja: `${entry.labelZh} 広告なしグルメマップ総覧（${facet.count}軒）→`,
      ko: `${entry.labelEn} 무광고 맛집 지도 총정리 (${facet.count}곳) →`,
    };
    return [{ cityId, href: `/explore/${cityId}`, label: labels[locale] }];
  });
}

const normalizePlaceFullToken = (raw: string) =>
  raw.normalize("NFKC").toLowerCase().replace(/[\s\u3000\-－—–・·（）()【】「」『』.,、/\\|:：'"’&]/g, "");

function splitPlaceBaseAndBranch(raw: string): { base: string; branch: string } {
  const norm = raw.normalize("NFKC").trim();
  const m =
    norm.match(/[（(]([^）)]{1,20})[）)]\s*$/) ??
    norm.match(/(?:\s*[-－—–]\s*|\s+)([^\s()（）]{1,12}(?:總店|本店|創始店|旗艦店|分店|門市|店))\s*$/);
  if (!m) return { base: normalizePlaceFullToken(norm), branch: "" };
  const stripped = norm.slice(0, m.index).trim();
  return { base: normalizePlaceFullToken(stripped || norm), branch: normalizePlaceFullToken(m[1]) };
}

const stripGenericBranchSuffix = (t: string) => t.replace(/(?:總店|总店|本店|創始店|创始店|旗艦店|旗舰店|分店|門市|门市|店)$/u, "");
const extractPrimaryRoadToken = (normAddr: string) =>
  normAddr.replace(/^.*(?:市|縣|县|區|区|鎮|镇|鄉|乡)/u, "").match(/([\p{Script=Han}]{2,6}(?:路|街|大道))/u)?.[1] ?? "";

function getVerifiedPlaceLookupIndex() {
  if (!cachedPlaceLookup) {
    const fullMap = new Map<string, { id: string; normAddr: string } | null>();
    const baseMap = new Map<string, { id: string; branch: string; normAddr: string } | null>();
    for (const sp of getVerifiedEligibleSocialPlaces()) {
      const { savvy_place_id: id, city } = sp;
      if (!id || !city) continue;
      const normAddr = normalizePlaceFullToken(sp.address ?? "");
      const names = [
        sp.canonical_name, sp.localized_names?.zh_hant, sp.localized_names?.zh_hans, sp.localized_names?.en, ...(sp.aliases ?? []),
      ].filter((v): v is string => typeof v === "string" && v.trim().length >= 2);
      for (const name of names) {
        const full = normalizePlaceFullToken(name);
        if (full.length >= 2) {
          const fk = `${city}|${full}`;
          const prevF = fullMap.get(fk);
          fullMap.set(fk, prevF === undefined || prevF?.id === id ? { id, normAddr } : null);
        }
        const { base, branch } = splitPlaceBaseAndBranch(name);
        if (base.length >= 2) {
          const bk = `${city}|${base}`;
          const prev = baseMap.get(bk);
          if (prev === undefined) baseMap.set(bk, { id, branch, normAddr });
          else if (prev !== null && prev.id !== id) baseMap.set(bk, null);
          else if (prev !== null && !prev.branch && branch) baseMap.set(bk, { id, branch, normAddr });
        }
      }
    }
    cachedPlaceLookup = { fullMap, baseMap };
  }
  return cachedPlaceLookup;
}

export function resolveTravelPlaceSavvyId(
  place: NonNullable<TravelGuide["places"]>[number] & { placeSlug?: string },
  cityIds: readonly string[],
): string | null {
  const explicit = place.placeSlug?.trim();
  if (explicit && getVerifiedSocialPlaceBySlug(explicit)) return explicit;
  if (cityIds.length === 0) return null;
  const { fullMap, baseMap } = getVerifiedPlaceLookupIndex();
  const candidates = [place.name, place.localName, place.nameEn].filter(
    (v): v is string => typeof v === "string" && v.trim().length >= 2,
  );
  const placeRoad = extractPrimaryRoadToken(normalizePlaceFullToken(place.localAddress || place.formattedAddress || ""));
  const roadsConflict = (entryNormAddr: string) => {
    const entryRoad = entryNormAddr ? extractPrimaryRoadToken(entryNormAddr) : "";
    return Boolean(placeRoad && entryRoad && placeRoad !== entryRoad);
  };
  for (const cityId of cityIds) {
    for (const cand of candidates) {
      const hit = fullMap.get(`${cityId}|${normalizePlaceFullToken(cand)}`);
      if (hit && !roadsConflict(hit.normAddr)) return hit.id;
    }
    for (const cand of candidates) {
      const { base, branch } = splitPlaceBaseAndBranch(cand);
      const entry = base.length >= 2 ? baseMap.get(`${cityId}|${base}`) : null;
      if (!entry) continue;
      if (branch && entry.branch) {
        if (branch === entry.branch) return entry.id;
        continue;
      }
      if (roadsConflict(entry.normAddr)) continue;
      if (branch && !entry.branch) {
        const hint = stripGenericBranchSuffix(branch);
        if (hint && entry.normAddr && !entry.normAddr.includes(hint) && !placeRoad) continue;
      }
      return entry.id;
    }
  }
  return null;
}

const TRAVEL_STORE_ANCHOR_SUFFIX: Record<TravelLocale, string> = {
  "zh-Hant": "菜單與必點評價 →",
  "zh-Hans": "菜单与必点评价 →",
  en: " menu & reviews →",
  ja: "のメニュー・口コミ評判 →",
  ko: " 메뉴 및 후기 →",
};

const HUB_BANNER_HEADING: Record<TravelLocale, string> = {
  "zh-Hant": "所屬捷運站與城市美食總覽",
  "zh-Hans": "所属地铁站与城市美食总览",
  en: "Station & City Food Map Hubs",
  ja: "駅・都市別グルメマップ総覧",
  ko: "역·도시별 맛집 지도 허브",
};

function buildTravelPlacesItemList(
  guide: TravelGuide,
  content: TravelGuideTranslation,
  canonical: string,
  locale: TravelLocale,
  cityIds: readonly string[],
) {
  if (!guide.places?.length) return [];
  const isIntl = locale === "en" || locale === "ja" || locale === "ko";
  const isZhHans = locale === "zh-Hans";
  const countryCode = REGION_TO_COUNTRY_CODE[guide.region] ?? REGION_TO_COUNTRY_CODE[content.region];
  return [
    {
      "@type": "ItemList",
      "@id": `${canonical}#places-list`,
      name: content.title,
      numberOfItems: guide.places.length,
      itemListElement: guide.places.map((place, index) => {
        const schemaType = inferPlaceSchemaType(place, guide.slug);
        const primaryName = isIntl ? place.nameEn : isZhHans ? toZhHans(place.name) : place.name;
        const altName = isIntl ? place.name : place.nameEn;
        const curation = isIntl
          ? place.curationEn
          : isZhHans
            ? toZhHans(place.curation)
            : place.curation;
        const category = isIntl
          ? place.categoryEn
          : isZhHans
            ? toZhHans(place.category)
            : place.category;
        const priceRange = extractPriceRangeHint(curation);
        const photoUrl = place.photoSrc
          ? /^https?:\/\//i.test(place.photoSrc)
            ? place.photoSrc
            : `${SITE_ORIGIN}${place.photoSrc}`
          : undefined;
        const hasGeo = isValidCoord(place.lat, place.lng);
        const savvyPlaceId = resolveTravelPlaceSavvyId(place, cityIds);
        const item: Record<string, unknown> = {
          "@type": schemaType,
          name: primaryName,
          ...(altName && altName !== primaryName ? { alternateName: altName } : {}),
          description: curation,
          ...(photoUrl ? { image: photoUrl } : {}),
          address: {
            "@type": "PostalAddress",
            streetAddress: place.localAddress,
            addressLocality: content.city,
            ...(countryCode ? { addressCountry: countryCode } : {}),
          },
          ...(hasGeo
            ? {
                geo: {
                  "@type": "GeoCoordinates",
                  latitude: place.lat,
                  longitude: place.lng,
                },
              }
            : {}),
          url: savvyPlaceId ? `${SITE_ORIGIN}/place/${savvyPlaceId}` : place.mapHref,
          ...(savvyPlaceId && place.mapHref ? { sameAs: [place.mapHref] } : {}),
          ...(priceRange ? { priceRange } : {}),
          ...(schemaType === "Restaurant" ? { servesCuisine: category } : {}),
        };
        return {
          "@type": "ListItem",
          position: index + 1,
          item,
        };
      }),
    },
  ];
}

function availableAlternateLinks(guide: TravelGuide, currentLocale: TravelLocale) {
  const alts: Array<{ locale: TravelLocale; href: string; label: string }> = [];
  if (!guide.enOnly && currentLocale !== "zh-Hant") {
    alts.push({ locale: "zh-Hant", href: travelPath(guide.slug), label: "閱讀繁體中文版 →" });
  }
  if ((guide.zhHans || !guide.enOnly) && currentLocale !== "zh-Hans") {
    alts.push({ locale: "zh-Hans", href: zhCnTravelPath(guide.slug), label: "阅读简体中文版 →" });
  }
  if (guide.en && currentLocale !== "en") {
    alts.push({ locale: "en", href: enTravelPath(guide.slug), label: "Read in English →" });
  }
  if (guide.ja && currentLocale !== "ja") {
    alts.push({ locale: "ja", href: jaTravelPath(guide.slug), label: "日本語版を読む →" });
  }
  if (guide.ko && currentLocale !== "ko") {
    alts.push({ locale: "ko", href: koTravelPath(guide.slug), label: "한국어판 보기 →" });
  }
  return alts;
}

export function TravelGuideView({ slug, locale }: { slug: string; locale: TravelLocale }) {
  const isIntl = locale === "en" || locale === "ja" || locale === "ko";
  const isZhHans = locale === "zh-Hans";
  const ui = ARTICLE_UI[locale];
  const { guide, content } = findGuideForLocale(slug, locale);
  const root = travelRootForLocale(locale);
  const canonical = SITE_ORIGIN + travelPathForLocale(guide.slug, locale);
  const ticketPlaces = guide.places?.filter((place) => Boolean(place.ticketHref)) ?? [];
  const isHotelBookingGuide =
    ticketPlaces.length > 0 &&
    ticketPlaces.every((place) => place.ticketHref?.includes("trip.com/hotels"));
  const { hookText: stickyHookText, ctaLabel: stickyCtaLabel } = getStickyCopy(
    guide.slug,
    ticketPlaces.length,
    isHotelBookingGuide,
    locale,
  );

  const liveLocaleGuides = guidesForLocale(locale).filter(
    (entry) =>
      entry.slug !== guide.slug &&
      !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, entry.slug),
  );
  const sameRegionOrCity = liveLocaleGuides.filter((entry) => {
    const loc = pickLocalizedContent(entry, locale);
    return loc.city === content.city || loc.region === content.region;
  });
  const otherRegionGuides = liveLocaleGuides.filter((entry) => {
    const loc = pickLocalizedContent(entry, locale);
    return loc.city !== content.city && loc.region !== content.region;
  });
  const sep = isIntl ? " | " : "｜";
  const dot = isIntl ? " · " : "・";
  const relatedGuides = [...sameRegionOrCity, ...otherRegionGuides]
    .slice(0, 4)
    .map((entry) => {
      const loc = pickLocalizedContent(entry, locale);
      return {
        slug: entry.slug,
        href: travelPathForLocale(entry.slug, locale),
        label: `${loc.region}${dot}${loc.city}${sep}${loc.title}`,
      };
    });

  const alternateLinks = availableAlternateLinks(guide, locale);
  const directAnswer = getDirectAnswer("travel", guide.slug, locale);

  const schemaFaqItems = content.faqs?.length
    ? directAnswer && !content.faqs.some(({ q }) => q === directAnswer.heading)
      ? [{ q: directAnswer.heading, a: directAnswer.answer }, ...content.faqs]
      : content.faqs
    : [];

  const faqNodes = schemaFaqItems.length
    ? [
        {
          "@type": "FAQPage",
          "@id": `${canonical}#faq`,
          url: canonical,
          inLanguage: locale,
          mainEntity: schemaFaqItems.map(({ q, a }) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        },
      ]
    : [];

  const stationHub = resolveTravelGuideStationHub(guide, locale);
  const cityHubs = resolveTravelGuideCityHubs(guide, locale);
  const resolvedCityIds = cityHubs.map((hub) => hub.cityId);

  const placesItemListNodes = buildTravelPlacesItemList(
    guide,
    content,
    canonical,
    locale,
    resolvedCityIds,
  );

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${canonical}#article`,
        headline: content.title,
        description: content.description,
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: locale,
        datePublished: guide.date,
        dateModified: guide.date,
        image: guide.images?.length
          ? guide.images.map((image) => SITE_ORIGIN + image.src)
          : DEFAULT_SHARE_IMAGE,
        author: buildEditorialPersonNode(SITE_ORIGIN),
        publisher: {
          "@type": "Organization",
          name: "Savvy",
          url: SITE_ORIGIN,
          logo: { "@type": "ImageObject", url: DEFAULT_SHARE_IMAGE },
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${SITE_ORIGIN}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: ui.breadcrumbIndex,
            item: `${SITE_ORIGIN}${root}`,
          },
          { "@type": "ListItem", position: 3, name: content.title, item: canonical },
        ],
      },
      ...placesItemListNodes,
      ...faqNodes,
    ],
  };

  const isChineseRegion = guide.region === "中國" || guide.region === "台灣";
  const exhibitions = guide.slug === "taipei-dec-2026-exhibitions";
  const placesHeading = exhibitions
    ? (isIntl ? "Exhibition tickets & directions" : isZhHans ? "展览门票与交通" : "展覽門票與交通")
    : isChineseRegion ? ui.placesHeadingCn : ui.placesHeadingOther;
  const mapTocLabel =
    locale === "en"
      ? "Interactive Photo Map"
      : locale === "ja"
        ? "実写フォトマップ"
        : locale === "ko"
          ? "실사 사진 지도"
          : isZhHans
            ? "互动实拍美食地图"
            : "互動實拍美食地圖";
  const totalPlacesCount = guide.places?.length ?? 0;
  const mappablePlaces: InteractivePhotoMapPlace[] = [];
  if (guide.places?.length) {
    guide.places.forEach((place, originalIndex) => {
      if (!isValidCoord(place.lat, place.lng)) return;
      const placeName = isIntl ? place.nameEn : isZhHans ? toZhHans(place.name) : place.name;
      const placeCuration = isIntl
        ? place.curationEn
        : isZhHans
          ? toZhHans(place.curation)
          : place.curation;
      const metroText = isIntl
        ? place.metroEn
        : isZhHans && place.metro
          ? toZhHans(place.metro)
          : place.metro;
      const mapLabel = isIntl
        ? place.mapLabelEn
        : isZhHans
          ? toZhHans(place.mapLabel)
          : place.mapLabel;
      const fallbackSlideImg = guide.images?.[originalIndex + 1]?.src;
      mappablePlaces.push({
        id: `${originalIndex + 1}`,
        indexLabel: String(originalIndex + 1).padStart(2, "0"),
        name: placeName,
        nameEn: place.nameEn,
        localAddress: place.localAddress || place.formattedAddress || "",
        metro: metroText,
        curation: placeCuration,
        mapHref: place.mapHref,
        mapLabel,
        lat: place.lat as number,
        lng: place.lng as number,
        photoSrc: place.photoSrc ?? fallbackSlideImg,
        rating: place.rating,
        reviewCount: place.reviewCount,
      });
    });
  }
  const encodedSwiftList =
    mappablePlaces.length >= 1 ? encodeGuideToSwiftListUrl(guide, SITE_ORIGIN) : null;
  const showPixarOffers = guide.slug === "kaohsiung-mundo-pixar" && locale === "zh-Hant";
  const heroOffers = showPixarOffers
    ? getAffiliatesForPage("travel", guide.slug, { locale, subIdPrefix: "hero" })
        .filter(item => item.primary || item.subId.endsWith("_klook_ticket_top"))
    : [];
  const ticket = heroOffers.find(item => item.subId.endsWith("_klook_ticket_top"));
  const scene = showPixarOffers && guide.images?.find(image => image.src.endsWith("/05.webp"));
  const prices = showPixarOffers && guide.sections[0]?.table?.rows.flatMap(([label, price]) => {
    const day = label.match(/^展期(平日|假日)全票/)?.[1];
    const amount = price?.match(/^Klook NT\$([\d,]+)｜/)?.[1];
    return day && amount ? [{ day, amount }] : [];
  });
  const merchantOpts = { locale } as const;
  let paragraphAffiliateCounter = 0;

  return (
    <main className="guide-shell guide-article" lang={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <a className="guide-back" href={root}>{ui.backLabel}</a>
      <article>
        <header className="guide-header">
          <div className="detail-intro">
          <p className="guide-eyebrow">{content.region} · {content.city}</p>
          <h1 className="guide-title"><ReaderTitle title={content.title} /></h1>
          <p className="guide-lead">{content.description}</p>
          {scene && (
            <figure className="exhibit-scene">
              <img src={scene.src} width={scene.width} height={scene.height} alt="皮克斯世界巡迴展的腦筋急轉彎展區" />
              <figcaption>Mundo Pixar · 高雄站</figcaption>
            </figure>
          )}
          {showPixarOffers && (
            <BookingCta
              surface="travel"
              slug={guide.slug}
              locale={locale}
              title="看展與順遊票券"
              subIdPrefix="hero"
              variant="pill"
              showReassurance={false}
              offers={heroOffers}
              ticketPill={ticket ? {
                subId: ticket.subId,
                label: "選皮克斯展日期與入場時段",
                intro: prices && prices.length === 2 && (
                  <div className="exhibit-prices">
                    <dl>
                      {prices.map(({ day, amount }) => (
                        <div key={day}><dt>{day}全票</dt><dd>NT$ <strong>{amount}</strong></dd></div>
                      ))}
                    </dl>
                    <a href="#section-1">優待票與免票</a>
                  </div>
                ),
              } : undefined}
            />
          )}
          <p className="guide-small">
            {ui.bylinePrefix}
            <time dateTime={guide.date}>{guide.date}</time>
            {" · "}
            <a href={EDITOR_JHIN_PATH}>{isIntl ? "Jhin · Savvy Editorial" : isZhHans ? "Jhin（Savvy 编辑部）" : "Jhin（Savvy 編輯部）"}</a>
          </p>
          {alternateLinks.length > 0 ? (
            <p className="guide-lang-switch">
              {alternateLinks.map((alt, i) => (
                <span key={alt.locale}>
                  {i > 0 ? " · " : ""}
                  <a href={alt.href} hrefLang={alt.locale} lang={alt.locale}>
                    {alt.label}
                  </a>
                </span>
              ))}
            </p>
          ) : null}
          </div>
          {!scene && <DetailCover cover={getTravelCover(guide.slug, guide.region, guide.city)} locale={locale} />}
        </header>
        <div className="reading-layout">
        <nav className="guide-toc" aria-label={ui.tocAria}>
          <ol>
            {mappablePlaces.length >= 1 ? (
              <li><a href="#interactive-map">{mapTocLabel}</a></li>
            ) : null}
            {guide.places?.length ? (
              <li><a href="#places">{placesHeading}</a></li>
            ) : null}
            {content.sections.map((section, index) => (
              <li key={section.heading}><a href={`#section-${index + 1}`}>{section.heading}</a></li>
            ))}
          </ol>
        </nav>
        <div className="reading-copy">
        {mappablePlaces.length >= 1 ? (
          <InteractivePhotoMapMount
            slug={guide.slug}
            title={content.title}
            city={content.city}
            guideHref={travelPathForLocale(guide.slug, locale)}
            locale={locale}
            places={mappablePlaces}
            totalPlacesCount={totalPlacesCount}
            saveListHref={encodedSwiftList?.href ?? null}
            saveListCount={encodedSwiftList?.itemCount ?? mappablePlaces.length}
            saveListTruncated={encodedSwiftList?.truncated ?? false}
          />
        ) : null}
        {guide.images?.length ? (
          <PostGallery
            images={
              isZhHans
                ? guide.images.map((img) => ({ ...img, alt: toZhHans(img.alt) }))
                : guide.images
            }
            headingId="travel-gallery-heading"
            heading={ui.galleryHeading}
            subtitle={ui.gallerySubtitle(guide.images.length)}
            regionLabel={ui.galleryRegion}
            locale={locale}
          />
        ) : null}
        {directAnswer ? <DirectAnswerBlock entry={directAnswer} /> : null}
        {content.tldr?.length ? (
          <aside className="guide-tldr" aria-label={ui.tldrHeading}>
            <h2>{ui.tldrHeading}</h2>
            <ul>
              {content.tldr.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </aside>
        ) : null}
        {(stationHub || cityHubs.length > 0) ? (
          <aside className="guide-tldr" aria-label={HUB_BANNER_HEADING[locale]} data-testid="travel-hub-links">
            <h2>{HUB_BANNER_HEADING[locale]}</h2>
            <ul>
              {stationHub ? <li><a href={stationHub.href}>{stationHub.label}</a></li> : null}
              {cityHubs.map((hub) => <li key={hub.cityId}><a href={hub.href}>{hub.label}</a></li>)}
            </ul>
          </aside>
        ) : null}
        <BookingCta
          surface="travel"
          slug={guide.slug}
          locale={locale}
          showReassurance={!showPixarOffers}
          title={showPixarOffers ? "高雄展覽館周邊住宿與順遊票券" : ui.pillCtaTitle(content.city)}
          variant="pill"
          subIdPrefix="top"
        />

        {guide.places?.length ? (
          <section className="guide-section" id="places">
            <h2>{placesHeading}</h2>
            <div className="guide-places">
              {guide.places.map((place, index) => {
                const placeName = isIntl ? place.nameEn : isZhHans ? toZhHans(place.name) : place.name;
                const placeSubName = isIntl ? place.name : place.nameEn;
                const placeCategory = isIntl
                  ? place.categoryEn
                  : isZhHans
                    ? toZhHans(place.category)
                    : place.category;
                const placeCuration = isIntl
                  ? place.curationEn
                  : isZhHans
                    ? toZhHans(place.curation)
                    : place.curation;
                // Presale deadlines differ across shows. Keep the evergreen
                // booking action separate from the dated presale details.
                const ticketText = exhibitions
                  ? place.ticketLabel?.replace("預售票", "門票")
                  : place.ticketLabel;
                const ticketLabel = isIntl
                  ? place.ticketLabelEn
                  : isZhHans && ticketText ? toZhHans(ticketText) : ticketText;
                const metroText = isIntl
                  ? place.metroEn
                  : isZhHans && place.metro
                    ? toZhHans(place.metro)
                    : place.metro;
                const mapLabel = isIntl
                  ? place.mapLabelEn
                  : isZhHans
                    ? toZhHans(place.mapLabel)
                    : place.mapLabel;
                const resolvedTicket = place.ticketHref
                  ? resolveAffiliateParagraphLink(place.ticketHref, {
                      slug: guide.slug,
                      index: index + 1,
                      locale,
                    })
                  : null;
                const placeMerchant = resolvedTicket?.merchant ?? null;
                const ticketHref = resolvedTicket?.href ?? place.ticketHref;
                const ticketSubId =
                  resolvedTicket?.subId ?? `travel_${guide.slug}_place_${index + 1}_${placeMerchant ?? "ext"}`;
                const savvyPlaceId = resolveTravelPlaceSavvyId(place, resolvedCityIds);
                return (
                  <div className="guide-place-card" key={isIntl ? place.nameEn : place.name}>
                    {place.photoSrc ? (
                      <img
                        className="guide-place-thumb mb-3 block w-full max-h-56 rounded-md object-cover"
                        src={place.photoSrc}
                        alt={placeCategory ? `${placeName} — ${placeCategory}` : placeName}
                        width={320}
                        height={427}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : null}
                    <div className="guide-place-top">
                      <h3>
                        {placeName}
                        <span className="guide-place-sub" lang={isIntl ? "zh-Hant" : "en"}>
                          {placeSubName}
                        </span>
                      </h3>
                      <span className="guide-place-badge">{placeCategory}</span>
                    </div>
                    <p className="guide-place-curation">{placeCuration}</p>
                    <p className="guide-place-local">
                      <strong>
                        {isChineseRegion ? ui.localAddressLabelCn : ui.localAddressLabelOther}
                      </strong>{" "}
                      <span lang={isChineseRegion && isIntl ? "zh" : undefined}>
                        {place.localName} · {place.localAddress}
                      </span>
                    </p>
                    {metroText ? (
                      <p className="guide-place-metro">{ui.transitPrefix}{metroText}</p>
                    ) : null}
                    <div className="guide-place-actions">
                      {ticketHref && ticketLabel && placeMerchant ? (
                        <a
                          className="guide-place-ticket"
                          href={buildAffiliateOutboundHref({ href: ticketHref, merchant: placeMerchant, subId: ticketSubId })}
                          target="_blank"
                          rel="nofollow sponsored noopener noreferrer"
                          data-affiliate-subid={ticketSubId}
                          data-affiliate-merchant={placeMerchant}
                          data-affiliate-surface="travel"
                          data-affiliate-slug={guide.slug}
                          data-affiliate-variant="place_ticket"
                          data-affiliate-position={index}
                          data-affiliate-label={ticketLabel}
                        >
                          {ticketLabel} <span aria-hidden="true">↗</span>
                        </a>
                      ) : null}
                      {savvyPlaceId ? (
                        <a className="guide-place-link" href={`/place/${savvyPlaceId}`}>
                          {`${placeName}${TRAVEL_STORE_ANCHOR_SUFFIX[locale]}`}
                        </a>
                      ) : null}
                      <a
                        className="guide-place-link"
                        href={place.mapHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {mapLabel} ↗
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}
        {content.sections.map(({ heading, paragraphs, table }, index) => {
          const tableHasAffiliate = Boolean(
            table?.rows.some(([name]) => Boolean(getTravelMerchantLink(guide.slug, name, merchantOpts))),
          );
          return (
            <section className="guide-section" id={`section-${index + 1}`} key={heading}>
              <h2>{heading}</h2>
              {paragraphs.map(({ text, links }) => (
                <p key={text}>
                  {text}
                  {links?.map(({ label, href }) => {
                    const resolved = resolveAffiliateParagraphLink(href, {
                      slug: guide.slug,
                      index: paragraphAffiliateCounter + 1,
                      locale,
                    });
                    if (resolved) {
                      const pos = paragraphAffiliateCounter;
                      paragraphAffiliateCounter += 1;
                      return (
                        <span key={href}>
                          {" "}
                          <a
                            href={buildAffiliateOutboundHref({ href: resolved.href, merchant: resolved.merchant, subId: resolved.subId })}
                            target="_blank"
                            rel="nofollow sponsored noopener noreferrer"
                            data-affiliate-subid={resolved.subId}
                            data-affiliate-merchant={resolved.merchant}
                            data-affiliate-surface="travel"
                            data-affiliate-slug={guide.slug}
                            data-affiliate-variant="paragraph"
                            data-affiliate-position={pos}
                            data-affiliate-label={label}
                          >
                            {label} <span aria-hidden="true">↗</span>
                          </a>
                        </span>
                      );
                    }
                    const isExternal = /^https?:\/\//i.test(href) && !href.startsWith(SITE_ORIGIN);
                    return (
                      <span key={href}>
                        {" "}
                        {isExternal ? (
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            {label} <span aria-hidden="true">↗</span>
                          </a>
                        ) : (
                          <a href={href}>{label}</a>
                        )}
                      </span>
                    );
                  })}
                </p>
              ))}
              {table && (
                <>
                  <div className="guide-table-scroll" role="region" aria-labelledby={`table-caption-${index}`} tabIndex={0}>
                    <table className={tableHasAffiliate ? "has-action-col" : undefined}>
                      <caption id={`table-caption-${index}`}>{table.caption}</caption>
                      <thead>
                        <tr>
                          {table.columns.map((column) => (
                            <th key={column} scope="col">{column}</th>
                          ))}
                          {tableHasAffiliate && (
                            <th scope="col" className="guide-table-action-col">{ui.tableActionCol}</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map(([name, ...cells], rowIndex) => {
                          const merchantLink = getTravelMerchantLink(guide.slug, name, merchantOpts);
                          return (
                            <tr key={[name, ...cells].join("|")}>
                              <th scope="row">
                                {merchantLink ? (
                                  <a
                                    href={buildAffiliateOutboundHref({ href: merchantLink.href, merchant: merchantLink.merchant, subId: merchantLink.subId })}
                                    target="_blank"
                                    rel="nofollow sponsored noopener noreferrer"
                                    data-affiliate-subid={merchantLink.subId}
                                    data-affiliate-merchant={merchantLink.merchant}
                                    data-affiliate-surface="travel"
                                    data-affiliate-slug={guide.slug}
                                    data-affiliate-variant="table"
                                    data-affiliate-position={rowIndex}
                                    data-affiliate-label={name}
                                  >
                                    {name} ↗
                                  </a>
                                ) : (
                                  name
                                )}
                              </th>
                              {cells.map((cell, i) => (
                                <td key={i}>{cell}</td>
                              ))}
                              {tableHasAffiliate && (
                                <td className="guide-table-action-cell">
                                  {merchantLink ? (
                                    <a
                                      className="guide-table-cta"
                                      href={buildAffiliateOutboundHref({ href: merchantLink.href, merchant: merchantLink.merchant, subId: merchantLink.subId })}
                                      target="_blank"
                                      rel="nofollow sponsored noopener noreferrer"
                                      data-affiliate-subid={merchantLink.subId}
                                      data-affiliate-merchant={merchantLink.merchant}
                                      data-affiliate-surface="travel"
                                      data-affiliate-slug={guide.slug}
                                      data-affiliate-variant="table"
                                      data-affiliate-position={rowIndex}
                                      data-affiliate-label={`${name} ${ui.tableCheckPrice}`}
                                    >
                                      {ui.tableCheckPrice} <span aria-hidden="true">↗</span>
                                    </a>
                                  ) : (
                                    <span className="guide-table-cta-muted" aria-hidden="true">—</span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {tableHasAffiliate && (
                    <p className="guide-small">{ui.tableDisclosure}</p>
                  )}
                </>
              )}
            </section>
          );
        })}
        {content.faqs?.length ? (
          <section className="guide-section" id="faq">
            <h2>{ui.faqHeading}</h2>
            {content.faqs.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}
          </section>
        ) : null}
        <aside className="guide-next" aria-label={ui.nextAria}>
          <h2>{showPixarOffers ? "把展場和想吃的店存進同一張地圖" : ui.nextHeading}</h2>
          <p>{ui.nextBody}</p>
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
            <TestList city={content.city} guideSlug={guide.slug} lang={locale} />
          </div>
          <p className="guide-small">{getAppCtaCopy(locale).storeSubnote}</p>
        </aside>
        </div>
        </div>
      </article>
      {isShanghaiTravelGuide(guide) && (
        <ShanghaiPlanningHub
          currentPath={travelPathForLocale(guide.slug, locale)}
          currentSlug={guide.slug}
          locale={locale}
        />
      )}
      <BookingCta
        surface="travel"
        slug={guide.slug}
        locale={locale}
        title={ui.cardCtaTitle(content.city)}
        variant="card"
        showReassurance={!showPixarOffers}
        subIdPrefix="bottom"
      />
      <nav className="guide-related" aria-label={ui.relatedAria}>
        <h2>{ui.relatedHeading}</h2>
        {stationHub ? <a href={stationHub.href}>{stationHub.label}</a> : null}
        {cityHubs.map((hub) => <a key={hub.cityId} href={hub.href}>{hub.label}</a>)}
        {relatedGuides.map((entry) => (
          <a key={entry.slug} href={entry.href}>{entry.label}</a>
        ))}
        <a href={root}>{ui.allGuidesLabel}</a>
        {alternateLinks.map((alt) => (
          <a key={alt.locale} href={alt.href} hrefLang={alt.locale} lang={alt.locale}>
            {alt.label}
          </a>
        ))}
      </nav>
      {ticketPlaces.length > 0 ? (
        <MobileStickyTicketBar
          locale={locale}
          hookText={stickyHookText}
          ctaLabel={stickyCtaLabel}
          targetId="places"
        />
      ) : null}
    </main>
  );
}
