import type { SiteLang } from "../site";
import type { MultiLangProps } from "../SiteChrome";

export type LangMap = Record<SiteLang, string>;

export const FEEDBACK: Record<string, LangMap> = {
  submitting: {
    "zh-Hant": "正在寄出邀請連結…",
    "zh-Hans": "正在发送邀请链接…",
    en: "Sending your invite…",
    ja: "招待リンクを送信しています…",
    ko: "초대 링크를 보내는 중…",
  },
  confirmed: {
    "zh-Hant": "已寄出 iOS TestFlight 試用邀請與 App Store 預購信，你也可以直接點下方連結。",
    "zh-Hans": "已发送 iOS TestFlight 试用邀请与 App Store 预订邮件，你也可以直接点击下方链接。",
    en: "Your iOS TestFlight invite email is on the way. You can also open TestFlight or pre-order below.",
    ja: "iOS TestFlight の招待メールを送信しました。下のリンクからも今すぐ試用・予約できます。",
    ko: "iOS TestFlight 초대 이메일을 보냈습니다. 아래 링크에서도 바로 체험하거나 사전 예약할 수 있습니다.",
  },
  confirmation_pending: {
    "zh-Hant": "已收到報名。暫時無法確認寄信結果，你可以稍後重試。",
    "zh-Hans": "已收到报名。暂时无法确认发信结果，请稍后重试。",
    en: "We received your signup. We could not confirm the email status. You can try again later.",
    ja: "登録を受け付けました。メール送信状況を確認できませんでしたので、しばらくしてから再度お試しください。",
    ko: "신청이 접수되었습니다. 이메일 발송 상태를 확인하지 못했으니 잠시 후 다시 시도해 주세요.",
  },
  confirmation_unknown: {
    "zh-Hant": "已收到報名。如果沒收到邀請信，請聯絡 Savvy。",
    "zh-Hans": "已收到报名。如果没收到邀请邮件，请联系 Savvy。",
    en: "We received your signup. Contact Savvy if you did not receive an invite email.",
    ja: "登録を受け付けました。招待メールが届かない場合は Savvy までご連絡ください。",
    ko: "신청이 접수되었습니다. 초대 이메일을 받지 못하셨다면 Savvy로 문의해 주세요.",
  },
  preview: {
    "zh-Hant": "已完成本機測試，沒有寄出 Email。",
    "zh-Hans": "已完成本地测试，没有发送 Email。",
    en: "Local test complete. No email was sent.",
    ja: "ローカルテストが完了しました。メールは送信されていません。",
    ko: "로컬 테스트가 완료되었습니다. 이메일은 발송되지 않았습니다.",
  },
  invalid: {
    "zh-Hant": "請確認 Email 格式後再送出。",
    "zh-Hans": "请检查 Email 格式后再提交。",
    en: "Check your email address and try again.",
    ja: "メールアドレスの形式を確認してもう一度お試しください。",
    ko: "이메일 주소를 확인한 뒤 다시 시도해 주세요.",
  },
  slow_down: {
    "zh-Hant": "提交次數過多，請稍候一分鐘再試。",
    "zh-Hans": "提交次数过多，请稍候一分钟再试。",
    en: "Too many attempts. Please try again in a minute.",
    ja: "送信回数が多すぎます。1分ほど待ってから再度お試しください。",
    ko: "요청이 너무 많습니다. 1분 후 다시 시도해 주세요.",
  },
  unavailable: {
    "zh-Hant": "暫時無法完成報名，請稍後再試。",
    "zh-Hans": "暂时无法完成报名，请稍后再试。",
    en: "We could not complete the signup. Please try again later.",
    ja: "現在登録を完了できませんでした。しばらくしてから再度お試しください。",
    ko: "지금은 신청을 완료할 수 없습니다. 잠시 후 다시 시도해 주세요.",
  },
};

export interface DemoClue {
  id: string;
  tabLabel: LangMap;
  platform: string;
  handle: string;
  urlPreview: string;
  photo: string;
  photoWidth: number;
  photoHeight: number;
  photoAlt: LangMap;
  stampCode: string;
  shopName: MultiLangProps;
  transitLine: MultiLangProps;
  quote: MultiLangProps;
  address: string;
  dishNote: MultiLangProps;
}

