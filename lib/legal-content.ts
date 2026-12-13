import type { SiteLang } from "./site-lang.mjs";

export const LEGAL_EFFECTIVE_DATE = "2026-12-13";
export const LEGAL_OPERATOR_NAME = "Savvy / JeezLabs";
export const LEGAL_CONTACT_EMAIL = "support@sav-e.app";
export const APPLE_STANDARD_EULA_URL =
  "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
export const APPLE_MANAGE_SUBSCRIPTIONS_URL =
  "https://apps.apple.com/account/subscriptions";

export interface LegalProcessorRow {
  provider: string;
  role: string;
  dataHandled: string;
}

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs?: readonly string[];
  bullets?: readonly string[];
  processors?: {
    headers: readonly [string, string, string];
    rows: readonly LegalProcessorRow[];
  };
}

export interface LegalDocument {
  title: string;
  effectiveLabel: string;
  effectiveDate: string;
  operatorLabel: string;
  operatorValue: string;
  contactLabel: string;
  lead: string;
  sections: readonly LegalSection[];
  relatedLinksLabel: string;
}

export const LEGAL_LINK_LABELS = {
  privacy: {
    "zh-Hant": "隱私權政策",
    "zh-Hans": "隐私政策",
    en: "Privacy Policy",
    ja: "プライバシーポリシー",
    ko: "개인정보처리방침",
  },
  terms: {
    "zh-Hant": "服務條款",
    "zh-Hans": "服务条款",
    en: "Terms of Use",
    ja: "利用規約",
    ko: "이용약관",
  },
  support: {
    "zh-Hant": "Savvy 支援",
    "zh-Hans": "Savvy 支持",
    en: "Savvy Support",
    ja: "Savvy サポート",
    ko: "Savvy 고객지원",
  },
  manageSubscriptions: {
    "zh-Hant": "管理 Apple 訂閱",
    "zh-Hans": "管理 Apple 订阅",
    en: "Manage Apple Subscriptions",
    ja: "Apple サブスクリプション管理",
    ko: "Apple 구독 관리",
  },
  appleEula: {
    "zh-Hant": "Apple 標準 EULA",
    "zh-Hans": "Apple 标准 EULA",
    en: "Apple Standard EULA",
    ja: "Apple 標準 EULA",
    ko: "Apple 표준 EULA",
  },
} as const;

