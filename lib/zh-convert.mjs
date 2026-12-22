/**
 * Deterministic Traditional Chinese (zh-Hant) -> Simplified Chinese (zh-Hans)
 * converter for Savvy's `/zh-cn/*` routes, UI chrome, guides, and metro pages.
 *
 * Pure ES module with zero external dependencies so Server Components, build
 * scripts, Markdown handlers, and `node --test` share identical output.
 */

const HANT_CHARS =
  "丟並乾亂亞佈佔併來侶係俱倉個們倫偉側傑傘備傳傷僅價儀儉優儲儷兌兒內兩冊凍凱別刪則剛剝創劃劇劉劍勁動務勝勞勢勳勵勻匯區協卻參吳呂員問啟喫喬單嗆嗇嗎嘆噴嚇嚐嚴囍囪國圍園圓圖團執堅報場塊塗墊壇壓壞壯壺壽夠夢夥夾奧奮妝婁婦媽嬌嬤學宮實寧審寫寬寶將專尋對導屆層屬岡島峽崗崙嵐嶺帥師帳帶幣幫幹幾庫廂廈廚廟廠廣廬廳張強彈彎彙後徑從復徹恆悅悶惡惱愛愜態慣慮慶憂憑憶應懶懷戀戰戲戶拋捨捲掃掛採揚換搖搶撈撐撥撫撲撻擁擇擊擋擔據擠擬擴擷擺擾攔攜攝攤攬敗敵數斬斷於昇時晉晝暈暢暫暱曆曬書會東柵桿條棟棧棲楊楓業極榮構樂樓標樞樣樸樹樺橋機橫檔檜檢檯檳檸檻櫃櫓櫥欄權歐歡歲歷歸殘殺殼氣氫決沒沖況洩涼淚淨淺減測湊湧湯準溝溫滄滅滬滷滾滿漁漢漣漬漲漸漿潔潛潤潯潰澀澆澤濃濕濟濱濺濾瀏瀕瀨灘灣災為烏無煉煙煩熱燈燉燒燙燜營燴燻爐爛爭爺爾牆牽狀狹猶獄獅獎獨獲獵獸現瑋瑩瑪環甕產畢畫異當疊瘋療癒癮發皺盜盡監盤盧眾睞確碼磚礎礙礦祿禪禮種稱積穎穠穩窩窯竅競筆筍箇節範築篤篩簡簽籃籠籤籬粵糰糾紀約紅紋納紐純紙級紛紮細紹終組結絕絡給絨統絲綁經綜綠維網綿緊緒線緞緣編緩緬緯練緻縣縫縮縱總織繞繩繪繫繳繼繽續纖纜羅義習聖聞聯聰聲職聽脈脫脹腦腳腸膚膠膩膽臘臟臥臨臺與興舉舊舖艦茲荊莊菓華菸萊萬葉葷蓋蓮蔔蔥蔦蔭蕎蕩蕭薊薑薔薦薩藍藝藥蘆蘇蘋蘭蘿處虛號蜆蝦蝸螄螢蟲蠔蠣術衛衝補裝裡製複褲襪襯襲見規覓視親覺覽觀觸訂計訊討託記訣訪設許訴註証評詞詢試話該詳誇誌認誕語誠誤說説誰課誼調請論諦諾謎謐講謹證識譯議護譽讀變讓豎豐豔豬貓貝負財貢貨販貫責貳貴買費貼貿賀資賓賞賢賣質賭賴購賽贅贈趕趙跡踐蹟蹤蹺車軋軌軍軒軟軸軾較載輒輔輕輝輩輪輯輸轉辦農迴這連週進遊運過達違遠適遷選遺遼邁還邊郵鄉鄔鄧鄭鄰醃醫醬釀釋釘針鈉鈔鈕鈴鈺銀銅銘銜銷鋁鋒鋪鋼錄錢錦錯録錶鍋鍵鍾鎊鎖鎮鏡鏽鐘鐵鑄鑊鑑鑰鑲鑽長門閃閉開閑閒間閘関閣閱閲閹闆闊關闞阪陝陣陰陳陸陽隊階際隨險隱隻雖雙雜雞離難雲電霧靈靜韋韌韓韮韻響頁頂項順須頌預頓領頭頰頸顆題額顏願類顧顯風飄飛飩飯飲飴飽飾餃餅養餓餘餛餡館餵饅饋饌饒饗饞饢馬駁駕駛駱騎騏騰騷驅驕驗驚驟髒體鬆鬚鬧魚魯魷鮑鮪鮭鮮鯇鯧鰱鰻鱔鱖鱸鳥鳳鳴鴛鴦鴨鴻鵝鵲鶴鷹鹹鹼鹽麗麥麴麵麼黃點黨齊齋齡龍龜閔壢墾嶼驛錫鯖鰹鱈鯛";

