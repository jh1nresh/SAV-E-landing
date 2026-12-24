import type { SiteLang } from "../site";
import { toZhHans } from "../../lib/zh-convert.mjs";
import jingmeiGuideJson from "../../content/travel/taipei-jingmei-food.json" with { type: "json" };

export type AskSavvySelectionAction =
  | "browse"
  | "replace-first"
  | "append"
  | "filter-only";

export type AskSavvyVisibleMode = "guide-all" | "candidates";

export type AskSavvyMapViewportMode = "all-visible" | "focused" | "selected";

export interface RawTravelPlaceJson {
  name: string;
  nameEn?: string;
  localName?: string;
  localAddress?: string;
  formattedAddress?: string;
  metro?: string;
  metroEn?: string;
  category?: string;
  categoryEn?: string;
  curation?: string;
  curationEn?: string;
  mapHref?: string;
  mapLabel?: string;
  mapLabelEn?: string;
  photoSrc?: string;
  placeId?: string;
  rating?: number;
  reviewCount?: number;
  lat?: number;
  lng?: number;
}

export interface RawTravelGuideJson {
  slug: string;
  stationSlug?: string;
  title: string;
  region: string;
  city: string;
  date?: string;
  description?: string;
  enOnly?: boolean;
  images?: readonly { src: string; alt?: string; width?: number; height?: number }[];
  places?: readonly RawTravelPlaceJson[];
  en?: { title?: string; region?: string; city?: string; description?: string };
  zhHans?: { title?: string; region?: string; city?: string; description?: string };
  ja?: { title?: string; region?: string; city?: string; description?: string };
  ko?: { title?: string; region?: string; city?: string; description?: string };
}

export interface AskSavvyScenarioConfig {
  id: string;
  guideSlug: string;
  isEntry: boolean;
  selectionAction: AskSavvySelectionAction;
  visibleMode: AskSavvyVisibleMode;
  mapViewportMode: AskSavvyMapViewportMode;
  /** References source placeId values in the guide JSON. Empty only when allowZeroResults is true. */
  candidatePlaceIds: readonly string[];
  /** Optional primary placeId to focus/select first when the scenario is chosen. */
  primaryPlaceId?: string;
  /** Explicitly marks intentional zero-results filter scenarios for build-time validation. */
  allowZeroResults?: boolean;
  /** Next follow-up scenario IDs offered after this scenario. */
  nextScenarioIds: readonly string[];
  label: Readonly<Record<SiteLang, string>>;
  answer: Readonly<Record<SiteLang, string>>;
}

export interface AskSavvyPlace {
  placeId: string;
  /** Stable planner key `ed-<guideSlug>-<1-based originalIndex>`; never renumbered after filter/reorder. */
  saveKey: string;
  guideSlug: string;
  guideTitle: string;
  guideHref: string;
  city: string;
  cityEn: string;
  /** 1-based position in the source travel guide JSON. */
  originalIndex: number;
  indexLabel: string;
  /** Original shop name preserved verbatim across locales. */
  originalName: string;
  displayName: string;
  metro: string;
  category: string;
  curation: string;
  localAddress: string;
  mapHref: string;
  mapLabel: string;
  photoSrc: string | null;
  rating: number | null;
  reviewCount: number | null;
  lat: number | null;
  lng: number | null;
  hasValidCoords: boolean;
  isOriginalLanguageFallback: boolean;
  originalLanguageCode: "zh-Hant" | "en";
}

export interface AskSavvyScenario {
  id: string;
  guideSlug: string;
  isEntry: boolean;
  selectionAction: AskSavvySelectionAction;
  visibleMode: AskSavvyVisibleMode;
  mapViewportMode: AskSavvyMapViewportMode;
  candidatePlaceIds: readonly string[];
  primaryPlaceId: string | null;
  allowZeroResults: boolean;
  nextScenarioIds: readonly string[];
  label: string;
  answer: string;
}

export interface AskSavvyGuideSummary {
  slug: string;
  stationSlug: string | null;
  title: string;
  city: string;
  cityEn: string;
  region: string;
  guideHref: string;
  /** Total places listed in the editorial guide (including places without coordinates). */
  totalPlacesCount: number;
  /** Places with valid coordinates that can render pins on the map. */
  mappedPlacesCount: number;
  places: readonly AskSavvyPlace[];
}

