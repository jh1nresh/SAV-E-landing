import editorial from "./editorial.public.json" with { type: "json" };
import publicMetro from "../app/metro/metro.public.json" with { type: "json" };

export const TRAVELPAYOUTS_MARKER = "810133";
export const TRAVELPAYOUTS_TRS = "605221";

/**
 * Verified Travelpayouts program IDs (`p=`) for `https://tp.media/r`.
 * `active` reflects whether marker `810133` is currently subscribed to the campaign.
 * `directFallback` renders the seed's `targetUrl` directly until campaign approval
 * (`NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE=true`), avoiding `tp.media` HTTP 400s.
 */
export const TRAVELPAYOUTS_PROGRAMS = {
  klook: { id: "4110", active: true, directFallback: false },
  airalo: { id: "8310", active: true, directFallback: false },
  kkday: { id: "9074", active: true, directFallback: false },
  tripcom: { id: "3778", active: false, directFallback: true },
  getyourguide: { id: "3965", active: false, directFallback: false },
  agoda: { id: "2854", active: false, directFallback: false },
};

const MERCHANT_LABELS = {
  klook: "Klook",
  tripcom: "Trip.com",
  kkday: "KKday",
  getyourguide: "GetYourGuide",
  airalo: "Airalo",
  agoda: "Agoda",
};

export function buildTravelpayoutsLink({ programId, targetUrl, subId }) {
  const cleanSubId = subId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const params = new URLSearchParams({
    marker: TRAVELPAYOUTS_MARKER,
    trs: TRAVELPAYOUTS_TRS,
    p: programId,
  });
  if (cleanSubId) {
    params.set("sub_id", cleanSubId);
  }
  params.set("u", targetUrl);
  return `https://tp.media/r?${params.toString()}`;
}

function isProgramActive(merchant, options) {
  if (merchant === "tripcom") {
    if (typeof options?.tripcomActive === "boolean") {
      return options.tripcomActive;
    }
    if (process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE === "true") {
      return true;
    }
  }
  return TRAVELPAYOUTS_PROGRAMS[merchant].active;
}

function shouldRenderSeed(merchant, options) {
  return isProgramActive(merchant, options) || Boolean(TRAVELPAYOUTS_PROGRAMS[merchant].directFallback);
}

export function localizeAffiliateTargetUrl(targetUrl, locale) {
  if (locale !== "en" || typeof targetUrl !== "string") return targetUrl;
  if (targetUrl.startsWith("https://tw.trip.com")) {
    return "https://www.trip.com" + targetUrl.slice("https://tw.trip.com".length);
  }
  if (targetUrl.startsWith("https://www.klook.com/zh-TW/")) {
    return "https://www.klook.com/en-US/" + targetUrl.slice("https://www.klook.com/zh-TW/".length);
  }
  if (targetUrl === "https://www.kkday.com/zh-tw") {
    return "https://www.kkday.com/en";
  }
  if (targetUrl.startsWith("https://www.kkday.com/zh-tw/")) {
    return "https://www.kkday.com/en/" + targetUrl.slice("https://www.kkday.com/zh-tw/".length);
  }
  if (targetUrl.startsWith("https://www.agoda.com/zh-tw/")) {
    return "https://www.agoda.com/" + targetUrl.slice("https://www.agoda.com/zh-tw/".length);
  }
  return targetUrl;
}

const FALLBACK_EN_LABELS = {
  klook: "Klook — Book Attraction Tickets & Transport Passes",
  tripcom: "Trip.com — Compare Hotels, Flights & High-Speed Rail",
  kkday: "KKday — Book Day Tours, Transfers & Local Experiences",
  getyourguide: "GetYourGuide — Skip-the-Line Tours & Guided Walks",
  airalo: "Airalo — Instant Travel eSIM Data",
  agoda: "Agoda — Member Hotel Deals & Flexible Cancellation",
};