const HANS_CHARS =
  "丢并干乱亚布占并来侣系具仓个们伦伟侧杰伞备传伤仅价仪俭优储俪兑儿内两册冻凯别删则刚剥创划剧刘剑劲动务胜劳势勋励匀汇区协却参吴吕员问启吃乔单呛啬吗叹喷吓尝严禧囱国围园圆图团执坚报场块涂垫坛压坏壮壶寿够梦伙夹奥奋妆娄妇妈娇嬷学宫实宁审写宽宝将专寻对导届层属冈岛峡岗仑岚岭帅师帐带币帮干几库厢厦厨庙厂广庐厅张强弹弯汇后径从复彻恒悦闷恶恼爱惬态惯虑庆忧凭忆应懒怀恋战戏户抛舍卷扫挂采扬换摇抢捞撑拨抚扑挞拥择击挡担据挤拟扩撷摆扰拦携摄摊揽败敌数斩断于升时晋昼晕畅暂昵历晒书会东栅杆条栋栈栖杨枫业极荣构乐楼标枢样朴树桦桥机横档桧检台槟柠槛柜橹橱栏权欧欢岁历归残杀壳气氢决没冲况泄凉泪净浅减测凑涌汤准沟温沧灭沪卤滚满渔汉涟渍涨渐浆洁潜润浔溃涩浇泽浓湿济滨溅滤浏濒濑滩湾灾为乌无炼烟烦热灯炖烧烫焖营烩熏炉烂争爷尔墙牵状狭犹狱狮奖独获猎兽现玮莹玛环瓮产毕画异当叠疯疗愈瘾发皱盗尽监盘卢众睐确码砖础碍矿禄禅礼种称积颖秾稳窝窑窍竞笔笋个节范筑笃筛简签篮笼签篱粤团纠纪约红纹纳纽纯纸级纷扎细绍终组结绝络给绒统丝绑经综绿维网绵紧绪线缎缘编缓缅纬练致县缝缩纵总织绕绳绘系缴继缤续纤缆罗义习圣闻联聪声职听脉脱胀脑脚肠肤胶腻胆腊脏卧临台与兴举旧铺舰兹荆庄果华烟莱万叶荤盖莲卜葱茑荫荞荡萧蓟姜蔷荐萨蓝艺药芦苏苹兰萝处虚号蚬虾蜗蛳萤虫蚝蛎术卫冲补装里制复裤袜衬袭见规觅视亲觉览观触订计讯讨托记诀访设许诉注证评词询试话该详夸志认诞语诚误说说谁课谊调请论谛诺谜谧讲谨证识译议护誉读变让竖丰艳猪猫贝负财贡货贩贯责贰贵买费贴贸贺资宾赏贤卖质赌赖购赛赘赠赶赵迹践迹踪跷车轧轨军轩软轴轼较载辄辅轻辉辈轮辑输转办农回这连周进游运过达违远适迁选遗辽迈还边邮乡邬邓郑邻腌医酱酿释钉针钠钞钮铃钰银铜铭衔销铝锋铺钢录钱锦错录表锅键钟镑锁镇镜锈钟铁铸镬鉴钥镶钻长门闪闭开闲闲间闸关阁阅阅阉板阔关阚坂陕阵阴陈陆阳队阶际随险隐只虽双杂鸡离难云电雾灵静韦韧韩韭韵响页顶项顺须颂预顿领头颊颈颗题额颜愿类顾显风飘飞饨饭饮饴饱饰饺饼养饿余馄馅馆喂馒馈馔饶飨馋馕马驳驾驶骆骑骐腾骚驱骄验惊骤脏体松须闹鱼鲁鱿鲍鲔鲑鲜鲩鲳鲢鳗鳝鳜鲈鸟凤鸣鸳鸯鸭鸿鹅鹊鹤鹰咸碱盐丽麦麹面么黄点党齐斋龄龙龟闵坜垦屿驿锡鲭鲣鳕鲷";

