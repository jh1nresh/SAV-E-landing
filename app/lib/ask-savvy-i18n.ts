import type { SiteLang } from "../site";
import type {
  AskSavvySaveFailureReason,
  AskSavvySaveReport,
  PlannerTargetInspection,
} from "./ask-savvy-planner";

export const ASK_SAVVY_LOCALES: readonly SiteLang[] = Object.freeze([
  "zh-Hant",
  "zh-Hans",
  "en",
  "ja",
  "ko",
]);

export interface AskSavvyCopy {
  eyebrow: string;
  headline: string;
  prompt: string;
  neighborhoodScopeNote: string;
  exploreFullMapLabel: string;
  appEntryLabel: string;
  openPlannerLabel: string;
  openPlannerCreateTripLabel: string;
  backOneTurnLabel: string;
  resetLabel: string;
  selectPlaceLabel: string;
  selectedPlaceLabel: string;
  replaceStop1Label: string;
  removeStopLabel: (order: number) => string;
  stopOrderBadge: (order: number) => string;
  saveSingleLabel: string;
  saveSelectedLabel: (count: number) => string;
  retryFailedLabel: (count: number) => string;
  prevCardLabel: string;
  nextCardLabel: string;
  cardPositionLabel: (current: number, total: number) => string;
  viewLocationLabel: string;
  sourceGuideLabel: string;
  originalLangBadge: string;
  guidePlaceCountSummary: (total: number, mapped: number) => string;
  noCoordsBadge: string;
  zeroResultsTitle: string;
  zeroResultsBody: string;
  clearFilterLabel: string;
  loadingLabel: string;
  mapRegionAria: string;
  cardsRegionAria: string;
  controlsRegionAria: string;
  mapTileErrorNotice: string;
  photoFallbackLabel: string;
  mapUnlockLabel: string;
  mapLockLabel: string;
  selectedListHeading: (count: number) => string;
  selectionOrderDisclaimer: string;
  localBrowserNote: string;
  noJsFallbackNote: string;
  nextStepsHeading: string;
  failureReasons: Readonly<Record<AskSavvySaveFailureReason, string>>;
}

