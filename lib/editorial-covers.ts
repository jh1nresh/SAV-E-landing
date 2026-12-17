export type EditorialCoverPhoto = {
  kind: "photo";
  src: string;
  alt: string;
  altEn?: string;
  width: number;
  height: number;
  objectPosition?: string;
};

export type EditorialCoverPlate = {
  kind: "plate";
  code: string;
  subtitle: string;
  subtitleEn?: string;
  tone: "coastal" | "reef" | "clay" | "slate" | "botanical" | "sakura";
};

export type EditorialCover = EditorialCoverPhoto | EditorialCoverPlate;

const TRAVEL_COVERS: Record<string, EditorialCover> = {
  "taipei-dec-2026-exhibitions": {
    kind: "photo",
    src: "/trips/news-assets/taipei-dec-exhibitions-hero.webp",
    alt: "12 月台北 6 大話題特展沉浸光影展區",
    altEn: "Immersive light projection gallery in Taipei December 2026 exhibitions",
    width: 1280,
    height: 720,
    objectPosition: "50% 42%",
  },
  "shanghai-bib-gourmand": {
    kind: "photo",
    src: "/metro/images/shanghai/06-shanghai-jiaotong-university/photos/laojishi.webp",
    alt: "上海必比登推薦老吉士蟹粉料理",
    altEn: "Shanghai Bib Gourmand crab roe dish at Lao Jishi",
    width: 1152,
    height: 864,
    objectPosition: "50% 50%",
  },
  "shanghai-streets-disney": {
    kind: "photo",
    src: "/trips/news-assets/wukang-wide.webp",
    alt: "上海梧桐區武康路街景與散步路線",
    altEn: "Plane-tree lined Wukang Road streetscape in Shanghai",
    width: 1280,
    height: 879,
    objectPosition: "50% 50%",
  },
  "taipei-traditional-breakfast": {
    kind: "photo",
    src: "/metro/images/06-shilin/photos/danbing.webp",
    alt: "台北傳統早餐現煎蛋餅與古早味紅茶",
    altEn: "Crispy Taiwanese traditional danbing egg crepe with iced black tea",
    width: 1080,
    height: 608,
    objectPosition: "50% 50%",
  },
  "taipei-dan-bing-by-mrt": {
    kind: "photo",
    src: "/metro/images/06-shilin/photos/danbing.webp",
    alt: "台北捷運現煎手工蛋餅",
    altEn: "Freshly griddled Taiwanese handmade dan bing egg crepe in Taipei",
    width: 1080,
    height: 608,
    objectPosition: "50% 50%",
  },
  "taipei-lu-rou-fan-by-mrt": {
    kind: "photo",
    src: "/metro/images/15-chiang-kai-shek-memorial-hall/photos/jinfeng.webp",
    alt: "台北經典手切滷肉飯",
    altEn: "Classic Taipei hand-cut lu rou fan braised pork rice",
    width: 864,
    height: 1152,
    objectPosition: "50% 48%",
  },
  "taipei-beef-noodle-soup-by-mrt": {
    kind: "photo",
    src: "/metro/images/04-dongmen/photos/beefnoodle.webp",
    alt: "台北捷運紅燒牛肉麵名店",
    altEn: "Taipei braised beef noodle soup near Dongmen MRT Station",
    width: 1080,
    height: 608,
    objectPosition: "50% 50%",
  },
  "taipei-oyster-vermicelli-by-mrt": {
    kind: "photo",
    src: "/metro/images/05-houshanpi/photos/mianxian.webp",
    alt: "台北捷運綜合蚵仔大腸麵線",
    altEn: "Taipei mixed oyster and braised intestine vermicelli (mianxian)",
    width: 1080,
    height: 608,
    objectPosition: "50% 50%",
  },
  "taipei-shaved-ice-and-douhua-by-mrt": {
    kind: "photo",
    src: "/metro/images/04-dongmen/photos/mango.webp",
    alt: "台北永康街芒果雪花冰與傳統豆花",
    altEn: "Taipei Yongkang Street mango snowflake ice and traditional douhua",
    width: 1080,
    height: 608,
    objectPosition: "50% 50%",
  },
  "shanghai-benbang": {
    kind: "photo",
    src: "/metro/images/shanghai/08-shanghai-nanjing-west-road/photos/meilongzhen.webp",
    alt: "上海經典本幫菜館招牌熱菜",
    altEn: "Classic Shanghai Benbang braised dish",
    width: 1152,
    height: 864,
    objectPosition: "50% 50%",
  },
  "shanghai-wukang-walk": {
    kind: "photo",
    src: "/trips/news-assets/wukang-mansion.webp",
    alt: "上海武康大樓紅磚建築與安福路街區",
    altEn: "Historic Wukang Mansion brick facade in Shanghai",
    width: 880,
    height: 570,
    objectPosition: "50% 35%",
  },
  "taipei-zoo-penguin-walk": {
    kind: "plate",
    code: "TPE",
    subtitle: "木柵動物園 · 半日路線",
    subtitleEn: "Taipei Zoo · Half-day walk",
    tone: "botanical",
  },
  "where-to-stay-in-taipei-by-mrt": {
    kind: "plate",
    code: "TPE",
    subtitle: "台北捷運五大住宿圈比較",
    subtitleEn: "Taipei MRT Hotels · 5 Districts",
    tone: "slate",
  },
  "busan-haeundae-capsule-or-beach-train": {
    kind: "plate",
    code: "PUS",
    subtitle: "海雲台 · 尾浦 → 青沙浦",
    subtitleEn: "Haeundae · Mipo → Cheongsapo",
    tone: "coastal",
  },
  "cairns-reef-terminal-stay-dinner": {
    kind: "plate",
    code: "CNS",
    subtitle: "大堡礁碼頭 · 住宿與晚餐",
    subtitleEn: "Reef Terminal · Stay & dinner",
    tone: "reef",
  },
  "fukuoka-airport-to-hakata": {
    kind: "plate",
    code: "FUK",
    subtitle: "福岡機場 → 博多直達動線",
    subtitleEn: "FUK Airport → Hakata transit",
    tone: "clay",
  },
  "paris-eiffel-tower-tickets": {
    kind: "plate",
    code: "PAR",
    subtitle: "艾菲爾鐵塔 · 登頂與樓梯選票",
    subtitleEn: "Eiffel Tower · Ticket tiers",
    tone: "slate",
  },
  "japan-winter-snow-day-tours": {
    kind: "plate",
    code: "JPN",
    subtitle: "富士山冬花火 · 湯澤滑雪 · 白川鄉",
    subtitleEn: "Mt. Fuji · GALA Yuzawa · Shirakawa-go",
    tone: "slate",
  },
  "hokkaido-winter-sapporo-snow-festival-2027": {
    kind: "plate",
    code: "SPK",
    subtitle: "2027 札幌雪祭 · 企鵝散步 · 破冰船",
    subtitleEn: "Sapporo Snow Festival · CNY 2027",
    tone: "coastal",
  },
  "seoul-winter-ski-day-tours": {
    kind: "plate",
    code: "SEL",
    subtitle: "首爾滑雪 · 維瓦第 vs 江村 · 草莓",
    subtitleEn: "Seoul Ski · Vivaldi vs. Elysian",
    tone: "sakura",
  },
  "taiwan-winter-day-tours-no-car": {
    kind: "plate",
    code: "TWN",
    subtitle: "野柳九份 · 日月潭清境 · 阿里山",
    subtitleEn: "Car-free Taiwan winter day tours",
    tone: "botanical",
  },
  "central-south-taiwan-hot-springs": {
    kind: "plate",
    code: "ONS",
    subtitle: "谷關 · 泰安 · 關子嶺泥漿 · 知本",
    subtitleEn: "Central, South & East Taiwan hot springs",
    tone: "clay",
  },
  "tokyo-seoul-nye-cny-2027-hotels": {
    kind: "plate",
    code: "TYO",
    subtitle: "東京新宿 · 首爾明洞弘大 · 2027 住宿",
    subtitleEn: "Tokyo & Seoul NYE / CNY 2027 hotels",
    tone: "slate",
  },
  "europe-city-pass-comparison-2027": {
    kind: "plate",
    code: "EUR",
    subtitle: "巴黎 · 倫敦 · 羅馬城市通票比較",
    subtitleEn: "Paris · London · Rome City Passes",
    tone: "slate",
  },
  "asia-luggage-storage-airport-transfers-guide": {
    kind: "plate",
    code: "ASI",
    subtitle: "台北 · 東京 · 首爾行李寄放與接機",
    subtitleEn: "Taipei · Tokyo · Seoul Bags & Transfers",
    tone: "coastal",
  },
  "busan-cny-2027-hotels-day-tours": {
    kind: "plate",
    code: "PUS",
    subtitle: "2027 春節釜山 · 海雲台廣安里 · 慶州一日遊",
    subtitleEn: "Busan CNY 2027 · Ocean Hotels & Day Tours",
    tone: "coastal",
  },
  "phu-quoc-cny-2027-resorts-day-tours": {
    kind: "plate",
    code: "PQC",
    subtitle: "2027 春節富國島 · 4 島跳島 · 香島纜車",
    subtitleEn: "Phu Quoc CNY 2027 · Resorts & Island Hopping",
    tone: "reef",
  },
  "chiang-mai-cny-2027-day-tours-hotels": {
    kind: "plate",
    code: "CNX",
    subtitle: "2027 春節清邁 · 清萊三廟 · 倫理大象 · 尼曼",
    subtitleEn: "Chiang Mai CNY 2027 · Day Tours & Hotels",
    tone: "botanical",
  },
  "osaka-kyoto-winter-day-tours": {
    kind: "plate",
    code: "KIX",
    subtitle: "天橋立 · 伊根舟屋 · 美山 · 嵐山",
    subtitleEn: "Osaka & Kyoto · Sea of Kyoto tours",
    tone: "sakura",
  },
  "okinawa-winter-whale-watching-tours": {
    kind: "plate",
    code: "OKA",
    subtitle: "沖繩賞鯨 · 美麗海 · 古宇利島",
    subtitleEn: "Okinawa Winter · Whale Watching",
    tone: "reef",
  },
  "tokyo-nearby-onsen-hotels-hakone-kawaguchiko": {
    kind: "plate",
    code: "ONS",
    subtitle: "箱根 · 河口湖 · 草津一泊二食",
    subtitleEn: "Hakone, Kawaguchiko & Kusatsu",
    tone: "clay",
  },
};