const CHAR_MAP = new Map();
const CJK_CODE_MAP = new Uint16Array(0xa000);
{
  const hantArr = [...HANT_CHARS];
  const hansArr = [...HANS_CHARS];
  for (let i = 0; i < hantArr.length; i += 1) {
    const h = hantArr[i];
    const s = hansArr[i];
    CHAR_MAP.set(h, s);
    const hCode = h.charCodeAt(0);
    const sCode = s.charCodeAt(0);
    if (h.length === 1 && s.length === 1 && hCode < 0xa000) {
      CJK_CODE_MAP[hCode] = sCode;
    }
  }
}

/**
 * Multi-character Taiwan -> Mainland lexical & idiom replacements applied before
 * single-character mapping so `/zh-cn/*` reads naturally in Simplified Chinese.
 */
const PHRASE_REPLACEMENTS = [
  ["繁體中文", "繁体中文"],
  ["簡體中文", "简体中文"],
  ["隱私權政策", "隐私政策"],
  ["隱私權", "隐私"],
  ["無業配", "无广"],
  ["老實說", "实话实说"],
  ["計程車", "出租车"],
  ["公車站", "公交站"],
  ["公車", "公交车"],
  ["行動支付", "移动支付"],
  ["網路", "网络"],
  ["軟體", "软件"],
  ["資訊", "信息"],
  ["螢幕", "屏幕"],
  ["部落格", "博客"],
  ["影片", "视频"],
  ["截圖", "截图"],
  ["烏龍麵", "乌冬面"],
  ["吃到飽", "自助餐"],
  ["內用", "堂食"],
  ["外送", "外卖"],
  ["預購", "预订"],
  ["義大利", "意大利"],
  ["紐西蘭", "新西兰"],
  ["泡湯", "泡温泉"],
  ["飯店", "酒店"],
  ["在地", "地道"],
  ["聯盟分潤", "联盟返佣"],
  ["即時查價", "实时查价"],
  ["查即時票價", "查实时票价"],
  ["接著", "接着"],
  ["沿著", "沿着"],
  ["跟著", "跟着"],
  ["帶著", "带着"],
  ["看著", "看着"],
  ["吃著", "吃着"],
  ["坐著", "坐着"],
  ["排著", "排着"],
  ["走著", "走着"],
  ["拿著", "拿着"],
  ["連著", "连着"],
  ["寫著", "写着"],
  ["標著", "标着"],
  ["住著", "住着"],
  ["留著", "留着"],
  ["放著", "放着"],
  ["開著", "开着"],
  ["有著", "有着"],
  ["趁著", "趁着"],
  ["順著", "顺着"],
  ["朝著", "朝着"],
  ["貼著", "贴着"],
  ["藏著", "藏着"],
  ["靠著", "靠着"],
  ["看著", "看着"],
  ["配著", "配着"],
  ["搭著", "搭着"],
  ["點著", "点着"],
  ["試著", "试着"],
  ["找著", "找着"],
  ["等著", "等着"],
  ["逛著", "逛着"],
  ["喝著", "喝着"],
  ["睡著", "睡着"],
  ["著急", "着急"],
  ["著重", "着重"],
  ["著手", "着手"],
  ["著眼", "着眼"],
  ["著落", "着落"],
  ["穿著", "穿着"],
];

/**
 * Convert Traditional Chinese text to natural Simplified Chinese.
 * Preserves ASCII, URLs, numbers, and non-CJK text untouched.
 */
