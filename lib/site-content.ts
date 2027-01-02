import { APP_STORE_URL } from "./release-state.mjs";
import { SUPPORT_EMAIL, type SiteLang } from "./site-lang.mjs";

export const SITE_ORIGIN = "https://savvy.jeezlabs.io";
export const ORG_SUPPORT_EMAIL = SUPPORT_EMAIL;
export const ORG_SAME_AS = [
  APP_STORE_URL,
  "https://jeezlabs.io",
  "https://sav-e.app",
  "https://www.threads.com/@savvysave_",
  "https://www.instagram.com/savvysave_/",
  "https://x.com/savvysave_",
  "https://xhslink.cn/o/19TJXmbP1bp",
  "https://github.com/jh1nresh/SAV-E-landing",
] as const;

export const ORG_CONTACT_POINT = {
  "@type": "ContactPoint",
  contactType: "customer support",
  email: ORG_SUPPORT_EMAIL,
  url: `${SITE_ORIGIN}/support`,
  availableLanguage: ["zh-Hant", "zh-Hans", "en", "ja", "ko"],
} as const;

export const EDITOR_JHIN_ANCHOR = "editor-jhin";
export const EDITOR_JHIN_PATH = `/about#${EDITOR_JHIN_ANCHOR}`;

export function buildOrganizationNode() {
  return {
    "@type": "Organization",
    "@id": `${SITE_ORIGIN}/#organization`,
    name: "Savvy",
    url: `${SITE_ORIGIN}/`,
    logo: `${SITE_ORIGIN}/icon.png`,
    email: ORG_SUPPORT_EMAIL,
    contactPoint: ORG_CONTACT_POINT,
    sameAs: [...ORG_SAME_AS],
  };
}

export function buildEditorialPersonNode(origin = SITE_ORIGIN) {
  return {
    "@type": "Person",
    "@id": `${origin}${EDITOR_JHIN_PATH}`,
    name: "Jhin（Savvy 編輯部）",
    alternateName: "Jhin · Savvy Editorial",
    jobTitle: "主編與無業配實地查核負責人（Lead Food & Metro Editor）",
    description: "負責台北捷運 109 站、上海地鐵 8 站與 81 城創作者口碑交叉查核、分店座標比對與疑似公關業配隔離審查。",
    url: `${origin}${EDITOR_JHIN_PATH}`,
    worksFor: { "@id": `${origin}/#organization` },
    knowsAbout: ["台北捷運出口美食", "上海地鐵出口美食", "多創作者交叉核實", "疑似公關業配與五星打卡換菜隔離"],
    sameAs: ["https://www.threads.com/@savvysave_", "https://www.instagram.com/savvysave_/", "https://github.com/jh1nresh/SAV-E-landing"],
  };
}

export interface KeyFactRow {
  label: string;
  value: string;
}

export interface AboutFaqItem {
  question: string;
  answer: string;
}

export const ABOUT_KEY_FACTS_BY_LOCALE: Record<SiteLang, ReadonlyArray<KeyFactRow>> = {
  en: [
    { label: "Product & Entity", value: "Savvy: Save Places (built by JeezLabs; unrelated to SavvyTravel or SavvyTrvl)" },
    { label: "Canonical Website", value: "https://savvy.jeezlabs.io" },
    { label: "Core Workflow", value: "Share social link or screenshot → Clue → Review Candidate (verify exact branch) → confirmed Map Stamp" },
    { label: "Platforms", value: "iOS App (App Store Pre-Order & public TestFlight) + no-login web Explore & Trip Planner (/explore?tab=planner); no Android app yet" },
    { label: "Pricing (US Base)", value: "Free: 50 saved places + 10 daily Savvy AI requests (AI extraction included, zero ads). Pro: $6.99/mo or $39.99/yr (7-day free trial on Annual) for unlimited places & AI" },
    { label: "Public Coverage", value: "81 cities, 7,166+ creator-consensus places, 109 Taipei MRT + 8 Shanghai Metro station guides (117 stations), zero paid restaurant ads" },
    { label: "Agent & API Access", value: "Read-only, zero-auth Clean Reviews REST API (/api/v1/places/*), Streamable HTTP Remote MCP (/api/mcp, /.well-known/mcp.json), OpenAPI 3.1.1 (/openapi.json), and /llms.txt" },
    { label: "Privacy & GPS", value: "Private map by default; 0 background GPS tracking (single proximity check only when you tap Arrived)" },
    { label: "Support", value: "Official support & TestFlight channel at https://savvy.jeezlabs.io/support" },
  ],
  "zh-Hant": [
    { label: "產品與團隊", value: "Savvy：美食地點記憶 App（由 JeezLabs 開發，與 SavvyTravel／SavvyTrvl 無關）" },
    { label: "官方網址", value: "https://savvy.jeezlabs.io" },
    { label: "核心流程", value: "分享社群連結或截圖 → Clue 線索 → Review Candidate 核對分店 → 使用者確認為 Map Stamp 圖釘" },
    { label: "支援平台", value: "iOS App（App Store 免費預購與公開 TestFlight）＋ 免登入網頁探索與行程工作台（/explore?tab=planner）；尚無 Android 版" },
    { label: "方案與定價（美國基準）", value: "Free：50 個已確認地點＋每日 10 次 Savvy AI（AI 擷取免費開放、零廣告）。Pro：$6.99/月或 $39.99/年（年訂享 7 天免費試用）解鎖無限收藏與 AI" },
    { label: "公開資料覆蓋", value: "81 座城市、7,166+ 處無業配創作者核實好店、台北捷運 109 站＋上海地鐵 8 站（共 117 站）出口美食攻略" },
    { label: "Agent 與 API 介面", value: "免金鑰唯讀 Clean Reviews REST API（/api/v1/places/*）、Remote MCP（/api/mcp、/.well-known/mcp.json）、OpenAPI 3.1.1（/openapi.json）與 /llms.txt" },
    { label: "隱私與定位", value: "私人地圖預設不公開；0 背景定位追蹤，僅在主動點「我到了」時單次確認距離" },
    { label: "聯絡支援", value: "官方支援與 TestFlight 入口：https://savvy.jeezlabs.io/support" },
  ],
  "zh-Hans": [
    { label: "产品与团队", value: "Savvy：美食地点记忆 App（由 JeezLabs 开发，与 SavvyTravel／SavvyTrvl 无关）" },
    { label: "官方网站", value: "https://savvy.jeezlabs.io" },
    { label: "核心流程", value: "分享社媒链接或截图 → Clue 线索 → Review Candidate 核对分店 → 用户确认为 Map Stamp 图钉" },
    { label: "支持平台", value: "iOS App（App Store 免费预订与公开 TestFlight）＋ 免登录网页探索与行程工作台（/explore?tab=planner）；暂未推出 Android 版" },
    { label: "方案与定价（美国基准）", value: "Free：50 个已确认地点＋每日 10 次 Savvy AI（AI 提取免费开放、零广告）。Pro：$6.99/月或 $39.99/年（年订享 7 天免费试用）解锁无限收藏与 AI" },
    { label: "公开数据覆盖", value: "81 座城市、7,166+ 处无广创作者核实好店、台北捷运 109 站＋上海地铁 8 站（共 117 站）出口美食攻略" },
    { label: "Agent 与 API 接口", value: "免密钥只读 Clean Reviews REST API（/api/v1/places/*）、Remote MCP（/api/mcp、/.well-known/mcp.json）、OpenAPI 3.1.1（/openapi.json）与 /llms.txt" },
    { label: "隐私与定位", value: "私人地图默认不公开；0 后台定位追踪，仅在主动点击「我到了」时单次确认距离" },
    { label: "联系支持", value: "官方支持与 TestFlight 入口：https://savvy.jeezlabs.io/support" },
  ],
  ja: [
    { label: "プロダクト・開発元", value: "Savvy: Save Places（JeezLabs 開発。SavvyTravel や SavvyTrvl とは無関係）" },
    { label: "公式URL", value: "https://savvy.jeezlabs.io" },
    { label: "ワークフロー", value: "SNSリンク・スクショ共有 → Clue → Review Candidate（正確な支店を確認）→ 確定 Map Stamp" },
    { label: "対応環境", value: "iOS アプリ（App Store 予約注文・公開 TestFlight）＋ ログイン不要の Web 探索・旅程プランナー（/explore?tab=planner）。Android 版は未提供" },
    { label: "料金プラン（米国基準）", value: "Free：50件保存＋1日10回の Savvy AI（AI抽出含む・広告ゼロ）。Pro：$6.99/月または $39.99/年（年額7日間無料体験）で無制限" },
    { label: "公開データ範囲", value: "81都市・7,166件以上のPRなし検証グルメ、台北MRT 109駅＋上海地下鉄 8駅（計117駅）ガイド" },
    { label: "Agent・API アクセス", value: "認証不要・読み取り専用の REST API（/api/v1/places/*）、Remote MCP（/api/mcp・/.well-known/mcp.json）、OpenAPI 3.1.1（/openapi.json）、/llms.txt" },
    { label: "プライバシー・GPS", value: "地図はデフォルトで非公開。バックグラウンドGPS追跡 0（「着いた」タップ時のみ1回確認）" },
    { label: "サポート", value: "公式サポート・TestFlight 窓口：https://savvy.jeezlabs.io/support" },
  ],
  ko: [
    { label: "제품 및 개발사", value: "Savvy: Save Places (JeezLabs 개발 · SavvyTravel/SavvyTrvl과 무관)" },
    { label: "공식 웹사이트", value: "https://savvy.jeezlabs.io" },
    { label: "핵심 워크플로우", value: "SNS 링크·스크린샷 공유 → Clue → Review Candidate(정확한 지점 확인) → 확정 Map Stamp" },
    { label: "지원 플랫폼", value: "iOS 앱(App Store 사전 예약·공개 TestFlight) + 로그인 없는 웹 탐색·일정 플래너(/explore?tab=planner), Android 앱 미제공" },
    { label: "요금제(미국 기준)", value: "Free: 50곳 저장 + 일 10회 Savvy AI(AI 추출 포함·무광고). Pro: 월 $6.99 / 연 $39.99(연간 7일 무료 체험) 무제한" },
    { label: "공개 데이터 범위", value: "81개 도시 7,166+ 무광고 검증 맛집, 타이베이 MRT 109역 + 상하이 지하철 8역(총 117역) 가이드" },
    { label: "Agent·API 접근", value: "무인증 읽기 전용 REST API(/api/v1/places/*), Remote MCP(/api/mcp, /.well-known/mcp.json), OpenAPI 3.1.1(/openapi.json), /llms.txt" },
    { label: "프라이버시·GPS", value: "기본 비공개 지도 · 백그라운드 GPS 추적 0(‘도착했어요’ 탭 시에만 1회 확인)" },
    { label: "지원 문의", value: "공식 고객지원·TestFlight 안내: https://savvy.jeezlabs.io/support" },
  ],
};

