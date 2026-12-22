import {
  APP_RELEASE_STATE,
  APP_STORE_ID,
  APP_STORE_URL,
  DEFAULT_APP_STORE_URL,
  DEFAULT_TESTFLIGHT_URL,
  TESTFLIGHT_STATE,
  TESTFLIGHT_URL,
  getAppCtaCopy,
  resolveReleaseState,
  resolveTestFlightState,
} from "./release-state.mjs";

export {
  APP_STORE_ID,
  DEFAULT_APP_STORE_URL,
  APP_STORE_URL,
  DEFAULT_TESTFLIGHT_URL,
  TESTFLIGHT_URL,
};

function safeHttpsUrl(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function safeEmailIconUrl(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("/assets/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("..") &&
    !trimmed.includes("\\") &&
    !/[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return trimmed;
  }
  return safeHttpsUrl(trimmed);
}

function safeUnsubscribeUrl(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed === "{{{RESEND_UNSUBSCRIBE_URL}}}") return trimmed;
  return safeHttpsUrl(trimmed) ?? "";
}

const SAVVY_SITE_ORIGIN = "https://savvy.jeezlabs.io";
const TRAVEL_GUIDE_PAGE_PATH_RE = /^\/(?:zh-tw|zh-cn|en|ja|ko)\/travel\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_PAGE_PATH_RE =
  /^(?:\/(?:zh-tw\/posts|metro|p)\/[A-Za-z0-9._/%-]{1,200}|\/(?:zh-tw|zh-cn|en|ja|ko)\/travel\/[a-z0-9]+(?:-[a-z0-9]+)*|\/list(?:\/[A-Za-z0-9._/%-]{1,200}|\?c=[A-Za-z0-9_-]{6,32})?|\/explore)$/;

export function normalizeSameOriginPagePath(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 220) return null;
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.endsWith("/") ||
    trimmed.includes("//") ||
    trimmed.includes("..") ||
    trimmed.includes("\\") ||
    trimmed.includes("#") ||
    /\/\.(\/|$)/.test(trimmed) ||
    /[\u0000-\u001f\u007f\s]/.test(trimmed) ||
    /%0[0-9a-f]|%1[0-9a-f]|%7f|%2e%2e|%2f|%5c/i.test(trimmed)
  ) {
    return null;
  }
  if (!ALLOWED_PAGE_PATH_RE.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed, SAVVY_SITE_ORIGIN);
    if (parsed.origin !== SAVVY_SITE_ORIGIN || parsed.protocol !== "https:") return null;
    if (parsed.pathname.includes("..") || parsed.pathname.includes("//")) return null;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

function safeSameOriginPageUrl(value) {
  const normalized = normalizeSameOriginPagePath(value);
  return normalized ? `${SAVVY_SITE_ORIGIN}${normalized}` : null;
}

export const SAVVY_ICON_URL = "https://savvy.jeezlabs.io/assets/icon.png";
export const SAVVY_SOCIAL_LINKS = [
  {
    id: "threads",
    label: "Threads @savvysave_",
    url: "https://www.threads.com/@savvysave_",
    iconUrl: "https://savvy.jeezlabs.io/assets/social/threads.png",
  },
  {
    id: "instagram",
    label: "Instagram @savvysave_",
    url: "https://www.instagram.com/savvysave_/",
    iconUrl: "https://savvy.jeezlabs.io/assets/social/instagram.png",
  },
  {
    id: "xiaohongshu",
    label: "小紅書",
    url: "https://xhslink.cn/o/19TJXmbP1bp",
    iconUrl: "https://savvy.jeezlabs.io/assets/social/xiaohongshu.png",
  },
  {
    id: "substack",
    label: "Substack",
    url: "https://savvysave.substack.com/",
    iconUrl: "https://savvy.jeezlabs.io/assets/social/substack.png",
  },
];

export const confirmationSubject = "你的 Savvy iOS TestFlight 試用邀請與 App Store 預購連結";

const headline = "歡迎搶先試用 Savvy，同時開放 App Store 免費預購";
const intro =
  "現在即可透過 TestFlight 立即安裝試用 Savvy iOS，並同步在 App Store 免費預購，正式版推出當日會自動下載到你的 iPhone。";
const testflightNote =
  "如手機尚未安裝 Apple 官方免費的 TestFlight App，點擊上方按鈕後會先引導至 App Store 安裝，完成後即可一鍵加入測試。";