export function toZhHans(text) {
  if (typeof text !== "string" || !text) return text;
  let out = text;
  for (const [src, dst] of PHRASE_REPLACEMENTS) {
    if (out.includes(src)) {
      out = out.replaceAll(src, dst);
    }
  }
  let changed = false;
  const chars = [...out];
  for (let i = 0; i < chars.length; i += 1) {
    const mapped = CHAR_MAP.get(chars[i]);
    if (mapped !== undefined) {
      chars[i] = mapped;
      changed = true;
    }
  }
  return changed ? chars.join("") : out;
}

// Standard ASCII (0x00-0x7F) and BMP CJK Unified Ideographs (0x4E00-0x9FFF) are invariant under NFKC.
const NEEDS_NFKC_RE = /[\u0080-\u4dff\ua000-\uffff]/;

/**
 * Character-by-character CJK search folding:
 * NFKC fullwidth->halfwidth, lowercase, and single-character Trad->Simp (incl. 臺->台).
 * Deliberately skips PHRASE_REPLACEMENTS (e.g. "頂溪飯店" -> "顶溪饭店", never "顶溪酒店").
 */
export function foldCjkForSearch(text) {
  if (typeof text !== "string" || !text) return "";
  const normalized = NEEDS_NFKC_RE.test(text) ? text.normalize("NFKC") : text;
  const lowered = normalized.toLowerCase();
  const len = lowered.length;
  let firstDiff = -1;
  for (let i = 0; i < len; i += 1) {
    const code = lowered.charCodeAt(i);
    if (code < 0xa000 && CJK_CODE_MAP[code] !== 0) {
      firstDiff = i;
      break;
    }
  }
  if (firstDiff === -1) return lowered;
  const codes = new Array(len);
  for (let i = 0; i < firstDiff; i += 1) {
    codes[i] = lowered.charCodeAt(i);
  }
  for (let i = firstDiff; i < len; i += 1) {
    const code = lowered.charCodeAt(i);
    const mapped = code < 0xa000 ? CJK_CODE_MAP[code] : 0;
    codes[i] = mapped !== 0 ? mapped : code;
  }
  if (len <= 4096) {
    return String.fromCharCode(...codes);
  }
  let out = "";
  for (let offset = 0; offset < len; offset += 4096) {
    out += String.fromCharCode(...codes.slice(offset, offset + 4096));
  }
  return out;
}

const BRANCH_SUFFIX_CORE =
  "(?:總店|总店|本店|分店|旗艦店|旗舰店|門市|门市|創始店|创始店|一店|二店|三店|店|庭)";
const PAREN_BRANCH_RE = /^(.*?)\s*[（(]([^（）()]+)[）)]\s*$/;
const HYPHEN_BRANCH_RE = new RegExp(
  `^(.*?)\\s*[-－–—]\\s*([^\\s-－–—]+${BRANCH_SUFFIX_CORE})$`,
);
const HYPHEN_CJK_SPACED_RE = /^([\s\S]*?[\u4e00-\u9fff][\s\S]*?)\s+[-－–—]\s+([\s\S]*?[\u4e00-\u9fff][\s\S]*?)$/;
const TRAILING_BRANCH_SPACE_RE = new RegExp(`\\s+([^\\s]+${BRANCH_SUFFIX_CORE})$`);

/**
 * Split a shop display name into its core brand name and optional branch suffix.
 * Supports parenthesized branches (`竹林雞肉（永和總店）`), hyphen/dash branches
 * (`竹林雞肉-永和總店`, `竹林雞肉－永和總店`), and trailing whitespace branch tokens
 * (`鐘點棧當歸鴨 永和樂華店`). Preserves non-branch multi-word names (`鐘點棧 當歸鴨`).
 */