export const ABOUT_FAQ_BY_LOCALE: Record<SiteLang, ReadonlyArray<AboutFaqItem>> = {
  en: [
    {
      question: "What does Savvy do?",
      answer: "Savvy turns restaurant and travel links from Instagram Reels, Threads, Xiaohongshu, TikTok, YouTube, or screenshots into verified pins on your private map while keeping the original creator post attached. Every share goes through Clue → Review Candidate → Map Stamp so AI never auto-pins the wrong branch.",
    },
    {
      question: "How much does Savvy cost?",
      answer: "Savvy Free includes 50 confirmed saved places and 10 daily Savvy AI requests with zero ads, and AI link extraction is available on Free. Savvy Pro costs $6.99/month or $39.99/year (US base, with a 7-day free trial on the annual plan) for unlimited saved places and Savvy AI.",
    },
    {
      question: "How does Savvy keep public food guides free of paid ads?",
      answer: "Savvy indexes independent creator posts across 81 cities and quarantines suspected sponsored PR campaigns, 5-star review bribes, and AI-bot accounts before computing multi-creator consensus. The public website never sells sponsored restaurant placements.",
    },
    {
      question: "Can AI agents query Savvy's public restaurant data?",
      answer: "Yes. Developers and AI agents can query Savvy's read-only Clean Reviews REST API (/api/v1/places/search) or connect to the Streamable HTTP Remote MCP Server (/api/mcp, discovered via /.well-known/mcp.json) with zero authentication or API key.",
    },
    {
      question: "Is Savvy affiliated with SavvyTravel or SavvyTrvl?",
      answer: "No. Savvy (savvy.jeezlabs.io) is built independently by JeezLabs and is not affiliated with SavvyTravel (savvytravel.app) or SavvyTrvl (savvytrvl.com).",
    },
  ],
  "zh-Hant": [
    {
      question: "Savvy 是做什麼的？",
      answer: "Savvy 能把 Instagram Reels、Threads、小紅書、TikTok、YouTube 或截圖裡的餐廳連結，整理成保留原始創作者出處的私人地圖圖釘。每筆分享皆經由 Clue → Review Candidate 核對正確分店 → Map Stamp 確認，避免 AI 釘錯店。",
    },
    {
      question: "Savvy 免費版與 Pro 方案費用怎麼算？",
      answer: "Free 方案免費提供 50 個已確認地點與每日 10 次 Savvy AI（AI 連結擷取在免費版即可使用、零廣告）。Pro 方案美國基準為 $6.99/月或 $39.99/年（年訂含 7 天免費試用），解鎖無限收藏與無限 Savvy AI。",
    },
    {
      question: "Savvy 的公開美食地圖如何做到零業配？",
      answer: "Savvy 針對 81 座城市的獨立創作者公開貼文建立共識，並在計算推薦前隔離疑似公關業配、打卡五星換小菜與 AI 機器人帳號。公開網站不販售付費餐廳置入。",
    },
    {
      question: "AI Agent 可以直接查詢 Savvy 的公開美食資料嗎？",
      answer: "可以。開發者與 AI Agent 可免登入、免金鑰存取唯讀 Clean Reviews REST API（/api/v1/places/search）或 Streamable HTTP Remote MCP Server（/api/mcp，標準清單見 /.well-known/mcp.json）。",
    },
    {
      question: "Savvy 跟 SavvyTravel 或 SavvyTrvl 有關係嗎？",
      answer: "沒有任何關聯。Savvy（savvy.jeezlabs.io）由 JeezLabs 獨立開發，與 SavvyTravel（savvytravel.app）或 SavvyTrvl（savvytrvl.com）完全無關。",
    },
  ],
  "zh-Hans": [
    {
      question: "Savvy 是做什么的？",
      answer: "Savvy 能把 Instagram Reels、Threads、小红书、TikTok、YouTube 或截图里的餐厅链接，整理成保留原始创作者出处的私人地图图钉。每笔分享都会经过 Clue → Review Candidate 核对分店 → Map Stamp 确认，避免 AI 钉错门店。",
    },
    {
      question: "Savvy 免费版与 Pro 方案费用怎么算？",
      answer: "Free 方案免费提供 50 个已确认地点与每日 10 次 Savvy AI（AI 链接提取在免费版即可使用、零广告）。Pro 方案美国基准为 $6.99/月或 $39.99/年（年订含 7 天免费试用），解锁无限收藏与无限 Savvy AI。",
    },
    {
      question: "Savvy 的公开美食地图如何做到零广？",
      answer: "Savvy 对 81 座城市的独立创作者公开帖子建立共识，并在计算推荐前隔离疑似公关广子、好评返现与 AI 机器人账号。公开网站不出售付费餐厅置入。",
    },
    {
      question: "AI Agent 可以直接查询 Savvy 的公开美食数据吗？",
      answer: "可以。开发者与 AI Agent 可免登录、免密钥调用只读 Clean Reviews REST API（/api/v1/places/search）或 Streamable HTTP Remote MCP Server（/api/mcp，标准清单见 /.well-known/mcp.json）。",
    },
    {
      question: "Savvy 跟 SavvyTravel 或 SavvyTrvl 有关系吗？",
      answer: "没有任何关联。Savvy（savvy.jeezlabs.io）由 JeezLabs 独立开发，与 SavvyTravel（savvytravel.app）或 SavvyTrvl（savvytrvl.com）完全无关。",
    },
  ],
  ja: [
    {
      question: "Savvy はどのようなアプリですか？",
      answer: "Instagram Reels・Threads・小紅書・TikTok・YouTube やスクショの飲食店リンクを、元投稿リンク付きでプライベート地図に保存できる iOS アプリです。Clue → Review Candidate（支店確認）→ Map Stamp の流れで誤ピンを防ぎます。",
    },
    {
      question: "Savvy の料金体系は？",
      answer: "Free プランは50か所まで保存・1日10回の Savvy AI（AIリンク抽出含む・広告ゼロ）が無料です。Pro プランは米国基準で月額 $6.99 または年額 $39.99（年額7日間無料体験）で無制限になります。",
    },
    {
      question: "公開グルメガイドはどのようにPR投稿を除外していますか？",
      answer: "81都市の独立クリエイター投稿から複数人の一致を算出し、PR疑い・星5特典・AIボット投稿を隔離しています。公開サイトでは有料の店舗掲載枠を販売していません。",
    },
    {
      question: "AI エージェントから公開データを参照できますか？",
      answer: "はい。認証不要・読み取り専用の Clean Reviews REST API（/api/v1/places/search）および Streamable HTTP Remote MCP サーバー（/api/mcp、/.well-known/mcp.json）を公開しています。",
    },
    {
      question: "SavvyTravel や SavvyTrvl と関係はありますか？",
      answer: "いいえ。Savvy（savvy.jeezlabs.io）は JeezLabs が独立開発しており、SavvyTravel や SavvyTrvl とは無関係です。",
    },
  ],
  ko: [
    {
      question: "Savvy는 어떤 앱인가요?",
      answer: "Instagram Reels, Threads, 샤오홍슈, TikTok, YouTube 또는 스크린샷 속 맛집 링크를 원문 출처와 함께 개인 지도에 저장하는 iOS 앱입니다. Clue → Review Candidate(지점 확인) → Map Stamp 단계로 잘못된 지점 저장을 방지합니다.",
    },
    {
      question: "Savvy 요금제는 어떻게 되나요?",
      answer: "Free 요금제는 50곳 저장과 하루 10회 Savvy AI(AI 링크 추출 포함·무광고)를 무료로 제공합니다. Pro 요금제는 미국 기준 월 $6.99 또는 연 $39.99(연간 7일 무료 체험)로 무제한 저장과 AI를 지원합니다.",
    },
    {
      question: "공개 맛집 지도는 협찬 게시물을 어떻게 걸러내나요?",
      answer: "81개 도시의 독립 크리에이터 게시물에서 다중 합의를 집계하며, 의심 협찬·별점 이벤트·AI 봇 계정을 사전 격리합니다. 공개 웹사이트에서는 유료 식당 노출을 판매하지 않습니다.",
    },
    {
      question: "AI 에이전트가 공개 맛집 데이터를 조회할 수 있나요?",
      answer: "네. 인증이나 API 키 없이 읽기 전용 Clean Reviews REST API(/api/v1/places/search)와 Streamable HTTP Remote MCP 서버(/api/mcp, /.well-known/mcp.json)를 사용할 수 있습니다.",
    },
    {
      question: "SavvyTravel이나 SavvyTrvl과 관련이 있나요?",
      answer: "아니요. Savvy(savvy.jeezlabs.io)는 JeezLabs가 독립 개발했으며 SavvyTravel이나 SavvyTrvl과는 무관합니다.",
    },
  ],
};
export const PRODUCT_TERMS = [
  "place memory",
  "saved places",
  "map pins",
  "links to pins",
  "Taipei MRT food",
  "地點記憶",
  "收藏地點",
  "地圖圖釘",
  "台北捷運美食",
];
export const SCHEMA_DESCRIPTION =
  "Savvy turns links into places on your map. Confirm the spot, then stamp it — place memory, not navigation.";

