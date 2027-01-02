import {
  HOME_HREFLANG,
  LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT,
  homePathForLocale,
} from "../../lib/home-routing.mjs";
import type { Metadata } from "next";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import { buildOrganizationNode, PRODUCT_TERMS, SITE_ORIGIN } from "../../lib/site-content";
import { APP_STORE_URL, TESTFLIGHT_URL, getAppCtaCopy, localePathPrefix, type SiteLang } from "../site";
import { LandingClient } from "../landing/LandingClient";
import RecentFoodMapsStrip from "./RecentFoodMapsStrip";

interface AppLocaleMeta {
  title: string;
  description: string;
  ogLocale: string;
  imageAlt: string;
  appDescription: string;
  appKeywords: string;
}

export function appCanonicalPath(locale: SiteLang): string {
  return locale === "zh-Hant" ? "/app" : `${localePathPrefix(locale)}/app`;
}

export const HOME_META_ZH: AppLocaleMeta = {
  title: "Savvy · 存了就忘的好店，直接釘上地圖",
  description:
    "Savvy 是美食地圖收藏 App：儲存 IG、小紅書或 Threads 連結、確認店家與分店後收藏到口袋地圖，抵達時按「我到了」蓋章。免費存 50 個地點，Pro 提供 7 天免費試用。",
  ogLocale: "zh_TW",
  imageAlt: "Savvy 美食地圖收藏 App",
  appDescription:
    "Savvy 是美食地圖收藏 App：儲存社群連結，確認店家與分店後收藏到地圖，抵達時蓋章記錄城市足跡。",
  appKeywords: "美食地圖收藏 App, 美食地圖, 旅行攻略, place memory",
};

const APP_META_BY_LOCALE: Record<SiteLang, AppLocaleMeta> = {
  "zh-Hant": HOME_META_ZH,
  "zh-Hans": {
    title: "Savvy · 存了就忘的好店，直接钉上地图",
    description:
      "Savvy 是美食地图收藏 App：保存 IG、小红书或 Threads 链接，确认店铺与分店后收藏到口袋地图，抵达时点「我到了」盖章。免费存 50 个地点，Pro 提供 7 天免费试用。",
    ogLocale: "zh_CN",
    imageAlt: "Savvy 美食地图收藏 App",
    appDescription:
      "Savvy 是美食地图收藏 App：保存社交链接，确认店铺与分店后收藏到地图，抵达时盖章记录城市足迹。",
    appKeywords: "美食地图收藏 App, 美食地图, 旅行攻略, place memory",
  },
  en: {
    title: "Savvy · Turn Forgotten Saves Into Your Food Map",
    description:
      "Savvy is an iOS food-map app: share Instagram, RedNote, or Threads links, confirm the exact branch, save real-photo pins, and stamp on arrival. 50 free places + 7-day Pro trial.",
    ogLocale: "en_US",
    imageAlt: "Savvy iOS Food Map App",
    appDescription:
      "Savvy is an iOS place-memory app that turns Instagram, RedNote, and Threads links into verified real-photo map pins and walkable routes.",
    appKeywords: "save instagram reels to map, food map app, iOS travel app, place memory",
  },
  ja: {
    title: "Savvy · 保存して忘れたお店を、すぐ地図ピンへ",
    description:
      "Savvy は iOS グルメ地図アプリ：IG・小紅書・Threads のリンクから正確な支店を確認し、実写写真ピンで保存。到着時にワンタップでスタンプ記録。50か所無料・Pro 7日間無料体験。",
    ogLocale: "ja_JP",
    imageAlt: "Savvy iOS グルメ地図アプリ",
    appDescription:
      "Savvy は SNS の投稿リンクから正確な支店を特定して実写写真マップへ保存できる iOS グルメ地図アプリです。",
    appKeywords: "グルメ地図アプリ, SNS保存マップ, iOS旅行アプリ, place memory",
  },
  ko: {
    title: "Savvy · 저장만 해둔 맛집을 바로 지도 핀으로",
    description:
      "Savvy는 iOS 맛집 지도 앱입니다. IG·샤오홍슈·Threads 링크에서 정확한 지점을 확인하고 실사 사진 핀으로 저장한 뒤 도착 시 스탬프로 기록하세요. 50곳 무료 · Pro 7일 무료 체험.",
    ogLocale: "ko_KR",
    imageAlt: "Savvy iOS 맛집 지도 앱",
    appDescription:
      "Savvy는 인스타그램·샤오홍슈·Threads 링크를 정확한 지점 확인 후 실사 사진 지도로 저장하는 iOS 맛집 지도 앱입니다.",
    appKeywords: "맛집 지도 앱, 인스타 맛집 저장, iOS 여행 앱, place memory",
  },
};

