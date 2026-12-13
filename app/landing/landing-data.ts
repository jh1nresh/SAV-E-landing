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
  pinX: number;
  pinY: number;
  neighborPins: ReadonlyArray<{ x: number; y: number; label: string }>;
  shopName: MultiLangProps;
  transitLine: MultiLangProps;
  quote: MultiLangProps;
  driverAddress: string;
  driverInstruction: MultiLangProps;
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
    photo: "/metro/images/04-dongmen/photos/beefnoodle.webp",
    photoWidth: 1080,
    photoHeight: 608,
    photoAlt: {
      "zh-Hant": "台北東門永康街紅燒牛肉麵實拍照片",
      "zh-Hans": "台北东门永康街红烧牛肉面实拍照片",
      en: "Real bowl of braised beef noodle soup near Dongmen, Taipei",
      ja: "台北・東門 永康街の紅焼牛肉麺の実写写真",
      ko: "타이베이 둥먼 융캉제 홍샤오 우육면 실사 사진",
    },
    stampCode: "TPE",
    pinX: 54,
    pinY: 46,
    neighborPins: [
      { x: 24, y: 30, label: "東門站 5 號出口" },
      { x: 76, y: 68, label: "天津蔥抓餅" },
    ],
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
    driverAddress: "台北市大安區金山南路二段 31 巷 17 號",
    driverInstruction: {
      zh: "司機您好，請載我到永康街「永康牛肉麵」（靠近東門站 5 號出口）。",
      zhHans: "司机您好，请载我到永康街「永康牛肉面」（靠近东门站 5 号出口）。",
      en: "Show driver: 台北市大安區金山南路二段 31 巷 17 號 (Yongkang Beef Noodle, near Dongmen Exit 5).",
      ja: "運転手へ提示：台北市大安區金山南路二段 31 巷 17 號（東門駅5番出口付近・永康牛肉麺）",
      ko: "기사님께 제시: 台北市大安區金山南路二段 31 巷 17 號 (둥먼역 5번 출구 근처 융캉 우육면)",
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
    photo: "/metro/images/06-shilin/photos/danbing.webp",
    photoWidth: 1080,
    photoHeight: 608,
    photoAlt: {
      "zh-Hant": "台北傳統手作蛋餅與燒餅豆漿早餐實拍照片",
      "zh-Hans": "台北传统手作蛋饼与烧饼豆浆早餐实拍照片",
      en: "Fresh Taiwanese breakfast flatbread and soy milk in Taipei",
      ja: "台北の伝統的な朝ごはん（蛋餅と豆漿）の実写写真",
      ko: "타이베이 전통 수제 단빙과 아침 식사 실사 사진",
    },
    stampCode: "TPE",
    pinX: 46,
    pinY: 42,
    neighborPins: [
      { x: 26, y: 66, label: "善導寺站 5 號出口" },
      { x: 74, y: 32, label: "華山市場 2F" },
    ],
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
    driverAddress: "台北市中正區忠孝東路一段 108 號 2 樓",
    driverInstruction: {
      zh: "司機您好，請載我到華山市場二樓「阜杭豆漿」（善導寺站 5 號出口旁）。",
      zhHans: "司机您好，请载我到华山市场二楼「阜杭豆浆」（善导寺站 5 号出口旁）。",
      en: "Show driver: 台北市中正區忠孝東路一段 108 號 2 樓 (Huashan Market 2F, Shandao Temple Exit 5).",
      ja: "運転手へ提示：台北市中正區忠孝東路一段 108 號 2 樓（華山市場2階・善導寺駅5番出口すぐ）",
      ko: "기사님께 제시: 台北市中正區忠孝東路一段 108 號 2 樓 (화산시장 2층 푸항 또우장)",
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
    pinX: 52,
    pinY: 48,
    neighborPins: [
      { x: 24, y: 66, label: "交通大學站 7 號口" },
      { x: 76, y: 28, label: "安福路咖啡段" },
    ],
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
    driverAddress: "上海市徐匯區淮海中路 1850 號（武康大樓）",
    driverInstruction: {
      zh: "師傅您好，請送我到徐匯區淮海中路 1850 號「武康大樓」路口下車。",
      zhHans: "师傅您好，请送我到徐汇区淮海中路 1850 号「武康大楼」路口下车。",
      en: "Show driver: 上海市徐汇区淮海中路 1850 号（武康大楼）(Wukang Mansion, Huaihai Middle Rd).",
      ja: "運転手へ提示：上海市徐汇区淮海中路 1850 号（武康大楼）",
      ko: "기사님께 제시: 上海市徐汇区淮海中路 1850 号 (우캉맨션 앞 하차)",
    },
  },
];

