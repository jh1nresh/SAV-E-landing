import { parseSiteLang } from "./site-lang.mjs";

export const APP_STORE_ID = "6769216556";
export const DEFAULT_APP_STORE_URL =
  `https://apps.apple.com/app/savvy-turn-links-into-pins/id${APP_STORE_ID}`;
export const DEFAULT_TESTFLIGHT_URL = "https://testflight.apple.com/join/aSVm9hRJ";

function resolveHttpsUrl(raw, fallback) {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

// Use direct static process.env.NEXT_PUBLIC_* reads so Next.js inlines values into client bundles.
const ENV_APP_STORE_URL =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_APP_STORE_URL : undefined;
const ENV_TESTFLIGHT_URL =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_TESTFLIGHT_URL : undefined;
const ENV_APP_RELEASE_STATE =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_APP_RELEASE_STATE : undefined;
const ENV_TESTFLIGHT_STATE =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_TESTFLIGHT_STATE : undefined;

export const APP_STORE_URL = resolveHttpsUrl(ENV_APP_STORE_URL, DEFAULT_APP_STORE_URL);
export const TESTFLIGHT_URL = resolveHttpsUrl(ENV_TESTFLIGHT_URL, DEFAULT_TESTFLIGHT_URL);

export function resolveReleaseState(raw) {
  const candidate = raw === undefined ? ENV_APP_RELEASE_STATE : raw;
  if (typeof candidate === "string") {
    const normalized = candidate.trim().toLowerCase();
    if (normalized === "prelaunch" || normalized === "live") {
      return normalized;
    }
  }
  return "prelaunch";
}

export const APP_RELEASE_STATE = resolveReleaseState();

export function resolveTestFlightState(raw, releaseState) {
  const resolvedRelease =
    releaseState === undefined ? APP_RELEASE_STATE : resolveReleaseState(releaseState);
  const candidate =
    raw === undefined && releaseState === undefined ? ENV_TESTFLIGHT_STATE : raw;
  if (typeof candidate === "string") {
    const normalized = candidate.trim().toLowerCase();
    if (normalized === "open" || normalized === "full" || normalized === "closed") {
      return normalized;
    }
  }
  return resolvedRelease === "prelaunch" ? "open" : "closed";
}

export const TESTFLIGHT_STATE = resolveTestFlightState();

const CTA_COPY_BY_LANG = Object.freeze({
  "zh-Hant": Object.freeze({
    navbarLabel: Object.freeze({
      prelaunch: "免費預購",
      live: "下載 App",
    }),
    storePrimaryLabel: Object.freeze({
      prelaunch: "App Store 免費預購",
      live: "下載 Savvy iOS App",
    }),
    storeSubnote: Object.freeze({
      prelaunchOpen: "上架自動下載・iOS 專屬（不支援地區請用 TestFlight）",
      prelaunchClosed: "上架自動下載・iOS 專屬（正式上架即可使用）",
      live: "免費下載・iOS 專屬（不支援地區可先用網頁版行程）",
    }),
    testflightLabel: Object.freeze({
      open: "立即用 TestFlight 試用",
      full: "TestFlight 名額已滿（留信箱候補）",
      closed: "TestFlight 公測已結束",
    }),
    saveIntentLabel: Object.freeze({
      prelaunchOpen: "搶先試用存進地圖",
      prelaunchClosed: "預購 Savvy 存進地圖",
      live: "存進 Savvy 地圖",
    }),
    iosOnlyBadge: "iOS 專屬・Android 可先用網頁版行程",
  }),
  "zh-Hans": Object.freeze({
    navbarLabel: Object.freeze({
      prelaunch: "免费预订",
      live: "下载 App",
    }),
    storePrimaryLabel: Object.freeze({
      prelaunch: "App Store 免费预订",
      live: "下载 Savvy iOS App",
    }),
    storeSubnote: Object.freeze({
      prelaunchOpen: "上架自动下载・iOS 专属（大陆等地区请优先用 TestFlight）",
      prelaunchClosed: "上架自动下载・iOS 专属（正式上架即可使用）",
      live: "免费下载・iOS 专属（未开放地区可先用网页版行程）",
    }),
    testflightLabel: Object.freeze({
      open: "立即用 TestFlight 试用",
      full: "TestFlight 名额已满（留邮箱候补）",
      closed: "TestFlight 公测已结束",
    }),
    saveIntentLabel: Object.freeze({
      prelaunchOpen: "抢先试用存进地图",
      prelaunchClosed: "预订 Savvy 存进地图",
      live: "存进 Savvy 地图",
    }),
    iosOnlyBadge: "iOS 专属・Android 可先用网页版行程",
  }),
  en: Object.freeze({
    navbarLabel: Object.freeze({
      prelaunch: "Pre-Order",
      live: "Download App",
    }),
    storePrimaryLabel: Object.freeze({
      prelaunch: "Pre-Order Free on App Store",
      live: "Download Savvy on the App Store",
    }),
    storeSubnote: Object.freeze({
      prelaunchOpen:
        "Auto-installs on launch · iOS only (use TestFlight if unavailable in your region)",
      prelaunchClosed: "Auto-installs on launch · iOS only",
      live: "Free on iOS · Android & desktop can use the web planner",
    }),
    testflightLabel: Object.freeze({
      open: "Try Now on TestFlight",
      full: "TestFlight Full — Join Waitlist",
      closed: "TestFlight Beta Closed",
    }),
    saveIntentLabel: Object.freeze({
      prelaunchOpen: "Try Beta & Save to Map",
      prelaunchClosed: "Pre-Order Savvy to Save",
      live: "Save to Savvy Map",
    }),
    iosOnlyBadge: "iOS only · Android can use the web planner",
  }),
  ja: Object.freeze({
    navbarLabel: Object.freeze({
      prelaunch: "無料予約",
      live: "アプリを入手",
    }),
    storePrimaryLabel: Object.freeze({
      prelaunch: "App Store で無料予約",
      live: "App Store で Savvy を入手",
    }),
    storeSubnote: Object.freeze({
      prelaunchOpen:
        "配信日に自動インストール・iOS専用（非対応地域はTestFlightをご利用ください）",
      prelaunchClosed: "配信日に自動インストール・iOS専用",
      live: "無料・iOS専用（Android・PCはWebプランナーを利用可能）",
    }),
    testflightLabel: Object.freeze({
      open: "TestFlight で今すぐ試す",
      full: "TestFlight 満員（メールで順番待ち）",
      closed: "TestFlight ベータ終了",
    }),
    saveIntentLabel: Object.freeze({
      prelaunchOpen: "ベータ版でマップに保存",
      prelaunchClosed: "Savvy を予約して保存",
      live: "Savvy マップに保存",
    }),
    iosOnlyBadge: "iOS専用・AndroidはWebプランナーを利用可能",
  }),
  ko: Object.freeze({
    navbarLabel: Object.freeze({
      prelaunch: "사전 예약",
      live: "앱 다운로드",
    }),
    storePrimaryLabel: Object.freeze({
      prelaunch: "App Store 무료 사전 예약",
      live: "App Store에서 Savvy 다운로드",
    }),
    storeSubnote: Object.freeze({
      prelaunchOpen: "출시일 자동 설치 · iOS 전용 (미지원 지역은 TestFlight 이용)",
      prelaunchClosed: "출시일 자동 설치 · iOS 전용",
      live: "무료 · iOS 전용 (Android·데스크톱은 웹 플래너 지원)",
    }),
    testflightLabel: Object.freeze({
      open: "TestFlight로 지금 체험하기",
      full: "TestFlight 정원 마감 (대기자 등록)",
      closed: "TestFlight 베타 종료",
    }),
    saveIntentLabel: Object.freeze({
      prelaunchOpen: "베타로 지도에 저장",
      prelaunchClosed: "Savvy 사전 예약 후 저장",
      live: "Savvy 지도에 저장",
    }),
    iosOnlyBadge: "iOS 전용 · Android는 웹 플래너 이용 가능",
  }),
});

export function getAppCtaCopy(lang, releaseState, tfState) {
  const resolvedLang = parseSiteLang(lang);
  const resolvedRelease =
    releaseState === undefined ? APP_RELEASE_STATE : resolveReleaseState(releaseState);
  const resolvedTf =
    tfState === undefined
      ? releaseState === undefined
        ? TESTFLIGHT_STATE
        : resolveTestFlightState(undefined, resolvedRelease)
      : resolveTestFlightState(tfState, resolvedRelease);
  const bundle = CTA_COPY_BY_LANG[resolvedLang] ?? CTA_COPY_BY_LANG["zh-Hant"];
  const testflightDirectEnabled = resolvedTf === "open";
  const storeSubnote =
    resolvedRelease === "live"
      ? bundle.storeSubnote.live
      : testflightDirectEnabled
        ? bundle.storeSubnote.prelaunchOpen
        : bundle.storeSubnote.prelaunchClosed;
  const saveIntentLabel =
    resolvedRelease === "live"
      ? bundle.saveIntentLabel.live
      : testflightDirectEnabled
        ? bundle.saveIntentLabel.prelaunchOpen
        : bundle.saveIntentLabel.prelaunchClosed;
  const saveIntentUsesTestFlight = resolvedRelease !== "live" && testflightDirectEnabled;
  const saveIntentHref = saveIntentUsesTestFlight ? TESTFLIGHT_URL : APP_STORE_URL;
  const saveIntentSwap = saveIntentUsesTestFlight ? "testflight-url" : "appstore-url";

  return {
    navbarLabel: bundle.navbarLabel[resolvedRelease],
    storePrimaryLabel: bundle.storePrimaryLabel[resolvedRelease],
    storeSubnote,
    testflightLabel: bundle.testflightLabel[resolvedTf],
    testflightDirectEnabled,
    saveIntentLabel,
    saveIntentHref,
    saveIntentSwap,
    schemaAvailability:
      resolvedRelease === "live"
        ? "https://schema.org/InStock"
        : "https://schema.org/PreOrder",
    iosOnlyBadge: bundle.iosOnlyBadge,
  };
}