const APP_FAQ_BY_LOCALE: Record<SiteLang, ReadonlyArray<{ question: string; answer: string }>> = {
  "zh-Hant": [
    {
      question: "Savvy 跟一般地圖收藏夾有什麼不同？",
      answer:
        "一般地圖存滿愛心後，往往忘記是誰推薦、必點哪道菜。Savvy 永久保留原始社群貼文與創作者出處，用圓形實景照片圖釘呈現，並把「想去」與「去過」的散步郵票清楚分開。",
    },
    {
      question: "免費版可以用到哪些功能？Pro 方案怎麼算？",
      answer:
        "免費版即可收藏 50 個已確認地點與每日 10 次 Savvy AI（AI 連結解析免費開放、零廣告），所有收藏與印章永久保留。需要無限收藏與無限 Savvy AI 時，可升級 Pro（美國基準 $6.99/月或 $39.99/年，年訂享 7 天免費試用）。",
    },
    {
      question: "附近收藏提醒或「我到了」會把背景定位上傳嗎？",
      answer:
        "不會。預設不啟用背景定位；按下「我到了」只在當下做單次距離確認。若你主動開啟選配的「200m 附近收藏提醒」，系統只在手機本機比對營業中的收藏店（每日上限 2 則、搭車不打擾），背景座標絕不上傳伺服器。",
    },
    {
      question: "如何預購或用 TestFlight 搶先試用 Savvy？",
      answer: `你可以前往 Apple App Store 免費預購 Savvy（${APP_STORE_URL}）（正式上架日自動下載）；如果想今天先安裝體驗，可直接加入 iOS TestFlight 公開測試（${TESTFLIGHT_URL}）或前往 /earlyaccess 領取邀請連結。`,
    },
  ],
  "zh-Hans": [
    {
      question: "Savvy 跟普通地图收藏夹有什么不同？",
      answer:
        "普通地图存满爱心后，往往忘记是谁推荐、必点哪道菜。Savvy 永久保留原始社交帖子与创作者出处，用圆形实景照片图钉呈现，并把「想去」与「去过」的漫步邮票清楚分开。",
    },
    {
      question: "免费版可以用到哪些功能？Pro 方案怎么算？",
      answer:
        "免费版即可收藏 50 个已确认地点与每日 10 次 Savvy AI（AI 链接解析免费开放、零广告），所有收藏与印章永久保留。需要无限收藏与无限 Savvy AI 时，可升级 Pro（美国基准 $6.99/月或 $39.99/年，年订享 7 天免费试用）。",
    },
    {
      question: "附近收藏提醒或「我到了」会把后台定位上传吗？",
      answer:
        "不会。默认不启用后台定位；点击「我到了」仅在当下做单次距离确认。若你主动开启选配的「200m 附近收藏提醒」，系统仅在手机本机比对营业中的收藏店（每日上限 2 条、乘车不打扰），后台坐标绝不上传服务器。",
    },
    {
      question: "如何预订或用 TestFlight 抢先试用 Savvy？",
      answer: `你可以前往 Apple App Store 免费预订 Savvy（${APP_STORE_URL}）；如果想今天先安装体验，可直接加入 iOS TestFlight 公开测试（${TESTFLIGHT_URL}）或前往 /earlyaccess 获取邀请链接。`,
    },
  ],
  en: [
    {
      question: "How is Savvy different from standard map bookmarks?",
      answer:
        "Standard map pins quickly turn into anonymous hearts where you forget who recommended the place or what to order. Savvy keeps the original social post attached, renders real food photo pins, and separates saved spots from stamped visits.",
    },
    {
      question: "What is included for free, and how does Pro work?",
      answer:
        "Free includes 50 confirmed saved places and 10 daily Savvy AI requests (AI link extraction included on Free, zero ads), and your saved spots never disappear. Savvy Pro ($6.99/mo or $39.99/yr US base, with a 7-day free trial on Annual) unlocks unlimited saved places and Savvy AI.",
    },
    {
      question: "Do nearby reminders or Arrived upload my background location?",
      answer:
        "No. Background location is off by default; tapping Arrived checks distance once on demand. If you opt in to 200m nearby reminders, Savvy checks open saved places strictly on-device (max 2/day, skipped while in transit) and never uploads background coordinates to servers.",
    },
    {
      question: "How do I pre-order or try Savvy on TestFlight?",
      answer: `Pre-order free on the Apple App Store (${APP_STORE_URL}), or install today via public iOS TestFlight (${TESTFLIGHT_URL}) or /earlyaccess.`,
    },
  ],
  ja: [
    {
      question: "一般的な地図の保存リストと何が違いますか？",
      answer:
        "通常のピンは増えると誰のおすすめか忘れがちです。Savvy は元投稿とおすすめメモを店舗に紐づけ、料理写真ピンと「行きたい・行った」の切手記録を分かりやすく整理します。",
    },
    {
      question: "無料プランの範囲と Pro プランの仕組みは？",
      answer:
        "無料プランで50か所まで保存と1日10回の Savvy AI（AIリンク解析を含む・広告ゼロ）が利用できます。無制限の保存と Savvy AI は Pro プラン（米国基準 $6.99/月または $39.99/年、年額7日間無料体験）で解放されます。",
    },
    {
      question: "付近リマインドや「着いた」で位置情報が送信されますか？",
      answer:
        "いいえ。バックグラウンド位置情報は初期設定オフで、「着いた」は押した瞬間のみ確認します。任意で「200m 付近リマインド」を有効にした場合も、営業中の保存スポット判定は端末内で完結し（1日最大2回・移動中スキップ）、座標がサーバーに送信されることはありません。",
    },
    {
      question: "App Store 予約や TestFlight 先行テストの参加方法は？",
      answer: `Apple App Store（${APP_STORE_URL}）で無料予約できるほか、iOS TestFlight（${TESTFLIGHT_URL}）や /earlyaccess から今すぐ試せます。`,
    },
  ],
  ko: [
    {
      question: "일반 지도 즐겨찾기와 무엇이 다른가요?",
      answer:
        "일반 지도 핀은 쌓일수록 누가 추천했는지 잊기 쉽습니다. Savvy는 원문 게시물과 추천 메모를 그대로 보관하고 실제 사진 핀과 방문 스탬프를 깔끔하게 구분합니다.",
    },
    {
      question: "무료 플랜과 Pro 플랜은 어떻게 다른가요?",
      answer:
        "무료 플랜은 50곳 저장과 하루 10회 Savvy AI(AI 링크 분석 포함·무광고)를 제공합니다. 무제한 저장과 Savvy AI는 Pro 플랜(미국 기준 월 $6.99 / 연 $39.99, 연간 7일 무료 체험)으로 업그레이드해 이용할 수 있습니다.",
    },
    {
      question: "근처 알림이나 ‘도착했어요’가 백그라운드 위치를 전송하나요?",
      answer:
        "아니요. 백그라운드 위치는 기본 꺼짐이며, ‘도착했어요’는 탭한 순간 1회만 확인합니다. 선택형 ‘200m 근처 알림’을 켜더라도 영업 중인 저장 장소 확인은 기기 내에서만 처리되며(하루 최대 2회·이동 중 제외), 백그라운드 좌표는 서버로 절대 전송되지 않습니다.",
    },
    {
      question: "App Store 사전 예약 및 TestFlight 체험은 어떻게 하나요?",
      answer: `Apple App Store(${APP_STORE_URL})에서 무료 사전 예약하거나 iOS TestFlight(${TESTFLIGHT_URL}) 및 /earlyaccess에서 지금 바로 체험할 수 있습니다.`,
    },
  ],
};

