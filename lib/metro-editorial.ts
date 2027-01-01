import type { FoodShop, FoodStation } from "./metro";
import { findSocialPlaceForMetroShop } from "./social-places";
import {
  TAIPEI_LINE_BY_CODE,
  formatTaipeiStationCode,
  getLineStations,
  getRelatedStationSlugs,
  getStationLines,
  taipeiLineHubPath,
  type TaipeiLine,
  type TaipeiLineCode,
  type TaipeiNetworkStation,
} from "./metro-lines-network.mjs";
import {
  compactExitWalk,
  compactHours,
  compactPrice,
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  guideDescription,
  guideHeadingEn,
  guideStationName,
  guideUpdatedAt,
  sanitizeDishForDescription,
  shopAnchor,
  shopPhoto,
  stationNameEn,
} from "./metro-guide.mjs";

const TOURIST_HUB_SLUGS = new Set([
  "taipei-101-world-trade-center",
  "dongmen",
  "ximen",
  "longshan-temple",
  "shilin",
  "tamsui",
  "taipei-main-station",
  "xiangshan",
  "raohe-songshan",
  "zhongshan",
  "beimen",
  "jiantan",
  "beitou",
  "banqiao",
]);

export function isTouristHub(station: FoodStation): boolean {
  return station.city === "shanghai" || TOURIST_HUB_SLUGS.has(station.slug);
}

export type StationLineBadge = {
  code: string;
  slug?: string;
  hubPath?: string;
  name: string;
  nameEn: string;
  shortName: string;
  shortNameEn: string;
  color: string;
  textColor: string;
};

const SHANGHAI_LINE_COLORS: Record<string, { color: string; textColor: string }> = {
  "1": { color: "#e4002b", textColor: "#ffffff" },
  "2": { color: "#8cc220", textColor: "#141414" },
  "7": { color: "#f37021", textColor: "#ffffff" },
  "8": { color: "#009edb", textColor: "#ffffff" },
  "9": { color: "#7cc8e8", textColor: "#141414" },
  "10": { color: "#b19cd9", textColor: "#141414" },
  "11": { color: "#800020", textColor: "#ffffff" },
  "12": { color: "#007a60", textColor: "#ffffff" },
  "13": { color: "#ec9bad", textColor: "#141414" },
  "14": { color: "#827a04", textColor: "#ffffff" },
};

export function stationLineBadges(station: FoodStation): StationLineBadge[] {
  if (station.city === "shanghai") {
    return (station.metro_lines ?? []).map((code) => {
      const palette = SHANGHAI_LINE_COLORS[code] ?? { color: "#5c6470", textColor: "#ffffff" };
      return {
        code,
        name: `上海 ${code} 號線`,
        nameEn: `Shanghai Line ${code}`,
        shortName: `${code}號線`,
        shortNameEn: `Line ${code}`,
        color: palette.color,
        textColor: palette.textColor,
      };
    });
  }
  const networkCodes = getStationLines(station.slug);
  const codes = networkCodes.length > 0
    ? networkCodes
    : ((station.metro_lines ?? []).filter((c): c is TaipeiLineCode => c in TAIPEI_LINE_BY_CODE));
  return codes.map((code) => {
    const info = TAIPEI_LINE_BY_CODE[code];
    return {
      code: info.code,
      slug: info.slug,
      hubPath: taipeiLineHubPath(info.code) ?? undefined,
      name: info.name,
      nameEn: info.nameEn,
      shortName: info.shortName,
      shortNameEn: info.shortNameEn,
      color: info.color,
      textColor: info.textColor,
    };
  });
}

/**
 * Deterministic MRT-network related stations (5–6 adjacent/transfer stations, ZERO map coordinate dependency).
 */
export function relatedStations(
  station: FoodStation,
  stations: FoodStation[],
  limit = 6,
): FoodStation[] {
  const sameCity = stations.filter((other) => other.city === station.city && other.slug !== station.slug);
  const bySlug = new Map(sameCity.map((other) => [other.slug, other]));

  if (station.city === "taipei") {
    const slugs = getRelatedStationSlugs(station.slug, bySlug.keys(), limit);
    return slugs
      .map((slug) => bySlug.get(slug))
      .filter((item): item is FoodStation => Boolean(item));
  }

  // Shanghai: prioritize shared metro_lines, then deterministic station order.
  const ownLines = new Set(station.metro_lines ?? []);
  const shared = sameCity
    .filter((other) => (other.metro_lines ?? []).some((line) => ownLines.has(line)))
    .sort((a, b) => a.n - b.n);
  const sharedSlugs = new Set(shared.map((item) => item.slug));
  const rest = sameCity
    .filter((other) => !sharedSlugs.has(other.slug))
    .sort((a, b) => a.n - b.n);
  return [...shared, ...rest].slice(0, limit);
}

const choices: Record<string, { intro: string; meals?: string[]; scenes?: string[] }> = {
  xiaojudan: { intro: "冷天出站想喝熱湯，可以先看藥燉排骨。想吃得飽一點，選牛肉麵。人多、想分著吃，再看羊肉鍋。", scenes: ["聚餐"] },
  "raohe-songshan": { intro: "從松山站 5 號出口進饒河夜市。想吃鹹的先挑蛋餅或腸粉，最後再用冰火菠蘿收尾。", meals: ["晚餐"], scenes: ["小吃"] },
  shuanglian: { intro: "雙連站必吃分清 1 號與 2 號出口就能一路順走不回頭：1 號出口右手邊早上先吃雙連蚵仔麵線，步行 3 分鐘到阿田麵與雙連圓仔湯；2 號出口走 1 分鐘買滋奶谷菓子燒，下午再沿赤峰街去貨室甜品吃麵茶刨冰。", meals: ["早餐", "午餐", "下午茶"], scenes: ["一人餐", "銅板小吃", "甜點"] },
  dongmen: { intro: "在永康街先決定要坐下吃一餐，還是拿著走。牛肉麵適合當正餐，天津蔥抓餅只做外帶，想吃冰再留時間給思慕昔。", meals: ["午餐", "下午茶", "晚餐"], scenes: ["小吃", "甜點"] },
  houshanpi: { intro: "早上先看永吉涼麵，午餐想吃熱的可挑珍好鍋貼。鍋貼店下午有空檔，趕時間時先對一下營業時段。", meals: ["早餐", "午餐"], scenes: ["一人餐", "銅板小吃"] },
  shilin: { intro: "從士林捷運站 2 號出口走 1 分鐘就能先吃双胞胎手工蛋餅，傍晚沿 2 號出口往小東街、大南路續吃鍾家原上海生煎包與好朋友涼麵；1 號出口則串起美德街晴光紅豆餅與營業到午夜的海友十全排骨。", meals: ["早餐", "晚餐", "宵夜"], scenes: ["一人餐", "銅板小吃"] },
  gongguan: { intro: "手上只想拿一份小吃，選割包或豬血糕。要吃一頓飯就看滑蛋牛肉燴飯；想去 17 食堂，記得排在平日。", meals: ["午餐", "晚餐"], scenes: ["小吃"] },
  "nanjing-fuxing": { intro: "上班日午餐先看海南雞飯，週末則要避開。過了正餐時間想吃麵，可看筆記標為 24 小時的福德涼麵，也別忘了週二休。", meals: ["午餐", "晚餐", "宵夜"], scenes: ["小吃"] },
  "zhongxiao-fuxing": { intro: "韭菜盒和涼麵適合想簡單吃一份的時候。想點熱食就看木須炒麵或鍋貼，木須麵配合午晚兩段營業時間再出發。", meals: ["午餐", "晚餐"], scenes: ["小吃"] },
  ximen: { intro: "西門站 6 號出口出來步行 2–5 分鐘內就能吃遍 5 家老店：先從 2–3 分鐘距離的阿宗麵線與成都楊桃冰開始，再走到 3–5 分鐘內的天天利滷肉飯加蛋、鴨肉扁鵝肉米粉與老天祿滷味，價格 NT$50 起一次整理。", meals: ["午餐", "下午茶", "晚餐"], scenes: ["小吃", "甜點"] },
  daan: { intro: "早上用燒餅油條或酥皮蛋餅開場，午餐再挑豬腳麵或切仔麵配黑白切。想分著吃，清單還有脆皮雞半隻。", meals: ["早餐", "午餐"], scenes: ["小吃", "聚餐"] },
  guting: { intro: "從紫米飯糰、炸醬麵到臭豆腐，適合各自挑一份。想和朋友坐下吃一頓，把酸菜白肉鍋留給那餐。", meals: ["早餐"], scenes: ["小吃", "聚餐"] },
  zhongshan: { intro: "身邊有人想吃酸辣粉或螺螄粉，就從這兩碗比較。想吃湯或一份米飯，清單裡還有魷魚羹和排骨飯。" },
  daqiaotou: { intro: "早一點到大橋頭，先吃油飯或米糕。想吃熱湯就看排骨湯和鮮肉湯圓，還有一站能用綜合麻糬收尾。", meals: ["早餐", "下午茶"], scenes: ["小吃", "甜點"] },
  "chiang-kai-shek-memorial-hall": { intro: "早上先挑鹹豆漿，想吃正餐可看番茄牛肉麵。另一種排法是先買胡椒餅，再找一碗羊肉湯。", meals: ["早餐"], scenes: ["小吃"] },
  "taipei-city-hall": { intro: "想喝湯可以挑蛤蠣米粉湯，想吃麵有濃味烏龍和皮蛋乾麵。若吃飯比吃麵方便，清單還有魯肉飯。", meals: ["午餐"], scenes: ["小吃"] },
  nangang: { intro: "等車前想吃麵，可先比較牛腩麵和涼麵。要換口味，這站也有煙燻牛胸漢堡和巨無霸水餃。" },
  "taipei-101-world-trade-center": { intro: "不想只吃百貨美食街或排鼎泰豐，從台北 101／世貿站 2 號出口步行 5–7 分鐘往吳興街與南村一帶走，就能找到在地人常吃的雞肉飯、米糕、煲仔飯、炒麵與紅油皮蛋麵。", meals: ["午餐"] },
  "taipei-main-station": { intro: "台北車站地下街出口多，出發前先對照出口就不用繞路：Z6 出口走開封街不到 5 分鐘吃劉山東紅燒牛肉麵，M8 出口出來直接買飯糰霸，地下街出口步行 2 分鐘是伊藤屋厚切豬排飯，站前懷寧街與公園路步行 5 分鐘內還有老台客食麵與北北車魯肉飯。", meals: ["早餐", "午餐", "晚餐"], scenes: ["一人餐", "小吃"] },
  "longshan-temple": { intro: "到艋舺想吃傳統小吃，可挑滷肉飯、刈包配四神湯，或炸紅燒肉配肉粥。最後再看包起司的燒麻糬。", scenes: ["小吃", "甜點"] },
  "sun-yat-sen-memorial-hall": { intro: "想幾個人分食可以先看比薩或串燒。各吃一份的話，清燉牛肉麵、宜賓燃麵和鰻重是三種方向。", scenes: ["聚餐"] },
  xiangshan: { intro: "象山站 2 號出口步行約 3 分鐘先到信義路五段 150 巷 14 弄，吃実正拉麵（週一二休）或紐澳良小廚；往象山步道口與松仁路莊敬路口走，可順接老邱原汁牛肉麵（$155）、早上限定周家四川涼麵（$50，至 14:00）與象山韭菜盒子（$40，週二休）。", meals: ["早餐", "午餐", "晚餐"], scenes: ["一人餐", "小吃", "聚餐"] },
  tamsui: { intro: "老街上想吃阿給配魚丸湯，清單有兩家可比較。想換一頓正餐，再看帶骨豬排飯或餛飩湯配烤雞腿。", scenes: ["小吃"] },
  "shanghai-yuyuan": { intro: "逛完豫園，想簡單吃就挑鮮肉小籠或紅湯麵，飯後還有黑芝麻湯團。多人一起點菜時，可以先看八寶鴨或河蝦仁。", scenes: ["小吃", "甜點", "聚餐"] },
  "shanghai-jingan-temple": { intro: "如果只留一頓麵，先在鱔絲拌麵、醬爆豬肝麵和蔥油拌麵裡選。想吃點心就找鍋貼或蟹黃湯包。", scenes: ["小吃"] },
  "shanghai-south-huangpi-road": { intro: "逛黃陂南路時想吃小份，可以挑麻醬麵或牛肉煎包。想點菜再看糟雞與麻婆豆腐，另留一站買鮮肉月餅。", scenes: ["小吃", "聚餐"] },
  "shanghai-jiaotong-university": { intro: "想簡單吃麵就挑蔥油拌麵。幾個人同行，再看蟹粉炒粉皮、菌菇紅燒肉或松鼠鱸魚。", scenes: ["聚餐"] },
  "shanghai-dapuqiao": { intro: "走田子坊後想吃蟹粉，可以先決定要麵還是飯。要坐下分菜，再看紅燒肉、清蒸鱸魚或犛牛肉火鍋。", scenes: ["聚餐"] },
  "shanghai-nanjing-west-road": { intro: "想吃一份飯，先看本幫蔥油鰻魚釜飯。多人用餐可從乾燒明蝦、梅菜紅燒肉與白水魚挑幾道。", scenes: ["聚餐"] },
  "shanghai-lujiazui": { intro: "一桌人想吃不同地方的口味，可以從淮揚乾絲、脆皮乳鴨或徽州臭鱖魚開始選。想點本幫菜，還有紅燒肉滷蛋。", scenes: ["聚餐"] },
  "shanghai-xujiahui": { intro: "想吃簡單一點可以挑黃魚小餛飩。人多一起點菜，再看本幫紅燒肉、川味麻婆豆腐和廣式生啫。", scenes: ["聚餐"] },
};