const steps = [
  ["01", "分享 IG / Threads / Google Maps 連結或截圖，一鍵存點到私人收藏"],
  ["02", "在私人 Apple Maps 上一眼查看所有口袋名單與城市分組"],
  ["03", "點右下角 Savvy AI 圓形頭像，直接把收藏排出順路行程"],
];
const feedbackLead = "很想聽聽你的第一手體驗——直接回覆這封信就可以了：";
const feedbackPrompts = [
  "存第一個地點的流程順不順手？",
  "最喜歡哪個部分，或在哪裡覺得卡住？",
  "下一個最希望我們補上的功能是什麼？",
];
const englishHeadline = "Your Savvy iOS TestFlight invite & App Store pre-order";
const englishBody =
  "Try Savvy for iOS today via Apple TestFlight, and pre-order for free on the App Store so the official release installs automatically on launch day. Simply hit Reply to tell us how saving your first spot felt, what you liked or got stuck on, and what you want next.";

function resolveConfirmationCopy(releaseState, testflightState) {
  const resolvedRelease = resolveReleaseState(releaseState);
  const resolvedTf = resolveTestFlightState(testflightState, resolvedRelease);
  const zhCta = getAppCtaCopy("zh-Hant", resolvedRelease, resolvedTf);
  const enCta = getAppCtaCopy("en", resolvedRelease, resolvedTf);

  if (resolvedRelease === "live") {
    return {
      resolvedRelease,
      resolvedTf,
      zhCta,
      enCta,
      resolvedBadge: zhCta.testflightDirectEnabled ? "SAVVY iOS · TESTFLIGHT" : "SAVVY iOS",
      resolvedHeadline: `${zhCta.storePrimaryLabel} — Savvy for iOS`,
      resolvedIntro: zhCta.testflightDirectEnabled
        ? "感謝關注 Savvy！現在即可前往 Apple App Store 下載正式版 Savvy iOS App，或透過下方 TestFlight 搶先體驗測試功能。"
        : "感謝關注 Savvy！前往 Apple App Store 即可立即下載 Savvy iOS App，把刷到的好店一鍵釘上你的私人地圖。",
      resolvedEnglishHeadline: `${enCta.storePrimaryLabel} — Savvy for iOS`,
      resolvedEnglishBody: enCta.testflightDirectEnabled
        ? "Thanks for signing up for Savvy! Download Savvy on the Apple App Store now, or join iOS TestFlight below to preview upcoming builds."
        : "Thanks for signing up for Savvy! Download Savvy on the Apple App Store now to turn saved social links into pins on your private map.",
    };
  }

  if (zhCta.testflightDirectEnabled) {
    return {
      resolvedRelease,
      resolvedTf,
      zhCta,
      enCta,
      resolvedBadge: "TESTFLIGHT · PRE-ORDER",
      resolvedHeadline: headline,
      resolvedIntro: intro,
      resolvedEnglishHeadline: englishHeadline,
      resolvedEnglishBody: englishBody,
    };
  }

  if (resolvedTf === "full") {
    return {
      resolvedRelease,
      resolvedTf,
      zhCta,
      enCta,
      resolvedBadge: "WAITLIST · PRE-ORDER",
      resolvedHeadline: "你已加入 Savvy iOS TestFlight 優先候補名單",
      resolvedIntro:
        "目前 iOS TestFlight 名額已額滿，我們已把你的 Email 加入優先候補名單；一有空位或正式上架將第一時間通知你。現在可先在 App Store 免費預購，正式版推出當日會自動下載到你的 iPhone。",
      resolvedEnglishHeadline: "You’re on the Savvy iOS TestFlight waitlist",
      resolvedEnglishBody:
        "iOS TestFlight is currently full. You’re on our priority waitlist — we’ll email you as soon as seats open or on launch day. In the meantime, pre-order free on the App Store so the official release installs automatically.",
    };
  }

  return {
    resolvedRelease,
    resolvedTf,
    zhCta,
    enCta,
    resolvedBadge: "APP STORE · PRE-ORDER",
    resolvedHeadline: `${zhCta.storePrimaryLabel} — Savvy for iOS`,
    resolvedIntro:
      "感謝關注 Savvy！現在即可前往 Apple App Store 免費預購 Savvy，正式版上架當日將自動下載到你的 iPhone；有新試用名額或上架通知我們也會第一時間寄信給你。",
    resolvedEnglishHeadline: `${enCta.storePrimaryLabel} — Savvy for iOS`,
    resolvedEnglishBody:
      "Thanks for signing up for Savvy! Pre-order free on the Apple App Store today so the official release installs automatically on launch day, and we’ll email you with any beta or launch updates.",
  };
}

