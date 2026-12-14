/**
 * Single source of truth for the Taipei Metro network (5 Main TRTC lines + Y Circular Line = 119 unique stations).
 * Pure data + graph helpers; zero filesystem, DOM, or coordinate dependencies.
 */

export const TAIPEI_LINES = Object.freeze([
  Object.freeze({ code: 'R', slug: 'red-line', name: '淡水信義線', nameEn: 'Tamsui-Xinyi Line', shortName: '紅線', shortNameEn: 'Red', color: '#e3002c', textColor: '#ffffff' }),
  Object.freeze({ code: 'BL', slug: 'blue-line', name: '板南線', nameEn: 'Bannan Line', shortName: '藍線', shortNameEn: 'Blue', color: '#0070bd', textColor: '#ffffff' }),
  Object.freeze({ code: 'G', slug: 'green-line', name: '松山新店線', nameEn: 'Songshan-Xindian Line', shortName: '綠線', shortNameEn: 'Green', color: '#008659', textColor: '#ffffff' }),
  Object.freeze({ code: 'O', slug: 'orange-line', name: '中和新蘆線', nameEn: 'Zhonghe-Xinlu Line', shortName: '橘線', shortNameEn: 'Orange', color: '#f8b61c', textColor: '#1f1b16' }),
  Object.freeze({ code: 'BR', slug: 'brown-line', name: '文湖線', nameEn: 'Wenhu Line', shortName: '棕線', shortNameEn: 'Brown', color: '#c48c31', textColor: '#1f1b16' }),
  Object.freeze({ code: 'Y', slug: 'circular-line', name: '環狀線', nameEn: 'Circular Line', shortName: '黃線', shortNameEn: 'Yellow', color: '#ffdb00', textColor: '#1f1b16' }),
]);

export const TAIPEI_LINE_CODES = Object.freeze(TAIPEI_LINES.map((line) => line.code));

export const TAIPEI_LINE_SLUGS = Object.freeze(TAIPEI_LINES.map((line) => line.slug));

export const TAIPEI_LINE_BY_CODE = Object.freeze(
  Object.fromEntries(TAIPEI_LINES.map((line) => [line.code, line])),
);

export const TAIPEI_LINE_BY_SLUG = Object.freeze(
  Object.fromEntries(TAIPEI_LINES.map((line) => [line.slug, line])),
);

export function getTaipeiLineBySlug(slug) {
  return typeof slug === 'string' && Object.hasOwn(TAIPEI_LINE_BY_SLUG, slug)
    ? TAIPEI_LINE_BY_SLUG[slug]
    : undefined;
}

export function taipeiLineHubPath(codeOrSlug) {
  if (typeof codeOrSlug !== 'string') return null;
  if (Object.hasOwn(TAIPEI_LINE_BY_CODE, codeOrSlug)) {
    return `/en/metro/lines/${TAIPEI_LINE_BY_CODE[codeOrSlug].slug}`;
  }
  if (Object.hasOwn(TAIPEI_LINE_BY_SLUG, codeOrSlug)) {
    return `/en/metro/lines/${TAIPEI_LINE_BY_SLUG[codeOrSlug].slug}`;
  }
  return null;
}

export function formatTaipeiStationCode(lineCode, order) {
  if (
    !Object.hasOwn(TAIPEI_LINE_BY_CODE, lineCode) ||
    typeof order !== 'number' ||
    !Number.isFinite(order) ||
    order <= 0
  ) {
    return '';
  }
  const base = Math.floor(order);
  const padded = String(base).padStart(2, '0');
  return Number.isInteger(order) ? `${lineCode}${padded}` : `${lineCode}${padded}A`;
}

/**
 * Full 119-station Taipei Metro network:
 * - 109 unique Main-5 TRTC stations (including R01 廣慈／奉天宮)
 * - 10 unique Y 環狀線 stations (plus 4 transfer stations shared with Main-5)
 */