export function stationEditorial(station: FoodStation) {
  return choices[station.slug] ?? { intro: guideDescription(station) };
}

export type StationExitGuideMeta = {
  headingZh: string;
  headingEn: string;
  leadZh: string;
  exitNotes?: Readonly<Record<string, string>>;
};

export const STATION_EXIT_GUIDE_META: Readonly<Record<string, StationExitGuideMeta>> = {
  ximen: {
    headingZh: "西門站 6 號出口步行 5 分鐘內必吃地圖",
    headingEn: "Ximen Exit 6 — 5-Minute Walk Food Route",
    leadZh: "全部 5 家老店都在 6 號出口步行 2–5 分鐘內，依距離由近到遠排好，不用在西門町徒步區來回繞。",
    exitNotes: {
      "exit-6": "出 6 號出口 2–3 分鐘先到阿宗麵線、成都楊桃冰；往漢中街、武昌街與中華路走 3–5 分鐘接天天利、鴨肉扁與老天祿。",
    },
  },
  xiangshan: {
    headingZh: "象山站 2 號出口與松仁路步行美食路線",
    headingEn: "Xiangshan Exit 2 & Songren Rd Walking Food Route",
    leadZh: "依 2 號出口與周邊步行區分組整理，爬完象山或平日午休不用繞遠路；留意実正拉麵週一二休、韭菜盒子週二休、涼麵只賣到 14:00。",
    exitNotes: {
      "exit-2": "出 2 號出口步行約 3 分鐘進信義路五段 150 巷 14 弄先吃実正拉麵（雞豚白湯，週一二休）；同巷 16 號的紐澳良小廚列於下方周邊步行區。",
      "exit-nearby": "含同巷 14 弄的紐澳良小廚，以及象山步道口與松仁路 217–219 號的老邱原汁牛肉麵（$155）、周家四川涼麵（06:30–14:00）與象山韭菜盒子（週二休）。",
    },
  },
  shilin: {
    headingZh: "士林捷運站 2 號、1 號出口分區步行路線",
    headingEn: "Shilin MRT Exit 2 & Exit 1 Walking Routes",
    leadZh: "早起先走 2 號出口吃手工蛋餅，下午點心與宵夜再視路線切換 1 號出口美德街與大東路。",
    exitNotes: {
      "exit-2": "早餐線＋傍晚夜市線：出站 1 分鐘先吃双胞胎手工蛋餅（06:30–13:00），下午 15:00 後往小東街、大南路步行約 7 分鐘吃生煎包與涼麵。",
      "exit-1": "點心＋宵夜線：步行 3 分鐘到美德街買晴光紅豆餅，傍晚到午夜 00:00 前步行 5–7 分鐘到大東路喝海友十全排骨。",
    },
  },
  shuanglian: {
    headingZh: "雙連站 1 號、2 號出口必吃清單與散步動線",
    headingEn: "Shuanglian MRT Exit 1 & Exit 2 Food Map",
    leadZh: "1 號出口集中早餐麵線、赤峰街平日老麵與燒麻糬，2 號出口 1 分鐘就是紅豆餅，先看公休日再出門最省時。",
    exitNotes: {
      "exit-1": "出站右手邊即達雙連蚵仔麵線（07:30 起），往民生西路與赤峰街步行約 3 分鐘串起阿田麵（平日限定）與雙連圓仔湯。",
      "exit-2": "步行約 1 分鐘到萬全街買滋奶谷菓子燒（週日休），適合當散步點心。",
      "exit-nearby": "從雙連站步行約 4 分鐘進赤峰街巷弄吃貨室甜品麵茶刨冰，適合排在午餐後。",
    },
  },
  "taipei-main-station": {
    headingZh: "台北車站依出口分類美食地圖（不用在地下街繞路）",
    headingEn: "Taipei Main Station Food Map by Exit",
    leadZh: "把開封街（Z6）、許昌街（M8）、懷寧街與公園路依出口分組，搭高鐵、台鐵或轉乘捷運都能直接對準最近出口出站。",
    exitNotes: {
      "exit-z6": "站前地下街 Z6 出口往開封街一段走不到 5 分鐘，08:00 起就能吃劉山東紅燒牛肉麵（週日休）。",
      "exit-m8": "M8 出口出站就是許昌街飯糰霸，06:00 開賣，趕早班車拿著走最順路。",
      "exit-underground": "地下街出口步行約 2 分鐘到懷寧街伊藤屋吃厚切豬排飯（平日午晚兩段營業，週末休）。",
      "exit-nearby": "站前南側懷寧街與公園路步行約 5 分鐘，老台客食麵與北北車魯肉飯全天好接正餐。",
    },
  },
};

export function stationExitGuide(station: FoodStation): StationExitGuideMeta | null {
  return Object.hasOwn(STATION_EXIT_GUIDE_META, station.slug)
    ? STATION_EXIT_GUIDE_META[station.slug]
    : null;
}

const FALLBACK_EN_DISHES: Record<string, string> = {
  nangang: "Braised Beef Brisket Noodles · Smoked Brisket Burger · Giant Dumplings",
  "taipei-101-world-trade-center": "Stir-Fried Noodles · Chili Oil Century Egg Noodles · Poached Chicken Rice",
  "taipei-main-station": "Braised Beef Noodles · Stuffed Rice Ball · Thick-Cut Pork Katsu Rice",
  xiangshan: "Chicken-Pork Paitan Ramen · Fried Chicken & Waffles · Sichuan Cold Noodles",
  "taipei-zoo": "Panda Theme Pasta & Coffee · Zoo Park Snacks & Drinks",
};