export interface AskSavvyDataset {
  locale: SiteLang;
  defaultGuideSlug: string | null;
  guidesBySlug: Readonly<Record<string, AskSavvyGuideSummary>>;
  entryScenarioIds: readonly string[];
  scenariosById: Readonly<Record<string, AskSavvyScenario>>;
  placesById: Readonly<Record<string, AskSavvyPlace>>;
}

const CITY_EN_MAP: Readonly<Record<string, string>> = Object.freeze({
  台北: "Taipei",
  臺北: "Taipei",
  台北市: "Taipei",
  臺北市: "Taipei",
  上海: "Shanghai",
  上海市: "Shanghai",
  東京: "Tokyo",
  东京: "Tokyo",
  首爾: "Seoul",
  首尔: "Seoul",
  高雄: "Kaohsiung",
  台南: "Tainan",
  臺南: "Tainan",
  台中: "Taichung",
  臺中: "Taichung",
  基隆: "Keelung",
  新竹: "Hsinchu",
  嘉義: "Chiayi",
  彰化: "Changhua",
});

// Source placeIds from content/travel/taipei-jingmei-food.json
const JINGMEI_GOOSE_ID = "ChIJDWYf2gCqQjQRhOuzzigcwNc";
const JINGMEI_MINT_PASTA_ID = "ChIJr1cQsgCqQjQRyN_8_vfFBm0";
const JINGMEI_AZHI_SOUP_ID = "ChIJUxwRvQCqQjQRXRb5ECjKGQA";
const JINGMEI_DANBING_ID = "ChIJO-WduACqQjQRy7ZXvksgQMk";
const JINGMEI_TOKYO_CURRY_ID = "ChIJ4SfdAdmrQjQRJ5tqyD-nHGI";
const JINGMEI_P_COFFEE_ID = "ChIJyVzDaQCrQjQR2-G3NTj82TI";

const ALL_JINGMEI_PLACE_IDS: readonly string[] = [
  JINGMEI_GOOSE_ID,
  JINGMEI_MINT_PASTA_ID,
  JINGMEI_AZHI_SOUP_ID,
  JINGMEI_DANBING_ID,
  JINGMEI_TOKYO_CURRY_ID,
  JINGMEI_P_COFFEE_ID,
];

export const BUNDLED_TRAVEL_GUIDES: Readonly<Record<string, RawTravelGuideJson>> = Object.freeze({
  "taipei-jingmei-food": jingmeiGuideJson as RawTravelGuideJson,
});

