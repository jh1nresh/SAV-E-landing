/**
 * Shanghai content-to-monetization internal-linking funnel.
 * Connects discovery guides (Wukang Rd, Xujiahui, Benbang food, Shanghai Metro, posts)
 * cleanly to high-intent conversion guides (Disney hotels, Disney tickets/early entry &
 * Pudong transfer, city hotels, and China eSIM / survival kit) and cross-links the cluster.
 */

import { hrefWithLang } from "./site-lang.mjs";

const TRAVEL_SLUG_LOCALE_SUPPORT = Object.freeze({
  "shanghai-disney-hotels": Object.freeze({ zhHant: true, zhHans: true, en: true }),
  "shanghai-disneyland-guide": Object.freeze({ zhHant: true, zhHans: true, en: true }),
  "shanghai-streets-disney": Object.freeze({ zhHant: true, zhHans: true, en: true }),
  "shanghai-wukang-walk": Object.freeze({ zhHant: true, zhHans: true, en: true }),
  "shanghai-bib-gourmand": Object.freeze({ zhHant: true, zhHans: true, en: true }),
  "shanghai-nye-hotels": Object.freeze({ zhHant: true, zhHans: true, en: false }),
  "shanghai-benbang": Object.freeze({ zhHant: true, zhHans: true, en: false }),
});

function travelHref(slug, locale = "zh-Hant") {
  const support = TRAVEL_SLUG_LOCALE_SUPPORT[slug];
  if (locale === "zh-Hans" && support?.zhHans) return `/zh-cn/travel/${slug}`;
  if ((locale === "en" || locale === "ja" || locale === "ko") && support?.en) {
    return `/en/travel/${slug}`;
  }
  return `/zh-tw/travel/${slug}`;
}

function metroStationHref(slug, locale = "zh-Hant") {
  if (locale === "zh-Hans") return `/zh-cn/metro/${slug}`;
  if (locale === "en") return `/en/metro/${slug}`;
  if (locale === "ja") return `/ja/metro/${slug}`;
  if (locale === "ko") return `/ko/metro/${slug}`;
  return `/metro/${slug}`;
}

function shanghaiHubHref(locale = "zh-Hant") {
  if (locale === "zh-Hans") return "/zh-cn/metro";
  if (locale === "en") return "/en/metro";
  if (locale === "ja") return "/ja/metro";
  if (locale === "ko") return "/ko/metro";
  return "/shanghai";
}

