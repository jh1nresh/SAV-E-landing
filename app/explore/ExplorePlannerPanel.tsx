"use client";
import SectionMark from "../components/SectionMark";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { hrefWithLang, pickLang, type SiteLang } from "../site";
import { useSiteLang } from "../SiteChrome";
import {
  MAX_DAYS_PER_TRIP,
  MAX_STOP_NOTE_LEN,
  MAX_TRIP_CITY_LEN,
  MAX_TRIP_TITLE_LEN,
  PLANNER_CLOCK_ZONES,
  PLANNER_CURRENCIES,
  PLANNER_FX_DATE,
  PLANNER_SEED_PLACES,
  SEED_TRIP_LOCALIZED_TITLES,
  SHANGHAI_STREET_PINS,
  addDayToTrip,
  addStopToTripDay,
  cloneSeedTrips,
  convertCurrency,
  createPlannerTrip,
  deletePlannerTrip,
  loadCustomPlannerPlaces,
  loadPlannerTrips,
  parsePlannerHashRoute,
  removeStopFromTripDay,
  reorderStopInTripDay,
  resolvePocketCityPreview,
  resolvePocketCityScene,
  resolveTripCover,
  sanitizePlannerText,
  sanitizePlannerUrl,
  saveCustomPlannerPlaces,
  savePlannerTrips,
  updateTripStopNote,
  type CurrencyCode,
  type PlannerHashAction,
  type PlannerPlace,
  type PlannerTrip,
} from "./planner-data";