export const TAIPEI_NETWORK_STATIONS = Object.freeze([
  // ── R 淡水信義線 (29 stations, R01–R28 + R22A) ──
  { slug: 'guangci-fengtian-temple', name: '廣慈／奉天宮', aliases: ['廣慈', '奉天宮'], lines: ['R'], lineOrder: { R: 1 }, tier: 2 },
  { slug: 'xiangshan', name: '象山', lines: ['R'], lineOrder: { R: 2 }, tier: 1 },
  { slug: 'taipei-101-world-trade-center', name: '台北101／世貿', aliases: ['台北101', '世貿', '101'], lines: ['R'], lineOrder: { R: 3 }, tier: 1 },
  { slug: 'xinyi-anhe', name: '信義安和', aliases: ['臨江夜市', '通化夜市'], lines: ['R'], lineOrder: { R: 4 }, tier: 1 },
  { slug: 'daan', name: '大安', lines: ['R', 'BR'], lineOrder: { R: 5, BR: 9 }, tier: 1 },
  { slug: 'daan-park', name: '大安森林公園', lines: ['R'], lineOrder: { R: 6 }, tier: 2 },
  { slug: 'dongmen', name: '東門', aliases: ['永康街'], lines: ['R', 'O'], lineOrder: { R: 7, O: 6 }, tier: 1 },
  { slug: 'chiang-kai-shek-memorial-hall', name: '中正紀念堂', aliases: ['南門市場'], lines: ['R', 'G'], lineOrder: { R: 8, G: 10 }, tier: 1 },
  { slug: 'ntu-hospital', name: '台大醫院', aliases: ['臺大醫院'], lines: ['R'], lineOrder: { R: 9 }, tier: 2 },
  { slug: 'taipei-main-station', name: '台北車站', aliases: ['臺北車站', '北車'], lines: ['R', 'BL'], lineOrder: { R: 10, BL: 12 }, tier: 1 },
  { slug: 'zhongshan', name: '中山', aliases: ['赤峰街', '南西'], lines: ['R', 'G'], lineOrder: { R: 11, G: 14 }, tier: 1 },
  { slug: 'shuanglian', name: '雙連', aliases: ['寧夏夜市'], lines: ['R'], lineOrder: { R: 12 }, tier: 1 },
  { slug: 'minquan-west-road', name: '民權西路', lines: ['R', 'O'], lineOrder: { R: 13, O: 11 }, tier: 1 },
  { slug: 'yuanshan', name: '圓山', aliases: ['花博', '大龍夜市'], lines: ['R'], lineOrder: { R: 14 }, tier: 1 },
  { slug: 'jiantan', name: '劍潭', aliases: ['士林夜市'], lines: ['R'], lineOrder: { R: 15 }, tier: 1 },
  { slug: 'shilin', name: '士林', lines: ['R'], lineOrder: { R: 16 }, tier: 1 },
  { slug: 'zhishan', name: '芝山', aliases: ['天母'], lines: ['R'], lineOrder: { R: 17 }, tier: 2 },
  { slug: 'mingde', name: '明德', lines: ['R'], lineOrder: { R: 18 }, tier: 2 },
  { slug: 'shipai', name: '石牌', aliases: ['石牌商城'], lines: ['R'], lineOrder: { R: 19 }, tier: 1 },
  { slug: 'qilian', name: '唭哩岸', lines: ['R'], lineOrder: { R: 20 }, tier: 3 },
  { slug: 'qiyan', name: '奇岩', lines: ['R'], lineOrder: { R: 21 }, tier: 3 },
  { slug: 'beitou', name: '北投', aliases: ['北投市場'], lines: ['R'], lineOrder: { R: 22 }, tier: 1 },
  { slug: 'xinbeitou', name: '新北投', aliases: ['北投溫泉'], lines: ['R'], lineOrder: { R: 22.5 }, tier: 2 },
  { slug: 'fuxinggang', name: '復興崗', lines: ['R'], lineOrder: { R: 23 }, tier: 3 },
  { slug: 'zhongyi', name: '忠義', lines: ['R'], lineOrder: { R: 24 }, tier: 3 },
  { slug: 'guandu', name: '關渡', lines: ['R'], lineOrder: { R: 25 }, tier: 2 },
  { slug: 'zhuwei', name: '竹圍', lines: ['R'], lineOrder: { R: 26 }, tier: 2 },
  { slug: 'hongshulin', name: '紅樹林', lines: ['R'], lineOrder: { R: 27 }, tier: 3 },
  { slug: 'tamsui', name: '淡水', aliases: ['淡水老街'], lines: ['R'], lineOrder: { R: 28 }, tier: 1 },

  // ── BL 板南線 (22 unique non-R stations, BL01–BL23) ──
  { slug: 'dingpu', name: '頂埔', lines: ['BL'], lineOrder: { BL: 1 }, tier: 3 },
  { slug: 'yongning', name: '永寧', lines: ['BL'], lineOrder: { BL: 2 }, tier: 3 },
  { slug: 'tucheng', name: '土城', lines: ['BL'], lineOrder: { BL: 3 }, tier: 2 },
  { slug: 'haishan', name: '海山', lines: ['BL'], lineOrder: { BL: 4 }, tier: 2 },
  { slug: 'far-eastern-hospital', name: '亞東醫院', lines: ['BL'], lineOrder: { BL: 5 }, tier: 2 },
  { slug: 'fuzhong', name: '府中', aliases: ['湳雅夜市', '黃石市場'], lines: ['BL'], lineOrder: { BL: 6 }, tier: 1 },
  { slug: 'banqiao', name: '板橋', aliases: ['新板特區'], lines: ['BL', 'Y'], lineOrder: { BL: 7, Y: 16 }, tier: 1 },
  { slug: 'xinpu', name: '新埔', aliases: ['裕民夜市'], lines: ['BL'], lineOrder: { BL: 8 }, tier: 1 },
  { slug: 'jiangzicui', name: '江子翠', lines: ['BL'], lineOrder: { BL: 9 }, tier: 1 },
  { slug: 'longshan-temple', name: '龍山寺', aliases: ['萬華', '華西街'], lines: ['BL'], lineOrder: { BL: 10 }, tier: 1 },
  { slug: 'ximen', name: '西門', aliases: ['西門町'], lines: ['BL', 'G'], lineOrder: { BL: 11, G: 12 }, tier: 1 },
  { slug: 'shandao-temple', name: '善導寺', aliases: ['華山市場'], lines: ['BL'], lineOrder: { BL: 13 }, tier: 1 },
  { slug: 'zhongxiao-xinsheng', name: '忠孝新生', aliases: ['華山', '光華商場'], lines: ['BL', 'O'], lineOrder: { BL: 14, O: 7 }, tier: 1 },
  { slug: 'zhongxiao-fuxing', name: '忠孝復興', aliases: ['東區'], lines: ['BL', 'BR'], lineOrder: { BL: 15, BR: 10 }, tier: 1 },
  { slug: 'zhongxiao-dunhua', name: '忠孝敦化', aliases: ['東區', '216巷'], lines: ['BL'], lineOrder: { BL: 16 }, tier: 1 },
  { slug: 'sun-yat-sen-memorial-hall', name: '國父紀念館', aliases: ['延吉街'], lines: ['BL'], lineOrder: { BL: 17 }, tier: 1 },
  { slug: 'taipei-city-hall', name: '市政府', aliases: ['信義區', '永吉路30巷'], lines: ['BL'], lineOrder: { BL: 18 }, tier: 1 },
  { slug: 'yongchun', name: '永春', aliases: ['虎林街', '永春市場'], lines: ['BL'], lineOrder: { BL: 19 }, tier: 1 },
  { slug: 'houshanpi', name: '後山埤', aliases: ['五分埔'], lines: ['BL'], lineOrder: { BL: 20 }, tier: 1 },
  { slug: 'kunyang', name: '昆陽', lines: ['BL'], lineOrder: { BL: 21 }, tier: 2 },
  { slug: 'nangang', name: '南港', lines: ['BL'], lineOrder: { BL: 22 }, tier: 1 },
  { slug: 'nangang-exhibition-center', name: '南港展覽館', lines: ['BL', 'BR'], lineOrder: { BL: 23, BR: 24 }, tier: 2 },

  // ── G 松山新店線 (17 unique non-R/BL stations, G01–G19 + G03A) ──
  { slug: 'xindian', name: '新店', aliases: ['碧潭', '光明街'], lines: ['G'], lineOrder: { G: 1 }, tier: 2 },
  { slug: 'xindian-district-office', name: '新店區公所', lines: ['G'], lineOrder: { G: 2 }, tier: 2 },
  { slug: 'qizhang', name: '七張', aliases: ['裕隆城'], lines: ['G'], lineOrder: { G: 3 }, tier: 2 },
  { slug: 'xiaobitan', name: '小碧潭', lines: ['G'], lineOrder: { G: 3.5 }, tier: 3 },
  { slug: 'dapinglin', name: '大坪林', lines: ['G', 'Y'], lineOrder: { G: 4, Y: 7 }, tier: 2 },
  { slug: 'jingmei', name: '景美', aliases: ['景美夜市'], lines: ['G'], lineOrder: { G: 5 }, tier: 1 },
  { slug: 'wanlong', name: '萬隆', lines: ['G'], lineOrder: { G: 6 }, tier: 2 },
  { slug: 'gongguan', name: '公館', aliases: ['台大', '公館夜市'], lines: ['G'], lineOrder: { G: 7 }, tier: 1 },
  { slug: 'taipower-building', name: '台電大樓', aliases: ['臺電大樓', '師大夜市'], lines: ['G'], lineOrder: { G: 8 }, tier: 1 },
  { slug: 'guting', name: '古亭', lines: ['G', 'O'], lineOrder: { G: 9, O: 5 }, tier: 1 },
  { slug: 'xiaonanmen', name: '小南門', lines: ['G'], lineOrder: { G: 11 }, tier: 2 },
  { slug: 'beimen', name: '北門', aliases: ['大稻埕', '迪化街', '永樂市場'], lines: ['G'], lineOrder: { G: 13 }, tier: 1 },
  { slug: 'songjiang-nanjing', name: '松江南京', aliases: ['四平街'], lines: ['G', 'O'], lineOrder: { G: 15, O: 8 }, tier: 1 },
  { slug: 'nanjing-fuxing', name: '南京復興', aliases: ['遼寧夜市'], lines: ['G', 'BR'], lineOrder: { G: 16, BR: 11 }, tier: 1 },
  { slug: 'xiaojudan', name: '小巨蛋', aliases: ['台北小巨蛋', '臺北小巨蛋'], lines: ['G'], lineOrder: { G: 17 }, tier: 1 },
  { slug: 'nanjing-sanmin', name: '南京三民', aliases: ['民生社區'], lines: ['G'], lineOrder: { G: 18 }, tier: 1 },
  { slug: 'raohe-songshan', name: '饒河/松山', aliases: ['松山', '饒河夜市', '饒河街'], lines: ['G'], lineOrder: { G: 19 }, tier: 1 },

  // ── O 中和新蘆線 (21 unique non-R/BL/G stations, O01–O21 + O50–O54) ──
  { slug: 'nanshijiao', name: '南勢角', aliases: ['興南夜市', '華新街'], lines: ['O'], lineOrder: { O: 1 }, tier: 1 },
  { slug: 'jingan', name: '景安', lines: ['O', 'Y'], lineOrder: { O: 2, Y: 11 }, tier: 2 },
  { slug: 'yongan-market', name: '永安市場', aliases: ['四號公園'], lines: ['O'], lineOrder: { O: 3 }, tier: 1 },
  { slug: 'dingxi', name: '頂溪', aliases: ['樂華夜市'], lines: ['O'], lineOrder: { O: 4 }, tier: 1 },
  { slug: 'xingtian-temple', name: '行天宮', aliases: ['錦州街', '松江市場'], lines: ['O'], lineOrder: { O: 9 }, tier: 1 },
  { slug: 'zhongshan-elementary-school', name: '中山國小', aliases: ['晴光市場', '雙城街夜市'], lines: ['O'], lineOrder: { O: 10 }, tier: 1 },
  { slug: 'daqiaotou', name: '大橋頭', aliases: ['延三夜市'], lines: ['O'], lineOrder: { O: 12 }, tier: 1 },
  { slug: 'taipei-bridge', name: '台北橋', aliases: ['臺北橋', '三和夜市'], lines: ['O'], lineOrder: { O: 13 }, tier: 1 },
  { slug: 'cailiao', name: '菜寮', lines: ['O'], lineOrder: { O: 14 }, tier: 2 },
  { slug: 'sanchong', name: '三重', lines: ['O'], lineOrder: { O: 15 }, tier: 2 },
  { slug: 'xianse-temple', name: '先嗇宮', lines: ['O'], lineOrder: { O: 16 }, tier: 3 },
  { slug: 'touqianzhuang', name: '頭前庄', lines: ['O', 'Y'], lineOrder: { O: 17, Y: 18 }, tier: 3 },
  { slug: 'xinzhuang', name: '新莊', aliases: ['新莊廟街夜市'], lines: ['O'], lineOrder: { O: 18 }, tier: 2 },
  { slug: 'fu-jen-university', name: '輔大', aliases: ['輔仁大學'], lines: ['O'], lineOrder: { O: 19 }, tier: 2 },
  { slug: 'danfeng', name: '丹鳳', lines: ['O'], lineOrder: { O: 20 }, tier: 2 },
  { slug: 'huilong', name: '迴龍', lines: ['O'], lineOrder: { O: 21 }, tier: 3 },
  { slug: 'sanchong-elementary-school', name: '三重國小', lines: ['O'], lineOrder: { O: 50 }, tier: 2 },
  { slug: 'sanhe-junior-high-school', name: '三和國中', lines: ['O'], lineOrder: { O: 51 }, tier: 2 },
  { slug: 'st-ignatius-high-school', name: '徐匯中學', lines: ['O'], lineOrder: { O: 52 }, tier: 2 },
  { slug: 'sanmin-senior-high-school', name: '三民高中', aliases: ['蘆洲夜市', '湧蓮寺'], lines: ['O'], lineOrder: { O: 53 }, tier: 2 },
  { slug: 'luzhou', name: '蘆洲', lines: ['O'], lineOrder: { O: 54 }, tier: 2 },

  // ── BR 文湖線 (20 unique non-R/BL/G stations, BR01–BR24) ──
  { slug: 'taipei-zoo', name: '動物園', aliases: ['木柵動物園', '貓空'], lines: ['BR'], lineOrder: { BR: 1 }, tier: 3 },
  { slug: 'muzha', name: '木柵', lines: ['BR'], lineOrder: { BR: 2 }, tier: 3 },
  { slug: 'wanfang-community', name: '萬芳社區', lines: ['BR'], lineOrder: { BR: 3 }, tier: 3 },
  { slug: 'wanfang-hospital', name: '萬芳醫院', lines: ['BR'], lineOrder: { BR: 4 }, tier: 2 },
  { slug: 'xinhai', name: '辛亥', lines: ['BR'], lineOrder: { BR: 5 }, tier: 3 },
  { slug: 'linguang', name: '麟光', lines: ['BR'], lineOrder: { BR: 6 }, tier: 3 },
  { slug: 'liuzhangli', name: '六張犁', lines: ['BR'], lineOrder: { BR: 7 }, tier: 1 },
  { slug: 'technology-building', name: '科技大樓', aliases: ['118巷', '瑞安街'], lines: ['BR'], lineOrder: { BR: 8 }, tier: 1 },
  { slug: 'zhongshan-junior-high-school', name: '中山國中', lines: ['BR'], lineOrder: { BR: 12 }, tier: 2 },
  { slug: 'songshan-airport', name: '松山機場', lines: ['BR'], lineOrder: { BR: 13 }, tier: 3 },
  { slug: 'dazhi', name: '大直', aliases: ['實踐大學', '大直市場'], lines: ['BR'], lineOrder: { BR: 14 }, tier: 1 },
  { slug: 'jiannan-road', name: '劍南路', aliases: ['美麗華'], lines: ['BR'], lineOrder: { BR: 15 }, tier: 2 },
  { slug: 'xihu', name: '西湖', aliases: ['西湖市場', '內科'], lines: ['BR'], lineOrder: { BR: 16 }, tier: 1 },
  { slug: 'gangqian', name: '港墘', aliases: ['737巷', '內湖737'], lines: ['BR'], lineOrder: { BR: 17 }, tier: 1 },
  { slug: 'wende', name: '文德', lines: ['BR'], lineOrder: { BR: 18 }, tier: 3 },
  { slug: 'neihu', name: '內湖', aliases: ['湖光市場'], lines: ['BR'], lineOrder: { BR: 19 }, tier: 2 },
  { slug: 'dahu-park', name: '大湖公園', lines: ['BR'], lineOrder: { BR: 20 }, tier: 3 },
  { slug: 'huzhou', name: '葫洲', lines: ['BR'], lineOrder: { BR: 21 }, tier: 2 },
  { slug: 'donghu', name: '東湖', lines: ['BR'], lineOrder: { BR: 22 }, tier: 2 },
  { slug: 'nangang-software-park', name: '南港軟體園區', lines: ['BR'], lineOrder: { BR: 23 }, tier: 3 },

  // ── Y 環狀線 (10 unique non-Main-5 stations, Y07–Y20) ──
  { slug: 'shisizhang', name: '十四張', lines: ['Y'], lineOrder: { Y: 8 }, tier: 3 },
  { slug: 'xiulang-bridge', name: '秀朗橋', lines: ['Y'], lineOrder: { Y: 9 }, tier: 3 },
  { slug: 'jingping', name: '景平', lines: ['Y'], lineOrder: { Y: 10 }, tier: 3 },
  { slug: 'zhonghe', name: '中和', lines: ['Y'], lineOrder: { Y: 12 }, tier: 2 },
  { slug: 'qiaohe', name: '橋和', lines: ['Y'], lineOrder: { Y: 13 }, tier: 3 },
  { slug: 'zhongyuan', name: '中原', lines: ['Y'], lineOrder: { Y: 14 }, tier: 3 },
  { slug: 'banxin', name: '板新', lines: ['Y'], lineOrder: { Y: 15 }, tier: 3 },
  { slug: 'xinpu-minsheng', name: '新埔民生', lines: ['Y'], lineOrder: { Y: 17 }, tier: 2 },
  { slug: 'xingfu', name: '幸福', aliases: ['幸福路'], lines: ['Y'], lineOrder: { Y: 19 }, tier: 2 },
  { slug: 'new-taipei-industrial-park', name: '新北產業園區', lines: ['Y'], lineOrder: { Y: 20 }, tier: 3 },
].map((station) => Object.freeze({
  ...station,
  ...(station.aliases ? { aliases: Object.freeze([...station.aliases]) } : {}),
  lines: Object.freeze([...station.lines]),
  lineOrder: Object.freeze({ ...station.lineOrder }),
})));