const SHANGHAI_EN_INTROS: Record<string, string> = {
  "shanghai-yuyuan": "After Yuyuan Garden, grab pork xiaolongbao, red-braised noodles, or sesame tangyuan — or share Eight-Treasure Duck and river shrimp with a group.",
  "shanghai-jingan-temple": "For a quick noodle stop, choose eel noodles, stir-fried pork liver noodles, or scallion oil noodles; for snacks, go for pan-fried dumplings or crab roe soup buns.",
  "shanghai-south-huangpi-road": "Keep it light around South Huangpi Rd with sesame noodles or pan-fried beef buns, or sit down for drunken chicken and mapo tofu plus fresh pork mooncakes.",
  "shanghai-jiaotong-university": "Grab classic scallion oil noodles solo, or share crab roe rice sheets, braised pork belly with mushrooms, and squirrel-shaped mandarin fish.",
  "shanghai-dapuqiao": "After Tianzifang, start with crab roe noodles or rice — or gather around a table for braised pork belly, steamed sea bass, or yak beef hotpot.",
  "shanghai-nanjing-west-road": "Try scallion oil eel claypot rice for one, or share braised prawns, braised pork belly with preserved greens, and steamed white fish.",
  "shanghai-lujiazui": "Mix regional flavors for a group — Huaiyang shredded tofu, crispy roast duck, Anhui mandarin fish, or classic Shanghainese braised pork belly.",
  "shanghai-xujiahui": "Stop in for yellow croaker wontons solo, or share Shanghainese braised pork, Sichuan mapo tofu, and Cantonese claypot dishes.",
};

const TAIPEI_EN_INTROS: Record<string, string> = {
  ximen: "Step out of Ximen MRT Exit 6 and hit five heritage Taipei institutions within a 2–5 minute walk: Ah-Chung rice vermicelli, Tian Tian Li braised pork rice with runny egg, Ya Rou Bian smoked goose, Lao Tian Lu braised snacks, and Chengdu starfruit ice.",
  shilin: "Start just 1 minute from Shilin MRT Exit 2 with handmade egg crepes, grab red bean cakes near Exit 1, and circle back after dusk for herbal pork rib soup, pan-fried buns, or cold noodles.",
  "taipei-101-world-trade-center": "Skip the mall food court and Din Tai Fung lines: walk 5–7 minutes from Taipei 101 / World Trade Center Exit 2 toward Wuxing Street for local stir-fried noodles, chili century-egg noodles, poached chicken rice, and claypot rice.",
  "raohe-songshan": "Enter Raohe Street Night Market from Songshan MRT Exit 5 for street snacks, savory crepes, and crispy pineapple buns, with Keelung River Park one minute away if you want a place to sit and eat.",
  shuanglian: "Walk out of Shuanglian MRT Exit 1 for morning oyster vermicelli and Chifeng Street weekday noodles, or visit in the afternoon for hot sesame mochi and roasted-flour shaved ice.",
};

export function stationIntroEn(station: FoodStation): string {
  return SHANGHAI_EN_INTROS[station.slug] ?? TAIPEI_EN_INTROS[station.slug] ?? "";
}