const PLANNER_COPY = {
  title: {
    "zh-Hant": "行程規劃",
    "zh-Hans": "行程规划与旅行工具",
    en: "Trip Planner & Travel Tools",
    ja: "旅程プランナー・旅行ツール",
    ko: "여행 일정 플래너 & 도구",
  },
  lead: {
    "zh-Hant":
      "把想去的店排進每日路線，行程會保存在這台裝置。",
    "zh-Hans":
      "免登录即可在浏览器把收藏的好店排进每日路线，数据保存在本地，并附参考换汇与城市时间。",
    en: "Organize saved spots into day-by-day routes right in your browser with local storage, offline FX rates, and world clocks.",
    ja: "ログイン不要で保存スポットを日別ルートに整理。ローカル保存・参考為替・世界時計も利用できます。",
    ko: "로그인 없이 저장한 맛집을 일별 코스로 정리하세요. 브라우저 로컬 저장, 환율 계산기, 세계 시계를 제공합니다.",
  },
  newTrip: {
    "zh-Hant": "新增行程",
    "zh-Hans": "新建行程",
    en: "New trip",
    ja: "新しい旅程",
    ko: "새 일정 만들기",
  },
  cancel: {
    "zh-Hant": "取消",
    "zh-Hans": "取消",
    en: "Cancel",
    ja: "キャンセル",
    ko: "취소",
  },
  createTripSubmit: {
    "zh-Hant": "建立行程",
    "zh-Hans": "创建行程",
    en: "Create trip",
    ja: "旅程を作成",
    ko: "일정 생성",
  },
  tripTitleLabel: {
    "zh-Hant": "行程名稱",
    "zh-Hans": "行程名称",
    en: "Trip title",
    ja: "旅程タイトル",
    ko: "일정 이름",
  },
  tripTitlePlaceholder: {
    "zh-Hant": "例如：東京三天拉麵與咖啡散步",
    "zh-Hans": "例如：东京三天拉面与咖啡散步",
    en: "e.g. 3 days in Tokyo",
    ja: "例：東京3日間グルメ散歩",
    ko: "예: 도쿄 3일 맛집 산책",
  },
  tripCityLabel: {
    "zh-Hant": "主要城市",
    "zh-Hans": "主要城市",
    en: "City",
    ja: "都市",
    ko: "도시",
  },
  tripCityPlaceholder: {
    "zh-Hant": "台北、上海、東京…",
    "zh-Hans": "台北、上海、东京…",
    en: "Taipei, Shanghai, Tokyo...",
    ja: "台北・上海・東京…",
    ko: "타이베이, 상하이, 도쿄...",
  },
  tripDaysLabel: {
    "zh-Hant": "天數",
    "zh-Hans": "天数",
    en: "Days",
    ja: "日数",
    ko: "일수",
  },
  myTrips: {
    "zh-Hant": "我的行程",
    "zh-Hans": "我的行程",
    en: "My trips",
    ja: "マイ旅程",
    ko: "내 일정",
  },
  searchTripsPlaceholder: {
    "zh-Hant": "搜尋行程、城市或地點…",
    "zh-Hans": "搜索行程、城市或地点…",
    en: "Search trips, cities, or stops...",
    ja: "旅程・都市・スポットを検索…",
    ko: "일정, 도시, 장소 검색...",
  },
  viewGrid: {
    "zh-Hant": "格狀",
    "zh-Hans": "网格",
    en: "Grid",
    ja: "グリッド",
    ko: "격자",
  },
  viewList: {
    "zh-Hant": "列表",
    "zh-Hans": "列表",
    en: "List",
    ja: "リスト",
    ko: "목록",
  },
  backToTrips: {
    "zh-Hant": "← 返回所有行程",
    "zh-Hans": "← 返回所有行程",
    en: "← All trips",
    ja: "← 旅程一覧に戻る",
    ko: "← 모든 일정으로",
  },
  deleteTrip: {
    "zh-Hant": "刪除行程",
    "zh-Hans": "删除行程",
    en: "Delete trip",
    ja: "旅程を削除",
    ko: "일정 삭제",
  },
  restoreSamples: {
    "zh-Hant": "還原範例行程",
    "zh-Hans": "恢复示例行程",
    en: "Restore sample trips",
    ja: "サンプル旅程を復元",
    ko: "샘플 일정 복원",
  },
  dailyRoute: {
    "zh-Hant": "每日路線",
    "zh-Hans": "每日路线",
    en: "Day-by-day route",
    ja: "日別ルート",
    ko: "일별 코스",
  },
  addDay: {
    "zh-Hant": "+ 新增一天",
    "zh-Hans": "+ 新增一天",
    en: "+ Add day",
    ja: "+ 日程を追加",
    ko: "+ 하루 추가",
  },
  emptyDay: {
    "zh-Hant": "這一天尚未安排地點，從下方清單加入或直接輸入店名。",
    "zh-Hans": "这一天尚未安排地点，从下方列表加入或直接输入店名。",
    en: "No stops planned for this day yet. Pick a curated spot or type your own below.",
    ja: "この日のスポットはまだありません。下から追加してください。",
    ko: "아직 일정이 없습니다. 아래에서 장소를 선택하거나 직접 입력하세요.",
  },
  pickStopPlaceholder: {
    "zh-Hant": "選擇收錄地點…",
    "zh-Hans": "选择收录地点…",
    en: "Choose a saved spot...",
    ja: "スポットを選択…",
    ko: "저장된 장소 선택...",
  },
  customStopPlaceholder: {
    "zh-Hant": "或輸入自訂店名（如：阜杭豆漿）",
    "zh-Hans": "或输入自定义店名（如：阜杭豆浆）",
    en: "Or type a custom stop name",
    ja: "または店名を直接入力",
    ko: "또는 가게 이름을 직접 입력",
  },
  addStop: {
    "zh-Hant": "加入",
    "zh-Hans": "加入",
    en: "Add",
    ja: "追加",
    ko: "추가",
  },
  moveUp: {
    "zh-Hant": "上移",
    "zh-Hans": "上移",
    en: "Move up",
    ja: "上へ",
    ko: "위로",
  },
  moveDown: {
    "zh-Hant": "下移",
    "zh-Hans": "下移",
    en: "Move down",
    ja: "下へ",
    ko: "아래로",
  },
  removeStop: {
    "zh-Hant": "移出",
    "zh-Hans": "移出",
    en: "Remove",
    ja: "削除",
    ko: "삭제",
  },
  notePlaceholder: {
    "zh-Hant": "備註：預訂時間、必點招牌或避開尖峰…",
    "zh-Hans": "备注：预订时间、必点招牌或错峰提醒…",
    en: "Note: timing, must-order dish, or queue tip...",
    ja: "メモ：予約時間・名物メニュー・混雑回避…",
    ko: "메모: 방문 시간, 추천 메뉴, 대기 팁...",
  },
  readGuide: {
    "zh-Hant": "看攻略 ↗",
    "zh-Hans": "看攻略 ↗",
    en: "Read guide ↗",
    ja: "ガイドを見る ↗",
    ko: "가이드 보기 ↗",
  },
  pocketCityLink: {
    "zh-Hant": "打開街區互動模型 ↗",
    "zh-Hans": "打开街区互动模型 ↗",
    en: "Open Pocket City preview ↗",
    ja: "街区モデルを開く ↗",
    ko: "포켓 시티 미리보기 ↗",
  },
  allDaysMap: {
    "zh-Hant": "全程街圖",
    "zh-Hans": "全程街图",
    en: "All days",
    ja: "全日程",
    ko: "전체 일정",
  },
  shanghaiMapTitle: {
    "zh-Hant": "上海街區路線圖",
    "zh-Hans": "上海街区路线图",
    en: "Shanghai Street Map",
    ja: "上海エリアマップ",
    ko: "상하이 거리 지도",
  },
  toolsSummary: {
    "zh-Hant": "旅行小工具：參考換匯・城市時間",
    "zh-Hans": "旅行小工具：参考换汇・城市时间",
    en: "Travel tools: Currency converter & world clocks",
    ja: "旅行ツール：参考為替レート・世界時計",
    ko: "여행 도구: 환율 계산기 · 세계 시계",
  },
  fxTitle: {
    "zh-Hant": "旅行換匯",
    "zh-Hans": "旅行换汇",
    en: "Currency converter",
    ja: "為替換算",
    ko: "환율 계산기",
  },
  fxAmount: {
    "zh-Hant": "換算金額",
    "zh-Hans": "换算金额",
    en: "Amount",
    ja: "金額",
    ko: "금액",
  },
  fxResult: {
    "zh-Hant": "換算結果",
    "zh-Hans": "换算结果",
    en: "Result",
    ja: "換算結果",
    ko: "환산 결과",
  },
  fxSwap: {
    "zh-Hant": "交換幣別",
    "zh-Hans": "交换币别",
    en: "Swap currencies",
    ja: "通貨を入れ替え",
    ko: "통화 바꾸기",
  },
  fxSource: {
    "zh-Hant": "來源幣別",
    "zh-Hans": "来源币别",
    en: "From currency",
    ja: "元の通貨",
    ko: "기준 통화",
  },
  fxTarget: {
    "zh-Hant": "目標幣別",
    "zh-Hans": "目标币别",
    en: "To currency",
    ja: "換算先通貨",
    ko: "대상 통화",
  },
  fxCredit: {
    "zh-Hant": `參考匯率 · ${PLANNER_FX_DATE} ↗`,
    "zh-Hans": `参考汇率 · ${PLANNER_FX_DATE} ↗`,
    en: `Reference rates · ${PLANNER_FX_DATE} ↗`,
    ja: `参考レート · ${PLANNER_FX_DATE} ↗`,
    ko: `참고 환율 · ${PLANNER_FX_DATE} ↗`,
  },
  clocksTitle: {
    "zh-Hant": "城市時間",
    "zh-Hans": "城市时间",
    en: "World clocks",
    ja: "世界時計",
    ko: "세계 시계",
  },
  noTripsMatch: {
    "zh-Hant": "找不到符合的行程，試著清除關鍵字或建立新行程。",
    "zh-Hans": "找不到符合的行程，试试清除关键词或新建行程。",
    en: "No trips match your search. Try another keyword or create a new trip.",
    ja: "一致する旅程が見つかりません。検索条件を変えるか新しく作成してください。",
    ko: "일치하는 일정이 없습니다. 검색어를 바꾸거나 새 일정을 만들어 보세요.",
  },
  discoverHint: {
    "zh-Hant": "也可以在「探索口碑」分頁直接把核實好店一鍵加入行程。",
    "zh-Hans": "也可以在「探索口碑」标签页直接把核实好店一键加入行程。",
    en: "Tip: you can also add verified spots directly from the Explore tab.",
    ja: "ヒント：「探索」タブから認証済みスポットを直接旅程に追加できます。",
    ko: "팁: 탐색 탭에서 검증된 맛집을 일정에 바로 추가할 수도 있습니다.",
  },
  switchToDiscover: {
    "zh-Hant": "去探索無業配好店 →",
    "zh-Hans": "去探索无广好店 →",
    en: "Browse verified spots →",
    ja: "認証スポットを探す →",
    ko: "검증된 맛집 둘러보기 →",
  },
  storageError: {
    "zh-Hant": "瀏覽器儲存空間無法寫入或已滿，這次修改尚未儲存。請檢查私密瀏覽設定或清理空間後再試。",
    "zh-Hans": "浏览器存储空间无法写入或已满，本次修改尚未保存。请检查无痕模式设置或清理空间后再试。",
    en: "Browser storage is unavailable or full, so this change could not be saved. Check private-browsing settings or free up space and try again.",
    ja: "ブラウザの保存領域が利用できないか上限に達しているため、変更を保存できませんでした。プライベートブラウズ設定や空き容量を確認してください。",
    ko: "브라우저 저장소를 사용할 수 없거나 용량이 가득 차 변경 사항을 저장하지 못했습니다. 시크릿 모드 설정이나 저장 공간을 확인한 뒤 다시 시도해 주세요.",
  },
  dismissAlert: {
    "zh-Hant": "關閉提醒",
    "zh-Hans": "关闭提示",
    en: "Dismiss warning",
    ja: "警告を閉じる",
    ko: "알림 닫기",
  },
} as const;