export function confirmationTextFor(
  testflightUrl = TESTFLIGHT_URL,
  appStoreUrl = APP_STORE_URL,
  pagePath = null,
  {
    releaseState = APP_RELEASE_STATE,
    testflightState = TESTFLIGHT_STATE,
  } = {},
) {
  const tfUrl =
    safeHttpsUrl(testflightUrl) ?? safeHttpsUrl(TESTFLIGHT_URL) ?? DEFAULT_TESTFLIGHT_URL;
  const storeUrl =
    safeHttpsUrl(appStoreUrl) ?? safeHttpsUrl(APP_STORE_URL) ?? DEFAULT_APP_STORE_URL;
  const normalizedPagePath = normalizeSameOriginPagePath(pagePath);
  const requestedPageUrl = normalizedPagePath ? `${SAVVY_SITE_ORIGIN}${normalizedPagePath}` : null;
  const isTravelGuidePath = Boolean(
    normalizedPagePath && TRAVEL_GUIDE_PAGE_PATH_RE.test(normalizedPagePath),
  );
  const {
    zhCta,
    enCta,
    resolvedHeadline,
    resolvedIntro,
    resolvedEnglishHeadline,
    resolvedEnglishBody,
  } = resolveConfirmationCopy(releaseState, testflightState);

  return [
    confirmationSubject,
    "",
    resolvedHeadline,
    "",
    resolvedIntro,
    "",
    ...(requestedPageUrl
      ? [
          isTravelGuidePath
            ? `重開這份實拍地圖指南（裝好 App 後按 1 鍵匯入）：${requestedPageUrl}`
            : `開啟你剛才瀏覽的 Savvy 實拍地圖／頁面：${requestedPageUrl}`,
          "",
        ]
      : []),
    ...(zhCta.testflightDirectEnabled ? [`下載 iOS TestFlight 立即試用：${tfUrl}`] : []),
    `${zhCta.storePrimaryLabel}：${storeUrl}`,
    ...(zhCta.testflightDirectEnabled ? [testflightNote] : []),
    "",
    "3 步快速開始：",
    ...steps.map(([num, label]) => `${num}. ${label}`),
    "",
    feedbackLead,
    ...feedbackPrompts.map((item) => `- ${item}`),
    "",
    "也可以追蹤或私訊我們：",
    ...SAVVY_SOCIAL_LINKS.map((item) => `- ${item.label}: ${item.url}`),
    "",
    "---",
    resolvedEnglishHeadline,
    resolvedEnglishBody,
    ...(requestedPageUrl
      ? [
          isTravelGuidePath
            ? `Reopen this photo map guide (1-tap import once Savvy is installed): ${requestedPageUrl}`
            : `Open the Savvy map & guide you requested: ${requestedPageUrl}`,
        ]
      : []),
    ...(enCta.testflightDirectEnabled ? [`Try now on TestFlight: ${tfUrl}`] : []),
    `${enCta.storePrimaryLabel}: ${storeUrl}`,
    "",
    "— Savvy · savvy.jeezlabs.io",
  ].join("\n");
}