export const DEMO_CLUES: ReadonlyArray<DemoClue> = [
  {
    id: "threads-beefnoodle",
    tabLabel: {
      "zh-Hant": "Threads · 永康牛肉麵",
      "zh-Hans": "Threads · 永康牛肉面",
      en: "Threads · Yongkang Beef Noodle",
      ja: "Threads · 永康牛肉麺",
      ko: "Threads · 융캉 우육면",
    },
    platform: "Threads",
    handle: "@taipei.noodle",
    urlPreview: "threads.net/@taipei.noodle/post/yongkang",
    photo: "/assets/venues/yong-kang.webp",
    photoWidth: 960,
    photoHeight: 720,
    photoAlt: {
      "zh-Hant": "台北東門永康牛肉麵老店門面實景照片",
      "zh-Hans": "台北东门永康牛肉面老店门面实景照片",
      en: "Real storefront of Yongkang Beef Noodle near Dongmen, Taipei",
      ja: "台北・東門 永康牛肉麺の店舗外観の実写写真",
      ko: "타이베이 둥먼 융캉 우육면 실제 매장 외관 사진",
    },
    stampCode: "TPE",
    shopName: {
      zh: "永康牛肉麵",
      zhHans: "永康牛肉面",
      en: "Yongkang Beef Noodle",
      ja: "永康牛肉麺",
      ko: "융캉 우육면",
    },
    transitLine: {
      zh: "台北 · 東門站 5 號出口步行 4 分鐘",
      zhHans: "台北 · 东门站 5 号出口步行 4 分钟",
      en: "Taipei · Dongmen Stn Exit 5, 4 min walk",
      ja: "台北・東門駅 5番出口から徒歩4分",
      ko: "타이베이 · 둥먼역 5번 출구 도보 4분",
    },
    quote: {
      zh: "「紅燒半筋半肉湯頭厚實，下午兩點來不用排隊，辣牛油記得加一匙。」",
      zhHans: "「红烧半筋半肉汤头厚实，下午两点来不用排队，辣牛油记得加一勺。」",
      en: "\"Rich braised tendon and beef broth. Go at 2 PM to skip the queue and add chili beef tallow.\"",
      ja: "「コクのある紅焼スープと半筋半肉が絶品。14時頃なら並ばず入れます。」",
      ko: "「진한 홍샤오 국물과 부드러운 반근반육. 오후 2시에 가면 웨이팅 없이 바로 먹어요.」",
    },
    address: "台北市大安區金山南路二段 31 巷 17 號",
    dishNote: {
      zh: "必點筆記：紅燒半筋半肉麵、粉蒸排骨 · 離峰 14:00 免排隊",
      zhHans: "必点笔记：红烧半筋半肉面、粉蒸排骨 · 错峰 14:00 免排队",
      en: "Saved note: Braised beef & tendon noodles, steamed pork ribs · Best at 2 PM",
      ja: "保存メモ：紅焼の半筋半肉麺・粉蒸排骨・14時頃なら並ばず入店",
      ko: "저장 메모: 홍샤오 반근반육 우육면·갈비찜 · 오후 2시 방문 추천",
    },
  },
  {
    id: "ig-breakfast",
    tabLabel: {
      "zh-Hant": "IG · 阜杭豆漿",
      "zh-Hans": "IG · 阜杭豆浆",
      en: "IG · Fuhang Soy Milk",
      ja: "IG · 阜杭豆漿",
      ko: "IG · 푸항 또우장",
    },
    platform: "Instagram",
    handle: "@morning.tpe",
    urlPreview: "instagram.com/p/morning_tpe_soymilk",
    photo: "/assets/venues/fu-hang-soy-milk.webp",
    photoWidth: 960,
    photoHeight: 640,
    photoAlt: {
      "zh-Hant": "台北華山市場阜杭豆漿熱豆漿與油條實拍照片",
      "zh-Hans": "台北华山市场阜杭豆浆热豆浆与油条实拍照片",
      en: "Real bowl of warm soy milk and crispy youtiao at Fuhang Soy Milk in Taipei",
      ja: "台北・阜杭豆漿の温かい豆漿と油條の実写写真",
      ko: "타이베이 푸항 또우장의 따뜻한 두유와 요우티아오 실사 사진",
    },
    stampCode: "TPE",
    shopName: {
      zh: "阜杭豆漿",
      zhHans: "阜杭豆浆",
      en: "Fuhang Soy Milk",
      ja: "阜杭豆漿",
      ko: "푸항 또우장",
    },
    transitLine: {
      zh: "台北 · 善導寺站 5 號出口步行 1 分鐘",
      zhHans: "台北 · 善导寺站 5 号出口步行 1 分钟",
      en: "Taipei · Shandao Temple Exit 5, 1 min walk",
      ja: "台北・善導寺駅 5番出口から徒歩1分",
      ko: "타이베이 · 산다오쓰역 5번 출구 도보 1분",
    },
    quote: {
      zh: "「現烤厚燒餅夾油條配熱鹹豆漿，平日八點排隊約十五分鐘，二樓出餐很快。」",
      zhHans: "「现烤厚烧饼夹油条配热咸豆浆，工作日八点排队约十五分钟，二楼出餐很快。」",
      en: "\"Fresh clay-oven flatbread with crispy cruller and savory soy milk. Weekday 8 AM line moves fast.\"",
      ja: "「焼き立ての厚餅夾油條と鹹豆漿。平日8時でも回転が速く15分ほどで買えます。」",
      ko: "「갓 구운 허우샤오빙과 따뜻한 셴또우장. 평일 오전 8시에도 회전이 빨라 금방 받아요.」",
    },
    address: "台北市中正區忠孝東路一段 108 號 2 樓",
    dishNote: {
      zh: "必點筆記：厚餅夾蛋油條、熱鹹豆漿 · 華山市場 2 樓出餐快",
      zhHans: "必点笔记：厚饼夹蛋油条、热咸豆浆 · 华山市场 2 楼出餐快",
      en: "Saved note: Clay-oven flatbread with egg & cruller, savory soy milk · Huashan Market 2F",
      ja: "保存メモ：厚餅夾蛋油條・鹹豆漿・華山市場2階で回転が速い",
      ko: "저장 메모: 허우샤오빙·따뜻한 셴또우장 · 화산시장 2층 회전 빠름",
    },
  },
  {
    id: "xhs-anfu",
    tabLabel: {
      "zh-Hant": "小紅書 · 武康路安福路",
      "zh-Hans": "小红书 · 武康路安福路",
      en: "RedNote · Wukang & Anfu Rd",
      ja: "小紅書 · 武康路・安福路",
      ko: "샤오홍슈 · 우캉루·안푸루",
    },
    platform: "小紅書",
    handle: "@sh.walknote",
    urlPreview: "xiaohongshu.com/explore/wukang_anfu_walk",
    photo: "/trips/news-assets/wukang-wide.webp",
    photoWidth: 1280,
    photoHeight: 879,
    photoAlt: {
      "zh-Hant": "上海武康路與安福路梧桐樹街景實拍照片",
      "zh-Hans": "上海武康路与安福路梧桐树街景实拍照片",
      en: "Plane-tree lined street along Wukang Road and Anfu Road in Shanghai",
      ja: "上海・武康路から安福路へ続く並木道の実写写真",
      ko: "상하이 우캉루와 안푸루 플라타너스 가로수길 실사 사진",
    },
    stampCode: "SHA",
    shopName: {
      zh: "武康路・安福路街區",
      zhHans: "武康路・安福路街区",
      en: "Wukang & Anfu Road Walk",
      ja: "武康路・安福路エリア",
      ko: "우캉루 · 안푸루 동네 산책",
    },
    transitLine: {
      zh: "上海 · 交通大學站 7 號出口步行 6 分鐘",
      zhHans: "上海 · 交通大学站 7 号出口步行 6 分钟",
      en: "Shanghai · Jiaotong Univ. Exit 7, 6 min walk",
      ja: "上海・交通大学駅 7番出口から徒歩6分",
      ko: "상하이 · 자오퉁대학역 7번 출구 도보 6분",
    },
    quote: {
      zh: "「從武康大樓沿著梧桐樹散步到安福路，一路順路收三間獨立咖啡與老洋房麵包店。」",
      zhHans: "「从武康大楼沿着梧桐树散步到安福路，一路顺路收三家独立咖啡与老洋房面包店。」",
      en: "\"Walk from Wukang Mansion under the plane trees to Anfu Road, hitting three cafes and a bakery.\"",
      ja: "「武康大楼からプラタナス並木を歩いて安福路へ。独立系カフェとベーカリーを巡る散歩ルート。」",
      ko: "「우캉맨션에서 플라타너스 길을 따라 안푸루까지 걸으며 카페와 베이커리를 둘러보세요.」",
    },
    address: "上海市徐匯區淮海中路 1850 號（武康大樓）",
    dishNote: {
      zh: "散步筆記：武康大樓出發沿梧桐樹走到安福路，順路 3 間咖啡與麵包店",
      zhHans: "漫步笔记：武康大楼出发沿梧桐树走到安福路，顺路 3 家咖啡与面包店",
      en: "Saved note: Start at Wukang Mansion, walk under plane trees to Anfu Rd (3 cafes + bakery)",
      ja: "保存メモ：武康大楼からプラタナス並木を歩き安福路へ（カフェ3軒＆ベーカリー）",
      ko: "저장 메모: 우캉맨션 출발 → 안푸루 가로수길 산책 (독립 카페 3곳 + 베이커리)",
    },
  },
];