function formatDayLabel(dayIndex: number, lang: SiteLang): string {
  const n = dayIndex + 1;
  switch (lang) {
    case "en":
      return `Day ${n}`;
    case "ja":
      return `${n}日目`;
    case "ko":
      return `${n}일차`;
    default:
      return `第 ${n} 天`;
  }
}

function formatTripSummary(daysCount: number, stopsCount: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `${daysCount} ${daysCount === 1 ? "day" : "days"} · ${stopsCount} ${stopsCount === 1 ? "stop" : "stops"}`;
    case "ja":
      return `${daysCount}日間 · ${stopsCount}スポット`;
    case "ko":
      return `${daysCount}일 · ${stopsCount}곳`;
    case "zh-Hans":
      return `${daysCount} 天 · ${stopsCount} 个地点`;
    default:
      return `${daysCount} 天 · ${stopsCount} 個地點`;
  }
}

function resolveTripDisplayTitle(trip: PlannerTrip, lang: SiteLang): string {
  if (Object.hasOwn(SEED_TRIP_LOCALIZED_TITLES, trip.id)) {
    const seedLocalized = SEED_TRIP_LOCALIZED_TITLES[trip.id];
    if (trip.title === seedLocalized["zh-Hant"]) {
      return pickLang(seedLocalized, lang);
    }
  }
  return trip.title;
}

function formatClock(timeZone: string, now: Date): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
  } catch {
    return "--:--";
  }
}

export interface ExplorePlannerPanelProps {
  initialHashRoute?: Exclude<PlannerHashAction, { kind: "app" }> | null;
  onSwitchToDiscover: () => void;
}