export const ASK_SAVVY_I18N: Readonly<Record<SiteLang, AskSavvyCopy>> = Object.freeze({
  "zh-Hant": {
    eyebrow: "試試看 · 精選情境",
    headline: "今天想去哪裡？",
    prompt: "選一個問題，看看地圖怎麼變。",
    neighborhoodScopeNote: "目前支援示範街區：台北景美站",
    exploreFullMapLabel: "逛完整地圖",
    appEntryLabel: "認識 iOS App",
    openPlannerLabel: "查看網頁行程",
    openPlannerCreateTripLabel: "前往工作台建立行程",
    backOneTurnLabel: "返回上一輪",
    resetLabel: "重設探索",
    selectPlaceLabel: "選這家",
    selectedPlaceLabel: "已加入清單",
    replaceStop1Label: "改為第 1 站",
    removeStopLabel: (order) => `移除第 ${order} 站`,
    stopOrderBadge: (order) => `第 ${order} 站`,
    saveSingleLabel: "加入網頁行程",
    saveSelectedLabel: (count) => `加入網頁行程（${count} 家）`,
    retryFailedLabel: (count) => `只重試失敗項（${count} 家）`,
    prevCardLabel: "上一家",
    nextCardLabel: "下一家",
    cardPositionLabel: (current, total) => `${current} / ${total}`,
    viewLocationLabel: "查看位置",
    sourceGuideLabel: "查看原攻略",
    originalLangBadge: "原文（繁體中文）",
    guidePlaceCountSummary: (total, mapped) =>
      mapped < total
        ? `這篇攻略有 ${total} 家（地圖標記 ${mapped} 個地標）`
        : `這篇攻略有 ${total} 家`,
    noCoordsBadge: "尚未標記座標（僅列店卡）",
    zeroResultsTitle: "這篇還沒有符合的店",
    zeroResultsBody: "已保留你剛剛選好的店家。可以清除條件回到名單，或去逛完整地圖。",
    clearFilterLabel: "清除條件",
    loadingLabel: "更新地圖與名單中…",
    mapRegionAria: "Ask Savvy 互動實拍地圖",
    cardsRegionAria: "精選店家卡片",
    controlsRegionAria: "Ask Savvy 情境問題與下一步",
    mapTileErrorNotice: "底圖載入受限，仍可切換店卡、查看地址與加入網頁行程。",
    photoFallbackLabel: "暫無實拍照片",
    mapUnlockLabel: "操作地圖",
    mapLockLabel: "鎖定捲動",
    selectedListHeading: (count) => `已選清單（${count} 家）`,
    selectionOrderDisclaimer: "編號僅代表選取順序，不含街道路線、步行分鐘或即時營業資訊。",
    localBrowserNote: "網頁行程保存在目前瀏覽器，不需登入。",
    noJsFallbackNote: "未啟用互動腳本時，仍可直接開啟下方攻略與實拍地圖。",
    nextStepsHeading: "下一步",
    failureReasons: {
      "trip-full": "行程已達上限",
      "storage-blocked": "瀏覽器儲存受限",
      "write-failed": "寫入失敗",
      "readback-missing": "未能回讀確認",
      "cross-city-blocked": "現有行程皆為其他城市",
      "invalid-place": "店家資料異常",
    },
  },
  "zh-Hans": {
    eyebrow: "试试看 · 精选情境",
    headline: "今天想去哪里？",
    prompt: "选一个问题，看看地图怎么变。",
    neighborhoodScopeNote: "当前支持示范街区：台北景美站",
    exploreFullMapLabel: "逛完整地图",
    appEntryLabel: "认识 iOS App",
    openPlannerLabel: "查看网页行程",
    openPlannerCreateTripLabel: "前往工作台建立行程",
    backOneTurnLabel: "返回上一轮",
    resetLabel: "重设探索",
    selectPlaceLabel: "选这家",
    selectedPlaceLabel: "已加入清单",
    replaceStop1Label: "改为第 1 站",
    removeStopLabel: (order) => `移除第 ${order} 站`,
    stopOrderBadge: (order) => `第 ${order} 站`,
    saveSingleLabel: "加入网页行程",
    saveSelectedLabel: (count) => `加入网页行程（${count} 家）`,
    retryFailedLabel: (count) => `仅重试失败项（${count} 家）`,
    prevCardLabel: "上一家",
    nextCardLabel: "下一家",
    cardPositionLabel: (current, total) => `${current} / ${total}`,
    viewLocationLabel: "查看位置",
    sourceGuideLabel: "查看原攻略",
    originalLangBadge: "原文（繁体中文）",
    guidePlaceCountSummary: (total, mapped) =>
      mapped < total
        ? `这篇攻略有 ${total} 家（地图标记 ${mapped} 个地标）`
        : `这篇攻略有 ${total} 家`,
    noCoordsBadge: "暂未标记坐标（仅列店卡）",
    zeroResultsTitle: "这篇还没有符合的店",
    zeroResultsBody: "已保留你刚刚选好的店铺。可以清除条件回到名单，或去逛完整地图。",
    clearFilterLabel: "清除条件",
    loadingLabel: "更新地图与名单中…",
    mapRegionAria: "Ask Savvy 互动实拍地图",
    cardsRegionAria: "精选店铺卡片",
    controlsRegionAria: "Ask Savvy 情境问题与下一步",
    mapTileErrorNotice: "底图加载受限，仍可切换店卡、查看地址与加入网页行程。",
    photoFallbackLabel: "暂无实拍照片",
    mapUnlockLabel: "操作地图",
    mapLockLabel: "锁定滚动",
    selectedListHeading: (count) => `已选清单（${count} 家）`,
    selectionOrderDisclaimer: "编号仅代表选取顺序，不含街道路线、步行分钟或实时营业信息。",
    localBrowserNote: "网页行程保存在当前浏览器，无需登录。",
    noJsFallbackNote: "未启用互动脚本时，仍可直接打开下方攻略与实拍地图。",
    nextStepsHeading: "下一步",
    failureReasons: {
      "trip-full": "行程已达上限",
      "storage-blocked": "浏览器存储受限",
      "write-failed": "写入失败",
      "readback-missing": "未能回读确认",
      "cross-city-blocked": "现有行程均为其他城市",
      "invalid-place": "店铺资料异常",
    },
  },
  en: {
    eyebrow: "Try it · Curated scenarios",
    headline: "Where do you want to eat today?",
    prompt: "Pick a question and watch the map update.",
    neighborhoodScopeNote: "Featured neighborhood: Taipei Jingmei Station",
    exploreFullMapLabel: "Browse full map",
    appEntryLabel: "Explore iOS App",
    openPlannerLabel: "View Web Planner",
    openPlannerCreateTripLabel: "Create a trip in Web Planner",
    backOneTurnLabel: "Back one step",
    resetLabel: "Reset",
    selectPlaceLabel: "Select spot",
    selectedPlaceLabel: "Selected",
    replaceStop1Label: "Set as Stop 1",
    removeStopLabel: (order) => `Remove stop ${order}`,
    stopOrderBadge: (order) => `Stop ${order}`,
    saveSingleLabel: "Save to Web Planner",
    saveSelectedLabel: (count) => `Save to Web Planner (${count})`,
    retryFailedLabel: (count) => `Retry failed only (${count})`,
    prevCardLabel: "Previous spot",
    nextCardLabel: "Next spot",
    cardPositionLabel: (current, total) => `${current} / ${total}`,
    viewLocationLabel: "View location",
    sourceGuideLabel: "View source guide",
    originalLangBadge: "Original (Traditional Chinese)",
    guidePlaceCountSummary: (total, mapped) =>
      mapped < total
        ? `This guide has ${total} spots (${mapped} mapped pins)`
        : `This guide has ${total} spots`,
    noCoordsBadge: "No map pin yet (card only)",
    zeroResultsTitle: "No matching spots in this guide yet",
    zeroResultsBody:
      "Your selected spots are kept. Clear the filter to return to the guide or browse the full map.",
    clearFilterLabel: "Clear filter",
    loadingLabel: "Updating map and picks…",
    mapRegionAria: "Ask Savvy interactive real-photo map",
    cardsRegionAria: "Curated spot cards",
    controlsRegionAria: "Ask Savvy preset questions and next steps",
    mapTileErrorNotice: "Map tiles are unavailable right now—you can still switch cards, check addresses, and save spots.",
    photoFallbackLabel: "Photo unavailable",
    mapUnlockLabel: "Pan & zoom map",
    mapLockLabel: "Lock scroll",
    selectedListHeading: (count) => `Selected list (${count})`,
    selectionOrderDisclaimer:
      "Numbers indicate selection order only—no street routing, walking minutes, or live opening claims.",
    localBrowserNote: "Web Planner saves locally in this browser. No account required.",
    noJsFallbackNote: "Without interactive scripts, you can still open the guides and photo maps below.",
    nextStepsHeading: "Next steps",
    failureReasons: {
      "trip-full": "Trip is full",
      "storage-blocked": "Browser storage is blocked",
      "write-failed": "Save failed",
      "readback-missing": "Could not verify saved item",
      "cross-city-blocked": "Existing trips belong to another city",
      "invalid-place": "Invalid spot data",
    },
  },
  ja: {
    eyebrow: "試してみる · 厳選シナリオ",
    headline: "今日はどこで食べますか？",
    prompt: "質問を選ぶと、地図がすぐに変わります。",
    neighborhoodScopeNote: "対応エリア（デモ）：台北・景美駅",
    exploreFullMapLabel: "全体マップを見る",
    appEntryLabel: "iOS App を見る",
    openPlannerLabel: "Webプランナーを見る",
    openPlannerCreateTripLabel: "Webプランナーで旅程を作成",
    backOneTurnLabel: "ひとつ前に戻る",
    resetLabel: "リセット",
    selectPlaceLabel: "この店を選ぶ",
    selectedPlaceLabel: "選択済み",
    replaceStop1Label: "1軒目に変更",
    removeStopLabel: (order) => `${order}軒目を外す`,
    stopOrderBadge: (order) => `${order}軒目`,
    saveSingleLabel: "Webプランナーへ保存",
    saveSelectedLabel: (count) => `Webプランナーへ保存（${count}軒）`,
    retryFailedLabel: (count) => `失敗分のみ再試行（${count}軒）`,
    prevCardLabel: "前のお店",
    nextCardLabel: "次のお店",
    cardPositionLabel: (current, total) => `${current} / ${total}`,
    viewLocationLabel: "場所を見る",
    sourceGuideLabel: "元のガイドを見る",
    originalLangBadge: "原文（繁体字中国語）",
    guidePlaceCountSummary: (total, mapped) =>
      mapped < total
        ? `このガイドには ${total} 軒掲載（地図ピン ${mapped} 軒）`
        : `このガイドには ${total} 軒掲載`,
    noCoordsBadge: "座標未登録（カードのみ表示）",
    zeroResultsTitle: "このガイドには該当するお店がまだありません",
    zeroResultsBody:
      "選択済みのお店はそのまま保持しています。条件を解除するか、全体マップをご覧ください。",
    clearFilterLabel: "条件を解除",
    loadingLabel: "地図とリストを更新中…",
    mapRegionAria: "Ask Savvy 実写インタラクティブマップ",
    cardsRegionAria: "厳選スポットカード",
    controlsRegionAria: "Ask Savvy プリセット質問と次の操作",
    mapTileErrorNotice: "地図タイルを読み込めませんでしたが、カード切替・住所確認・保存はそのまま使えます。",
    photoFallbackLabel: "実写写真なし",
    mapUnlockLabel: "地図を操作",
    mapLockLabel: "スクロール固定",
    selectedListHeading: (count) => `選択リスト（${count}軒）`,
    selectionOrderDisclaimer: "番号は選んだ順番のみを示します。徒歩ルートやリアルタイム営業状況は含みません。",
    localBrowserNote: "Webプランナーはこのブラウザ内に保存されます（ログイン不要）。",
    noJsFallbackNote: "JavaScript 無効時も下のガイド記事とマップリンクからそのまま閲覧できます。",
    nextStepsHeading: "次のステップ",
    failureReasons: {
      "trip-full": "旅程の上限に達しています",
      "storage-blocked": "ブラウザの保存機能が制限されています",
      "write-failed": "保存に失敗しました",
      "readback-missing": "保存の確認ができませんでした",
      "cross-city-blocked": "別都市の旅程のみ存在します",
      "invalid-place": "スポットデータが不正です",
    },
  },
  ko: {
    eyebrow: "체험하기 · 추천 시나리오",
    headline: "오늘 어디서 먹고 싶으세요?",
    prompt: "질문을 고르면 지도가 바로 바뀝니다.",
    neighborhoodScopeNote: "현재 지원 지역: 타이베이 징메이역",
    exploreFullMapLabel: "전체 지도 보기",
    appEntryLabel: "iOS App 알아보기",
    openPlannerLabel: "웹 플래너 보기",
    openPlannerCreateTripLabel: "웹 플래너에서 새 일정 만들기",
    backOneTurnLabel: "이전 단계로",
    resetLabel: "초기화",
    selectPlaceLabel: "이 가게 선택",
    selectedPlaceLabel: "선택됨",
    replaceStop1Label: "1번째로 변경",
    removeStopLabel: (order) => `${order}번째 제거`,
    stopOrderBadge: (order) => `${order}번째`,
    saveSingleLabel: "웹 플래너에 저장",
    saveSelectedLabel: (count) => `웹 플래너에 저장 (${count}곳)`,
    retryFailedLabel: (count) => `실패 항목만 다시 시도 (${count}곳)`,
    prevCardLabel: "이전 가게",
    nextCardLabel: "다음 가게",
    cardPositionLabel: (current, total) => `${current} / ${total}`,
    viewLocationLabel: "위치 보기",
    sourceGuideLabel: "원본 가이드 보기",
    originalLangBadge: "원문 (번체 중국어)",
    guidePlaceCountSummary: (total, mapped) =>
      mapped < total
        ? `이 가이드에 ${total}곳 수록 (지도 핀 ${mapped}곳)`
        : `이 가이드에 ${total}곳 수록`,
    noCoordsBadge: "좌표 미등록 (카드만 표시)",
    zeroResultsTitle: "이 가이드에는 조건에 맞는 가게가 아직 없습니다",
    zeroResultsBody:
      "선택해 둔 가게는 그대로 유지됩니다. 조건을 초기화하거나 전체 지도를 둘러보세요.",
    clearFilterLabel: "조건 초기화",
    loadingLabel: "지도와 목록을 불러오는 중…",
    mapRegionAria: "Ask Savvy 실사 인터랙티브 지도",
    cardsRegionAria: "엄선 가게 카드",
    controlsRegionAria: "Ask Savvy 추천 질문 및 다음 단계",
    mapTileErrorNotice: "지도 타일을 불러오지 못했지만 카드 전환, 주소 확인, 일정 저장은 계속 이용할 수 있습니다.",
    photoFallbackLabel: "실사 사진 없음",
    mapUnlockLabel: "지도 조작",
    mapLockLabel: "스크롤 잠금",
    selectedListHeading: (count) => `선택 목록 (${count}곳)`,
    selectionOrderDisclaimer: "번호는 선택 순서만 표시하며 도보 경로, 소요 시간, 실시간 영업 여부를 의미하지 않습니다.",
    localBrowserNote: "웹 플래너는 현재 브라우저에 저장됩니다. 로그인 없이 이용 가능합니다.",
    noJsFallbackNote: "스크립트 없이도 아래 가이드와 실사 지도 링크를 바로 열 수 있습니다.",
    nextStepsHeading: "다음 단계",
    failureReasons: {
      "trip-full": "일정 정원이 가득 찼습니다",
      "storage-blocked": "브라우저 저장소가 차단되었습니다",
      "write-failed": "저장에 실패했습니다",
      "readback-missing": "저장 결과를 확인하지 못했습니다",
      "cross-city-blocked": "다른 도시 일정만 존재합니다",
      "invalid-place": "가게 정보가 올바르지 않습니다",
    },
  },
});