const POST_COVERS: Record<string, EditorialCoverPhoto> = {
  "taipei-coffee-festival-top-10": {
    kind: "photo",
    src: "/trips/news-assets/taipei-coffee-festival-hero.webp",
    alt: "台北咖啡節手沖精品咖啡",
    width: 1280,
    height: 720,
    objectPosition: "50% 50%",
  },
  "taipei-traditional-breakfast-top-10": {
    kind: "photo",
    src: "/metro/images/06-shilin/photos/danbing.webp",
    alt: "台北傳統早餐現煎蛋餅",
    width: 1080,
    height: 608,
  },
  "taiwan-beef-noodles-top-10": {
    kind: "photo",
    src: "/metro/images/04-dongmen/photos/beefnoodle.webp",
    alt: "台灣紅燒牛肉麵",
    width: 1080,
    height: 608,
  },
  "taiwan-braised-pork-rice-top-10": {
    kind: "photo",
    src: "/metro/images/15-chiang-kai-shek-memorial-hall/photos/jinfeng.webp",
    alt: "台灣經典滷肉飯",
    width: 864,
    height: 1152,
    objectPosition: "50% 48%",
  },
  "taipei-desserts-top-10": {
    kind: "photo",
    src: "/metro/images/04-dongmen/photos/mango.webp",
    alt: "台北芒果雪花冰甜點",
    width: 1080,
    height: 608,
  },
  "taipei-shuanglian-food-guide": {
    kind: "photo",
    src: "/metro/images/03-shuanglian/photos/atian.webp",
    alt: "雙連站阿田麵與滷蛋",
    width: 1080,
    height: 608,
  },
  "taipei-shuanglian-food-menu-prices": {
    kind: "photo",
    src: "/metro/images/03-shuanglian/photos/yuanzai.webp",
    alt: "雙連站招牌甜湯湯圓",
    width: 1080,
    height: 608,
  },
  "taipei-dongmen-food-guide": {
    kind: "photo",
    src: "/metro/images/04-dongmen/photos/dtf.webp",
    alt: "東門站小籠包與薑絲沾醬",
    width: 1080,
    height: 608,
  },
  "taipei-houshanpi-food-guide": {
    kind: "photo",
    src: "/metro/images/05-houshanpi/photos/mianxian.webp",
    alt: "後山埤站人氣小吃麵線",
    width: 1080,
    height: 608,
  },
  "taipei-shilin-solo-dining": {
    kind: "photo",
    src: "/metro/images/06-shilin/photos/shengjian.webp",
    alt: "士林站現煎生煎包",
    width: 1080,
    height: 608,
  },
  "taipei-gongguan-food-guide": {
    kind: "photo",
    src: "/metro/images/07-gongguan/photos/guabao.webp",
    alt: "公館站招牌割包",
    width: 1080,
    height: 608,
  },
  "taipei-arena-soup-shops": {
    kind: "photo",
    src: "/metro/images/01-xiaojudan/photos/biancheng-photo.webp",
    alt: "小巨蛋站周邊暖胃熱湯小店",
    width: 1024,
    height: 1024,
    objectPosition: "50% 50%",
  },
  "taipei-songshan-raohe-street-food": {
    kind: "photo",
    src: "/metro/images/02-raohe-songshan/photos/anshifu-photo.webp",
    alt: "松山站饒河夜市現烤冰火菠蘿油",
    width: 1080,
    height: 608,
  },
  "taipei-nanjing-fuxing-food-guide": {
    kind: "photo",
    src: "/metro/images/08-nanjing-fuxing/photos/hainan.webp",
    alt: "南京復興站周邊美食",
    width: 880,
    height: 1168,
    objectPosition: "50% 48%",
  },
  "taipei-zhongxiao-fuxing-food-guide": {
    kind: "photo",
    src: "/metro/images/09-zhongxiao-fuxing/photos/goose.webp",
    alt: "忠孝復興站周邊老店小吃",
    width: 880,
    height: 1168,
    objectPosition: "50% 48%",
  },
  "taipei-ximen-food-guide": {
    kind: "photo",
    src: "/metro/images/10-ximen/photos/tiantianli.webp",
    alt: "西門站人氣小吃滷肉飯",
    width: 880,
    height: 1168,
    objectPosition: "50% 48%",
  },
  "taipei-daan-food-guide": {
    kind: "photo",
    src: "/metro/images/11-daan/photos/yonghe.webp",
    alt: "大安站早午餐與老店",
    width: 880,
    height: 1168,
    objectPosition: "50% 48%",
  },
  "taipei-guting-food-guide": {
    kind: "photo",
    src: "/metro/images/12-guting/photos/jinhua.webp",
    alt: "古亭站人氣小吃",
    width: 880,
    height: 1168,
    objectPosition: "50% 48%",
  },
  "taipei-zhongshan-food-guide": {
    kind: "photo",
    src: "/metro/images/13-zhongshan/photos/fuda.webp",
    alt: "中山站周邊排隊餐館",
    width: 864,
    height: 1152,
    objectPosition: "50% 48%",
  },
  "taipei-daqiaotou-food-guide": {
    kind: "photo",
    src: "/metro/images/14-daqiaotou/photos/migao.webp",
    alt: "大橋頭站傳統米糕與小吃",
    width: 864,
    height: 1152,
    objectPosition: "50% 48%",
  },
  "taipei-chiang-kai-shek-memorial-hall-food-guide": {
    kind: "photo",
    src: "/metro/images/15-chiang-kai-shek-memorial-hall/photos/jinfeng.webp",
    alt: "中正紀念堂站金峰魯肉飯",
    width: 864,
    height: 1152,
    objectPosition: "50% 48%",
  },
  "taipei-city-hall-food-guide": {
    kind: "photo",
    src: "/metro/images/16-taipei-city-hall/photos/hutao.webp",
    alt: "市政府站周邊精選餐廳",
    width: 864,
    height: 1152,
    objectPosition: "50% 48%",
  },
  "shanghai-crab-roe-noodles-top-4": {
    kind: "photo",
    src: "/metro/images/shanghai/06-shanghai-jiaotong-university/photos/laojishi.webp",
    alt: "上海蟹黃麵必吃名店",
    width: 1152,
    height: 864,
  },
  "shanghai-crab-roe-noodles-serving-notes": {
    kind: "photo",
    src: "/metro/images/shanghai/07-shanghai-dapuqiao/photos/renheguan.webp",
    alt: "上海蟹粉拌飯與出餐細節",
    width: 1152,
    height: 864,
  },
  "shanghai-xiaolongbao-top-10": {
    kind: "photo",
    src: "/metro/images/shanghai/03-shanghai-jingan-temple/photos/jiajia.webp",
    alt: "上海現包湯包與小籠包",
    width: 1152,
    height: 864,
  },
  "shanghai-photogenic-streets-top-6": {
    kind: "photo",
    src: "/trips/news-assets/wukang-wide.webp",
    alt: "上海梧桐區必拍街道武康路",
    width: 1280,
    height: 879,
  },
  "shanghai-first-visit-top-10-sights": {
    kind: "photo",
    src: "/trips/news-assets/wukang-mansion.webp",
    alt: "上海初訪必逛武康大樓與市區地標",
    width: 880,
    height: 570,
    objectPosition: "50% 35%",
  },
  "shanghai-bib-gourmand-top-10": {
    kind: "photo",
    src: "/metro/images/shanghai/07-shanghai-dapuqiao/photos/renheguan.webp",
    alt: "上海米其林必比登經典菜色",
    width: 1152,
    height: 864,
  },
  "shanghai-benbang-restaurants-top-7": {
    kind: "photo",
    src: "/metro/images/shanghai/08-shanghai-nanjing-west-road/photos/meilongzhen.webp",
    alt: "上海本幫菜經典紅燒料理",
    width: 1152,
    height: 864,
  },
  "shanghai-east-nanjing-road-bund-food-guide": {
    kind: "photo",
    src: "/trips/news-assets/discovery-motion-shanghai.webp",
    alt: "上海南京東路與外灘周邊街景",
    width: 1280,
    height: 720,
  },
  "shanghai-yuyuan-food-guide": {
    kind: "photo",
    src: "/metro/images/shanghai/02-shanghai-yuyuan/photos/nanxiang.webp",
    alt: "上海豫園站南翔小籠與老字號",
    width: 864,
    height: 1152,
    objectPosition: "50% 48%",
  },
  "shanghai-jingan-temple-food-guide": {
    kind: "photo",
    src: "/metro/images/shanghai/03-shanghai-jingan-temple/photos/jiajia.webp",
    alt: "上海靜安寺站周邊湯包小館",
    width: 1152,
    height: 864,
  },
  "shanghai-south-huangpi-road-food-guide": {
    kind: "photo",
    src: "/metro/images/shanghai/04-shanghai-south-huangpi-road/photos/weixiang.webp",
    alt: "上海黃陂南路站老店美食",
    width: 864,
    height: 1152,
    objectPosition: "50% 48%",
  },
  "shanghai-jiaotong-university-food-guide": {
    kind: "photo",
    src: "/metro/images/shanghai/06-shanghai-jiaotong-university/photos/laojishi.webp",
    alt: "上海交通大學站老吉士本幫菜",
    width: 1152,
    height: 864,
  },
  "shanghai-dapuqiao-food-guide": {
    kind: "photo",
    src: "/metro/images/shanghai/07-shanghai-dapuqiao/photos/renheguan.webp",
    alt: "上海打浦橋站人和館蟹粉撈飯",
    width: 1152,
    height: 864,
  },
  "shanghai-west-nanjing-road-food-guide": {
    kind: "photo",
    src: "/metro/images/shanghai/08-shanghai-nanjing-west-road/photos/meilongzhen.webp",
    alt: "上海南京西路站梅龍鎮經典菜",
    width: 1152,
    height: 864,
  },
  "shanghai-lujiazui-food-guide": {
    kind: "photo",
    src: "/metro/images/shanghai/09-shanghai-lujiazui/photos/yuanyuan.webp",
    alt: "上海陸家嘴站周邊精選餐廳",
    width: 1152,
    height: 864,
  },
  "shanghai-xujiahui-food-guide": {
    kind: "photo",
    src: "/metro/images/shanghai/10-shanghai-xujiahui/photos/jingyan.webp",
    alt: "上海徐家匯站周邊精選餐廳",
    width: 1152,
    height: 864,
  },
  "taiwan-bib-gourmand-2026-top-10": {
    kind: "photo",
    src: "/metro/images/20-longshan-temple/photos/xiaowang.jpg",
    alt: "台北必比登推薦小王煮瓜黑金滷肉飯",
    width: 864,
    height: 1152,
    objectPosition: "50% 58%",
  },
  "taipei-weekend-brunch-top-7": {
    kind: "photo",
    src: "/metro/images/11-daan/photos/suispy.webp",
    alt: "台北週末早午餐蛋餅蘿蔔糕與奶茶",
    width: 880,
    height: 1168,
    objectPosition: "50% 62%",
  },
  "jensen-huang-taiwan-night-market-food-part-1": {
    kind: "photo",
    src: "/metro/images/03-shuanglian/photos/oyster.webp",
    alt: "台北經典夜市蚵仔麵線小吃",
    width: 1080,
    height: 608,
  },
};