export const ASK_SAVVY_SCENARIO_CONFIGS: readonly AskSavvyScenarioConfig[] = Object.freeze([
  {
    id: "jingmei_all",
    guideSlug: "taipei-jingmei-food",
    isEntry: true,
    selectionAction: "browse",
    visibleMode: "guide-all",
    mapViewportMode: "all-visible",
    candidatePlaceIds: ALL_JINGMEI_PLACE_IDS,
    primaryPlaceId: JINGMEI_GOOSE_ID,
    nextScenarioIds: [
      "jingmei_curry",
      "jingmei_add_coffee",
      "jingmei_swap_pancake",
      "jingmei_swap_goose",
      "jingmei_late_night_none",
    ],
    label: {
      "zh-Hant": "景美有什麼好吃的？",
      "zh-Hans": "景美有什么好吃的？",
      en: "What's good to eat in Jingmei?",
      ja: "景美でおすすめのお店は？",
      ko: "징메이에서 뭐가 맛있어요?",
    },
    answer: {
      "zh-Hant": "整理景美站周邊 6 家實拍名單，從早市米粉湯、酥脆蛋餅、巷弄咖哩到自烘咖啡一次在地圖上看。",
      "zh-Hans": "整理景美站周边 6 家实拍名单，从早市米粉汤、酥脆蛋饼、巷弄咖喱到自烘咖啡一次在地图上看。",
      en: "Here are 6 curated spots around Jingmei Station—from morning rice-noodle soup and crispy egg pancakes to neighborhood curry and specialty coffee.",
      ja: "景美駅周辺の厳選6軒をマップにまとめました。朝市の米粉湯や蛋餅、路地裏カレー、自家焙煎コーヒーまで見比べられます。",
      ko: "징메이역 주변 엄선 맛집 6곳을 지도에 담았습니다. 아침 시장 쌀국수, 바삭한 단빙, 골목 카레, 로스터리 카페까지 한눈에 볼 수 있어요.",
    },
  },
  {
    id: "jingmei_coffee_entry",
    guideSlug: "taipei-jingmei-food",
    isEntry: true,
    selectionAction: "replace-first",
    visibleMode: "guide-all",
    mapViewportMode: "focused",
    candidatePlaceIds: [JINGMEI_P_COFFEE_ID],
    primaryPlaceId: JINGMEI_P_COFFEE_ID,
    nextScenarioIds: [
      "jingmei_curry",
      "jingmei_swap_pancake",
      "jingmei_all",
      "jingmei_late_night_none",
    ],
    label: {
      "zh-Hant": "景美有自烘咖啡店嗎？",
      "zh-Hans": "景美有自烘咖啡店吗？",
      en: "Any specialty coffee in Jingmei?",
      ja: "景美に自家焙煎カフェはある？",
      ko: "징메이에 로스터리 카페 있나요?",
    },
    answer: {
      "zh-Hant": "先鎖定羅斯福路六段的 P. COFFEE ROASTER，老宅閣樓自烘西西里與大人味焦糖布丁都很受歡迎。",
      "zh-Hans": "先锁定罗斯福路六段的 P. COFFEE ROASTER，老宅阁楼自烘西西里与大人味焦糖布丁都很受欢迎。",
      en: "Focused on P. COFFEE ROASTER on Roosevelt Rd Sec. 6—a loft roastery known for Sicilian lemon coffee and caramel pudding.",
      ja: "羅斯福路六段の P. COFFEE ROASTER にフォーカスしました。自家焙煎のシチリアレモンコーヒーとほろ苦プリンが人気です。",
      ko: "뤄스푸로 6단의 P. COFFEE ROASTER를 먼저 비췄어요. 직접 로스팅한 시칠리아 레몬 커피와 캐러멜 푸딩으로 인기 있는 곳입니다.",
    },
  },
  {
    id: "jingmei_morning_entry",
    guideSlug: "taipei-jingmei-food",
    isEntry: true,
    selectionAction: "replace-first",
    visibleMode: "guide-all",
    mapViewportMode: "focused",
    candidatePlaceIds: [JINGMEI_AZHI_SOUP_ID, JINGMEI_GOOSE_ID],
    primaryPlaceId: JINGMEI_AZHI_SOUP_ID,
    nextScenarioIds: [
      "jingmei_add_coffee",
      "jingmei_curry",
      "jingmei_swap_goose",
      "jingmei_all",
    ],
    label: {
      "zh-Hant": "景美早市熱湯或老店推薦",
      "zh-Hans": "景美早市热汤或老店推荐",
      en: "Jingmei morning market soup & classics",
      ja: "景美の朝市スープ・老舗おすすめ",
      ko: "징메이 아침 시장 국물·노포 추천",
    },
    answer: {
      "zh-Hant": "先看景美早市的阿枝米粉湯，大骨清湯配酥嫩紅燒肉；也可以切換看附近的鵝媽媽鵝肉切仔麵。",
      "zh-Hans": "先看景美早市的阿枝米粉汤，大骨清汤配酥嫩红烧肉；也可以切换看附近的鹅妈妈鹅肉切仔面。",
      en: "Starting with 阿枝米粉湯 in Jingmei morning market for clear bone-broth rice noodles, plus 鵝媽媽鵝肉切仔麵 nearby.",
      ja: "景美朝市の「阿枝米粉湯」からご案内します。近くの老舗「鵝媽媽鵝肉切仔麵」もカードで切り替えられます。",
      ko: "징메이 아침 시장의 '阿枝米粉湯'을 먼저 보여드려요. 근처 노포 '鵝媽媽鵝肉切仔麵'도 카드로 바로 살펴볼 수 있습니다.",
    },
  },
  {
    id: "jingmei_curry",
    guideSlug: "taipei-jingmei-food",
    isEntry: false,
    selectionAction: "replace-first",
    visibleMode: "guide-all",
    mapViewportMode: "focused",
    candidatePlaceIds: [JINGMEI_TOKYO_CURRY_ID],
    primaryPlaceId: JINGMEI_TOKYO_CURRY_ID,
    nextScenarioIds: [
      "jingmei_add_coffee",
      "jingmei_swap_goose",
      "jingmei_swap_pasta",
      "jingmei_all",
      "jingmei_late_night_none",
    ],
    label: {
      "zh-Hant": "想吃咖哩",
      "zh-Hans": "想吃咖喱",
      en: "I want curry",
      ja: "カレーが食べたい",
      ko: "카레가 먹고 싶어요",
    },
    answer: {
      "zh-Hant": "已聚焦景華公園旁的東京廚房，招牌炸蔬食咖哩附手剁椒，可免費加飯加醬一次。",
      "zh-Hans": "已聚焦景华公园旁的东京厨房，招牌炸蔬食咖喱附手剁椒，可免费加饭加酱一次。",
      en: "Focused on 東京廚房 near Jinghua Park—fried seasonal veggies with curry, house chili, and one free rice and sauce refill.",
      ja: "景華公園そばの「東京廚房」にフォーカスしました。彩り揚げ野菜カレーと自家製唐辛子が名物です。",
      ko: "징화 공원 옆 '東京廚房'을 선택했어요. 제철 튀김 채소를 얹은 카레와 수제 다진 고추 소스가 대표 메뉴입니다.",
    },
  },
  {
    id: "jingmei_add_coffee",
    guideSlug: "taipei-jingmei-food",
    isEntry: false,
    selectionAction: "append",
    visibleMode: "guide-all",
    mapViewportMode: "selected",
    candidatePlaceIds: [JINGMEI_P_COFFEE_ID],
    primaryPlaceId: JINGMEI_P_COFFEE_ID,
    nextScenarioIds: [
      "jingmei_swap_goose",
      "jingmei_swap_pancake",
      "jingmei_all",
      "jingmei_late_night_none",
    ],
    label: {
      "zh-Hant": "加一間咖啡店",
      "zh-Hans": "加一间咖啡店",
      en: "Add a coffee shop",
      ja: "カフェをもう1軒追加",
      ko: "카페 한 곳 추가하기",
    },
    answer: {
      "zh-Hant": "保留原本選擇，已追加 P. COFFEE ROASTER 為下一站，地圖同時框出已選地標並聚焦咖啡店。",
      "zh-Hans": "保留原本选择，已追加 P. COFFEE ROASTER 为下一站，地图同时框出已选地标并聚焦咖啡店。",
      en: "Kept your earlier pick and added P. COFFEE ROASTER as the next stop. Both pins are framed on the map with focus on the cafe.",
      ja: "これまでの選択を残したまま P. COFFEE ROASTER を次の立ち寄り先に追加しました。選んだピンをまとめて表示します。",
      ko: "기존 선택을 유지하고 P. COFFEE ROASTER를 다음 코스로 추가했어요. 선택한 핀이 지도에 함께 표시되고 카페에 초점이 맞춰집니다.",
    },
  },
  {
    id: "jingmei_swap_goose",
    guideSlug: "taipei-jingmei-food",
    isEntry: false,
    selectionAction: "replace-first",
    visibleMode: "guide-all",
    mapViewportMode: "selected",
    candidatePlaceIds: [JINGMEI_GOOSE_ID],
    primaryPlaceId: JINGMEI_GOOSE_ID,
    nextScenarioIds: [
      "jingmei_add_coffee",
      "jingmei_curry",
      "jingmei_swap_pancake",
      "jingmei_all",
    ],
    label: {
      "zh-Hant": "改選鵝媽媽鵝肉",
      "zh-Hans": "改选鹅妈妈鹅肉",
      en: "Switch to 鵝媽媽 Goose",
      ja: "1軒目を鵝媽媽に変更",
      ko: "1번째를 鵝媽媽로 변경",
    },
    answer: {
      "zh-Hant": "已將第 1 站改為景後街的鵝媽媽鵝肉切仔麵，若原本已有第 2 站會一併保留。",
      "zh-Hans": "已将第 1 站改为景后街的鹅妈妈鹅肉切仔面，若原本已有第 2 站会一并保留。",
      en: "Updated Stop 1 to 鵝媽媽鵝肉切仔麵 on Jinghou St while keeping any non-duplicate second stop.",
      ja: "1軒目を「鵝媽媽鵝肉切仔麵」へ変更しました。重複しない2軒目はそのまま残ります。",
      ko: "1번째 코스를 '鵝媽媽鵝肉切仔麵'으로 바꿨어요. 중복되지 않는 2번째 코스는 그대로 유지됩니다.",
    },
  },
  {
    id: "jingmei_swap_pasta",
    guideSlug: "taipei-jingmei-food",
    isEntry: false,
    selectionAction: "replace-first",
    visibleMode: "guide-all",
    mapViewportMode: "selected",
    candidatePlaceIds: [JINGMEI_MINT_PASTA_ID],
    primaryPlaceId: JINGMEI_MINT_PASTA_ID,
    nextScenarioIds: [
      "jingmei_add_coffee",
      "jingmei_curry",
      "jingmei_all",
    ],
    label: {
      "zh-Hant": "改選 Mint Pasta",
      "zh-Hans": "改选 Mint Pasta",
      en: "Switch to Mint Pasta",
      ja: "1軒目を Mint Pasta に変更",
      ko: "1번째를 Mint Pasta로 변경",
    },
    answer: {
      "zh-Hant": "已將第 1 站改為景興路巷內的 Mint Pasta 綠薄荷麵食坊，平價義大利麵且可免費加麵加飯。",
      "zh-Hans": "已将第 1 站改为景兴路巷内的 Mint Pasta 绿薄荷面食坊，平价意大利面且可免费加面加饭。",
      en: "Updated Stop 1 to Mint Pasta 綠薄荷麵食坊—an affordable neighborhood pasta spot with free extra noodles or rice.",
      ja: "1軒目を「Mint Pasta 綠薄荷麵食坊」に変更しました。無料の大盛り対応がうれしい定番パスタ店です。",
      ko: "1번째 코스를 'Mint Pasta 綠薄荷麵食坊'으로 바꿨어요. 면·밥 무료 추가가 가능한 가성비 파스타 가게입니다.",
    },
  },
  {
    id: "jingmei_swap_pancake",
    guideSlug: "taipei-jingmei-food",
    isEntry: false,
    selectionAction: "replace-first",
    visibleMode: "guide-all",
    mapViewportMode: "selected",
    candidatePlaceIds: [JINGMEI_DANBING_ID],
    primaryPlaceId: JINGMEI_DANBING_ID,
    nextScenarioIds: [
      "jingmei_add_coffee",
      "jingmei_curry",
      "jingmei_all",
    ],
    label: {
      "zh-Hant": "想吃酥脆蛋餅",
      "zh-Hans": "想吃酥脆蛋饼",
      en: "Crispy egg pancake",
      ja: "サクサク蛋餅が食べたい",
      ko: "바삭한 단빙이 먹고 싶어요",
    },
    answer: {
      "zh-Hant": "已聚焦景美夜市中段的小旺仔宜蘭蛋餅，薄脆方形餅皮包滿高麗菜，現煎建議趁熱配辣醬。",
      "zh-Hans": "已聚焦景美夜市中段的小旺仔宜兰蛋饼，薄脆方形饼皮包满高丽菜，现煎建议趁热配辣酱。",
      en: "Focused on 小旺仔宜蘭蛋餅 in Jingmei Night Market—thin crispy square crepe packed with cabbage, best hot with chili sauce.",
      ja: "景美夜市中ほどの「小旺仔宜蘭蛋餅」にフォーカスしました。薄焼きサクサク生地にキャベツたっぷりです。",
      ko: "징메이 야시장의 '小旺仔宜蘭蛋餅'을 비췄어요. 얇고 바삭한 반죽 안에 양배추가 듬뿍 들어갑니다.",
    },
  },
  {
    id: "jingmei_late_night_none",
    guideSlug: "taipei-jingmei-food",
    isEntry: false,
    selectionAction: "filter-only",
    visibleMode: "candidates",
    mapViewportMode: "all-visible",
    candidatePlaceIds: [],
    allowZeroResults: true,
    nextScenarioIds: ["jingmei_all", "jingmei_curry", "jingmei_add_coffee"],
    label: {
      "zh-Hant": "想找深夜拉麵",
      "zh-Hans": "想找深夜拉面",
      en: "Late-night ramen?",
      ja: "深夜ラーメンはある？",
      ko: "심야 라멘집 있나요?",
    },
    answer: {
      "zh-Hant": "這篇還沒有符合的店。已為你保留目前選好的店家，可以清除條件回到景美 6 家或逛完整地圖。",
      "zh-Hans": "这篇还没有符合的店。已为你保留当前选好的店铺，可以清除条件回到景美 6 家或逛完整地图。",
      en: "No matching spots in this guide yet. Your selected places are kept—clear the filter to return to the 6 Jingmei spots or browse the full map.",
      ja: "このガイドには該当するお店がまだありません。選択済みのお店はそのまま保持しています。",
      ko: "이 가이드에는 조건에 맞는 가게가 아직 없습니다. 선택해 둔 가게는 그대로 유지되며 조건을 초기화해 돌아갈 수 있습니다.",
    },
  },
]);