export interface CraftScreen {
  id: string;
  tabLabel: LangMap;
  src: string;
  alt: LangMap;
  title: MultiLangProps;
  desc: MultiLangProps;
  points: ReadonlyArray<MultiLangProps>;
}

export const CRAFT_SCREENS: ReadonlyArray<CraftScreen> = [
  {
    id: "wall",
    tabLabel: {
      "zh-Hant": "收藏照片牆",
      "zh-Hans": "收藏照片墙",
      en: "Photo wall",
      ja: "写真ウォール",
      ko: "포토월",
    },
    src: "/trips/assets/app/v9-saved-wall.webp",
    alt: {
      "zh-Hant": "Savvy iOS 收藏照片牆實機畫面",
      "zh-Hans": "Savvy iOS 收藏照片墙实机画面",
      en: "Savvy iOS saved places photo wall screen",
      ja: "Savvy iOS 保存スポット写真ウォールの実機画面",
      ko: "Savvy iOS 저장 장소 포토월 실제 화면",
    },
    title: {
      zh: "AI 幫你整理完就退場，只留乾淨的照片牆",
      zhHans: "AI 帮你整理完就退场，只留干净的照片墙",
      en: "AI extracts the spot, then gets out of your way",
      ja: "AIが店舗を整理したら主役は写真ウォールへ",
      ko: "AI가 가게를 정리하고 나면 깔끔한 포토월만 남습니다",
    },
    desc: {
      zh: "貼上 IG、小紅書或 Threads 連結，確認確切分店就收進純白介面裡。右上小標一眼區分打勾「去過」與書籤「想去」。",
      zhHans: "粘贴 IG、小红书或 Threads 链接，确认确切分店就收进纯白界面里。右上小标一眼区分打勾「去过」与书签「想去」。",
      en: "Paste a link from IG, RedNote, or Threads, confirm the exact branch, and let monochrome chrome step back so real storefront photos lead.",
      ja: "IG・小紅書・Threads のリンクから支店を確認して保存。モノクロの静かな UI の上で、実写写真だけで未訪問と訪問済みが見分けられます。",
      ko: "IG, 샤오홍슈, Threads 링크에서 정확한 지점을 확인해 저장하세요. 차분한 모노크롬 UI 위에 실제 매장 사진이 또렷하게 돋보입니다.",
    },
    points: [
      {
        zh: "AI 擷取店名、分店與原貼文摘要，免費版即可使用",
        zhHans: "AI 提取店名、分店与原帖子摘要，免费版即可使用",
        en: "AI extracts shop name, branch, and post context free on every plan",
        ja: "店名・支店・元投稿の要点を AI が自動抽出（無料プラン対応）",
        ko: "가게명, 지점, 원문 요약을 AI가 자동 추출하며 무료 플랜에서도 제공",
      },
      {
        zh: "不塞推薦廣告或買榜分數，你的清單只留你真的想去的店",
        zhHans: "不塞推荐广告或刷分榜单，你的清单只留你真的想去的店",
        en: "Zero sponsored pins or paid scores cluttering your saved wall",
        ja: "広告やPRランキングを混ぜず、行きたい店だけを静かに整理",
        ko: "협찬 핀이나 광고 점수 없이 내가 가고 싶은 곳만 깔끔하게 보관",
      },
    ],
  },
  {
    id: "map",
    tabLabel: {
      "zh-Hant": "實景地圖",
      "zh-Hans": "实景地图",
      en: "Photo map",
      ja: "実写マップ",
      ko: "사진 지도",
    },
    src: "/trips/assets/app/v9-map-pins.webp",
    alt: {
      "zh-Hant": "Savvy iOS 街道地圖與圓形照片圖釘畫面",
      "zh-Hans": "Savvy iOS 街道地图与圆形照片图钉画面",
      en: "Savvy iOS street map with circular photo pins of saved places",
      ja: "Savvy iOS 丸型写真ピン付きストリートマップの実機画面",
      ko: "Savvy iOS 원형 사진 핀이 표시된 지도 실제 화면",
    },
    title: {
      zh: "圓形照片圖釘，走在街上立刻認出轉角好店",
      zhHans: "圆形照片图钉，走在街上立刻认出转角好店",
      en: "Spot nearby saves instantly with circular photo pins",
      ja: "丸型写真ピンで、歩いている近くの保存店をすぐ発見",
      ko: "원형 사진 핀으로 걷다가 근처 저장 맛집 바로 발견",
    },
    desc: {
      zh: "不再面對一堆長得一樣的彩色大頭針。走在東門、中山或上海靜安寺，打開地圖直接看店景照片決定下一餐。",
      zhHans: "不再面对一堆长得一样的彩色大头针。走在东门、中山或上海静安寺，打开地图直接看店景照片决定下一餐。",
      en: "Skip identical generic map pins. Walk through Dongmen, Zhongshan, or Shanghai and recognize your saved corners immediately by photo.",
      ja: "同じ形のピンが並ぶ地図とは別世界。街を歩きながら、写真ピンを見るだけで次の立ち寄り先が決まります。",
      ko: "똑같은 기본 핀 대신 실제 매장 사진 핀으로 표시됩니다. 동네를 걷다가 주변에 저장해 둔 가게를 바로 찾아보세요.",
    },
    points: [
      {
        zh: "依所在區域與步行距離檢視，臨時找吃不用翻截圖",
        zhHans: "按所在区域与步行距离查看，临时找吃不用翻截图",
        en: "See what is around the corner without digging through screenshots",
        ja: "現在地周辺の距離感がつかみやすく、スクショ探しから解放",
        ko: "주변 거리감으로 스크린샷 뒤지지 않고 바로 다음 식사 결정",
      },
      {
        zh: "抵達現場單次按下「我到了」蓋章，零背景定位追蹤",
        zhHans: "抵达现场单次点击「我到了」盖章，零后台定位追踪",
        en: "One-shot arrival stamp on tap with zero background GPS tracking",
        ja: "押した瞬間だけ一度確認する到着スタンプ、バックグラウンド追跡ゼロ",
        ko: "누른 순간 한 번만 확인하는 도착 스탬프, 백그라운드 위치 추적 없음",
      },
    ],
  },
  {
    id: "detail",
    tabLabel: {
      "zh-Hant": "原文與給司機看",
      "zh-Hans": "原文与给司机看",
      en: "Post & driver card",
      ja: "元投稿と住所カード",
      ko: "원문 및 기사님 카드",
    },
    src: "/trips/assets/app/v9-place-detail.webp",
    alt: {
      "zh-Hant": "Savvy iOS 店家詳情、社群原文與給司機看實機畫面",
      "zh-Hans": "Savvy iOS 店铺详情、社交原文与给司机看实机画面",
      en: "Savvy iOS place detail showing original social post and driver card button",
      ja: "Savvy iOS 店舗詳細・元投稿・運転手用住所カードの実機画面",
      ko: "Savvy iOS 가게 상세, 원문 링크, 기사님께 보여주기 실제 화면",
    },
    title: {
      zh: "留住當初為什麼想吃，搭車一秒給司機看",
      zhHans: "留住当初为什么想吃，打车一秒给司机看",
      en: "Keep why you saved it and show taxi drivers clearly",
      ja: "保存した理由を残し、タクシーでは拡大住所を提示",
      ko: "왜 저장했는지 기억하고 택시에서 바로 주소 보여주기",
    },
    desc: {
      zh: "每間店都綁定原始創作者與必點筆記，點菜不再忘記招牌；搭計程車直接點「給司機看」滿版放大當地地址。",
      zhHans: "每家店都绑定原创作者与必点笔记，点菜不再忘记招牌；打车直接点「给司机看」满版放大当地地址。",
      en: "Every place keeps the original post and dish notes so you know what to order, plus a full-screen local address card for taxi drivers.",
      ja: "元投稿とおすすめメニューを店舗カードに紐づけ。タクシーに乗るときは「運転手に見せる」で現地住所を大きく表示できます。",
      ko: "원문 게시물과 추천 메뉴를 그대로 보관해 주문할 때 헷갈리지 않고, 택시에서는 확대 주소 카드를 바로 보여줄 수 있습니다.",
    },
    points: [
      {
        zh: "一鍵切換「想去」與「去過」，原貼文連結永久保留",
        zhHans: "一键切换「想去」与「去过」，原帖子链接永久保留",
        en: "Flip between saved and visited while keeping creator links intact",
        ja: "未訪問・訪問済みをワンタップ切替、元投稿リンクもずっと保持",
        ko: "원탭으로 방문 상태 전환, 원본 크리에이터 링크 영구 보관",
      },
      {
        zh: "內建滿版當地地址卡與一鍵路線導航",
        zhHans: "内置满版当地地址卡与一键路线导航",
        en: "Built-in full-screen driver address card and one-tap directions",
        ja: "拡大住所カードとワンタップ経路案内を標準装備",
        ko: "전체화면 기사님용 주소 카드와 원탭 길찾기 기본 탑재",
      },
    ],
  },
  {
    id: "walk",
    tabLabel: {
      "zh-Hant": "順路行程與散步",
      "zh-Hans": "顺路行程与散步",
      en: "Routes & memory walk",
      ja: "順路と街歩き記録",
      ko: "동선 및 산책 기록",
    },
    src: "/trips/assets/app/v9-trip-planner.webp",
    alt: {
      "zh-Hant": "Savvy iOS 台北 2 天順路行程自動排序實機畫面",
      "zh-Hans": "Savvy iOS 台北 2 天顺路行程自动排序实机画面",
      en: "Savvy iOS 2-day walkable trip route planner grouped by neighborhood",
      ja: "Savvy iOS エリア別に自動整理された2日間ルートの実機画面",
      ko: "Savvy iOS 지역 동선별로 자동 정렬된 2일 일정 실제 화면",
    },
    title: {
      zh: "把收藏排成順路 1 到 3 天，去過就收進散步郵票",
      zhHans: "把收藏排成顺路 1 到 3 天，去过就收进散步邮票",
      en: "Turn saves into walkable days and stamped memories",
      ja: "保存店を1〜3日の順路へ、訪問記録は切手フレームに",
      ko: "저장한 가게를 1~3일 도보 동선과 산책 스탬프로",
    },
    desc: {
      zh: "出發前依生活圈自動排成順路動線並標出步行距離；抵達蓋章後，每個造訪都會收入「你的散步」郵票齒孔相框時間軸。",
      zhHans: "出发前按生活圈自动排成顺路动线并标出步行距离；抵达盖章后，每次造访都会收入「你的散步」邮票齿孔相框时间轴。",
      en: "Group saves by neighborhood into walkable days before heading out, then watch stamped visits fill your scalloped Memory Walk timeline.",
      ja: "出発前にエリアと徒歩距離から効率ルートを自動作成。到着スタンプを押したお店は切手フレームの街歩き記録に並びます。",
      ko: "출발 전 동네와 도보 거리에 맞춰 코스를 정리하고, 스탬프를 찍은 방문은 우표 프레임 산책 타임라인으로 쌓입니다.",
    },
    points: [
      {
        zh: "自動計算各站距離，免再用手動試算表拉行程",
        zhHans: "自动计算各站距离，免再用手动表格拉行程",
        en: "Calculates stop-to-stop walking distance without spreadsheets",
        ja: "各スポット間の距離を自動計算し、旅のしおり作りを短縮",
        ko: "장소 간 이동 거리를 자동 계산해 엑셀 일정표 없이 빠르게 계획",
      },
      {
        zh: "一鍵分享行程給旅伴，邊走邊蓋章完成城市記憶",
        zhHans: "一键分享行程给旅伴，边走边盖章完成城市记忆",
        en: "Share walkable days with friends and stamp each stop as you go",
        ja: "同行者へワンタップ共有、歩きながらスタンプで街歩きを完成",
        ko: "동행자와 원탭 공유, 걸으며 스탬프로 완성하는 도시 기억",
      },
    ],
  },
];