export function splitShopNameAndBranch(name) {
  if (typeof name !== "string") return { base: "", branch: "" };
  const cleaned = name.trim();
  if (!cleaned) return { base: "", branch: "" };

  const parenMatch = cleaned.match(PAREN_BRANCH_RE);
  if (parenMatch && parenMatch[1].trim().length >= 2) {
    return { base: parenMatch[1].trim(), branch: parenMatch[2].trim() };
  }

  const hyphenMatch = cleaned.match(HYPHEN_BRANCH_RE);
  if (hyphenMatch && hyphenMatch[1].trim().length >= 2) {
    return { base: hyphenMatch[1].trim(), branch: hyphenMatch[2].trim() };
  }

  const spacedCjkHyphen = cleaned.match(HYPHEN_CJK_SPACED_RE);
  if (
    spacedCjkHyphen &&
    spacedCjkHyphen[1].trim().length >= 2 &&
    spacedCjkHyphen[2].trim().length >= 2
  ) {
    return { base: spacedCjkHyphen[1].trim(), branch: spacedCjkHyphen[2].trim() };
  }

  const spaceMatch = cleaned.match(TRAILING_BRANCH_SPACE_RE);
  if (spaceMatch && cleaned.slice(0, spaceMatch.index).trim().length >= 2) {
    return {
      base: cleaned.slice(0, spaceMatch.index).trim(),
      branch: spaceMatch[1].trim(),
    };
  }

  return { base: cleaned, branch: "" };
}

/**
 * Convert a TravelGuide's Traditional Chinese body into a clean Simplified Chinese
 * TravelGuideTranslation (preferring explicit native `guide.zhHans` when present).
 */
export function toZhHansTravelTranslation(guide) {
  if (!guide) return null;
  if (guide.zhHans) return guide.zhHans;
  return {
    title: toZhHans(guide.title),
    region: toZhHans(guide.region),
    city: toZhHans(guide.city),
    description: toZhHans(guide.description),
    ...(guide.tldr?.length ? { tldr: guide.tldr.map(toZhHans) } : {}),
    ...(guide.faqs?.length
      ? { faqs: guide.faqs.map(({ q, a }) => ({ q: toZhHans(q), a: toZhHans(a) })) }
      : {}),
    sections: guide.sections.map((section) => ({
      heading: toZhHans(section.heading),
      paragraphs: section.paragraphs.map((p) => ({
        text: toZhHans(p.text),
        ...(p.links?.length
          ? {
              links: p.links.map((link) => ({
                label: toZhHans(link.label),
                href: link.href,
              })),
            }
          : {}),
      })),
      ...(section.table
        ? {
            table: {
              caption: toZhHans(section.table.caption),
              columns: section.table.columns.map(toZhHans),
              rows: section.table.rows.map((row) => row.map(toZhHans)),
            },
          }
        : {}),
    })),
  };
}

/**
 * Convert a Traditional Chinese organizing guide entry from `data/guides.json`
 * into a Simplified Chinese guide object (preserving URLs, images, slugs, dates).
 */
export function toZhHansOrganizingGuide(guide) {
  return {
    ...guide,
    title: toZhHans(guide.title),
    label: toZhHans(guide.label),
    description: toZhHans(guide.description),
    ...(Array.isArray(guide.tldr) ? { tldr: guide.tldr.map(toZhHans) } : {}),
    ...(guide.dataset
      ? {
          dataset: {
            ...guide.dataset,
            ...(guide.dataset.name ? { name: toZhHans(guide.dataset.name) } : {}),
            ...(guide.dataset.description ? { description: toZhHans(guide.dataset.description) } : {}),
            ...(guide.dataset.spatialCoverage
              ? { spatialCoverage: toZhHans(guide.dataset.spatialCoverage) }
              : {}),
            ...(guide.dataset.measurementTechnique
              ? { measurementTechnique: toZhHans(guide.dataset.measurementTechnique) }
              : {}),
          },
        }
      : {}),
    sections: guide.sections.map((section) => ({
      heading: toZhHans(section.heading),
      blocks: section.blocks.map((block) => ({
        ...block,
        ...(typeof block.text === "string" ? { text: toZhHans(block.text) } : {}),
        ...(Array.isArray(block.items) ? { items: block.items.map(toZhHans) } : {}),
        ...(typeof block.alt === "string" ? { alt: toZhHans(block.alt) } : {}),
        ...(typeof block.caption === "string" ? { caption: toZhHans(block.caption) } : {}),
        ...(Array.isArray(block.rows)
          ? { rows: block.rows.map((row) => row.map(toZhHans)) }
          : {}),
      })),
    })),
  };
}