export const TAIPEI_STATION_BY_SLUG = Object.freeze(
  Object.fromEntries(TAIPEI_NETWORK_STATIONS.map((station) => [station.slug, station])),
);

const STATION_INDEX = new Map(TAIPEI_NETWORK_STATIONS.map((station, index) => [station.slug, index]));

/**
 * Exact track adjacency per line (handling branches: R22↔R22A, G03↔G03A, O12↔O50).
 * Map<lineCode, Map<slug, string[]>>
 */
function buildLineAdjacency() {
  const perLine = new Map();
  const addEdge = (adj, a, b) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    if (!adj.get(a).includes(b)) adj.get(a).push(b);
    if (!adj.get(b).includes(a)) adj.get(b).push(a);
  };

  for (const { code } of TAIPEI_LINES) {
    const adj = new Map();
    const stations = TAIPEI_NETWORK_STATIONS
      .filter((s) => Object.hasOwn(s.lineOrder, code))
      .sort((a, b) => a.lineOrder[code] - b.lineOrder[code]);

    for (const s of stations) adj.set(s.slug, []);

    if (code === 'R') {
      const main = stations.filter((s) => s.slug !== 'xinbeitou');
      for (let i = 0; i + 1 < main.length; i++) addEdge(adj, main[i].slug, main[i + 1].slug);
      addEdge(adj, 'beitou', 'xinbeitou');
    } else if (code === 'G') {
      const main = stations.filter((s) => s.slug !== 'xiaobitan');
      for (let i = 0; i + 1 < main.length; i++) addEdge(adj, main[i].slug, main[i + 1].slug);
      addEdge(adj, 'qizhang', 'xiaobitan');
    } else if (code === 'O') {
      const main = stations.filter((s) => s.lineOrder.O < 50);
      const luzhou = stations.filter((s) => s.lineOrder.O >= 50);
      for (let i = 0; i + 1 < main.length; i++) addEdge(adj, main[i].slug, main[i + 1].slug);
      if (luzhou.length > 0) {
        addEdge(adj, 'daqiaotou', luzhou[0].slug);
        for (let i = 0; i + 1 < luzhou.length; i++) addEdge(adj, luzhou[i].slug, luzhou[i + 1].slug);
      }
    } else {
      for (let i = 0; i + 1 < stations.length; i++) addEdge(adj, stations[i].slug, stations[i + 1].slug);
    }

    perLine.set(code, adj);
  }
  return perLine;
}