export interface EditorialDestination {
  id: string;
  href: string;
  photo: string;
  width: number;
  height: number;
  alt: LangMap;
  meta: MultiLangProps;
  title: MultiLangProps;
  desc: MultiLangProps;
  featured?: boolean;
}

export const EDITORIAL_DESTINATIONS: ReadonlyArray<EditorialDestination> = [
  {
    id: "explore-73",
    href: "/explore",
    featured: true,
    photo: "/trips/news-assets/taipei-coffee-festival-hero.webp",
    width: 1280,
    height: 720,
    alt: {
      "zh-Hant": "城市獨立咖啡館與創作者實地探店實拍照片",
      "zh-Hans": "城市独立咖啡馆与创作者实地探店实拍照片",
      en: "Independent coffee shop and creator-verified dining scene",
      ja: "独立系カフェとクリエイター実地訪問の実写写真",
      ko: "독립 카페와 크리에이터 실사 탐방 사진",
    },
    meta: {
      zh: "73 城 · 5,127 間實地核對店家",
      zhHans: "73 城 · 5,127 家实地核对店铺",
      en: "73 cities · 5,127 verified creator picks",
      ja: "73都市 · 5,127店舗の実地確認リスト",
      ko: "73개 도시 · 5,127곳 실사 검증 맛집",
    },
    title: {
      zh: "探索 73 城無業配創作者地圖",
      zhHans: "探索 73 城无广创作者地图",
      en: "Explore 73-city creator map",
      ja: "73都市の広告なしグルメマップ",
      ko: "73개 도시 광고 없는 크리에이터 지도",
    },
    desc: {
      zh: "每家店都標明真實創作者與原貼文出處，零業配、不混入買榜評分，打開瀏覽器就能直接篩選城市與品類。",
      zhHans: "每家店都标明真实创作者与原帖子出处，零广告、不混入刷分榜单，打开浏览器就能直接筛选城市与品类。",
      en: "Every spot cites the creator who actually visited, with zero paid placements. Filter cities and neighborhoods right in the browser.",
      ja: "すべての店舗に訪問したクリエイターと元投稿を明記。PRなしで今すぐブラウザから都市・ジャンル別に探せます。",
      ko: "모든 가게에 실제 방문 크리에이터와 원문을 연결했습니다. 협찬 없이 웹에서 도시와 카테고리별로 바로 탐색하세요.",
    },
  },
  {
    id: "taipei-metro",
    href: "/metro",
    photo: "/metro/images/04-dongmen/photos/dtf.webp",
    width: 1080,
    height: 608,
    alt: {
      "zh-Hant": "台北東門捷運站周邊老字號小籠包與街區美食實拍",
      "zh-Hans": "台北东门捷运站周边老字号小笼包与街区美食实拍",
      en: "Real storefront and soup dumplings near Dongmen MRT station in Taipei",
      ja: "台北・東門駅周辺の定番グルメの実写写真",
      ko: "타이베이 둥먼역 인근 대표 맛집 실사 사진",
    },
    meta: {
      zh: "109 站 · 依出口步行距離整理",
      zhHans: "109 站 · 按出口步行距离整理",
      en: "109 stations · Organized by MRT exit",
      ja: "109駅 · 出口別の徒歩距離で整理",
      ko: "109개 역 · 출구별 도보 거리 정리",
    },
    title: {
      zh: "台北捷運美食地圖",
      zhHans: "台北捷运美食地图",
      en: "Taipei MRT food map",
      ja: "台北MRTグルメマップ",
      ko: "타이베이 MRT 맛집 지도",
    },
    desc: {
      zh: "從東門永康街、雙連市場到中山赤峰街，照捷運出口挑出不踩雷的下一餐。",
      zhHans: "从东门永康街、双连市场到中山赤峰街，照捷运出口挑出不踩雷的下一餐。",
      en: "From Dongmen and Shuanglian to Chifeng Street, pick your next meal right outside the MRT exit.",
      ja: "東門・永康街から双連、中山・赤峰街まで、駅の出口から歩いて行ける名店を厳選。",
      ko: "둥먼 융캉제부터 솽롄, 중산 츠펑제까지 지하철 출구 바로 앞 맛집을 정리했습니다.",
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
    meta: {
      zh: "8 站 · 本幫菜與老洋房散步",
      zhHans: "8 站 · 本帮菜与老洋房散步",
      en: "8 stations · Shanghainese food & walks",
      ja: "8駅 · 上海料理と洋館エリア散策",
      ko: "8개 역 · 상하이 로컬 맛집과 산책",
    },
    title: {
      zh: "上海地鐵美食地圖",
      zhHans: "上海地铁美食地图",
      en: "Shanghai metro food map",
      ja: "上海地下鉄グルメマップ",
      ko: "상하이 지하철 맛집 지도",
    },
    desc: {
      zh: "靜安寺、南京西路、武康路到新天地，把本幫小館與咖啡散步串成順路路線。",
      zhHans: "静安寺、南京西路、武康路到新天地，把本帮小馆与咖啡散步串成顺路路线。",
      en: "Jing'an Temple, West Nanjing Road, Wukang Road, and Xintiandi linked into walkable food loops.",
      ja: "静安寺・南京西路・武康路・新天地を巡る、地元料理とカフェ散歩のガイド。",
      ko: "징안쓰, 난징시루, 우캉루, 신톈디의 로컬 식당과 카페 산책 코스를 한눈에.",
    },
  },
];

export const ARIA_TEXT = {
  heroStage: {
    "zh-Hant": "Savvy iOS Build 253 三支實機畫面：實景地圖、收藏照片牆與你的散步",
    "zh-Hans": "Savvy iOS Build 253 三台实机画面：实景地图、收藏照片墙与你的散步",
    en: "Savvy iOS app screens showing photo map pins, saved photo wall, and memory walk",
    ja: "Savvy iOS の3つの実機画面：実写マップ、写真ウォール、街歩き記録",
    ko: "Savvy iOS 실제 화면 3종: 사진 지도, 저장 포토월, 산책 기록",
  },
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