function materialize(surface, slug, seeds, options) {
  const isEn = options?.locale === "en";
  return seeds
    .filter((seed) => shouldRenderSeed(seed.merchant, options))
    .map((seed) => {
      const subId = `${surface}_${slug}_${seed.merchant}`;
      const active = isProgramActive(seed.merchant, options);
      const targetUrl = seed.targetUrl
        ? localizeAffiliateTargetUrl(seed.targetUrl, options?.locale)
        : seed.targetUrl;
      const href = seed.directHref
        ? seed.directHref
        : active
          ? buildTravelpayoutsLink({
              programId: TRAVELPAYOUTS_PROGRAMS[seed.merchant].id,
              targetUrl,
              subId,
            })
          : targetUrl;
      const label = isEn ? seed.labelEn ?? FALLBACK_EN_LABELS[seed.merchant] : seed.label;
      const sublabel = isEn ? seed.sublabelEn : seed.sublabel;
      const badge = isEn ? seed.badgeEn : seed.badge;
      return {
        merchant: seed.merchant,
        merchantLabel: MERCHANT_LABELS[seed.merchant],
        label,
        ...(sublabel ? { sublabel } : {}),
        href,
        subId,
        ...(badge ? { badge } : {}),
      };
    });
}

const TRAVEL_SEEDS = {
  "busan-haeundae-capsule-or-beach-train": [
    {
      merchant: "klook",
      label: "Klook 預訂海雲台藍線公園膠囊列車／海岸列車",
      sublabel: "電子憑證免現場排隊・支援中文介面",
      targetUrl: "https://www.klook.com/zh-TW/city/busan-101/",
      badge: "熱門票券",
    },
    {
      merchant: "kkday",
      label: "KKday 釜山通行證 Visit Busan Pass / 膠囊列車套票",
      sublabel: "搭配甘川洞、松島纜車更划算",
      targetUrl: "https://www.kkday.com/zh-tw/city/busan",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 搜尋海雲台・廣安里海景飯店",
      sublabel: "即時房價比較與免費取消選項",
      targetUrl: "https://tw.trip.com/hotels/list?city=262",
    },
    {
      merchant: "airalo",
      label: "Airalo 韓國 eSIM 行動上網",
      sublabel: "落地即連 Naver Map 與 Kakao T",
      targetUrl: "https://www.airalo.com/south-korea-esim",
      badge: "eSIM",
    },
  ],
  "cairns-reef-terminal-stay-dinner": [
    {
      merchant: "klook",
      label: "Klook 凱恩斯大堡礁一日遊＆浮潛船票",
      sublabel: "Reef Fleet Terminal 碼頭出發・多船公司比價",
      targetUrl: "https://www.klook.com/zh-TW/city/cairns-106/",
      badge: "行程首選",
    },
    {
      merchant: "kkday",
      label: "KKday 凱恩斯大堡礁＆庫蘭達雨林套票",
      sublabel: "支援中文訂票・可搭配碼頭接送",
      targetUrl: "https://www.kkday.com/zh-tw/city/cairns",
    },
    {
      merchant: "getyourguide",
      label: "GetYourGuide 大堡礁＆熱帶雨林體驗",
      sublabel: "24 小時前免費取消・英文導覽齊全",
      targetUrl: "https://www.getyourguide.com/cairns-l446/",
    },
    {
      merchant: "agoda",
      label: "Agoda 凱恩斯濱海碼頭周邊飯店",
      sublabel: "步行 5–10 分鐘到 Reef Fleet Terminal",
      targetUrl: "https://www.agoda.com/zh-tw/city/cairns-au.html",
      badge: "住宿",
    },
    {
      merchant: "airalo",
      label: "Airalo 澳洲 eSIM 行動上網",
      sublabel: "免換卡・下飛機直接查碼頭與天氣",
      targetUrl: "https://www.airalo.com/australia-esim",
      badge: "eSIM",
    },
  ],
  "fukuoka-airport-to-hakata": [
    {
      merchant: "klook",
      label: "Klook 福岡地鐵券／JR 九州鐵路周遊券",
      sublabel: "博多車站換票・機場進市區最省時",
      targetUrl: "https://www.klook.com/zh-TW/city/fukuoka-47/",
      badge: "交通票券",
    },
    {
      merchant: "kkday",
      label: "KKday 福岡機場接送＆九州一日遊",
      sublabel: "由布院、太宰府、糸島行程一次預訂",
      targetUrl: "https://www.kkday.com/zh-tw/city/fukuoka",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 博多／天神車站周邊飯店",
      sublabel: "拖行李搭地鐵兩站即達",
      targetUrl: "https://tw.trip.com/hotels/list?city=255",
    },
    {
      merchant: "airalo",
      label: "Airalo 日本 eSIM 高速流量",
      sublabel: "支援福岡地鐵刷卡進出與 Google Maps 導航",
      targetUrl: "https://www.airalo.com/japan-esim",
      badge: "eSIM",
    },
  ],
  "paris-eiffel-tower-tickets": [
    {
      merchant: "getyourguide",
      label: "GetYourGuide 艾菲爾鐵塔免排隊＆登頂導覽",
      sublabel: "官網售罄時的官方授權替補票源",
      targetUrl: "https://www.getyourguide.com/eiffel-tower-l2600/",
      badge: "免排隊",
    },
    {
      merchant: "klook",
      label: "Klook 艾菲爾鐵塔＋塞納河遊船套票",
      sublabel: "中文客服・電子票直接掃碼入場",
      targetUrl: "https://www.klook.com/zh-TW/city/paris-49/",
      badge: "免排隊",
    },
    {
      merchant: "kkday",
      label: "KKday 巴黎艾菲爾鐵塔＆博物館通行證",
      sublabel: "官網售罄時的中文訂票替補方案",
      targetUrl: "https://www.kkday.com/zh-tw/city/paris",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 巴黎市區飯店＆歐洲火車票",
      sublabel: "戰神廣場、塞納河左岸住宿比價",
      targetUrl: "https://tw.trip.com/hotels/list?city=192",
    },
    {
      merchant: "airalo",
      label: "Airalo 法國／歐洲多國 eSIM",
      sublabel: "免實體卡・隨時查地鐵與門票 QR Code",
      targetUrl: "https://www.airalo.com/france-esim",
      badge: "eSIM",
    },
  ],
  "shanghai-benbang": [
    {
      merchant: "tripcom",
      label: "Trip.com 預訂上海飯店＆高鐵車票",
      labelEn: "Trip.com — Book Shanghai Hotels & High-Speed Rail",
      sublabel: "黃浦、靜安、徐匯區飯店支援海外卡",
      sublabelEn: "Huangpu, Jing'an & Xuhui stays · Foreign credit cards accepted",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "最齊全",
      badgeEn: "Best Coverage",
    },
    {
      merchant: "klook",
      label: "Klook 上海景點門票＆浦江遊船體驗",
      labelEn: "Klook — Shanghai Attraction Tickets & Huangpu River Cruise",
      sublabel: "外灘、東方明珠、迪士尼快速訂票",
      sublabelEn: "Instant e-tickets for the Bund, Oriental Pearl & Shanghai Disneyland",
      targetUrl: "https://www.klook.com/zh-TW/city/shanghai-12/",
      badge: "熱門票券",
      badgeEn: "Top Passes",
    },
    {
      merchant: "kkday",
      label: "KKday 上海交通卡＆市區美食體驗",
      labelEn: "KKday — Shanghai Transit Passes & Airport Transfers",
      sublabel: "浦東／虹橋機場接送與地鐵通行券",
      sublabelEn: "Pudong/Hongqiao airport pickups and Metro passes",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
    },
    {
      merchant: "agoda",
      label: "Agoda 上海設計旅店與老洋房周邊住宿",
      labelEn: "Agoda — Shanghai Boutique & Heritage-Lane Stays",
      sublabel: "連住優惠與會員隱藏價",
      sublabelEn: "Multi-night discounts near classic Shanghainese dining lanes",
      targetUrl: "https://www.agoda.com/zh-tw/city/shanghai-cn.html",
    },
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      labelEn: "Airalo — China Unthrottled Travel eSIM",
      sublabel: "直接連 Google Maps、LINE 與 Instagram",
      sublabelEn: "Direct access to Google Maps, LINE & Instagram without extra VPN",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
    },
  ],
  "shanghai-wukang-walk": [
    {
      merchant: "tripcom",
      label: "Trip.com 徐匯／靜安區步行飯店推薦",
      labelEn: "Trip.com — Walkable Hotels in Xuhui & Jing'an",
      sublabel: "近武康路、安福路地鐵站・海外刷卡友善",
      sublabelEn: "Steps from Wukang Rd & Anfu Rd Metro stations · Foreign card friendly",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "住宿",
      badgeEn: "Hotels",
    },
    {
      merchant: "klook",
      label: "Klook 上海城市漫步＆法租界導覽",
      labelEn: "Klook — Former French Concession Walks & City Passes",
      sublabel: "搭配浦江夜遊與市區景點套票",
      sublabelEn: "Combine heritage walks with Bund cruises and Shanghai Disney",
      targetUrl: "https://www.klook.com/zh-TW/city/shanghai-12/",
    },
    {
      merchant: "kkday",
      label: "KKday 上海交通卡＆機場磁浮套票",
      labelEn: "KKday — Shanghai Maglev & Airport Transfer Passes",
      sublabel: "浦東／虹橋機場進市區快速搞定",
      sublabelEn: "Fast airport-to-city transit from Pudong or Hongqiao",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
    },
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      labelEn: "Airalo — China Unthrottled Travel eSIM",
      sublabel: "散步查地圖、分享 IG 限動不卡頓",
      sublabelEn: "Reliable street navigation and Instagram sharing on the go",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "eSIM",
      badgeEn: "China eSIM",
    },
  ],
  "taipei-zoo-penguin-walk": [
    {
      merchant: "klook",
      label: "Klook 臺北市立動物園＋貓空纜車超值聯票",
      labelEn: "Klook — Taipei Zoo + Maokong Gondola Combo Ticket",
      sublabel: "QR Code 直接入園・免現場排購票口",
      sublabelEn: "Direct QR Code entry without ticket-booth queues",
      targetUrl: "https://www.klook.com/zh-TW/city/taipei-19/",
      badge: "親子優惠",
      badgeEn: "Combo Pass",
    },
    {
      merchant: "kkday",
      label: "KKday 木柵動物園門票＆貓纜一日暢遊券",
      labelEn: "KKday — Taipei Zoo Admission & Maokong Day Pass",
      sublabel: "可加購深坑／信義區順遊體驗",
      sublabelEn: "Pair with Maokong tea houses and Xinyi stops",
      targetUrl: "https://www.kkday.com/zh-tw/city/taipei",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 台北捷運沿線住宿比價",
      labelEn: "Trip.com — Compare Taipei MRT-Connected Hotels",
      sublabel: "文湖線、信義線親子友善飯店",
      sublabelEn: "Family-friendly stays along the Brown & Red MRT lines",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
    },
    {
      merchant: "agoda",
      label: "Agoda 台北飯店限時優惠",
      labelEn: "Agoda — Taipei Hotel Deals",
      sublabel: "週末小旅行訂房享會員折扣",
      sublabelEn: "Flexible weekend rates in central Taipei",
      targetUrl: "https://www.agoda.com/zh-tw/city/taipei-tw.html",
    },
  ],
  "shanghai-bib-gourmand": [
    {
      merchant: "tripcom",
      label: "Trip.com 預訂黃浦・靜安・徐匯區飯店＆高鐵車票",
      labelEn: "Trip.com — Book Huangpu, Jing'an & Xuhui Hotels + High-Speed Rail",
      sublabel: "近進賢路、黃河路、法租界必比登名店・支援海外信用卡",
      sublabelEn: "Stay near Jinxian Rd, Huanghe Rd & Former French Concession Bib Gourmand spots · Foreign cards accepted",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "上海住宿",
      badgeEn: "Shanghai Hotels",
    },
    {
      merchant: "klook",
      label: "Klook 上海迪士尼樂園門票＆市區景點套票",
      labelEn: "Klook — Official Shanghai Disneyland Tickets & City Passes",
      sublabel: "護照／台胞證直刷入園・順遊外灘與浦江遊船",
      sublabelEn: "Direct passport or Mainland Travel Permit entry · Pair Bib Gourmand dining with Disney",
      targetUrl: "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "熱門門票",
      badgeEn: "Disney & Passes",
    },
    {
      merchant: "kkday",
      label: "KKday 浦東／虹橋機場專車接送＆上海地鐵磁浮套票",
      labelEn: "KKday — Pudong/Hongqiao Airport Transfers & Maglev Passes",
      sublabel: "落地直達市區飯店放行李，輕鬆趕上必比登第一輪開門",
      sublabelEn: "Drop bags at your hotel fast to make the pre-peak lunch queue",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
    },
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      labelEn: "Airalo — China Unthrottled Travel eSIM",
      sublabel: "落地即查高德地圖、排隊資訊與 Instagram 打卡",
      sublabelEn: "Instant data on arrival for maps, ride-hailing & social apps without separate VPN setup",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
    },
  ],
  "shanghai-streets-disney": [
    {
      merchant: "klook",
      label: "Klook 上海迪士尼樂園門票（一日票／二日票／早享組合）",
      labelEn: "Klook — Official Shanghai Disneyland 1-Day / 2-Day Tickets",
      sublabel: "官方授權電子票・支援台灣信用卡與海外護照／台胞證直刷入園",
      sublabelEn: "Instant passport or Mainland Travel Permit gate entry · Foreign credit cards supported",
      targetUrl: "https://www.klook.com/zh-TW/activity/4093-shanghai-disney-resort-ticket-shanghai/",
      badge: "迪士尼門票",
      badgeEn: "Disney Tickets",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 上海法租界精品飯店＆11 號線迪士尼住宿比價",
      labelEn: "Trip.com — Former French Concession & Metro Line 11 Disney Hotels",
      sublabel: "前兩晚住徐匯／靜安散步喝咖啡，前一晚住 11 號線沿線早起入園",
      sublabelEn: "Stay along Metro Line 10/11 for Wukang Rd walks + direct train access to Shanghai Disney",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "雙區住宿",
      badgeEn: "Shanghai Hotels",
    },
    {
      merchant: "kkday",
      label: "KKday 上海迪士尼包車接送＆浦東機場專車",
      labelEn: "KKday — Private Shanghai Disneyland & Pudong Airport Transfers",
      sublabel: "煙火散場免擠 11 號線人潮，專車直達市區飯店或機場",
      sublabelEn: "Skip the post-fireworks Metro Line 11 crowd straight back to your hotel",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
    },
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      labelEn: "Airalo — China Travel eSIM for Disney App & Street Walks",
      sublabel: "即時刷上海迪士尼官方 App 排隊時間、預約等候卡與街拍地圖",
      sublabelEn: "Keep live Shanghai Disney Resort wait times, Standby Pass & street maps online all day",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
    },
  ],
  "taipei-traditional-breakfast": [
    {
      merchant: "tripcom",
      label: "Trip.com 台北善導寺・雙連・大稻埕捷運周邊飯店比價",
      labelEn: "Trip.com — Taipei MRT Hotels Near Shandao Temple, Shuanglian & Dadaocheng",
      sublabel: "下樓步行 5–8 分鐘直達阜杭豆漿、鹹豆漿與手工蛋餅名店",
      sublabelEn: "Stay 5–8 minutes on foot from early-morning soy milk, shaobing & danbing counters",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
      badge: "台北住宿",
      badgeEn: "Taipei Hotels",
    },
    {
      merchant: "klook",
      label: "Klook 北北基好玩卡・桃園機場捷運＆台北 101 門票",
      labelEn: "Klook — Taipei Fun Pass, Taoyuan Airport MRT & Taipei 101 Tickets",
      sublabel: "桃園機場 35 分鐘直達台北車站，吃完傳統早餐順遊市區景點",
      sublabelEn: "35-minute express train from TPE Airport to Taipei Main Station + EasyCard pickup",
      targetUrl: "https://www.klook.com/zh-TW/city/taipei-19/",
      badge: "交通票券",
      badgeEn: "Taipei Passes",
    },
    {
      merchant: "kkday",
      label: "KKday 桃園機場專車接送＆台北美食伴手禮預訂",
      labelEn: "KKday — Taoyuan Airport Private Transfers & Taipei Food Experiences",
      sublabel: "早班機落地直奔早餐老店，免拖行李轉車找路",
      sublabelEn: "Early-morning arrival transfer + pre-ordered pineapple cakes for hotel delivery",
      targetUrl: "https://www.kkday.com/zh-tw/city/taipei",
    },
    {
      merchant: "airalo",
      label: "Airalo 台灣高速 eSIM 行動上網",
      labelEn: "Airalo — Taiwan High-Speed 5G Travel eSIM",
      sublabel: "免排機場電信櫃檯・落地即查捷運出口與早餐店收攤時間",
      sublabelEn: "Skip airport SIM queues · Check MRT exits and pre-noon closing hours instantly",
      targetUrl: "https://www.airalo.com/taiwan-esim",
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
    },
  ],
};