const LINE_ADJACENCY = buildLineAdjacency();

/** Whole-network adjacency: Map<slug, Array<{ slug: string, line: string }>> */
function buildNetworkAdjacency() {
  const net = new Map();
  for (const station of TAIPEI_NETWORK_STATIONS) net.set(station.slug, []);
  for (const [line, adj] of LINE_ADJACENCY.entries()) {
    for (const [from, neighbors] of adj.entries()) {
      const list = net.get(from);
      for (const to of neighbors) list.push({ slug: to, line });
    }
  }
  return net;
}

const NETWORK_ADJACENCY = buildNetworkAdjacency();

export function getNetworkStation(slug) {
  return Object.hasOwn(TAIPEI_STATION_BY_SLUG, slug) ? TAIPEI_STATION_BY_SLUG[slug] : undefined;
}

export function getStationLines(slug) {
  const station = getNetworkStation(slug);
  return station ? [...station.lines] : [];
}

export function getLineStations(lineCode) {
  if (!Object.hasOwn(TAIPEI_LINE_BY_CODE, lineCode)) return [];
  return TAIPEI_NETWORK_STATIONS
    .filter((station) => Object.hasOwn(station.lineOrder, lineCode))
    .sort((a, b) => a.lineOrder[lineCode] - b.lineOrder[lineCode]);
}