export const confirmationText = confirmationTextFor();

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function confirmationHtml(
  iconUrl = SAVVY_ICON_URL,
  {
    unsubscribeUrl = "",
    socialIconUrls = {},
    testflightUrl = TESTFLIGHT_URL,
    appStoreUrl = APP_STORE_URL,
    pagePath = null,
    releaseState = APP_RELEASE_STATE,
    testflightState = TESTFLIGHT_STATE,
  } = {},
) {
  const safeIcon = escapeHtml(safeEmailIconUrl(iconUrl) ?? SAVVY_ICON_URL);
  const safeTestFlight = escapeHtml(
    safeHttpsUrl(testflightUrl) ?? safeHttpsUrl(TESTFLIGHT_URL) ?? DEFAULT_TESTFLIGHT_URL,
  );
  const safeAppStore = escapeHtml(
    safeHttpsUrl(appStoreUrl) ?? safeHttpsUrl(APP_STORE_URL) ?? DEFAULT_APP_STORE_URL,
  );
  const normalizedPagePath = normalizeSameOriginPagePath(pagePath);
  const requestedPageUrl = normalizedPagePath ? `${SAVVY_SITE_ORIGIN}${normalizedPagePath}` : null;
  const isTravelGuidePath = Boolean(
    normalizedPagePath && TRAVEL_GUIDE_PAGE_PATH_RE.test(normalizedPagePath),
  );
  const safeRequestedPageUrl = requestedPageUrl ? escapeHtml(requestedPageUrl) : "";
  const safeUnsubscribe = escapeHtml(safeUnsubscribeUrl(unsubscribeUrl));
  const {
    resolvedRelease,
    zhCta,
    enCta,
    resolvedBadge,
    resolvedHeadline,
    resolvedIntro,
    resolvedEnglishHeadline,
    resolvedEnglishBody,
  } = resolveConfirmationCopy(releaseState, testflightState);
  const primaryCtaHref = zhCta.testflightDirectEnabled ? safeTestFlight : safeAppStore;
  const primaryCtaLabel = zhCta.testflightDirectEnabled
    ? "下載 iOS TestFlight 立即試用 →"
    : `${escapeHtml(zhCta.storePrimaryLabel)} →`;
  const secondaryCtaHtml = zhCta.testflightDirectEnabled
    ? `\n              <p style="margin:0 0 10px;font-size:13.5px;line-height:1.6"><a href="${safeAppStore}" target="_blank" rel="noopener noreferrer" style="color:#111111;font-weight:700;text-decoration:underline">${escapeHtml(resolvedRelease === "live" ? zhCta.storePrimaryLabel : `同時前往 ${zhCta.storePrimaryLabel}（上架自動下載）`)} →</a></p>\n              <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#6E6D6A">${escapeHtml(testflightNote)}</p>`
    : `\n              <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#6E6D6A">${escapeHtml(zhCta.storeSubnote)}</p>`;
  const englishLinksHtml = enCta.testflightDirectEnabled
    ? `                    <p style="margin:0 0 8px;font-size:13px;line-height:1.5"><a href="${safeTestFlight}" target="_blank" rel="noopener noreferrer" style="color:#111111;font-weight:700;text-decoration:underline">Try Savvy now on iOS TestFlight →</a></p>\n                    <p style="margin:0 0 16px;font-size:13px;line-height:1.5"><a href="${safeAppStore}" target="_blank" rel="noopener noreferrer" style="color:#111111;font-weight:700;text-decoration:underline">${escapeHtml(enCta.storePrimaryLabel)} →</a></p>`
    : `                    <p style="margin:0 0 16px;font-size:13px;line-height:1.5"><a href="${safeAppStore}" target="_blank" rel="noopener noreferrer" style="color:#111111;font-weight:700;text-decoration:underline">${escapeHtml(enCta.storePrimaryLabel)} →</a></p>`;
  const stepRows = steps
    .map(
      ([num, label], index) => `
                <tr>
                  <td valign="top" width="28" style="vertical-align:top;padding:${index === 0 ? "2px" : "12px"} 8px 0 0;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:12px;font-weight:700;line-height:1.55;letter-spacing:0.04em;color:#6E6D6A;white-space:nowrap">${num}</td>
                  <td valign="top" style="vertical-align:top;padding:${index === 0 ? "0" : "10px"} 0 0;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:14px;line-height:1.55;color:#111111">${escapeHtml(label)}</td>
                </tr>`,
    )
    .join("");
  const feedbackRows = feedbackPrompts
    .map(
      (item, index) => `
              <tr>
                <td valign="top" width="14" style="vertical-align:top;padding:${index === 0 ? "0" : "6px"} 6px 0 0;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:14px;line-height:1.6;color:#6E6D6A">•</td>
                <td valign="top" style="vertical-align:top;padding:${index === 0 ? "0" : "6px"} 0 0;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:14px;line-height:1.6;color:#3A3937">${escapeHtml(item)}</td>
              </tr>`,
    )
    .join("");
  const socialPills = SAVVY_SOCIAL_LINKS
    .map((item, index) => {
      const socialIcon = safeEmailIconUrl(socialIconUrls?.[item.id]) ?? item.iconUrl;
      const safeUrl = escapeHtml(item.url);
      const safeLabel = escapeHtml(item.label);
      const rightMargin = index === SAVVY_SOCIAL_LINKS.length - 1 ? "0" : "8px";
      return `
                <table role="presentation" cellspacing="0" cellpadding="0" style="display:inline-table;vertical-align:top;margin:0 ${rightMargin} 8px 0;background-color:#F7F7F5;border:1px solid #E6E5E2;border-radius:999px">
                  <tr>
                    <td valign="middle" style="padding:7px 0 7px 11px;line-height:1">
                      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:block;text-decoration:none"><img src="${escapeHtml(socialIcon)}" width="14" height="14" alt="${safeLabel}" style="display:block;width:14px;height:14px;border:0"></a>
                    </td>
                    <td valign="middle" style="padding:7px 12px 7px 6px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:12.5px;font-weight:600;line-height:1.2;white-space:nowrap">
                      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#111111;text-decoration:none">${safeLabel}</a>
                    </td>
                  </tr>
                </table>`;
    })
    .join("");
  const requestedPageCardZh = safeRequestedPageUrl
    ? `
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F7F5;border:1px solid #E6E5E2;border-radius:14px;margin:0 0 18px">
                <tr>
                  <td style="padding:14px 18px">
                    <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.04em;color:#6E6D6A">${isTravelGuidePath ? "你收藏的實拍地圖指南" : "你剛才瀏覽的實拍地圖／頁面"}</p>
                    <p style="margin:0;font-size:14px;line-height:1.55"><a href="${safeRequestedPageUrl}" target="_blank" rel="noopener noreferrer" style="color:#111111;font-weight:700;text-decoration:underline;word-break:break-all">${isTravelGuidePath ? "重開這份實拍地圖指南（裝好 App 後按 1 鍵匯入） →" : "開啟剛剛的實拍地圖連結 →"}</a></p>
                  </td>
                </tr>
              </table>`
    : "";
  const requestedPageLinkEn = safeRequestedPageUrl
    ? `
                    <p style="margin:0 0 8px;font-size:13px;line-height:1.5"><a href="${safeRequestedPageUrl}" target="_blank" rel="noopener noreferrer" style="color:#111111;font-weight:700;text-decoration:underline">${isTravelGuidePath ? "Reopen this photo map guide →" : "Open the Savvy map &amp; guide you requested →"}</a></p>`
    : "";
  const unsubscribeBlock = safeUnsubscribe
    ? `<p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:#8A8985"><a href="${safeUnsubscribe}" style="color:#6E6D6A;text-decoration:underline">取消訂閱 Unsubscribe</a></p>`
    : "";

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(confirmationSubject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F7F5;color:#111111;-webkit-font-smoothing:antialiased">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(resolvedIntro)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F7F5">
    <tr>
      <td align="center" style="padding:36px 16px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background-color:#FFFFFF;border:1px solid #E6E5E2;border-radius:20px">
          <tr>
            <td style="padding:28px 28px 0">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td valign="middle" style="line-height:1">
                          <img src="${safeIcon}" width="36" height="36" alt="Savvy" style="display:block;width:36px;height:36px;border-radius:9px;border:1px solid #E6E5E2">
                        </td>
                        <td valign="middle" style="padding-left:10px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:17px;font-weight:700;letter-spacing:-0.01em;color:#111111;white-space:nowrap">
                          Savvy
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:4px 10px;background-color:#F7F7F5;border:1px solid #E6E5E2;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text',Arial,sans-serif;font-size:11px;font-weight:600;letter-spacing:0.04em;color:#6E6D6A;white-space:nowrap">${escapeHtml(resolvedBadge)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px 28px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif">
              <h1 style="margin:0 0 12px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:26px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:#111111">${escapeHtml(resolvedHeadline)}</h1>
              <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#474643">${escapeHtml(resolvedIntro)}</p>${requestedPageCardZh}
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 12px">
                <tr>
                  <td align="center" bgcolor="#111111" style="background-color:#111111;border-radius:999px">
                    <a href="${primaryCtaHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;background-color:#111111;border:1px solid #111111;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:15px;font-weight:700;line-height:1.2;color:#FFFFFF;text-decoration:none">${primaryCtaLabel}</a>
                  </td>
                </tr>
              </table>${secondaryCtaHtml}
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F7F5;border:1px solid #ECEBE8;border-radius:14px;margin:0 0 24px">
                <tr>
                  <td style="padding:18px 20px">
                    <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6E6D6A">3 步快速上手</p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${stepRows}
                    </table>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-size:14px;font-weight:700;line-height:1.6;color:#111111">${escapeHtml(feedbackLead)}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px">${feedbackRows}
              </table>
              <p style="margin:0 0 10px;font-size:13px;font-weight:600;color:#6E6D6A">也可以追蹤或私訊我們回饋：</p>
              <div style="margin:0 0 14px;font-size:0;line-height:0">${socialPills}
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #E6E5E2">
                <tr>
                  <td lang="en" style="padding-top:18px">
                    <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#111111">${escapeHtml(resolvedEnglishHeadline)}</p>
                    <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#6E6D6A">${escapeHtml(resolvedEnglishBody)}</p>${requestedPageLinkEn}
${englishLinksHtml}
                    <p style="margin:0;font-size:13px;font-weight:600;color:#6E6D6A">— Savvy · <a href="https://savvy.jeezlabs.io" style="color:#6E6D6A;text-decoration:none">savvy.jeezlabs.io</a></p>
                    ${unsubscribeBlock}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