export function getAskSavvyCopy(locale: SiteLang): AskSavvyCopy {
  return ASK_SAVVY_I18N[locale] ?? ASK_SAVVY_I18N["zh-Hant"];
}

export type AskSavvyTargetTripNoticeInput = PlannerTargetInspection;

export function formatTargetTripNotice(
  locale: SiteLang,
  inspection: PlannerTargetInspection,
): string {
  switch (inspection.kind) {
    case "existing-same-city": {
      const title = inspection.targetTripTitle ?? inspection.suggestedTripTitle;
      if (locale === "zh-Hans") return `将加入本机行程「${title}」（${inspection.city}）`;
      if (locale === "en") return `Will add to local trip "${title}" (${inspection.cityEn})`;
      if (locale === "ja") return `ローカル旅程「${title}」（${inspection.city}）に追加します`;
      if (locale === "ko") return `로컬 일정 "${title}"(${inspection.cityEn})에 추가합니다`;
      return `將加入本機行程「${title}」（${inspection.city}）`;
    }
    case "will-create-local": {
      const title = inspection.suggestedTripTitle;
      if (locale === "zh-Hans") return `目前尚无本机行程，保存时将建立「${title}」`;
      if (locale === "en") return `No local trip yet—saving will create "${title}" in this browser.`;
      if (locale === "ja") return `ローカル旅程がないため、保存時に「${title}」を作成します。`;
      if (locale === "ko") return `저장된 일정이 없어 저장 시 "${title}" 일정을 새로 만듭니다.`;
      return `目前尚無本機行程，保存時將建立「${title}」`;
    }
    case "other-city-only": {
      const others = inspection.otherCities.join("、") || "—";
      if (locale === "zh-Hans") {
        return `现有行程均为其他城市（${others}），不会默默加入不同城市；请先前往工作台建立 ${inspection.city} 行程。`;
      }
      if (locale === "en") {
        return `Existing trips are for other cities (${others}). To avoid mixing cities, open Web Planner to create a ${inspection.cityEn} trip first.`;
      }
      if (locale === "ja") {
        return `既存の旅程は別都市（${others}）のみです。混在を避けるため、Webプランナーで${inspection.city}の旅程を作成してください。`;
      }
      if (locale === "ko") {
        return `기존 일정은 다른 도시(${others})입니다. 도시가 섞이지 않도록 웹 플래너에서 ${inspection.cityEn} 일정을 먼저 만들어 주세요.`;
      }
      return `現有行程皆為其他城市（${others}），不會默默加入不同城市；請先前往工作台建立 ${inspection.city} 行程。`;
    }
    case "storage-blocked": {
      if (locale === "zh-Hans") {
        return "目前浏览器存储受限，无法写入网页行程，仍可直接打开原攻略查看名单。";
      }
      if (locale === "en") {
        return "Browser storage is currently blocked, so local saving is unavailable. You can still open the source guide directly.";
      }
      if (locale === "ja") {
        return "ブラウザの保存機能が制限されているため書き込めません。元のガイドから引き続き閲覧できます。";
      }
      if (locale === "ko") {
        return "브라우저 저장소가 차단되어 일정에 저장할 수 없습니다. 원본 가이드 링크는 계속 열 수 있습니다.";
      }
      return "目前瀏覽器儲存受限，無法寫入網頁行程，仍可直接開啟原攻略查看名單。";
    }
  }
}