/**
 * Validates geographic coordinates. Rejects non-numbers, NaN, Infinity,
 * out-of-range coordinates, and Null Island (0, 0).
 */
export function isValidAskSavvyCoord(lat: unknown, lng: unknown): boolean {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

/**
 * Computes the canonical planner save key `ed-<guideSlug>-<1-based originalIndex>`
 * matching InteractivePhotoMap & TravelGuideViews. Never renumber after filter/reorder.
 */
export function buildEditorialSaveKey(guideSlug: string, originalIndex: number): string {
  const cleanSlug = String(guideSlug).trim();
  if (!cleanSlug) {
    throw new Error("buildEditorialSaveKey requires a non-empty guideSlug");
  }
  if (!Number.isInteger(originalIndex) || originalIndex < 1) {
    throw new Error(`buildEditorialSaveKey requires a 1-based positive integer index, got ${String(originalIndex)}`);
  }
  return `ed-${cleanSlug}-${originalIndex}`;
}

/**
 * Resolves the canonical published URL for a travel guide in the requested locale,
 * falling back to an actually published route when a locale translation does not exist yet.
 */
export function resolveAskSavvyGuideHref(guide: RawTravelGuideJson, locale: SiteLang): string {
  if (locale === "zh-Hans" && (guide.zhHans || !guide.enOnly)) {
    return `/zh-cn/travel/${guide.slug}`;
  }
  if (locale === "en" && guide.en) {
    return `/en/travel/${guide.slug}`;
  }
  if (locale === "ja" && guide.ja) {
    return `/ja/travel/${guide.slug}`;
  }
  if (locale === "ko" && guide.ko) {
    return `/ko/travel/${guide.slug}`;
  }
  if (!guide.enOnly) {
    return `/zh-tw/travel/${guide.slug}`;
  }
  return `/en/travel/${guide.slug}`;
}

function inferCityEn(city: string): string {
  const trimmed = city.trim();
  if (Object.hasOwn(CITY_EN_MAP, trimmed)) {
    return CITY_EN_MAP[trimmed];
  }
  return trimmed;
}

function normalizePlaceFromGuide(
  guide: RawTravelGuideJson,
  rawPlace: RawTravelPlaceJson,
  zeroBasedIndex: number,
  locale: SiteLang,
  guideHref: string,
  guideTitle: string,
): AskSavvyPlace | null {
  const placeId = typeof rawPlace.placeId === "string" ? rawPlace.placeId.trim() : "";
  const originalName = typeof rawPlace.name === "string" ? rawPlace.name.trim() : "";
  if (!placeId || !originalName) return null;

  const originalIndex = zeroBasedIndex + 1;
  const isZhHans = locale === "zh-Hans";
  const isIntl = locale === "en" || locale === "ja" || locale === "ko";

  const rawCuration = (rawPlace.curation ?? "").trim();
  const rawCurationEn = (rawPlace.curationEn ?? "").trim();
  const hasDistinctEnCuration = Boolean(rawCurationEn) && rawCurationEn !== rawCuration;
  const hasLocaleGuideTranslation =
    (locale === "en" && Boolean(guide.en)) ||
    (locale === "ja" && Boolean(guide.ja)) ||
    (locale === "ko" && Boolean(guide.ko));

  const isOriginalLanguageFallback =
    isIntl && !hasLocaleGuideTranslation && !hasDistinctEnCuration;

  const curation = isIntl
    ? hasDistinctEnCuration
      ? rawCurationEn
      : rawCuration
    : isZhHans
      ? toZhHans(rawCuration)
      : rawCuration;

  const rawMetro = (rawPlace.metro ?? "").trim();
  const rawMetroEn = (rawPlace.metroEn ?? "").trim();
  const metro = isIntl
    ? rawMetroEn && rawMetroEn !== rawMetro
      ? rawMetroEn
      : rawMetro
    : isZhHans
      ? toZhHans(rawMetro)
      : rawMetro;

  const rawCategory = (rawPlace.category ?? "").trim();
  const rawCategoryEn = (rawPlace.categoryEn ?? "").trim();
  const category = isIntl
    ? rawCategoryEn && rawCategoryEn !== rawCategory
      ? rawCategoryEn
      : rawCategory
    : isZhHans
      ? toZhHans(rawCategory)
      : rawCategory;

  const rawMapLabel = (rawPlace.mapLabel ?? "").trim();
  const rawMapLabelEn = (rawPlace.mapLabelEn ?? "").trim();
  const mapLabel = isIntl
    ? rawMapLabelEn || "Open in Apple Maps"
    : isZhHans
      ? toZhHans(rawMapLabel || "Apple 地图查看位置")
      : rawMapLabel || "Apple 地圖查看位置";

  const hasValidCoords = isValidAskSavvyCoord(rawPlace.lat, rawPlace.lng);
  const fallbackSlideImg = guide.images?.[originalIndex]?.src ?? null;
  const photoSrc =
    typeof rawPlace.photoSrc === "string" && rawPlace.photoSrc.trim().length > 0
      ? rawPlace.photoSrc.trim()
      : fallbackSlideImg;

  const cityDisplay = isZhHans ? toZhHans(guide.city) : guide.city;

  return {
    placeId,
    saveKey: buildEditorialSaveKey(guide.slug, originalIndex),
    guideSlug: guide.slug,
    guideTitle,
    guideHref,
    city: cityDisplay,
    cityEn: inferCityEn(guide.city),
    originalIndex,
    indexLabel: String(originalIndex).padStart(2, "0"),
    originalName,
    displayName: originalName,
    metro,
    category,
    curation,
    localAddress: (rawPlace.localAddress || rawPlace.formattedAddress || "").trim(),
    mapHref: (rawPlace.mapHref ?? "").trim(),
    mapLabel,
    photoSrc,
    rating: typeof rawPlace.rating === "number" && Number.isFinite(rawPlace.rating) ? rawPlace.rating : null,
    reviewCount:
      typeof rawPlace.reviewCount === "number" && Number.isFinite(rawPlace.reviewCount)
        ? rawPlace.reviewCount
        : null,
    lat: hasValidCoords ? (rawPlace.lat as number) : null,
    lng: hasValidCoords ? (rawPlace.lng as number) : null,
    hasValidCoords,
    isOriginalLanguageFallback,
    originalLanguageCode: guide.enOnly ? "en" : "zh-Hant",
  };
}

export interface LoadAskSavvyDatasetOptions {
  locale?: SiteLang;
  guidesBySlug?: Readonly<Record<string, RawTravelGuideJson>>;
  scenarioConfigs?: readonly AskSavvyScenarioConfig[];
}

const BANNED_RECORD_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "tostring",
  "valueof",
  "hasownproperty",
]);

