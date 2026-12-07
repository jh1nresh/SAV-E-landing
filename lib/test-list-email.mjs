export const DEFAULT_TESTFLIGHT_URL = "https://testflight.apple.com/join/aSVm9hRJ";
export const TESTFLIGHT_URL =
  process.env.NEXT_PUBLIC_TESTFLIGHT_URL?.trim() || DEFAULT_TESTFLIGHT_URL;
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
];

export const confirmationSubject = "你的 Savvy iOS TestFlight 試用邀請已就緒";

const headline = "歡迎試用 Savvy，現在就能下載";
const intro =
  "Savvy Build 1.0.0 iOS Beta 現已開放。免費帳號可收藏 100 個口袋地點，並享有每日 10 次 Savvy AI 行程對話。";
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
const englishHeadline = "Your Savvy iOS TestFlight invite is ready";
const englishBody =
  "Savvy Build 1.0.0 Beta is live with 100 free saved places and 10 daily Savvy AI trips. Tap the link below to install via Apple TestFlight, and simply hit Reply to tell us how saving your first spot felt, what you liked or got stuck on, and what you want next.";

export function confirmationTextFor(testflightUrl = TESTFLIGHT_URL) {
  const url = testflightUrl?.trim() || TESTFLIGHT_URL;
  return [
    confirmationSubject,
    "",
    headline,
    "",
    intro,
    "",
    `下載 iOS TestFlight 試用版：${url}`,
    testflightNote,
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
    englishHeadline,
    englishBody,
    `Download on TestFlight: ${url}`,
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
  { unsubscribeUrl = "", socialIconUrls = {}, testflightUrl = TESTFLIGHT_URL } = {},
) {
  const safeIcon = escapeHtml(iconUrl);
  const safeTestFlight = escapeHtml(testflightUrl?.trim() || TESTFLIGHT_URL);
  const safeUnsubscribe = unsubscribeUrl ? escapeHtml(unsubscribeUrl) : "";
  const stepRows = steps
    .map(
      ([num, label], index) => `
                <tr>
                  <td valign="top" width="32" style="padding:${index === 0 ? "0" : "10px"} 10px 0 0;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.04em;color:#6E6D6A">${num}</td>
                  <td valign="top" style="padding:${index === 0 ? "0" : "10px"} 0 0;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:14px;line-height:1.55;color:#111111">${escapeHtml(label)}</td>
                </tr>`,
    )
    .join("");
  const feedbackRows = feedbackPrompts
    .map(
      (item, index) => `
              <tr>
                <td valign="top" width="16" style="padding:${index === 0 ? "0" : "6px"} 6px 0 0;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:14px;line-height:1.6;color:#6E6D6A">•</td>
                <td valign="top" style="padding:${index === 0 ? "0" : "6px"} 0 0;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:14px;line-height:1.6;color:#3A3937">${escapeHtml(item)}</td>
              </tr>`,
    )
    .join("");
  const socialPills = SAVVY_SOCIAL_LINKS
    .map((item) => {
      const socialIcon = socialIconUrls[item.id] ?? item.iconUrl;
      return `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin:0 6px 8px 0;padding:7px 11px;background:#F7F7F5;border:1px solid #E6E5E2;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:12.5px;font-weight:600;line-height:1.2;color:#111111;text-decoration:none"><img src="${escapeHtml(socialIcon)}" width="14" height="14" alt="" style="display:inline-block;width:14px;height:14px;vertical-align:-2px;margin-right:5px;border:0">${escapeHtml(item.label)}</a>`;
    })
    .join("");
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
<body style="margin:0;padding:0;background:#F7F7F5;color:#111111;-webkit-font-smoothing:antialiased">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(intro)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F7F5">
    <tr>
      <td align="center" style="padding:36px 16px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background:#FFFFFF;border:1px solid #E6E5E2;border-radius:20px">
          <tr>
            <td style="padding:28px 28px 0">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="46" valign="middle">
                    <img src="${safeIcon}" width="36" height="36" alt="Savvy" style="display:block;width:36px;height:36px;border-radius:9px;border:1px solid #E6E5E2">
                  </td>
                  <td valign="middle" style="font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:17px;font-weight:700;letter-spacing:-0.01em;color:#111111">
                    Savvy
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:4px 10px;background:#F7F7F5;border:1px solid #E6E5E2;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text',Arial,sans-serif;font-size:11px;font-weight:600;letter-spacing:0.04em;color:#6E6D6A">iOS BETA 1.0</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px 28px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif">
              <h1 style="margin:0 0 12px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:26px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:#111111">${escapeHtml(headline)}</h1>
              <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#474643">${escapeHtml(intro)}</p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 12px">
                <tr>
                  <td align="center" bgcolor="#111111" style="border-radius:999px">
                    <a href="${safeTestFlight}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','PingFang TC','Noto Sans TC',Arial,sans-serif;font-size:15px;font-weight:700;line-height:1.2;color:#FFFFFF;text-decoration:none;border-radius:999px">下載 iOS TestFlight 試用版 →</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#6E6D6A">${escapeHtml(testflightNote)}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F7F5;border:1px solid #ECEBE8;border-radius:14px;margin:0 0 24px">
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
              <div style="margin:0 0 18px">${socialPills}</div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #E6E5E2">
                <tr>
                  <td lang="en" style="padding-top:18px">
                    <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#111111">${escapeHtml(englishHeadline)}</p>
                    <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#6E6D6A">${escapeHtml(englishBody)}</p>
                    <p style="margin:0 0 16px;font-size:13px;line-height:1.5"><a href="${safeTestFlight}" target="_blank" rel="noopener noreferrer" style="color:#111111;font-weight:700;text-decoration:underline">Download Savvy on iOS TestFlight →</a></p>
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