export function topDishesLabel(station: FoodStation): string {
  return station.shops
    .map((shop) => sanitizeDishForDescription(shop.dish) || shop.name?.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(" · ");
}

export function extraSearchTerms(station: FoodStation, preview: string): string {
  const seen = new Set(preview.split(" · ").filter(Boolean));
  const terms: string[] = [];
  for (const shop of station.shops) {
    for (const candidate of [sanitizeDishForDescription(shop.dish), shop.dish?.trim(), shop.name?.trim()]) {
      if (candidate && !seen.has(candidate)) {
        seen.add(candidate);
        terms.push(candidate);
      }
    }
  }
  return terms.join(" ");
}

export function topDishesEn(station: FoodStation): string {
  const seen = new Set<string>();
  const dishes: string[] = [];
  for (const shop of station.shops) {
    const matched = findSocialPlaceForMetroShop(station.city, {
      name: shop.name,
      address: shop.address,
    });
    const firstDish = matched?.unbiased_consensus?.must_order?.[0]?.en?.trim();
    if (firstDish && !seen.has(firstDish.toLowerCase())) {
      seen.add(firstDish.toLowerCase());
      dishes.push(firstDish);
      if (dishes.length >= 3) break;
    }
  }
  if (dishes.length > 0) return dishes.join(" · ");
  return FALLBACK_EN_DISHES[station.slug] ?? "";
}

export const stationComparisonHeaders = ["店家", "招牌必點", "參考價", "出口步行", "營業速覽"];

export function stationComparison(station: FoodStation) {
  return station.shops.map((shop, index) => {
    const dish = sanitizeDishForDescription(shop.dish) || shop.dish?.trim() || "—";
    const price = compactPrice(shop.price) || (station.city === "shanghai" ? "—" : "待確認");
    const exitWalk = compactExitWalk(shop.exit_walk) || "—";
    const hours = compactHours(shop.hours) || "—";
    return {
      name: shop.name ?? "店家",
      anchor: shopAnchor(shop, index),
      cells: [dish, price, exitWalk, hours],
    };
  });
}

export const shuanglianTips: Record<string, { tag: string; note: string; source?: string }> = {
  atian: { tag: "平日午餐 · 15:00 前", note: "想簡單吃一碗，就點陽春麵加滷蛋。赤峰商圈列的營業時間是平日 10:00–15:00，週末不排這家。", source: "https://chifeng.org.tw/阿田麵/" },
  oyster: { tag: "早餐 · 週日休", note: "早上到雙連想吃熱食，1 號出口右手邊就有麵線。筆記記錄 07:30 開門、週日休，清早或假日去前先確認。" },
  zinaigu: { tag: "2 號出口 · 週六可排", note: "從 2 號出口走約一分鐘，適合想加一個紅豆餅時順路停留。這份價格是五入外送價，若只買一個，以門市標價為準。" },
  yuanzai: { tag: "週二到週日 · 燒麻糬", note: "想吃熱的甜點就選燒麻糬。店家每週一公休，逢國定假日正常營業，特殊節日另看公告。", source: "https://www.sweetriceball.tw/" },
  huoshi: { tag: "下午甜點 · 赤峰街", note: "想吃冰可以把這站排在午餐後，先從麵茶牛乳雙拼看起。原筆記引用的週末時段較早開門，去之前仍要確認當日時間。" },
};

const shuanglianChoices: Record<string, { meal: string; weekend: string }> = {
  atian: { meal: "平日午餐", weekend: "六、日公休" },
  oyster: { meal: "早餐、午餐", weekend: "六開／日休（2025-10 影片）" },
  zinaigu: { meal: "點心", weekend: "六開／日休（地圖時段）" },
  yuanzai: { meal: "下午茶、晚間甜點", weekend: "六、日 11:00–21:00（店家公告）" },
  huoshi: { meal: "下午茶、晚間甜點", weekend: "六、日 12:30–21:30（2026-07 報導）" },
};

export const shuanglianComparisonHeaders = ["店家", "推薦菜", "時段", "參考價", "週末", "出口／步行"];
export function shuanglianComparison(station: FoodStation) {
  return station.shops.map((shop, index) => {
    const choice = shop.key ? shuanglianChoices[shop.key] : undefined;
    return {
      name: shop.name ?? "店家",
      anchor: shopAnchor(shop, index),
      cells: [
        shop.key === "oyster" ? "蚵仔麵線" : shop.dish ?? "—",
        choice?.meal ?? "—",
        shop.price ?? "—",
        choice?.weekend ?? "—",
        compactExitWalk(shop.exit_walk) || "—",
      ],
    };
  });
}

export const shuanglianFaq = [
  {
    question: "雙連站早上可以吃什麼？",
    answer: "1 號出口旁的雙連蚵仔麵線，2025 年 10 月影片記錄為 07:30 開門。赤峰商圈列阿田麵平日 10:00 開門，週六的滋奶谷菓子燒則可參考地圖上的 09:00。清早出發前請再確認。",
  },
  {
    question: "週末去雙連站，哪些店有開？",
    answer: "阿田麵週六、日公休。雙連蚵仔麵線和滋奶谷菓子燒的筆記是週六開、週日休。週日下午可看雙連圓仔湯與貨室甜品，前者依店家公告，後者參考 2026 年 7 月報導。",
  },
  {
    question: "雙連站半日美食路線怎麼排？",
    answer: "平日中午從 1 號出口走到阿田麵，再沿赤峰街去貨室甜品。週六早上可以從 1 號出口的麵線出發，走到 2 號出口附近買紅豆餅。星期天下午可從民生西路的雙連圓仔湯走到赤峰街吃冰。",
  },
];

function extractNumericPrice(raw?: string | null): number | null {
  if (!raw) return null;
  const match = raw.match(/(?:NT\$|\$|¥|￥|RMB\s*)\s*([0-9][0-9,]{0,4}(?:\.[0-9]+)?)|([0-9][0-9,]{0,4}(?:\.[0-9]+)?)\s*(?:元|塊)/iu);
  if (!match) return null;
  const n = Number((match[1] || match[2] || "").replace(/,/g, ""));
  return Number.isFinite(n) && n >= 1 && n <= 10000 ? n : null;
}

/**
 * Generates 2–3 strictly factual, non-fabricated Q&As from real station shop fields
 * so visible FAQ content and FAQPage JSON-LD match 1:1 on EVERY station page.
 */
export function stationFaq(station: FoodStation): { question: string; answer: string }[] {
  if (station.slug === "shuanglian") return shuanglianFaq;
  const stationName = guideStationName(station);
  const shops = station.shops ?? [];
  if (shops.length === 0) return [];

  const faqs: { question: string; answer: string }[] = [];

  // Q1: Exits (only from real exit_walk data)
  const { label: exitLabel } = extractStationExits(station, 3);
  const shopsWithExit = shops
    .map((s) => ({ name: s.name?.trim(), exit: compactExitWalk(s.exit_walk) }))
    .filter((s): s is { name: string; exit: string } => Boolean(s.name && s.exit));
  if (exitLabel && shopsWithExit.length > 0) {
    const sample = shopsWithExit.slice(0, 3).map((s) => `${s.name}（${s.exit}）`).join("、");
    faqs.push({
      question: station.city === "shanghai"
        ? `${stationName}哪個地鐵出口附近美食最多？`
        : `${stationName}幾號出口美食最多？`,
      answer: `本頁收錄的 ${shops.length} 家店主要集中在 ${exitLabel} 周邊，包含${sample}。實際入口與步行距離可參考上方速查表與各店地圖連結。`,
    });
  }

  // Q2: Price range (only from real numeric prices)
  const priceRange = extractPriceRange(station);
  const pricedShops = shops
    .map((s) => ({
      name: s.name?.trim(),
      dish: sanitizeDishForDescription(s.dish) || s.dish?.trim() || "",
      priceText: compactPrice(s.price),
      value: extractNumericPrice(s.price),
    }))
    .filter((s): s is { name: string; dish: string; priceText: string; value: number } => Boolean(s.name && s.value !== null))
    .sort((a, b) => a.value - b.value);

  if (priceRange.min !== null && pricedShops.length > 0) {
    const picks = pricedShops.slice(0, 2).map((s) =>
      s.dish ? `${s.name}的${s.dish}（${s.priceText}）` : `${s.name}（${s.priceText}）`,
    ).join("、");
    const currencyNote = station.city === "shanghai" ? "人民幣" : "新台幣";
    faqs.push({
      question: station.city === "shanghai"
        ? `${stationName}周邊餐廳價位大概多少？`
        : `${stationName}附近有平價美食或銅板小吃嗎？`,
      answer: `本頁有標示參考價格（${currencyNote}）的品項${priceRange.rangeLabel}，例如${picks}。歷史食記與外送價僅供參考，店內最新售價以現場菜單為準。`,
    });
  }

  // Q3: Closed days / hours notes or signature dishes
  const shopsWithClosedDay = shops
    .map((s) => ({ name: s.name?.trim(), hours: compactHours(s.hours) }))
    .filter((s): s is { name: string; hours: string } => Boolean(s.name && s.hours && /休|公休|歇業|外帶|訂位/.test(s.hours)));

  if (shopsWithClosedDay.length > 0) {
    const notes = shopsWithClosedDay.slice(0, 3).map((s) => `${s.name}（${s.hours}）`).join("、");
    faqs.push({
      question: `去${stationName}吃美食出發前需要注意什麼？`,
      answer: `部分店家有固定公休日或特殊營業時段，例如${notes}。本頁資料依公開來源整理，營業時間與菜單可能調整，出發前建議先點各店地圖連結確認當日狀態。`,
    });
  } else {
    const topPicks = shops
      .map((s) => {
        const dish = sanitizeDishForDescription(s.dish) || s.dish?.trim();
        return s.name && dish ? `${s.name}（${dish}）` : s.name;
      })
      .filter(Boolean)
      .slice(0, 3)
      .join("、");
    if (topPicks) {
      faqs.push({
        question: `${stationName}附近有哪些推薦必吃餐點？`,
        answer: `本頁共收錄 ${shops.length} 家${stationName}周邊店家，包含${topPicks}。營業時間與參考價格可能隨時調整，出發前請透過各店地圖連結確認當日營業狀態。`,
      });
    }
  }

  return faqs;
}

export const shuanglianPlans = [
  { when: "平日午餐", parts: ["從 1 號出口走去", { name: "阿田麵", anchor: "shop-atian" }, "，15:00 前到。吃完再沿赤峰街走到", { name: "貨室甜品", anchor: "shop-huoshi" }, "。"] },
  { when: "週六早上", parts: ["先在 1 號出口旁吃", { name: "蚵仔麵線", anchor: "shop-oyster" }, "。想加一站甜點，再走到 2 號出口附近買", { name: "紅豆餅", anchor: "shop-zinaigu" }, "。"] },
  { when: "週日下午", parts: ["想吃熱甜點選", { name: "雙連圓仔湯", anchor: "shop-yuanzai" }, "，想吃冰就去", { name: "貨室甜品", anchor: "shop-huoshi" }, "。"] },
];

export function stationRelatedLabel(station: FoodStation) {
  return `${guideStationName(station)}美食`;
}

export type StationLineNeighbors = {
  line: StationLineBadge;
  prev: FoodStation | null;
  next: FoodStation | null;
};

/**
 * Deterministic Prev <- Current Station -> Next topological neighbors along each MRT line
 * using `lib/metro-lines-network.mjs` (handling Taipei R/G/O branches cleanly).
 */
export function stationPrevNextByLine(
  station: FoodStation,
  allStations: FoodStation[],
): StationLineNeighbors[] {
  const bySlug = new Map(allStations.map((s) => [s.slug, s]));
  const badges = stationLineBadges(station);

  if (station.city === "taipei") {
    const results: StationLineNeighbors[] = [];
    for (const badge of badges) {
      const code = badge.code as TaipeiLineCode;
      if (!(code in TAIPEI_LINE_BY_CODE)) continue;
      const lineStations = getLineStations(code);
      if (lineStations.length === 0) continue;

      let orderedSlugs: string[];
      if (code === "R") {
        if (station.slug === "xinbeitou") {
          orderedSlugs = ["beitou", "xinbeitou"];
        } else {
          orderedSlugs = lineStations
            .filter((s) => s.slug !== "xinbeitou")
            .map((s) => s.slug);
        }
      } else if (code === "G") {
        if (station.slug === "xiaobitan") {
          orderedSlugs = ["qizhang", "xiaobitan"];
        } else {
          orderedSlugs = lineStations
            .filter((s) => s.slug !== "xiaobitan")
            .map((s) => s.slug);
        }
      } else if (code === "O") {
        const curNet = lineStations.find((s) => s.slug === station.slug);
        const curOrder = curNet?.lineOrder?.O ?? 0;
        if (curOrder >= 50) {
          orderedSlugs = [
            "daqiaotou",
            ...lineStations
              .filter((s) => (s.lineOrder?.O ?? 0) >= 50)
              .map((s) => s.slug),
          ];
        } else {
          orderedSlugs = lineStations
            .filter((s) => (s.lineOrder?.O ?? 0) < 50)
            .map((s) => s.slug);
        }
      } else {
        orderedSlugs = lineStations.map((s) => s.slug);
      }

      const idx = orderedSlugs.indexOf(station.slug);
      if (idx === -1) continue;

      let prev: FoodStation | null = null;
      for (let i = idx - 1; i >= 0; i -= 1) {
        const candidate = bySlug.get(orderedSlugs[i]);
        if (candidate && candidate.slug !== station.slug) {
          prev = candidate;
          break;
        }
      }

      let next: FoodStation | null = null;
      for (let i = idx + 1; i < orderedSlugs.length; i += 1) {
        const candidate = bySlug.get(orderedSlugs[i]);
        if (candidate && candidate.slug !== station.slug) {
          next = candidate;
          break;
        }
      }

      if (prev || next) {
        results.push({ line: badge, prev, next });
      }
    }
    return results;
  }

  // Shanghai: deterministic Prev/Next strictly within each shared Shanghai Metro line
  const shanghaiSeen = new Set<string>();
  const shanghaiOrdered = allStations
    .filter((s) => {
      if (s.city !== "shanghai" || shanghaiSeen.has(s.slug)) return false;
      shanghaiSeen.add(s.slug);
      return true;
    })
    .sort((a, b) => a.n - b.n);
  if (!shanghaiOrdered.some((s) => s.slug === station.slug)) return [];

  const shanghaiResults: StationLineNeighbors[] = [];
  for (const badge of badges) {
    const onLine = shanghaiOrdered.filter((s) =>
      stationLineBadges(s).some((b) => b.code === badge.code),
    );
    const idx = onLine.findIndex((s) => s.slug === station.slug);
    if (idx === -1) continue;
    const prev = idx > 0 ? onLine[idx - 1] : null;
    const next = idx + 1 < onLine.length ? onLine[idx + 1] : null;
    if (prev || next) {
      shanghaiResults.push({ line: badge, prev, next });
    }
  }
  return shanghaiResults;
}

function stationTitleSubjectEn(station: FoodStation): string {
  const enName = stationNameEn(station.slug, station.name_en);
  const shanghai = station.city === "shanghai";
  const city = shanghai ? "Shanghai" : "Taipei";
  const transit = shanghai ? "Metro" : "MRT";
  const hasStation = /\bstation$/i.test(enName);
  const hasCity = enName.toLowerCase().includes(city.toLowerCase());
  const stationPart = hasStation ? enName : `${enName} ${transit} Station`;
  return hasCity ? stationPart : `${stationPart}, ${city}`;
}

/**
 * Pure English `<title>` for `/en/metro/[slug]` (zero CJK characters, unique across all 117 stations).
 */
export function enStationTitle(station: FoodStation): string {
  const subject = stationTitleSubjectEn(station);
  const count = station.shops.length;
  const spotWord = count === 1 ? "Spot" : "Spots";
  return `Best Local Food Near ${subject} (${count} ${spotWord}) | Savvy`;
}

/**
 * Pure English intro paragraph for `/en/metro/[slug]` header.
 */
export function enStationIntro(station: FoodStation): string {
  const curated = stationIntroEn(station);
  if (curated) return curated;
  const enName = stationNameEn(station.slug, station.name_en);
  const shanghai = station.city === "shanghai";
  const city = shanghai ? "Shanghai" : "Taipei";
  const transit = shanghai ? "Metro" : "MRT";
  const count = station.shops.length;
  const { label: exitsZh } = extractStationExits(station, 3);
  const exitsEn = formatExitsEn(exitsZh);
  const { rangeLabel } = extractPriceRange(station);
  const priceEn = formatPriceEn(rangeLabel);
  const dishes = topDishesEn(station);
  const lineNames = stationLineBadges(station)
    .map((b) => b.nameEn)
    .slice(0, 2)
    .join(" & ");

  const parts: string[] = [
    `Curated local food guide near ${enName} ${transit} Station in ${city} with ${count} verified ${count === 1 ? "spot" : "spots"}`,
  ];
  if (lineNames) parts[0] += ` on the ${lineNames}`;
  if (exitsEn) parts.push(`centered around ${exitsEn}`);
  if (priceEn) parts.push(`reference prices ${priceEn}`);
  let text = `${parts.join(", ")}.`;
  if (dishes) {
    text += ` Local highlights include ${dishes}.`;
  }
  return text;
}

/**
 * Pure English `<meta description>` for `/en/metro/[slug]` (~115-165 chars, zero CJK characters).
 */
export function enStationDescription(station: FoodStation): string {
  const enName = stationNameEn(station.slug, station.name_en);
  const shanghai = station.city === "shanghai";
  const city = shanghai ? "Shanghai" : "Taipei";
  const transit = shanghai ? "Metro" : "MRT";
  const count = station.shops.length;
  const { label: exitsZh } = extractStationExits(station, 2);
  const exitsEn = formatExitsEn(exitsZh);
  const { rangeLabel } = extractPriceRange(station);
  const priceEn = formatPriceEn(rangeLabel);
  const dishes = topDishesEn(station);

  const lead = `Best local eats near ${enName} ${transit} Station, ${city}: ${count} verified ${count === 1 ? "spot" : "spots"}`;
  const details: string[] = [];
  if (exitsEn) details.push(exitsEn);
  if (priceEn) details.push(priceEn);
  let desc = details.length > 0 ? `${lead} (${details.join(" · ")}).` : `${lead}.`;

  if (dishes && desc.length + dishes.length + 18 <= 165) {
    desc += ` Must-try: ${dishes}.`;
  } else {
    const suffix = " Exit walk cues, local menu names & map links.";
    if (desc.length + suffix.length <= 165) desc += suffix;
  }
  return desc;
}

const EN_PRICE_NUM_RE =
  /(?<![-−A-Za-z])(?:(?:NT|US|HK|TW)?\$|¥|￥|RMB\s*)\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?![\d,])(?:\s*[–—\-~～]\s*(?:(?:(?:NT|US|HK|TW)?\$|¥|￥|RMB\s*)\s*)?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?![\d,]))?|(?<![\d,\-−])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?![\d,])(?:\s*[–—\-~～]\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?![\d,]))?\s*(?:元|塊)/giu;