function normalizePath(path) {
  if (typeof path !== "string") return "";
  const pathname = path.trim().split(/[?#]/, 1)[0] ?? "";
  return pathname.replace(/\/+$/, "") || "/";
}

export function isShanghaiTravelGuide(guideOrSlug) {
  if (!guideOrSlug) return false;
  if (typeof guideOrSlug === "string") {
    return guideOrSlug.trim().toLowerCase().startsWith("shanghai-");
  }
  const slug = String(guideOrSlug.slug ?? "").trim().toLowerCase();
  const city = String(guideOrSlug.city ?? "").trim().toLowerCase();
  return slug.startsWith("shanghai-") || city === "上海" || city === "shanghai";
}

export function isShanghaiPost(postOrSlug) {
  if (!postOrSlug) return false;
  if (typeof postOrSlug === "string") {
    return postOrSlug.trim().toLowerCase().startsWith("shanghai-");
  }
  const slug = String(postOrSlug.slug ?? "").trim().toLowerCase();
  const city = String(postOrSlug.city ?? "").trim().toLowerCase();
  return slug.startsWith("shanghai-") || city === "上海" || city === "shanghai";
}

const FUNNEL_NODES = [
  {
    id: "disney-hotels",
    pillar: "stay",
    slug: "shanghai-disney-hotels",
    hrefFor: (locale) => travelHref("shanghai-disney-hotels", locale),
    tag: {
      "zh-Hant": "住宿・免費接駁",
      "zh-Hans": "住宿 · 免费接驳",
      en: "Hotels & Free Shuttles",
      ja: "ホテル・無料送迎",
      ko: "호텔 · 무료 셔틀",
    },
    title: {
      "zh-Hant": "上海迪士尼住宿 6 選（含免費接駁飯店）",
      "zh-Hans": "上海迪士尼住宿 6 选（含免费接驳酒店）",
      en: "6 Shanghai Disney Hotels (Free Shuttles & Official Early Entry)",
      ja: "上海ディズニー周辺ホテル6選（無料送迎・アーリー比較）",
      ko: "상하이 디즈니 숙소 6선 (무료 셔틀 · 조기 입장 비교)",
    },
    summary: {
      "zh-Hant": "從 ¥300 起川沙平價連鎖、11 號線免費接駁四星到星願酒店一次比較，直接比 Trip.com 房價。",
      "zh-Hans": "从 ¥300 起川沙平价连锁、11 号线免费接驳四星到星愿酒店一次比较，直接比 Trip.com 房价。",
      en: "Compare 6 stays from budget Line 2 chains and Line 11 free-shuttle 4-stars to official resort hotels with Trip.com rates.",
      ja: "11号線無料送迎付き4つ星ホテルから公式ホテルまで6軒を比較。",
      ko: "11호선 무료 셔틀 4성급부터 공식 리조트 호텔까지 6곳을 한눈에 비교하세요.",
    },
    shortLabel: {
      "zh-Hant": "上海迪士尼住宿 6 選",
      "zh-Hans": "上海迪士尼住宿 6 选",
      en: "Shanghai Disney Hotels",
      ja: "上海ディズニーホテル6選",
      ko: "상하이 디즈니 호텔 6선",
    },
  },
  {
    id: "city-hotels",
    pillar: "stay",
    slug: "shanghai-nye-hotels",
    hrefFor: (locale) => travelHref("shanghai-nye-hotels", locale),
    zhOnly: true,
    tag: {
      "zh-Hant": "市區住宿・選區比較",
      "zh-Hans": "市区住宿 · 选区比较",
      en: "City Stays: Bund vs Jing'an",
      ja: "市内ホテル：外灘 vs 静安",
      ko: "시내 숙소: 와이탄 vs 징안",
    },
    title: {
      "zh-Hant": "上海市區住宿 6 選：外灘 vs 靜安怎麼選",
      "zh-Hans": "上海市区住宿 6 选：外滩 vs 静安怎么选",
      en: "6 Central Shanghai Hotels: The Bund vs Jing'an",
      ja: "上海中心部ホテル6選：外灘 vs 静安",
      ko: "상하이 시내 호텔 6선: 와이탄 vs 징안",
    },
    summary: {
      "zh-Hant": "逛完武康路、靜安寺與外灘住哪區最省轉車？6 間地鐵口周邊飯店與房價區間一次對照。",
      "zh-Hans": "逛完武康路、静安寺与外滩住哪区最省换乘？6 家地铁口周边酒店与房价区间一次对照。",
      en: "Compare 6 central Shanghai hotels across The Bund and Jing'an near major Metro interchanges.",
      ja: "武康路・静安寺・外灘観光に便利な地下鉄駅近ホテル6軒を比較。",
      ko: "우캉루·징안쓰·와이탄 일정에 편한 지하철역 인근 호텔 6곳 비교.",
    },
    shortLabel: {
      "zh-Hant": "外灘 vs 靜安市區住宿",
      "zh-Hans": "外滩 vs 静安市区住宿",
      en: "Central Shanghai Hotels",
      ja: "外灘 vs 静安ホテル",
      ko: "와이탄 vs 징안 호텔",
    },
  },
  {
    id: "disney-tickets",
    pillar: "disney-transfer",
    slug: "shanghai-disneyland-guide",
    hrefFor: (locale) => travelHref("shanghai-disneyland-guide", locale),
    tag: {
      "zh-Hant": "門票・早享卡動線",
      "zh-Hans": "门票 · 早享卡路线",
      en: "Tickets & Early Entry",
      ja: "チケット・アーリー入園",
      ko: "티켓 · 얼리 엔트리",
    },
    title: {
      "zh-Hant": "上海迪士尼門票、早享卡與雙環線入園攻略",
      "zh-Hans": "上海迪士尼门票、早享卡与双环线入园攻略",
      en: "Shanghai Disneyland Tickets, Early Park Entry & Park Loops",
      ja: "上海ディズニーランド チケット・アーリー入園＆回り方ガイド",
      ko: "상하이 디즈니랜드 티켓 · 얼리 엔트리 · 추천 동선 가이드",
    },
    summary: {
      "zh-Hant": "浮動票價、早享卡值不值得加購、地鐵 11 號線與浦東機場入園銜接一次查清楚。",
      "zh-Hans": "浮动票价、早享卡值不值得加购、地铁 11 号线与浦东机场入园衔接一次查清楚。",
      en: "Dynamic ticket tiers, whether Early Park Entry pays off, and clockwise vs counter-clockwise ride loops.",
      ja: "変動チケット価格、アーリーパークエントリーの選び方、効率的な回り方を解説。",
      ko: "변동 티켓 가격, 얼리 엔트리 가성비, 효율적인 어트랙션 동선을 정리했습니다.",
    },
    shortLabel: {
      "zh-Hant": "迪士尼門票＆早享攻略",
      "zh-Hans": "迪士尼门票＆早享攻略",
      en: "Disneyland Tickets & Early Entry",
      ja: "ディズニーチケット攻略",
      ko: "디즈니 티켓·얼리 엔트리",
    },
  },
  {
    id: "streets-disney-transfer",
    pillar: "disney-transfer",
    slug: "shanghai-streets-disney",
    hrefFor: (locale) => travelHref("shanghai-streets-disney", locale),
    tag: {
      "zh-Hant": "11 號線・浦東接送",
      "zh-Hans": "11 号线 · 浦东接送",
      en: "Line 11 & Pudong Transfers",
      ja: "11号線・浦東空港送迎",
      ko: "11호선 · 푸둥 공항 이동",
    },
    title: {
      "zh-Hant": "上海街區＋迪士尼 11 號線與浦東機場接送動線",
      "zh-Hans": "上海街区＋迪士尼 11 号线与浦东机场接送动线",
      en: "Shanghai Streets + Disneyland Line 11 & Pudong Airport Transfer Guide",
      ja: "上海街歩き＋ディズニー11号線＆浦東空港アクセス",
      ko: "상하이 거리 산책 + 디즈니 11호선 · 푸둥 공항 이동 가이드",
    },
    summary: {
      "zh-Hant": "串聯武康路、安福路到地鐵 11 號線入園與浦東機場專車接送，排 2–4 天上海不繞路。",
      "zh-Hans": "串联武康路、安福路到地铁 11 号线入园与浦东机场专车接送，排 2–4 天上海不绕路。",
      en: "Connect Wukang Rd & Anfu Rd walks with Metro Line 11 to Disneyland plus Pudong Airport transfer options.",
      ja: "武康路・安福路の散策から11号線でのディズニー入園、浦東空港送迎まで一気につなぐ動線。",
      ko: "우캉루·안푸루 산책과 11호선 디즈니 이동, 푸둥 공항 픽업까지 한 번에 연결하세요.",
    },
    shortLabel: {
      "zh-Hant": "11 號線＆浦東機場接送",
      "zh-Hans": "11 号线＆浦东机场接送",
      en: "Line 11 & Pudong Transfers",
      ja: "11号線＆浦東空港送迎",
      ko: "11호선 · 푸둥 공항 이동",
    },
  },
  {
    id: "wukang-walk",
    pillar: "food-walk",
    slug: "shanghai-wukang-walk",
    hrefFor: (locale) => travelHref("shanghai-wukang-walk", locale),
    tag: {
      "zh-Hant": "街區散步・必吃動線",
      "zh-Hans": "街区漫步 · 必吃路线",
      en: "Wukang & Anfu Rd Walk",
      ja: "武康路・安福路散策",
      ko: "우캉루 · 안푸루 산책",
    },
    title: {
      "zh-Hant": "武康路・安福路美食散步路線（附 4 條梧桐街區）",
      "zh-Hans": "武康路・安福路美食漫步路线（附 4 条梧桐街区）",
      en: "Wukang Road to Anfu Road Walking Route (+ 4 French Concession Streets)",
      ja: "武康路〜安福路の街歩き＆カフェルート（他4ルート付き）",
      ko: "우캉루·안푸루 카페 & 산책 코스 (프랑스 조계지 4개 거리 포함)",
    },
    summary: {
      "zh-Hant": "從武康大樓走到安福路喝咖啡、吃小館，順遊愚園路與思南路不走回頭路。",
      "zh-Hans": "从武康大楼走到安福路喝咖啡、吃小馆，顺游愚园路与思南路不走回头路。",
      en: "Walk from Wukang Mansion to Anfu Road cafes and local eateries, plus Yuyuan Rd and Sinan Rd routes.",
      ja: "武康大楼から安福路のカフェ・小館を巡り、愚園路・思南路まで歩けるルート。",
      ko: "우캉맨션에서 안푸루 카페·맛집까지 돌아가지 않고 걷는 추천 코스.",
    },
    shortLabel: {
      "zh-Hant": "武康路・安福路散步",
      "zh-Hans": "武康路・安福路漫步",
      en: "Wukang & Anfu Rd Walk",
      ja: "武康路・安福路散策",
      ko: "우캉루·안푸루 산책",
    },
  },
  {
    id: "benbang-food",
    pillar: "food-walk",
    slug: "shanghai-benbang",
    hrefFor: (locale) => travelHref("shanghai-benbang", locale),
    zhOnly: true,
    tag: {
      "zh-Hant": "在地必吃・本幫菜",
      "zh-Hans": "本地必吃 · 本帮菜",
      en: "Classic Shanghainese Food",
      ja: "定番上海料理（本幇菜）",
      ko: "정통 상하이 요리",
    },
    title: {
      "zh-Hant": "上海本幫菜必吃 7 家｜蘭心紅燒肉到老正興",
      "zh-Hans": "上海本帮菜必吃 7 家｜兰心红烧肉到老正兴",
      en: "7 Classic Shanghainese Restaurants (Lanxin to Lao Zhengxing)",
      ja: "上海本幇菜おすすめ7選（蘭心〜老正興）",
      ko: "상하이 본방요리 추천 7곳",
    },
    summary: {
      "zh-Hant": "進賢路老館到法租界紅燒肉名店清單，同步整理上海行前訂位與上網工具比較。",
      "zh-Hans": "进贤路老馆到法租界红烧肉名店清单，同步整理上海行前预订与上网工具比较。",
      en: "Curated Shanghainese classics around Jinxian Rd and the Former French Concession.",
      ja: "進賢路の名店から紅焼肉の定番店まで7軒と事前準備ツールを収録。",
      ko: "진셴루 노포부터 프랑스 조계지 홍샤오러우 맛집 7곳 정리.",
    },
    shortLabel: {
      "zh-Hant": "上海本幫菜 7 家",
      "zh-Hans": "上海本帮菜 7 家",
      en: "7 Shanghainese Classics",
      ja: "上海本幇菜7選",
      ko: "상하이 본방요리 7곳",
    },
  },
  {
    id: "bib-gourmand",
    pillar: "food-walk",
    slug: "shanghai-bib-gourmand",
    hrefFor: (locale) => travelHref("shanghai-bib-gourmand", locale),
    tag: {
      "zh-Hant": "必比登・本幫小吃",
      "zh-Hans": "必比登 · 本帮小吃",
      en: "Bib Gourmand Eats",
      ja: "ビブグルマン・上海名物",
      ko: "빕 구르망 · 상하이 맛집",
    },
    title: {
      "zh-Hant": "上海必比登美食攻略｜本幫菜、生煎小籠與地鐵順路排法",
      "zh-Hans": "上海必比登美食攻略｜本帮菜、生煎小笼与地铁顺路排法",
      en: "Shanghai Michelin Bib Gourmand Food Guide (Shengjian, Xiaolongbao & Benbang)",
      ja: "上海ミシュラン・ビブグルマン美食ガイド（小籠包・生煎・本幇菜）",
      ko: "상하이 미슐랭 빕 구르망 맛집 가이드 (샤오롱바오 · 성젠바오 · 본방요리)",
    },
    summary: {
      "zh-Hant": "依地鐵順路吃遍上海必比登本幫菜、生煎包與小籠包，附點餐付款與排隊避坑細節。",
      "zh-Hans": "依地铁顺路吃遍上海必比登本帮菜、生煎包与小笼包，附点餐付款与排队避坑细节。",
      en: "Metro-linked Shanghai Bib Gourmand routes for shengjianbao, xiaolongbao, and classic Shanghainese kitchens with ordering tips.",
      ja: "地下鉄で巡る上海ビブグルマンの名店ルート。注文方法や行列対策もまとめて収録。",
      ko: "지하철로 이어지는 상하이 빕 구르망 맛집 코스와 주문·결제 팁을 한 번에 확인하세요.",
    },
    shortLabel: {
      "zh-Hant": "上海必比登美食",
      "zh-Hans": "上海必比登美食",
      en: "Shanghai Bib Gourmand",
      ja: "上海ビブグルマン",
      ko: "상하이 빕 구르망",
    },
  },
  {
    id: "esim-survival",
    pillar: "esim-survival",
    slug: "explore-shanghai",
    hrefFor: (locale) => hrefWithLang("/explore/shanghai", locale),
    tag: {
      "zh-Hant": "上海上網 eSIM・安心條",
      "zh-Hans": "上海上网 eSIM · 出行贴士",
      en: "China eSIM & Survival Kit",
      ja: "中国eSIM・現地安心ガイド",
      ko: "중국 eSIM · 현지 실용 키트",
    },
    title: {
      "zh-Hant": "上海上網 eSIM＋進大陸實戰工具與 377 處無業配地圖",
      "zh-Hans": "上海上网 eSIM＋内地实操工具与 377 处无广地图",
      en: "Shanghai No-VPN eSIM, Alipay/Amap Survival Kit & 377 Ad-Free Spots",
      ja: "上海VPN不要eSIM・決済/高徳地図ガイド＆377軒の広告なしマップ",
      ko: "상하이 VPN 불필요 eSIM · 결제/지도 가이드 & 377곳 무광고 지도",
    },
    summary: {
      "zh-Hant": "出發前備妥免翻牆中國 eSIM、支付寶／微信海外卡、高德地圖與中文打車卡，順手存下上海口碑好店。",
      "zh-Hans": "出发前备妥免翻墙中国 eSIM、支付宝／微信海外卡、高德地图与中文打车卡，顺手存下上海口碑好店。",
      en: "Set up a no-VPN China eSIM, Alipay/WeChat Pay foreign cards, Amap links, and Chinese taxi cards alongside 377 creator-vetted Shanghai spots.",
      ja: "VPN不要eSIM・Alipay/WeChat Pay海外カード対応・高徳地図リンクと厳選377スポットをまとめて確認。",
      ko: "VPN 불필요 중국 eSIM, 알리페이/위챗페이 해외 카드, 고덕지도와 검증 맛집 377곳을 한 번에 확인하세요.",
    },
    shortLabel: {
      "zh-Hant": "上海上網 eSIM＆安心條",
      "zh-Hans": "上海上网 eSIM＆贴士",
      en: "China eSIM & Survival Kit",
      ja: "中国eSIM＆現地ガイド",
      ko: "중국 eSIM · 실용 키트",
    },
  },
];

function pickText(map, locale) {
  return map[locale] ?? map["zh-Hant"];
}

function isSameTarget(node, currentPath, currentSlug, href) {
  const normCurrent = normalizePath(currentPath);
  const normHref = normalizePath(href);
  if (normCurrent && normCurrent === normHref) return true;
  if (currentSlug && node.slug && currentSlug === node.slug) return true;
  return false;
}

/**
 * Returns structured internal-linking cards and cross-links for any Shanghai page,
 * guaranteeing zero self-links and full coverage of Stay, Disney/Transfer, Food/Walk, and eSIM/Survival.
 */
export function getShanghaiFunnelLinks({
  currentPath = "",
  currentSlug = "",
  locale = "zh-Hant",
} = {}) {
  const safeLocale =
    locale === "zh-Hans" || locale === "en" || locale === "ja" || locale === "ko"
      ? locale
      : "zh-Hant";
  const isIntl = safeLocale === "en" || safeLocale === "ja" || safeLocale === "ko";

  const available = FUNNEL_NODES
    .filter((node) => !(isIntl && node.zhOnly))
    .map((node) => {
      const href = node.hrefFor(safeLocale);
      return {
        id: node.id,
        pillar: node.pillar,
        slug: node.slug,
        href,
        tag: pickText(node.tag, safeLocale),
        title: pickText(node.title, safeLocale),
        summary: pickText(node.summary, safeLocale),
        shortLabel: pickText(node.shortLabel ?? node.title, safeLocale),
      };
    })
    .filter((node) => !isSameTarget(node, currentPath, currentSlug, node.href));

  // Pick 1 lead card from each of the 4 core funnel pillars so every Shanghai page
  // routes users into: (1) Stay/Disney hotels, (2) Disney tickets/Pudong transfer,
  // (3) Wukang/Benbang food & walk, (4) China eSIM & survival kit.
  const pillarOrder = ["stay", "disney-transfer", "food-walk", "esim-survival"];
  const primaryCards = [];
  const usedIds = new Set();

  for (const pillar of pillarOrder) {
    const pick = available.find((item) => item.pillar === pillar && !usedIds.has(item.id));
    if (pick) {
      primaryCards.push(pick);
      usedIds.add(pick.id);
    }
  }

  // Secondary quick cross-links across the Shanghai cluster (excluding current page & already-shown cards).
  const quickCandidates = [
    ...available.filter((item) => !usedIds.has(item.id)).map((item) => ({
      id: item.id,
      href: item.href,
      label: item.shortLabel,
    })),
    {
      id: "shanghai-xujiahui",
      href: metroStationHref("shanghai-xujiahui", safeLocale),
      label: pickText(
        {
          "zh-Hant": "徐家匯站美食",
          "zh-Hans": "徐家汇站美食",
          en: "Xujiahui Station Food",
          ja: "徐家匯駅グルメ",
          ko: "쉬자후이역 맛집",
        },
        safeLocale,
      ),
    },
    {
      id: "shanghai-metro-hub",
      href: shanghaiHubHref(safeLocale),
      label: pickText(
        {
          "zh-Hant": "上海地鐵 8 站美食總覽",
          "zh-Hans": "上海地铁 8 站美食总览",
          en: "All 8 Shanghai Metro Stations",
          ja: "上海地下鉄 8駅グルメ一覧",
          ko: "상하이 지하철 8개 역 맛집",
        },
        safeLocale,
      ),
    },
  ];

  const normCurrent = normalizePath(currentPath);
  const seenQuick = new Set(primaryCards.map((c) => normalizePath(c.href)));
  const quickLinks = [];
  for (const item of quickCandidates) {
    const norm = normalizePath(item.href);
    if (!norm || norm === normCurrent || seenQuick.has(norm)) continue;
    if (currentSlug && item.id === currentSlug) continue;
    seenQuick.add(norm);
    quickLinks.push(item);
  }

  return {
    primaryCards,
    quickLinks,
  };
}