export const PRIVACY_DOC_BY_LANG: Record<SiteLang, LegalDocument> = {
  en: {
    title: "Savvy Privacy Policy",
    effectiveLabel: "Effective & Last Updated",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "Data Controller / Operator",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "Privacy Contact",
    lead: "Savvy is your private place-memory app and travel workspace, operated by Savvy / JeezLabs. This Privacy Policy explains what information we collect, how we use and protect it, and the privacy choices you have across both the Savvy iOS app (including its Share Extension and App Clip) and our website at savvy.jeezlabs.io.",
    relatedLinksLabel: "Related policies and support",
    sections: [
      {
        id: "scope-and-plans",
        heading: "1. Private by Default & Plan Limits",
        paragraphs: [
          "Places you confirm and save stay private to your account by default. Savvy has no public social feed, displays zero ads, and never sells your personal data or saved map.",
          "Free accounts include up to 15 saved places and 10 Savvy AI queries per day (zero ads). Optional Savvy Pro subscriptions ($6.99/month or $39.99/year US base, or local App Store equivalent, with a 7-day free trial for eligible new subscribers) unlock unlimited saved places and unlimited Savvy AI queries.",
        ],
      },
      {
        id: "information-we-collect",
        heading: "2. Information We Collect (iOS App & Website)",
        bullets: [
          "Account & Authentication (Privy): When you sign in using Sign in with Apple, Sign in with Google, or Email OTP through Privy, we receive an account identifier and, depending on your sign-in method, your email address to create, authenticate, and secure your account.",
          "User Content & Features: Saved places (Map Stamps and Review Candidates), check-ins, personal travel remarks, collaborative lists, explicitly created shared links, social-post URLs you submit (such as Instagram, Threads, Xiaohongshu, TikTok, or YouTube), and screenshots or photos you upload for OCR and AI place extraction.",
          "AI & Search Queries: Text queries, pasted links, voice transcriptions, and selected screenshots sent to our place-resolution and AI providers to identify branches, extract places, or answer your travel questions.",
          "Website Browser Workspace: On savvy.jeezlabs.io/planner, trips, collections, visit progress, and journal entries are stored locally in your browser storage and do not sync automatically to the Savvy iOS app.",
          "Early-Access & Support Emails: When you join the beta or early-access list, we use Resend to store your email address and send confirmations or testing invitations. When you email support@sav-e.app, we process only the information you send to help resolve your request.",
        ],
      },
      {
        id: "device-permissions",
        heading: "3. Optional Device Permissions (User-Initiated)",
        paragraphs: [
          "Every device permission in the Savvy iOS app is optional, requested only when you trigger a related feature, and can be revoked anytime in iOS Settings.",
        ],
        bullets: [
          "Location (When In Use): Used only while the app is open to center the map, show nearby saved places, and answer nearby queries. We do not collect background location and never use location for advertising.",
          "Photos & Screenshots: Savvy only receives the specific screenshots or photos you explicitly select or share into the app for OCR and place extraction. We never scan your full photo library.",
          "Microphone & Speech Recognition: Used only when you actively initiate voice input or voice search to convert speech into a place query.",
        ],
      },
      {
        id: "telemetry-no-tracking",
        heading: "4. Privacy-Preserving Telemetry & No Ad Tracking",
        paragraphs: [
          "To understand reliability and core product funnels without profiling individuals, Savvy records privacy-preserving product interaction events via PostHog and Savvy first-party backend events.",
        ],
        bullets: [
          "Locally SHA-256 Hashed IDs: Account identifiers are hashed locally with SHA-256 before analytics events are transmitted.",
          "Zero PII in Telemetry: We do not include names, email addresses, private place lists, or exact user content inside analytics telemetry.",
          "No Cross-App Ad Tracking (NSPrivacyTracking = false): Savvy does not use IDFA, does not integrate third-party advertising SDKs, and does not track you across apps or websites owned by other companies.",
        ],
      },
      {
        id: "third-party-processors",
        heading: "5. Third-Party Service Providers & Processors",
        paragraphs: [
          "We share only the minimum data necessary with trusted infrastructure and feature processors under their respective security and privacy commitments:",
        ],
        processors: {
          headers: ["Provider", "Purpose", "Data Processed"],
          rows: [
            {
              provider: "Privy",
              role: "Authentication & session security",
              dataHandled: "Sign in with Apple, Sign in with Google, or Email OTP credentials and account ID",
            },
            {
              provider: "Supabase",
              role: "Primary database & cloud storage",
              dataHandled: "Account profile, saved places, check-ins, lists, and shared link records",
            },
            {
              provider: "Railway",
              role: "Backend API hosting & compute",
              dataHandled: "API requests, link parsing, and server-side entitlement verification",
            },
            {
              provider: "Google Places",
              role: "Place search & branch verification",
              dataHandled: "Place search text and approximate area queries to resolve addresses and metadata",
            },
            {
              provider: "Google Gemini AI",
              role: "OCR, place extraction & AI Q&A",
              dataHandled: "User-submitted links, screenshots, or prompts sent for place extraction and answers",
            },
            {
              provider: "Apple MapKit",
              role: "Native iOS map rendering & directions",
              dataHandled: "Map region display, geocoding, and user-initiated handoff to Apple Maps",
            },
            {
              provider: "AMap / AutoNavi (高德地圖)",
              role: "Mainland China basemap & POI",
              dataHandled: "Map tiles and local place lookups when viewing Mainland China locations",
            },
            {
              provider: "PostHog",
              role: "Privacy-preserving funnel analytics",
              dataHandled: "Locally SHA-256 hashed IDs and aggregate feature events (zero PII, no ad tracking)",
            },
            {
              provider: "Resend",
              role: "Transactional & early-access email",
              dataHandled: "Email address for beta/early-access confirmations and invitations",
            },
            {
              provider: "Travelpayouts & Travel Affiliate Partners",
              role: "Clearly marked web travel affiliate links",
              dataHandled: "Standard referral parameters on savvy.jeezlabs.io (including Travelpayouts Drive and partner links such as Klook, Trip.com, and KKday); never used for iOS ad tracking",
            },
          ],
        },
      },
      {
        id: "retention-and-deletion",
        heading: "6. Data Retention & Account Deletion",
        paragraphs: [
          "We retain your saved places and account data while your account remains active or until you delete individual items or your entire account. Public shared links remain accessible only until you revoke or delete them.",
        ],
        bullets: [
          "In-App Account Deletion (Recommended): Open the Savvy iOS app, go to Profile → Delete Account, and confirm. This permanently deletes your account and associated personal data from our active systems.",
          "Email Deletion Fallback: You may also email support@sav-e.app from your account email address to request account deletion or removal of a web early-access signup.",
          "Subscriptions & Browser Storage: Deleting your Savvy account does not automatically cancel an active Apple App Store subscription—manage or cancel subscriptions in iOS Account Settings. Clearing your browser site data removes local web workspace storage.",
        ],
      },
      {
        id: "your-privacy-rights",
        heading: "7. Your Privacy Rights (Taiwan PDPA / GDPR / CCPA)",
        paragraphs: [
          "Depending on your jurisdiction—including under Taiwan's Personal Data Protection Act (PDPA / 個資法), the EU/UK General Data Protection Regulation (GDPR), and the California Consumer Privacy Act (CCPA/CPRA)—you have the right to:",
        ],
        bullets: [
          "Access & Inquiry: Request confirmation of whether we process your personal data and obtain a copy.",
          "Data Portability / Export: Request export of your saved data in a portable format.",
          "Correction / Rectification: Update or correct inaccurate personal information.",
          "Deletion / Stop Processing: Request permanent deletion or cessation of collection, processing, or use of your personal data.",
          "No Sale & Non-Discrimination: We do not sell or share personal information for cross-context behavioral advertising, and we will never discriminate against you for exercising your privacy rights.",
        ],
      },
      {
        id: "children-privacy",
        heading: "8. Children's Privacy",
        paragraphs: [
          "Savvy is not directed to children under 13 (or the higher minimum digital consent age required in your jurisdiction), and we do not knowingly collect personal information from children under 13. If you believe a child has provided personal data to Savvy, please contact support@sav-e.app and we will promptly delete it.",
        ],
      },
      {
        id: "controller-and-updates",
        heading: "9. Data Controller, Policy Changes & Contact",
        paragraphs: [
          "Savvy is operated by Savvy / JeezLabs (savvy.jeezlabs.io). We may update this Privacy Policy as our app or applicable laws evolve; any update will carry a new Effective & Last Updated date on this page.",
          "For privacy questions, data rights requests, or deletion support, contact support@sav-e.app. Please avoid sending passwords, access tokens, or unrelated private archives in support emails.",
        ],
      },
    ],
  },
  "zh-Hant": {
    title: "Savvy 隱私權政策",
    effectiveLabel: "生效與最後更新日期",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "資料控制者／營運方",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "隱私聯絡信箱",
    lead: "Savvy 是由 Savvy / JeezLabs 營運的私人地點記憶 App 與旅遊工作區。本隱私權政策說明我們在 Savvy iOS App（包含 Share Extension 與 App Clip）以及官方網站 savvy.jeezlabs.io 中蒐集哪些資料、如何使用與保護，以及你享有的隱私權利。",
    relatedLinksLabel: "相關條款與支援",
    sections: [
      {
        id: "scope-and-plans",
        heading: "1. 預設私密原則與方案額度",
        paragraphs: [
          "你確認並收藏的地點預設只屬於你的私人帳號。Savvy 沒有公開社群動態牆、完全零廣告，也絕不販售你的個人資料或地圖收藏。",
          "免費方案包含 15 個收藏地點與每日 10 次 Savvy AI 查詢（零廣告）。可選購之 Savvy Pro 訂閱（美區定價每月 $6.99 或每年 $39.99 美元，或依 Apple App Store 當地幣別定價；符合資格的新訂戶享有 7 天免費試用）可解鎖無限收藏地點與無限 Savvy AI 查詢。",
        ],
      },
      {
        id: "information-we-collect",
        heading: "2. 我們蒐集的資料（iOS App 與官網）",
        bullets: [
          "帳號與身分驗證（Privy）：當你透過 Privy 使用 Sign in with Apple、Google 帳號（Sign in with Google）或 Email OTP 登入時，我們會接收帳號識別碼，並依登入方式接收你的電子郵件地址，用於建立與保護帳號安全。",
          "使用者內容與功能資料：你收藏的地點（Map Stamps 與待確認候選）、打卡紀錄、個人筆記、協作清單、你主動建立的分享連結、貼上的社群貼文網址（如 Instagram、Threads、小紅書、TikTok、YouTube），以及你主動上傳用於 OCR 與 AI 地點擷取的截圖或照片。",
          "AI 與搜尋查詢：你輸入的搜尋文字、貼上連結、語音轉錄文字與選取的截圖，會傳送至地點解析與 AI 服務商，以辨識正確分店、擷取地點或回答旅遊問題。",
          "網頁版旅遊工作區：於 savvy.jeezlabs.io/planner 建立的行程、收藏、造訪進度與遊記僅儲存於你的瀏覽器本機空間，目前不會自動同步至 Savvy iOS App。",
          "搶先體驗與客服信件：當你報名測試或搶先體驗名單時，我們透過 Resend 保存你填寫的 Email 以寄送確認與試用邀請；寄信至 support@sav-e.app 時，我們僅處理你提供的內容以協助解決問題。",
        ],
      },
      {
        id: "device-permissions",
        heading: "3. 選用裝置權限（均由使用者主動觸發）",
        paragraphs: [
          "Savvy iOS App 的所有裝置權限皆為選用，僅於你使用對應功能時請求，並可隨時在 iOS 系統設定中撤回。",
        ],
        bullets: [
          "位置資訊（使用 App 期間 / When In Use）：僅於開啟 App 時用於地圖定位、顯示附近已收藏地點與回答附近查詢；我們不在背景蒐集定位，也不用於廣告投放。",
          "照片與截圖：僅存取你明確挑選或透過系統分享傳入 Savvy 的特定照片或截圖，用於 OCR 與地點擷取，絕不掃描你的整個相簿。",
          "麥克風與語音辨識：僅於你主動點擊語音輸入或語音搜尋時啟用，用於將語音轉為地點查詢文字。",
        ],
      },
      {
        id: "telemetry-no-tracking",
        heading: "4. 隱私保護遙測與零跨 App 廣告追蹤",
        paragraphs: [
          "為維護服務穩定性與改善核心使用流程，Savvy 透過 PostHog 與第一方後端事件記錄具隱私保護設計的產品互動遙測。",
        ],
        bullets: [
          "本機 SHA-256 雜湊識別碼：帳號識別碼在傳送分析事件前，皆先於裝置端以 SHA-256 單向雜湊處理。",
          "遙測不含任何個人識別資訊（零 PII）：分析事件不包含姓名、Email、私人地點清單或具體筆記內容。",
          "不進行跨 App 廣告追蹤（NSPrivacyTracking = false）：Savvy 不使用 IDFA、不內嵌任何第三方廣告 SDK，也不會跨其他公司的 App 或網站追蹤你。",
        ],
      },
      {
        id: "third-party-processors",
        heading: "5. 第三方資料處理者與服務供應商",
        paragraphs: [
          "我們僅在提供服務所需之最小範圍內，將資料交由以下受信任的基礎設施與功能供應商處理：",
        ],
        processors: {
          headers: ["服務供應商", "用途", "處理資料範圍"],
          rows: [
            {
              provider: "Privy",
              role: "身分驗證與工作階段安全",
              dataHandled: "Sign in with Apple、Google 帳號或 Email OTP 驗證資訊與帳號識別碼",
            },
            {
              provider: "Supabase",
              role: "主要資料庫與雲端儲存",
              dataHandled: "帳號設定檔、收藏地點、打卡紀錄、清單與分享連結資料",
            },
            {
              provider: "Railway",
              role: "後端 API 託管與運算",
              dataHandled: "API 請求處理、連結解析與伺服器端訂閱權限驗證",
            },
            {
              provider: "Google Places",
              role: "地點搜尋與分店核對",
              dataHandled: "地點查詢文字與大致區域資訊，用於解析地址與店家資訊",
            },
            {
              provider: "Google Gemini AI",
              role: "截圖 OCR、地點擷取與 AI 問答",
              dataHandled: "你主動送出的連結、截圖或提問內容",
            },
            {
              provider: "Apple MapKit",
              role: "iOS 原生地圖顯示與導航開啟",
              dataHandled: "地圖區域載入、地理編碼與你主動開啟的 Apple 地圖路線",
            },
            {
              provider: "AMap / AutoNavi（高德地圖）",
              role: "中國大陸底圖與在地 POI 查詢",
              dataHandled: "瀏覽中國大陸地點時之地圖圖磚與當地地點查詢",
            },
            {
              provider: "PostHog",
              role: "隱私保護產品漏斗分析",
              dataHandled: "本機 SHA-256 雜湊 ID 與彙總互動事件（零 PII、零廣告追蹤）",
            },
            {
              provider: "Resend",
              role: "交易通知與搶先體驗信件",
              dataHandled: "測試報名與確認邀請寄送所需之電子郵件地址",
            },
            {
              provider: "Travelpayouts 與旅遊聯盟夥伴",
              role: "網站明確標示之旅遊訂購／聯盟連結",
              dataHandled: "savvy.jeezlabs.io 上之標準導購參數（含 Travelpayouts Drive 及 Klook、Trip.com、KKday 等外部旅遊連結）；絕不用於 iOS 廣告追蹤",
            },
          ],
        },
      },
      {
        id: "retention-and-deletion",
        heading: "6. 資料保留與帳號刪除方式",
        paragraphs: [
          "我們會在你的帳號存續期間保留你的收藏地點與相關資料，直到你刪除個別項目或整個帳號。公開分享連結在你取消分享或刪除前可供存取。",
        ],
        bullets: [
          "App 內立即刪除帳號（建議方式）：打開 Savvy iOS App → 前往「個人檔案（Profile）」→ 選擇「刪除帳號（Delete Account）」並確認，即可永久刪除你的帳號與關聯個人資料。",
          "Email 備援刪除管道：你也可以從帳號電子郵件寄信至 support@sav-e.app 申請刪除帳號，或要求移除官網搶先體驗／測試名單的 Email。",
          "訂閱與瀏覽器本機資料提醒：刪除 Savvy 帳號不會自動取消進行中的 Apple App Store 訂閱，請至 iOS 帳號設定取消訂閱；清除瀏覽器網站資料即可移除網頁版工作區的本機紀錄。",
        ],
      },
      {
        id: "your-privacy-rights",
        heading: "7. 你的隱私權利（台灣個資法 PDPA／GDPR／CCPA）",
        paragraphs: [
          "依據台灣《個人資料保護法》（PDPA）、歐盟／英國《一般資料保護規則》（GDPR）及美國加州《消費者隱私法》（CCPA/CPRA）等適用法規，你享有以下權利：",
        ],
        bullets: [
          "查詢、閱覽與製給複製本：查詢我們是否處理你的個人資料並請求提供副本。",
          "資料可攜／匯出權：請求以可攜式格式匯出你的收藏資料。",
          "補充或更正權：更正不正確或不完整的個人資料。",
          "刪除與停止蒐集／處理／利用權：請求永久刪除或停止處理你的個人資料。",
          "絕不販售與不歧視原則：我們不販售個人資料，也不將資料用於跨情境行為廣告，更不會因你行使隱私權利而給予差別待遇。",
        ],
      },
      {
        id: "children-privacy",
        heading: "8. 兒童隱私保護",
        paragraphs: [
          "Savvy 並非以未滿 13 歲兒童（或當地法律規定之較高數位同意年齡）為對象，我們不會刻意蒐集未滿 13 歲兒童的個人資料。若你認為有兒童誤向我們提供資料，請來信 support@sav-e.app，我們將立即刪除。",
        ],
      },
      {
        id: "controller-and-updates",
        heading: "9. 資料控制者、政策更新與聯絡方式",
        paragraphs: [
          "Savvy 由 Savvy / JeezLabs（savvy.jeezlabs.io）營運並擔任資料控制者。我們可能隨產品功能或法令變動修訂本政策，並於本頁標示最新的生效與更新日期。",
          "如有任何隱私疑問、個資權利請求或刪除需求，請寄信至 support@sav-e.app。來信時請勿附上密碼、存取權杖或無關的完整私人檔案。",
        ],
      },
    ],
  },
  "zh-Hans": {
    title: "Savvy 隐私政策",
    effectiveLabel: "生效与最后更新日期",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "数据控制者／运营方",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "隐私联系邮箱",
    lead: "Savvy 是由 Savvy / JeezLabs 运营的私人地点记忆 App 与旅行工作区。本隐私政策说明我们在 Savvy iOS App（包括 Share Extension 与 App Clip）以及官网 savvy.jeezlabs.io 中收集哪些信息、如何使用与保护，以及你享有的隐私权利。",
    relatedLinksLabel: "相关条款与支持",
    sections: [
      {
        id: "scope-and-plans",
        heading: "1. 默认私密原则与方案额度",
        paragraphs: [
          "你确认并收藏的地点默认仅属于你的个人账号。Savvy 没有公开社交动态流、完全零广告，也绝不出售你的个人数据或地图收藏。",
          "免费方案包含 15 个收藏地点与每日 10 次 Savvy AI 查询（零广告）。可选 Savvy Pro 订阅（美区基准价每月 $6.99 或每年 $39.99 美元，或按 Apple App Store 当地货币计价；符合条件的新订户享有 7 天免费试用）可解锁无限收藏地点与无限 Savvy AI 查询。",
        ],
      },
      {
        id: "information-we-collect",
        heading: "2. 我们收集的信息（iOS App 与官网）",
        bullets: [
          "账号与身份验证（Privy）：当你通过 Privy 使用 Sign in with Apple、Google 账号（Sign in with Google）或 Email OTP 登录时，我们会接收账号标识符，并根据登录方式接收你的电子邮箱，用于创建与保障账号安全。",
          "用户内容与功能数据：你收藏的地点（Map Stamps 与待确认候选）、打卡记录、个人随笔、协作清单、你主动创建的分享链接、提交的社媒帖子链接（如 Instagram、Threads、小红书、TikTok、YouTube），以及你主动上传用于 OCR 与 AI 地点提取的截图或照片。",
          "AI 与搜索查询：你输入的搜索词、粘贴链接、语音转写文本与所选截图会发送至地点解析与 AI 服务商，用于识别门店、提取地点或回答旅行问题。",
          "网页版旅行工作区：在 savvy.jeezlabs.io/planner 中创建的行程、收藏、到访进度与游记仅保存在你的浏览器本地，目前不会自动同步到 Savvy iOS App。",
          "内测报名与支持邮件：报名测试或抢先体验时，我们使用 Resend 保存你的邮箱并发送确认与邀请邮件；发邮件至 support@sav-e.app 时，我们仅处理你提供的信息以协助解决问题。",
        ],
      },
      {
        id: "device-permissions",
        heading: "3. 可选设备权限（均由用户主动触发）",
        paragraphs: [
          "Savvy iOS App 中的所有设备权限均为可选，仅在你主动触发对应功能时请求，且随时可在 iOS 系统设置中关闭。",
        ],
        bullets: [
          "位置信息（使用 App 期间 / When In Use）：仅在使用 App 时用于地图定位、显示附近收藏地点及回答附近查询；不会在后台收集定位，也不用于广告投放。",
          "照片与截图：仅读取你明确选择或通过系统分享传入 Savvy 的特定截图或照片，用于 OCR 与地点提取，绝不扫描整个相册。",
          "麦克风与语音识别：仅在你主动点击语音输入或语音搜索时启用，用于将语音转为地点查询文本。",
        ],
      },
      {
        id: "telemetry-no-tracking",
        heading: "4. 隐私保护遥测与零跨 App 广告追踪",
        paragraphs: [
          "为保障服务稳定性并优化核心使用流程，Savvy 通过 PostHog 与第一方后端事件记录具备隐私保护设计的产品交互遥测。",
        ],
        bullets: [
          "本地 SHA-256 哈希标识：账号标识符在发送分析事件前，先在设备本地通过 SHA-256 单向哈希处理。",
          "遥测零个人身份信息（零 PII）：分析事件不包含姓名、邮箱、私人地点清单或个人记录内容。",
          "无跨 App 广告追踪（NSPrivacyTracking = false）：Savvy 不使用 IDFA、不集成第三方广告 SDK，也不会跨其他公司的 App 或网站追踪你。",
        ],
      },
      {
        id: "third-party-processors",
        heading: "5. 第三方数据处理者与服务提供商",
        paragraphs: [
          "我们仅在提供服务所需的最小范围内，将数据交由以下受信任的基础设施与功能服务商处理：",
        ],
        processors: {
          headers: ["服务提供商", "用途", "处理数据范围"],
          rows: [
            {
              provider: "Privy",
              role: "身份验证与会话安全",
              dataHandled: "Sign in with Apple、Google 账号或 Email OTP 登录凭据与账号 ID",
            },
            {
              provider: "Supabase",
              role: "主数据库与云存储",
              dataHandled: "账号资料、收藏地点、打卡记录、清单与分享链接记录",
            },
            {
              provider: "Railway",
              role: "后端 API 托管与计算",
              dataHandled: "API 请求处理、链接解析与服务端订阅权益校验",
            },
            {
              provider: "Google Places",
              role: "地点搜索与门店核验",
              dataHandled: "地点搜索词与大致区域信息，用于解析地址和商户元数据",
            },
            {
              provider: "Google Gemini AI",
              role: "截图 OCR、地点提取与 AI 问答",
              dataHandled: "你主动提交的链接、截图或提问内容",
            },
            {
              provider: "Apple MapKit",
              role: "iOS 原生地图展示与导航跳转",
              dataHandled: "地图区域渲染、地理编码及用户主动发起的 Apple 地图导航",
            },
            {
              provider: "AMap / AutoNavi（高德地图）",
              role: "中国大陆底图与本地 POI 检索",
              dataHandled: "查看中国大陆地点时的地图瓦片与本地兴趣点查询",
            },
            {
              provider: "PostHog",
              role: "隐私保护产品漏斗分析",
              dataHandled: "本地 SHA-256 哈希 ID 与聚合交互事件（零 PII、零广告追踪）",
            },
            {
              provider: "Resend",
              role: "事务邮件与内测通知",
              dataHandled: "用于内测／抢先体验确认与邀请的电子邮箱地址",
            },
            {
              provider: "Travelpayouts 与旅行联盟合作伙伴",
              role: "网站明确标注的旅行预订／联盟链接",
              dataHandled: "savvy.jeezlabs.io 上的标准推荐参数（含 Travelpayouts Drive 及 Klook、Trip.com、KKday 等外部链接）；绝不用于 iOS 广告追踪",
            },
          ],
        },
      },
      {
        id: "retention-and-deletion",
        heading: "6. 数据保留与账号删除方式",
        paragraphs: [
          "我们在你的账号存续期间保留你的收藏地点及相关数据，直至你删除单条内容或注销整个账号。你主动创建的公开分享链接在你撤销或删除前可被访问。",
        ],
        bullets: [
          "App 内一键删除账号（推荐）：打开 Savvy iOS App → 进入「个人主页（Profile）」→ 选择「删除账号（Delete Account）」并确认，即可永久删除账号及关联个人数据。",
          "邮件备选删除方式：你也可使用注册邮箱发信至 support@sav-e.app 申请删除账号，或移除官网抢先体验／内测名单邮箱。",
          "订阅与浏览器本地数据提示：删除 Savvy 账号不会自动取消生效中的 Apple App Store 订阅，请前往 iOS 账号设置取消；清除浏览器站点数据即可删除网页工作区的本地数据。",
        ],
      },
      {
        id: "your-privacy-rights",
        heading: "7. 你的隐私权利（台湾个资法 PDPA／GDPR／CCPA）",
        paragraphs: [
          "依据台湾《个人资料保护法》（PDPA）、欧盟／英国《通用数据保护条例》（GDPR）及美国加州《消费者隐私法案》（CCPA/CPRA）等适用法律，你享有以下权利：",
        ],
        bullets: [
          "访问与查询权：确认我们是否处理你的个人数据并获取副本。",
          "数据可携带／导出权：请求以可迁移格式导出你的收藏数据。",
          "更正权：更新或更正不准确的个人数据。",
          "删除与停止处理权：请求永久删除或停止收集、处理与使用你的个人数据。",
          "不出售与无歧视承诺：我们不出售个人数据，不用于跨情境行为广告，也不会因你行使隐私权利而歧视你。",
        ],
      },
      {
        id: "children-privacy",
        heading: "8. 儿童隐私保护",
        paragraphs: [
          "Savvy 不面向 13 周岁以下儿童（或当地法律规定的更高数字同意年龄），我们不会明知而收集 13 周岁以下儿童的个人数据。如你认为有儿童向我们提供了信息，请联系 support@sav-e.app，我们将及时删除。",
        ],
      },
      {
        id: "controller-and-updates",
        heading: "9. 数据控制者、政策更新与联系方式",
        paragraphs: [
          "Savvy 由 Savvy / JeezLabs（savvy.jeezlabs.io）运营并担任数据控制者。我们可能随产品或法规调整更新本隐私政策，并在本页标明最新的生效与更新日期。",
          "如有任何隐私疑问、数据权利请求或删除需求，请发送邮件至 support@sav-e.app。联系时请勿发送密码、访问令牌或无关的完整私人导出包。",
        ],
      },
    ],
  },
  ja: {
    title: "Savvy プライバシーポリシー",
    effectiveLabel: "発効日・最終更新日",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "データ管理者・運営者",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "プライバシー窓口",
    lead: "Savvy は、Savvy / JeezLabs が運営するプライベートな場所メモリーアプリおよび旅行ワークスペースです。本ポリシーでは、Savvy iOS アプリ（Share Extension・App Clip を含む）およびウェブサイト savvy.jeezlabs.io において収集する情報、利用目的、保護措置、ならびにユーザーの権利を説明します。",
    relatedLinksLabel: "関連規約とサポート",
    sections: [
      {
        id: "scope-and-plans",
        heading: "1. デフォルト非公開とプラン上限",
        paragraphs: [
          "確認して保存したスポットはデフォルトであなた専用の非公開データとして保管されます。公開SNSフィードや広告は一切なく、個人データや地図データを販売することはありません。",
          "無料プランでは最大 15 件のスポット保存と 1 日 10 回の Savvy AI クエリを広告なしで利用できます。任意の Savvy Pro サブスクリプション（米国基準 月額 $6.99 または年額 $39.99、または App Store の現地通貨価格。対象の新規登録者には 7 日間の無料トライアルあり）では、スポット保存および Savvy AI クエリが無制限になります。",
        ],
      },
      {
        id: "information-we-collect",
        heading: "2. 収集する情報（iOS アプリおよびウェブサイト）",
        bullets: [
          "アカウント・認証（Privy）：Privy を通じて Sign in with Apple、Google アカウント（Sign in with Google）、または Email OTP でサインインする際、アカウント識別子および認証方式に応じたメールアドレスを受け取り、アカウントの作成と保護に使用します。",
          "ユーザーコンテンツと機能データ：保存したスポット（Map Stamps・確認候補）、チェックイン履歴、個人メモ、共同リスト、明示的に作成した共有リンク、送信した SNS 投稿 URL（Instagram、Threads、小紅書、TikTok、YouTube など）、ならびに OCR・AI スポット抽出のためにアップロードしたスクリーンショットや写真。",
          "AI・検索クエリ：店舗特定や旅行相談のために送信された検索テキスト、リンク、音声認識テキスト、選択済みスクリーンショット。",
          "Web ワークスペース：savvy.jeezlabs.io/planner で作成した旅程・コレクション・訪問進捗・旅行記はブラウザのローカルストレージに保存され、iOS アプリへ自動同期されません。",
          "アーリーアクセス・サポート連絡：ベータ版や先行案内への登録時には Resend を用いてメールアドレスを保管し確認・招待メールを送信します。support@sav-e.app への連絡内容は対応のみに利用します。",
        ],
      },
      {
        id: "device-permissions",
        heading: "3. 任意のデバイス権限（ユーザー操作時のみ）",
        paragraphs: [
          "Savvy iOS アプリのデバイス権限はすべて任意であり、該当機能を利用する際のみ要求されます。iOS の「設定」からいつでも変更・取り消し可能です。",
        ],
        bullets: [
          "位置情報（使用中のみ / When In Use）：アプリ表示中に地図の中心合わせ、近くの保存スポット表示、周辺検索にのみ使用します。バックグラウンドでの位置収集や広告利用は行いません。",
          "写真・スクリーンショット：OCR およびスポット抽出のためにユーザーが明示的に選択または共有した画像のみを処理し、フォトライブラリ全体をスキャンすることはありません。",
          "マイク・音声認識：音声入力または音声検索を開始した場合のみ使用し、発話を検索クエリへ変換します。",
        ],
      },
      {
        id: "telemetry-no-tracking",
        heading: "4. プライバシー保護テレメトリと広告トラッキング不使用",
        paragraphs: [
          "アプリの安定性向上と主要機能の改善のため、PostHog および Savvy 自社バックエンドイベントを通じてプライバシーに配慮した利用状況イベントを収集します。",
        ],
        bullets: [
          "ローカル SHA-256 ハッシュ化 ID：アカウント ID は送信前に端末側で SHA-256 ハッシュ化されます。",
          "テレメトリ内の PII ゼロ：氏名、メールアドレス、非公開スポット一覧や個人メモはテレメトリに含まれません。",
          "クロスアプリ広告トラッキングなし（NSPrivacyTracking = false）：IDFA や第三者広告 SDK を使用せず、他社のアプリやウェブサイトを横断した追跡を行いません。",
        ],
      },
      {
        id: "third-party-processors",
        heading: "5. 第三者処理者・外部サービス一覧",
        paragraphs: [
          "サービス提供に必要な最小限の範囲に限り、以下の信頼できる外部サービスプロバイダーに処理を委託しています。",
        ],
        processors: {
          headers: ["サービス提供者", "利用目的", "取り扱うデータ"],
          rows: [
            {
              provider: "Privy",
              role: "認証・セッション保護",
              dataHandled: "Sign in with Apple、Google アカウント、Email OTP 認証情報およびアカウント ID",
            },
            {
              provider: "Supabase",
              role: "主要データベース・クラウド保管",
              dataHandled: "アカウント情報、保存スポット、チェックイン、リスト、共有リンクデータ",
            },
            {
              provider: "Railway",
              role: "バックエンド API ホスティング",
              dataHandled: "API リクエスト処理、リンク解析、サーバー側サブスクリプション権限検証",
            },
            {
              provider: "Google Places",
              role: "スポット検索・店舗情報照合",
              dataHandled: "住所や店舗メタデータ解決のための検索テキストおよび周辺エリア情報",
            },
            {
              provider: "Google Gemini AI",
              role: "OCR・スポット抽出・AI 応答",
              dataHandled: "ユーザーが送信したリンク、スクリーンショット、質問テキスト",
            },
            {
              provider: "Apple MapKit",
              role: "iOS ネイティブ地図表示・経路連携",
              dataHandled: "地図表示、ジオコーディング、ユーザー操作による Apple マップ起動",
            },
            {
              provider: "AMap / AutoNavi（高徳地図）",
              role: "中国本土ベースマップ・POI 検索",
              dataHandled: "中国本土エリア表示時の地図タイルおよび現地スポット検索",
            },
            {
              provider: "PostHog",
              role: "プライバシー保護ファネル分析",
              dataHandled: "端末で SHA-256 ハッシュ化された ID と機能イベント（PII なし・広告追跡なし）",
            },
            {
              provider: "Resend",
              role: "トランザクション・先行案内メール配信",
              dataHandled: "ベータ確認・招待メール送信のためのメールアドレス",
            },
            {
              provider: "Travelpayouts および旅行アフィリエイト提携先",
              role: "Web サイト上の明示的な旅行アフィリエイトリンク",
              dataHandled: "savvy.jeezlabs.io 上の標準紹介パラメータ（Travelpayouts Drive および Klook・Trip.com・KKday 等の外部リンク）。iOS の広告追跡には一切使用しません",
            },
          ],
        },
      },
      {
        id: "retention-and-deletion",
        heading: "6. データ保持期間とアカウント削除手順",
        paragraphs: [
          "保存スポットやアカウント情報は、アカウントが有効である間、または個別の削除・アカウント削除を行うまで保持されます。公開共有リンクは取り消しまたは削除されるまで閲覧可能です。",
        ],
        bullets: [
          "アプリ内でのアカウント削除（推奨）：Savvy iOS アプリを開き、「Profile（プロフィール）→ Delete Account（アカウント削除）」から確認すると、アカウントと関連個人データが完全に削除されます。",
          "メールによる削除申請：登録メールアドレスから support@sav-e.app へ連絡いただくことで、アカウント削除や Web 先行登録の削除も申請できます。",
          "サブスクリプション・ブラウザデータのご注意：Savvy アカウントを削除しても有効な Apple App Store サブスクリプションは自動解約されません。iOS のアカウント設定から解約してください。Web ワークスペースのデータはブラウザのサイトデータ削除で消去できます。",
        ],
      },
      {
        id: "your-privacy-rights",
        heading: "7. ユーザーのプライバシー権利（台湾 PDPA・GDPR・CCPA）",
        paragraphs: [
          "台湾個人情報保護法（PDPA／個資法）、EU・英国一般データ保護規則（GDPR）、米国カリフォルニア州消費者プライバシー法（CCPA/CPRA）等の適用法令に基づき、以下の権利を行使できます。",
        ],
        bullets: [
          "アクセス・開示請求：個人データの処理有無の確認および写しの取得。",
          "データポータビリティ・エクスポート：保存データの持ち出し可能な形式での書き出し請求。",
          "訂正・更新：不正確な個人情報の修正。",
          "削除・処理停止：個人データの完全削除または収集・処理・利用の停止請求。",
          "非販売・非差別：クロスコンテキスト行動ターゲティング広告目的での販売・共有は行わず、権利行使を理由に差別的な扱いを行うことはありません。",
        ],
      },
      {
        id: "children-privacy",
        heading: "8. 子どものプライバシー",
        paragraphs: [
          "Savvy は 13 歳未満の子ども（または居住地域の法令で定めるより高いデジタル同意年齢未満の方）を対象としておらず、13 歳未満の子どもから故意に個人情報を収集しません。該当データが提供されたと思われる場合は support@sav-e.app までご連絡ください。速やかに削除します。",
        ],
      },
      {
        id: "controller-and-updates",
        heading: "9. データ管理者・改定・お問い合わせ",
        paragraphs: [
          "データ管理者・運営者：Savvy / JeezLabs（savvy.jeezlabs.io）。本ポリシーは機能や法令の変更に応じて更新される場合があり、更新時は本ページの発効日・最終更新日を改定します。",
          "プライバシーに関するご質問、権利行使、削除依頼は support@sav-e.app までご連絡ください。パスワードやアクセストークン、不要な個人データ一式は送信しないでください。",
        ],
      },
    ],
  },
  ko: {
    title: "Savvy 개인정보처리방침",
    effectiveLabel: "시행일 및 최종 업데이트",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "개인정보 처리자 / 운영사",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "개인정보 문의",
    lead: "Savvy는 Savvy / JeezLabs가 운영하는 개인 장소 기억 앱 및 여행 워크스페이스입니다. 본 개인정보처리방침은 Savvy iOS 앱(Share Extension 및 App Clip 포함)과 웹사이트 savvy.jeezlabs.io에서 수집하는 정보, 이용 및 보호 방식, 그리고 사용자의 개인정보 권리를 설명합니다.",
    relatedLinksLabel: "관련 약관 및 지원",
    sections: [
      {
        id: "scope-and-plans",
        heading: "1. 기본 비공개 원칙 및 요금제 한도",
        paragraphs: [
          "확인 후 저장한 장소는 기본적으로 사용자 본인에게만 비공개로 보관됩니다. Savvy에는 공개 소셜 피드나 광고가 없으며, 사용자의 개인정보나 지도 데이터를 절대 판매하지 않습니다.",
          "무료 요금제는 최대 15개 장소 저장과 일일 10회 Savvy AI 질의(광고 없음)를 제공합니다. 선택적 Savvy Pro 구독(미국 기준 월 $6.99 또는 연 $39.99, 또는 Apple App Store 현지 통화 가격, 자격 대상 신규 구독자 7일 무료 체험 제공)은 무제한 장소 저장 및 무제한 Savvy AI 질의를 지원합니다.",
        ],
      },
      {
        id: "information-we-collect",
        heading: "2. 수집하는 정보 (iOS 앱 및 웹사이트)",
        bullets: [
          "계정 및 인증(Privy): Privy를 통해 Sign in with Apple, Google 계정(Sign in with Google) 또는 Email OTP로 로그인할 때 계정 식별자와 로그인 방식에 따른 이메일 주소를 받아 계정을 생성하고 보호합니다.",
          "사용자 콘텐츠 및 기능 데이터: 저장한 장소(Map Stamps 및 검토 후보), 체크인 기록, 개인 메모, 공동 리스트, 명시적으로 생성한 공유 링크, 제출한 소셜 게시물 URL(Instagram, Threads, 샤오홍슈, TikTok, YouTube 등), OCR 및 AI 장소 추출을 위해 업로드한 스크린샷 또는 사진.",
          "AI 및 검색 질의: 지점 확인, 장소 추출 또는 여행 질문 답변을 위해 장소·AI 서비스에 전송되는 검색어, 링크, 음성 인식 텍스트 및 선택한 스크린샷.",
          "웹 브라우저 워크스페이스: savvy.jeezlabs.io/planner의 일정, 컬렉션, 방문 기록, 여행기는 브라우저 로컬 저장소에 보관되며 Savvy iOS 앱과 자동 동기화되지 않습니다.",
          "얼리 액세스 및 지원 이메일: 베타·사전 체험 신청 시 Resend를 통해 이메일을 보관하고 확인 및 초대 메일을 발송합니다. support@sav-e.app로 보낸 문의 내용은 요청 처리에만 사용됩니다.",
        ],
      },
      {
        id: "device-permissions",
        heading: "3. 선택적 기기 권한 (사용자 요청 시에만)",
        paragraphs: [
          "Savvy iOS 앱의 모든 기기 권한은 선택 사항이며 관련 기능을 사용할 때만 요청됩니다. iOS 설정에서 언제든 철회할 수 있습니다.",
        ],
        bullets: [
          "위치(앱을 사용하는 동안 / When In Use): 앱 사용 중 지도 중심 이동, 주변 저장 장소 표시 및 주변 질문 응답에만 사용됩니다. 백그라운드 위치를 수집하거나 광고에 사용하지 않습니다.",
          "사진 및 스크린샷: OCR 및 장소 추출을 위해 사용자가 명시적으로 선택하거나 공유한 특정 사진·스크린샷만 처리하며 전체 사진 보관함을 스캔하지 않습니다.",
          "마이크 및 음성 인식: 사용자가 음성 입력 또는 음성 검색을 시작할 때만 음성을 장소 검색어로 변환하는 데 사용됩니다.",
        ],
      },
      {
        id: "telemetry-no-tracking",
        heading: "4. 개인정보 보호 텔레메트리 및 광고 추적 없음",
        paragraphs: [
          "서비스 안정성과 핵심 기능 품질을 개선하기 위해 PostHog 및 Savvy 자체 백엔드 이벤트를 통해 개인정보 보호 중심의 제품 상호작용 지표를 기록합니다.",
        ],
        bullets: [
          "로컬 SHA-256 해시 ID: 분석 이벤트 전송 전에 기기에서 계정 식별자를 SHA-256으로 단방향 해시 처리합니다.",
          "텔레메트리 내 개인식별정보(PII) 제로: 이름, 이메일, 비공개 장소 목록 또는 개인 기록 내용은 분석 데이터에 포함되지 않습니다.",
          "크로스앱 광고 추적 없음(NSPrivacyTracking = false): IDFA를 사용하지 않고 제3자 광고 SDK를 탑재하지 않으며, 타사 앱이나 웹사이트 전반에서 사용자를 추적하지 않습니다.",
        ],
      },
      {
        id: "third-party-processors",
        heading: "5. 제3자 처리자 및 서비스 제공업체",
        paragraphs: [
          "서비스 제공에 필요한 최소한의 데이터만 아래 신뢰할 수 있는 인프라 및 기능 제공업체에 위탁하여 처리합니다.",
        ],
        processors: {
          headers: ["제공업체", "목적", "처리 데이터 범위"],
          rows: [
            {
              provider: "Privy",
              role: "인증 및 세션 보안",
              dataHandled: "Sign in with Apple, Google 계정 또는 Email OTP 인증 정보 및 계정 ID",
            },
            {
              provider: "Supabase",
              role: "기본 데이터베이스 및 클라우드 저장소",
              dataHandled: "계정 프로필, 저장 장소, 체크인, 리스트, 공유 링크 데이터",
            },
            {
              provider: "Railway",
              role: "백엔드 API 호스팅 및 연산",
              dataHandled: "API 요청 처리, 링크 파싱 및 서버 측 구독 권한 검증",
            },
            {
              provider: "Google Places",
              role: "장소 검색 및 지점 검증",
              dataHandled: "주소 및 매장 메타데이터 확인을 위한 장소 검색어 및 주변 지역 정보",
            },
            {
              provider: "Google Gemini AI",
              role: "OCR, 장소 추출 및 AI 질의응답",
              dataHandled: "사용자가 제출한 링크, 스크린샷 또는 질문 프롬프트",
            },
            {
              provider: "Apple MapKit",
              role: "iOS 네이티브 지도 표시 및 길찾기 연동",
              dataHandled: "지도 영역 표시, 지오코딩 및 사용자 요청 시 Apple 지도 연결",
            },
            {
              provider: "AMap / AutoNavi(고덕지도)",
              role: "중국 본토 배경 지도 및 POI 조회",
              dataHandled: "중국 본토 지역 조회 시 지도 타일 및 현지 장소 검색",
            },
            {
              provider: "PostHog",
              role: "개인정보 보호 퍼널 분석",
              dataHandled: "로컬 SHA-256 해시 ID 및 집계 기능 이벤트(PII 없음, 광고 추적 없음)",
            },
            {
              provider: "Resend",
              role: "트랜잭션 및 얼리 액세스 이메일 발송",
              dataHandled: "베타·사전 체험 확인 및 초대 발송용 이메일 주소",
            },
            {
              provider: "Travelpayouts 및 여행 제휴 파트너",
              role: "웹사이트에 명확히 표시된 여행 제휴 링크",
              dataHandled: "savvy.jeezlabs.io의 표준 제휴 파라미터(Travelpayouts Drive 및 Klook·Trip.com·KKday 등 외부 링크). iOS 광고 추적에는 절대 사용되지 않습니다",
            },
          ],
        },
      },
      {
        id: "retention-and-deletion",
        heading: "6. 데이터 보관 기간 및 계정 삭제 방법",
        paragraphs: [
          "저장한 장소와 계정 데이터는 계정이 활성 상태인 동안 또는 사용자가 개별 항목이나 계정을 삭제할 때까지 보관됩니다. 공개 공유 링크는 취소 또는 삭제 시까지 접근 가능합니다.",
        ],
        bullets: [
          "앱 내 계정 삭제(권장): Savvy iOS 앱에서 Profile(프로필) → Delete Account(계정 삭제)를 선택하고 확인하면 계정과 관련 개인정보가 영구 삭제됩니다.",
          "이메일 삭제 요청: 계정 이메일 주소로 support@sav-e.app에 연락해 계정 삭제 또는 웹 얼리 액세스 신청 삭제를 요청할 수 있습니다.",
          "구독 및 브라우저 저장소 안내: Savvy 계정을 삭제해도 활성 Apple App Store 구독이 자동 해지되지 않으므로 iOS 계정 설정에서 해지해야 합니다. 브라우저 사이트 데이터를 삭제하면 웹 워크스페이스 로컬 데이터가 제거됩니다.",
        ],
      },
      {
        id: "your-privacy-rights",
        heading: "7. 사용자의 개인정보 권리 (대만 PDPA / GDPR / CCPA)",
        paragraphs: [
          "대만 개인정보보호법(PDPA / 個資法), EU·영국 일반개인정보보호법(GDPR), 미국 캘리포니아 소비자 개인정보보호법(CCPA/CPRA) 등 적용 법률에 따라 다음 권리를 행사할 수 있습니다.",
        ],
        bullets: [
          "열람 및 조회권: 개인정보 처리 여부 확인 및 사본 요청.",
          "데이터 이동 및 내보내기권: 저장 데이터를 이동 가능한 형식으로 내보내기 요청.",
          "정정권: 부정확한 개인정보의 수정 및 보완.",
          "삭제 및 처리 정지권: 개인정보의 영구 삭제 또는 수집·처리·이용 중단 요청.",
          "판매 금지 및 차별 금지: 맞춤형 교차 컨텍스트 광고를 위해 개인정보를 판매·공유하지 않으며, 권리 행사를 이유로 불이익을 주지 않습니다.",
        ],
      },
      {
        id: "children-privacy",
        heading: "8. 아동의 개인정보 보호",
        paragraphs: [
          "Savvy는 만 13세 미만 아동(또는 거주 지역 법률에서 정한 더 높은 디지털 동의 연령 미만)을 대상으로 하지 않으며, 만 13세 미만 아동의 개인정보를 고의로 수집하지 않습니다. 아동의 정보가 제공되었다고 판단되면 support@sav-e.app로 연락해 주시면 즉시 삭제하겠습니다.",
        ],
      },
      {
        id: "controller-and-updates",
        heading: "9. 개인정보 처리자, 방침 변경 및 문의",
        paragraphs: [
          "개인정보 처리자 / 운영사: Savvy / JeezLabs (savvy.jeezlabs.io). 서비스나 법령 변경에 따라 본 방침을 업데이트할 수 있으며, 변경 시 본 페이지의 시행일 및 최종 업데이트 날짜를 갱신합니다.",
          "개인정보 문의, 권리 행사 또는 삭제 요청은 support@sav-e.app로 보내 주세요. 문의 시 비밀번호, 액세스 토큰 또는 불필요한 전체 백업 파일은 포함하지 마세요.",
        ],
      },
    ],
  },
};