function isSafeRecordKey(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length > 0 && !BANNED_RECORD_KEYS.has(trimmed.toLowerCase());
}

/**
 * Loads only the public guide data needed for configured Ask Savvy scenarios.
 * Any scenario whose source guide file/data is missing or whose required placeIds
 * do not resolve is strictly excluded so the UI never exposes unavailable options.
 * Returns only plain objects (Object.prototype) so the dataset is RSC-serializable.
 */
export function loadAskSavvyDataset(options: LoadAskSavvyDatasetOptions = {}): AskSavvyDataset {
  const locale: SiteLang = options.locale ?? "zh-Hant";
  const sourceGuides = options.guidesBySlug ?? BUNDLED_TRAVEL_GUIDES;
  const configs = options.scenarioConfigs ?? ASK_SAVVY_SCENARIO_CONFIGS;
  const isZhHans = locale === "zh-Hans";

  const guidesBySlug: Record<string, AskSavvyGuideSummary> = {};
  const placesById: Record<string, AskSavvyPlace> = {};
  const guidePlaceIdSets = new Map<string, Set<string>>();

  // 1. Index only guides actually referenced by configs AND present in sourceGuides.
  const referencedSlugs = new Set<string>();
  for (const cfg of configs) {
    if (isSafeRecordKey(cfg.guideSlug)) {
      referencedSlugs.add(cfg.guideSlug);
    }
  }

  for (const slug of referencedSlugs) {
    if (!Object.hasOwn(sourceGuides, slug)) continue;
    const rawGuide = sourceGuides[slug];
    if (!rawGuide || rawGuide.slug !== slug || !Array.isArray(rawGuide.places) || rawGuide.places.length === 0) {
      continue;
    }

    const guideHref = resolveAskSavvyGuideHref(rawGuide, locale);
    const localizedGuideTitle =
      locale === "zh-Hans"
        ? rawGuide.zhHans?.title ?? toZhHans(rawGuide.title)
        : locale === "en"
          ? rawGuide.en?.title ?? rawGuide.title
          : locale === "ja"
            ? rawGuide.ja?.title ?? rawGuide.title
            : locale === "ko"
              ? rawGuide.ko?.title ?? rawGuide.title
              : rawGuide.title;

    const normalizedPlaces: AskSavvyPlace[] = [];
    const idSet = new Set<string>();
    let mappedPlacesCount = 0;

    rawGuide.places.forEach((rawPlace, zeroIdx) => {
      const normalized = normalizePlaceFromGuide(
        rawGuide,
        rawPlace,
        zeroIdx,
        locale,
        guideHref,
        localizedGuideTitle,
      );
      if (!normalized || !isSafeRecordKey(normalized.placeId) || idSet.has(normalized.placeId)) {
        return;
      }
      idSet.add(normalized.placeId);
      normalizedPlaces.push(normalized);
      placesById[normalized.placeId] = normalized;
      if (normalized.hasValidCoords) {
        mappedPlacesCount += 1;
      }
    });

    if (normalizedPlaces.length === 0) continue;

    guidesBySlug[slug] = {
      slug,
      stationSlug: rawGuide.stationSlug ?? null,
      title: localizedGuideTitle,
      city: isZhHans ? toZhHans(rawGuide.city) : rawGuide.city,
      cityEn: inferCityEn(rawGuide.city),
      region: isZhHans ? toZhHans(rawGuide.region) : rawGuide.region,
      guideHref,
      totalPlacesCount: normalizedPlaces.length,
      mappedPlacesCount,
      places: normalizedPlaces,
    };
    guidePlaceIdSets.set(slug, idSet);
  }

  // 2. Materialize valid scenarios (drop any scenario whose guide is missing or whose required placeIds fail to resolve).
  const tentativeScenarios: AskSavvyScenario[] = [];
  const validScenarioIds = new Set<string>();

  for (const cfg of configs) {
    if (!isSafeRecordKey(cfg.id) || validScenarioIds.has(cfg.id)) continue;
    const guide = Object.hasOwn(guidesBySlug, cfg.guideSlug) ? guidesBySlug[cfg.guideSlug] : undefined;
    const idSet = guidePlaceIdSets.get(cfg.guideSlug);
    if (!guide || !idSet) continue;

    const resolvedCandidates = cfg.candidatePlaceIds.filter((pid) => idSet.has(pid));
    const allowZero = Boolean(cfg.allowZeroResults);
    if (!allowZero && resolvedCandidates.length === 0) continue;
    if (cfg.primaryPlaceId && !idSet.has(cfg.primaryPlaceId)) continue;

    const primaryPlaceId = cfg.primaryPlaceId ?? resolvedCandidates[0] ?? null;
    validScenarioIds.add(cfg.id);

    tentativeScenarios.push({
      id: cfg.id,
      guideSlug: cfg.guideSlug,
      isEntry: cfg.isEntry,
      selectionAction: cfg.selectionAction,
      visibleMode: cfg.visibleMode,
      mapViewportMode: cfg.mapViewportMode,
      candidatePlaceIds: resolvedCandidates,
      primaryPlaceId,
      allowZeroResults: allowZero,
      nextScenarioIds: cfg.nextScenarioIds,
      label: cfg.label[locale] ?? cfg.label["zh-Hant"],
      answer: cfg.answer[locale] ?? cfg.answer["zh-Hant"],
    });
  }

  // 3. Prune dangling nextScenarioIds so UI never renders dead follow-up chips.
  const scenariosById: Record<string, AskSavvyScenario> = {};
  const entryScenarioIds: string[] = [];

  for (const scenario of tentativeScenarios) {
    const filteredNext = scenario.nextScenarioIds.filter((nextId) => validScenarioIds.has(nextId));
    const finalized: AskSavvyScenario = {
      ...scenario,
      nextScenarioIds: filteredNext,
    };
    scenariosById[finalized.id] = finalized;
    if (finalized.isEntry) {
      entryScenarioIds.push(finalized.id);
    }
  }

  const defaultGuideSlug =
    entryScenarioIds.length > 0
      ? scenariosById[entryScenarioIds[0]].guideSlug
      : Object.keys(guidesBySlug)[0] ?? null;

  return {
    locale,
    defaultGuideSlug,
    guidesBySlug,
    entryScenarioIds,
    scenariosById,
    placesById,
  };
}