function parseShopPriceNumbers(raw?: string | null): number[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  const nums: number[] = [];
  for (const match of raw.matchAll(EN_PRICE_NUM_RE)) {
    for (const candidate of [match[1], match[2], match[3], match[4]]) {
      if (!candidate) continue;
      const n = Number(candidate.replace(/,/g, ""));
      if (Number.isFinite(n) && n >= 1 && n <= 10000) nums.push(n);
    }
  }
  return nums;
}

/**
 * Formats a single shop's verified numeric price in English without inventing prices.
 */
export function formatShopPriceEn(
  raw?: string | null,
  city: "taipei" | "shanghai" = "taipei",
): string {
  const nums = parseShopPriceNumbers(raw);
  if (nums.length === 0) return "";
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const currency = city === "shanghai" ? "¥" : "NT$";
  return max > min ? `${currency}${min}–${max}` : `${currency}${min}`;
}

const SHANGHAI_SIMPLIFIED_TO_TRAD: Record<string, string> = {
  豫园: "豫園",
  打浦桥: "打浦橋",
  静安寺: "靜安寺",
  陆家嘴: "陸家嘴",
  交通大学: "交通大學",
  黄陂南路: "黃陂南路",
  徐家汇: "徐家匯",
};

const NEIGHBOR_STATION_EN: Record<string, string> = {
  "一大會址・新天地": "Xintiandi Station",
  "一大会址・新天地": "Xintiandi Station",
  "一大会址·新天地": "Xintiandi Station",
  淮海中路: "Middle Huaihai Road Station",
  常熟路: "Changshu Road Station",
  衡山路: "Hengshan Road Station",
  嘉善路: "Jiashan Road Station",
};

function normalizeStationStem(name: string): string {
  const stem = name.trim().replace(/站$/u, "");
  return SHANGHAI_SIMPLIFIED_TO_TRAD[stem] ?? stem;
}

/**
 * Formats a single shop's verified exit & walking cue in English, preserving the
 * originating station name whenever directions start from a neighboring station.
 */
export function formatShopExitEn(
  raw?: string | null,
  city: "taipei" | "shanghai" = "taipei",
  currentStationZh?: string | null,
): string {
  const cleaned = compactExitWalk(raw);
  if (!cleaned) return "";

  const originMatch = cleaned.match(/([\u4e00-\u9fff・·]{2,12})站/u);
  let originPrefix = "";
  if (originMatch) {
    const originRaw = originMatch[1];
    const originNorm = normalizeStationStem(originRaw);
    const currentNorm = currentStationZh ? normalizeStationStem(currentStationZh) : "";
    if (!currentNorm || (!currentNorm.includes(originNorm) && !originNorm.includes(currentNorm))) {
      const originEn = NEIGHBOR_STATION_EN[originRaw] ?? NEIGHBOR_STATION_EN[originNorm];
      originPrefix = originEn ? `From ${originEn}` : `From ${originRaw} Station`;
    }
  }

  const exitMatch =
    cleaned.match(/([0-9A-Za-z]+(?:\s*[、,・]\s*[0-9A-Za-z]+)*)\s*號?\s*出口/u) ??
    cleaned.match(/([0-9A-Za-z]+(?:\s*[、,・]\s*[0-9A-Za-z]+)*)\s*號口/u) ??
    cleaned.match(/\(([0-9A-Za-z]+)口\)/u);

  const exitLabel = exitMatch
    ? formatExitsEn(`${exitMatch[1]}${city === "shanghai" ? "號口" : "號出口"}`)
    : "";

  const walkMatch =
    cleaned.match(/(?:步行約?|走約?|約)\s*([0-9]+(?:[–—-][0-9]+)?)\s*分鐘/u) ??
    cleaned.match(/([0-9]+(?:[–—-][0-9]+)?)\s*分鐘/u);
  const walkLabel = walkMatch ? `~${walkMatch[1]} min walk` : "";

  const distMatch = cleaned.match(/([0-9]+)\s*(?:公尺|米)/u);
  const distLabel = !walkLabel && distMatch ? `~${distMatch[1]} m walk` : "";

  const exitPart = originPrefix && exitLabel ? `${originPrefix} ${exitLabel}` : (exitLabel || originPrefix);
  return [exitPart, walkLabel || distLabel].filter(Boolean).join(" · ");
}

const DAY_MAP_EN: Record<string, string> = {
  一: "Mon",
  二: "Tue",
  三: "Wed",
  四: "Thu",
  五: "Fri",
  六: "Sat",
  日: "Sun",
  天: "Sun",
};

function translateZhDayQualifier(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  if (s === "平日") return "Mon–Fri";
  if (s === "週末" || s === "假日") return "Sat–Sun";
  if (s === "每日" || s === "每天") return "Daily";

  const rangeMatch = s.match(/^週([一二三四五六日天])\s*[至到~～–—-]\s*週?([一二三四五六日天])$/u);
  if (rangeMatch) {
    const start = DAY_MAP_EN[rangeMatch[1]];
    const end = DAY_MAP_EN[rangeMatch[2]];
    if (start && end) return `${start}–${end}`;
  }

  const listMatch = s.match(/^週([一二三四五六日天](?:[、,與及]?週?[一二三四五六日天])*)$/u);
  if (listMatch) {
    const days: string[] = [];
    for (const ch of listMatch[1]) {
      const en = DAY_MAP_EN[ch];
      if (en && !days.includes(en)) days.push(en);
    }
    if (days.length === 2 && days[0] === "Sat" && days[1] === "Sun") return "Sat–Sun";
    if (days.length > 0) return days.join("/");
  }
  return "";
}

/**
 * Formats verified opening hours & closed-day notes into concise English without inventing hours
 * or dropping weekday/weekend qualifiers on split schedules.
 */