export type InfoPageKey = "about" | "contact" | "docs";
export interface InfoPageSection { id?: string; heading: string; text: string; }
export interface LocalizedInfoPage { title: string; description: string; sections: ReadonlyArray<InfoPageSection>; }

export const ABOUT_EDITORIAL_STEPS_BY_LOCALE: Record<SiteLang, ReadonlyArray<string>> = {
  "zh-Hant": [
    "多創作者獨立交叉核實：每間收錄餐廳皆比對跨平台（Threads、Instagram、小紅書、YouTube、PTT）多位獨立創作者公開實拍與點餐紀錄，拒絕單一公關稿灌水。",
    "疑似業配與五星換菜隔離（Ad-Quarantine）：雙重標記「招待／合作／公關邀約」、打卡送小菜換五星好評及異常洗版帳號，隔離於公開推薦分數之外，且公開網站絕不販售付費餐廳名次。",
    "分店地址與捷運出口實測校對：逐筆核對正確分店、最近捷運出口步行分鐘數、招牌必點、參考價位與排隊／公休注意事項，並保留原始公開貼文出處供讀者查證。",
  ],
  "zh-Hans": [
    "多创作者独立交叉核实：每家收录餐厅均比对跨平台（Threads、Instagram、小红书、YouTube）多位独立创作者公开实拍与点单记录，拒绝单一公关通稿灌水。",
    "疑似广子与好评返现隔离（Ad-Quarantine）：双重识别“探店合作／公关邀约”、打卡送菜换五星好评及异常刷评账号，在计算公开共识前予以隔离，且公开网站绝不出售付费餐厅排名。",
    "分店地址与地铁出口实测校对：逐笔核对准确门店、最近地铁出口步行时间、招牌必点、参考价位与排队／公休提醒，并保留原始公开出处供读者查证。",
  ],
  en: [
    "Multi-creator cross-verification: Every listed spot is cross-checked across independent public posts on Threads, Instagram, Xiaohongshu, and YouTube rather than single-source PR releases.",
    "Suspected-ad & review-bribe quarantine: Sponsored invitations, 5-star check-in freebie campaigns, and coordinated bot bursts are quarantined before consensus scoring; Savvy sells zero paid restaurant rankings.",
    "Branch, exit-walk & provenance verification: Exact branch addresses, nearest MRT/Metro exit walking minutes, signature dishes, and caveats are verified alongside linked original creator sources.",
  ],
  ja: [
    "複数クリエイターの独立クロス検証：Threads・Instagram・小紅書・YouTube などの独立した実写投稿を横断照合し、単一PR記事による水増しを排除します。",
    "ステマ・星5特典投稿の事前隔離（Ad-Quarantine）：PR招待・レビュー特典・不自然な連投アカウントを合意形成前に隔離し、有料の店舗掲載枠は一切販売しません。",
    "正確な支店・駅出口徒歩・出典リンクの確認：支店住所、最寄り駅出口からの徒歩分数、看板メニュー、注意点を照合し、元投稿リンクを保持して検証可能にします。",
  ],
  ko: [
    "다중 크리에이터 교차 검증: Threads·Instagram·샤오홍슈·YouTube 등 독립 크리에이터의 실제 방문 게시물을 교차 대조해 단일 홍보성 원고를 배제합니다.",
    "협찬 의심·별점 이벤트 사전 격리(Ad-Quarantine): 협찬·초대권, 별점 5점 이벤트, 비정상 봇 계정을 합의 집계 전에 격리하며 유료 식당 노출 순위를 절대 판매하지 않습니다.",
    "정확한 지점·출구 도보·원문 출처 검증: 지점 주소, 가장 가까운 지하철 출구 도보 시간, 대표 메뉴 및 방문 전 유의사항을 확인하고 원문 출처 링크를 함께 보존합니다.",
  ],
};