const DEFAULT_TRAVEL_SEEDS = [
  {
    merchant: "klook",
    label: "Klook 搜尋當地景點門票與交通券",
    targetUrl: "https://www.klook.com/zh-TW/",
    badge: "票券",
  },
  {
    merchant: "tripcom",
    label: "Trip.com 比價住宿與機票",
    targetUrl: "https://tw.trip.com/",
  },
  {
    merchant: "kkday",
    label: "KKday 預訂一日遊與在地體驗",
    targetUrl: "https://www.kkday.com/zh-tw",
  },
  {
    merchant: "airalo",
    label: "Airalo 出國旅遊 eSIM",
    targetUrl: "https://www.airalo.com/",
    badge: "eSIM",
  },
];

const GUIDE_SEEDS = {
  "japan-korea-saved-places-trip": [
    {
      merchant: "airalo",
      label: "Airalo 日韓旅遊 eSIM（日本／韓國）",
      sublabel: "落地立刻用 Savvy 與 Google Maps 跑行程",
      targetUrl: "https://www.airalo.com/asia-esim",
      badge: "必備 eSIM",
    },
    {
      merchant: "klook",
      label: "Klook 日本 JR Pass／韓國 KTX 高鐵票",
      sublabel: "跨城市移動、機場快線電子票一次備齊",
      targetUrl: "https://www.klook.com/zh-TW/tetris/promo/japan-rail-pass/",
      badge: "交通票券",
    },
    {
      merchant: "kkday",
      label: "KKday 東京・大阪・首爾・釜山景點門票",
      sublabel: "熱門展望台、樂園與美食預約體驗",
      targetUrl: "https://www.kkday.com/zh-tw/country/japan",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 日韓自由行住宿＆機票比價",
      sublabel: "依照收藏清單集中區域挑飯店",
      targetUrl: "https://tw.trip.com/",
    },
  ],
};