export interface EditorialDestination {
  id: string;
  href: string;
  enHref?: string;
  photo: string;
  width: number;
  height: number;
  alt: LangMap;
  count: MultiLangProps;
  route: MultiLangProps;
  title: MultiLangProps;
}

export const EDITORIAL_DESTINATIONS: ReadonlyArray<EditorialDestination> = [
  {
    id: "explore-73",
    href: "/explore",
    photo: "/assets/venues/raohe-pepper-bun.webp",
    width: 960,
    height: 636,
    alt: {
      "zh-Hant": "台北饒河街夜市福州世祖胡椒餅攤位實景照片",
      "zh-Hans": "台北饶河街夜市福州世祖胡椒饼摊位实景照片",
      en: "Real street stall of Fuzhou Pepper Bun at Raohe Night Market in Taipei",
      ja: "台北・饒河街夜市の福州世祖胡椒餅の屋台実写写真",
      ko: "타이베이 라오허제 야시장 푸저우 후추빵 노점 실사 사진",
    },
    count: {
      zh: "73 城 · 5,127 間",
      zhHans: "73 城 · 5,127 家",
      en: "73 cities · 5,127 spots",
      ja: "73都市 · 5,127店",
      ko: "73개 도시 · 5,127곳",
    },
    route: {
      zh: "台北 · 東京 · 上海 · 首爾 · 零業配創作者核對",
      zhHans: "台北 · 东京 · 上海 · 首尔 · 零广告创作者核对",
      en: "Taipei · Tokyo · Shanghai · Seoul · Creator-verified",
      ja: "台北 · 東京 · 上海 · ソウル · 広告なし実地確認",
      ko: "타이베이 · 도쿄 · 상하이 · 서울 · 실사 검증",
    },
    title: {
      zh: "探索無業配創作者地圖",
      zhHans: "探索无广创作者地图",
      en: "Creator food map",
      ja: "広告なしグルメマップ",
      ko: "광고 없는 크리에이터 지도",
    },
  },
  {
    id: "taipei-metro",
    href: "/metro",
    photo: "/assets/venues/ay-chung-ximen.webp",
    width: 960,
    height: 720,
    alt: {
      "zh-Hant": "台北西門町阿宗麵線街頭門面與排隊人潮實景照片",
      "zh-Hans": "台北西门町阿宗面线街头门面与排队人潮实景照片",
      en: "Real storefront and street diners at Ah Chung Flour-Rice Noodle in Taipei",
      ja: "台北・西門町の阿宗麺線の店舗と賑わいの実写写真",
      ko: "타이베이 시먼딩 아종면선 실제 매장 앞 거리 풍경 사진",
    },
    count: {
      zh: "109 站",
      zhHans: "109 站",
      en: "109 stations",
      ja: "109駅",
      ko: "109개 역",
    },
    route: {
      zh: "東門永康街 · 雙連 · 中山赤峰街 · 大安",
      zhHans: "东门永康街 · 双连 · 中山赤峰街 · 大安",
      en: "Dongmen · Shuanglian · Zhongshan · Da'an",
      ja: "東門・永康街 · 双連 · 中山・赤峰街 · 大安",
      ko: "둥먼 융캉제 · 솽롄 · 중산 츠펑제 · 다안",
    },
    title: {
      zh: "台北捷運美食地圖",
      zhHans: "台北捷运美食地图",
      en: "Taipei MRT food map",
      ja: "台北MRTグルメマップ",
      ko: "타이베이 MRT 맛집 지도",
    },
  },
  {
    id: "shanghai-metro",
    href: "/shanghai",
    photo: "/trips/news-assets/wukang-mansion.webp",
    width: 880,
    height: 570,
    alt: {
      "zh-Hant": "上海武康大樓街角與歷史洋房實拍風景",
      "zh-Hans": "上海武康大楼街角与历史洋房实拍风景",
      en: "Wukang Mansion corner in Shanghai historic district",
      ja: "上海・武康大楼の歴史的な街並みの実写写真",
      ko: "상하이 우캉맨션 거리 풍경 실사 사진",
    },
    count: {
      zh: "8 站",
      zhHans: "8 站",
      en: "8 stations",
      ja: "8駅",
      ko: "8개 역",
    },
    route: {
      zh: "靜安寺 · 武康路安福路 · 南京西路 · 新天地",
      zhHans: "静安寺 · 武康路安福路 · 南京西路 · 新天地",
      en: "Jing'an · Wukang Rd · West Nanjing · Xintiandi",
      ja: "静安寺 · 武康路・安福路 · 南京西路 · 新天地",
      ko: "징안쓰 · 우캉루 · 난징시루 · 신톈디",
    },
    title: {
      zh: "上海地鐵美食地圖",
      zhHans: "上海地铁美食地图",
      en: "Shanghai metro food map",
      ja: "上海地下鉄グルメマップ",
      ko: "상하이 지하철 맛집 지도",
    },
  },
  {
    id: "travel-guides",
    href: "/zh-tw/travel",
    enHref: "/en/travel",
    photo: "/trips/news-assets/discovery-live-tokyo.webp",
    width: 1280,
    height: 720,
    alt: {
      "zh-Hant": "黃昏東京鐵塔與城市街區天際線實拍風景",
      "zh-Hans": "黄昏东京铁塔与城市街区天际线实拍风景",
      en: "Tokyo Tower at dusk overlooking walkable city neighborhoods",
      ja: "夕暮れの東京タワーと街並みの実写風景",
      ko: "해 질 녘 도쿄 타워와 도심 풍경 실사 사진",
    },
    count: {
      zh: "26+ 篇路線",
      zhHans: "26+ 篇路线",
      en: "26+ routes",
      ja: "26+ ルート",
      ko: "26+ 코스",
    },
    route: {
      zh: "台北 · 上海 · 東京 · 京都 · 1–3 天步行指南",
      zhHans: "台北 · 上海 · 东京 · 京都 · 1–3 天步行指南",
      en: "Taipei · Shanghai · Tokyo · Kyoto · 1–3 day walks",
      ja: "台北 · 上海 · 東京 · 京都 · 1–3日散策ガイド",
      ko: "타이베이 · 상하이 · 도쿄 · 교토 · 1–3일 도보 코스",
    },
    title: {
      zh: "城市散步旅行攻略",
      zhHans: "城市漫步旅行攻略",
      en: "City walking travel guides",
      ja: "都市の街歩きガイド",
      ko: "도시 산책 여행 가이드",
    },
  },
];