export function getAppShowcaseMetadata(locale: SiteLang = "zh-Hant", home = false): Metadata {
  const copy = APP_META_BY_LOCALE[locale];
  const routePath = home ? homePathForLocale(locale) : appCanonicalPath(locale);
  const canonicalPath = homePathForLocale(locale);
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;

  return {
    title: copy.title,
    description: copy.description,
    keywords: [...PRODUCT_TERMS],
    ...(home ? {} : { robots: { index: false, follow: true } }),
    alternates: {
      canonical: canonicalUrl,
      types: {
        "text/markdown": routePath === "/" ? `${SITE_ORIGIN}/index.md` : `${SITE_ORIGIN}${routePath}.md`,
      },
      ...(home ? { languages: HOME_HREFLANG } : {}),
    },
    openGraph: {
      title: copy.title,
      description: copy.description,
      url: canonicalUrl,
      siteName: "Savvy",
      locale: copy.ogLocale,
      type: "website",
      images: [
        {
          url: "/assets/savvy-share-monochrome.png",
          width: 1200,
          height: 630,
          alt: copy.imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
      images: ["/assets/savvy-share-monochrome.png"],
    },
  };
}

export function buildAppShowcaseSchema(locale: SiteLang = "zh-Hant", home = false) {
  const copy = APP_META_BY_LOCALE[locale];
  const cta = getAppCtaCopy(locale);
  const path = home ? homePathForLocale(locale) : appCanonicalPath(locale);
  const pageUrl = `${SITE_ORIGIN}${path}`;
  const orgId = `${SITE_ORIGIN}/#organization`;
  const faqItems = APP_FAQ_BY_LOCALE[locale].map((item, index) => {
    if (index !== 3 || cta.testflightDirectEnabled) return item;
    const fallbackAnswers: Record<SiteLang, string> = {
      "zh-Hant": `你可以前往 Apple App Store（${APP_STORE_URL}）${cta.storePrimaryLabel}（${cta.storeSubnote}），或前往 /earlyaccess 留下 Email 加入候補與接收上架通知。`,
      "zh-Hans": `你可以前往 Apple App Store（${APP_STORE_URL}）${cta.storePrimaryLabel}（${cta.storeSubnote}），或前往 /earlyaccess 留下 Email 加入候补与接收上线通知。`,
      en: `${cta.storePrimaryLabel} (${APP_STORE_URL}) — ${cta.storeSubnote}. Visit /earlyaccess to join the waitlist or launch notification list.`,
      ja: `Apple App Store（${APP_STORE_URL}）から${cta.storePrimaryLabel}をご利用いただけます（${cta.storeSubnote}）。最新案内は /earlyaccess で受け取れます。`,
      ko: `Apple App Store(${APP_STORE_URL})에서 ${cta.storePrimaryLabel} 이용 가능(${cta.storeSubnote}). /earlyaccess에서 대기 알림을 신청하세요.`,
    };
    return { ...item, answer: fallbackAnswers[locale] };
  });

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_ORIGIN}/#website`,
        url: `${SITE_ORIGIN}/`,
        name: "Savvy",
        alternateName: ["Savvy 美食地圖", "Savvy App"],
        inLanguage: locale,
        publisher: { "@id": orgId },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_ORIGIN}/explore?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        name: copy.title,
        description: copy.description,
        url: pageUrl,
        inLanguage: locale,
        isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
        mainEntity: { "@id": `${SITE_ORIGIN}/app#app` },
      },
      buildOrganizationNode(),
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_ORIGIN}/app#app`,
        name: "Savvy",
        url: `${SITE_ORIGIN}/app`,
        downloadUrl: APP_STORE_URL,
        installUrl: APP_STORE_URL,
        operatingSystem: "iOS",
        applicationCategory: "TravelApplication",
        keywords: copy.appKeywords,
        description: copy.appDescription,
        publisher: { "@id": orgId },
        offers: [
          {
            "@type": "Offer",
            name: "Savvy Free",
            price: "0",
            priceCurrency: "USD",
            availability: cta.schemaAvailability,
            description:
              "Free tier includes 50 saved places, 10 daily Savvy AI requests, and zero ads.",
          },
          {
            "@type": "Offer",
            name: "Savvy Pro (Monthly)",
            price: "6.99",
            priceCurrency: "USD",
            availability: cta.schemaAvailability,
            description: "Unlimited saved places and Savvy AI requests.",
          },
          {
            "@type": "Offer",
            name: "Savvy Pro (Yearly)",
            price: "39.99",
            priceCurrency: "USD",
            availability: cta.schemaAvailability,
            description:
              "Unlimited saved places and Savvy AI requests with a 7-day free trial.",
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${pageUrl}#faq`,
        url: pageUrl,
        inLanguage: locale,
        mainEntity: faqItems.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };
}

export function AppShowcaseView({ locale = "zh-Hant", home = false }: { locale?: SiteLang; home?: boolean }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(buildAppShowcaseSchema(locale, home)) }}
      />
      {home && <script dangerouslySetInnerHTML={{ __html: LEGACY_WORKSPACE_HASH_REDIRECT_SCRIPT }} />}
      <LandingClient>
        {home ? <RecentFoodMapsStrip locale={locale} variant="home" /> : null}
      </LandingClient>
    </>
  );
}