const BFS_LINE_CACHE = new Map();
const BFS_NETWORK_CACHE = new Map();

function bfsOnLine(startSlug, lineCode) {
  const cacheKey = `${lineCode}:${startSlug}`;
  const cached = BFS_LINE_CACHE.get(cacheKey);
  if (cached) return cached;
  const adj = LINE_ADJACENCY.get(lineCode);
  if (!adj || !adj.has(startSlug)) return new Map();
  const dist = new Map([[startSlug, 0]]);
  const queue = [startSlug];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist.get(cur);
    for (const next of adj.get(cur) ?? []) {
      if (!dist.has(next)) {
        dist.set(next, d + 1);
        queue.push(next);
      }
    }
  }
  BFS_LINE_CACHE.set(cacheKey, dist);
  return dist;
}

function bfsWholeNetwork(startSlug) {
  const cached = BFS_NETWORK_CACHE.get(startSlug);
  if (cached) return cached;
  if (!NETWORK_ADJACENCY.has(startSlug)) return new Map();
  const info = new Map([[startSlug, { stops: 0, firstLine: null }]]);
  const queue = [startSlug];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const { stops, firstLine } = info.get(cur);
    for (const edge of NETWORK_ADJACENCY.get(cur) ?? []) {
      if (!info.has(edge.slug)) {
        info.set(edge.slug, { stops: stops + 1, firstLine: firstLine ?? edge.line });
        queue.push(edge.slug);
      }
    }
  }
  BFS_NETWORK_CACHE.set(startSlug, info);
  return info;
}