export const ARIA_TEXT = {
  demoTabs: {
    "zh-Hant": "選擇社群貼文範例",
    "zh-Hans": "选择社交帖子示例",
    en: "Choose a sample social post",
    ja: "SNS投稿のサンプルを選択",
    ko: "샘플 SNS 게시물 선택",
  },
  craftTabs: {
    "zh-Hant": "切換 Savvy iOS 核心畫面",
    "zh-Hans": "切换 Savvy iOS 核心画面",
    en: "Switch Savvy iOS app screens",
    ja: "Savvy iOS の主要画面を切替",
    ko: "Savvy iOS 주요 화면 전환",
  },
  emailPlaceholder: {
    "zh-Hant": "輸入你的 Email（例：you@example.com）",
    "zh-Hans": "输入你的 Email（例：you@example.com）",
    en: "you@example.com",
    ja: "you@example.com",
    ko: "you@example.com",
  },
  qrAlt: {
    "zh-Hant": "掃描 QR Code 在 iPhone 開啟 Savvy App Store 預購頁面",
    "zh-Hans": "扫描 QR Code 在 iPhone 打开 Savvy App Store 预订页面",
    en: "Scan QR code to open Savvy on the iPhone App Store",
    ja: "QRコードをスキャンして iPhone で Savvy の App Store ページを開く",
    ko: "QR 코드를 스캔해 iPhone에서 Savvy App Store 페이지 열기",
  },
} as const;