export type AskSavvySaveSummaryInput = AskSavvySaveReport;

export function formatSaveResultSummary(
  locale: SiteLang,
  report: AskSavvySaveReport,
): string {
  const copy = getAskSavvyCopy(locale);
  const added = report.added.length;
  const existing = report.alreadyExists.length;
  const failed = report.failed.length;
  const tripName = report.targetTripTitle ?? "";

  if (report.status === "cross-city-blocked") {
    if (locale === "zh-Hans") {
      return "未写入行程：目前仅有其他城市行程，请先前往网页行程工作台建立同城行程。";
    }
    if (locale === "en") {
      return "Not saved: only other-city trips exist. Open Web Planner to create a matching-city trip first.";
    }
    if (locale === "ja") {
      return "未保存：別都市の旅程のみ存在します。Webプランナーで同じ都市の旅程を作成してください。";
    }
    if (locale === "ko") {
      return "저장되지 않음: 다른 도시 일정만 있습니다. 웹 플래너에서 같은 도시 일정을 먼저 만들어 주세요.";
    }
    return "未寫入行程：目前僅有其他城市行程，請先前往網頁行程工作台建立同城行程。";
  }

  if (report.status === "storage-blocked") {
    if (locale === "zh-Hans") {
      return `保存受限（${failed} 家未写入）：浏览器禁止访问本机存储，请直接打开原攻略保留名单。`;
    }
    if (locale === "en") {
      return `Storage blocked (${failed} not saved): browser prevented local storage access. Open the source guide to keep the list.`;
    }
    if (locale === "ja") {
      return `保存できませんでした（${failed}軒未保存）：ブラウザのストレージが制限されています。元のガイドをご利用ください。`;
    }
    if (locale === "ko") {
      return `저장 제한됨 (${failed}곳 미저장): 브라우저 저장소 접근이 차단되었습니다. 원본 가이드를 열어 확인해 주세요.`;
    }
    return `保存受限（${failed} 家未寫入）：瀏覽器禁止存取本機儲存空間，請直接開啟原攻略保留名單。`;
  }

  const firstReason = report.failed[0] ? copy.failureReasons[report.failed[0].reason] : "";

  if (locale === "zh-Hans") {
    const parts = [`新增 ${added} 家`, `已存在 ${existing} 家`];
    if (failed > 0) parts.push(`失败 ${failed} 家（${firstReason}）`);
    return `${tripName ? `行程「${tripName}」回读确认：` : "本机行程回读确认："}${parts.join("、")}。`;
  }
  if (locale === "en") {
    const parts = [`${added} added`, `${existing} already in trip`];
    if (failed > 0) parts.push(`${failed} failed (${firstReason})`);
    return `${tripName ? `Verified in "${tripName}": ` : "Verified local save: "}${parts.join(", ")}.`;
  }
  if (locale === "ja") {
    const parts = [`新規追加 ${added}軒`, `保存済み ${existing}軒`];
    if (failed > 0) parts.push(`失敗 ${failed}軒（${firstReason}）`);
    return `${tripName ? `旅程「${tripName}」を確認：` : "ローカル保存を確認："}${parts.join("・")}。`;
  }
  if (locale === "ko") {
    const parts = [`신규 추가 ${added}곳`, `이미 저장됨 ${existing}곳`];
    if (failed > 0) parts.push(`실패 ${failed}곳 (${firstReason})`);
    return `${tripName ? `"${tripName}" 확인 결과: ` : "저장 확인 결과: "}${parts.join(", ")}.`;
  }

  const parts = [`新增 ${added} 家`, `已存在 ${existing} 家`];
  if (failed > 0) parts.push(`失敗 ${failed} 家（${firstReason}）`);
  return `${tripName ? `行程「${tripName}」回讀確認：` : "本機行程回讀確認："}${parts.join("、")}。`;
}