function toSlugSet(liveSlugs) {
  return liveSlugs instanceof Set ? liveSlugs : new Set(liveSlugs ?? []);
}

/**
 * Return up to `limit` related live Taipei station slugs ordered deterministically by
 * MRT adjacency (same-line neighbors & nearby transfers first, then shortest network stops).
 * Zero map coordinates required.
 */
export function getRelatedStationSlugs(slug, liveSlugs, limit = 6) {
  const live = toSlugSet(liveSlugs);
  const origin = getNetworkStation(slug);
  if (!origin || !Number.isFinite(limit) || limit <= 0) return [];

  const sameLineBest = new Map();
  for (const line of origin.lines) {
    const dists = bfsOnLine(slug, line);
    for (const [candidate, stops] of dists.entries()) {
      if (candidate === slug || !live.has(candidate)) continue;
      const prev = sameLineBest.get(candidate);
      if (prev == null || stops < prev) sameLineBest.set(candidate, stops);
    }
  }

  const netInfo = bfsWholeNetwork(slug);
  const candidates = [];
  for (const candidate of live) {
    if (candidate === slug) continue;
    const net = netInfo.get(candidate);
    if (!net) continue;
    const station = getNetworkStation(candidate);
    const sameStops = sameLineBest.get(candidate);
    const sameLine = sameStops != null;
    candidates.push({
      slug: candidate,
      sameLine,
      stops: sameLine ? sameStops : net.stops,
      netStops: net.stops,
      isTransfer: (station?.lines.length ?? 0) > 1,
      tier: station?.tier ?? 3,
      index: STATION_INDEX.get(candidate) ?? 999,
    });
  }

  candidates.sort((a, b) => {
    // Immediate 1-stop neighbors (always same line) come first, then same-line up to 3 stops,
    // then shortest network stop distance (favoring same line on ties), then transfer hubs.
    const aDirect = a.sameLine && a.stops <= 3 ? 0 : 1;
    const bDirect = b.sameLine && b.stops <= 3 ? 0 : 1;
    if (aDirect !== bDirect) return aDirect - bDirect;
    if (a.netStops !== b.netStops) return a.netStops - b.netStops;
    if (a.sameLine !== b.sameLine) return a.sameLine ? -1 : 1;
    if (a.isTransfer !== b.isTransfer) return a.isTransfer ? -1 : 1;
    if (a.tier !== b.tier) return a.tier - b.tier;
    return a.index - b.index;
  });

  return candidates.slice(0, limit).map((c) => c.slug);
}