export default function ExplorePlannerPanel({
  initialHashRoute,
  onSwitchToDiscover,
}: ExplorePlannerPanelProps) {
  const { lang } = useSiteLang();
  const preferEn = lang === "en" || lang === "ja" || lang === "ko";

  const [trips, setTrips] = useState<PlannerTrip[]>(() => loadPlannerTrips());
  const [customPlaces, setCustomPlaces] = useState<Record<string, PlannerPlace>>(() =>
    loadCustomPlannerPlaces(),
  );
  const [activeTripId, setActiveTripId] = useState<string | null>(() =>
    initialHashRoute?.kind === "trip" ? initialHashRoute.tripId : null,
  );
  const [showCreateForm, setShowCreateForm] = useState<boolean>(
    () => initialHashRoute?.kind === "new-trip",
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [storageError, setStorageError] = useState<boolean>(false);

  // Create form state
  const [newTitle, setNewTitle] = useState<string>("");
  const [newCity, setNewCity] = useState<string>("台北");
  const [newDaysCount, setNewDaysCount] = useState<number>(2);

  // Active trip day-editor state
  const [selectedMapDay, setSelectedMapDay] = useState<number>(-1);
  const [daySelectValue, setDaySelectValue] = useState<Record<number, string>>({});
  const [dayCustomInput, setDayCustomInput] = useState<Record<number, string>>({});

  // FX converter state
  const [fxAmount, setFxAmount] = useState<string>("100");
  const [fxFrom, setFxFrom] = useState<CurrencyCode>("TWD");
  const [fxTo, setFxTo] = useState<CurrencyCode>("CNY");

  // Live world clocks
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Re-sync if hash changes while planner is open (#trip/<id>, #new-trip, #trips)
  useEffect(() => {
    const syncHash = () => {
      const action = parsePlannerHashRoute(window.location.hash);
      if (!action || action.kind === "app") return;
      if (action.kind === "new-trip") {
        setActiveTripId(null);
        setShowCreateForm(true);
      } else if (action.kind === "trip") {
        setShowCreateForm(false);
        setActiveTripId(action.tripId);
      } else if (action.kind === "trips") {
        setActiveTripId(null);
        setShowCreateForm(false);
      }
    };
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  // Sync from storage in case Tab 1 appended a verified place before switching to Tab 2
  useEffect(() => {
    setTrips(loadPlannerTrips());
    setCustomPlaces(loadCustomPlannerPlaces());
  }, []);

  const placeById = useMemo(() => {
    const map = new Map<string, PlannerPlace>();
    for (const p of PLANNER_SEED_PLACES) map.set(p.id, p);
    for (const p of Object.values(customPlaces)) map.set(p.id, p);
    return map;
  }, [customPlaces]);

  const allLibraryPlaces = useMemo(() => [...placeById.values()], [placeById]);

  function commitTrips(next: PlannerTrip[]): boolean {
    if (!savePlannerTrips(next)) {
      setStorageError(true);
      return false;
    }
    setStorageError(false);
    setTrips(next);
    return true;
  }

  function handleCreateTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { trips: nextTrips, created } = createPlannerTrip(trips, {
      title: newTitle,
      city: newCity || (preferEn ? "Taipei" : "台北"),
      daysCount: newDaysCount,
    });
    if (!created) return;
    if (!commitTrips(nextTrips)) return;
    setNewTitle("");
    setShowCreateForm(false);
    setActiveTripId(created.id);
    setSelectedMapDay(-1);
  }

  function handleDeleteTrip(tripId: string) {
    if (!commitTrips(deletePlannerTrip(trips, tripId))) return;
    if (activeTripId === tripId) {
      setActiveTripId(null);
    }
  }

  function handleRestoreSamples() {
    if (!commitTrips(cloneSeedTrips())) return;
    setActiveTripId(null);
  }

  function handleAddSelectedStop(tripId: string, dayIdx: number) {
    const stopId = daySelectValue[dayIdx]?.trim();
    if (!stopId) return;
    if (!commitTrips(addStopToTripDay(trips, tripId, dayIdx, stopId))) return;
    setDaySelectValue((prev) => ({ ...prev, [dayIdx]: "" }));
  }

  function handleAddCustomStop(tripId: string, dayIdx: number, tripCity: string) {
    const label = sanitizePlannerText(dayCustomInput[dayIdx] ?? "", MAX_TRIP_TITLE_LEN);
    if (!label) return;
    const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const newPlace: PlannerPlace = {
      id,
      name: label,
      city: tripCity,
      note: "",
    };
    const nextCustom: Record<string, PlannerPlace> = Object.assign(
      Object.create(null),
      customPlaces,
      { [id]: newPlace },
    );
    if (!saveCustomPlannerPlaces(nextCustom)) {
      setStorageError(true);
      return;
    }
    const nextTrips = addStopToTripDay(trips, tripId, dayIdx, id);
    if (!commitTrips(nextTrips)) {
      saveCustomPlannerPlaces(customPlaces);
      return;
    }
    setCustomPlaces(nextCustom);
    setDayCustomInput((prev) => ({ ...prev, [dayIdx]: "" }));
  }

  const activeTrip = useMemo(
    () => (activeTripId ? (trips.find((t) => t.id === activeTripId) ?? null) : null),
    [trips, activeTripId],
  );

  // Keep URL hash synchronized with the active trip / create form so reloads and shares stay accurate
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const desiredHash = activeTrip
        ? `#trip/${encodeURIComponent(activeTrip.id)}`
        : showCreateForm
          ? "#new-trip"
          : "";
      const currentHash = url.hash;
      if (desiredHash) {
        if (currentHash !== desiredHash) {
          url.hash = desiredHash;
          window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        }
      } else if (parsePlannerHashRoute(currentHash) !== null) {
        url.hash = "";
        window.history.replaceState(null, "", `${url.pathname}${url.search}`);
      }
    } catch {
      /* ignore history issues */
    }
  }, [activeTrip, showCreateForm]);

  const filteredTrips = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    if (!needle) return trips;
    return trips.filter((trip) => {
      const localizedTitle = resolveTripDisplayTitle(trip, lang).toLowerCase();
      if (
        trip.title.toLowerCase().includes(needle) ||
        localizedTitle.includes(needle) ||
        trip.city.toLowerCase().includes(needle)
      ) {
        return true;
      }
      return trip.days.some((day) =>
        day.some((stopId) => {
          const place = placeById.get(stopId);
          if (!place) return stopId.toLowerCase().includes(needle);
          return (
            place.name.toLowerCase().includes(needle) ||
            (place.nameEn?.toLowerCase().includes(needle) ?? false) ||
            place.note.toLowerCase().includes(needle)
          );
        }),
      );
    });
  }, [trips, searchQuery, lang, placeById]);

  const fxConverted = useMemo(
    () => convertCurrency(fxAmount, fxFrom, fxTo),
    [fxAmount, fxFrom, fxTo],
  );

  const activeTripStopsFlat = useMemo(() => {
    if (!activeTrip) return [];
    return [...new Set(activeTrip.days.flat())];
  }, [activeTrip]);

  const shanghaiPinsInTrip = useMemo(
    () => activeTripStopsFlat.filter((id) => Object.hasOwn(SHANGHAI_STREET_PINS, id)),
    [activeTripStopsFlat],
  );

  const activeTripPocketScene = useMemo(() => {
    if (!activeTrip) return null;
    const direct = resolvePocketCityScene(activeTrip.city);
    if (direct) return direct;
    for (const stopId of activeTripStopsFlat) {
      const p = placeById.get(stopId);
      if (p) {
        const scene = resolvePocketCityScene(p.city);
        if (scene) return scene;
      }
    }
    return null;
  }, [activeTrip, activeTripStopsFlat, placeById]);

  return (
    <section
      className="explore-planner"
      data-explore-panel="planner"
      aria-labelledby="explore-planner-heading"
    >
      {storageError && (
        <div className="explore-planner__alert" role="alert">
          <p>{pickLang(PLANNER_COPY.storageError, lang)}</p>
          <button
            type="button"
            className="explore-planner__alert-close"
            aria-label={pickLang(PLANNER_COPY.dismissAlert, lang)}
            onClick={() => setStorageError(false)}
          >
            ×
          </button>
        </div>
      )}
      {!activeTrip ? (
        <>
          <header className="explore-planner__head">
            <div className="explore-planner__head-copy">
              <h1 id="explore-planner-heading" className="explore-planner__title">
                {pickLang(PLANNER_COPY.title, lang)}<SectionMark kind="plan"/>
              </h1>
              <p className="explore-planner__lead">{pickLang(PLANNER_COPY.lead, lang)}</p>
            </div>
            <div className="explore-planner__head-actions">
              <button
                type="button"
                className="explore-planner__primary-btn"
                onClick={() => setShowCreateForm((prev) => !prev)}
                aria-expanded={showCreateForm}
              >
                {showCreateForm
                  ? pickLang(PLANNER_COPY.cancel, lang)
                  : `+ ${pickLang(PLANNER_COPY.newTrip, lang)}`}
              </button>
            </div>
          </header>

          {showCreateForm && (
            <form className="explore-planner__create" onSubmit={handleCreateTrip}>
              <div className="explore-planner__create-grid">
                <label className="explore-planner__field">
                  <span>{pickLang(PLANNER_COPY.tripTitleLabel, lang)}</span>
                  <input
                    type="text"
                    required
                    maxLength={MAX_TRIP_TITLE_LEN}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder={pickLang(PLANNER_COPY.tripTitlePlaceholder, lang)}
                    autoFocus
                  />
                </label>
                <label className="explore-planner__field">
                  <span>{pickLang(PLANNER_COPY.tripCityLabel, lang)}</span>
                  <input
                    type="text"
                    required
                    maxLength={MAX_TRIP_CITY_LEN}
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder={pickLang(PLANNER_COPY.tripCityPlaceholder, lang)}
                  />
                </label>
                <label className="explore-planner__field explore-planner__field--days">
                  <span>{pickLang(PLANNER_COPY.tripDaysLabel, lang)}</span>
                  <input
                    type="number"
                    min={1}
                    max={MAX_DAYS_PER_TRIP}
                    value={newDaysCount}
                    onChange={(e) => setNewDaysCount(Number(e.target.value))}
                  />
                </label>
              </div>
              <div className="explore-planner__create-actions">
                <button type="submit" className="explore-planner__primary-btn">
                  {pickLang(PLANNER_COPY.createTripSubmit, lang)}
                </button>
                <button
                  type="button"
                  className="explore-planner__ghost-btn"
                  onClick={() => setShowCreateForm(false)}
                >
                  {pickLang(PLANNER_COPY.cancel, lang)}
                </button>
              </div>
            </form>
          )}

          <div className="explore-planner__bar">
            <h2 className="explore-planner__section-title">
              {pickLang(PLANNER_COPY.myTrips, lang)}{" "}
              <span className="explore-planner__count">({filteredTrips.length})</span>
            </h2>
            <div className="explore-planner__controls">
              <input
                type="search"
                className="explore-planner__search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={pickLang(PLANNER_COPY.searchTripsPlaceholder, lang)}
                aria-label={pickLang(PLANNER_COPY.searchTripsPlaceholder, lang)}
              />
              <button
                type="button"
                className="explore-planner__toggle-btn"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode((prev) => (prev === "grid" ? "list" : "grid"))}
              >
                {viewMode === "list"
                  ? pickLang(PLANNER_COPY.viewGrid, lang)
                  : pickLang(PLANNER_COPY.viewList, lang)}
              </button>
            </div>
          </div>

          {filteredTrips.length === 0 ? (
            <div className="explore-planner__empty">
              <p>{pickLang(PLANNER_COPY.noTripsMatch, lang)}</p>
              <div className="explore-planner__empty-actions">
                {trips.length === 0 && (
                  <button
                    type="button"
                    className="explore-planner__ghost-btn"
                    onClick={handleRestoreSamples}
                  >
                    {pickLang(PLANNER_COPY.restoreSamples, lang)}
                  </button>
                )}
                <button
                  type="button"
                  className="explore-planner__primary-btn"
                  onClick={() => setShowCreateForm(true)}
                >
                  + {pickLang(PLANNER_COPY.newTrip, lang)}
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`explore-planner__grid${viewMode === "list" ? " explore-planner__grid--list" : ""}`}
            >
              {filteredTrips.map((trip) => {
                const cover = resolveTripCover(trip);
                const stopsCount = trip.days.reduce((sum, day) => sum + day.length, 0);
                const displayTitle = resolveTripDisplayTitle(trip, lang);
                return (
                  <article key={trip.id} className="explore-planner-card">
                    <button
                      type="button"
                      className="explore-planner-card__hit"
                      onClick={() => {
                        setActiveTripId(trip.id);
                        setSelectedMapDay(-1);
                      }}
                    >
                      <div className="explore-planner-card__media">
                        <img
                          src={cover.src}
                          alt={cover.alt}
                          width={640}
                          height={360}
                          loading="lazy"
                          decoding="async"
                          style={{ objectPosition: cover.objectPosition }}
                        />
                      </div>
                      <div className="explore-planner-card__body">
                        <span className="explore-planner-card__city">{trip.city}</span>
                        <h3 className="explore-planner-card__title">{displayTitle}</h3>
                        <p className="explore-planner-card__meta">
                          {formatTripSummary(trip.days.length, stopsCount, lang)}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      className="explore-planner-card__delete"
                      aria-label={`${pickLang(PLANNER_COPY.deleteTrip, lang)}: ${displayTitle}`}
                      onClick={() => handleDeleteTrip(trip.id)}
                    >
                      ×
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          <div className="explore-planner__synergy">
            <p>{pickLang(PLANNER_COPY.discoverHint, lang)}</p>
            <button
              type="button"
              className="explore-planner__link-btn"
              onClick={onSwitchToDiscover}
            >
              {pickLang(PLANNER_COPY.switchToDiscover, lang)}
            </button>
          </div>
        </>
      ) : (
        <article className="explore-planner-detail">
          <header className="explore-planner-detail__head">
            <div>
              <button
                type="button"
                className="explore-planner__back-btn"
                onClick={() => {
                  setActiveTripId(null);
                  setSelectedMapDay(-1);
                }}
              >
                {pickLang(PLANNER_COPY.backToTrips, lang)}
              </button>
              <h1 id="explore-planner-heading" className="explore-planner__title">
                {resolveTripDisplayTitle(activeTrip, lang)}
              </h1>
              <p className="explore-planner-detail__meta">
                {activeTrip.city} ·{" "}
                {formatTripSummary(
                  activeTrip.days.length,
                  activeTrip.days.reduce((sum, d) => sum + d.length, 0),
                  lang,
                )}
              </p>
            </div>
            <div className="explore-planner-detail__head-actions">
              {activeTripPocketScene && (
                <a
                  className="explore-planner__ghost-btn"
                  href={`/trips/pocket-city/${activeTripPocketScene}/index.html`}
                >
                  {pickLang(PLANNER_COPY.pocketCityLink, lang)}
                </a>
              )}
              <button
                type="button"
                className="explore-planner__danger-btn"
                onClick={() => handleDeleteTrip(activeTrip.id)}
              >
                {pickLang(PLANNER_COPY.deleteTrip, lang)}
              </button>
            </div>
          </header>

          <div className="explore-planner-detail__layout">
            <div className="explore-planner-detail__days">
              <div className="explore-planner-detail__section-head">
                <h2>{pickLang(PLANNER_COPY.dailyRoute, lang)}</h2>
                <button
                  type="button"
                  className="explore-planner__ghost-btn"
                  disabled={activeTrip.days.length >= MAX_DAYS_PER_TRIP}
                  onClick={() => commitTrips(addDayToTrip(trips, activeTrip.id))}
                >
                  {pickLang(PLANNER_COPY.addDay, lang)}
                </button>
              </div>

              {activeTrip.days.map((dayStops, dayIdx) => {
                const availableOptions = allLibraryPlaces.filter(
                  (place) => !dayStops.includes(place.id),
                );
                return (
                  <section key={dayIdx} className="explore-planner-day">
                    <div className="explore-planner-day__head">
                      <h3>{formatDayLabel(dayIdx, lang)}</h3>
                      {shanghaiPinsInTrip.length > 0 &&
                        dayStops.some((id) => Object.hasOwn(SHANGHAI_STREET_PINS, id)) && (
                          <button
                            type="button"
                            className="explore-planner__chip-btn"
                            aria-pressed={selectedMapDay === dayIdx}
                            onClick={() =>
                              setSelectedMapDay((prev) => (prev === dayIdx ? -1 : dayIdx))
                            }
                          >
                            {formatDayLabel(dayIdx, lang)}
                          </button>
                        )}
                    </div>

                    {dayStops.length === 0 ? (
                      <p className="explore-planner-day__empty">
                        {pickLang(PLANNER_COPY.emptyDay, lang)}
                      </p>
                    ) : (
                      <ol className="explore-planner-day__stops">
                        {dayStops.map((stopId, stopIdx) => {
                          const place = placeById.get(stopId);
                          const displayName = place
                            ? preferEn && place.nameEn
                              ? place.nameEn
                              : place.name
                            : stopId;
                          const safeGuideUrl = sanitizePlannerUrl(place?.guideUrl);
                          const noteValue =
                            activeTrip.notes && Object.hasOwn(activeTrip.notes, stopId)
                              ? activeTrip.notes[stopId]
                              : "";
                          return (
                            <li key={stopId} className="explore-planner-stop">
                              <span className="explore-planner-stop__index">
                                {String(stopIdx + 1).padStart(2, "0")}
                              </span>
                              <div className="explore-planner-stop__body">
                                <div className="explore-planner-stop__top">
                                  <strong>{displayName}</strong>
                                  {safeGuideUrl && (
                                    <a
                                      className="explore-planner-stop__guide"
                                      href={
                                        safeGuideUrl.startsWith("/")
                                          ? hrefWithLang(safeGuideUrl, lang)
                                          : safeGuideUrl
                                      }
                                      target={safeGuideUrl.startsWith("/") ? undefined : "_blank"}
                                      rel={
                                        safeGuideUrl.startsWith("/")
                                          ? undefined
                                          : "noopener noreferrer"
                                      }
                                    >
                                      {pickLang(PLANNER_COPY.readGuide, lang)}
                                    </a>
                                  )}
                                </div>
                                {(place?.note || place?.address) && (
                                  <p className="explore-planner-stop__sub">
                                    {[place?.note, place?.address].filter(Boolean).join(" · ")}
                                  </p>
                                )}
                                <input
                                  type="text"
                                  className="explore-planner-stop__note"
                                  value={noteValue}
                                  maxLength={MAX_STOP_NOTE_LEN}
                                  onChange={(e) =>
                                    commitTrips(
                                      updateTripStopNote(
                                        trips,
                                        activeTrip.id,
                                        stopId,
                                        e.target.value,
                                      ),
                                    )
                                  }
                                  placeholder={pickLang(PLANNER_COPY.notePlaceholder, lang)}
                                  aria-label={`${displayName} note`}
                                />
                              </div>
                              <div className="explore-planner-stop__actions">
                                <button
                                  type="button"
                                  className="explore-planner-stop__icon-btn"
                                  disabled={stopIdx === 0}
                                  aria-label={`${pickLang(PLANNER_COPY.moveUp, lang)}: ${displayName}`}
                                  onClick={() =>
                                    commitTrips(
                                      reorderStopInTripDay(
                                        trips,
                                        activeTrip.id,
                                        dayIdx,
                                        stopIdx,
                                        -1,
                                      ),
                                    )
                                  }
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  className="explore-planner-stop__icon-btn"
                                  disabled={stopIdx === dayStops.length - 1}
                                  aria-label={`${pickLang(PLANNER_COPY.moveDown, lang)}: ${displayName}`}
                                  onClick={() =>
                                    commitTrips(
                                      reorderStopInTripDay(
                                        trips,
                                        activeTrip.id,
                                        dayIdx,
                                        stopIdx,
                                        1,
                                      ),
                                    )
                                  }
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  className="explore-planner-stop__icon-btn"
                                  aria-label={`${pickLang(PLANNER_COPY.removeStop, lang)}: ${displayName}`}
                                  onClick={() =>
                                    commitTrips(
                                      removeStopFromTripDay(trips, activeTrip.id, dayIdx, stopId),
                                    )
                                  }
                                >
                                  ×
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    )}

                    <div className="explore-planner-day__adders">
                      <form
                        className="explore-planner-day__add-row"
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAddSelectedStop(activeTrip.id, dayIdx);
                        }}
                      >
                        <select
                          aria-label={`${formatDayLabel(dayIdx, lang)} ${pickLang(PLANNER_COPY.pickStopPlaceholder, lang)}`}
                          value={daySelectValue[dayIdx] ?? ""}
                          onChange={(e) =>
                            setDaySelectValue((prev) => ({ ...prev, [dayIdx]: e.target.value }))
                          }
                        >
                          <option value="">
                            {pickLang(PLANNER_COPY.pickStopPlaceholder, lang)}
                          </option>
                          {availableOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.city} · {preferEn && opt.nameEn ? opt.nameEn : opt.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="explore-planner__ghost-btn"
                          disabled={!daySelectValue[dayIdx]}
                        >
                          {pickLang(PLANNER_COPY.addStop, lang)}
                        </button>
                      </form>

                      <form
                        className="explore-planner-day__add-row"
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAddCustomStop(activeTrip.id, dayIdx, activeTrip.city);
                        }}
                      >
                        <input
                          type="text"
                          maxLength={MAX_TRIP_TITLE_LEN}
                          value={dayCustomInput[dayIdx] ?? ""}
                          onChange={(e) =>
                            setDayCustomInput((prev) => ({ ...prev, [dayIdx]: e.target.value }))
                          }
                          placeholder={pickLang(PLANNER_COPY.customStopPlaceholder, lang)}
                          aria-label={`${formatDayLabel(dayIdx, lang)} ${pickLang(PLANNER_COPY.customStopPlaceholder, lang)}`}
                        />
                        <button
                          type="submit"
                          className="explore-planner__ghost-btn"
                          disabled={!(dayCustomInput[dayIdx] ?? "").trim()}
                        >
                          {pickLang(PLANNER_COPY.addStop, lang)}
                        </button>
                      </form>
                    </div>
                  </section>
                );
              })}
            </div>

            {(shanghaiPinsInTrip.length > 0 || activeTripPocketScene) && (
              <aside className="explore-planner-detail__side">
                {shanghaiPinsInTrip.length > 0 ? (
                  <div className="explore-planner-map">
                    <div className="explore-planner-map__head">
                      <span>{pickLang(PLANNER_COPY.shanghaiMapTitle, lang)}</span>
                      <button
                        type="button"
                        className="explore-planner__chip-btn"
                        aria-pressed={selectedMapDay === -1}
                        onClick={() => setSelectedMapDay(-1)}
                      >
                        {pickLang(PLANNER_COPY.allDaysMap, lang)}
                      </button>
                    </div>
                    <svg
                      viewBox="0 0 720 644"
                      className="explore-planner-map__svg"
                      role="img"
                      aria-label={pickLang(PLANNER_COPY.shanghaiMapTitle, lang)}
                    >
                      <image
                        href="/trips/news-assets/shanghai-walk-streets.svg"
                        width="720"
                        height="644"
                      />
                      {shanghaiPinsInTrip.map((stopId) => {
                        const pin = SHANGHAI_STREET_PINS[stopId];
                        if (!pin) return null;
                        const isHighlighted =
                          selectedMapDay < 0 ||
                          (activeTrip.days[selectedMapDay]?.includes(stopId) ?? false);
                        const boxWidth = pin.label.length * 16 + 16;
                        return (
                          <g
                            key={stopId}
                            className="explore-planner-map__pin"
                            opacity={isHighlighted ? 1 : 0.42}
                          >
                            <path
                              d={`M${pin.x} ${pin.y} L${pin.tx + 7} ${pin.ty}`}
                              stroke="var(--savvy-ink)"
                              strokeWidth="1.5"
                            />
                            <circle
                              cx={pin.x}
                              cy={pin.y}
                              r={5.5}
                              fill={isHighlighted ? "var(--savvy-focus)" : "var(--savvy-ink)"}
                              stroke="var(--savvy-canvas)"
                              strokeWidth="2"
                            />
                            <rect
                              x={pin.tx - 3}
                              y={pin.ty - 16}
                              width={boxWidth}
                              height={25}
                              rx={6}
                              fill="var(--savvy-ink)"
                            />
                            <text
                              x={pin.tx + 5}
                              y={pin.ty + 1}
                              fill="var(--savvy-canvas)"
                              fontSize="14"
                              fontWeight="600"
                            >
                              {pin.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                ) : (
                  activeTripPocketScene && (() => {
                    const preview = resolvePocketCityPreview(activeTrip, activeTripPocketScene);
                    return (
                      <figure className="explore-planner-pocket">
                        <img
                          src={preview.previewImg}
                          alt={`${activeTrip.city} Pocket City`}
                          width={640}
                          height={420}
                          loading="lazy"
                          decoding="async"
                        />
                        <figcaption>
                          <span>{activeTrip.city}</span>
                          <a href={preview.htmlHref}>
                            {pickLang(PLANNER_COPY.pocketCityLink, lang)}
                          </a>
                        </figcaption>
                      </figure>
                    );
                  })()
                )}
              </aside>
            )}
          </div>
        </article>
      )}

      <details className="explore-planner-tools">
        <summary className="explore-planner-tools__summary">
          <span>{pickLang(PLANNER_COPY.toolsSummary, lang)}</span>
        </summary>
        <div className="explore-planner-tools__body">
          <section
            className="explore-planner-widget"
            aria-label={pickLang(PLANNER_COPY.fxTitle, lang)}
          >
            <h2 className="explore-planner-widget__title">
              {pickLang(PLANNER_COPY.fxTitle, lang)}
            </h2>
            <div className="explore-planner-fx">
              <div className="explore-planner-fx__col">
                <label htmlFor="explore-fx-amount">
                  {pickLang(PLANNER_COPY.fxAmount, lang)}
                </label>
                <div className="explore-planner-fx__row">
                  <input
                    id="explore-fx-amount"
                    type="number"
                    min="0"
                    step="any"
                    value={fxAmount}
                    onChange={(e) => setFxAmount(e.target.value)}
                  />
                  <select
                    aria-label={pickLang(PLANNER_COPY.fxSource, lang)}
                    value={fxFrom}
                    onChange={(e) => setFxFrom(e.target.value as CurrencyCode)}
                  >
                    {PLANNER_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                className="explore-planner-fx__swap"
                aria-label={pickLang(PLANNER_COPY.fxSwap, lang)}
                onClick={() => {
                  setFxFrom(fxTo);
                  setFxTo(fxFrom);
                }}
              >
                ⇄
              </button>

              <div className="explore-planner-fx__col">
                <span className="explore-planner-fx__label">
                  {pickLang(PLANNER_COPY.fxResult, lang)}
                </span>
                <div className="explore-planner-fx__row">
                  <output htmlFor="explore-fx-amount" className="explore-planner-fx__out">
                    {fxConverted}
                  </output>
                  <select
                    aria-label={pickLang(PLANNER_COPY.fxTarget, lang)}
                    value={fxTo}
                    onChange={(e) => setFxTo(e.target.value as CurrencyCode)}
                  >
                    {PLANNER_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <a
              className="explore-planner-widget__credit"
              href="https://www.exchangerate-api.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              {pickLang(PLANNER_COPY.fxCredit, lang)}
            </a>
          </section>

          <section
            className="explore-planner-widget"
            aria-label={pickLang(PLANNER_COPY.clocksTitle, lang)}
          >
            <h2 className="explore-planner-widget__title">
              {pickLang(PLANNER_COPY.clocksTitle, lang)}
            </h2>
            <div className="explore-planner-clocks">
              {PLANNER_CLOCK_ZONES.map((zone) => (
                <div key={zone.id} className="explore-planner-clock">
                  <span>
                    {pickLang(zone.label, lang)}{" "}
                    <small>{pickLang(zone.offset, lang)}</small>
                  </span>
                  <time dateTime={now.toISOString()}>{formatClock(zone.timeZone, now)}</time>
                </div>
              ))}
            </div>
          </section>
        </div>
      </details>
    </section>
  );
}