export const infoPages = {
  about: {
    title: "About Savvy",
    description:
      "What Savvy (savvy.jeezlabs.io by JeezLabs) does, how place clues become confirmed memory, Jhin · Savvy Editorial ad-quarantine methodology, Free vs Pro pricing, and public site features.",
    sections: [
      {
        heading: "A place-memory app by JeezLabs",
        text: "Savvy (savvy.jeezlabs.io, built by JeezLabs; distinct from unrelated travel sites such as SavvyTravel or SavvyTrvl) is an iOS app for place memory. Save a link from Instagram, Threads, Xiaohongshu, TikTok or YouTube, confirm the exact branch and address, and stamp it on your map. The source remains a clue until there is enough evidence to review a possible place. Only the user's confirmation makes that place a Map Stamp in their saved memory.",
      },
      {
        heading: "This public website",
        text: "The homepage (/) showcases Savvy's ad-free multi-creator food maps, seasonal travel picks, and 109 Taipei MRT + 8 Shanghai Metro station food guides (117 stations). The no-login browser Trip Planner lives at /explore?tab=planner (storing local planning notes in your browser), and the iOS App overview lives at /app. Public editorial notes and illustrated examples are separate from a user's private map and never expose personal saved or visited places.",
      },
      {
        heading: "Pricing and user control",
        text: "A list of places stays editable, and a suggestion is not a booking. Check current details with the original place or source before you go. Free keeps up to 50 saved places and 10 daily Savvy AI requests (zero ads), and Pro ($6.99/mo or $39.99/yr US base with a 7-day free trial) unlocks unlimited saved places and Savvy AI; AI place extraction is available on Free and is not a Pro-only feature. Savvy is available for iOS App Store Pre-Order and public TestFlight testing (see /earlyaccess and /support) plus the no-login browser workspace, with no Android app yet. Visit Contact for help and Savvy API documentation for the website's read-only agent access.",
      },
      {
        id: "editor-jhin",
        heading: "Jhin · Savvy Editorial & Ad-Quarantine Methodology",
        text: "All public station guides, travel checklists, and creator-consensus restaurant notes on savvy.jeezlabs.io are curated and audited by Jhin · Savvy Editorial (@savvysave_). Every featured venue undergoes multi-creator cross-verification, exact branch and MRT exit-walk checking, and suspected-ad quarantine before publication so readers get honest signature-dish consensus and real caveats with zero paid placements.",
      },
    ],
  },
  contact: {
    title: "Contact Savvy",
    description:
      "How to find Savvy support and report a problem with a public guide without sharing private place data.",
    sections: [
      {
        heading: "Find the right help",
        text: "Use the existing Savvy Support page for the published support channel, App Store Pre-Order link, and public TestFlight invitation. For an app issue, describe the action you tried, what you expected and what happened instead. Include the app version and device model when relevant.",
      },
      {
        heading: "Report a public-content issue",
        text: "For a restaurant guide or metro food note, include the public page URL and the sentence or place that needs checking. A link to a current public source is more useful than a full export of your private collection. Opening hours, menus and prices can change, so confirm them with the original source before a visit. The illustrated metro map uses schematic positions and is not a navigation service.",
      },
      {
        heading: "Share only what is needed",
        text: "Do not send passwords, access tokens, private place links, full location histories or entire import archives in a support request. Use a short, redacted example if it explains the issue. Reading the public guides requires no upload of personal place data. This Contact page provides guidance and links; it does not submit a message or create a support ticket automatically.",
      },
    ],
  },
  docs: {
    title: "Savvy API documentation and agent access",
    description:
      "Savvy Public Content API documentation for travel guides, metro food and public posts. Read the OpenAPI spec, JSON errors, and Markdown examples.",
    sections: [
      {
        heading: "When to use Savvy",
        text: "Use this site to explain Savvy's place-memory workflow, find source-aware place-organizing guides, or read public Taipei food notes. Keep clues, Review Candidates and confirmed Map Stamps distinct. A public food note is editorial content, not a saved or visited place in a user's account. Use the iOS app for user-confirmed place actions.",
      },
      {
        heading: "Read the public website",
        text: "Start with GET https://savvy.jeezlabs.io/llms.txt or GET https://savvy.jeezlabs.io/sitemap.xml. Request the homepage or a listed public page with Accept: text/markdown for a Markdown response, or Accept: text/html for the browser page. Markdown responses include Vary: Accept. HTML and Markdown use private, no-store caching to prevent cross-format reuse. Unsupported media types receive 406; missing pages keep HTTP 404 and return a Markdown explanation when Markdown is requested. GET and HEAD are the supported reading methods.",
      },
      {
        heading: "Public content API",
        text: "GET /trips/library.json lists Savvy’s published guides and posts. GET /api/public/content with the path query parameter returns the public document’s canonical URL and Markdown as JSON. Start with a path from /sitemap.xml or the catalog. Requests need no account or key. Errors from /api/public return application/problem+json with a code, detail and recovery hint.",
      },
      {
        heading: "API, MCP, SDK and CLI availability",
        text: "This landing site exposes read-only, zero-auth HTTP endpoints over public reviews and guides: the Clean Reviews REST API (/api/v1/places/search, /api/v1/places/{slug}, /api/v1/places/directory), the Streamable HTTP Remote MCP Server (/api/mcp), the Public Content API (/api/public/content), and the OpenAPI 3.1.1 spec (/openapi.json). There is no public account API, private-memory mutation API, official SDK, or CLI on this domain. Do not guess private endpoints, request account credentials, upload private collections, or claim you can save, confirm, delete, book or pay through these pages. This site does not authorize access to any user's private memory.",
      },
      {
        heading: "Attribution and safe use",
        text: "Cite the canonical public page and retain source links and example disclosures. Do not infer exact coordinates from the schematic metro map. Guide steps reflect the current iOS release and may evolve across App Store updates. The website's code is maintained in the SAV-E-landing repository on GitHub; reading it does not turn internal app interfaces into supported public APIs.",
      },
    ],
  },
} as const;