const DEFAULT_GUIDE_SEEDS = [
  {
    merchant: "klook",
    label: "Klook 景點門票＆交通周遊券",
    sublabel: "出發前先訂好電子票，到站直接走",
    targetUrl: "https://www.klook.com/zh-TW/",
    badge: "行程工具",
  },
  {
    merchant: "kkday",
    label: "KKday 全球一日遊＆在地體驗",
    sublabel: "繁體中文介面・熱門景點快速預訂",
    targetUrl: "https://www.kkday.com/zh-tw",
  },
  {
    merchant: "tripcom",
    label: "Trip.com 機票、高鐵與飯店比價",
    sublabel: "依收藏清單鎖定住宿區位",
    targetUrl: "https://tw.trip.com/",
  },
  {
    merchant: "airalo",
    label: "Airalo 全球旅遊 eSIM",
    sublabel: "免換實體 SIM 卡・190+ 國家可用",
    targetUrl: "https://www.airalo.com/",
    badge: "eSIM",
  },
  {
    merchant: "agoda",
    label: "Agoda 精選住宿優惠",
    sublabel: "支援延後付款與免費取消房型",
    targetUrl: "https://www.agoda.com/zh-tw/",
  },
];

const SHANGHAI_STATION_SLUGS = new Set(
  (publicMetro.shanghaiFoodStations ?? []).map((station) => station.slug),
);

