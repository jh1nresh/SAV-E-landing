import editorial from "./editorial.public.json" with { type: "json" };
import publicMetro from "../app/metro/metro.public.json" with { type: "json" };

export const TRAVELPAYOUTS_MARKER = "810133";
export const TRAVELPAYOUTS_TRS = "605221";
export const TRIPCOM_ALLIANCE_ID = "11467744";
export const TRIPCOM_SID = "336761006";

/**
 * Verified Travelpayouts program IDs (`p=`) for `https://tp.media/r`.
 * `active` reflects whether marker `810133` is currently subscribed to the campaign.
 * Unsubscribed campaigns (`tripcom`, `getyourguide`, `agoda`) must stay `active: false`
 * so `tp.media/r` never returns HTTP 400 ("marker is not subscribed to campaign").
 * `tripcom` uses `directFallback: true` (clean direct `tw.trip.com`/`www.trip.com` URLs,
 * optionally decorated with Trip.com's own affiliate `Allianceid`/`sid` env vars).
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
    if (process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE === "false") {
      return false;
    }
  }
  return TRAVELPAYOUTS_PROGRAMS[merchant].active;
}

function shouldRenderSeed(merchant, options) {
  return (
    isProgramActive(merchant, options) ||
    Boolean(TRAVELPAYOUTS_PROGRAMS[merchant].directFallback)
  );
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

function decorateTripcomDirectUrl(targetUrl, subId, options) {
  const allianceId = (
    options?.tripcomAllianceId ??
    process.env.NEXT_PUBLIC_TRIPCOM_ALLIANCE_ID ??
    TRIPCOM_ALLIANCE_ID
  ).trim();
  const sid = (
    options?.tripcomSid ??
    process.env.NEXT_PUBLIC_TRIPCOM_SID ??
    TRIPCOM_SID
  ).trim();
  if (!allianceId || !sid) return targetUrl;
  const url = new URL(targetUrl);
  url.searchParams.set("Allianceid", allianceId);
  url.searchParams.set("SID", sid);
  const cleanSub = (subId ?? "").replace(/[^a-zA-Z0-9_-]/g, "_");
  if (cleanSub) {
    url.searchParams.set("trip_sub1", cleanSub);
  }
  return url.toString();
}

function resolveMerchantHref(merchant, targetUrl, subId, options, directHref) {
  if (directHref) return directHref;
  if (isProgramActive(merchant, options)) {
    return buildTravelpayoutsLink({
      programId: TRAVELPAYOUTS_PROGRAMS[merchant].id,
      targetUrl,
      subId,
    });
  }
  if (merchant === "tripcom") {
    return decorateTripcomDirectUrl(targetUrl, subId, options);
  }
  return targetUrl;
}

function materialize(surface, slug, seeds, options) {
  const isEn = options?.locale === "en";
  return seeds
    .filter((seed) => shouldRenderSeed(seed.merchant, options))
    .map((seed) => {
      const subId = `${surface}_${slug}_${seed.merchant}`;
      const targetUrl = seed.targetUrl
        ? localizeAffiliateTargetUrl(seed.targetUrl, options?.locale)
        : seed.targetUrl;
      const href = resolveMerchantHref(
        seed.merchant,
        targetUrl,
        subId,
        options,
        seed.directHref,
      );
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
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E6%B5%B7%E9%9B%B2%E5%8F%B0%E8%97%8D%E7%B7%9A%E5%85%AC%E5%9C%92",
      badge: "熱門票券",
    },
    {
      merchant: "kkday",
      label: "KKday 釜山通行證 Visit Busan Pass / 膠囊列車套票",
      sublabel: "搭配甘川洞、松島纜車更划算",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E6%B5%B7%E9%9B%B2%E5%8F%B0%E8%86%A0%E5%9B%8A%E5%88%97%E8%BB%8A",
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
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E5%87%B1%E6%81%A9%E6%96%AF+%E5%A4%A7%E5%A0%A1%E7%A4%81",
      badge: "行程首選",
    },
    {
      merchant: "kkday",
      label: "KKday 凱恩斯大堡礁＆庫蘭達雨林套票",
      sublabel: "支援中文訂票・可搭配碼頭接送",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%87%B1%E6%81%A9%E6%96%AF%E5%A4%A7%E5%A0%A1%E7%A4%81",
    },
    {
      merchant: "getyourguide",
      label: "GetYourGuide 大堡礁＆熱帶雨林體驗",
      sublabel: "24 小時前免費取消・英文導覽齊全",
      targetUrl: "https://www.getyourguide.com/s/?q=Cairns+Great+Barrier+Reef",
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
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=JR+%E4%B9%9D%E5%B7%9E%E9%90%B5%E8%B7%AF%E5%91%A8%E9%81%8A%E5%88%B8",
      badge: "交通票券",
    },
    {
      merchant: "kkday",
      label: "KKday 福岡機場接送＆九州一日遊",
      sublabel: "由布院、太宰府、糸島行程一次預訂",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E7%A6%8F%E5%B2%A1+%E4%B9%9D%E5%B7%9E%E5%91%A8%E9%81%8A%E5%88%B8",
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
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E8%89%BE%E8%8F%B2%E7%88%BE%E9%90%B5%E5%A1%94",
      badge: "免排隊",
    },
    {
      merchant: "kkday",
      label: "KKday 巴黎艾菲爾鐵塔＆博物館通行證",
      sublabel: "官網售罄時的中文訂票替補方案",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E8%89%BE%E8%8F%B2%E7%88%BE%E9%90%B5%E5%A1%94",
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
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      labelEn: "Airalo — China Unthrottled Travel eSIM",
      sublabel: "直接連 Google Maps、LINE 與 Instagram",
      sublabelEn: "Direct access to Google Maps, LINE & Instagram without extra VPN",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
    },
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
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E4%B8%8A%E6%B5%B7+%E6%B5%A6%E6%B1%9F%E9%81%8A%E8%88%B9",
      badge: "熱門票券",
      badgeEn: "Top Passes",
    },
    {
      merchant: "kkday",
      label: "KKday 上海交通卡＆市區美食體驗",
      labelEn: "KKday — Shanghai Transit Passes & Airport Transfers",
      sublabel: "浦東／虹橋機場接送與地鐵通行券",
      sublabelEn: "Pudong/Hongqiao airport pickups and Metro passes",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%8A%E6%B5%B7%E4%BA%A4%E9%80%9A%E5%8D%A1",
    },
    {
      merchant: "agoda",
      label: "Agoda 上海設計旅店與老洋房周邊住宿",
      labelEn: "Agoda — Shanghai Boutique & Heritage-Lane Stays",
      sublabel: "連住優惠與會員隱藏價",
      sublabelEn: "Multi-night discounts near classic Shanghainese dining lanes",
      targetUrl: "https://www.agoda.com/zh-tw/city/shanghai-cn.html",
    },
  ],
  "shanghai-wukang-walk": [
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      labelEn: "Airalo — China Unthrottled Travel eSIM",
      sublabel: "散步查地圖、分享 IG 限動不卡頓",
      sublabelEn: "Reliable street navigation and Instagram sharing on the go",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
      badgeEn: "China eSIM",
    },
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
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E4%B8%8A%E6%B5%B7%E6%B3%95%E7%A7%9F%E7%95%8C",
    },
    {
      merchant: "kkday",
      label: "KKday 上海交通卡＆機場磁浮套票",
      labelEn: "KKday — Shanghai Maglev & Airport Transfer Passes",
      sublabel: "浦東／虹橋機場進市區快速搞定",
      sublabelEn: "Fast airport-to-city transit from Pudong or Hongqiao",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%8A%E6%B5%B7%E7%A3%81%E6%B5%AE",
    },
  ],
  "taipei-zoo-penguin-walk": [
    {
      merchant: "klook",
      label: "Klook 臺北市立動物園＋貓空纜車超值聯票",
      labelEn: "Klook — Taipei Zoo + Maokong Gondola Combo Ticket",
      sublabel: "QR Code 直接入園・免現場排購票口",
      sublabelEn: "Direct QR Code entry without ticket-booth queues",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E8%87%BA%E5%8C%97%E5%B8%82%E7%AB%8B%E5%8B%95%E7%89%A9%E5%9C%92+%E8%B2%93%E7%A9%BA%E7%BA%9C%E8%BB%8A",
      badge: "親子優惠",
      badgeEn: "Combo Pass",
    },
    {
      merchant: "kkday",
      label: "KKday 木柵動物園門票＆貓纜一日暢遊券",
      labelEn: "KKday — Taipei Zoo Admission & Maokong Day Pass",
      sublabel: "可加購深坑／信義區順遊體驗",
      sublabelEn: "Pair with Maokong tea houses and Xinyi stops",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E8%B2%93%E7%A9%BA%E7%BA%9C%E8%BB%8A+%E5%8B%95%E7%89%A9%E5%9C%92",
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
  "taipei-dec-2026-exhibitions": [
    {
      merchant: "klook",
      label: "Klook 搶購台北 12 月特展早鳥預售票",
      labelEn: "Klook — Book Taipei December 2026 Exhibition E-Tickets",
      sublabel: "莫內到馬諦斯、藥師少女特典、膽大黨＆排球少年預售一站買齊",
      sublabelEn: "Monet to Matisse, Apothecary Diaries, DAN DA DAN & Haikyu!! presale QR tickets",
      targetUrl: "https://www.klook.com/zh-TW/search/result/?query=%E5%8F%B0%E5%8C%97+%E5%B1%95%E8%A6%BD",
      badge: "特展預售",
      badgeEn: "Exhibition Tickets",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 華山・松菸・信義區板南線飯店比價",
      labelEn: "Trip.com — Taipei Hotels Along MRT Blue Line (Huashan & Xinyi)",
      sublabel: "住忠孝新生或信義區，免轉線 5–10 分鐘直達 6 大展館",
      sublabelEn: "Stay near Zhongxiao Xinsheng or Xinyi — 5–10 min direct MRT to all 6 venues",
      targetUrl: "https://tw.trip.com/hotels/list?city=617",
      badge: "台北住宿",
      badgeEn: "Taipei Hotels",
    },
    {
      merchant: "kkday",
      label: "KKday 台北展覽票券＆北北基好玩卡套票",
      labelEn: "KKday — Taipei Exhibitions & City Pass Bundles",
      sublabel: "搭配交通票券與華山、松菸周邊體驗更划算",
      sublabelEn: "Bundle exhibition visits with Taipei transit passes and local experiences",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%8F%B0%E5%8C%97%E5%B1%95%E8%A6%BD",
    },
    {
      merchant: "airalo",
      label: "Airalo 台灣 5G 旅遊 eSIM",
      labelEn: "Airalo — Taiwan 5G Travel eSIM",
      sublabel: "落地免換卡・即時開啟電子票券與展館導航",
      sublabelEn: "Instant QR activation for e-tickets and Taipei MRT navigation",
      targetUrl: "https://www.airalo.com/taiwan-esim",
      badge: "台灣 eSIM",
      badgeEn: "Taiwan eSIM",
    },
  ],
};

const TRAVEL_TABLE_URLS = {
  "busan-haeundae-capsule-or-beach-train": {
    getyourguide:
      "https://www.getyourguide.com/s/?q=Busan+Haeundae+Blueline+Park",
    tripcom:
      "https://tw.trip.com/things-to-do/list?keyword=%E6%B5%B7%E9%9B%B2%E5%8F%B0%E8%97%8D%E7%B7%9A%E5%85%AC%E5%9C%92",
  },
  "cairns-reef-terminal-stay-dinner": {
    tripcom: "https://tw.trip.com/hotels/list?city=1246",
  },
  "fukuoka-airport-to-hakata": {
    getyourguide: "https://www.getyourguide.com/s/?q=Fukuoka+Japan",
    tripcom:
      "https://tw.trip.com/things-to-do/list?keyword=JR%E4%B9%9D%E5%B7%9E%E5%91%A8%E9%81%8A%E5%88%B8",
  },
  "paris-eiffel-tower-tickets": {
    tripcom:
      "https://tw.trip.com/things-to-do/list?keyword=%E8%89%BE%E8%8F%B2%E7%88%BE%E9%90%B5%E5%A1%94",
  },
  "shanghai-benbang": {
    getyourguide: "https://www.getyourguide.com/s/?q=Shanghai+Food+Tour",
  },
  "shanghai-wukang-walk": {
    getyourguide:
      "https://www.getyourguide.com/s/?q=Shanghai+French+Concession+Walking+Tour",
  },
  "taipei-zoo-penguin-walk": {
    getyourguide: "https://www.getyourguide.com/s/?q=Taipei+Maokong+Gondola",
    tripcom:
      "https://tw.trip.com/things-to-do/list?keyword=%E8%87%BA%E5%8C%97%E5%B8%82%E7%AB%8B%E5%8B%95%E7%89%A9%E5%9C%92",
  },
};

const TABLE_CELL_TO_MERCHANT = {
  klook: "klook",
  "trip.com": "tripcom",
  kkday: "kkday",
  getyourguide: "getyourguide",
  agoda: "agoda",
  airalo: "airalo",
};

export function getTravelMerchantLink(slug, cellText, options) {
  const merchant = TABLE_CELL_TO_MERCHANT[cellText.trim().toLowerCase()];
  if (!merchant) return null;
  if (!shouldRenderSeed(merchant, options)) return null;

  const tableUrl = TRAVEL_TABLE_URLS[slug]?.[merchant];
  const seed = TRAVEL_SEEDS[slug]?.find((item) => item.merchant === merchant);
  const rawTargetUrl =
    tableUrl ?? (seed && "targetUrl" in seed && seed.targetUrl ? seed.targetUrl : undefined);
  if (!rawTargetUrl) return null;
  const targetUrl = localizeAffiliateTargetUrl(rawTargetUrl, options?.locale);

  const subId = `travel_${slug}_table_${merchant}`;
  return {
    merchant,
    merchantLabel: MERCHANT_LABELS[merchant],
    href: resolveMerchantHref(merchant, targetUrl, subId, options),
    subId,
  };
}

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
  "shanghai-first-visit-top-10-sights": [
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      sublabel: "上海自由行直連 Maps、LINE 與 IG",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
    },
    {
      merchant: "klook",
      label: "Klook 外灘浦江遊船＆東方明珠門票",
      sublabel: "初次造訪上海必玩景點電子票免排隊",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E4%B8%8A%E6%B5%B7+%E6%9D%B1%E6%96%B9%E6%98%8E%E7%8F%A0+%E6%B5%A6%E6%B1%9F%E9%81%8A%E8%88%B9",
      badge: "熱門景點",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 外灘／南京東路市中心飯店",
      sublabel: "近地鐵 2 號線與外灘步行圈・支援海外卡",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
      badge: "住宿",
    },
    {
      merchant: "kkday",
      label: "KKday 上海磁浮列車＆機場接送",
      sublabel: "浦東／虹橋機場快速進市區",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%8A%E6%B5%B7%E7%A3%81%E6%B5%AE",
    },
  ],
  "shanghai-qibao-half-day-guide": [
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      sublabel: "搭 9 號線查地圖、找老街小吃不卡頓",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
    },
    {
      merchant: "klook",
      label: "Klook 上海古鎮＆朱家角／七寶半日遊",
      sublabel: "水鄉古鎮導覽與市區交通套票",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E4%B8%8A%E6%B5%B7+%E5%8F%A4%E9%8E%AE",
      badge: "水鄉古鎮",
    },
    {
      merchant: "kkday",
      label: "KKday 上海地鐵交通卡＆江南水鄉一日遊",
      sublabel: "中文訂票・可順遊徐家匯或朱家角",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E4%B8%8A%E6%B5%B7%E5%8F%A4%E9%8E%AE",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 上海徐家匯／閔行周邊飯店",
      sublabel: "地鐵 9 號線直達七寶老街",
      targetUrl: "https://tw.trip.com/hotels/list?city=2",
    },
  ],
  "kaohsiung-bts-food-top-10": [
    {
      merchant: "klook",
      label: "Klook 高雄捷運套票＆高鐵國旅聯票",
      sublabel: "世運主場館演唱會跑攤最省交通費",
      targetUrl:
        "https://www.klook.com/zh-TW/search/result/?query=%E9%AB%98%E9%9B%84%E6%8D%B7%E9%81%8B",
      badge: "高雄交通",
    },
    {
      merchant: "kkday",
      label: "KKday 高雄美食餐券＆駁二／愛河體驗",
      sublabel: "追星順遊必吃美食與景點優惠",
      targetUrl:
        "https://www.kkday.com/zh-tw/product/productlist?keyword=%E9%AB%98%E9%9B%84%E7%BE%8E%E9%A3%9F",
    },
    {
      merchant: "agoda",
      label: "Agoda 高雄捷運紅線／左營巨蛋住宿",
      sublabel: "演唱會散場搭捷運回飯店超方便",
      targetUrl: "https://www.agoda.com/zh-tw/city/kaohsiung-tw.html",
      badge: "住宿",
    },
    {
      merchant: "tripcom",
      label: "Trip.com 高雄飯店即時房價比價",
      sublabel: "左營、巨蛋、美麗島周邊旅宿",
      targetUrl: "https://tw.trip.com/hotels/list?city=619",
    },
  ],
};

const POST_META_BY_SLUG = new Map(
  (editorial.threads ?? []).map((post) => [
    post.slug,
    { city: post.city, region: post.region },
  ]),
);

export function detectPostCity(slug) {
  const meta = POST_META_BY_SLUG.get(slug);
  if (meta?.city === "上海" || slug.startsWith("shanghai-")) return "shanghai";
  if (meta?.region === "中國" || slug.startsWith("china-")) return "china";
  if (meta?.city === "高雄" || slug.startsWith("kaohsiung-")) return "kaohsiung";
  return "taipei";
}

function getCitySeeds(city, compact) {
  if (city === "china") {
    const all = [
      {
        merchant: "airalo",
        label: "Airalo 中國免翻牆 eSIM",
        sublabel: "跨城市旅遊直連 Google Maps、LINE 與 IG",
        targetUrl: "https://www.airalo.com/china-esim",
        badge: "免翻牆 eSIM",
      },
      {
        merchant: "tripcom",
        label: "Trip.com 中國高鐵票＆各大城市飯店",
        sublabel: "支援台灣信用卡與海外護照訂票",
        targetUrl: "https://tw.trip.com/trains/china/",
        badge: "跨城交通",
      },
      {
        merchant: "klook",
        label: "Klook 中國熱門城市景點與交通套票",
        sublabel: "上海、北京、成都、重慶門票與體驗",
        targetUrl: "https://www.klook.com/zh-TW/country/2-china-things-to-do/",
      },
      {
        merchant: "kkday",
        label: "KKday 中國旅遊上網卡＆包車一日遊",
        sublabel: "繁體中文介面・免翻牆方案",
        targetUrl: "https://www.kkday.com/zh-tw/country/china",
      },
    ];
    return compact ? all.slice(0, 3) : all;
  }

  if (city === "shanghai") {
    return [
      {
        merchant: "airalo",
        label: "Airalo 中國免翻牆 eSIM",
        sublabel: "直連 Maps 與社群不卡頓",
        targetUrl: "https://www.airalo.com/china-esim",
        badge: "eSIM",
      },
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
    ];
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
  return [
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
}

export function hasCustomPostAffiliates(slug) {
  return Boolean(POST_SEEDS[slug]?.length);
}

const EXPLORE_CITY_SEEDS = {
  shanghai: [
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      sublabel: "直連地圖、社群與翻譯，免實體卡",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
    },
    {
      merchant: "klook",
      label: "Klook 上海景點門票＆浦江夜遊",
      sublabel: "繁體中文介面・支援海外信用卡與電子憑證",
      targetUrl: "https://www.klook.com/zh-TW/city/shanghai-12/",
      badge: "熱門票券",
    },
    {
      merchant: "kkday",
      label: "KKday 上海機場磁浮、交通卡＆接送",
      sublabel: "浦東／虹橋進市區與上海周邊一日遊",
      targetUrl: "https://www.kkday.com/zh-tw/city/shanghai",
      badge: "交通體驗",
    },
  ],
  taipei: [
    {
      merchant: "klook",
      label: "Klook 台北美食餐券與景點門票",
      sublabel: "101 觀景台、高鐵聯票與名店排隊免等",
      targetUrl: "https://www.klook.com/zh-TW/city/taipei-19/",
      badge: "台北票券",
    },
    {
      merchant: "kkday",
      label: "KKday 台北交通卡＆熱門伴手禮",
      sublabel: "北北基好玩卡、機場捷運與必買伴手禮預訂",
      targetUrl: "https://www.kkday.com/zh-tw/city/taipei",
      badge: "在地體驗",
    },
    {
      merchant: "airalo",
      label: "Airalo 台灣／亞洲多國旅遊 eSIM",
      sublabel: "海外旅客落地即連・查詢捷運與餐廳評價",
      targetUrl: "https://www.airalo.com/taiwan-esim",
      badge: "eSIM",
    },
  ],
  beijing: [
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      sublabel: "故宮、胡同導航與海外社群直連不斷線",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
    },
    {
      merchant: "klook",
      label: "Klook 北京景點導覽＆萬里長城一日遊",
      sublabel: "中文預訂・免現地搶票煩惱",
      targetUrl: "https://www.klook.com/zh-TW/city/beijing-11/",
      badge: "熱門行程",
    },
    {
      merchant: "kkday",
      label: "KKday 北京機場接送＆市區包車體驗",
      sublabel: "海外信用卡直接付款",
      targetUrl: "https://www.kkday.com/zh-tw/city/beijing",
    },
  ],
  shenzhen: [
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      sublabel: "深圳口岸過關即上網，導航查店最安心",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
    },
    {
      merchant: "klook",
      label: "Klook 深圳美食餐券、跨境巴士與景點",
      sublabel: "港深跨境交通與熱門商圈票券",
      targetUrl: "https://www.klook.com/zh-TW/city/shenzhen-32/",
      badge: "熱門票券",
    },
    {
      merchant: "kkday",
      label: "KKday 深圳一日遊與中港跨境交通",
      sublabel: "支援繁體中文介面與電子憑證",
      targetUrl: "https://www.kkday.com/zh-tw/city/shenzhen",
    },
  ],
  chengdu: [
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      sublabel: "成都吃鍋、看熊貓全程順暢上網",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
    },
    {
      merchant: "klook",
      label: "Klook 成都熊貓基地、九寨溝＆變臉門票",
      sublabel: "繁體中文訂票・電子憑證快速入場",
      targetUrl: "https://www.klook.com/zh-TW/city/chengdu-31/",
      badge: "熱門票券",
    },
    {
      merchant: "kkday",
      label: "KKday 成都包車、都江堰與川劇體驗",
      sublabel: "輕鬆串連周邊古鎮與美食街區",
      targetUrl: "https://www.kkday.com/zh-tw/city/chengdu",
    },
  ],
  guangzhou: [
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆 eSIM",
      sublabel: "廣州飲茶、逛珠江新城直連地圖與社群",
      targetUrl: "https://www.airalo.com/china-esim",
      badge: "免翻牆 eSIM",
    },
    {
      merchant: "klook",
      label: "Klook 廣州塔、珠江夜遊＆長隆樂園門票",
      sublabel: "繁體中文預訂・支援海外信用卡電子憑證",
      targetUrl: "https://www.klook.com/zh-TW/city/guangzhou-15/",
      badge: "熱門票券",
    },
    {
      merchant: "kkday",
      label: "KKday 廣州機場接送、市區包車＆順德美食一日遊",
      sublabel: "輕鬆安排粵菜與珠三角跨境交通",
      targetUrl: "https://www.kkday.com/zh-tw/city/guangzhou",
    },
  ],
  taiwan: [
    {
      merchant: "klook",
      label: "Klook 台灣高鐵聯票、美食餐券與景點門票",
      sublabel: "台北、台南、宜蘭、基隆、桃園與高雄電子票即時預訂",
      targetUrl: "https://www.klook.com/zh-TW/country/1-taiwan-things-to-do/",
      badge: "台灣票券",
    },
    {
      merchant: "kkday",
      label: "KKday 台灣交通票券、包車與伴手禮",
      sublabel: "高鐵假期、在地美食體驗與名產預訂",
      targetUrl: "https://www.kkday.com/zh-tw/country/taiwan",
      badge: "在地體驗",
    },
    {
      merchant: "airalo",
      label: "Airalo 台灣旅遊 eSIM 行動上網",
      sublabel: "海外旅客落地即連・導航查口碑不斷線",
      targetUrl: "https://www.airalo.com/taiwan-esim",
      badge: "eSIM",
    },
  ],
  all: [
    {
      merchant: "airalo",
      label: "Airalo 中國免翻牆／亞洲多國 eSIM",
      sublabel: "台北、上海跨城旅行落地直連地圖與社群",
      targetUrl: "https://www.airalo.com/asia-esim",
      badge: "免翻牆 eSIM",
    },
    {
      merchant: "klook",
      label: "Klook 台北・上海熱門景點與美食餐券",
      sublabel: "繁體中文預訂・免現場排隊購票",
      targetUrl: "https://www.klook.com/zh-TW/",
      badge: "精選票券",
    },
    {
      merchant: "kkday",
      label: "KKday 機場接送、交通卡＆在地體驗",
      sublabel: "海外刷卡友善・快速安排市區交通",
      targetUrl: "https://www.kkday.com/zh-tw",
      badge: "交通體驗",
    },
  ],
};

export function getActiveMerchants() {
  return Object.keys(TRAVELPAYOUTS_PROGRAMS).filter(
    (merchant) => TRAVELPAYOUTS_PROGRAMS[merchant].active,
  );
}

const TAIWAN_EXPLORE_CITIES = new Set([
  "tainan",
  "keelung",
  "yilan",
  "taoyuan",
  "kaohsiung",
  "taichung",
  "hsinchu",
]);

export function getExploreAffiliatesForCity(city, options) {
  const key = String(city ?? "all").toLowerCase();
  const resolvedSeeds =
    EXPLORE_CITY_SEEDS[key] ??
    (TAIWAN_EXPLORE_CITIES.has(key) ? EXPLORE_CITY_SEEDS.taiwan : EXPLORE_CITY_SEEDS.all);
  const seeds = resolvedSeeds.filter(
    (seed) => TRAVELPAYOUTS_PROGRAMS[seed.merchant].active,
  );
  return materialize("explore", key || "all", seeds, options);
}

export function getAffiliatesForPage(surface, slug, options) {
  if (surface === "explore") {
    return getExploreAffiliatesForCity(slug, options);
  }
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
