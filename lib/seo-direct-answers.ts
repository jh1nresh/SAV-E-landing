export type DirectAnswerSurface = "metro" | "travel" | "post";
export type DirectAnswerLocale = "zh-Hant" | "zh-Hans" | "en" | "ja" | "ko";

export type DirectAnswerEntry = {
  readonly surface: DirectAnswerSurface;
  readonly slug: string;
  readonly locale: DirectAnswerLocale;
  readonly heading: string;
  readonly answer: string;
};

/**
 * GSC-backed exact-match H2 question headings + concise two-sentence direct answers.
 * Every store name, exit number, walking time, price, and policy is strictly verified
 * against the corresponding repo station JSON, travel JSON, or post dataset.
 */
export const SEO_DIRECT_ANSWERS: readonly DirectAnswerEntry[] = [
  {
    surface: "metro",
    slug: "luzhou",
    locale: "zh-Hant",
    heading: "蘆洲長榮路餐廳推薦哪幾家？",
    answer:
      "蘆洲長榮路沿線必訪從捷運蘆洲站 1 號出口步行約 12 分鐘可達的「豐雞號（蘆洲店）」（港式招牌油雞飯、滷牛肉撈麵）與「和正農作（蘆洲長榮店）」（歐式手作麵包與吐司）。若想延伸到鄰近光榮路與長樂路聚餐，1、2 號出口步行約 10 至 12 分鐘還有「甘釜京韓日燒肉料理專門店」、「幽默廚房」早午餐及「Grasso胖肚子小餐館」窯烤披薩，實際售價依各店現場菜單為準。",
  },
  {
    surface: "metro",
    slug: "st-ignatius-high-school",
    locale: "zh-Hant",
    heading: "徐匯廣場有什麼好吃的？附近推薦餐廳整理",
    answer:
      "徐匯廣場與捷運徐匯中學站 1 號出口步行約 4 分鐘內，首推「瀨戶老阿伯甜不辣專賣店（蘆洲總店）」的脆皮紅糟肉圓與手作甜不辣（參考價 $60–$100），以及「香草與塩」的炙燒秘制牛丼飯（$150）與明太子起司烤餅（$110）。想找正餐或咖啡廳可步行約 6 分鐘前往永安北路巷內的「黑邦廚房」（泰式椰香海鮮燉飯與義式料理）、「合之屋」（限量豚骨拉麵與天婦羅炸壽司），或 2 號出口旁的「老屋咖啡」享用早午餐與手沖咖啡。",
  },
  {
    surface: "metro",
    slug: "nanshijiao",
    locale: "zh-Hant",
    heading: "南勢角捷運站 4 號出口有哪些必吃美食？",
    answer:
      "從南勢角捷運站 4 號出口步行約 6 至 10 分鐘，白天首推華新街的「阿薇緬甸小吃店」（魚湯麵與金山麵 $95、炸黃豆餅 $15）、「786 李園清真小吃」（印度烤餅配 $40–$60 印度奶茶）、「祥鈺港式茶樓」（點心與腸粉 $60–$95），以及南山路巷內的「豆司苑」（不受控起司肉蛋吐司 $100）。晚餐到宵夜時段可步行約 8 分鐘到景新街巷內吃「南勢角陽春麵」，主打麻醬意麵、陽春麵（$40–$80）與黑白切滷味，營業至凌晨 1 點（週日、一公休）。",
  },
  {
    surface: "metro",
    slug: "songshan-airport",
    locale: "ja",
    heading: "台北松山空港の国際線レストラン・フードコート（保安検査前・後）おすすめは？",
    answer:
      "保安検査前にターミナル内で食事をするなら、MRT松山機場駅1番出口から徒歩約3分の国際線・第一ターミナル2階にある「品川蘭 松山機場店」（牛肉麺 NT$250〜450、11:00–20:00）が便利です。保安検査後の飲食エリアは選択肢が限られるため、フライト前に時間に余裕がある場合は3番出口から徒歩約9分の敦化北路にある「貓下去敦北俱樂部」や「十二籃粥火鍋 敦北店」で食事を済ませてから向かうのがおすすめです。",
  },
  {
    surface: "travel",
    slug: "shanghai-bib-gourmand",
    locale: "en",
    heading: "What are the best Michelin Bib Gourmand restaurants in Shanghai (2027)?",
    answer:
      "Top Shanghai Michelin Bib Gourmand picks in this guide include Da Hu Chun (Middle Sichuan Rd) for Qingshui pan-fried pork buns, Lai Lai Xiao Long (Tianjin Rd) for crab-roe xiaolongbao, and Jinxian Road classics Lan Xin Restaurant and Chun Restaurant for red-braised pork belly and crispy river shrimp, alongside Hao Sheng Restaurant and Godly Vegetarian. All six cluster along Metro Lines 1, 2, 8, and 10 and operate on walk-in or counter ordering with no Mainland +86 phone number required—arrive between 08:30–10:00 for buns and dumplings or by 10:50 / 16:45 for first-seating Benbang lanes.",
  },
  {
    surface: "travel",
    slug: "busan-haeundae-capsule-or-beach-train",
    locale: "zh-Hant",
    heading: "海雲台藍線公園尾浦站怎麼搭？海岸列車需要預約嗎？",
    answer:
      "前往尾浦站可搭釜山地鐵 2 號線至中洞站 7 號出口步行約 15 分鐘，或從海雲台站搭計程車約 5 分鐘抵達，最順的玩法是去程從尾浦搭天空膠囊（外側靠海軌道、約 30 分鐘）到青沙浦，回程再搭海岸列車（約 10 分鐘）返抵尾浦。天空膠囊採預約時段制且週末與日落場次建議提前 2 至 4 週預訂；海岸列車按乘客計價且可沿途上下車並一路開到松亭（適用 Visit Busan Pass），熱門時段仍建議提前於官網或 Klook／KKday 比對套票與班表。",
  },
  {
    surface: "travel",
    slug: "kaohsiung-mundo-pixar",
    locale: "zh-Hant",
    heading: "高雄皮克斯展門票怎麼買？需要實名制與預約時段嗎？",
    answer:
      "高雄皮克斯世界巡迴展（展至 2027/4/18，每週二及除夕休館，搭輕軌 C8 高雄展覽館站直達）建議先在 Klook 線上購票，平日全票 NT$890、假日 NT$930，比現場購票（950／990 元）省 NT$60。一般票不採實名制（僅優待票與敬老愛心票須查驗證件），但全面採「預約日期與時段」單次核銷 QR Code 入場且付款後無法更改場次，請提早 15 分鐘報到。",
  },
  {
    surface: "post",
    slug: "taipei-lamb-hot-pot-top-6",
    locale: "zh-Hant",
    heading: "台北羊肉爐推薦哪幾家？紅燒與清燉名店怎麼選？",
    answer:
      "台北羊肉爐 6 大必吃名單依湯頭最容易挑：偏愛濃郁紅燒選吉林路 286 號「下港吔」，喜歡清爽蔬菜清燉湯底走去對側吉林路 327 號「林家」，想吃合江街 93 巷 10 號的「車庫」則建議務必事先預約。同份實測名單還收錄北寧路 30 號「莫宰羊」、長安東路一段 58 號「阿財」與萬大路 316 號「義村」，下方表格已整理完整地址與對應捷運站方便就近聚餐。",
  },
  {
    surface: "post",
    slug: "taipei-sesame-oil-chicken-top-6",
    locale: "zh-Hant",
    heading: "台北麻油雞推薦哪一家？正宗風味與湯頭怎麼比較？",
    answer:
      "台北人氣麻油雞可依用餐路線與價位挑選：南機場「阿男麻油雞」（中華路二段 311 巷 34 號，雞塊湯 150 元、雞腿湯 180 元，週一公休）與林森北路「阿圖麻油雞」（雞湯加麵線 180 元）適合百元預算，逛寧夏夜市則可選寧夏路 44 號「環記麻油雞」（230 元）。其餘 3 家收錄名單包含長安東路「麗姐麻油雞」（麻油雞 230 元、乾麵線 60 元）、民生東路「全記麻油雞」（160 元）與遼寧街「阿柱麻油雞」（舊菜單雞腿湯 200 元，現價請以現場為準）。",
  },
] as const;

const DIRECT_ANSWER_INDEX = new Map<string, DirectAnswerEntry>(
  SEO_DIRECT_ANSWERS.map((entry) => [`${entry.surface}:${entry.locale}:${entry.slug}`, entry]),
);

export function getDirectAnswer(
  surface: DirectAnswerSurface,
  slug: string,
  locale: DirectAnswerLocale,
): DirectAnswerEntry | null {
  return DIRECT_ANSWER_INDEX.get(`${surface}:${locale}:${slug}`) ?? null;
}