/**
 * For any station (especially uncovered stations in search), return up to `limit`
 * closest live stations along the same line(s) with stop distance (`{ slug, name, line, stops }`).
 * Falls back to whole-network BFS only if fewer than `limit` live stations exist on shared line(s).
 */
export function getNearestCoveredStations(slug, liveSlugs, limit = 2) {
  const live = toSlugSet(liveSlugs);
  const origin = getNetworkStation(slug);
  if (!origin || !Number.isFinite(limit) || limit <= 0) return [];

  const sameLineBest = new Map();
  for (const line of origin.lines) {
    const dists = bfsOnLine(slug, line);
    for (const [candidate, stops] of dists.entries()) {
      if (candidate === slug || !live.has(candidate)) continue;
      const prev = sameLineBest.get(candidate);
      if (!prev || stops < prev.stops) {
        sameLineBest.set(candidate, { slug: candidate, line, stops });
      }
    }
  }

  const format = ({ slug: targetSlug, line, stops }) => ({
    slug: targetSlug,
    name: getNetworkStation(targetSlug)?.name ?? targetSlug,
    line,
    stops,
  });

  const sameLineSorted = [...sameLineBest.values()]
    .sort((a, b) =>
      a.stops - b.stops ||
      TAIPEI_LINE_CODES.indexOf(a.line) - TAIPEI_LINE_CODES.indexOf(b.line) ||
      (STATION_INDEX.get(a.slug) ?? 999) - (STATION_INDEX.get(b.slug) ?? 999),
    )
    .slice(0, limit)
    .map(format);

  if (sameLineSorted.length >= limit) return sameLineSorted;

  const picked = new Set(sameLineSorted.map((item) => item.slug));
  const netInfo = bfsWholeNetwork(slug);
  const fallback = [];
  for (const [candidate, info] of netInfo.entries()) {
    if (candidate === slug || picked.has(candidate) || !live.has(candidate)) continue;
    fallback.push({
      slug: candidate,
      line: info.firstLine ?? origin.lines[0],
      stops: info.stops,
    });
  }
  fallback.sort((a, b) =>
    a.stops - b.stops ||
    (STATION_INDEX.get(a.slug) ?? 999) - (STATION_INDEX.get(b.slug) ?? 999),
  );

  return [...sameLineSorted, ...fallback.slice(0, limit - sameLineSorted.length).map(format)];
}