const POST_PLATES: Record<string, EditorialCoverPlate> = {
  "taipei-sesame-oil-chicken-top-6": {
    kind: "plate",
    code: "TPE",
    subtitle: "暖胃麻油雞 · 6 家名單",
    tone: "clay",
  },
  "taipei-ginger-duck-hot-pot-top-6": {
    kind: "plate",
    code: "TPE",
    subtitle: "炭火薑母鴨 · 6 家名單",
    tone: "botanical",
  },
  "taipei-lamb-hot-pot-top-6": {
    kind: "plate",
    code: "TPE",
    subtitle: "冬日羊肉爐 · 6 家名單",
    tone: "slate",
  },
  "taipei-hot-pot-top-10": {
    kind: "plate",
    code: "TPE",
    subtitle: "人氣鍋物必吃 · 10 家名單",
    tone: "clay",
  },
  "taipei-barbecue-top-8": {
    kind: "plate",
    code: "TPE",
    subtitle: "炭火燒肉清單 · 8 家收藏",
    tone: "slate",
  },
  "shanghai-pan-fried-buns-top-6": {
    kind: "plate",
    code: "SHA",
    subtitle: "上海生煎必吃 · 6 家收藏",
    tone: "clay",
  },
  "shanghai-qibao-half-day-guide": {
    kind: "plate",
    code: "SHA",
    subtitle: "七寶古鎮 · 地鐵半日攻略",
    tone: "coastal",
  },
  "shanghai-peoples-square-food-guide": {
    kind: "plate",
    code: "SHA",
    subtitle: "人民廣場站 · 周邊 5 家",
    tone: "slate",
  },
  "kaohsiung-bts-food-top-10": {
    kind: "plate",
    code: "KHH",
    subtitle: "高雄同款美食 · 10 家名單",
    tone: "coastal",
  },
  "china-hot-pot-top-10": {
    kind: "plate",
    code: "CHN",
    subtitle: "十大必吃鍋物 · 跨城市清單",
    tone: "clay",
  },
};