export const TERMS_DOC_BY_LANG: Record<SiteLang, LegalDocument> = {
  en: {
    title: "Savvy Terms of Use",
    effectiveLabel: "Effective & Last Updated",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "Operator",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "Support Contact",
    lead: "These Terms of Use govern your access to and use of the Savvy iOS application (including its Share Extension and App Clip) and the Savvy website at savvy.jeezlabs.io, operated by Savvy / JeezLabs. By downloading, accessing, or using Savvy, you agree to these Terms and our Privacy Policy.",
    relatedLinksLabel: "Related policies and Apple links",
    sections: [
      {
        id: "acceptance-and-eligibility",
        heading: "1. Acceptance & Eligibility",
        paragraphs: [
          "By creating an account, browsing savvy.jeezlabs.io, or using the Savvy iOS app, you agree to be bound by these Terms of Use and our Privacy Policy (/privacy). If you do not agree, do not use the service.",
          "You must be at least 13 years old (or the minimum digital consent age in your jurisdiction) to use Savvy. If you are under the age of majority where you live, you represent that a parent or legal guardian has reviewed and agreed to these Terms on your behalf.",
        ],
      },
      {
        id: "accounts-and-user-content",
        heading: "2. Accounts, User Content & Acceptable Use",
        bullets: [
          "Accounts: You may sign in via Privy using Sign in with Apple, Sign in with Google, or Email OTP. You are responsible for maintaining the security of your device and sign-in credentials.",
          "Your Content & License to Operate: You retain ownership of the places, check-ins, personal remarks, collaborative lists, links, and screenshots/photos you submit. You grant Savvy / JeezLabs a limited, worldwide, royalty-free, non-exclusive license strictly to host, process (including OCR and AI extraction), sync, and display your content as needed to operate Savvy—and to display items you explicitly choose to publish via shared links or collaborative lists.",
          "Acceptable Use: You agree not to upload unlawful, infringing, defamatory, or malicious content; not to reverse engineer, scrape, abuse API or AI rate limits, or disrupt the service; and not to violate third-party intellectual property or privacy rights.",
          "Savvy Intellectual Property: The Savvy app, brand marks, interface design, and editorial metro/travel guides are owned by Savvy / JeezLabs and protected by applicable intellectual property laws.",
        ],
      },
      {
        id: "subscriptions-and-billing",
        heading: "3. Free Tier & Savvy Pro Auto-Renewable Subscriptions",
        paragraphs: [
          "Savvy offers a Free tier (up to 15 confirmed saved places and 10 Savvy AI queries per day, zero ads) and optional Savvy Pro auto-renewable subscriptions unlocking unlimited saved places and unlimited Savvy AI queries (subject to reasonable anti-abuse rate limits).",
        ],
        bullets: [
          "Subscription Plans & Pricing: Savvy Pro is offered at $6.99/month (Monthly) or $39.99/year (Annual) USD base pricing, or the local currency equivalent displayed in the Apple App Store prior to purchase.",
          "7-Day Free Trial: Eligible new subscribers may receive a 7-day free trial on qualifying plans. Unless you cancel before the trial period expires, your subscription automatically converts to a paid recurring subscription at the disclosed rate. Any unused portion of a free trial is forfeited upon purchasing a subscription where applicable.",
          "Payment & Automatic Renewal (24-Hour Cancellation Rule): Payment is charged to your Apple ID account at confirmation of purchase (or at the end of a free trial). Subscriptions automatically renew for the same period and price unless canceled in your iOS Account Settings (Settings → Apple Account → Subscriptions, or apps.apple.com/account/subscriptions) at least 24 hours before the end of the current billing period. Your Apple ID account is charged for renewal within 24 hours prior to the end of the current period.",
          "Refunds & Billing Management: All App Store payments, renewals, cancellations, and refund requests are processed and governed solely by Apple under Apple App Store policies.",
        ],
      },
      {
        id: "apple-app-store-terms",
        heading: "4. Apple App Store Minimum EULA & Third-Party Beneficiary Terms",
        paragraphs: [
          "The following mandatory terms apply to your use of the Savvy iOS application downloaded from the Apple App Store and supplement Apple's Licensed Application End User License Agreement (Apple Standard EULA):",
        ],
        bullets: [
          "Acknowledgement: These Terms are concluded solely between you and Savvy / JeezLabs, and not with Apple Inc. (\"Apple\"). Savvy / JeezLabs, not Apple, is solely responsible for the Savvy iOS app and its content.",
          "Scope of License: We grant you a limited, non-transferable license to use the Savvy iOS app on any Apple-branded products that you own or control, as permitted by the Usage Rules set forth in the Apple Media Services Terms and Conditions.",
          "Maintenance & Support: Savvy / JeezLabs is solely responsible for providing any maintenance and support services for the Savvy iOS app. You and Savvy / JeezLabs acknowledge that Apple has no obligation whatsoever to furnish any maintenance or support services with respect to the app.",
          "Warranty: To the maximum extent permitted by applicable law, Apple will have no warranty obligation whatsoever with respect to the Savvy iOS app. In the event of any failure of the app to conform to any applicable warranty, you may notify Apple, and Apple will refund the purchase price (if any) for the app; any other claims, losses, liabilities, damages, costs, or expenses attributable to any failure to conform to any warranty are Savvy / JeezLabs' sole responsibility.",
          "Product Claims: Savvy / JeezLabs, not Apple, is responsible for addressing any claims by you or any third party relating to the app or your possession and/or use of the app, including (i) product liability claims, (ii) any claim that the app fails to conform to any applicable legal or regulatory requirement, and (iii) claims arising under consumer protection, privacy, or similar legislation.",
          "Intellectual Property Claims: In the event of any third-party claim that the app or your possession and use of the app infringes that third party's intellectual property rights, Savvy / JeezLabs, not Apple, is solely responsible for the investigation, defense, settlement, and discharge of any such claim.",
          "Legal Compliance: You represent and warrant that (i) you are not located in a country subject to a U.S. Government embargo or designated by the U.S. Government as a \"terrorist supporting\" country, and (ii) you are not listed on any U.S. Government list of prohibited or restricted parties.",
          "Third-Party Beneficiary: Apple Inc. and Apple's subsidiaries are third-party beneficiaries of these Terms, and upon your acceptance of these Terms, Apple will have the right (and will be deemed to have accepted the right) to enforce these Terms against you as a third-party beneficiary thereof.",
        ],
      },
      {
        id: "ai-and-map-disclaimer",
        heading: "5. AI Output & Third-Party Map Data Disclaimer",
        bullets: [
          "AI Accuracy Notice: Place extraction, screenshot OCR, summaries, and itinerary suggestions powered by Google Gemini AI may contain inaccuracies, outdated opening hours, closed venues, or estimated prices. AI output and editorial guides are informational only—not a reservation or guarantee—and you should independently verify hours, prices, addresses, and safety conditions before visiting.",
          "Third-Party Maps & Links: Map displays, geocoding, directions, and POI metadata rely on third-party providers including Apple MapKit / Apple Maps, Google Places / Google Maps, AMap / AutoNavi (高德地圖), and OpenStreetMap. Schematic metro maps on savvy.jeezlabs.io are not navigation services. External travel booking and affiliate links (such as Travelpayouts, Klook, Trip.com, and KKday) are governed by those providers' own terms and privacy policies.",
        ],
      },
      {
        id: "disclaimers-and-liability",
        heading: "6. Disclaimers & Limitation of Liability",
        paragraphs: [
          "To the fullest extent permitted by applicable law, Savvy and savvy.jeezlabs.io are provided \"as is\" and \"as available\" without warranties of any kind, whether express, implied, or statutory, including implied warranties of merchantability, fitness for a particular purpose, or non-infringement.",
          "To the maximum extent permitted by applicable law, Savvy / JeezLabs will not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of data, revenue, or profits. Our total aggregate liability for any claim arising out of or relating to Savvy shall not exceed the greater of the amounts you paid to Savvy in the 12 months preceding the claim or USD $50. Nothing in these Terms limits liability that cannot be excluded under mandatory consumer protection law.",
        ],
      },
      {
        id: "termination-and-deletion",
        heading: "7. Account Deletion & Termination",
        paragraphs: [
          "You may stop using Savvy at any time and permanently delete your account inside the iOS app via Profile → Delete Account, or by emailing support@sav-e.app. Deleting your account does not automatically cancel an active Apple App Store subscription; cancel subscriptions in iOS Account Settings.",
          "Savvy / JeezLabs may suspend or terminate access if you materially breach these Terms, abuse service infrastructure, or create security or legal risk for other users or the service.",
        ],
      },
      {
        id: "changes-and-governing-law",
        heading: "8. Changes to Terms, Governing Law & Contact",
        paragraphs: [
          "We may revise these Terms from time to time by updating this page and its Effective & Last Updated date. Continued use of Savvy after updated Terms take effect constitutes acceptance of the revised Terms.",
          "These Terms are governed by the laws of Taiwan (Republic of China), without regard to conflict-of-law principles, without limiting any mandatory, non-waivable consumer protection rights under the laws of your jurisdiction of residence.",
          "Developer & Operator: Savvy / JeezLabs (savvy.jeezlabs.io). For questions, complaints, or support regarding these Terms or the Savvy app, contact support@sav-e.app.",
        ],
      },
    ],
  },
  "zh-Hant": {
    title: "Savvy 服務條款",
    effectiveLabel: "生效與最後更新日期",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "營運方",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "支援信箱",
    lead: "本服務條款規範你使用由 Savvy / JeezLabs 營運的 Savvy iOS 應用程式（包含 Share Extension 與 App Clip）以及官方網站 savvy.jeezlabs.io。下載、存取或使用 Savvy，即表示你同意本服務條款與我們的隱私權政策。",
    relatedLinksLabel: "相關政策與 Apple 連結",
    sections: [
      {
        id: "acceptance-and-eligibility",
        heading: "1. 條款同意與使用資格",
        paragraphs: [
          "建立帳號、瀏覽 savvy.jeezlabs.io 或使用 Savvy iOS App，即代表你同意遵守本服務條款與隱私權政策（/privacy）。若不同意，請停止使用本服務。",
          "你必須年滿 13 歲（或符合你所在地法律規定的最低數位同意年齡）方可使用 Savvy。若你尚未成年，即聲明你的父母或法定代理人已審閱並同意本條款。",
        ],
      },
      {
        id: "accounts-and-user-content",
        heading: "2. 帳號、使用者內容與合理使用規範",
        bullets: [
          "帳號管理：你可透過 Privy 以 Sign in with Apple、Google 帳號（Sign in with Google）或 Email OTP 登入，並應妥善保管裝置與登入憑證安全。",
          "你的內容與運作授權：你保有你所收藏的地點、打卡紀錄、個人筆記、協作清單、連結與截圖／照片之所有權。你授予 Savvy / JeezLabs 有限、全球性、免授權金、非專屬之授權，僅用於託管、處理（含 OCR 與 AI 地點擷取）、同步與顯示你的內容，以及顯示你主動建立之分享連結或協作清單。",
          "禁止行為：不得上傳違法、侵權、誹謗或惡意內容；不得進行逆向工程、自動化爬蟲、規避 API 或 AI 速率／額度限制，或干擾服務正常運作。",
          "智慧財產權：Savvy App、商標、介面設計與公開捷運／旅遊攻略均歸 Savvy / JeezLabs 所有，受相關智慧財產權法保護。",
        ],
      },
      {
        id: "subscriptions-and-billing",
        heading: "3. 免費方案與 Savvy Pro 自動續訂訂閱",
        paragraphs: [
          "Savvy 提供免費方案（最多 15 個已確認收藏地點與每日 10 次 Savvy AI 查詢，零廣告），以及可選購的 Savvy Pro 自動續訂方案，解鎖無限收藏地點與無限 Savvy AI 查詢（仍受合理防濫用速率限制保護）。",
        ],
        bullets: [
          "訂閱方案與價格：Savvy Pro 提供月費方案（美區基準 $6.99/月）與年費方案（美區基準 $39.99/年），實際扣款金額以購買前 Apple App Store 顯示的當地幣別價格為準。",
          "7 天免費試用：符合資格的新訂戶在適用方案上可享有 7 天免費試用。若未於試用期結束前取消，訂閱將自動轉為付費定期訂閱；適用情況下，購買訂閱時免費試用之未使用部分將自動失效。",
          "付款與自動續訂（續訂前 24 小時取消規則）：款項將於確認購買（或免費試用結束）時向你的 Apple ID 帳號扣款。除非你在當期結束前至少 24 小時於 iOS 帳號設定（設定 → Apple 帳號 → 訂閱項目，或 apps.apple.com/account/subscriptions）關閉自動續訂或取消，否則訂閱將依原週期與價格自動續訂，並於當期結束前 24 小時內向你的 Apple ID 扣款。",
          "退款與帳務管理：所有 App Store 付款、續訂、取消與退款申請皆由 Apple 依據 Apple App Store 條款與退款政策獨立處理。",
        ],
      },
      {
        id: "apple-app-store-terms",
        heading: "4. Apple App Store 最低 EULA 與第三方受益人條款",
        paragraphs: [
          "以下強制條款適用於你自 Apple App Store 下載之 Savvy iOS App，並補充 Apple 標準授權應用程式最終使用者授權協議（Apple Standard EULA）：",
        ],
        bullets: [
          "協議當事人確認：本條款僅係你與 Savvy / JeezLabs 之間所訂立，而非與 Apple Inc.（「Apple」）訂立。Savvy / JeezLabs（而非 Apple）對 Savvy iOS App 及其內容負完全責任。",
          "授權範圍：依據 Apple 媒體服務條款之使用規則，授予你於自己擁有或控制的 Apple 品牌裝置上使用 Savvy iOS App 之有限、不可轉讓授權。",
          "維護與支援：Savvy / JeezLabs 單獨負責提供 Savvy iOS App 之維護與支援服務；雙方確認 Apple 對該應用程式不負任何維護或支援義務。",
          "保固責任：在適用法律允許之最大範圍內，Apple 對 Savvy iOS App 不負任何保固義務。若應用程式未符合任何適用保固，你得通知 Apple，Apple 將退還該應用程式之購買價款（如有）；任何其他因未符合保固而生之主張、損失、責任、損害或費用，均由 Savvy / JeezLabs 單獨負責。",
          "產品責任主張：就你或任何第三方針對應用程式或其持有／使用所提出之主張，包括 (i) 產品責任主張、(ii) 應用程式未符合法律或監管要求之主張、以及 (iii) 依消費者保護、隱私或類似法規所生之主張，均由 Savvy / JeezLabs（而非 Apple）負責處理。",
          "智慧財產權侵權主張：若第三方主張本應用程式或你對其之持有與使用侵害該第三方智慧財產權，Savvy / JeezLabs（而非 Apple）將單獨負責調查、抗辯、和解及清償。",
          "法律合規聲明：你聲明並保證 (i) 你並非位於受美國政府禁運或被美國政府指定為「支持恐怖主義」之國家，且 (ii) 你未被列入任何美國政府禁止或限制往來名單。",
          "第三方受益人：Apple Inc. 及其子公司為本條款之第三方受益人；在你接受本條款後，Apple 將有權（且視為已接受該權利）以第三方受益人身分對你強制執行本條款。",
        ],
      },
      {
        id: "ai-and-map-disclaimer",
        heading: "5. AI 內容與第三方地圖資料免責聲明",
        bullets: [
          "AI 資訊準確性聲明：由 Google Gemini AI 驅動的地點擷取、截圖 OCR、摘要與行程建議可能包含錯誤、過時營業時間、歇業店家或估算價格。AI 輸出與公開攻略僅供參考，不構成訂位或保證，出發前請務必自行向店家確認最新營業時間、價格、地址與安全資訊。",
          "第三方地圖與外部連結：地圖顯示、地理編碼、路線與店家資訊仰賴 Apple MapKit / Apple Maps、Google Places / Google Maps、AMap / AutoNavi（高德地圖）及 OpenStreetMap 等第三方來源。網站上之示意地鐵圖並非導航服務；旅遊訂購與聯盟連結（如 Travelpayouts、Klook、Trip.com、KKday）受各第三方網站條款與隱私政策規範。",
        ],
      },
      {
        id: "disclaimers-and-liability",
        heading: "6. 免責聲明與責任限制",
        paragraphs: [
          "在適用法律允許之最大範圍內，Savvy 與 savvy.jeezlabs.io 均依「現況」與「現有」基礎提供，不提供任何明示、默示或法定保證（包括適售性、特定用途適用性或不侵權保證）。",
          "在法律允許之最大範圍內，Savvy / JeezLabs 不對任何間接、附帶、特殊、衍生或懲罰性損害，或資料、收益、利潤損失負責；我們因本服務所負之累計賠償責任上限，以你在請求提出前 12 個月內實際支付予 Savvy 的金額或 50 美元兩者中之較高者為限。本條款不限制依強制性消費者保護法不得排除之責任。",
        ],
      },
      {
        id: "termination-and-deletion",
        heading: "7. 帳號刪除與服務終止",
        paragraphs: [
          "你可隨時停止使用 Savvy，並在 iOS App 內透過「個人檔案（Profile）→ 刪除帳號（Delete Account）」永久刪除帳號，或來信 support@sav-e.app 申請。刪除帳號不會自動取消生效中的 Apple App Store 訂閱，請至 iOS 帳號設定取消。",
          "若你重大違反本條款、濫用服務基礎設施或造成安全與法律風險，Savvy / JeezLabs 得暫停或終止你的帳號存取權。",
        ],
      },
      {
        id: "changes-and-governing-law",
        heading: "8. 條款修訂、準據法與聯絡方式",
        paragraphs: [
          "我們可能不定期更新本條款，並於本頁更新生效與最後更新日期。更新生效後繼續使用 Savvy，即表示你同意修訂後的條款。",
          "本條款以中華民國（台灣）法律為準據法（不適用涉外法律衝突原則），且不影響你居住地法律所賦予之強制性不可拋棄消費者保護權利。",
          "開發者與營運方：Savvy / JeezLabs（savvy.jeezlabs.io）。如對本條款或 Savvy App 有任何疑問、申訴或支援需求，請聯繫 support@sav-e.app。",
        ],
      },
    ],
  },
  "zh-Hans": {
    title: "Savvy 服务条款",
    effectiveLabel: "生效与最后更新日期",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "运营方",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "支持邮箱",
    lead: "本服务条款规范你使用由 Savvy / JeezLabs 运营的 Savvy iOS 应用（包括 Share Extension 与 App Clip）以及官网 savvy.jeezlabs.io。下载、访问或使用 Savvy，即表示你同意本服务条款与我们的隐私政策。",
    relatedLinksLabel: "相关政策与 Apple 链接",
    sections: [
      {
        id: "acceptance-and-eligibility",
        heading: "1. 条款接受与使用资格",
        paragraphs: [
          "创建账号、浏览 savvy.jeezlabs.io 或使用 Savvy iOS App，即代表你同意受本服务条款与隐私政策（/privacy）约束。若不同意，请停止使用本服务。",
          "你须年满 13 周岁（或达到所在司法辖区规定的最低数字同意年龄）方可使用 Savvy。若你尚未成年，即声明你的父母或法定监护人已审阅并同意本条款。",
        ],
      },
      {
        id: "accounts-and-user-content",
        heading: "2. 账号、用户内容与合理使用",
        bullets: [
          "账号安全：你可通过 Privy 使用 Sign in with Apple、Google 账号（Sign in with Google）或 Email OTP 登录，并应妥善保管设备与登录凭据。",
          "你的内容与运营许可：你保留你收藏的地点、打卡记录、个人随笔、协作清单、链接及截图／照片的所有权。你授予 Savvy / JeezLabs 有限、全球性、免版税、非排他的许可，仅用于托管、处理（含 OCR 与 AI 地点提取）、同步和展示你的内容，以及展示你主动创建的分享链接或协作清单。",
          "禁止行为：不得上传违法、侵权、诽谤或恶意内容；不得逆向工程、自动化抓取、绕过 API 或 AI 速率与额度限制，或干扰服务正常运行。",
          "知识产权：Savvy 应用、品牌标识、界面设计与公开地铁／旅行攻略均归 Savvy / JeezLabs 所有，受适用知识产权法律保护。",
        ],
      },
      {
        id: "subscriptions-and-billing",
        heading: "3. 免费方案与 Savvy Pro 自动续订订阅",
        paragraphs: [
          "Savvy 提供免费方案（最多 15 个已确认收藏地点与每日 10 次 Savvy AI 查询，零广告），以及可选的 Savvy Pro 自动续订订阅，解锁无限收藏地点与无限 Savvy AI 查询（受合理防滥用速率限制约束）。",
        ],
        bullets: [
          "订阅方案与定价：Savvy Pro 提供月度（美区基准 $6.99/月）和年度（美区基准 $39.99/年）订阅，实际扣款以购买前 Apple App Store 显示的当地货币价格为准。",
          "7 天免费试用：符合条件的新订户可在适用方案上享受 7 天免费试用。如未在试用结束前取消，订阅将自动转为付费定期订阅；在适用情况下，购买订阅时免费试用的未使用部分将作废。",
          "付款与自动续订（续订前 24 小时取消规则）：确认购买（或免费试用结束）时将向你的 Apple ID 账户扣款。除非你在当前计费周期结束前至少 24 小时通过 iOS 账号设置（设置 → Apple 账户 → 订阅，或 apps.apple.com/account/subscriptions）取消，否则订阅将按相同周期和价格自动续订，并在当前周期结束前 24 小时内向你的 Apple ID 扣款。",
          "退款与账单管理：所有 App Store 付款、续订、取消及退款请求均由 Apple 依据 Apple App Store 政策单独处理。",
        ],
      },
      {
        id: "apple-app-store-terms",
        heading: "4. Apple App Store 最低 EULA 与第三方受益人条款",
        paragraphs: [
          "以下强制性条款适用于你从 Apple App Store 下载的 Savvy iOS 应用，并补充 Apple 标准许可应用最终用户许可协议（Apple Standard EULA）：",
        ],
        bullets: [
          "主体确认：本条款仅由你与 Savvy / JeezLabs 订立，而非与 Apple Inc.（“Apple”）订立。Savvy / JeezLabs（而非 Apple）对 Savvy iOS 应用及其内容承担全部责任。",
          "许可范围：依据 Apple 媒体服务条款的使用规则，授予你在自己拥有或控制的 Apple 品牌设备上使用 Savvy iOS 应用的有限、不可转让许可。",
          "维护与支持：Savvy / JeezLabs 单独负责提供 Savvy iOS 应用的维护与支持服务；双方确认 Apple 无任何义务为该应用提供维护或支持。",
          "担保责任：在适用法律允许的最大范围内，Apple 对 Savvy iOS 应用不承担任何担保义务。如应用未能符合任何适用担保，你可通知 Apple，Apple 将退还该应用的购买价款（如有）；任何其他因不符合担保产生的索赔、损失、责任、损害或费用均由 Savvy / JeezLabs 单独承担。",
          "产品索赔：Savvy / JeezLabs（而非 Apple）负责处理你或第三方就本应用或其持有／使用提出的任何索赔，包括 (i) 产品责任索赔、(ii) 应用未符合法律或监管要求的索赔，以及 (iii) 依据消费者保护、隐私或类似法律产生的索赔。",
          "知识产权索赔：如第三方主张本应用或你对其的持有与使用侵犯其知识产权，Savvy / JeezLabs（而非 Apple）将单独负责调查、抗辩、和解与清偿。",
          "法律合规声明：你声明并保证 (i) 你不位于受美国政府禁运或被美国政府指定为“支持恐怖主义”的国家，且 (ii) 你未被列入任何美国政府禁止或限制方名单。",
          "第三方受益人：Apple Inc. 及其子公司为本条款的第三方受益人；在你接受本条款后，Apple 有权（并被视为已接受该权利）以第三方受益人身份对你强制执行本条款。",
        ],
      },
      {
        id: "ai-and-map-disclaimer",
        heading: "5. AI 输出与第三方地图数据免责声明",
        bullets: [
          "AI 准确性提示：由 Google Gemini AI 驱动的地点提取、截图 OCR、摘要与行程建议可能存在误差、过时营业时间、已歇业门店或估算价格。AI 输出与公开攻略仅供参考，不构成预订或保证，出行前请自行向商家核实营业时间、价格、地址与安全情况。",
          "第三方地图与外部链接：地图展示、地理编码、导航与 POI 元数据依赖 Apple MapKit / Apple Maps、Google Places / Google Maps、AMap / AutoNavi（高德地图）及 OpenStreetMap 等第三方来源。网站示意地铁图并非导航服务；外部旅行预订与联盟链接（如 Travelpayouts、Klook、Trip.com、KKday）受对应第三方条款与隐私政策约束。",
        ],
      },
      {
        id: "disclaimers-and-liability",
        heading: "6. 免责声明与责任限制",
        paragraphs: [
          "在适用法律允许的最大范围内，Savvy 与 savvy.jeezlabs.io 按“现状”和“可用”基础提供，不提供任何明示、默示或法定担保（包括适销性、特定用途适用性或不侵权担保）。",
          "在适用法律允许的最大范围内，Savvy / JeezLabs 不对任何间接、附带、特殊、后果性或惩罚性损害，或数据、收入、利润损失负责；我们对与 Savvy 相关的全部累计责任上限不超过你在索赔提出前 12 个月内向 Savvy 支付的金额或 50 美元中的较高者。本条款不限制强制性消费者保护法下不可排除的责任。",
        ],
      },
      {
        id: "termination-and-deletion",
        heading: "7. 账号删除与终止",
        paragraphs: [
          "你可随时停止使用 Savvy，并在 iOS App 内通过「个人主页（Profile）→ 删除账号（Delete Account）」永久删除账号，或发信至 support@sav-e.app 申请。删除账号不会自动取消生效中的 Apple App Store 订阅，请在 iOS 账号设置中取消。",
          "若你严重违反本条款、滥用服务资源或带来安全与法律风险，Savvy / JeezLabs 可暂停或终止你的访问权限。",
        ],
      },
      {
        id: "changes-and-governing-law",
        heading: "8. 条款变更、适用法律与联系方式",
        paragraphs: [
          "我们可能不时修订本条款并更新本页的生效与最后更新日期。修订生效后继续使用 Savvy 即视为接受更新后的条款。",
          "本条款受台湾地区法律管辖（不适用法律冲突规则），但不影响你居住地法律赋予的强制性不可放弃消费者保护权利。",
          "开发者与运营方：Savvy / JeezLabs（savvy.jeezlabs.io）。如对本条款或 Savvy 应用有任何疑问、投诉或支持需求，请联系 support@sav-e.app。",
        ],
      },
    ],
  },
  ja: {
    title: "Savvy 利用規約",
    effectiveLabel: "発効日・最終更新日",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "運営者",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "サポート窓口",
    lead: "本利用規約は、Savvy / JeezLabs が運営する Savvy iOS アプリ（Share Extension・App Clip を含む）およびウェブサイト savvy.jeezlabs.io の利用条件を定めるものです。Savvy をダウンロード、閲覧、または利用することにより、本規約およびプライバシーポリシーに同意したものとみなされます。",
    relatedLinksLabel: "関連ポリシーおよび Apple リンク",
    sections: [
      {
        id: "acceptance-and-eligibility",
        heading: "1. 規約への同意および利用資格",
        paragraphs: [
          "アカウント作成、savvy.jeezlabs.io の閲覧、または Savvy iOS アプリの利用をもって、本利用規約およびプライバシーポリシー（/privacy）に同意したものとします。同意いただけない場合はご利用をお控えください。",
          "Savvy の利用は 13 歳以上（または居住地域の法令が定めるデジタル同意年齢以上）の方に限ります。未成年の方は、親権者または法定代理人の同意を得たうえで利用するものとします。",
        ],
      },
      {
        id: "accounts-and-user-content",
        heading: "2. アカウント・ユーザーコンテンツ・禁止事項",
        bullets: [
          "アカウント：Privy を介した Sign in with Apple、Google アカウント（Sign in with Google）、または Email OTP でサインインできます。端末および認証情報の管理責任はユーザーにあります。",
          "ユーザーコンテンツと利用許諾：保存スポット、チェックイン、個人メモ、共同リスト、リンク、スクリーンショット／写真の権利はユーザーに帰属します。ユーザーは、Savvy の運営（OCR・AI 抽出・同期・表示、およびユーザーが明示的に公開した共有リンク・共同リストの表示）に必要な範囲で、Savvy / JeezLabs に対し限定的・世界的・無償・非独占的な利用許諾を付与します。",
          "禁止事項：違法・権利侵害・誹謗中傷・有害なコンテンツの投稿、リバースエンジニアリング、自動スクレイピング、API・AI レート制限の回避、サービス運営の妨害を禁止します。",
          "知的財産権：Savvy アプリ、ブランドロゴ、デザインおよび公開ガイドの知的財産権は Savvy / JeezLabs に帰属します。",
        ],
      },
      {
        id: "subscriptions-and-billing",
        heading: "3. 無料プランおよび Savvy Pro 自動更新サブスクリプション",
        paragraphs: [
          "Savvy は無料プラン（確定スポット最大 15 件・1 日 10 回の Savvy AI クエリ、広告なし）と、スポット保存および Savvy AI クエリを無制限にする任意の Savvy Pro 自動更新サブスクリプション（不正利用防止のための合理的なレート制限あり）を提供します。",
        ],
        bullets: [
          "料金プラン：Savvy Pro は月額 $6.99 または年額 $39.99（米国基準）、または購入前に Apple App Store に表示される現地通貨価格で提供されます。",
          "7 日間無料トライアル：対象の新規登録者は該当プランで 7 日間の無料トライアルを利用できます。トライアル終了前に解約しない場合、表示価格での有料定期購読へ自動移行します。適用がある場合、サブスクリプション購入時に無料トライアルの未使用期間は失効します。",
          "課金と自動更新（終了 24 時間前までの解約ルール）：購入確定時（または無料トライアル終了時）に Apple ID アカウントへ課金されます。現在の契約期間終了の少なくとも 24 時間前までに iOS のアカウント設定（設定 → Apple Account → サブスクリプション、または apps.apple.com/account/subscriptions）で解約しない限り、同期間・同価格で自動更新され、期間終了前 24 時間以内に更新料金が課金されます。",
          "返金・請求管理：App Store での課金・更新・解約・返金手続きはすべて Apple の規約およびポリシーに基づき Apple が管理します。",
        ],
      },
      {
        id: "apple-app-store-terms",
        heading: "4. Apple App Store 最低 EULA および第三者受益者条項",
        paragraphs: [
          "以下の必須条項は、Apple App Store からダウンロードした Savvy iOS アプリに適用され、Apple の標準使用許諾契約（Apple Standard EULA）を補完します。",
        ],
        bullets: [
          "契約当事者の確認：本規約はユーザーと Savvy / JeezLabs の間でのみ締結され、Apple Inc.（「Apple」）との契約ではありません。Savvy iOS アプリおよびその内容については Savvy / JeezLabs が単独で責任を負います。",
          "ライセンス範囲：Apple メディアサービス利用規約の使用ルールに従い、ユーザーが所有または管理する Apple ブランド製品上で Savvy iOS アプリを利用するための限定的かつ譲渡不能なライセンスを付与します。",
          "保守およびサポート：Savvy iOS アプリの保守およびサポートは Savvy / JeezLabs が単独で提供し、Apple は一切の保守・サポート義務を負わないものとします。",
          "保証：適用法令で許容される最大限の範囲において、Apple は本アプリに関する一切の保証義務を負いません。適用される保証に適合しない場合、ユーザーは Apple に通知して購入代金（該当がある場合）の返金を受けることができ、その他の請求・損失・損害・費用はすべて Savvy / JeezLabs が単独で責任を負います。",
          "製品に関する請求：本アプリまたはその所持・利用に関するユーザーまたは第三者からの請求（(i) 製造物責任請求、(ii) 法令・規制不適合の請求、(iii) 消費者保護・プライバシー等に関する請求を含む）への対応は、Apple ではなく Savvy / JeezLabs が単独で責任を負います。",
          "知的財産権侵害請求：本アプリまたはその所持・利用が第三者の知的財産権を侵害するとの請求がなされた場合、調査・防御・和解および解決は Apple ではなく Savvy / JeezLabs が単独で責任を負います。",
          "法令遵守の表明：ユーザーは、(i) 米国政府の禁輸対象国または「テロ支援国家」に指定された国に所在していないこと、および (ii) 米国政府の禁止・制限当事者リストに掲載されていないことを表明・保証します。",
          "第三者受益者：Apple Inc. および Apple の子会社は本規約の第三者受益者であり、ユーザーが本規約に同意した時点で、Apple は第三者受益者としてユーザーに対し本規約を行使する権利を有する（かつその権利を受諾したものとみなされる）ものとします。",
        ],
      },
      {
        id: "ai-and-map-disclaimer",
        heading: "5. AI 出力および第三者地図データに関する免責",
        bullets: [
          "AI 情報の正確性について：Google Gemini AI によるスポット抽出、スクリーンショット OCR、要約、旅程提案には誤りや古い営業時間、閉店情報、目安価格が含まれる場合があります。AI 出力および公開ガイドは情報提供のみを目的としており予約を保証するものではありません。訪問前に店舗の最新情報をご確認ください。",
          "第三者地図・外部リンク：地図表示、ジオコーディング、経路および店舗情報は Apple MapKit / Apple Maps、Google Places / Google Maps、AMap / AutoNavi（高徳地図）、OpenStreetMap 等の外部サービスを利用しています。ウェブサイト上の路線模式図はナビゲーション用途ではありません。旅行予約・アフィリエイトリンク（Travelpayouts、Klook、Trip.com、KKday 等）には各提供元の規約とプライバシーポリシーが適用されます。",
        ],
      },
      {
        id: "disclaimers-and-liability",
        heading: "6. 免責および責任制限",
        paragraphs: [
          "適用法令で許容される最大限の範囲において、Savvy および savvy.jeezlabs.io は「現状有姿」かつ「提供可能な範囲」で提供され、商品性・特定目的適合性・非侵害を含むいかなる保証も行いません。",
          "適用法令で許容される最大限の範囲において、Savvy / JeezLabs は間接損害・付随損害・特別損害・結果損害・懲罰的損害およびデータ・逸失利益について責任を負いません。当社の賠償責任総額は、請求前 12 か月間にユーザーが Savvy に支払った金額または 50 米ドルのいずれか高い方を上限とします。強行法規に基づく消費者権利は本条項により制限されません。",
        ],
      },
      {
        id: "termination-and-deletion",
        heading: "7. アカウント削除および利用停止",
        paragraphs: [
          "ユーザーはいつでも Savvy の利用を中止し、iOS アプリ内の「Profile（プロフィール）→ Delete Account（アカウント削除）」または support@sav-e.app への連絡によりアカウントを完全削除できます。アカウント削除では有効な Apple App Store サブスクリプションは自動解約されないため、iOS のアカウント設定から解約してください。",
          "本規約への重大な違反、不正利用、またはサービス・他ユーザーへのセキュリティ上のリスクが確認された場合、Savvy / JeezLabs はアクセスを停止または終了できるものとします。",
        ],
      },
      {
        id: "changes-and-governing-law",
        heading: "8. 規約変更・準拠法・お問い合わせ",
        paragraphs: [
          "本規約は必要に応じて改定されることがあり、改定時は本ページの発効日・最終更新日を更新します。改定発効後に Savvy を継続利用した場合、改定後の規約に同意したものとみなされます。",
          "本規約は台湾法を準拠法とします（抵触法の原則を除く）。ただし、居住地の強行消費者保護法規に基づく放棄不可能な権利は妨げられません。",
          "開発者・運営者：Savvy / JeezLabs（savvy.jeezlabs.io）。本規約やアプリに関するご質問・ご要望は support@sav-e.app までご連絡ください。",
        ],
      },
    ],
  },
  ko: {
    title: "Savvy 이용약관",
    effectiveLabel: "시행일 및 최종 업데이트",
    effectiveDate: LEGAL_EFFECTIVE_DATE,
    operatorLabel: "운영사",
    operatorValue: LEGAL_OPERATOR_NAME,
    contactLabel: "지원 이메일",
    lead: "본 이용약관은 Savvy / JeezLabs가 운영하는 Savvy iOS 앱(Share Extension 및 App Clip 포함)과 웹사이트 savvy.jeezlabs.io의 이용 조건을 규정합니다. Savvy를 다운로드, 접속 또는 이용하면 본 이용약관과 개인정보처리방침에 동의하게 됩니다.",
    relatedLinksLabel: "관련 정책 및 Apple 링크",
    sections: [
      {
        id: "acceptance-and-eligibility",
        heading: "1. 약관 동의 및 이용 자격",
        paragraphs: [
          "계정을 생성하거나 savvy.jeezlabs.io를 열람하거나 Savvy iOS 앱을 이용함으로써 본 이용약관과 개인정보처리방침(/privacy)에 동의합니다. 동의하지 않는 경우 서비스를 이용하지 마세요.",
          "Savvy는 만 13세 이상(또는 거주 지역 법률에서 정한 최소 디지털 동의 연령 이상)만 이용할 수 있습니다. 미성년자인 경우 부모 또는 법정대리인이 본 약관을 검토하고 동의했음을 보증합니다.",
        ],
      },
      {
        id: "accounts-and-user-content",
        heading: "2. 계정, 사용자 콘텐츠 및 허용 이용",
        bullets: [
          "계정: Privy를 통해 Sign in with Apple, Google 계정(Sign in with Google) 또는 Email OTP로 로그인할 수 있으며, 기기와 인증 정보 보안 유지 책임은 사용자에게 있습니다.",
          "사용자 콘텐츠 및 운영 라이선스: 저장한 장소, 체크인, 개인 메모, 공동 리스트, 링크 및 스크린샷·사진의 소유권은 사용자에게 있습니다. 사용자는 서비스 운영(OCR·AI 추출, 동기화, 표시 및 명시적으로 공개한 공유 링크·공동 리스트 표시)에 필요한 범위에서 Savvy / JeezLabs에 제한적·전 세계적·무상·비독점적 사용 권한을 부여합니다.",
          "금지 행위: 불법·권리 침해·명예훼손·악성 콘텐츠 업로드, 역설계, 자동 크롤링, API·AI 호출 한도 우회, 서비스 운영 방해를 금지합니다.",
          "지식재산권: Savvy 앱, 브랜드 로고, 인터페이스 디자인 및 공개 지하철·여행 가이드의 지식재산권은 Savvy / JeezLabs에 귀속됩니다.",
        ],
      },
      {
        id: "subscriptions-and-billing",
        heading: "3. 무료 요금제 및 Savvy Pro 자동 갱신 구독",
        paragraphs: [
          "Savvy는 무료 요금제(확정 저장 장소 최대 15곳, 일일 Savvy AI 질의 10회, 광고 없음)와 무제한 장소 저장 및 무제한 Savvy AI 질의를 제공하는 선택적 Savvy Pro 자동 갱신 구독(악용 방지를 위한 합리적 속도 제한 적용)을 제공합니다.",
        ],
        bullets: [
          "구독 요금제 및 가격: Savvy Pro는 월간 $6.99 또는 연간 $39.99(미국 기준) 또는 결제 전 Apple App Store에 표시되는 현지 통화 금액으로 제공됩니다.",
          "7일 무료 체험: 자격 요건을 충족하는 신규 구독자는 해당 요금제에서 7일 무료 체험을 이용할 수 있습니다. 체험 종료 전 해지하지 않으면 고지된 요금으로 유료 정기 구독이 자동 전환됩니다. 해당되는 경우 구독 구매 시 미사용 무료 체험 기간은 소멸됩니다.",
          "결제 및 자동 갱신(만료 24시간 전 해지 규칙): 구매 확인 시(또는 무료 체험 종료 시) Apple ID 계정으로 결제됩니다. 현재 결제 기간 종료 최소 24시간 전에 iOS 계정 설정(설정 → Apple 계정 → 구독 또는 apps.apple.com/account/subscriptions)에서 해지하지 않으면 동일 기간 및 금액으로 자동 갱신되며, 기간 종료 전 24시간 이내에 갱신 요금이 청구됩니다.",
          "환불 및 결제 관리: 모든 App Store 결제, 갱신, 해지 및 환불 요청은 Apple의 정책에 따라 Apple이 단독 처리합니다.",
        ],
      },
      {
        id: "apple-app-store-terms",
        heading: "4. Apple App Store 최소 EULA 및 제3자 수익자 조항",
        paragraphs: [
          "아래 필수 조항은 Apple App Store에서 다운로드한 Savvy iOS 앱에 적용되며 Apple 표준 최종 사용자 라이선스 계약(Apple Standard EULA)을 보완합니다.",
        ],
        bullets: [
          "당사자 확인: 본 약관은 사용자와 Savvy / JeezLabs 간에만 체결되며 Apple Inc.(“Apple”)와 체결되지 않습니다. Savvy iOS 앱 및 콘텐츠에 대한 전적인 책임은 Apple이 아닌 Savvy / JeezLabs에 있습니다.",
          "라이선스 범위: Apple 미디어 서비스 이용약관의 사용 규칙에 따라 사용자가 소유하거나 제어하는 Apple 브랜드 기기에서 Savvy iOS 앱을 사용할 수 있는 제한적·양도 불가 라이선스를 부여합니다.",
          "유지보수 및 지원: Savvy iOS 앱의 유지보수 및 지원은 Savvy / JeezLabs가 단독으로 책임지며, Apple은 앱에 대한 어떠한 유지보수나 지원 의무도 부담하지 않습니다.",
          "보증: 관련 법률이 허용하는 최대 범위에서 Apple은 앱에 대한 어떠한 보증 의무도 지지 않습니다. 적용 가능한 보증에 부합하지 않는 경우 사용자는 Apple에 통지해 앱 구매 금액(해당 시)을 환불받을 수 있으며, 그 외 보증 불이행으로 인한 모든 청구·손실·책임·손해·비용은 Savvy / JeezLabs가 단독으로 책임집니다.",
          "제품 관련 청구: 앱 또는 앱의 소유·이용과 관련된 사용자 또는 제3자의 청구((i) 제조물 책임 청구, (ii) 관련 법령·규제 미준수 청구, (iii) 소비자 보호·개인정보 등 관련 법령상 청구 포함)에 대한 책임은 Apple이 아닌 Savvy / JeezLabs에 있습니다.",
          "지식재산권 침해 청구: 앱 또는 앱의 소유·이용이 제3자의 지식재산권을 침해한다는 청구가 제기될 경우, 조사·방어·합의 및 이행 책임은 Apple이 아닌 Savvy / JeezLabs가 단독으로 부담합니다.",
          "법적 준수 보증: 사용자는 (i) 미국 정부의 금수 조치 대상국 또는 “테러 지원국”으로 지정된 국가에 거주하지 않으며, (ii) 미국 정부의 금지·제한 대상자 명단에 등재되어 있지 않음을 진술하고 보증합니다.",
          "제3자 수익자: Apple Inc. 및 Apple의 자회사는 본 약관의 제3자 수익자이며, 사용자가 본 약관에 동의함과 동시에 Apple은 제3자 수익자로서 사용자에게 본 약관을 집행할 권리를 갖습니다(그리고 그 권리를 수락한 것으로 간주됩니다).",
        ],
      },
      {
        id: "ai-and-map-disclaimer",
        heading: "5. AI 결과물 및 제3자 지도 데이터 면책",
        bullets: [
          "AI 정확성 고지: Google Gemini AI 기반 장소 추출, 스크린샷 OCR, 요약 및 일정 제안에는 오류, 변경된 영업시간, 폐업 매장 또는 추정 가격이 포함될 수 있습니다. AI 출력과 공개 가이드는 참고용이며 예약이나 보장이 아니므로 방문 전 영업시간·가격·주소·안전 정보를 직접 확인해 주세요.",
          "제3자 지도 및 외부 링크: 지도 표시, 지오코딩, 길찾기 및 장소 메타데이터는 Apple MapKit / Apple Maps, Google Places / Google Maps, AMap / AutoNavi(고덕지도), OpenStreetMap 등 제3자 제공업체를 활용합니다. 웹사이트의 지하철 모식도는 내비게이션 서비스가 아닙니다. 여행 예약 및 제휴 링크(Travelpayouts, Klook, Trip.com, KKday 등)에는 각 제공업체의 약관과 개인정보처리방침이 적용됩니다.",
        ],
      },
      {
        id: "disclaimers-and-liability",
        heading: "6. 면책 및 책임 제한",
        paragraphs: [
          "관련 법률이 허용하는 최대 범위에서 Savvy와 savvy.jeezlabs.io는 상품성, 특정 목적 적합성 또는 비침해에 대한 묵시적 보증을 포함하여 어떠한 명시적·묵시적·법정 보증 없이 “있는 그대로” 및 “이용 가능한 상태로” 제공됩니다.",
          "관련 법률이 허용하는 최대 범위에서 Savvy / JeezLabs는 간접·부수·특별·결과적·징벌적 손해 또는 데이터·수익·이익 손실에 대해 책임을 지지 않습니다. Savvy와 관련된 총 누적 배상 책임은 청구 전 12개월 동안 사용자가 Savvy에 지급한 금액 또는 미화 50달러 중 큰 금액을 초과하지 않습니다. 강행 소비자 보호법상 배제할 수 없는 책임은 제한되지 않습니다.",
        ],
      },
      {
        id: "termination-and-deletion",
        heading: "7. 계정 삭제 및 이용 종료",
        paragraphs: [
          "사용자는 언제든 Savvy 이용을 중단하고 iOS 앱 내 Profile(프로필) → Delete Account(계정 삭제) 또는 support@sav-e.app 문의를 통해 계정을 영구 삭제할 수 있습니다. 계정 삭제만으로 활성 Apple App Store 구독이 자동 해지되지 않으므로 iOS 계정 설정에서 해지해 주세요.",
          "본 약관의 중대한 위반, 서비스 인프라 악용 또는 보안·법적 위험 발생 시 Savvy / JeezLabs는 이용을 일시 중지하거나 종료할 수 있습니다.",
        ],
      },
      {
        id: "changes-and-governing-law",
        heading: "8. 약관 변경, 준거법 및 문의",
        paragraphs: [
          "당사는 본 페이지와 시행일 및 최종 업데이트 날짜를 갱신하여 본 약관을 수시로 변경할 수 있습니다. 변경 효력 발생 후 Savvy를 계속 이용하면 개정된 약관에 동의한 것으로 간주됩니다.",
          "본 약관은 국제사법 원칙을 제외한 대만 법률의 적용을 받으며, 거주 지역 법률상 포기할 수 없는 강행 소비자 보호 권리는 제한되지 않습니다.",
          "개발자 및 운영사: Savvy / JeezLabs (savvy.jeezlabs.io). 본 약관 또는 Savvy 앱에 관한 문의·민원·지원 요청은 support@sav-e.app로 연락해 주세요.",
        ],
      },
    ],
  },
};

export function renderLegalMarkdown(doc: LegalDocument): string {
  const blocks: string[] = [
    `# ${doc.title}`,
    `${doc.effectiveLabel}: ${doc.effectiveDate} · ${doc.operatorLabel}: ${doc.operatorValue} · ${doc.contactLabel}: ${LEGAL_CONTACT_EMAIL}`,
    doc.lead,
  ];

  for (const section of doc.sections) {
    const parts: string[] = [`## ${section.heading}`];
    if (section.paragraphs?.length) {
      parts.push(...section.paragraphs);
    }
    if (section.bullets?.length) {
      parts.push(section.bullets.map((item) => `- ${item}`).join("\n"));
    }
    if (section.processors) {
      const [h1, h2, h3] = section.processors.headers;
      const esc = (v: string) => v.replaceAll("|", "\\|");
      const table = [
        `| ${esc(h1)} | ${esc(h2)} | ${esc(h3)} |`,
        "| --- | --- | --- |",
        ...section.processors.rows.map(
          (row) => `| ${esc(row.provider)} | ${esc(row.role)} | ${esc(row.dataHandled)} |`,
        ),
      ].join("\n");
      parts.push(table);
    }
    blocks.push(parts.join("\n\n"));
  }

  return blocks.join("\n\n");
}