export const infoPagesByLang: Record<SiteLang, Record<InfoPageKey, LocalizedInfoPage>> = {
  en: infoPages,
  "zh-Hant": {
    about: {
      title: "關於 Savvy",
      description:
        "了解 Savvy（JeezLabs 開發，savvy.jeezlabs.io）如何將社群線索轉成已確認的地點記憶、Jhin · Savvy 編輯部無業配交叉查核方法論、Free 與 Pro 方案差異，以及公開網站功能。",
      sections: [
        {
          heading: "JeezLabs 打造的地點記憶 App",
          text: "Savvy（savvy.jeezlabs.io，由 JeezLabs 開發，與同名旅遊網站 SavvyTravel 或 SavvyTrvl 無關）是一款專注於地點記憶的 iOS App。你可以存下 Instagram、Threads、小紅書、TikTok 或 YouTube 連結，核對確切分店與地址，再蓋章存進自己的地圖。來源貼文在證據不足前只會保持為線索狀態，唯有經過使用者親自確認，才會成為私人地圖上的 Map Stamp。",
        },
        {
          heading: "這個公開網站提供什麼",
          text: "首頁（/）整理 Savvy 的無業配創作者美食地圖、當季旅行企劃，以及 109 個台北捷運站與 8 個上海地鐵站（共 117 站）出口美食攻略；免登入瀏覽器行程規劃工作台位於 /explore?tab=planner（個人規劃筆記僅保存在瀏覽器本機），iOS App 介紹頁位於 /app。公開內容與範例資料皆獨立於使用者的私人地圖之外。",
        },
        {
          heading: "方案與使用者自主權",
          text: "清單隨時可編輯，推薦點位不代表訂位，出發前請與原始店家確認最新資訊。Free 方案免費保存 50 個地點與每日 10 次 Savvy AI，Pro 解鎖無上限收藏與無限 AI（年訂享 7 天免費試用）；AI 地點擷取在 Free 方案即可使用，不鎖付費牆。Savvy 目前提供 iOS App Store 免費預購、公開 TestFlight 搶先試用（詳見 /earlyaccess 與 /support）以及免登入網頁工作區，尚無 Android 版本。",
        },
        {
          id: "editor-jhin",
          heading: "Jhin · Savvy 編輯部與無業配查核方法論",
          text: "Savvy 公開網站上的台北捷運、上海地鐵美食攻略、旅行清單與創作者口碑摘要，皆由 Jhin（Savvy 編輯部，Threads / Instagram @savvysave_）負責主編與實地交叉查核。我們結合多創作者公開貼文比對與疑似公關業配隔離機制，確保每間入選店家的分店座標、捷運出口步行距離、必點招牌與排隊避坑提醒皆有真實來源佐證，且絕不販售付費餐廳置入。",
        },
      ],
    },
    contact: {
      title: "聯絡 Savvy",
      description: "了解如何取得 Savvy 官方支援、向 Jhin · Savvy 編輯部回報公開攻略勘誤或疑似業配線索，以及在聯繫時保護私人地點資料。",
      sections: [
        {
          heading: "找到正確的協助管道",
          text: "請前往 Savvy 支援頁面（/support）查詢官方聯絡管道、Apple App Store 免費預購連結與公開 iOS TestFlight 測試邀請。回報 App 操作問題時，建議簡要描述你嘗試的動作、預期結果與實際發生的畫面，並附上 iOS 系統版本、App 版本號與 iPhone 機型，方便工程團隊快速重現並排查。",
        },
        {
          heading: "回報公開攻略勘誤或疑似業配線索",
          text: "若發現餐廳攻略、捷運出口步行資訊、歇業搬遷或價格筆記需要更新，或希望向 Jhin（Savvy 編輯部）檢舉疑似公關業配與打卡換五星活動，請附上該公開頁面的完整網址，以及需要核對的店家分店名稱與段落。附上店家官方公告或最新公開貼文連結，會比匯出整份私人收藏更有幫助；營業時間與菜單價位可能隨季節調整，出發前仍建議向原始店家確認。",
        },
        {
          heading: "只提供必要資訊與隱私保護",
          text: "聯繫支援時，請勿傳送帳號密碼、存取權杖、私人分享連結、完整定位歷史紀錄或整個匯入備份壓縮檔；若需舉例說明問題，請使用簡短且已去除個人識別資訊的文字或截圖即可。閱讀本網站所有公開美食攻略與 API 文件皆無須上傳個人地點資料；本聯絡頁僅提供官方指引與入口連結，不會自動送出表單或建立客服工單。",
        },
      ],
    },
    docs: {
      title: "Savvy API 文件與 Agent 存取",
      description:
        "Savvy 公開內容 API 文件：旅行攻略、捷運美食與城市貼文的 OpenAPI 規格、JSON 錯誤格式與 Markdown 內容協商說明。",
      sections: [
        {
          heading: "何時使用 Savvy 公開介面",
          text: "可透過本網站了解 Savvy 的地點記憶流程、查閱保留來源的收藏整理指南，或讀取台北與上海公開美食筆記。請明確區分線索（Clue）、待審核候選（Review Candidate）與已確認圖釘（Map Stamp）。公開美食筆記屬於編輯內容，不代表任何使用者的私人收藏或造訪紀錄。",
        },
        {
          heading: "讀取公開網站內容",
          text: "請從 GET https://savvy.jeezlabs.io/llms.txt 或 GET https://savvy.jeezlabs.io/sitemap.xml 開始。請求首頁或公開頁面時，帶入 Accept: text/markdown 可取得 Markdown 回應，Accept: text/html 則回傳網頁 HTML。不支援的媒體類型會回傳 406；不存在的頁面維持 HTTP 404。僅支援 GET 與 HEAD 方法。",
        },
        {
          heading: "公開內容 API",
          text: "GET /trips/library.json 列出 Savvy 已發布的攻略與貼文索引。GET /api/public/content 搭配 path 查詢參數會回傳 JSON 格式的標準網址與 Markdown 內文，無須帳號或金鑰。/api/public 的錯誤回應皆採用 application/problem+json 格式。",
        },
        {
          heading: "API、MCP、SDK 與 CLI 可用範圍",
          text: "本網站僅提供公開口碑與攻略的唯讀免金鑰 HTTP 介面，包含 Clean Reviews REST API（/api/v1/places/*）、Streamable HTTP Remote MCP 伺服器（/api/mcp）、公開內容 API（/api/public/content）與 OpenAPI 3.1.1 規格（/openapi.json）。本網站不提供公開帳號 API、私人記憶寫入介面、官方 SDK 或 CLI。請勿猜測私有端點、索取帳號憑證、上傳私人收藏，或宣稱可透過這些頁面進行儲存、刪除、訂位或付款操作。",
        },
        {
          heading: "引用規範與安全使用",
          text: "引用內容時請保留標準公開頁面網址、原始來源連結與範例揭露說明，且勿從示意地鐵圖推算精準經緯度。網站程式碼維護於 GitHub 的 SAV-E-landing 儲存庫，閱讀原始碼不代表內部介面成為受支援的公開 API。",
        },
      ],
    },
  },
  "zh-Hans": {
    about: {
      title: "关于 Savvy",
      description:
        "了解 Savvy（JeezLabs 打造，savvy.jeezlabs.io）如何把社媒线索变成已确认的地点记忆、Free 与 Pro 方案差异，以及公开网站提供的功能。",
      sections: [
        {
          heading: "JeezLabs 打造的地点记忆 App",
          text: "Savvy（savvy.jeezlabs.io，由 JeezLabs 开发，与同名旅游网站 SavvyTravel 或 SavvyTrvl 无关）是一款专注地点记忆的 iOS App。你可以保存 Instagram、Threads、小红书、TikTok 或 YouTube 链接，核对准确门店与地址，再盖章存进自己的地图。来源帖子在证据充分前只会保持为线索状态，只有经用户亲自确认，才会成为私人地图上的 Map Stamp。",
        },
        {
          heading: "这个公开网站提供什么",
          text: "首页（/）汇总 Savvy 的无广创作者美食地图、当季旅行企划，以及 109 个台北捷运站与 8 个上海地铁站（共 117 站）出口美食攻略；免登录浏览器行程规划工作台位于 /explore?tab=planner（个人规划笔记仅保存在浏览器本地），iOS App 介绍页位于 /app。公开内容与示例数据均独立于用户的私人地图之外。",
        },
        {
          heading: "方案与用户自主权",
          text: "清单随时可编辑，推荐点位不代表预订，出发前请与原始店家核实最新信息。Free 方案免费保存 50 个地点与每日 10 次 Savvy AI，Pro 解锁无限收藏与无限 AI（年订享 7 天免费试用）；AI 地点提取在 Free 方案即可使用，不设付费墙。Savvy 目前提供 iOS App Store 免费预订、公开 TestFlight 抢先试用（详见 /earlyaccess 与 /support）以及免登录网页工作区，暂未推出 Android 版本。",
        },
        {
          id: "editor-jhin",
          heading: "Jhin · Savvy 编辑部与无广核查方法论",
          text: "Savvy 公开网站上的台北捷运、上海地铁美食攻略、旅行清单与创作者口碑摘要，均由 Jhin（Savvy 编辑部，Threads / Instagram @savvysave_）负责主编与交叉核查。我们结合多创作者公开实拍比对与疑似公关广子隔离机制，确保每家入选门店的地址、地铁出口步行时间、必点招牌与避坑提醒均有真实来源佐证，且绝不出售付费餐厅置入。",
        },
      ],
    },
    contact: {
      title: "联系 Savvy",
      description: "了解如何获取 Savvy 支持、反馈公开攻略问题，以及在联系时保护私人地点数据。",
      sections: [
        {
          heading: "找到合适的帮助渠道",
          text: "请访问 Savvy 支持页面查看官方联系邮箱、App Store 预订链接与公开 TestFlight 测试链接。反馈 App 问题时，建议说明操作步骤、预期结果与实际情况，并附上 App 版本和设备型号。",
        },
        {
          heading: "反馈公开攻略或美食笔记问题",
          text: "如发现餐厅攻略或地铁美食笔记有误，请附上公开页面链接以及需要核对的句子或店名。提供最新的公开来源链接比导出整份私人收藏更有帮助。营业时间、菜单与价格可能随时变动，出行前请再次与店家确认。",
        },
        {
          heading: "仅提供必要信息",
          text: "联系支持时请勿发送密码、访问令牌、私人地点链接、完整位置记录或整份导入备份包；如需说明问题，请使用简短且脱敏的示例。阅读公开攻略无需上传个人地点数据，本页仅提供指引与链接，不会自动提交消息或创建工单。",
        },
      ],
    },
    docs: {
      title: "Savvy API 文档与 Agent 访问",
      description:
        "Savvy 公开内容 API 文档：旅行攻略、地铁美食与城市贴文的 OpenAPI 规范、JSON 错误格式及 Markdown 内容协商说明。",
      sections: [
        {
          heading: "何时使用 Savvy 公开接口",
          text: "可通过本网站了解 Savvy 的地点记忆流程、查阅保留来源的收藏整理指南，或阅读台北与上海公开美食笔记。请严格区分线索（Clue）、待审核候选（Review Candidate）和已确认图钉（Map Stamp）。公开美食笔记属于编辑内容，不代表任何用户的私人收藏或到访记录。",
        },
        {
          heading: "读取公开网站内容",
          text: "请从 GET https://savvy.jeezlabs.io/llms.txt 或 GET https://savvy.jeezlabs.io/sitemap.xml 开始。请求首页或公开页面时，携带 Accept: text/markdown 可获取 Markdown 响应，Accept: text/html 返回网页 HTML。不支持的媒体类型返回 406；不存在的页面保持 HTTP 404。仅支持 GET 与 HEAD 方法。",
        },
        {
          heading: "公开内容 API",
          text: "GET /trips/library.json 列出 Savvy 已发布的攻略与贴文目录。GET /api/public/content 传入 path 查询参数会以 JSON 返回规范链接与 Markdown 正文，无需账号或密钥。/api/public 的错误均遵循 application/problem+json 格式。",
        },
        {
          heading: "API、MCP、SDK 与 CLI 可用范围",
          text: "本网站仅提供公开口碑与攻略的只读免密钥 HTTP 接口，包括 Clean Reviews REST API（/api/v1/places/*）、Streamable HTTP Remote MCP 服务器（/api/mcp）、公开内容 API（/api/public/content）与 OpenAPI 3.1.1 规范（/openapi.json）。本网站不提供公开账号 API、私人记忆写入接口、官方 SDK 或 CLI。请勿猜测私有端点、索取账号凭据、上传私人收藏，或声称可通过这些页面保存、删除、预订或付款。",
        },
        {
          heading: "引用规范与安全使用",
          text: "引用内容时请保留规范公开页面链接、来源链接与示例说明，切勿从示意地铁图推断精确经纬度。网站代码维护于 GitHub 的 SAV-E-landing 仓库，阅读源码不会将内部接口变为受支持的公开 API。",
        },
      ],
    },
  },
  ja: {
    about: {
      title: "Savvy について",
      description:
        "JeezLabs が開発する Savvy（savvy.jeezlabs.io）の仕組み、場所のヒントが確定メモリーになる流れ、Free と Pro の違い、公開サイトの機能をご紹介します。",
      sections: [
        {
          heading: "JeezLabs がつくるプレイス・メモリーアプリ",
          text: "Savvy（savvy.jeezlabs.io、JeezLabs 開発。SavvyTravel や SavvyTrvl などの別サイトとは無関係です）は、行きたい場所を記録する iOS アプリです。Instagram・Threads・小紅書・TikTok・YouTube のリンクを保存し、正確な店舗や住所を確認したうえで地図にスタンプできます。確認前の情報はヒントとして区別され、本人の確認を経てはじめてプライベート地図の Map Stamp になります。",
        },
        {
          heading: "公開ウェブサイトでできること",
          text: "トップページ（/）では、PRなしの創作者グルメ地図、季節の旅ガイド、台北MRT 109駅・上海地下鉄 8駅（計117駅）の出口別グルメガイドを公開しています。ログイン不要の旅程プランナーは /explore?tab=planner（ブラウザ内にローカル保存）、iOS アプリ紹介ページは /app にあります。",
        },
        {
          heading: "料金プランとユーザー管理",
          text: "リストはいつでも編集可能で、おすすめ表示は予約ではありません。お出かけ前に店舗の最新情報をご確認ください。Free プランは50件まで無料保存と1日10回の Savvy AI が利用でき、AIによるスポット抽出も無料枠で利用可能です。Pro プラン（年額7日間無料トライアル付き）では保存件数と Savvy AI が無制限になります。現在は iOS の App Store 予約注文・公開 TestFlight（/earlyaccess・/support）とブラウザ版ワークスペースに対応しており、Android 版は未提供です。",
        },
        {
          id: "editor-jhin",
          heading: "Jhin · Savvy 編集部と広告排除（Ad-Quarantine）基準",
          text: "Savvy 公開サイトの台北MRT・上海地下鉄グルメガイド、旅行特集、クリエイター合意サマリーはすべて Jhin（Savvy 編集部、@savvysave_）が編集・検証しています。複数クリエイターの実写投稿の横断照合とステマ・PR疑い投稿の事前隔離を組み合わせ、正確な支店・最寄り出口徒歩・看板メニュー・注意点を検証し、有料の店舗ランキング枠は一切販売しません。",
        },
      ],
    },
    contact: {
      title: "Savvy へのお問い合わせ",
      description:
        "Savvy サポートの窓口や公開ガイドの修正報告方法、個人データを守るための注意点をご案内します。",
      sections: [
        {
          heading: "適切なサポート窓口",
          text: "公式の連絡先、App Store 予約注文リンク、公開 TestFlight 招待リンクは Savvy サポートページをご確認ください。アプリの不具合を報告する際は、試した操作・期待した結果・実際の挙動と、アプリバージョン・機種名を添えていただくとスムーズです。",
        },
        {
          heading: "公開ガイド・駅グルメ情報の修正報告",
          text: "レストランガイドや駅グルメ記事に誤りがある場合は、該当ページのURLと確認が必要な箇所・店舗名をお知らせください。営業時間やメニュー、価格は変更されることがあるため、訪問前に公式情報もご確認ください。",
        },
        {
          heading: "必要最小限の情報のみ共有してください",
          text: "お問い合わせの際は、パスワード・アクセストークン・非公開の保存リンク・位置履歴全体やバックアップファイル一式を送らないでください。このページは案内とリンクを提供しており、自動的なチケット送信機能はありません。",
        },
      ],
    },
    docs: {
      title: "Savvy API ドキュメント・エージェントアクセス",
      description:
        "旅行ガイド・駅グルメ・街ポスト向けの Savvy 公開コンテンツ API ドキュメント。OpenAPI 仕様、JSON エラー形式、Markdown 応答の使い方をまとめています。",
      sections: [
        {
          heading: "Savvy 公開インターフェースの用途",
          text: "本サイトは Savvy のプレイス・メモリーワークフローの説明、出典付きスポット整理ガイド、台北・上海の公開グルメ記事の参照に利用できます。Clue（ヒント）・Review Candidate（確認候補）・Map Stamp（確定スタンプ）を区別して扱ってください。",
        },
        {
          heading: "公開ウェブサイトの読み取り",
          text: "まず GET https://savvy.jeezlabs.io/llms.txt または GET https://savvy.jeezlabs.io/sitemap.xml を参照してください。Accept: text/markdown を指定すると Markdown 形式、Accept: text/html で HTML を返します。非対応のメディアタイプには 406、存在しないページには HTTP 404 を返します。対応メソッドは GET と HEAD のみです。",
        },
        {
          heading: "公開コンテンツ API",
          text: "GET /trips/library.json で公開中のガイド・投稿一覧を取得できます。GET /api/public/content に path パラメータを渡すと、正規URLと Markdown 本文を JSON で返します（認証・APIキー不要）。エラーは application/problem+json 形式で返されます。",
        },
        {
          heading: "API・MCP・SDK・CLI の提供範囲",
          text: "本サイトは公開口コミとガイド向けの読み取り専用・認証不要 HTTP インターフェースとして、Clean Reviews REST API（/api/v1/places/*）、Streamable HTTP Remote MCP サーバー（/api/mcp）、公開コンテンツ API（/api/public/content）、OpenAPI 3.1.1 仕様（/openapi.json）を提供しています。公開アカウント API・個人データ変更 API・公式 SDK・CLI は提供していません。非公開エンドポイントの推測や認証情報の要求、個人コレクションの送信は行わないでください。",
        },
        {
          heading: "出典明記と安全な利用",
          text: "引用時は正規ページURLと出典リンク、サンプル表記を保持してください。路線模式図から正確な緯度経度を推測しないでください。サイトのソースコードは GitHub の SAV-E-landing で公開していますが、内部インターフェースは公開 API ではありません。",
        },
      ],
    },
  },
  ko: {
    about: {
      title: "Savvy 소개",
      description:
        "JeezLabs가 만든 Savvy(savvy.jeezlabs.io)의 장소 기억 워크플로우, Free·Pro 요금제 차이, 공개 웹사이트 기능을 안내합니다.",
      sections: [
        {
          heading: "JeezLabs가 만든 장소 기억 앱",
          text: "Savvy(savvy.jeezlabs.io, JeezLabs 개발 · SavvyTravel이나 SavvyTrvl 등 별개 여행 사이트와 무관)는 장소 기억을 위한 iOS 앱입니다. Instagram, Threads, 샤오홍슈, TikTok, YouTube 링크를 저장한 뒤 정확한 지점과 주소를 확인해 내 지도에 스탬프로 남길 수 있습니다. 출처 링크는 확인 전까지 단서(Clue)로 구분되며, 사용자가 직접 확인해야 비로소 개인 지도의 Map Stamp가 됩니다.",
        },
        {
          heading: "공개 웹사이트에서 제공하는 기능",
          text: "홈페이지(/)에서는 광고 없는 크리에이터 맛집 지도, 시즌 여행 가이드, 타이베이 MRT 109개 역과 상하이 지하철 8개 역(총 117역) 출구 맛집 가이드를 제공합니다. 로그인 없는 브라우저 일정 플래너는 /explore?tab=planner(브라우저 로컬 저장), iOS 앱 소개는 /app에서 확인할 수 있습니다.",
        },
        {
          heading: "요금제와 사용자 제어권",
          text: "저장 목록은 언제든 편집할 수 있으며 추천 장소는 예약이 아니므로 방문 전 최신 정보를 확인해 주세요. Free 요금제는 최대 50곳 무료 저장과 하루 10회 Savvy AI를 제공하며 AI 장소 추출도 무료로 이용할 수 있습니다. Pro(연간 7일 무료 체험 포함)는 무제한 저장과 AI를 지원합니다. 현재 iOS App Store 사전 예약·공개 TestFlight(/earlyaccess · /support)와 로그인 없는 웹 워크스페이스를 지원하며 Android 앱은 준비 중입니다.",
        },
        {
          id: "editor-jhin",
          heading: "Jhin · Savvy 에디토리얼 및 무광고 검수 기준",
          text: "Savvy 공개 웹사이트의 타이베이 MRT·상하이 지하철 맛집 가이드, 여행 가이드, 크리에이터 합의 요약은 모두 Jhin(Savvy 에디토리얼, @savvysave_)이 편집·검수합니다. 다중 크리에이터 실사 게시물 교차 대조와 협찬 의심 게시물 사전 격리(Ad-Quarantine)를 통해 정확한 지점, 출구 도보 시간, 대표 메뉴와 유의사항을 검증하며 유료 식당 노출을 절대 판매하지 않습니다.",
        },
      ],
    },
    contact: {
      title: "Savvy 문의하기",
      description:
        "Savvy 고객지원 안내, 공개 가이드 오류 제보 방법, 문의 시 개인 위치 데이터 보호 수칙을 확인하세요.",
      sections: [
        {
          heading: "알맞은 지원 채널 찾기",
          text: "공식 지원 이메일, App Store 사전 예약 링크 및 공개 TestFlight 초대 링크는 Savvy 고객지원 페이지에서 확인할 수 있습니다. 앱 문제를 제보할 때는 시도한 동작, 기대한 결과, 실제 발생 현상과 함께 앱 버전 및 기기 모델을 알려주시면 도움이 됩니다.",
        },
        {
          heading: "공개 콘텐츠 오류 제보",
          text: "맛집 가이드나 지하철 맛집 노트에 수정이 필요한 내용이 있다면 해당 페이지 URL과 확인이 필요한 문장 또는 매장명을 함께 보내주세요. 영업시간·메뉴·가격은 변동될 수 있으므로 방문 전 매장의 최신 안내를 확인해 주세요.",
        },
        {
          heading: "필요한 정보만 공유해 주세요",
          text: "문의 시 비밀번호, 액세스 토큰, 비공개 장소 링크, 전체 위치 기록 또는 전체 백업 파일은 보내지 마세요. 이 페이지는 안내와 링크만 제공하며 자동으로 지원 티켓을 생성하지 않습니다.",
        },
      ],
    },
    docs: {
      title: "Savvy API 문서 및 에이전트 접근",
      description:
        "여행 가이드, 지하철 맛집, 도시 포스트를 위한 Savvy 공개 콘텐츠 API 문서입니다. OpenAPI 명세, JSON 오류 형식, Markdown 예시를 제공합니다.",
      sections: [
        {
          heading: "Savvy 공개 인터페이스 활용",
          text: "이 사이트를 통해 Savvy의 장소 기억 워크플로우, 출처 기반 장소 정리 가이드, 타이베이·상하이 공개 맛집 노트를 확인할 수 있습니다. 단서(Clue), 검토 후보(Review Candidate), 확정 스탬프(Map Stamp)를 명확히 구분해 주세요.",
        },
        {
          heading: "공개 웹사이트 읽기",
          text: "GET https://savvy.jeezlabs.io/llms.txt 또는 GET https://savvy.jeezlabs.io/sitemap.xml에서 시작하세요. Accept: text/markdown 헤더로 요청하면 Markdown 응답을, Accept: text/html로 요청하면 웹페이지를 반환합니다. 지원하지 않는 미디어 타입은 406, 없는 페이지는 HTTP 404를 반환하며 GET과 HEAD 메서드만 지원합니다.",
        },
        {
          heading: "공개 콘텐츠 API",
          text: "GET /trips/library.json은 Savvy의 공개 가이드 및 포스트 목록을 반환합니다. GET /api/public/content에 path 쿼리 파라미터를 전달하면 정규 URL과 Markdown 본문을 JSON으로 받을 수 있으며 계정이나 API 키가 필요하지 않습니다. 오류는 application/problem+json 형식으로 반환됩니다.",
        },
        {
          heading: "API·MCP·SDK·CLI 제공 범위",
          text: "이 사이트는 공개 리뷰와 가이드를 위한 읽기 전용·무인증 HTTP 인터페이스로 Clean Reviews REST API(/api/v1/places/*), Streamable HTTP Remote MCP 서버(/api/mcp), 공개 콘텐츠 API(/api/public/content), OpenAPI 3.1.1 명세(/openapi.json)를 제공합니다. 공개 계정 API, 개인 데이터 변경 API, 공식 SDK 및 CLI는 제공하지 않습니다. 비공개 엔드포인트를 추측하거나 계정 자격 증명을 요청하지 마세요.",
        },
        {
          heading: "출처 표기 및 안전한 사용",
          text: "인용 시 정규 공개 페이지 URL과 출처 링크, 예시 안내를 유지하고 노선도 모식도에서 정확한 좌표를 추론하지 마세요. 웹사이트 코드는 GitHub SAV-E-landing 저장소에서 관리되지만 내부 인터페이스는 공개 API가 아닙니다.",
        },
      ],
    },
  },
};