export function formatShopHoursEn(raw?: string | null): string {
  const cleaned = compactHours(raw);
  if (!cleaned) return "";

  const parts: string[] = [];
  if (/24\s*小時/u.test(cleaned)) {
    parts.push("Open 24 hours");
  } else {
    const QUALIFIED_WINDOW_RE =
      /(?:(平日|週末|假日|每日|每天|週[一二三四五六日天]\s*[至到~～–—-]\s*週?[一二三四五六日天]|週[一二三四五六日天](?:[、,與及]?週?[一二三四五六日天])*)\s*)?(\d{1,2}:\d{2}\s*[–—-]\s*\d{1,2}:\d{2})/gu;
    const windows: string[] = [];
    for (const m of cleaned.matchAll(QUALIFIED_WINDOW_RE)) {
      const dayLabel = m[1] ? translateZhDayQualifier(m[1]) : "";
      const timeRange = m[2].replace(/\s+/g, "");
      windows.push(dayLabel ? `${dayLabel} ${timeRange}` : timeRange);
    }
    if (windows.length > 0) {
      const hasDayQualifiers = windows.some((w) => /^[A-Z]/.test(w));
      parts.push(windows.slice(0, hasDayQualifiers ? 3 : 2).join(hasDayQualifiers ? " · " : ", "));
    }
  }

  const closedMatches = [
    ...cleaned.matchAll(/週([一二三四五六日天](?:[、,與及]週?[一二三四五六日天])*)\s*(?:公休|休)/gu),
  ];
  const closedDays: string[] = [];
  for (const m of closedMatches) {
    for (const ch of m[1]) {
      const enDay = DAY_MAP_EN[ch];
      if (enDay && !closedDays.includes(enDay)) closedDays.push(enDay);
    }
  }
  if (closedDays.length > 0) {
    parts.push(`Closed ${closedDays.join(" & ")}`);
  } else if (/無固定休|全年無休/u.test(cleaned)) {
    parts.push("Open daily");
  }

  return parts.join(" · ");
}

export function enShopMapLabel(station: FoodStation): string {
  return station.city === "shanghai" ? "Open in Amap" : "Open in Apple Maps";
}

export function enShopDisplayName(shop: FoodShop, enLocalizedName?: string | null): string {
  const local = shop.name?.trim() || "Local Spot";
  const en = enLocalizedName?.trim();
  if (en && en.toLowerCase() !== local.toLowerCase()) {
    return `${en} (${local})`;
  }
  return local;
}

/**
 * Strictly factual English FAQs generated from verified station shop fields
 * so visible FAQ content and `FAQPage` JSON-LD match 1:1 on every `/en/metro/[slug]`.
 */
export function stationFaqEn(station: FoodStation): { question: string; answer: string }[] {
  const shops = station.shops ?? [];
  if (shops.length === 0) return [];

  const enName = stationNameEn(station.slug, station.name_en);
  const shanghai = station.city === "shanghai";
  const transit = shanghai ? "Metro" : "MRT";
  const city = shanghai ? "Shanghai" : "Taipei";
  const faqs: { question: string; answer: string }[] = [];
  const resolvedShops = shops.map((s) => {
    const matched = findSocialPlaceForMetroShop(station.city, { name: s.name, address: s.address });
    return { shop: s, displayName: enShopDisplayName(s, matched?.localized_names?.en) };
  });

  // Q1: Best exits & walking access
  const { label: exitLabelZh } = extractStationExits(station, 3);
  const exitsEn = formatExitsEn(exitLabelZh);
  const shopsWithExit = resolvedShops
    .map(({ shop, displayName }) => {
      const exitCue = formatShopExitEn(shop.exit_walk, station.city, guideStationName(station));
      return exitCue ? `${displayName} (${exitCue})` : "";
    })
    .filter(Boolean);

  if (exitsEn && shopsWithExit.length > 0) {
    faqs.push({
      question: `Which ${enName} ${transit} exit has the best local food?`,
      answer: `Most of the ${shops.length} curated spots near ${enName} ${transit} Station are clustered around ${exitsEn}, including ${shopsWithExit.slice(0, 3).join(", ")}. Tap each shop's map link above for exact walking directions.`,
    });
  }

  // Q2: Price range (only when verified numeric prices exist)
  const priceRange = extractPriceRange(station);
  const priceEn = formatPriceEn(priceRange.rangeLabel);
  if (priceRange.min !== null && priceEn) {
    const currencyName = shanghai ? "CNY" : "TWD";
    const pricedSamples = resolvedShops
      .map(({ shop, displayName }) => {
        const p = formatShopPriceEn(shop.price, station.city);
        return p && shop.name ? `${displayName} (${p})` : "";
      })
      .filter(Boolean)
      .slice(0, 3);
    faqs.push({
      question: `How much does local food cost near ${enName} ${transit} Station?`,
      answer: `Verified reference menu prices on this page range around ${priceEn} (${currencyName})${pricedSamples.length ? `, including ${pricedSamples.join(", ")}` : ""}. Historical and delivery prices are for reference only; verify current in-store pricing on site.`,
    });
  }

  // Q3: What to try & visiting tips
  const dishesEn = topDishesEn(station);
  const linesText = stationLineBadges(station)
    .map((b) => `${b.nameEn} (${b.shortNameEn})`)
    .join(" and ");
  const shopNames = resolvedShops
    .slice(0, 3)
    .map(({ displayName }) => displayName)
    .join(", ");

  faqs.push({
    question: `What should I eat near ${enName} ${transit} Station in ${city}?`,
    answer: `${enName} ${transit} Station${linesText ? ` (${linesText})` : ""} features ${shops.length} local picks including ${shopNames}${dishesEn ? `, known for ${dishesEn}` : ""}. Hours and weekly rest days can change, so confirm same-day opening hours before heading out.`,
  });

  return faqs;
}

/**
 * English JSON-LD (`Article` + `BreadcrumbList` + `ItemList` with `Restaurant` entries + `FAQPage`,
 * all `inLanguage: "en"`) for `/en/metro/[slug]`.
 */
export function guideStructuredDataEn(
  station: FoodStation,
  origin: string,
  faqs: { question: string; answer: string }[] = [],
): Record<string, unknown> {
  const url = `${origin}/en/metro/${station.slug}`;
  const images = (station.images?.photos ?? []).map((path) => `${origin}${path}`);
  const enName = stationNameEn(station.slug, station.name_en);
  const heading = guideHeadingEn(station);
  const description = enStationDescription(station);
  const cuisine = station.city === "shanghai" ? "Shanghainese" : "Taiwanese";

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: heading,
        description,
        url,
        mainEntityOfPage: url,
        datePublished: station.date,
        dateModified: guideUpdatedAt(station),
        inLanguage: "en",
        author: { "@type": "Organization", name: "Savvy", url: origin },
        publisher: { "@type": "Organization", name: "Savvy", url: origin },
        ...(images.length ? { image: images } : {}),
        mainEntity: { "@id": `${url}#shops` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${origin}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Taipei & Shanghai MRT Food Guide",
            item: `${origin}/en/metro`,
          },
          { "@type": "ListItem", position: 3, name: heading, item: url },
        ],
      },
      {
        "@type": "ItemList",
        "@id": `${url}#shops`,
        name: `Best Local Food Near ${enName} Station`,
        numberOfItems: station.shops.length,
        itemListElement: station.shops.map((shop, index) => {
          const matched = findSocialPlaceForMetroShop(station.city, {
            name: shop.name,
            address: shop.address,
          });
          const displayName = enShopDisplayName(shop, matched?.localized_names?.en);
          const photo = shopPhoto(station, shop);
          const hasGeo =
            typeof shop.lat === "number" &&
            Number.isFinite(shop.lat) &&
            typeof shop.lng === "number" &&
            Number.isFinite(shop.lng);

          return {
            "@type": "ListItem",
            position: index + 1,
            name: displayName,
            url: `${url}#${shopAnchor(shop, index)}`,
            ...(shop.name && shop.address
              ? {
                  item: {
                    "@type": "Restaurant",
                    name: displayName,
                    servesCuisine: cuisine,
                    url: `${url}#${shopAnchor(shop, index)}`,
                    ...(photo ? { image: `${origin}${photo}` } : {}),
                    address: {
                      "@type": "PostalAddress",
                      streetAddress: shop.address,
                      addressLocality: station.city === "shanghai" ? "Shanghai" : "Taipei",
                      addressCountry: station.city === "shanghai" ? "CN" : "TW",
                    },
                    ...(hasGeo
                      ? {
                          geo: {
                            "@type": "GeoCoordinates",
                            latitude: shop.lat,
                            longitude: shop.lng,
                          },
                        }
                      : {}),
                  },
                }
              : {}),
          };
        }),
      },
      ...(faqs.length
        ? [
            {
              "@type": "FAQPage",
              "@id": `${url}#faq`,
              inLanguage: "en",
              mainEntity: faqs.map(({ question, answer }) => ({
                "@type": "Question",
                name: question,
                acceptedAnswer: { "@type": "Answer", text: answer },
              })),
            },
          ]
        : []),
    ],
  };
}

/**
 * English `CollectionPage` + `ItemList` + `BreadcrumbList` JSON-LD for `/en/metro`.
 */