const POST_SEEDS = {
  "taipei-coffee-festival-top-10": [
    {
      merchant: "klook",
      label: "Klook 購買台北咖啡節門票",
      sublabel: "2026/12/3–12/6 圓山花博｜門票與體驗券",
      directHref: "https://klook.tpx.lu/jyRTO0sf",
      badge: "原文購票連結",
    },
  ],
};

const POST_CITY_BY_SLUG = new Map(
  (editorial.threads ?? []).map((post) => [post.slug, post.city]),
);

function detectPostCity(slug) {
  const city = POST_CITY_BY_SLUG.get(slug);
  if (city === "上海" || slug.startsWith("shanghai-")) return "shanghai";
  if (city === "高雄" || slug.startsWith("kaohsiung-")) return "kaohsiung";
  return "taipei";
}

function getCitySeeds(city, compact) {
  if (city === "shanghai") {
    const all = [
      {
        merchant: "tripcom",
        label: "Trip.com 上海飯店＆高鐵車票比價",
        sublabel: "黃浦、靜安、徐匯區飯店支援海外卡",
        targetUrl: "https://tw.trip.com/hotels/list?city=2",
        badge: "上海住宿",
      },
      {
        merchant: "klook",
        label: "Klook 上海美食與景點套票",
        sublabel: "外灘遊船、迪士尼與市區體驗",
        targetUrl: "https://www.klook.com/zh-TW/city/shanghai-12/",
        badge: "上海票券",
      },
      {
        merchant: "kkday",
        label: "KKday 上海交通卡＆浦江夜遊",
        sublabel: "機場磁浮、地鐵票與市區導覽",
        targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      },
      {
        merchant: "airalo",
        label: "Airalo 中國免翻牆 eSIM",
        sublabel: "直連 Maps 與社群不卡頓",
        targetUrl: "https://www.airalo.com/china-esim",
        badge: "eSIM",
      },
    ];
    return compact ? all : [...all, {
      merchant: "agoda",
      label: "Agoda 上海精選飯店",
      targetUrl: "https://www.agoda.com/zh-tw/city/shanghai-cn.html",
    }];
  }

  if (city === "kaohsiung") {
    return [
      {
        merchant: "klook",
        label: "Klook 高雄捷運套票＆景點門票",
        sublabel: "駁二、旗津、高鐵聯票優惠",
        targetUrl: "https://www.klook.com/zh-TW/city/kaohsiung-22/",
        badge: "高雄",
      },
      {
        merchant: "kkday",
        label: "KKday 高雄美食餐券與一日遊",
        targetUrl: "https://www.kkday.com/zh-tw/city/kaohsiung",
      },
      {
        merchant: "agoda",
        label: "Agoda 高雄捷運沿線住宿",
        targetUrl: "https://www.agoda.com/zh-tw/city/kaohsiung-tw.html",
      },
    ];
  }

  // Taipei default
  const taipei = [
    {
      merchant: "klook",
      label: "Klook 台北美食餐券與景點門票",
      sublabel: "101 觀景台、雙層餐車與名店優惠",
      targetUrl: "https://www.klook.com/zh-TW/city/taipei-19/",
      badge: "台北",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 台北捷運站周邊住宿比價",
      sublabel: "走路就到美食商圈的精選旅宿",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
    },
    {
      merchant: "kkday",
      label: "KKday 台北交通票券與伴手禮",
      sublabel: "北北基好玩卡、機場捷運與名產宅配",
      targetUrl: "https://www.kkday.com/zh-tw/city/taipei",
    },
    {
      merchant: "agoda",
      label: "Agoda 台北捷運站周邊飯店",
      sublabel: "走路就到美食商圈的精選旅宿",
      targetUrl: "https://www.agoda.com/zh-tw/city/taipei-tw.html",
    },
  ];
  return taipei;
}

export function hasCustomPostAffiliates(slug) {
  return Boolean(POST_SEEDS[slug]?.length);
}

export function getAffiliatesForPage(surface, slug, options) {
  if (surface === "travel") {
    return materialize(
      surface,
      slug,
      TRAVEL_SEEDS[slug] ?? DEFAULT_TRAVEL_SEEDS,
      options,
    );
  }
  if (surface === "guide") {
    return materialize(
      surface,
      slug,
      GUIDE_SEEDS[slug] ?? DEFAULT_GUIDE_SEEDS,
      options,
    );
  }
  if (surface === "metro") {
    const city = SHANGHAI_STATION_SLUGS.has(slug) ? "shanghai" : "taipei";
    return materialize(surface, slug, getCitySeeds(city, true), options);
  }
  // surface === "post"
  if (POST_SEEDS[slug]) {
    return materialize(surface, slug, POST_SEEDS[slug], options);
  }
  const city = detectPostCity(slug);
  return materialize(surface, slug, getCitySeeds(city, false), options);
}