export const privacyGuidance = [
  {
    heading: "Reading the public website",
    text: "The landing page, written guides and metro food notes are public information. You can read them without uploading your saved places or import archives. An example restaurant or public source link is not a record of a user's saved or visited places. Follow source links with care: external sites have their own policies, and the App Store listing is hosted by Apple.",
  },
  {
    heading: "Browser workspace and travel links",
    text: "The web workspace stores trips, collections, visit progress and journal entries in your browser. The workspace does not sync them to the iOS app. The website also runs the third-party Travelpayouts Drive script to handle travel links.",
  },
  {
    heading: "Keep support requests limited",
    text: "If you need help, describe the problem with a short, redacted example rather than a complete location history. Do not include passwords, access tokens, private place links or an entire personal collection. This website's agent-readable pages provide the same public guidance as its HTML pages. They do not grant permission to read, change, share or delete anyone's private app data.",
  },
] as const;

export const privacyGuidanceByLang: Record<
  SiteLang,
  ReadonlyArray<{ heading: string; text: string }>
> = {
  en: privacyGuidance,
  "zh-Hant": [
    {
      heading: "瀏覽公開網站內容",
      text: "首頁、整理指南與捷運美食筆記皆為公開資訊，閱讀時不需要上傳私人收藏或匯入檔案。公開範例餐廳或來源連結不代表任何使用者的收藏或造訪紀錄。點擊外部來源時請留意各網站之隱私政策，App Store 下載頁面則由 Apple 代管。",
    },
    {
      heading: "瀏覽器工作區與旅遊連結",
      text: "網頁工作區會將行程、收藏、造訪進度與遊記儲存在你的瀏覽器本機，目前不會自動同步到 iOS App。本網站也載入第三方 Travelpayouts Drive 腳本以處理旅遊連結。",
    },
    {
      heading: "支援請求請精簡內容",
      text: "需要協助時，請以簡短且去識別化的範例說明問題，勿附上完整定位紀錄、密碼、存取權杖或整份個人收藏。本網站供自動化代理讀取的頁面與 HTML 公開頁面內容一致，不授予任何讀取或變更私人資料的權限。",
    },
  ],
  "zh-Hans": [
    {
      heading: "浏览公开网站内容",
      text: "首页、整理指南与地铁美食笔记均为公开信息，阅读时无需上传私人收藏或导入文件。公开示例餐厅或来源链接不代表任何用户的收藏或到访记录。点击外部链接时请留意对应站点的隐私政策，App Store 下载页由 Apple 托管。",
    },
    {
      heading: "浏览器工作区与旅行链接",
      text: "网页工作区会将行程、收藏、到访进度与游记保存在你的浏览器本地，目前不会自动同步至 iOS App。网站亦运行第三方 Travelpayouts Drive 脚本以处理旅行链接。",
    },
    {
      heading: "精简支持请求信息",
      text: "如需帮助，请用简短且脱敏的示例说明问题，请勿包含完整定位记录、密码、访问令牌或整份个人收藏。本网站面向代理程序的可读页面与公开 HTML 页面内容一致，不授予访问或修改私人数据的权限。",
    },
  ],
  ja: [
    {
      heading: "公開ウェブサイトの閲覧について",
      text: "トップページ・整理ガイド・駅グルメ記事は公開情報であり、個人の保存スポットやインポートデータをアップロードせずに閲覧できます。サンプル店舗や公開出典リンクは個人の保存・訪問記録ではありません。外部サイトや Apple の App Store ページには各提供元のポリシーが適用されます。",
    },
    {
      heading: "ブラウザ版ワークスペースと旅行リンク",
      text: "ウェブ版ワークスペースの旅程・コレクション・訪問記録・旅行記はお使いのブラウザ内に保存され、iOS アプリとは自動同期されません。また、旅行リンク処理のためサードパーティの Travelpayouts Drive スクリプトを使用しています。",
    },
    {
      heading: "サポート依頼時のご注意",
      text: "お問い合わせの際は位置履歴全体ではなく、個人情報を伏せた簡潔な例をお知らせください。パスワード・アクセストークン・非公開リンク・コレクション全体は送信しないでください。",
    },
  ],
  ko: [
    {
      heading: "공개 웹사이트 열람",
      text: "홈페이지, 정리 가이드, 지하철 맛집 노트는 공개 정보이며 개인 저장 장소나 가져오기 파일을 업로드하지 않고 읽을 수 있습니다. 예시 매장이나 공개 출처 링크는 사용자의 개인 저장·방문 기록이 아닙니다. 외부 사이트와 Apple App Store 페이지에는 각 서비스의 정책이 적용됩니다.",
    },
    {
      heading: "브라우저 워크스페이스 및 여행 링크",
      text: "웹 워크스페이스는 일정, 컬렉션, 방문 기록, 여행기를 브라우저 로컬에 저장하며 iOS 앱과 자동 동기화되지 않습니다. 또한 여행 링크 처리를 위해 서드파티 Travelpayouts Drive 스크립트를 사용합니다.",
    },
    {
      heading: "지원 문의 시 주의사항",
      text: "도움이 필요할 때는 전체 위치 기록 대신 민감 정보를 가린 간단한 예시로 설명해 주세요. 비밀번호, 액세스 토큰, 비공개 장소 링크 또는 전체 개인 컬렉션은 포함하지 마세요.",
    },
  ],
};