export function enMetroHubSchema({
  origin,
  title,
  description,
  stations,
}: {
  origin: string;
  title: string;
  description: string;
  stations: readonly FoodStation[];
}): Record<string, unknown> {
  const url = `${origin}/en/metro`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: title,
        description,
        url,
        inLanguage: "en",
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        name: "Taipei & Shanghai MRT Food Guide Stations",
        numberOfItems: stations.length,
        itemListElement: stations.map((station, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: guideHeadingEn(station),
          url: `${origin}/en/metro/${station.slug}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${origin}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Taipei & Shanghai MRT Food Guide",
            item: url,
          },
        ],
      },
    ],
  };
}

const STATION_TRAVEL_SLUGS: Record<string, readonly string[]> = {
  "xingtian-temple": ["taipei-xingtiangong-food", "taipei-traditional-breakfast"],
  "raohe-songshan": ["taipei-raohe-vs-ningxia-night-market"],
  shuanglian: ["taipei-raohe-vs-ningxia-night-market", "taipei-traditional-breakfast"],
  zhongshan: ["taipei-raohe-vs-ningxia-night-market"],
  daqiaotou: ["taipei-raohe-vs-ningxia-night-market", "taipei-traditional-breakfast"],
  "shandao-temple": ["taipei-traditional-breakfast"],
  daan: ["taipei-traditional-breakfast"],
  "taipei-101-world-trade-center": ["taipei-101-food", "taipei-dec-2026-exhibitions"],
  "shanghai-yuyuan": ["shanghai-bib-gourmand", "shanghai-streets-disney"],
  "shanghai-jingan-temple": ["shanghai-bib-gourmand", "shanghai-wukang-walk"],
  "shanghai-jiaotong-university": ["shanghai-wukang-walk", "shanghai-bib-gourmand"],
  "shanghai-dapuqiao": ["shanghai-bib-gourmand", "shanghai-wukang-walk"],
};

export type EnglishTravelGuideRef = {
  slug: string;
  en: {
    city: string;
    sections?: readonly {
      paragraphs?: readonly {
        links?: readonly { href: string }[];
      }[];
    }[];
  };
};

const EN_METRO_PATH_RE = /^\/en\/metro\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/;
const SAVVY_HOSTS = new Set(["savvy.jeezlabs.io", "www.savvy.jeezlabs.io"]);

function extractLinkedStationSlugs(guide: EnglishTravelGuideRef): string[] {
  const slugs: string[] = [];
  for (const section of guide.en.sections ?? []) {
    for (const paragraph of section.paragraphs ?? []) {
      for (const link of paragraph.links ?? []) {
        let pathname: string | null = null;
        if (link.href.startsWith("/")) {
          pathname = link.href.split(/[?#]/, 1)[0];
        } else {
          try {
            const parsed = new URL(link.href);
            if (parsed.protocol === "https:" && SAVVY_HOSTS.has(parsed.hostname.toLowerCase())) {
              pathname = parsed.pathname;
            }
          } catch {
            continue;
          }
        }
        const match = pathname ? EN_METRO_PATH_RE.exec(pathname) : null;
        if (match) slugs.push(match[1]);
      }
    }
  }
  return slugs;
}

const stationToGuidesCache = new WeakMap<
  readonly EnglishTravelGuideRef[],
  { bySlug: Map<string, EnglishTravelGuideRef>; reverseIndex: Map<string, EnglishTravelGuideRef[]> }
>();

function getStationGuideIndexes(
  guides: readonly EnglishTravelGuideRef[],
): { bySlug: Map<string, EnglishTravelGuideRef>; reverseIndex: Map<string, EnglishTravelGuideRef[]> } {
  const cached = stationToGuidesCache.get(guides);
  if (cached) return cached;
  const bySlug = new Map<string, EnglishTravelGuideRef>();
  const reverseIndex = new Map<string, EnglishTravelGuideRef[]>();
  for (const guide of guides) {
    bySlug.set(guide.slug, guide);
    for (const stationSlug of new Set(extractLinkedStationSlugs(guide))) {
      const bucket = reverseIndex.get(stationSlug);
      if (bucket) bucket.push(guide);
      else reverseIndex.set(stationSlug, [guide]);
    }
  }
  const entry = { bySlug, reverseIndex };
  stationToGuidesCache.set(guides, entry);
  return entry;
}

/**
 * Bidirectional station -> English travel guide cross-linker.
 * Combines automatic reverse links derived from `/en/metro/<slug>` links inside
 * English travel guides with curated station-to-travel mappings, deduplicated.
 */
export function relatedEnglishTravelGuidesForStation<T extends EnglishTravelGuideRef>(
  station: Pick<FoodStation, "slug" | "city">,
  guides: readonly T[],
): T[] {
  const { bySlug, reverseIndex } = getStationGuideIndexes(guides);
  const seen = new Set<string>();
  const matched: T[] = [];

  const pushUnique = (guide: T | undefined) => {
    if (!guide || seen.has(guide.slug)) return;
    seen.add(guide.slug);
    matched.push(guide);
  };

  for (const guide of (reverseIndex.get(station.slug) ?? []) as T[]) {
    pushUnique(guide);
  }
  const curated = Object.hasOwn(STATION_TRAVEL_SLUGS, station.slug)
    ? STATION_TRAVEL_SLUGS[station.slug]
    : [];
  for (const slug of curated) {
    pushUnique(bySlug.get(slug) as T | undefined);
  }

  if (matched.length > 0) return matched;
  const targetCity = station.city === "shanghai" ? "Shanghai" : "Taipei";
  return guides.filter((g) => g.en.city === targetCity).slice(0, 3);
}

/**
 * Curated English travel guides (`/en/travel/[slug]`) mapped to each Taipei MRT line.
 * Direct-line guides are listed first; transfer-accessible Taipei guides serve lines without dedicated neighborhood articles.
 */
export const TAIPEI_LINE_TRAVEL_SLUGS: Readonly<Record<TaipeiLineCode, readonly string[]>> = {
  R: [
    "taipei-101-food",
    "taipei-raohe-vs-ningxia-night-market",
    "taipei-dan-bing-by-mrt",
    "taipei-lu-rou-fan-by-mrt",
    "taipei-beef-noodle-soup-by-mrt",
    "taipei-oyster-vermicelli-by-mrt",
    "taipei-shaved-ice-and-douhua-by-mrt",
    "taipei-traditional-breakfast",
    "north-taiwan-hot-springs",
  ],
  BL: [
    "taipei-lu-rou-fan-by-mrt",
    "taipei-beef-noodle-soup-by-mrt",
    "taipei-oyster-vermicelli-by-mrt",
    "taipei-shaved-ice-and-douhua-by-mrt",
    "taipei-traditional-breakfast",
    "taipei-dec-2026-exhibitions",
  ],
  G: [
    "taipei-raohe-vs-ningxia-night-market",
    "taipei-dan-bing-by-mrt",
    "taipei-lu-rou-fan-by-mrt",
    "taipei-beef-noodle-soup-by-mrt",
    "taipei-oyster-vermicelli-by-mrt",
    "taipei-traditional-breakfast",
    "north-taiwan-hot-springs",
  ],
  O: [
    "taipei-xingtiangong-food",
    "taipei-xingtiangong-locals-en",
    "taipei-dan-bing-by-mrt",
    "taipei-lu-rou-fan-by-mrt",
    "taipei-beef-noodle-soup-by-mrt",
    "taipei-oyster-vermicelli-by-mrt",
    "taipei-shaved-ice-and-douhua-by-mrt",
    "taipei-traditional-breakfast",
    "taipei-dec-2026-exhibitions",
  ],
  BR: [
    "taipei-oyster-vermicelli-by-mrt",
    "taipei-shaved-ice-and-douhua-by-mrt",
    "taipei-traditional-breakfast",
    "taipei-raohe-vs-ningxia-night-market",
    "taipei-dec-2026-exhibitions",
  ],
  Y: [
    "taipei-oyster-vermicelli-by-mrt",
    "taipei-lu-rou-fan-by-mrt",
    "taipei-traditional-breakfast",
    "taipei-raohe-vs-ningxia-night-market",
    "taipei-dec-2026-exhibitions",
  ],
};

export type LineHubStationEntry = {
  station: FoodStation;
  network: TaipeiNetworkStation;
  order: number;
  stationCode: string;
  enName: string;
  tier: 1 | 2 | 3;
  transferLines: TaipeiLine[];
};

export type TaipeiLineHubData = {
  line: TaipeiLine;
  covered: LineHubStationEntry[];
  totalNetworkStations: number;
  uncoveredCount: number;
  totalShops: number;
  tier1: LineHubStationEntry[];
  topFoodStops: LineHubStationEntry[];
  transferConnections: Array<{ line: TaipeiLine; stations: string[] }>;
  priceRangeEn: string;
  updatedAt: string;
};

const lineHubDataCache = new WeakMap<
  readonly FoodStation[],
  Map<TaipeiLineCode, TaipeiLineHubData>
>();

/**
 * Derives ordered station coverage, Tier-1 highlights, transfer connections, and price bounds
 * for a single Taipei MRT line directly from `lib/metro-lines-network.mjs` + verified `FoodStation` records.
 */
export function getTaipeiLineHubData(
  line: TaipeiLine,
  taipeiStations: readonly FoodStation[],
): TaipeiLineHubData {
  let byLine = lineHubDataCache.get(taipeiStations);
  const cached = byLine?.get(line.code);
  if (cached) return cached;

  const bySlug = new Map(taipeiStations.map((s) => [s.slug, s]));
  const networkStations = getLineStations(line.code);
  const covered: LineHubStationEntry[] = [];

  let minPrice: number | null = null;
  let maxPrice: number | null = null;
  let updatedAt = "";

  for (const net of networkStations) {
    const food = bySlug.get(net.slug);
    if (!food) continue;
    const order = net.lineOrder[line.code] ?? 0;
    const transferLines = net.lines
      .filter((code) => code !== line.code && code in TAIPEI_LINE_BY_CODE)
      .map((code) => TAIPEI_LINE_BY_CODE[code]);

    covered.push({
      station: food,
      network: net,
      order,
      stationCode: formatTaipeiStationCode(line.code, order),
      enName: stationNameEn(food.slug, food.name_en),
      tier: net.tier,
      transferLines,
    });

    const pr = extractPriceRange(food);
    if (pr.min !== null && (minPrice === null || pr.min < minPrice)) minPrice = pr.min;
    if (pr.max !== null && (maxPrice === null || pr.max > maxPrice)) maxPrice = pr.max;
    const mod = guideUpdatedAt(food);
    if (mod && mod > updatedAt) updatedAt = mod;
  }

  const totalShops = covered.reduce((sum, entry) => sum + entry.station.shops.length, 0);
  const tier1 = covered.filter((entry) => entry.tier === 1);

  const topFoodStops =
    tier1.length >= 3
      ? [
          ...tier1.filter((e) => Boolean(shopPhoto(e.station, e.station.shops[0]))),
          ...tier1.filter((e) => !shopPhoto(e.station, e.station.shops[0])),
        ].slice(0, 6)
      : [...covered]
          .sort((a, b) => a.tier - b.tier || a.order - b.order)
          .slice(0, 4);

  const transferMap = new Map<TaipeiLineCode, string[]>();
  for (const entry of covered) {
    for (const other of entry.transferLines) {
      const list = transferMap.get(other.code) ?? [];
      if (!list.includes(entry.enName)) list.push(entry.enName);
      transferMap.set(other.code, list);
    }
  }
  const transferConnections = [...transferMap.entries()].map(([code, stations]) => ({
    line: TAIPEI_LINE_BY_CODE[code],
    stations,
  }));

  const priceRangeEn =
    minPrice !== null && maxPrice !== null
      ? maxPrice > minPrice
        ? `NT$${minPrice}–${maxPrice}`
        : `NT$${minPrice}`
      : "";

  const result: TaipeiLineHubData = {
    line,
    covered,
    totalNetworkStations: networkStations.length,
    uncoveredCount: Math.max(0, networkStations.length - covered.length),
    totalShops,
    tier1,
    topFoodStops,
    transferConnections,
    priceRangeEn,
    updatedAt: updatedAt || "2026-04-01",
  };
  if (!byLine) {
    byLine = new Map();
    lineHubDataCache.set(taipeiStations, byLine);
  }
  byLine.set(line.code, result);
  return result;
}

/**
 * Pure English `<title>` for `/en/metro/lines/[line]` (concise, zero CJK characters).
 */
export function enLineHubTitle(line: TaipeiLine): string {
  return `Best Local Food Along Taipei ${line.nameEn} (${line.shortNameEn} Line MRT) | Savvy`;
}

/**
 * Pure English `<meta description>` for `/en/metro/lines/[line]` (~125-165 chars, zero CJK).
 */
export function enLineHubDescription(line: TaipeiLine, data: TaipeiLineHubData): string {
  const stopSample = data.topFoodStops
    .slice(0, 4)
    .map((e) => e.enName)
    .join(", ");
  const stationScope =
    data.uncoveredCount > 0
      ? `${data.covered.length} covered transfer stations`
      : `${data.covered.length} stations`;
  const lead = `Explore ${data.totalShops} curated local eateries across ${stationScope} on Taipei's ${line.nameEn} (${line.shortNameEn} Line)`;
  const withStops = stopSample ? `${lead}, including ${stopSample}.` : `${lead}.`;
  if (withStops.length <= 165) return withStops;
  const shorterSample = data.topFoodStops
    .slice(0, 2)
    .map((e) => e.enName)
    .join(" & ");
  return shorterSample
    ? `${lead}, including ${shorterSample}.`
    : `${lead} with exit walks & prices.`;
}

/**
 * Concise quick-answer intro for `/en/metro/lines/[line]`.
 */
export function enLineHubIntro(line: TaipeiLine, data: TaipeiLineHubData): string {
  const highlights = data.topFoodStops
    .slice(0, 4)
    .map((e) => `${e.enName} (${e.station.shops.length} spots)`)
    .join(", ");
  if (data.covered.length === 0) {
    return `Savvy's Taipei ${line.nameEn} (${line.shortNameEn} Line) food guide tracks ${data.totalNetworkStations} stations across Taipei Metro.`;
  }
  if (data.uncoveredCount > 0) {
    return `Savvy's Taipei ${line.nameEn} (${line.shortNameEn} Line) food guide covers ${data.totalShops} curated local eateries across ${data.covered.length} major transfer hubs${highlights ? ` (${highlights})` : ""} along the ${data.totalNetworkStations}-station New Taipei arc, with exit walking cues, reference prices in TWD, and direct links into connecting main lines.`;
  }
  return `Ride Taipei's ${line.nameEn} (${line.shortNameEn} Line) across ${data.covered.length} covered MRT stations and ${data.totalShops} curated local eateries.${highlights ? ` Top Tier-1 food stops include ${highlights}${data.priceRangeEn ? `, with verified reference prices ranging ${data.priceRangeEn}` : ""}.` : ""}`;
}

/**
 * Strictly factual English FAQs for `/en/metro/lines/[line]` matching `FAQPage` JSON-LD 1:1.
 */
export function enLineHubFaq(
  line: TaipeiLine,
  data: TaipeiLineHubData,
): { question: string; answer: string }[] {
  if (data.covered.length === 0) return [];
  const topNames = data.topFoodStops
    .slice(0, 5)
    .map((e) => `${e.enName} (${e.station.shops.length} spots)`)
    .join(", ");

  const primaryAnchor = data.tier1[0]?.enName;
  const coveredList = data.covered.map((e) => e.enName).join(", ");

  const faqs: { question: string; answer: string }[] = [
    {
      question: `Which Taipei ${line.nameEn} (${line.shortNameEn} Line) MRT stations are best for local food?`,
      answer:
        data.tier1.length >= 3
          ? `Savvy highlights ${data.tier1.length} Tier-1 food hubs along the ${line.nameEn}, led by ${topNames}. Every station guide lists verified shops with station exits, walking times, and reference prices.`
          : `Among the ${data.covered.length} covered stations on the ${line.nameEn}, ${topNames} lead the line for local eats${primaryAnchor ? `, with ${primaryAnchor} serving as the primary Tier-1 dining hub` : ""}.`,
    },
  ];

  if (data.priceRangeEn) {
    faqs.push({
      question: `How much does local food cost along the Taipei ${line.shortNameEn} Line?`,
      answer: `Verified reference menu prices across the ${data.totalShops} eateries on the ${line.nameEn} range around ${data.priceRangeEn} (TWD). Reference prices come from public menus and notes; confirm current in-store pricing when visiting.`,
    });
  }

  if (data.transferConnections.length > 0) {
    const transferSummary = data.transferConnections
      .map((conn) => `${conn.line.nameEn} (${conn.line.shortNameEn}) at ${conn.stations.join(", ")}`)
      .join("; ");
    faqs.push({
      question: `Where can I transfer from the ${line.nameEn} to other Taipei MRT food corridors?`,
      answer: `You can connect directly from the ${line.nameEn} to ${transferSummary} — making it easy to combine night markets, breakfast spots, and neighborhood alleys in one transit trip.`,
    });
  }

  faqs.push({
    question: `How many stations are covered in Savvy's Taipei ${line.shortNameEn} Line food guide?`,
    answer:
      data.uncoveredCount > 0
        ? `This hub currently covers ${data.covered.length} major transfer stations (${data.totalShops} verified eateries) out of ${data.totalNetworkStations} stops on the ${line.nameEn}${coveredList ? ` (${coveredList})` : ""}. Use these transfer stops to explore over 100 additional station guides across Taipei's main MRT lines.`
        : `This hub covers all ${data.covered.length} stations (${data.totalShops} curated local eateries) along Taipei's ${line.nameEn} in official station order, with exit walking cues, local Chinese addresses, and Apple Maps links.`,
  });

  return faqs;
}

/**
 * English `CollectionPage` + `ItemList` + `BreadcrumbList` + `FAQPage` JSON-LD for `/en/metro/lines/[line]`.
 */
export function enLineHubSchema({
  origin,
  line,
  title,
  description,
  entries,
  faqs,
}: {
  origin: string;
  line: TaipeiLine;
  title: string;
  description: string;
  entries: readonly LineHubStationEntry[];
  faqs: readonly { question: string; answer: string }[];
}): Record<string, unknown> {
  const url = `${origin}/en/metro/lines/${line.slug}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        name: title,
        description,
        url,
        inLanguage: "en",
        mainEntity: { "@id": `${url}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#itemlist`,
        name: `Taipei ${line.nameEn} (${line.shortNameEn} Line) Food Guide Stations`,
        numberOfItems: entries.length,
        itemListElement: entries.map((entry, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: guideHeadingEn(entry.station),
          url: `${origin}/en/metro/${entry.station.slug}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${origin}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Taipei & Shanghai MRT Food Guide",
            item: `${origin}/en/metro`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `${line.nameEn} (${line.shortNameEn} Line)`,
            item: url,
          },
        ],
      },
      ...(faqs.length
        ? [
            {
              "@type": "FAQPage",
              "@id": `${url}#faq`,
              inLanguage: "en",
              mainEntity: faqs.map(({ question, answer }) => ({
                "@type": "Question",
                name: question,
                acceptedAnswer: { "@type": "Answer", text: answer },
              })),
            },
          ]
        : []),
    ],
  };
}