function cityPlate(region: string, city: string): EditorialCoverPlate {
  if (city === "台北" || city === "Taipei") {
    return { kind: "plate", code: "TPE", subtitle: `${region} · ${city}`, subtitleEn: "Taiwan · Taipei", tone: "sakura" };
  }
  if (city === "上海" || city === "Shanghai") {
    return { kind: "plate", code: "SHA", subtitle: `${region} · ${city}`, subtitleEn: "China · Shanghai", tone: "slate" };
  }
  if (city === "高雄" || city === "Kaohsiung") {
    return { kind: "plate", code: "KHH", subtitle: `${region} · ${city}`, subtitleEn: "Taiwan · Kaohsiung", tone: "coastal" };
  }
  if (region === "台灣" || region === "Taiwan") {
    return { kind: "plate", code: "TWN", subtitle: `${region} · ${city}`, subtitleEn: `Taiwan · ${city}`, tone: "botanical" };
  }
  if (region === "中國" || region === "China") {
    return { kind: "plate", code: "CHN", subtitle: `${region} · ${city}`, subtitleEn: `China · ${city}`, tone: "clay" };
  }
  return { kind: "plate", code: "MAP", subtitle: `${region} · ${city}`, subtitleEn: `${region} · ${city}`, tone: "sakura" };
}

export function getTravelCover(slug: string, region: string, city: string): EditorialCover {
  return TRAVEL_COVERS[slug] ?? cityPlate(region, city);
}

export function getPostCover(post: {
  slug: string;
  region: string;
  city: string;
  images?: { src: string; alt: string; width: number; height: number }[];
}): EditorialCover {
  const mapped = POST_COVERS[post.slug];
  if (mapped) return mapped;
  const first = post.images?.[0];
  if (first) {
    return {
      kind: "photo",
      src: first.src,
      alt: first.alt,
      width: first.width,
      height: first.height,
      objectPosition: "50% 42%",
    };
  }
  return POST_PLATES[post.slug] ?? cityPlate(post.region, post.city);
}