export function announceAskSavvyResults(
  locale: SiteLang,
  totalCount: number,
  mappedCount: number,
  zeroResults = false,
): string {
  const copy = getAskSavvyCopy(locale);
  if (zeroResults) {
    return copy.zeroResultsTitle;
  }
  return copy.guidePlaceCountSummary(totalCount, mappedCount);
}

export function announceAskSavvySelection(
  locale: SiteLang,
  placeName: string,
  selectedCount: number,
  action: "selected" | "replaced" | "removed",
): string {
  if (locale === "zh-Hans") {
    if (action === "removed") return `已移除 ${placeName}，目前清单 ${selectedCount} 家。`;
    if (action === "replaced") return `已改选 ${placeName} 为第 1 站，目前清单 ${selectedCount} 家。`;
    return `已加入 ${placeName}，目前清单 ${selectedCount} 家。`;
  }
  if (locale === "en") {
    if (action === "removed") return `Removed ${placeName}. ${selectedCount} selected.`;
    if (action === "replaced") return `Set ${placeName} as Stop 1. ${selectedCount} selected.`;
    return `Selected ${placeName}. ${selectedCount} selected.`;
  }
  if (locale === "ja") {
    if (action === "removed") return `${placeName} を外しました。現在 ${selectedCount} 軒選択中。`;
    if (action === "replaced") return `1軒目を ${placeName} に変更しました。現在 ${selectedCount} 軒選択中。`;
    return `${placeName} を選択しました。現在 ${selectedCount} 軒選択中。`;
  }
  if (locale === "ko") {
    if (action === "removed") return `${placeName}을(를) 제거했습니다. 현재 ${selectedCount}곳 선택됨.`;
    if (action === "replaced") return `1번째를 ${placeName}(으)로 변경했습니다. 현재 ${selectedCount}곳 선택됨.`;
    return `${placeName}을(를) 선택했습니다. 현재 ${selectedCount}곳 선택됨.`;
  }
  if (action === "removed") return `已移除 ${placeName}，目前清單 ${selectedCount} 家。`;
  if (action === "replaced") return `已改選 ${placeName} 為第 1 站，目前清單 ${selectedCount} 家。`;
  return `已加入 ${placeName}，目前清單 ${selectedCount} 家。`;
}
