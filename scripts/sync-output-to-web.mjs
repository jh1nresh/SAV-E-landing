#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getNetworkStation } from '../lib/metro-lines-network.mjs';
import { validatePostImages } from '../lib/post-images.mjs';
import {
  normalizeAffiliateUrlForWeb,
  resolveAffiliateParagraphLink,
} from '../lib/affiliates-url.mjs';

export const DEFAULT_OUTPUT_DIR = '/Users/jhinresh/projects/savvy/output';
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const THREADS_URL_PATTERN =
  /^https:\/\/www\.threads\.com\/@savvysave_\/post\/([A-Za-z0-9_-]+)\/?$/;
const WEBP_CARD_PATTERN = /^\d{2,3}\.webp$/;
const DATE_PREFIX_PATTERN = /^(\d{4}-\d{2}-\d{2})-(.+)$/;
const PLATFORM_TOKENS = new Set(['xhs', 'threads', 'ig']);
const COPY_CANDIDATES = [
  { file: 'threads-copy.md', kind: 'threads' },
  { file: 'xhs-copy.md', kind: 'xhs' },
  { file: 'copy.md', kind: 'generic' },
];

/**
 * Curated folder -> published website slug mappings so repeated sync runs
 * recognize already-published guides idempotently without clobbering them.
 */
export const KNOWN_FOLDER_SLUGS = Object.freeze({
  '2026-12-03-taipei-dec-exhibitions': 'taipei-dec-2026-exhibitions',
  '2026-12-03-taichung-xhs-food': 'taichung-local-food-top-6',
  '2026-12-04-chiayi-turkey-rice-xhs': 'chiayi-turkey-rice-top-6',
  '2026-12-04-taipei-winter-sweet-soup': 'taipei-winter-sweet-soup',
  '2026-12-04-taiwan-daoxiaomian-xhs': 'taiwan-daoxiaomian-top-6',
  'shanghai-disneyland-guide': 'shanghai-disneyland-guide',
});

/**
 * Pure Node WebP dimension reader supporting VP8 (lossy), VP8L (lossless),
 * and VP8X (extended) container headers with zero external dependencies.
 */
export function readWebpDimensions(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buf.length < 25) {
    throw new Error('Invalid WebP buffer: too short');
  }
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('Invalid WebP buffer: missing RIFF/WEBP header');
  }
  const chunk = buf.toString('ascii', 12, 16);
  let width;
  let height;

  if (chunk === 'VP8 ') {
    if (buf.length < 30) {
      throw new Error('Invalid VP8 WebP buffer: truncated header');
    }
    const frameTag = buf[20] | (buf[21] << 8) | (buf[22] << 16);
    if ((frameTag & 1) !== 0) {
      throw new Error('Invalid VP8 WebP buffer: not a keyframe');
    }
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) {
      throw new Error('Invalid VP8 WebP buffer: missing start code');
    }
    width = buf.readUInt16LE(26) & 0x3fff;
    height = buf.readUInt16LE(28) & 0x3fff;
  } else if (chunk === 'VP8L') {
    if (buf[20] !== 0x2f) {
      throw new Error('Invalid VP8L WebP buffer: missing 0x2f signature');
    }
    const bits = buf.readUInt32LE(21);
    width = (bits & 0x3fff) + 1;
    height = ((bits >>> 14) & 0x3fff) + 1;
  } else if (chunk === 'VP8X') {
    if (buf.length < 30) {
      throw new Error('Invalid VP8X WebP buffer: truncated header');
    }
    width = (buf[24] | (buf[25] << 8) | (buf[26] << 16)) + 1;
    height = (buf[27] | (buf[28] << 8) | (buf[29] << 16)) + 1;
  } else {
    throw new Error(`Unsupported WebP chunk type: ${chunk}`);
  }

  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error(`Invalid WebP dimensions: ${width}x${height}`);
  }
  return { width, height };
}

/**
 * Derive a clean kebab-case website slug from an output folder name.
 */
export function slugFromFolder(folderName, aliasMap = KNOWN_FOLDER_SLUGS) {
  if (typeof folderName !== 'string' || !folderName.trim()) {
    throw new Error('Folder name must be a non-empty string');
  }
  const base = basename(folderName.trim());
  if (aliasMap && Object.prototype.hasOwnProperty.call(aliasMap, base)) {
    return aliasMap[base];
  }
  const dateMatch = base.match(DATE_PREFIX_PATTERN);
  const raw = dateMatch ? dateMatch[2] : base;
  const tokens = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .split('-')
    .filter(Boolean);
  const cleaned = tokens.filter(token => !PLATFORM_TOKENS.has(token));
  const finalTokens = cleaned.length > 0 ? cleaned : tokens;
  const slug = finalTokens.join('-');
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error(`Unable to derive valid slug from folder: ${folderName}`);
  }
  return slug;
}

const SC_TO_TC_PHRASES = [
  ['听劝交作业｜', ''],
  ['听劝交作业', '在地實測整理'],
  ['刘里长', '劉里長'],
  ['里长', '里長'],
  ['里面', '裡面'],
  ['这里', '這裡'],
  ['哪里', '哪裡'],
  ['店面', '店面'],
  ['面对', '面對'],
  ['上面', '上面'],
  ['下面', '下面'],
  ['外面', '外面'],
  ['表面', '表面'],
  ['画面', '畫面'],
  ['封面', '封面'],
  ['一面', '一面'],
  ['方面', '方面'],
  ['前面', '前面'],
  ['后面', '後面'],
  ['卤肉饭', '滷肉飯'],
  ['鲁肉饭', '魯肉飯'],
  ['肉员', '肉圓'],
  ['萝卜干', '蘿蔔乾'],
  ['小红书', '小紅書'],
  ['评论区', '留言區'],
  ['粉丝', '粉絲'],
  ['台币', '台幣'],
  ['台湾', '台灣'],
  ['台北', '台北'],
  ['台中', '台中'],
  ['台南', '台南'],
  ['台东', '台東'],
  ['台式', '台式'],
  ['嘉义', '嘉義'],
  ['宜兰', '宜蘭'],
  ['大陆', '大陸'],
  ['内地', '中國大陸'],
  ['后站', '後站'],
  ['以后', '以後'],
  ['之后', '之後'],
  ['然后', '然後'],
  ['最后', '最後'],
  ['前后', '前後'],
  ['皇后', '皇后'],
  ['营业', '營業'],
  ['实拍', '實拍'],
  ['宝子', '朋友'],
  ['扣字母', '留言'],
  ['批准', '批准'],
  ['为准', '為準'],
  ['标准', '標準'],
  ['准备', '準備'],
  ['精准', '精準'],
  ['准确', '準確'],
  ['水准', '水準'],
];

const SC_TO_TC_CHARS = new Map([
  ['面', '麵'], ['卤', '滷'], ['鲁', '魯'], ['汤', '湯'], ['猪', '豬'],
  ['鸡', '雞'], ['鱼', '魚'], ['头', '頭'], ['烧', '燒'], ['红', '紅'],
  ['绿', '綠'], ['蓝', '藍'], ['东', '東'], ['区', '區'], ['号', '號'],
  ['周', '週'], ['点', '點'], ['单', '單'], ['这', '這'], ['义', '義'],
  ['湾', '灣'], ['锅', '鍋'], ['葱', '蔥'], ['酱', '醬'], ['肠', '腸'],
  ['饼', '餅'], ['饭', '飯'], ['馆', '館'], ['铁', '鐵'], ['车', '車'],
  ['卖', '賣'], ['买', '買'], ['币', '幣'], ['价', '價'], ['门', '門'],
  ['开', '開'], ['关', '關'], ['时', '時'], ['间', '間'], ['实', '實'],
  ['图', '圖'], ['张', '張'], ['页', '頁'], ['说', '說'], ['话', '話'],
  ['听', '聽'], ['劝', '勸'], ['评', '評'], ['论', '論'], ['备', '備'],
  ['选', '選'], ['独', '獨'], ['无', '無'], ['现', '現'], ['鲜', '鮮'],
  ['咸', '鹹'], ['热', '熱'], ['温', '溫'], ['浓', '濃'], ['郁', '鬱'],
  ['块', '塊'], ['条', '條'], ['颗', '顆'], ['盘', '盤'], ['双', '雙'],
  ['层', '層'], ['满', '滿'], ['丰', '豐'], ['绝', '絕'], ['对', '對'],
  ['错', '錯'], ['进', '進'], ['过', '過'], ['还', '還'], ['让', '讓'],
  ['给', '給'], ['从', '從'], ['与', '與'], ['为', '為'], ['会', '會'],
  ['来', '來'], ['后', '後'], ['发', '發'], ['当', '當'], ['种', '種'],
  ['样', '樣'], ['体', '體'], ['验', '驗'], ['游', '遊'], ['览', '覽'],
  ['乐', '樂'], ['园', '園'], ['场', '場'], ['广', '廣'], ['应', '應'],
  ['该', '該'], ['须', '須'], ['鸭', '鴨'], ['鹅', '鵝'], ['虾', '蝦'],
  ['笋', '筍'], ['萝', '蘿'], ['碱', '鹼'], ['麦', '麥'], ['黄', '黃'],
  ['纸', '紙'], ['线', '線'], ['经', '經'], ['细', '細'], ['统', '統'],
  ['织', '織'], ['维', '維'], ['结', '結'], ['终', '終'], ['续', '續'],
  ['缓', '緩'], ['编', '編'], ['缘', '緣'], ['缩', '縮'], ['网', '網'],
  ['罗', '羅'], ['习', '習'], ['联', '聯'], ['聪', '聰'], ['声', '聲'],
  ['职', '職'], ['脑', '腦'], ['脚', '腳'], ['脸', '臉'], ['腊', '臘'],
  ['腻', '膩'], ['临', '臨'], ['举', '舉'], ['旧', '舊'], ['节', '節'],
  ['艺', '藝'], ['药', '藥'], ['获', '獲'], ['营', '營'], ['处', '處'],
  ['补', '補'], ['装', '裝'], ['观', '觀'], ['视', '視'], ['觉', '覺'],
  ['亲', '親'], ['记', '記'], ['讲', '講'], ['许', '許'], ['设', '設'],
  ['访', '訪'], ['证', '證'], ['识', '識'], ['诉', '訴'], ['词', '詞'],
  ['译', '譯'], ['试', '試'], ['询', '詢'], ['详', '詳'], ['语', '語'],
  ['误', '誤'], ['请', '請'], ['读', '讀'], ['课', '課'], ['调', '調'],
  ['谈', '談'], ['谢', '謝'], ['谱', '譜'], ['贝', '貝'], ['负', '負'],
  ['财', '財'], ['责', '責'], ['贤', '賢'], ['败', '敗'], ['货', '貨'],
  ['质', '質'], ['贩', '販'], ['购', '購'], ['贴', '貼'], ['贵', '貴'],
  ['贸', '貿'], ['费', '費'], ['赏', '賞'], ['赞', '讚'], ['赠', '贈'],
  ['赢', '贏'], ['赶', '趕'], ['跃', '躍'], ['转', '轉'], ['轮', '輪'],
  ['软', '軟'], ['轻', '輕'], ['载', '載'], ['较', '較'], ['辅', '輔'],
  ['辆', '輛'], ['辈', '輩'], ['辉', '輝'], ['辑', '輯'], ['输', '輸'],
  ['边', '邊'], ['达', '達'], ['迁', '遷'], ['迈', '邁'], ['运', '運'],
  ['远', '遠'], ['违', '違'], ['连', '連'], ['迟', '遲'], ['适', '適'],
  ['递', '遞'], ['邻', '鄰'], ['郑', '鄭'], ['邮', '郵'], ['酿', '釀'],
  ['释', '釋'], ['针', '針'], ['钟', '鐘'], ['钢', '鋼'], ['银', '銀'],
  ['铺', '鋪'], ['链', '鏈'], ['销', '銷'], ['锁', '鎖'], ['锋', '鋒'],
  ['锡', '錫'], ['锦', '錦'], ['镇', '鎮'], ['镜', '鏡'], ['长', '長'],
  ['闭', '閉'], ['问', '問'], ['闲', '閒'], ['闷', '悶'], ['闸', '閘'],
  ['闹', '鬧'], ['闻', '聞'], ['阁', '閣'], ['阅', '閱'], ['阔', '闊'],
  ['队', '隊'], ['阳', '陽'], ['阴', '陰'], ['阵', '陣'], ['阶', '階'],
  ['际', '際'], ['陈', '陳'], ['陕', '陝'], ['险', '險'], ['随', '隨'],
  ['隐', '隱'], ['难', '難'], ['离', '離'], ['杂', '雜'], ['虽', '雖'],
  ['电', '電'], ['雾', '霧'], ['静', '靜'], ['韩', '韓'], ['韵', '韻'],
  ['顶', '頂'], ['项', '項'], ['顺', '順'], ['顾', '顧'], ['顿', '頓'],
  ['预', '預'], ['领', '領'], ['频', '頻'], ['题', '題'], ['颜', '顏'],
  ['额', '額'], ['风', '風'], ['飘', '飄'], ['飞', '飛'], ['饮', '飲'],
  ['饰', '飾'], ['饱', '飽'], ['饺', '餃'], ['饿', '餓'], ['馅', '餡'],
  ['馋', '饞'], ['馒', '饅'], ['马', '馬'], ['驱', '驅'], ['驴', '驢'],
  ['驶', '駛'], ['驻', '駐'], ['驾', '駕'], ['骑', '騎'], ['鲍', '鮑'],
  ['鲤', '鯉'], ['鲢', '鰱'], ['鸟', '鳥'], ['鸣', '鳴'], ['盐', '鹽'],
  ['齐', '齊'], ['齿', '齒'], ['龄', '齡'], ['龙', '龍'], ['龟', '龜'],
  ['里', '裡'], ['干', '乾'], ['摊', '攤'], ['摆', '擺'], ['渍', '漬'],
  ['浇', '澆'], ['劲', '勁'], ['镬', '鑊'], ['夹', '夾'], ['总', '總'],
  ['国', '國'], ['华', '華'], ['学', '學'], ['万', '萬'], ['岁', '歲'],
  ['爱', '愛'], ['欢', '歡'], ['气', '氣'], ['号', '號'], ['楼', '樓'],
  ['层', '層'], ['属', '屬'], ['尝', '嚐'], ['团', '團'], ['圆', '圓'],
  ['圈', '圈'], ['称', '稱'], ['专', '專'], ['业', '業'], ['两', '兩'],
  ['严', '嚴'], ['个', '個'], ['丰', '豐'], ['义', '義'], ['乐', '樂'],
  ['习', '習'], ['乡', '鄉'], ['书', '書'], ['买', '買'], ['乱', '亂'],
  ['争', '爭'], ['于', '於'], ['亚', '亞'], ['产', '產'], ['亲', '親'],
  ['仅', '僅'], ['从', '從'], ['仑', '崙'], ['仓', '倉'], ['仪', '儀'],
  ['们', '們'], ['价', '價'], ['众', '眾'], ['优', '優'], ['伙', '夥'],
  ['传', '傳'], ['伤', '傷'], ['伦', '倫'], ['伪', '偽'], ['体', '體'],
  ['余', '餘'], ['佣', '傭'], ['侧', '側'], ['侦', '偵'], ['侨', '僑'],
  ['俩', '倆'], ['俭', '儉'], ['债', '債'], ['倾', '傾'], ['偿', '償'],
  ['储', '儲'], ['儿', '兒'], ['兑', '兌'], ['党', '黨'], ['兰', '蘭'],
  ['兴', '興'], ['养', '養'], ['兽', '獸'], ['内', '內'], ['冈', '岡'],
  ['册', '冊'], ['写', '寫'], ['军', '軍'], ['农', '農'], ['净', '淨'],
  ['冻', '凍'], ['凉', '涼'], ['减', '減'], ['凑', '湊'], ['凝', '凝'],
  ['几', '幾'], ['凤', '鳳'], ['凭', '憑'], ['凯', '凱'], ['击', '擊'],
  ['划', '劃'], ['刘', '劉'], ['则', '則'], ['刚', '剛'], ['创', '創'],
  ['删', '刪'], ['别', '別'], ['刮', '刮'], ['制', '製'], ['刷', '刷'],
  ['刺', '刺'], ['刻', '刻'], ['剂', '劑'], ['剑', '劍'], ['剥', '剝'],
  ['剧', '劇'], ['劝', '勸'], ['办', '辦'], ['务', '務'], ['动', '動'],
  ['励', '勵'], ['劳', '勞'], ['势', '勢'], ['勋', '勳'], ['匀', '勻'],
  ['区', '區'], ['医', '醫'], ['华', '華'], ['协', '協'], ['单', '單'],
  ['卖', '賣'], ['卢', '盧'], ['卫', '衛'], ['却', '卻'], ['厂', '廠'],
  ['厅', '廳'], ['历', '歷'], ['压', '壓'], ['厌', '厭'], ['厕', '廁'],
  ['厢', '廂'], ['厦', '廈'], ['厨', '廚'], ['县', '縣'], ['参', '參'],
  ['双', '雙'], ['发', '發'], ['变', '變'], ['叙', '敘'], ['叠', '疊'],
  ['叶', '葉'], ['号', '號'], ['叹', '歎'], ['叽', '嘰'], ['吓', '嚇'],
  ['吕', '呂'], ['吗', '嗎'], ['吨', '噸'], ['听', '聽'], ['启', '啟'],
  ['吴', '吳'], ['呐', '吶'], ['员', '員'], ['呛', '嗆'], ['呜', '嗚'],
  ['咏', '詠'], ['咸', '鹹'], ['哑', '啞'], ['响', '響'], ['哟', '喲'],
  ['唤', '喚'], ['喽', '嘍'], ['嘱', '囑'], ['器', '器'], ['噪', '噪'],
  ['严', '嚴'], ['嚼', '嚼'], ['囊', '囊'], ['圣', '聖'], ['场', '場'],
  ['坏', '壞'], ['坐', '坐'], ['块', '塊'], ['坚', '堅'], ['坛', '壇'],
  ['坝', '壩'], ['坞', '塢'], ['坠', '墜'], ['垄', '壟'], ['垒', '壘'],
  ['垦', '墾'], ['垫', '墊'], ['垭', '埡'], ['报', '報'], ['墙', '牆'],
  ['壮', '壯'], ['声', '聲'], ['壳', '殼'], ['壶', '壺'], ['备', '備'],
  ['复', '復'], ['够', '夠'], ['头', '頭'], ['夸', '誇'], ['夺', '奪'],
  ['奋', '奮'], ['奖', '獎'], ['奥', '奧'], ['妆', '妝'], ['妇', '婦'],
  ['妈', '媽'], ['娄', '婁'], ['娇', '嬌'], ['娱', '娛'], ['婴', '嬰'],
  ['孙', '孫'], ['学', '學'], ['宁', '寧'], ['宝', '寶'], ['实', '實'],
  ['宠', '寵'], ['审', '審'], ['宪', '憲'], ['宫', '宮'], ['宽', '寬'],
  ['宾', '賓'], ['对', '對'], ['寻', '尋'], ['导', '導'], ['寿', '壽'],
  ['将', '將'], ['尔', '爾'], ['尘', '塵'], ['尧', '堯'], ['尴', '尷'],
  ['尸', '屍'], ['尽', '盡'], ['层', '層'], ['屉', '屜'], ['届', '屆'],
  ['属', '屬'], ['屡', '屢'], ['屿', '嶼'], ['岁', '歲'], ['岂', '豈'],
  ['岗', '崗'], ['岛', '島'], ['岭', '嶺'], ['岳', '嶽'], ['峡', '峽'],
  ['峦', '巒'], ['崭', '嶄'], ['巅', '巔'], ['巩', '鞏'], ['币', '幣'],
  ['帅', '帥'], ['师', '師'], ['帐', '帳'], ['帘', '簾'], ['帜', '幟'],
  ['带', '帶'], ['帧', '幀'], ['帮', '幫'], ['幂', '冪'], ['广', '廣'],
  ['庄', '莊'], ['庆', '慶'], ['库', '庫'], ['应', '應'], ['庙', '廟'],
  ['庞', '龐'], ['废', '廢'], ['异', '異'], ['弃', '棄'], ['张', '張'],
  ['弥', '彌'], ['弯', '彎'], ['弹', '彈'], ['强', '強'], ['归', '歸'],
  ['当', '當'], ['录', '錄'], ['彦', '彥'], ['彩', '彩'], ['彻', '徹'],
  ['径', '徑'], ['忆', '憶'], ['忧', '憂'], ['怀', '懷'], ['态', '態'],
  ['怂', '慫'], ['怜', '憐'], ['总', '總'], ['恋', '戀'], ['恳', '懇'],
  ['恶', '惡'], ['恼', '惱'], ['悬', '懸'], ['惊', '驚'], ['惧', '懼'],
  ['惨', '慘'], ['惩', '懲'], ['惫', '憊'], ['惬', '愜'], ['惭', '慚'],
  ['惯', '慣'], ['愤', '憤'], ['愿', '願'], ['慑', '懾'], ['懒', '懶'],
  ['戏', '戲'], ['战', '戰'], ['户', '戶'], ['扎', '紮'], ['扑', '撲'],
  ['执', '執'], ['扩', '擴'], ['扫', '掃'], ['扬', '揚'], ['扰', '擾'],
  ['抚', '撫'], ['抛', '拋'], ['抠', '摳'], ['抡', '掄'], ['抢', '搶'],
  ['护', '護'], ['报', '報'], ['担', '擔'], ['拟', '擬'], ['拢', '攏'],
  ['拣', '揀'], ['拥', '擁'], ['拦', '攔'], ['拧', '擰'], ['拨', '撥'],
  ['择', '擇'], ['括', '括'], ['挚', '摯'], ['挛', '攣'], ['挝', '撾'],
  ['挞', '撻'], ['挟', '挾'], ['挠', '撓'], ['挡', '擋'], ['挣', '掙'],
  ['挤', '擠'], ['挥', '揮'], ['捞', '撈'], ['损', '損'], ['捡', '撿'],
  ['换', '換'], ['捣', '搗'], ['据', '據'], ['捻', '捻'], ['掳', '擄'],
  ['掷', '擲'], ['掸', '撣'], ['掺', '摻'], ['搁', '擱'], ['搂', '摟'],
  ['搅', '攪'], ['搏', '搏'], ['搜', '搜'], ['摄', '攝'], ['摆', '擺'],
  ['摇', '搖'], ['摈', '擯'], ['摊', '攤'], ['撑', '撐'], ['撵', '攆'],
  ['撷', '擷'], ['撸', '擼'], ['攒', '攢'], ['敌', '敵'], ['敛', '斂'],
  ['数', '數'], ['斋', '齋'], ['斩', '斬'], ['断', '斷'], ['无', '無'],
  ['旧', '舊'], ['时', '時'], ['旷', '曠'], ['昼', '晝'], ['显', '顯'],
  ['晋', '晉'], ['晒', '曬'], ['晓', '曉'], ['晕', '暈'], ['暂', '暫'],
  ['暖', '暖'], ['曲', '曲'], ['术', '術'], ['机', '機'], ['杀', '殺'],
  ['杂', '雜'], ['权', '權'], ['条', '條'], ['来', '來'], ['杨', '楊'],
  ['杰', '傑'], ['极', '極'], ['构', '構'], ['枣', '棗'], ['枪', '槍'],
  ['枫', '楓'], ['柜', '櫃'], ['柠', '檸'], ['标', '標'], ['栈', '棧'],
  ['栏', '欄'], ['树', '樹'], ['栖', '棲'], ['样', '樣'], ['档', '檔'],
  ['桥', '橋'], ['桨', '槳'], ['桩', '樁'], ['梦', '夢'], ['检', '檢'],
  ['椭', '橢'], ['楼', '樓'], ['榄', '欖'], ['概', '概'], ['榆', '榆'],
  ['榨', '榨'], ['榴', '榴'], ['樱', '櫻'], ['橱', '櫥'], ['欢', '歡'],
  ['欧', '歐'], ['歼', '殲'], ['残', '殘'], ['段', '段'], ['殿', '殿'],
  ['毁', '毀'], ['毕', '畢'], ['毙', '斃'], ['毡', '氈'], ['气', '氣'],
  ['氢', '氫'], ['氧', '氧'], ['汇', '匯'], ['汉', '漢'], ['汗', '汗'],
  ['污', '汙'], ['汤', '湯'], ['汹', '洶'], ['沟', '溝'], ['没', '沒'],
  ['沣', '灃'], ['沤', '漚'], ['沥', '瀝'], ['沦', '淪'], ['沧', '滄'],
  ['沪', '滬'], ['沫', '沫'], ['浅', '淺'], ['浇', '澆'], ['浊', '濁'],
  ['测', '測'], ['济', '濟'], ['浑', '渾'], ['浓', '濃'], ['涂', '塗'],
  ['涌', '湧'], ['涛', '濤'], ['涝', '澇'], ['涟', '漣'], ['涡', '渦'],
  ['涣', '渙'], ['涤', '滌'], ['润', '潤'], ['涧', '澗'], ['涨', '漲'],
  ['涩', '澀'], ['淀', '澱'], ['渊', '淵'], ['渐', '漸'], ['渔', '漁'],
  ['渗', '滲'], ['温', '溫'], ['游', '遊'], ['湾', '灣'], ['湿', '濕'],
  ['溃', '潰'], ['溅', '濺'], ['滚', '滾'], ['满', '滿'], ['滤', '濾'],
  ['滥', '濫'], ['滨', '濱'], ['滩', '灘'], ['潇', '瀟'], ['潜', '潛'],
  ['澜', '瀾'], ['灭', '滅'], ['灯', '燈'], ['灵', '靈'], ['灶', '灶'],
  ['灿', '燦'], ['炉', '爐'], ['炖', '燉'], ['点', '點'], ['炼', '煉'],
  ['炽', '熾'], ['烁', '爍'], ['烂', '爛'], ['烃', '烴'], ['烧', '燒'],
  ['烫', '燙'], ['热', '熱'], ['焕', '煥'], ['焖', '燜'], ['焗', '焗'],
  ['焊', '焊'], ['烦', '煩'], ['营', '營'], ['烛', '燭'], ['烟', '煙'],
  ['烤', '烤'], ['爷', '爺'], ['牵', '牽'], ['牺', '犧'], ['犹', '猶'],
  ['状', '狀'], ['独', '獨'], ['狭', '狹'], ['狮', '獅'], ['狱', '獄'],
  ['猎', '獵'], ['猪', '豬'], ['猫', '貓'], ['献', '獻'], ['玑', '璣'],
  ['玛', '瑪'], ['环', '環'], ['现', '現'], ['玲', '玲'], ['玺', '璽'],
  ['琐', '瑣'], ['瑶', '瑤'], ['瓮', '甕'], ['电', '電'], ['画', '畫'],
  ['畅', '暢'], ['畴', '疇'], ['疗', '療'], ['疖', '癤'], ['疯', '瘋'],
  ['症', '症'], ['痒', '癢'], ['痪', '瘓'], ['痴', '癡'], ['发', '發'],
  ['皱', '皺'], ['盐', '鹽'], ['监', '監'], ['盖', '蓋'], ['盗', '盜'],
  ['盘', '盤'], ['尽', '盡'], ['瞒', '瞞'], ['瞩', '矚'], ['矫', '矯'],
  ['矿', '礦'], ['码', '碼'], ['砖', '磚'], ['砚', '硯'], ['研', '研'],
  ['硕', '碩'], ['确', '確'], ['碍', '礙'], ['碎', '碎'], ['碗', '碗'],
  ['礼', '禮'], ['祯', '禎'], ['祸', '禍'], ['禅', '禪'], ['离', '離'],
  ['秃', '禿'], ['种', '種'], ['积', '積'], ['称', '稱'], ['移', '移'],
  ['秽', '穢'], ['税', '稅'], ['稳', '穩'], ['穷', '窮'], ['窃', '竊'],
  ['窍', '竅'], ['窑', '窯'], ['窜', '竄'], ['窝', '窩'], ['竞', '競'],
  ['笔', '筆'], ['笋', '筍'], ['笺', '箋'], ['笼', '籠'], ['筑', '築'],
  ['筛', '篩'], ['筹', '籌'], ['签', '簽'], ['简', '簡'], ['筷', '筷'],
  ['簦', '簦'], ['篮', '籃'], ['篱', '籬'], ['类', '類'], ['粉', '粉'],
  ['粤', '粵'], ['粪', '糞'], ['粮', '糧'], ['紧', '緊'], ['纠', '糾'],
  ['红', '紅'], ['纤', '纖'], ['约', '約'], ['级', '級'], ['纪', '紀'],
  ['纬', '緯'], ['纯', '純'], ['纲', '綱'], ['纳', '納'], ['纵', '縱'],
  ['纷', '紛'], ['纸', '紙'], ['纹', '紋'], ['纺', '紡'], ['纽', '紐'],
  ['线', '線'], ['练', '練'], ['组', '組'], ['细', '細'], ['织', '織'],
  ['终', '終'], ['绊', '絆'], ['经', '經'], ['结', '結'], ['绕', '繞'],
  ['绘', '繪'], ['给', '給'], ['络', '絡'], ['绝', '絕'], ['统', '統'],
  ['继', '繼'], ['绩', '績'], ['绪', '緒'], ['续', '續'], ['绳', '繩'],
  ['维', '維'], ['绵', '綿'], ['综', '綜'], ['绿', '綠'], ['缓', '緩'],
  ['编', '編'], ['缘', '緣'], ['缝', '縫'], ['缩', '縮'], ['缴', '繳'],
  ['网', '網'], ['罗', '羅'], ['罚', '罰'], ['罢', '罷'], ['义', '義'],
  ['习', '習'], ['翘', '翹'], ['翻', '翻'], ['老', '老'], ['职', '職'],
  ['联', '聯'], ['聪', '聰'], ['肃', '肅'], ['肠', '腸'], ['肤', '膚'],
  ['肾', '腎'], ['肿', '腫'], ['胀', '脹'], ['胁', '脅'], ['胆', '膽'],
  ['胜', '勝'], ['胶', '膠'], ['脉', '脈'], ['脏', '臟'], ['脑', '腦'],
  ['脓', '膿'], ['脚', '腳'], ['脱', '脫'], ['腊', '臘'], ['腐', '腐'],
  ['腕', '腕'], ['腰', '腰'], ['腻', '膩'], ['腾', '騰'], ['临', '臨'],
  ['致', '致'], ['舆', '輿'], ['舰', '艦'], ['舱', '艙'], ['艰', '艱'],
  ['艳', '豔'], ['艺', '藝'], ['节', '節'], ['芦', '蘆'], ['苏', '蘇'],
  ['苹', '蘋'], ['范', '范'], ['茎', '莖'], ['茧', '繭'], ['荐', '薦'],
  ['荡', '蕩'], ['荣', '榮'], ['荤', '葷'], ['荧', '螢'], ['药', '藥'],
  ['获', '獲'], ['莱', '萊'], ['莲', '蓮'], ['莹', '瑩'], ['营', '營'],
  ['萧', '蕭'], ['萨', '薩'], ['葱', '蔥'], ['葵', '葵'], ['蒋', '蔣'],
  ['蒙', '蒙'], ['蒜', '蒜'], ['蒸', '蒸'], ['蓄', '蓄'], ['蓉', '蓉'],
  ['蓝', '藍'], ['蓬', '蓬'], ['蔓', '蔓'], ['蔬', '蔬'], ['蔼', '藹'],
  ['蕴', '蘊'], ['薯', '薯'], ['藏', '藏'], ['虑', '慮'], ['虫', '蟲'],
  ['虽', '雖'], ['虾', '蝦'], ['蚀', '蝕'], ['蚁', '蟻'], ['蚂', '螞'],
  ['蚕', '蠶'], ['蛮', '蠻'], ['蛰', '蟄'], ['蜜', '蜜'], ['蜡', '蠟'],
  ['蝇', '蠅'], ['蝉', '蟬'], ['蟹', '蟹'], ['补', '補'], ['衬', '襯'],
  ['袄', '襖'], ['袜', '襪'], ['袭', '襲'], ['装', '裝'], ['裤', '褲'],
  ['见', '見'], ['观', '觀'], ['规', '規'], ['觅', '覓'], ['视', '視'],
  ['览', '覽'], ['觉', '覺'], ['触', '觸'], ['誉', '譽'], ['计', '計'],
  ['订', '訂'], ['认', '認'], ['讨', '討'], ['让', '讓'], ['训', '訓'],
  ['议', '議'], ['讯', '訊'], ['记', '記'], ['讲', '講'], ['许', '許'],
  ['论', '論'], ['设', '設'], ['访', '訪'], ['证', '證'], ['评', '評'],
  ['识', '識'], ['诈', '詐'], ['诉', '訴'], ['诊', '診'], ['词', '詞'],
  ['译', '譯'], ['试', '試'], ['诗', '詩'], ['诚', '誠'], ['话', '話'],
  ['诞', '誕'], ['询', '詢'], ['详', '詳'], ['语', '語'], ['误', '誤'],
  ['说', '說'], ['请', '請'], ['诸', '諸'], ['诺', '諾'], ['读', '讀'],
  ['课', '課'], ['谁', '誰'], ['调', '調'], ['谅', '諒'], ['谈', '談'],
  ['谊', '誼'], ['谋', '謀'], ['谓', '謂'], ['谜', '謎'], ['谢', '謝'],
  ['谨', '謹'], ['谱', '譜'], ['谷', '穀'], ['贝', '貝'], ['贞', '貞'],
  ['负', '負'], ['贡', '貢'], ['财', '財'], ['责', '責'], ['贤', '賢'],
  ['败', '敗'], ['账', '帳'], ['货', '貨'], ['质', '質'], ['贩', '販'],
  ['贪', '貪'], ['贫', '貧'], ['购', '購'], ['贯', '貫'], ['贱', '賤'],
  ['贴', '貼'], ['贵', '貴'], ['贷', '貸'], ['贸', '貿'], ['费', '費'],
  ['贺', '賀'], ['贼', '賊'], ['贾', '賈'], ['资', '資'], ['赔', '賠'],
  ['赏', '賞'], ['赞', '讚'], ['赠', '贈'], ['赢', '贏'], ['赶', '趕'],
  ['赵', '趙'], ['趋', '趨'], ['跃', '躍'], ['践', '踐'], ['踊', '踴'],
  ['踪', '蹤'], ['车', '車'], ['轧', '軋'], ['轨', '軌'], ['轩', '軒'],
  ['转', '轉'], ['轮', '輪'], ['软', '軟'], ['轰', '轟'], ['轻', '輕'],
  ['载', '載'], ['较', '較'], ['辅', '輔'], ['辆', '輛'], ['辈', '輩'],
  ['辉', '輝'], ['辑', '輯'], ['输', '輸'], ['辞', '辭'], ['辩', '辯'],
  ['边', '邊'], ['辽', '遼'], ['达', '達'], ['迁', '遷'], ['过', '過'],
  ['迈', '邁'], ['运', '運'], ['还', '還'], ['这', '這'], ['进', '進'],
  ['远', '遠'], ['违', '違'], ['连', '連'], ['迟', '遲'], ['适', '適'],
  ['选', '選'], ['逊', '遜'], ['递', '遞'], ['逻', '邏'], ['遗', '遺'],
  ['遥', '遙'], ['邓', '鄧'], ['邻', '鄰'], ['郑', '鄭'], ['邮', '郵'],
  ['酱', '醬'], ['酿', '釀'], ['释', '釋'], ['鉴', '鑑'], ['针', '針'],
  ['钉', '釘'], ['钊', '釗'], ['钟', '鐘'], ['钢', '鋼'], ['钥', '鑰'],
  ['钦', '欽'], ['钩', '鉤'], ['钮', '鈕'], ['钱', '錢'], ['钳', '鉗'],
  ['钻', '鑽'], ['铁', '鐵'], ['铃', '鈴'], ['铅', '鉛'], ['铜', '銅'],
  ['铝', '鋁'], ['铭', '銘'], ['银', '銀'], ['铺', '鋪'], ['链', '鏈'],
  ['销', '銷'], ['锁', '鎖'], ['锅', '鍋'], ['锋', '鋒'], ['错', '錯'],
  ['锡', '錫'], ['锦', '錦'], ['键', '鍵'], ['镇', '鎮'], ['镜', '鏡'],
  ['长', '長'], ['门', '門'], ['闪', '閃'], ['闭', '閉'], ['问', '問'],
  ['闯', '闖'], ['闰', '閏'], ['闲', '閒'], ['间', '間'], ['闷', '悶'],
  ['闸', '閘'], ['闹', '鬧'], ['闻', '聞'], ['阀', '閥'], ['阁', '閣'],
  ['阅', '閱'], ['阔', '闊'], ['队', '隊'], ['阳', '陽'], ['阴', '陰'],
  ['阵', '陣'], ['阶', '階'], ['际', '際'], ['陆', '陸'], ['陈', '陳'],
  ['陕', '陝'], ['险', '險'], ['随', '隨'], ['隐', '隱'], ['难', '難'],
  ['雏', '雛'], ['雕', '雕'], ['电', '電'], ['雾', '霧'], ['静', '靜'],
  ['韩', '韓'], ['韵', '韻'], ['页', '頁'], ['顶', '頂'], ['项', '項'],
  ['顺', '順'], ['须', '須'], ['顽', '頑'], ['顾', '顧'], ['顿', '頓'],
  ['颁', '頒'], ['颂', '頌'], ['预', '預'], ['领', '領'], ['颇', '頗'],
  ['颈', '頸'], ['频', '頻'], ['颗', '顆'], ['题', '題'], ['颜', '顏'],
  ['额', '額'], ['颠', '顛'], ['风', '風'], ['飘', '飄'], ['飞', '飛'],
  ['饥', '饑'], ['饭', '飯'], ['饮', '飲'], ['饰', '飾'], ['饱', '飽'],
  ['饲', '飼'], ['饵', '餌'], ['饶', '饒'], ['饺', '餃'], ['饼', '餅'],
  ['饿', '餓'], ['馆', '館'], ['馅', '餡'], ['馋', '饞'], ['馏', '餾'],
  ['馒', '饅'], ['马', '馬'], ['驱', '驅'], ['驳', '駁'], ['驴', '驢'],
  ['驶', '駛'], ['驻', '駐'], ['驾', '駕'], ['驿', '驛'], ['验', '驗'],
  ['骑', '騎'], ['骗', '騙'], ['骚', '騷'], ['骤', '驟'], ['鱼', '魚'],
  ['鲁', '魯'], ['鲍', '鮑'], ['鲜', '鮮'], ['鲤', '鯉'], ['鲫', '鯽'],
  ['鲸', '鯨'], ['鳃', '鰓'], ['鳄', '鱷'], ['鲢', '鰱'], ['鸟', '鳥'],
  ['鸡', '雞'], ['鸣', '鳴'], ['鸥', '鷗'], ['鸦', '鴉'], ['鸭', '鴨'],
  ['鸿', '鴻'], ['鸽', '鴿'], ['鹅', '鵝'], ['鹊', '鵲'], ['鹏', '鵬'],
  ['鹤', '鶴'], ['鹰', '鷹'], ['麦', '麥'], ['黄', '黃'], ['齐', '齊'],
  ['齿', '齒'], ['龄', '齡'], ['龙', '龍'], ['龟', '龜'],
  ['乌', '烏'], ['槛', '檻'], ['鱿', '魷'],
]);

// Match Taiwan administrative village names (e.g. 信義區新仁里忠孝東路) only when
// immediately followed by a Taiwan street/address token, never prose like 信義區這裡 or 菜市場裡.
const TAIWAN_ADMIN_LI_RE =
  /([區区鄉乡鎮镇市][^\s\uE000\uE001巷弄街路場场店屋這这那哪]{2,3})里(?=[\u4e00-\u9fff\d]{1,8}(?:路|街|大道|巷|弄|段|鄰|邻|號|号))/g;

/**
 * Clean up known malformed Taiwan Google Places addresses such as
 * "111台灣臺北市士林區 號 中山北路五段505巷27號 No".
 */
export function normalizeTaiwanAddress(address) {
  if (typeof address !== 'string') return '';
  return address
    .replace(/([區市鄉鎮里])\s+號\s+(.+?號(?:\s*\d+[樓楼Ff])?)\s+No\.?$/i, '$1$2')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Convert Simplified Chinese copy (e.g. from *-xhs output packs) to natural
 * Traditional Chinese while preserving Taiwan terminology.
 */
export function toTraditionalZh(text) {
  if (typeof text !== 'string' || !text) return '';
  let out = text;
  const protectedTokens = [];
  for (const [src, dst] of SC_TO_TC_PHRASES) {
    if (!out.includes(src)) continue;
    const token = `\uE000${protectedTokens.length}\uE001`;
    protectedTokens.push(dst);
    out = out.split(src).join(token);
  }
  out = out.replace(TAIWAN_ADMIN_LI_RE, (_match, prefix) => {
    const token = `\uE000${protectedTokens.length}\uE001`;
    protectedTokens.push('里');
    return `${prefix}${token}`;
  });
  let mapped = '';
  for (const ch of out) {
    mapped += SC_TO_TC_CHARS.get(ch) ?? ch;
  }
  for (let i = 0; i < protectedTokens.length; i++) {
    mapped = mapped.split(`\uE000${i}\uE001`).join(protectedTokens[i]);
  }
  return mapped;
}

export function sanitizePublicText(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/#example\b/gi, '')
    .replace(/本機互動原型/g, '')
    .replace(/INTERNAL_NOTE_MUST_NOT_SHIP/g, '')
    .replace(/https?:\/\/(?:maps\.)?googleapis?\.com[^\s)]*/gi, '')
    .replace(/\bgoogle\s*(?:maps?\b|地圖|地图)/gi, '線上地圖')
    .replace(/\bgoogle\b/gi, '地圖')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeInlineText(text, convertSc) {
  const cleaned = String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\n+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return sanitizePublicText(convertSc ? toTraditionalZh(cleaned) : cleaned);
}

const BARE_URL_LINE_RE = /^https?:\/\/\S+$/i;
const HTTPS_URL_RE = /https:\/\/[^\s<>`「」『』【】《》（），。、；：！？\u3000-\u303f\uff00-\uffef\u4e00-\u9fff]+/gi;
const SIMPLIFIED_VARIANT_SUFFIX_RE = /(?:^|[-_])(?:sc|zh[-_]cn|zh[-_]hans)$/i;
const ENGLISH_ONLY_SUFFIX_RE = /(?:^|[-_])en$/i;
const XHS_TOKEN_RE = /(?:^|[-_])xhs(?:[-_]|$)/i;
const FORBIDDEN_LINK_HOST_RE = /(?:^|\.)(?:googleapis|gstatic)\.com$|(?:^|\.)maps\.google\./i;
const SELF_GUIDE_HOSTS = new Set(['savvy.jeezlabs.io', 'www.savvy.jeezlabs.io']);

/**
 * Returns true when `urlOrHref` points back to the same Savvy travel guide
 * (`/travel/<slug>` or `/<locale>/travel/<slug>`, with optional `.md` or slash).
 */
export function isSelfGuideLink(urlOrHref, slug) {
  const targetSlug = typeof slug === 'string' ? slug.trim().toLowerCase() : '';
  if (!targetSlug) return false;
  let parsed;
  try {
    parsed = urlOrHref instanceof URL ? urlOrHref : new URL(String(urlOrHref));
  } catch {
    return false;
  }
  if (!SELF_GUIDE_HOSTS.has(parsed.hostname.toLowerCase())) {
    return false;
  }
  const segments = parsed.pathname
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean);
  if (segments.length !== 2 && segments.length !== 3) {
    return false;
  }
  const travelIdx = segments.length - 2;
  const rawSlug = segments[segments.length - 1].replace(/\.md$/i, '');
  return segments[travelIdx] === 'travel' && rawSlug === targetSlug;
}

function countChar(str, ch) {
  let count = 0;
  for (let i = 0; i < str.length; i += 1) {
    if (str[i] === ch) count += 1;
  }
  return count;
}

function trimTrailingUrlPunctuation(rawUrl) {
  let candidate = rawUrl;
  while (candidate.length > 0) {
    const last = candidate[candidate.length - 1];
    if (/[.,;:!?，。；：！？`'"”’]/.test(last)) {
      candidate = candidate.slice(0, -1);
      continue;
    }
    if (last === ')' || last === ']' || last === '}') {
      const open = last === ')' ? '(' : last === ']' ? '[' : '{';
      if (countChar(candidate, last) > countChar(candidate, open)) {
        candidate = candidate.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return candidate;
}

function inferLinkLabel(url, isEn = false) {
  const host = url.hostname.toLowerCase();
  if (host === 'klook.tpx.lu' || host === 'klook.com' || host.endsWith('.klook.com')) {
    return isEn ? 'Book on Klook' : '前往 Klook 預訂';
  }
  if (host === 'trip.tpx.lu' || host === 'trip.com' || host.endsWith('.trip.com')) {
    return isEn ? 'Check on Trip.com' : '前往 Trip.com 查看';
  }
  if (host === 'kkday.com' || host.endsWith('.kkday.com')) {
    return isEn ? 'Book on KKday' : '前往 KKday 預訂';
  }
  if (host === 'airalo.com' || host.endsWith('.airalo.com')) {
    return isEn ? 'Get eSIM on Airalo' : '前往 Airalo 購買 eSIM';
  }
  if (host === 'tp.media' || host.endsWith('.tp.media')) {
    const target = (url.searchParams.get('u') ?? '').toLowerCase();
    if (target.includes('klook.com')) return isEn ? 'Book on Klook' : '前往 Klook 預訂';
    if (target.includes('trip.com')) return isEn ? 'Check on Trip.com' : '前往 Trip.com 查看';
    if (target.includes('kkday.com')) return isEn ? 'Book on KKday' : '前往 KKday 預訂';
    if (target.includes('airalo.com')) return isEn ? 'Get eSIM on Airalo' : '前往 Airalo 購買 eSIM';
    return isEn ? 'Book via partner' : '前往合作平台預訂';
  }
  if (host === 'savvy.jeezlabs.io') {
    return isEn ? 'Read full Savvy guide' : '查看 Savvy 完整攻略';
  }
  if (host === 'maps.apple.com') {
    return isEn ? 'Open in Apple Maps' : '在 Apple 地圖開啟';
  }
  const cleanHost = host.replace(/^www\./, '');
  return isEn ? `Visit ${cleanHost}` : `前往 ${cleanHost}`;
}

/**
 * Extract valid HTTPS URLs from paragraph text into structured `links` entries
 * so TravelGuideViews renders clickable anchors instead of raw URL text.
 */
export function buildParagraphFromText(
  rawText,
  { isEn = false, selfSlug = '', dropIfSelfLinkOnly = false, linkCounter = null } = {},
) {
  const input = String(rawText ?? '').trim();
  if (!input) {
    return { text: '' };
  }
  const links = [];
  const seenHrefs = new Set();
  let removedSelfLink = false;
  const stripped = input.replace(HTTPS_URL_RE, match => {
    const candidate = trimTrailingUrlPunctuation(match);
    const trailing = match.slice(candidate.length);
    try {
      const parsed = new URL(candidate);
      if (
        parsed.protocol === 'https:' &&
        parsed.hostname.includes('.') &&
        !FORBIDDEN_LINK_HOST_RE.test(parsed.hostname)
      ) {
        if (isSelfGuideLink(parsed, selfSlug)) {
          removedSelfLink = true;
          return trailing;
        }
        const nextIndex = linkCounter ? ++linkCounter.value : links.length + 1;
        const normalizedHref = selfSlug
          ? normalizeAffiliateUrlForWeb(parsed.href, { slug: selfSlug, index: nextIndex })
          : parsed.href;
        if (!seenHrefs.has(normalizedHref)) {
          seenHrefs.add(normalizedHref);
          links.push({
            label: inferLinkLabel(new URL(normalizedHref), isEn),
            href: normalizedHref,
          });
        }
        return trailing;
      }
    } catch {
      // Leave malformed URL tokens untouched.
    }
    return match;
  });

  if (links.length === 0 && !removedSelfLink) {
    return { text: input };
  }
  if (links.length === 0 && removedSelfLink && dropIfSelfLinkOnly) {
    return { text: '' };
  }

  const cleanedText = stripped
    .replace(/\(\s*\)|（\s*）/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?，。；：！？])/g, '$1')
    .replace(/[:：]\s*([。，、；！？.,;!?])/g, '$1')
    .replace(/[:：]\s*$/, '')
    .trim();

  if (links.length === 0) {
    return { text: cleanedText };
  }

  return {
    text: cleanedText || (isEn ? `${links[0].label} (official link)` : `${links[0].label}（官方連結）`),
    links,
  };
}

/**
 * Parse threads-copy.md / xhs-copy.md / copy.md into structured title,
 * main body text, practical tip bullets, and appendix direct booking links
 * while skipping affiliate placeholders.
 */
export function parseCopyMarkdown(mdText) {
  if (typeof mdText !== 'string' || !mdText.trim()) {
    return { heading: '', mainPost: '', tips: [], appendixLinks: [] };
  }
  const normalized = mdText.replace(/\r\n/g, '\n');
  const headingMatch = normalized.match(/^#\s+(.+)$/m);
  const heading = headingMatch
    ? headingMatch[1].replace(/[｜|].*(?:Threads|小紅書|小红书|文案包).*$/i, '').trim()
    : '';

  const blocks = [];
  const fenceRegex = /```(?:text|markdown|md)?\n([\s\S]*?)```/g;
  let match;
  while ((match = fenceRegex.exec(normalized)) !== null) {
    const body = match[1].trim();
    if (!body) continue;
    // Skip affiliate placeholder reminders and raw-only link comment blocks
    if (/\[聯盟佔位提醒|待補\s*(?:Klook|Trip\.com)|联盟占位提醒/.test(body)) continue;
    if (/^https?:\/\/\S+\s*\n/.test(body) && body.split('\n').length <= 3) continue;
    blocks.push(body);
  }

  let mainPost = blocks[0] ?? '';
  if (!mainPost) {
    // Fallback for plain copy.md without fenced code blocks
    const prose = normalized
      .split('\n')
      .filter(line => !line.startsWith('#') && !line.startsWith('>') && line.trim() !== '---')
      .join('\n')
      .trim();
    mainPost = prose;
  }

  const tips = [];
  for (const block of blocks.slice(1)) {
    // Skip pure engagement/vote prompts for travel guide tips
    if (/抢沙发|扣\s*A|评论区.*报坐标|两边口味我都超爱/.test(block)) continue;
    const blockStart = tips.length;
    for (const rawLine of block.split('\n')) {
      const line = rawLine.trim().replace(/^[・•\-*]\s*/, '').trim();
      if (!line) continue;
      if (/^(?:\d+\s*個|補充\s*\d+|這份清單也在|追蹤\s*@)/.test(line)) continue;
      if (
        /(?:补在留言区|補在留言區|补在评论区|補在評論區|留言区接力|留言區接力|评论区接力|評論區接力|评论区聊聊|評論區聊聊|歡迎補店|欢迎补店)/.test(
          line,
        )
      ) {
        continue;
      }
      if (BARE_URL_LINE_RE.test(line) && tips.length > blockStart) {
        tips[tips.length - 1] = `${tips[tips.length - 1]} ${line}`;
        continue;
      }
      tips.push(line);
    }
  }

  // Also grab explicit ⚠️ 實用提醒 lines from mainPost
  for (const rawLine of mainPost.split('\n')) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('⚠️') || trimmed.startsWith('📌')) {
      const cleaned = trimmed.replace(/^[⚠️📌]+\s*/, '').trim();
      if (cleaned && !tips.includes(cleaned)) {
        tips.push(cleaned);
      }
    }
  }

  // Extract structured direct booking/reference links from bullet lists outside code fences
  // (e.g., `## 四、附錄：6 間酒店 Trip.com 聯盟直達專頁`).
  const appendixLinks = [];
  const seenAppendixHrefs = new Set();
  const outsideFences = normalized.replace(/```[\s\S]*?```/g, '');
  for (const rawLine of outsideFences.split('\n')) {
    const trimmed = rawLine.trim();
    if (!/^[-*•・]\s+/.test(trimmed)) continue;
    if (/\[聯盟佔位提醒|待補\s*(?:Klook|Trip\.com)|联盟占位提醒/.test(trimmed)) continue;
    const body = trimmed.replace(/^[-*•・]\s+/, '').trim();
    const urlMatches = body.match(HTTPS_URL_RE);
    if (!urlMatches?.length) continue;

    const idxMatch = body.match(/^(\d{1,2})[\s.、．:：\-]+(.+)$/);
    const index = idxMatch ? String(Number(idxMatch[1])).padStart(2, '0') : null;
    const label = body
      .replace(HTTPS_URL_RE, '')
      .replace(/`/g, '')
      .replace(/[（(]\s*hotelId\s*=\s*\d+\s*[）)]/gi, '')
      .replace(/\(\s*\)|（\s*）/g, '')
      .replace(/^\d{1,2}[\s.、．:：\-]+/, '')
      .replace(/[:：]\s*$/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    for (const rawUrl of urlMatches) {
      const candidate = trimTrailingUrlPunctuation(rawUrl);
      try {
        const parsed = new URL(candidate);
        if (
          parsed.protocol === 'https:' &&
          parsed.hostname.includes('.') &&
          !FORBIDDEN_LINK_HOST_RE.test(parsed.hostname) &&
          !seenAppendixHrefs.has(parsed.href)
        ) {
          seenAppendixHrefs.add(parsed.href);
          appendixLinks.push({
            index,
            label,
            href: parsed.href,
          });
        }
      } catch {
        // Ignore malformed URLs in appendix bullets.
      }
    }
  }

  return { heading, mainPost, tips, appendixLinks };
}

const LOCATION_RULES = [
  { pattern: /新北(?!投)|new[-_\s]?taipei|永和|中和|頂溪|景安|南勢角|板橋|新莊|三重|蘆洲|淡水|新店|汐止|林口|九份/i, city: '新北', region: '台灣', cityEn: 'New Taipei', regionEn: 'Taiwan' },
  { pattern: /台北|臺北|北投|taipei|通化|雙連|古亭|南機場|華西街|永康街|忠孝復興|瑞安街|華山|松菸|信義區/i, city: '台北', region: '台灣', cityEn: 'Taipei', regionEn: 'Taiwan' },
  { pattern: /台中|臺中|taichung|逢甲|第二市場|第五市場|模範街|英才路|一中商圈/i, city: '台中', region: '台灣', cityEn: 'Taichung', regionEn: 'Taiwan' },
  { pattern: /嘉義|嘉义|chiayi|文化路|林聰明|和平路|光彩街/i, city: '嘉義', region: '台灣', cityEn: 'Chiayi', regionEn: 'Taiwan' },
  { pattern: /台南|臺南|tainan/i, city: '台南', region: '台灣', cityEn: 'Tainan', regionEn: 'Taiwan' },
  { pattern: /高雄|kaohsiung/i, city: '高雄', region: '台灣', cityEn: 'Kaohsiung', regionEn: 'Taiwan' },
  { pattern: /宜蘭|宜兰|yilan|礁溪|羅東/i, city: '宜蘭', region: '台灣', cityEn: 'Yilan', regionEn: 'Taiwan' },
  { pattern: /花蓮|台東|臺東|新竹|桃園/, city: '台灣', region: '台灣', cityEn: 'Taiwan', regionEn: 'Taiwan' },
  { pattern: /台灣|臺灣|台湾|taiwan/i, city: '台灣', region: '台灣', cityEn: 'Taiwan', regionEn: 'Taiwan' },
  { pattern: /上海迪士尼|上海|shanghai|武康路|陸家嘴|豫園/i, city: '上海', region: '中國', cityEn: 'Shanghai', regionEn: 'China' },
  { pattern: /北京|beijing/i, city: '北京', region: '中國', cityEn: 'Beijing', regionEn: 'China' },
  { pattern: /東京|东京|tokyo/i, city: '東京', region: '日本', cityEn: 'Tokyo', regionEn: 'Japan' },
  { pattern: /大阪|osaka/i, city: '大阪', region: '日本', cityEn: 'Osaka', regionEn: 'Japan' },
  { pattern: /京都|kyoto/i, city: '京都', region: '日本', cityEn: 'Kyoto', regionEn: 'Japan' },
  { pattern: /福岡|福冈|fukuoka/i, city: '福岡', region: '日本', cityEn: 'Fukuoka', regionEn: 'Japan' },
  { pattern: /首爾|首尔|seoul/i, city: '首爾', region: '韓國', cityEn: 'Seoul', regionEn: 'South Korea' },
  { pattern: /釜山|busan/i, city: '釜山', region: '韓國', cityEn: 'Busan', regionEn: 'South Korea' },
  { pattern: /巴黎|paris/i, city: '巴黎', region: '法國', cityEn: 'Paris', regionEn: 'France' },
  { pattern: /香港|hong kong/i, city: '香港', region: '香港', cityEn: 'Hong Kong', regionEn: 'Hong Kong' },
];

function inferLocation(text, stamp = '', isEn = false) {
  const combined = `${stamp} ${text}`;
  for (const rule of LOCATION_RULES) {
    if (rule.pattern.test(combined)) {
      return isEn
        ? { city: rule.cityEn, region: rule.regionEn }
        : { city: rule.city, region: rule.region };
    }
  }
  return isEn ? { city: 'Taipei', region: 'Taiwan' } : { city: stamp || '台北', region: '台灣' };
}

function isSimplifiedPack(pack, slides) {
  if (slides?.font_locale === 'sc' || slides?.platform === 'xhs') return true;
  if (pack.copyKind === 'xhs') return true;
  if (/(?:^|-)xhs(?:-|$)/i.test(pack.folder)) return true;
  return false;
}

/**
 * Return true when an output pack is a Simplified Chinese variant (e.g. `*-sc`
 * or non-XHS `font_locale: "sc"`) that should not be published as a separate
 * Traditional Chinese website guide.
 */
export function isSimplifiedVariantPack(packOrFolder, slides = null) {
  const folder = typeof packOrFolder === 'string' ? packOrFolder : (packOrFolder?.folder ?? '');
  const meta = slides ?? (typeof packOrFolder === 'object' ? (packOrFolder?.slides ?? null) : null);
  const copyKind = typeof packOrFolder === 'object' ? (packOrFolder?.copyKind ?? null) : null;
  const folderBase = basename(String(folder).trim());
  if (SIMPLIFIED_VARIANT_SUFFIX_RE.test(folderBase)) return true;
  const slideSlug = typeof meta?.slug === 'string' ? meta.slug.trim() : '';
  if (slideSlug && SIMPLIFIED_VARIANT_SUFFIX_RE.test(slideSlug)) return true;
  const fontLocale =
    typeof meta?.font_locale === 'string' ? meta.font_locale.trim().toLowerCase() : '';
  const isScLocale = fontLocale === 'sc' || fontLocale === 'zh-cn' || fontLocale === 'zh-hans';
  const isXhsPack =
    meta?.platform === 'xhs' || copyKind === 'xhs' || XHS_TOKEN_RE.test(folderBase);
  return isScLocale && !isXhsPack;
}

/**
 * Return true when an output pack is an English-only guide (e.g. `*-en` or
 * `font_locale: "en"`) that should be published exclusively under `/en/travel`.
 */
export function isEnglishOnlyPack(packOrFolder, slides = null) {
  const folder = typeof packOrFolder === 'string' ? packOrFolder : (packOrFolder?.folder ?? '');
  const meta = slides ?? (typeof packOrFolder === 'object' ? (packOrFolder?.slides ?? null) : null);
  const folderBase = basename(String(folder).trim());
  if (ENGLISH_ONLY_SUFFIX_RE.test(folderBase)) return true;
  const slideSlug = typeof meta?.slug === 'string' ? meta.slug.trim() : '';
  if (slideSlug && ENGLISH_ONLY_SUFFIX_RE.test(slideSlug)) return true;
  const fontLocale =
    typeof meta?.font_locale === 'string' ? meta.font_locale.trim().toLowerCase() : '';
  return fontLocale === 'en';
}

function formatDateFromStat(dirPath) {
  try {
    const st = statSync(dirPath);
    return st.mtime.toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function inspectPackDir(outputDir, folder) {
  if (
    typeof folder !== 'string' ||
    !folder ||
    folder.includes('/') ||
    folder.includes('\\') ||
    folder.includes('..') ||
    folder.includes('\0')
  ) {
    throw new Error(`Unsafe output folder name: ${folder}`);
  }
  const dir = join(outputDir, folder);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    return null;
  }
  const entries = readdirSync(dir);
  const webpFiles = entries
    .filter(name => WEBP_CARD_PATTERN.test(name))
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

  const slidesPath = entries.includes('slides.json') ? join(dir, 'slides.json') : null;
  let copyPath = null;
  let copyKind = null;
  for (const candidate of COPY_CANDIDATES) {
    if (entries.includes(candidate.file)) {
      copyPath = join(dir, candidate.file);
      copyKind = candidate.kind;
      break;
    }
  }

  if (webpFiles.length === 0 || (!slidesPath && !copyPath)) {
    return null;
  }

  const dateMatch = folder.match(DATE_PREFIX_PATTERN);
  const date = dateMatch ? dateMatch[1] : formatDateFromStat(dir);
  let slides = null;
  if (slidesPath) {
    slides = JSON.parse(readFileSync(slidesPath, 'utf8'));
  }
  const platform =
    slides?.platform ?? (copyKind === 'xhs' ? 'xhs' : copyKind === 'threads' ? 'threads' : 'web');
  const isSimplifiedVariant = isSimplifiedVariantPack({ folder, copyKind }, slides);
  const isEnglishOnly = isEnglishOnlyPack({ folder, copyKind }, slides);

  return {
    folder,
    dir,
    date,
    defaultSlug: slugFromFolder(folder),
    platform,
    isSimplifiedVariant,
    isEnglishOnly,
    webpFiles,
    slidesPath,
    copyPath,
    copyKind,
  };
}

/**
 * Scan outputDir (or a single named folder) for valid editorial output packs
 * containing numbered WebP cards and slides.json or copy markdown.
 */
export function discoverOutputPacks(outputDir = DEFAULT_OUTPUT_DIR, { folder, folders } = {}) {
  const root = resolve(outputDir);
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new Error(`Output directory does not exist: ${root}`);
  }
  if (folder) {
    const pack = inspectPackDir(root, folder);
    if (!pack) {
      throw new Error(
        `Folder "${folder}" in ${root} is missing required WebP cards or slides/copy metadata`,
      );
    }
    return [pack];
  }
  const allowedFolders =
    Array.isArray(folders) || folders instanceof Set ? new Set(folders) : null;
  const packs = [];
  for (const name of readdirSync(root).sort()) {
    if (name.startsWith('.') || name.startsWith('_')) continue;
    if (allowedFolders && !allowedFolders.has(name)) continue;
    const pack = inspectPackDir(root, name);
    if (pack) packs.push(pack);
  }
  return packs;
}

function buildImageMetadata(pack, slug, title, slides, convertSc, isEn = false) {
  const items = Array.isArray(slides?.items) ? slides.items : [];
  const routes = Array.isArray(slides?.routes) ? slides.routes : [];
  const hasCheatSheet = Boolean(slides?.cheat_sheet);
  const files = pack.webpFiles.slice(0, 20);

  return files.map((file, idx) => {
    const buf = readFileSync(join(pack.dir, file));
    const { width, height } = readWebpDimensions(buf);
    let alt = '';
    if (idx === 0) {
      alt = isEn ? `${title} cover card` : `${title} 封面圖卡`;
    } else if (idx <= items.length) {
      const item = items[idx - 1];
      const parts = [
        item.index ? String(item.index) : String(idx).padStart(2, '0'),
        normalizeInlineText(item.title, convertSc),
      ];
      const detail = [
        normalizeInlineText(item.zone, convertSc),
        normalizeInlineText(item.hook, convertSc),
      ]
        .filter(Boolean)
        .join(' ');
      alt = detail ? `${parts.join(' ')}${isEn ? ' | ' : '｜'}${detail}` : parts.join(' ');
    } else if (routes.length > 0 && idx <= items.length + routes.length) {
      const route = routes[idx - 1 - items.length];
      alt = [
        normalizeInlineText(route.eyebrow, convertSc),
        normalizeInlineText(route.title, convertSc),
      ]
        .filter(Boolean)
        .join(isEn ? ' | ' : '｜');
    } else if (hasCheatSheet && idx === files.length - 2) {
      alt = normalizeInlineText(
        slides.cheat_sheet.title || (isEn ? `${title} quick reference` : `${title} 速查表`),
        convertSc,
      );
    } else if (idx === files.length - 1 && slides?.cta) {
      alt = isEn ? `${title} closing card` : `${title} 封底圖卡`;
    }
    if (!alt) {
      alt = isEn
        ? `${title} card ${file.replace(/\.webp$/i, '')}`
        : `${title} 圖卡 ${file.replace(/\.webp$/i, '')}`;
    }
    return {
      src: `/posts/${slug}/${file}`,
      alt,
      width,
      height,
    };
  });
}

function buildTableFromPack(slides, convertSc, title, isEn = false) {
  if (slides?.cheat_sheet?.rows?.length) {
    const sheet = slides.cheat_sheet;
    const rawCols = Array.isArray(sheet.columns) && sheet.columns.length === 3
      ? sheet.columns.map(c => normalizeInlineText(c, convertSc))
      : isEn
        ? ['Spot / Area', 'Must-Order', 'Hours & Tips']
        : ['店名／區域', '招牌必點', '營業與重點提醒'];
    const rows = sheet.rows.map(row => {
      const shop = normalizeInlineText(row.shop, convertSc);
      const area = normalizeInlineText(row.area, convertSc);
      const nameArea = area
        ? isEn
          ? `${shop} (${area})`
          : `${shop}（${area}）`
        : shop;
      return [
        nameArea || normalizeInlineText(row.index, convertSc) || '-',
        normalizeInlineText(row.dish, convertSc) || '-',
        normalizeInlineText(row.tip, convertSc) || '-',
      ];
    });
    return {
      caption: normalizeInlineText(
        sheet.title || (isEn ? `${title} — Quick Reference` : `${title} 速查總表`),
        convertSc,
      ),
      columns: rawCols,
      rows,
    };
  }
  if (Array.isArray(slides?.items) && slides.items.length > 0) {
    return {
      caption: isEn ? `${title} — Quick Reference` : `${title} 重點速查表`,
      columns: isEn
        ? ['No.', 'Spot / Area', 'Highlights', 'Address & Hours']
        : ['編號', '名稱／區域', '必看亮點', '地址與實用資訊'],
      rows: slides.items.map((item, idx) => [
        String(item.index ?? String(idx + 1).padStart(2, '0')),
        [
          normalizeInlineText(item.title, convertSc),
          normalizeInlineText(item.zone, convertSc),
        ]
          .filter(Boolean)
          .join(isEn ? ' · ' : '｜'),
        normalizeInlineText(item.hook, convertSc) || '-',
        normalizeInlineText(item.tag_value, convertSc) || '-',
      ]),
    };
  }
  return null;
}

function buildMerchantComparisonSection(city, region, title, isEn = false) {
  const placeLabel = city || region || title;
  const isTaiwan = region === '台灣' || region === 'Taiwan';
  if (isEn) {
    if (isTaiwan) {
      return {
        heading: `${placeLabel} Tickets, Transit & eSIM Comparison`,
        paragraphs: [
          {
            text: `When planning your ${placeLabel} trip, compare rail combos, local attraction e-tickets, and instant eSIMs ahead of time, and carry NTD cash for neighborhood food stalls:`,
          },
        ],
        table: {
          caption: `${placeLabel} transit, tickets & eSIM comparison`,
          columns: ['Platform / Option', 'Best For', 'Recommended Bookings', 'Ideal Traveler'],
          rows: [
            [
              'Klook',
              'Taiwan HSR combos, theme parks, hot springs, and guided day tours with instant QR redemption',
              `${placeLabel} day tours, theme parks, hot springs, and HSR passes`,
              'Travelers who want mobile QR vouchers and bundle discounts',
            ],
            [
              'KKday',
              'Local day tours, private transfers, and curated Taiwan food gifts',
              `${placeLabel} day trips, airport transfers, and local sets`,
              'Visitors pairing city food walks with nearby day excursions',
            ],
            [
              'Airalo',
              'Taiwan 5G travel eSIM with instant QR activation and no SIM swap',
              'Live maps, queue tracking, and checking local opening hours',
              'International visitors needing reliable data from landing',
            ],
            [
              'Walk-in & Cash',
              'Most authentic counter and night-market experience cooked to order',
              'Local alley stalls and traditional eateries (bring NTD small bills)',
              'Food travelers exploring neighborhood streets at their own pace',
            ],
          ],
        },
      };
    }

    return {
      heading: `${placeLabel} Tickets, Hotels & eSIM Comparison`,
      paragraphs: [
        {
          text: `Before visiting ${placeLabel}, compare attraction tickets, central hotels, and instant eSIMs in advance to skip lines and lock in availability:`,
        },
      ],
      table: {
        caption: `${placeLabel} booking & eSIM platform comparison`,
        columns: ['Platform / Option', 'Best For', 'Recommended Bookings', 'Ideal Traveler'],
        rows: [
          [
            'Trip.com',
            'Central hotels, flights, and attraction tickets with broad payment options',
            `${placeLabel} hotels, transit tickets, and attraction passes`,
            'Independent travelers comparing stays and tickets in one place',
          ],
          [
            'Klook',
            'Attraction e-tickets and transit passes with fast QR entry',
            `${placeLabel} signature tickets, transit cards, and experiences`,
            'Visitors who prefer instant mobile tickets over ticket windows',
          ],
          [
            'KKday',
            'Airport transfers, private drivers, and small-group day tours',
            `${placeLabel} airport pickups and surrounding day trips`,
            'Families and small groups simplifying cross-city transfers',
          ],
          [
            'Airalo',
            'Instant QR travel eSIM with no physical SIM card swap',
            `${placeLabel} navigation, translation, and live transit lookup`,
            'Travelers wanting seamless data immediately upon arrival',
          ],
        ],
      },
    };
  }
  if (isTaiwan) {
    return {
      heading: `${placeLabel}順遊交通票券與旅遊上網比較`,
      paragraphs: [
        {
          text: `規劃${placeLabel}行程時，跨縣市高鐵國旅聯票、在地景點體驗與旅遊行動上網可透過以下平台提前比價預訂，現場老店與市場小吃則建議備妥台幣現金零錢：`,
        },
      ],
      table: {
        caption: `${placeLabel}自由行票券、交通與上網管道比較`,
        columns: ['平台／管道', '主要優勢', '推薦預訂項目', '適合對象'],
        rows: [
          [
            'Klook',
            '高鐵國旅聯票、主題樂園、泡湯與一日遊電子票一站式比價，QR 憑證即買即用',
            `${placeLabel}熱門一日遊、主題樂園、溫泉湯屋與高鐵聯票`,
            '想省交通與門票預算、偏好行動憑證的旅人',
          ],
          [
            'KKday',
            '繁體中文客服與在地一日遊、包車、伴手禮選項豐富',
            `${placeLabel}周邊一日遊、接駁交通與特色體驗`,
            '想把美食清單串聯周邊景點與接送者',
          ],
          [
            'Airalo',
            '台灣 5G 高速旅遊 eSIM，落地掃碼即連免換實體卡',
            '跨區查地圖導航、排隊叫號與即時公休資訊',
            '海外旅客或需要穩定行動上網的自由行旅人',
          ],
          [
            '現場走訪與現金準備',
            '保有最地道現場體驗，老店與夜市攤位多採現點現做',
            '名單內各店現場點餐與排隊（建議備妥現金零錢）',
            '深入在地街區與市場探索的美食旅人',
          ],
        ],
      },
    };
  }

  return {
    heading: `${placeLabel}行前訂票、住宿與旅遊上網管道比較`,
    paragraphs: [
      {
        text: `安排${placeLabel}自由行，門票、交通接駁、市中心住宿與免換卡 eSIM 建議提前在常用平台比價預訂，避免現場排隊或臨時客滿：`,
      },
    ],
    table: {
      caption: `${placeLabel}自由行訂票、住宿與上網平台比較`,
      columns: ['平台／管道', '主要優勢', '推薦預訂項目', '適合對象'],
      rows: [
        [
          'Trip.com',
          '機票、市中心飯店與熱門景點門票一站式比價，支援多元付款',
          `${placeLabel}住宿比價、交通票券與景點門票`,
          '想一次搞定機酒與行程比價的自由行旅人',
        ],
        [
          'Klook',
          '海外景點電子票與交通周遊券品項齊全，掃 QR Code 快速入場',
          `${placeLabel}必玩門票、交通卡與特色體驗`,
          '想免現場排隊購票、重視即買即用體驗者',
        ],
        [
          'KKday',
          '繁體中文客服支援，機場專車接送與在地一日遊選擇多元',
          `${placeLabel}機場接送、市區包車與近郊一日團`,
          '親子同行或不想煩惱跨區轉乘的旅人',
        ],
        [
          'Airalo',
          '免換實體 SIM 卡，掃碼安裝落地即連高速網路',
          `${placeLabel}行程導航、即時查排隊與翻譯上網`,
          '重視落地不斷線與免租借 Wi-Fi 機的旅客',
        ],
      ],
    },
  };
}

export const STATION_SLUG_MAP = Object.freeze({
  'taipei-bridge-food': 'taipei-bridge',
  'taipei-dingxi-food': 'dingxi',
  'taipei-jingmei-food': 'jingmei',
  'taipei-mrt-tech-building': 'technology-building',
  'taipei-mrt-xingtian-temple': 'xingtian-temple',
  'taipei-mrt-zhongxiao-xinsheng': 'zhongxiao-xinsheng',
  'taipei-nanjing-sanmin-food': 'nanjing-sanmin',
  'taipei-shandao-temple-food': 'shandao-temple',
  'taipei-shipai-food': 'shipai',
  'taipei-songjiang-nanjing-food': 'songjiang-nanjing',
  'taipei-taipower-building-food': 'taipower-building',
  'taipei-technology-building-food': 'technology-building',
  'taipei-xingtiangong-food': 'xingtian-temple',
  'taipei-xingtiangong-locals-en': 'xingtian-temple',
  'taipei-xinyi-anhe-food': 'xinyi-anhe',
  'taipei-yongchun-food': 'yongchun',
  'taipei-yuanshan-food': 'yuanshan',
  'taipei-zhongshan-elementary-food': 'zhongshan-elementary-school',
  'taipei-zhongxiao-dunhua-food': 'zhongxiao-dunhua',
  'taipei-zhongxiao-xinsheng-food': 'zhongxiao-xinsheng',
});

export function resolveStationSlug(slug) {
  if (typeof slug !== 'string' || !slug.trim()) return null;
  const normalized = slug.trim().toLowerCase();
  if (Object.hasOwn(STATION_SLUG_MAP, normalized)) return STATION_SLUG_MAP[normalized];
  const candidate = normalized.match(/^taipei-(?:mrt-)?([a-z0-9-]+?)(?:-food)?$/)?.[1];
  if (!candidate) return null;
  return (
    getNetworkStation(candidate)?.slug ??
    getNetworkStation(`taipei-${candidate}`)?.slug ??
    null
  );
}

function normalizeAuditShopKey(name, convertSc = false) {
  const base = normalizeInlineText(name, convertSc).toLowerCase();
  return base.replace(/[\s\u3000\-－—–・·（）()【】「」『』.,、/\\|:：]/g, '');
}

function isValidLatLng(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

const PIN_THUMBNAIL_WIDTH = 320;
const PIN_THUMBNAIL_QUALITY = 78;
const PIL_PIN_THUMB_SCRIPT = [
  'import sys',
  'from PIL import Image, ImageOps',
  'src, dst, width, quality = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])',
  'with Image.open(src) as im:',
  '    im = ImageOps.exif_transpose(im).convert("RGB")',
  '    w, h = im.size',
  '    if w > width:',
  '        nh = max(1, round(h * width / w))',
  '        im = im.resize((width, nh), Image.Resampling.LANCZOS)',
  '    im.save(dst, format="WEBP", quality=quality, method=6)',
].join('\n');

function resolvePackBgSource(packDir, bgRelPath) {
  if (!packDir || typeof bgRelPath !== 'string') return null;
  const trimmed = bgRelPath.trim();
  if (
    !trimmed ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('\\') ||
    trimmed.includes('\0') ||
    trimmed.includes('..')
  ) {
    return null;
  }
  const root = resolve(packDir);
  const candidate = resolve(root, trimmed);
  if (!candidate.startsWith(root + sep)) return null;
  try {
    return existsSync(candidate) && statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

export function generatePinThumbnail(srcPath, dstPath) {
  if (/\.webp$/i.test(srcPath) && existsSync(srcPath)) {
    try {
      const dims = readWebpDimensions(readFileSync(srcPath));
      if (dims.width <= PIN_THUMBNAIL_WIDTH + 80) {
        copyFileSync(srcPath, dstPath);
        if (existsSync(dstPath) && statSync(dstPath).size > 0) return true;
      }
    } catch {
      // Fall through to re-encode attempts
    }
  }
  const attempts = [
    [
      'python3',
      ['-c', PIL_PIN_THUMB_SCRIPT, srcPath, dstPath, String(PIN_THUMBNAIL_WIDTH), String(PIN_THUMBNAIL_QUALITY)],
    ],
    [
      'cwebp',
      ['-quiet', '-resize', String(PIN_THUMBNAIL_WIDTH), '0', '-q', String(PIN_THUMBNAIL_QUALITY), srcPath, '-o', dstPath],
    ],
    [
      'ffmpeg',
      ['-y', '-v', 'error', '-i', srcPath, '-vf', `scale=${PIN_THUMBNAIL_WIDTH}:-2`, '-c:v', 'libwebp', '-q:v', String(PIN_THUMBNAIL_QUALITY), dstPath],
    ],
  ];
  for (const [cmd, args] of attempts) {
    try {
      execFileSync(cmd, args, { stdio: 'ignore' });
      if (existsSync(dstPath) && statSync(dstPath).size > 0) return true;
    } catch {
      // Try next local image tool
    }
  }
  return false;
}

function resolvePackPinSource(packDir, bgRelPath, pinFile) {
  const realBg = resolvePackBgSource(packDir, bgRelPath);
  if (realBg) return realBg;
  if (!packDir || !pinFile) return null;
  const prebuiltPin = join(packDir, pinFile);
  return existsSync(prebuiltPin) && statSync(prebuiltPin).isFile() ? prebuiltPin : null;
}

function collectPlannedPinSources(pack) {
  if (!pack?.slidesPath || !existsSync(pack.slidesPath)) return [];
  let slides;
  try {
    slides = JSON.parse(readFileSync(pack.slidesPath, 'utf8'));
  } catch {
    return [];
  }
  if (!Array.isArray(slides?.items)) return [];
  const entries = [];
  for (let idx = 0; idx < slides.items.length; idx += 1) {
    const item = slides.items[idx];
    const pinFile = `pin-${String(idx + 1).padStart(2, '0')}.webp`;
    const srcPath = resolvePackPinSource(pack.dir, item?.bg, pinFile);
    if (!srcPath) continue;
    const fallbackCardFile = `${String(idx + 2).padStart(2, '0')}.webp`;
    entries.push({
      idx,
      pinFile,
      srcPath,
      fallbackCardFile: pack.webpFiles.includes(fallbackCardFile) ? fallbackCardFile : null,
    });
  }
  return entries;
}

function loadAuditPlacesIndex(packDir, convertSc = false) {
  const byKey = new Map();
  if (!packDir) return byKey;
  const auditPath = join(packDir, 'places-open-audit.json');
  if (!existsSync(auditPath)) return byKey;
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(auditPath, 'utf8'));
  } catch {
    return byKey;
  }
  const items = Array.isArray(parsed?.items) ? parsed.items : [];
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    if (item.ok === false && item.business_status !== 'OPERATIONAL') continue;
    const rawPlaceId = typeof item.place_id === 'string' ? item.place_id.trim() : '';
    const placeId = rawPlaceId && !/google/i.test(rawPlaceId) ? rawPlaceId : undefined;
    const rating =
      typeof item.rating === 'number' && Number.isFinite(item.rating) && item.rating >= 0 && item.rating <= 5
        ? item.rating
        : undefined;
    const reviewCount =
      typeof item.user_rating_count === 'number' &&
      Number.isInteger(item.user_rating_count) &&
      item.user_rating_count >= 0
        ? item.user_rating_count
        : undefined;
    const hours = Array.isArray(item.weekday_hours)
      ? item.weekday_hours
          .map(line => normalizeInlineText(line, convertSc))
          .filter(Boolean)
      : [];
    const formattedAddress =
      typeof item.formatted_address === 'string'
        ? normalizeTaiwanAddress(normalizeInlineText(item.formatted_address, convertSc))
        : '';
    const hasCoords = isValidLatLng(item.lat, item.lng);
    const record = {
      ...(placeId ? { placeId } : {}),
      ...(rating !== undefined ? { rating } : {}),
      ...(reviewCount !== undefined ? { reviewCount } : {}),
      ...(hours.length > 0 ? { hours } : {}),
      ...(formattedAddress ? { formattedAddress } : {}),
      ...(hasCoords ? { lat: item.lat, lng: item.lng } : {}),
    };
    if (Object.keys(record).length === 0) continue;
    for (const rawKey of [item.title, item.display_name]) {
      if (typeof rawKey !== 'string' || !rawKey.trim()) continue;
      for (const flag of [false, true]) {
        const key = normalizeAuditShopKey(rawKey, flag);
        if (key && !byKey.has(key)) byKey.set(key, record);
      }
    }
  }
  return byKey;
}

/**
 * Build a schema-valid `content/travel/<slug>.json` record from an output pack.
 */
export function buildTravelGuideFromPack(pack, options = {}) {
  const slug = options.slug ?? pack.defaultSlug;
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error(`Invalid travel guide slug: ${slug}`);
  }
  const slides = pack.slidesPath ? JSON.parse(readFileSync(pack.slidesPath, 'utf8')) : null;
  const rawCopy = pack.copyPath ? readFileSync(pack.copyPath, 'utf8') : '';
  const parsedCopy = parseCopyMarkdown(rawCopy);
  const isEn = isEnglishOnlyPack(pack, slides);
  const convertSc = !isEn && isSimplifiedPack(pack, slides);
  const auditByName = loadAuditPlacesIndex(pack.dir, convertSc);

  let canonicalThreadsUrl = null;
  if (typeof options.threadsUrl === 'string' && options.threadsUrl.trim()) {
    const trimmedThreadsUrl = options.threadsUrl.trim();
    const match = trimmedThreadsUrl.match(THREADS_URL_PATTERN);
    if (!match) {
      throw new Error(
        'Invalid --threads-url: expected https://www.threads.com/@savvysave_/post/<CODE>',
      );
    }
    canonicalThreadsUrl = `https://www.threads.com/@savvysave_/post/${match[1]}`;
  }
  const stationSlug =
    typeof options.stationSlug === 'string' && options.stationSlug.trim()
      ? options.stationSlug.trim()
      : resolveStationSlug(slug);

  const rawTitle =
    slides?.title ||
    parsedCopy.heading ||
    (Array.isArray(slides?.cover?.title_lines) ? slides.cover.title_lines.join(' ') : '') ||
    slug;
  const title = normalizeInlineText(rawTitle, convertSc).replace(/^[｜|]\s*/, '') || slug;

  const stamp = normalizeInlineText(slides?.cover?.stamp ?? '', convertSc);
  const locText = [
    title,
    ...(slides?.items ?? []).map(i => normalizeInlineText(i.zone ?? '', convertSc)),
    slug,
  ].join(' ');
  const { city, region } = inferLocation(locText, stamp, isEn);
  const date = options.date ?? pack.date;
  if (!date || Number.isNaN(Date.parse(date))) {
    throw new Error(`Invalid guide date: ${date}`);
  }

  const subtitle = normalizeInlineText(slides?.cover?.subtitle ?? '', convertSc);
  const itemNames = (slides?.items ?? [])
    .map(i => normalizeInlineText(i.title, convertSc))
    .filter(Boolean);
  let description = '';
  if (isEn) {
    if (subtitle && itemNames.length > 0) {
      description = `Curated picks for ${title}, featuring ${itemNames.slice(0, 6).join(', ')} — ${subtitle}.`;
    } else if (itemNames.length > 0) {
      description = `Curated local guide to ${title}, featuring ${itemNames.slice(0, 6).join(', ')} with addresses and opening hours.`;
    } else {
      description = `Curated visual guide and practical tips for ${title}.`;
    }
  } else if (subtitle && itemNames.length > 0) {
    description = `整理${title}重點名單，包含${itemNames.slice(0, 6).join('、')}，涵蓋${subtitle}與實用營業及順遊提醒。`;
  } else if (parsedCopy.mainPost) {
    const firstPara = parsedCopy.mainPost
      .split(/\n{2,}/)
      .map(p => normalizeInlineText(p, convertSc))
      .find(p => p.length > 12 && !p.startsWith('《'));
    description = firstPara ? firstPara.slice(0, 160) : `${title}完整攻略與圖卡整理。`;
  } else {
    description = `${title}完整圖卡清單、重點整理與實用提醒。`;
  }

  const images = buildImageMetadata(pack, slug, title, slides, convertSc, isEn);

  const tipParagraphs = [];
  const tipIndexByText = new Map();
  const pushTipParagraph = para => {
    if (!para.text) return;
    const existingIdx = tipIndexByText.get(para.text);
    if (existingIdx !== undefined) {
      if (para.links?.length) {
        const existing = tipParagraphs[existingIdx];
        const existingHrefs = new Set((existing.links ?? []).map(l => l.href));
        const mergedLinks = [...(existing.links ?? [])];
        for (const link of para.links) {
          if (!existingHrefs.has(link.href)) {
            existingHrefs.add(link.href);
            mergedLinks.push(link);
          }
        }
        existing.links = mergedLinks;
      }
      return;
    }
    tipIndexByText.set(para.text, tipParagraphs.length);
    tipParagraphs.push(para);
  };

  const linkCounter = { value: 0 };
  for (const tip of parsedCopy.tips) {
    const normalizedTip = normalizeInlineText(tip, convertSc);
    if (!normalizedTip) continue;
    pushTipParagraph(
      buildParagraphFromText(normalizedTip, {
        isEn,
        selfSlug: slug,
        dropIfSelfLinkOnly: true,
        linkCounter,
      }),
    );
  }

  const appendixLinks = (parsedCopy.appendixLinks ?? []).filter(
    entry => !isSelfGuideLink(entry.href, slug),
  );
  const appendixByIndex = new Map();
  for (const entry of appendixLinks) {
    if (!entry.index) continue;
    const bucket = appendixByIndex.get(entry.index) ?? [];
    bucket.push(entry);
    appendixByIndex.set(entry.index, bucket);
  }
  const attachedAppendixHrefs = new Set();

  const tldr = [];
  if (subtitle) tldr.push(isEn ? `Highlights: ${subtitle}.` : `核心亮點：${subtitle}。`);
  if (slides?.cheat_sheet?.subtitle) {
    tldr.push(normalizeInlineText(slides.cheat_sheet.subtitle, convertSc));
  }
  if (itemNames.length > 0) {
    tldr.push(
      isEn
        ? `Includes ${itemNames.length} curated picks: ${itemNames.join(', ')}.`
        : `本篇完整收錄 ${itemNames.length} 個精選重點：${itemNames.join('、')}。`,
    );
  }
  for (const para of tipParagraphs) {
    if (tldr.length >= 5) break;
    if (!para.text || /[:：]$/.test(para.text) || tldr.includes(para.text)) continue;
    tldr.push(para.text);
  }

  const sections = [];
  const table = buildTableFromPack(slides, convertSc, title, isEn);
  if (table) {
    const introText = slides?.cheat_sheet?.subtitle
      ? normalizeInlineText(slides.cheat_sheet.subtitle, convertSc)
      : isEn
        ? `Quick overview of ${title} with neighborhood exits, must-order dishes, and opening hours.`
        : `以下先用一覽表整理${title}的區域、必點亮點與營業重點，方便出發前快速核對。`;
    sections.push({
      heading: isEn ? `${title} — Quick Reference` : `${title}速查總表`,
      paragraphs: [{ text: introText }],
      table,
    });
  }

  const structuredPlaces = [];
  if (Array.isArray(slides?.items) && slides.items.length > 0) {
    const paragraphs = slides.items.map((item, idx) => {
      const num = String(item.index ?? String(idx + 1).padStart(2, '0'));
      const normalizedIdx = num.replace(/^0+/, '').padStart(2, '0');
      const name = normalizeInlineText(item.title, convertSc);
      const zone = normalizeInlineText(item.zone, convertSc);
      const hook = normalizeInlineText(item.hook, convertSc);
      const desc = normalizeInlineText(item.desc, convertSc);
      const tagLabel = normalizeInlineText(item.tag_label || (isEn ? 'Info' : '資訊'), convertSc);
      const tagValue = normalizeInlineText(item.tag_value, convertSc);
      const contrast = normalizeInlineText(item.contrast_tag, convertSc);

      let para;
      if (isEn) {
        const header = zone ? `${num} ${name} (${zone})` : `${num} ${name}`;
        const pieces = [header];
        if (hook) pieces.push(`Must-try: ${hook}`);
        if (contrast) pieces.push(contrast);
        if (desc) pieces.push(desc);
        if (tagValue) pieces.push(`${tagLabel}: ${tagValue}`);
        para = buildParagraphFromText(
          pieces.map(p => p.replace(/[.。]+$/, '')).join('. ') + '.',
          { isEn: true, selfSlug: slug, linkCounter },
        );
      } else {
        const header = zone ? `${num} ${name}（${zone}）` : `${num} ${name}`;
        const pieces = [header];
        if (hook) pieces.push(`主打：${hook}`);
        if (contrast) pieces.push(contrast);
        if (desc) pieces.push(desc);
        if (tagValue) pieces.push(`${tagLabel}：${tagValue}`);
        para = buildParagraphFromText(pieces.join('。').replace(/。。+/g, '。'), {
          isEn: false,
          selfSlug: slug,
          linkCounter,
        });
      }

      const matchedAppendix = appendixByIndex.get(normalizedIdx) ?? [];
      let primaryAffiliateLink = null;
      if (matchedAppendix.length > 0) {
        const seenHrefs = new Set((para.links ?? []).map(l => l.href));
        const mergedLinks = [...(para.links ?? [])];
        for (const entry of matchedAppendix) {
          const normalizedHref = normalizeAffiliateUrlForWeb(entry.href, {
            slug,
            index: ++linkCounter.value,
          });
          if (!seenHrefs.has(normalizedHref)) {
            seenHrefs.add(normalizedHref);
            mergedLinks.push({
              label: inferLinkLabel(new URL(normalizedHref), isEn),
              href: normalizedHref,
            });
          }
          if (!primaryAffiliateLink) {
            const resolved = resolveAffiliateParagraphLink(normalizedHref, { slug, index: idx + 1 });
            if (resolved) primaryAffiliateLink = resolved;
          }
          attachedAppendixHrefs.add(entry.href);
        }
        if (mergedLinks.length > 0) {
          para.links = mergedLinks;
        }
      }

      if (name) {
        const audit =
          auditByName.get(normalizeAuditShopKey(name, false)) ??
          auditByName.get(normalizeAuditShopKey(item.title, convertSc)) ??
          null;
        const pinFile = `pin-${String(idx + 1).padStart(2, '0')}.webp`;
        const pinSource = resolvePackPinSource(pack.dir, item.bg, pinFile);
        const fallbackCardFile = `${String(idx + 2).padStart(2, '0')}.webp`;
        const photoSrc = pinSource
          ? `/posts/${slug}/${pinFile}`
          : pack.webpFiles.includes(fallbackCardFile)
            ? `/posts/${slug}/${fallbackCardFile}`
            : undefined;
        const addrText = audit?.formattedAddress || tagValue || zone || `${city} ${name}`;
        const curationText = [hook, desc].filter(Boolean).join(isEn ? '. ' : '。') || name;
        const merchant = primaryAffiliateLink?.merchant ?? null;
        const ticketLabels =
          merchant === 'tripcom'
            ? { zh: 'Trip.com 查即時房價', en: 'Check Live Rates on Trip.com' }
            : merchant === 'kkday'
              ? { zh: 'KKday 查優惠票價', en: 'Check Tickets on KKday' }
              : merchant === 'airalo'
                ? { zh: 'Airalo 購買 eSIM', en: 'Get eSIM on Airalo' }
                : { zh: 'Klook 查優惠票價', en: 'Check Tickets on Klook' };
        const itemLocText = audit?.formattedAddress || `${zone || ''} ${tagValue || ''}`;
        const matchedRule = LOCATION_RULES.find((rule) => rule.pattern.test(itemLocText));
        const itemCity = matchedRule
          ? (isEn ? matchedRule.cityEn : matchedRule.city)
          : city;
        structuredPlaces.push({
          name,
          nameEn: name,
          localName: name,
          localAddress: addrText,
          ...(zone ? { metro: zone, metroEn: zone } : {}),
          category:
            zone ||
            (merchant === 'tripcom'
              ? '精選住宿'
              : merchant
                ? '精選票券'
                : isEn
                  ? 'Curated Pick'
                  : '精選推薦'),
          categoryEn:
            zone ||
            (merchant === 'tripcom'
              ? 'Curated Stay'
              : merchant
                ? 'Curated Ticket'
                : 'Curated Pick'),
          curation: curationText,
          curationEn: curationText,
          mapHref: `https://maps.apple.com/?q=${encodeURIComponent(`${name} ${itemCity}`)}`,
          mapLabel: 'Apple 地圖查看位置',
          mapLabelEn: 'Open in Apple Maps',
          ...(primaryAffiliateLink
            ? {
                ticketHref: primaryAffiliateLink.href,
                ticketLabel: ticketLabels.zh,
                ticketLabelEn: ticketLabels.en,
              }
            : {}),
          ...(photoSrc ? { photoSrc } : {}),
          ...(audit ?? {}),
        });
      }

      return para;
    });
    sections.push({
      heading: isEn ? `All ${slides.items.length} Curated Picks` : `精選 ${slides.items.length} 大重點完整介紹`,
      paragraphs,
    });
  }

  for (const entry of appendixLinks) {
    if (attachedAppendixHrefs.has(entry.href)) continue;
    const labelText = normalizeInlineText(entry.label, convertSc);
    const normalizedHref = normalizeAffiliateUrlForWeb(entry.href, {
      slug,
      index: ++linkCounter.value,
    });
    const linkLabel = inferLinkLabel(new URL(normalizedHref), isEn);
    pushTipParagraph({
      text: labelText || (isEn ? `${linkLabel} (official link)` : `${linkLabel}（官方連結）`),
      links: [{ label: linkLabel, href: normalizedHref }],
    });
  }

  if (Array.isArray(slides?.routes) && slides.routes.length > 0) {
    const routeParagraphs = slides.routes.map(route => {
      const heading = [
        normalizeInlineText(route.eyebrow, convertSc),
        normalizeInlineText(route.title, convertSc),
      ]
        .filter(Boolean)
        .join(isEn ? ' | ' : '｜');
      const sub = normalizeInlineText(route.subtitle, convertSc);
      const tipTexts = (route.tips ?? [])
        .map(t => {
          const pill = normalizeInlineText(t.pill, convertSc);
          const body = normalizeInlineText(t.text, convertSc);
          return pill ? `${pill}${isEn ? ': ' : '：'}${body}` : body;
        })
        .filter(Boolean);
      const target = normalizeInlineText(route.tag_value, convertSc);
      if (isEn) {
        return buildParagraphFromText(
          [heading, sub, ...tipTexts, target ? `Best for: ${target}` : '']
            .filter(Boolean)
            .map(p => p.replace(/[.。]+$/, ''))
            .join('. ') + '.',
          { isEn: true, selfSlug: slug },
        );
      }
      return buildParagraphFromText(
        [heading, sub, ...tipTexts, target ? `適用對象：${target}` : '']
          .filter(Boolean)
          .join('。')
          .replace(/。。+/g, '。'),
        { isEn: false, selfSlug: slug },
      );
    });
    sections.push({
      heading: isEn ? 'Suggested Routes & Order' : '推薦動線與行程順序',
      paragraphs: routeParagraphs,
    });
  }

  if (sections.length === 0) {
    const fallbackParas = parsedCopy.mainPost
      .split(/\n{2,}/)
      .map(p => normalizeInlineText(p, convertSc))
      .filter(p => p && !/^#/.test(p))
      .map(text => buildParagraphFromText(text, { isEn, selfSlug: slug }))
      .filter(p => p.text);
    sections.push({
      heading: isEn ? `${title} Overview` : `${title}重點整理`,
      paragraphs: fallbackParas.length > 0 ? fallbackParas : [{ text: description }],
    });
  }

  if (tipParagraphs.length > 0) {
    sections.push({
      heading: isEn ? 'Practical Tips & Local Pitfalls' : '出發前實用提醒與避坑重點',
      paragraphs: tipParagraphs,
    });
  }

  sections.push(buildMerchantComparisonSection(city, region, title, isEn));

  const faqs = [];
  if (tipParagraphs.length > 0) {
    faqs.push({
      q: isEn
        ? `What should I know before visiting the spots in ${title}?`
        : `前往${title}名單前有哪些一定要注意的公休或排隊提醒？`,
      a: tipParagraphs
        .slice(0, 3)
        .map(p => p.text)
        .join(' '),
    });
  }
  if (itemNames.length > 0) {
    faqs.push({
      q: isEn ? `Which spots are included in ${title}?` : `${title}主要收錄哪些地點或重點？`,
      a: isEn
        ? `This guide covers ${itemNames.join(', ')}, with exact addresses, opening hours, and visual guide cards above.`
        : `本篇收錄 ${itemNames.join('、')}，完整地址、招牌重點與圖卡皆已整理於上方表格與分項說明中。`,
    });
  }

  if (slides?.entry_experiment === 'direct_map_comment2' && (stationSlug || rawCopy.includes('/metro/'))) {
    const targets = [...rawCopy.matchAll(/https:\/\/savvy\.jeezlabs\.io\/metro\/([a-z0-9-]+)(?=[?\s]|$)/g)];
    if (!stationSlug || targets.length !== 1 || targets[0][1] !== stationSlug) {
      throw new Error(`${slug}: expected a single matching metro station URL in comment 2`);
    }
    const rows = [...parsedCopy.mainPost.matchAll(/^(\d{2})[ \t]+([^｜\n]+)｜/gm)];
    if (rows.length !== 6 || rows.some((row, i) =>
      Number(row[1]) !== i + 1 || row[2].trim() !== structuredPlaces[i]?.name)) {
      throw new Error(`${slug}: numbered post names must match all 6 map places in order`);
    }
    if (structuredPlaces.length !== 6 ||
        new Set(structuredPlaces.map(p => p.placeId)).size !== 6 ||
        new Set(structuredPlaces.map(p => p.name)).size !== 6 ||
        structuredPlaces.some(p => !p.placeId || !isValidLatLng(p.lat, p.lng))) {
      throw new Error(`${slug}: expected 6 distinct audited map places with IDs and coordinates`);
    }
  }

  const guide = {
    slug,
    ...(isEn ? { enOnly: true } : {}),
    ...(stationSlug ? { stationSlug } : {}),
    ...(canonicalThreadsUrl ? { threadsUrl: canonicalThreadsUrl } : {}),
    title,
    region,
    city,
    date,
    description,
    images,
    ...(tldr.length > 0 ? { tldr } : {}),
    ...(structuredPlaces.length > 0 ? { places: structuredPlaces } : {}),
    sections,
    ...(faqs.length > 0 ? { faqs } : {}),
    ...(isEn
      ? {
          en: {
            title,
            region,
            city,
            description,
            ...(tldr.length > 0 ? { tldr } : {}),
            sections,
            ...(faqs.length > 0 ? { faqs } : {}),
          },
        }
      : {}),
  };

  return guide;
}

/**
 * Build a schema-valid `content/threads/<CODE>.json` record from an output pack.
 */
export function buildThreadPostFromPack(pack, options = {}) {
  const threadsUrl = options.threadsUrl;
  if (typeof threadsUrl !== 'string' || !THREADS_URL_PATTERN.test(threadsUrl.trim())) {
    throw new Error(
      'Threads sync requires --threads-url matching https://www.threads.com/@savvysave_/post/<CODE>',
    );
  }
  const code = threadsUrl.trim().match(THREADS_URL_PATTERN)[1];
  const canonicalUrl = `https://www.threads.com/@savvysave_/post/${code}`;

  const slug = options.slug ?? pack.defaultSlug;
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error(`Invalid Threads post slug: ${slug}`);
  }

  const slides = pack.slidesPath ? JSON.parse(readFileSync(pack.slidesPath, 'utf8')) : null;
  const rawCopy = pack.copyPath ? readFileSync(pack.copyPath, 'utf8') : '';
  const parsedCopy = parseCopyMarkdown(rawCopy);
  const convertSc = isSimplifiedPack(pack, slides);

  const rawTitle = slides?.title || parsedCopy.heading || slug;
  const title = normalizeInlineText(rawTitle, convertSc).replace(/^[｜|]\s*/, '') || slug;
  const stamp = normalizeInlineText(slides?.cover?.stamp ?? '', convertSc);
  const locText = [
    title,
    ...(slides?.items ?? []).map(i => normalizeInlineText(i.zone ?? '', convertSc)),
    slug,
  ].join(' ');
  const { city, region } = inferLocation(locText, stamp);

  const dateStr = options.date ?? pack.date;
  if (!dateStr || Number.isNaN(Date.parse(dateStr))) {
    throw new Error(`Invalid Threads post date: ${dateStr}`);
  }
  const isoDate = dateStr.includes('T') ? dateStr : `${dateStr}T04:00:00.000Z`;

  let bodyText = parsedCopy.mainPost
    ? sanitizePublicText(convertSc ? toTraditionalZh(parsedCopy.mainPost) : parsedCopy.mainPost)
    : '';
  if (!bodyText && slides?.items?.length) {
    const lines = [`《${title}》`, ''];
    for (const item of slides.items) {
      const idx = item.index ? String(item.index) : '';
      const name = normalizeInlineText(item.title, convertSc);
      const hook = normalizeInlineText(item.hook, convertSc);
      const desc = normalizeInlineText(item.desc, convertSc);
      lines.push(`## ${idx} ${name}${hook ? `｜${hook}` : ''}`.trim());
      if (desc) lines.push(desc);
      lines.push('');
    }
    bodyText = sanitizePublicText(lines.join('\n'));
  }
  if (!bodyText) {
    throw new Error(`Unable to build non-empty Threads text from pack: ${pack.folder}`);
  }

  const images = buildImageMetadata(pack, slug, title, slides, convertSc);

  return {
    code,
    slug,
    region,
    city,
    title,
    url: canonicalUrl,
    date: isoDate,
    text: bodyText,
    images,
  };
}

export function parseArgs(argv) {
  const opts = {
    outputDir: DEFAULT_OUTPUT_DIR,
    repoRoot: process.cwd(),
    folder: null,
    slug: null,
    kind: 'travel',
    threadsUrl: null,
    dryRun: false,
    force: false,
    openPr: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--force') {
      opts.force = true;
    } else if (arg === '--open-pr') {
      opts.openPr = true;
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--output-dir') {
      opts.outputDir = argv[++i];
    } else if (arg === '--repo-root') {
      opts.repoRoot = argv[++i];
    } else if (arg === '--folder') {
      opts.folder = argv[++i];
    } else if (arg === '--slug') {
      opts.slug = argv[++i];
    } else if (arg === '--kind') {
      opts.kind = argv[++i];
    } else if (arg === '--threads-url') {
      opts.threadsUrl = argv[++i];
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  if (opts.kind !== 'travel' && opts.kind !== 'threads') {
    throw new Error(`Invalid --kind "${opts.kind}": expected "travel" or "threads"`);
  }
  if (opts.kind === 'threads' && !opts.threadsUrl) {
    throw new Error('--kind threads requires --threads-url https://www.threads.com/@savvysave_/post/<CODE>');
  }
  return opts;
}

function isGitIgnored(repoRoot, relPath) {
  try {
    execFileSync('git', ['check-ignore', '-q', '--', relPath], {
      cwd: repoRoot,
      stdio: 'ignore',
    });
    return true;
  } catch (err) {
    if (err && typeof err === 'object' && err.status === 1) {
      return false;
    }
    return true;
  }
}

/**
 * Determine which generated paths should be staged for a content-only PR.
 * Skips `lib/editorial.public.json` when it is gitignored (rebuilt in CI/build).
 */
export function resolveStagePaths(repoRoot, syncedResults) {
  const stagePaths = [];
  for (const r of syncedResults) {
    stagePaths.push(r.jsonRelPath, ...r.imageRelPaths);
  }
  const bundleRel = 'lib/editorial.public.json';
  if (existsSync(join(repoRoot, bundleRel)) && !isGitIgnored(repoRoot, bundleRel)) {
    stagePaths.push(bundleRel);
  }
  return stagePaths;
}

/**
 * Resolve a collision-free `content/sync-*` branch name against existing
 * local and remote branch names (case-insensitively for macOS/APFS safety).
 */
export function resolveSyncBranchName(slugs, options = {}) {
  if (!Array.isArray(slugs) || slugs.length === 0) {
    throw new Error('resolveSyncBranchName requires at least one slug');
  }
  for (const slug of slugs) {
    if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug)) {
      throw new Error(`Invalid slug for sync branch: ${slug}`);
    }
  }
  const now = options.now instanceof Date ? options.now : new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const branchSlug = slugs.length === 1 ? slugs[0] : `${dateStamp}-${slugs.length}-packs`;
  const baseName = `content/sync-${branchSlug}`;

  const existing = new Set(
    Array.from(options.existingBranches ?? [], b =>
      String(b)
        .trim()
        .replace(/^refs\/heads\//, '')
        .toLowerCase(),
    ),
  );
  if (!existing.has(baseName)) {
    return baseName;
  }
  for (let suffix = 2; ; suffix++) {
    const candidate = `${baseName}-${suffix}`;
    if (!existing.has(candidate)) {
      return candidate;
    }
  }
}

/**
 * List existing `content/sync-*` branch names across local refs and `origin`
 * so repeated same-day syncs never collide with already-merged remote branches.
 */
export function listExistingSyncBranches(repoRoot, remote = 'origin') {
  const branches = new Set();
  const localOut = execFileSync(
    'git',
    ['for-each-ref', '--format=%(refname:short)', 'refs/heads/content/sync-*'],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  for (const line of localOut.split(/\r?\n/)) {
    const name = line.trim();
    if (name) branches.add(name);
  }
  const remoteOut = execFileSync(
    'git',
    ['ls-remote', '--heads', remote, 'refs/heads/content/sync-*'],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  for (const line of remoteOut.split(/\r?\n/)) {
    const tabIdx = line.indexOf('\t');
    if (tabIdx === -1) continue;
    const ref = line.slice(tabIdx + 1).trim();
    if (ref.startsWith('refs/heads/')) {
      branches.add(ref.slice('refs/heads/'.length));
    }
  }
  return branches;
}

function openContentPullRequest(repoRoot, syncedResults) {
  const slugs = syncedResults.map(r => r.slug);
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);

  const currentBranch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();

  let targetBranch = currentBranch;
  if (currentBranch === 'main' || currentBranch === 'HEAD') {
    const existingBranches = listExistingSyncBranches(repoRoot);
    targetBranch = resolveSyncBranchName(slugs, { now, existingBranches });
    execFileSync('git', ['checkout', '-b', targetBranch], { cwd: repoRoot, stdio: 'inherit' });
  }

  const stagePaths = resolveStagePaths(repoRoot, syncedResults);
  execFileSync('git', ['add', '--', ...stagePaths], { cwd: repoRoot, stdio: 'inherit' });
  const title =
    slugs.length === 1
      ? `content: sync ${slugs[0]} from output pack`
      : `content: sync ${slugs.length} editorial packs (${dateStamp})`;
  execFileSync('git', ['commit', '-m', title], { cwd: repoRoot, stdio: 'inherit' });

  execFileSync('git', ['push', '-u', 'origin', targetBranch], { cwd: repoRoot, stdio: 'inherit' });

  const bodyLines = [
    'Automated content-only sync from Savvy `output/` packs.',
    '',
    '### Synced Packs',
    ...syncedResults.map(
      r => `- \`${r.folder}\` → \`${r.jsonRelPath}\` (${r.imageRelPaths.length} WebP cards)`,
    ),
  ];
  execFileSync(
    'gh',
    ['pr', 'create', '--title', title, '--body', bodyLines.join('\n')],
    { cwd: repoRoot, stdio: 'inherit' },
  );
}

/**
 * Synchronize discovered output packs into content/{travel,threads} and
 * public/posts/<slug>/, validating via validatePostImages and build-editorial.mjs.
 */
export function syncOutputToWeb(rawOptions = {}) {
  const opts = {
    outputDir: DEFAULT_OUTPUT_DIR,
    repoRoot: process.cwd(),
    folder: null,
    folders: null,
    slug: null,
    kind: 'travel',
    threadsUrl: null,
    dryRun: false,
    force: false,
    openPr: false,
    skipBuild: false,
    ...rawOptions,
  };

  const repoRoot = resolve(opts.repoRoot);
  const packs = discoverOutputPacks(opts.outputDir, {
    folder: opts.folder,
    folders: opts.folders,
  });

  if (opts.slug && packs.length > 1) {
    throw new Error('--slug override requires --folder when multiple output packs exist');
  }
  if (opts.kind === 'threads' && packs.length > 1) {
    throw new Error('--kind threads requires --folder when multiple output packs exist');
  }

  const results = [];
  for (const pack of packs) {
    const slug = opts.slug ?? pack.defaultSlug;
    const plannedPins = opts.kind === 'travel' ? collectPlannedPinSources(pack) : [];
    const imageRelPaths = [
      ...pack.webpFiles.slice(0, 20).map(file => `public/posts/${slug}/${file}`),
      ...plannedPins.map(pin => `public/posts/${slug}/${pin.pinFile}`),
    ];
    if (pack.isSimplifiedVariant) {
      results.push({
        folder: pack.folder,
        slug,
        kind: opts.kind,
        action: 'skip',
        reason: 'simplified Chinese variant pack is excluded from website sync',
        jsonRelPath: opts.kind === 'threads' ? '' : `content/travel/${slug}.json`,
        imageRelPaths,
      });
      continue;
    }

    let record;
    let jsonRelPath;
    if (opts.kind === 'threads') {
      record = buildThreadPostFromPack(pack, { slug, threadsUrl: opts.threadsUrl });
      jsonRelPath = `content/threads/${record.code}.json`;
    } else {
      record = buildTravelGuideFromPack(pack, { slug, threadsUrl: opts.threadsUrl });
      jsonRelPath = `content/travel/${record.slug}.json`;
    }

    const jsonAbsPath = join(repoRoot, jsonRelPath);
    const alreadyExists = existsSync(jsonAbsPath);

    if (alreadyExists && !opts.force) {
      results.push({
        folder: pack.folder,
        slug,
        kind: opts.kind,
        action: 'skip',
        reason: 'target JSON already exists (use --force to overwrite)',
        jsonRelPath,
        imageRelPaths,
      });
      continue;
    }

    const action = alreadyExists ? 'overwrite' : 'create';
    const generatedPinRelPaths = [];
    if (!opts.dryRun) {
      const publicDir = join(repoRoot, 'public', 'posts', slug);
      mkdirSync(publicDir, { recursive: true });
      for (const file of pack.webpFiles.slice(0, 20)) {
        copyFileSync(join(pack.dir, file), join(publicDir, file));
      }
      if (opts.kind === 'travel' && plannedPins.length > 0) {
        for (const pin of plannedPins) {
          const dstPath = join(publicDir, pin.pinFile);
          const pinSrc = `/posts/${slug}/${pin.pinFile}`;
          if (generatePinThumbnail(pin.srcPath, dstPath)) {
            generatedPinRelPaths.push(`public/posts/${slug}/${pin.pinFile}`);
          } else if (Array.isArray(record.places)) {
            for (const place of record.places) {
              if (place.photoSrc === pinSrc) {
                if (pin.fallbackCardFile) {
                  place.photoSrc = `/posts/${slug}/${pin.fallbackCardFile}`;
                } else {
                  delete place.photoSrc;
                }
              }
            }
          }
        }
      }
      validatePostImages(record, repoRoot);
      mkdirSync(join(repoRoot, opts.kind === 'threads' ? 'content/threads' : 'content/travel'), {
        recursive: true,
      });
      writeFileSync(jsonAbsPath, JSON.stringify(record, null, 2) + '\n', 'utf8');
    }

    const finalImageRelPaths = opts.dryRun
      ? imageRelPaths
      : [
          ...pack.webpFiles.slice(0, 20).map(file => `public/posts/${slug}/${file}`),
          ...generatedPinRelPaths,
        ];

    results.push({
      folder: pack.folder,
      slug,
      kind: opts.kind,
      action: opts.dryRun ? `dry-run:${action}` : action,
      jsonRelPath,
      imageRelPaths: finalImageRelPaths,
      record,
    });
  }

  const written = results.filter(r => r.action === 'create' || r.action === 'overwrite');
  if (!opts.dryRun && written.length > 0 && !opts.skipBuild) {
    const buildScript = join(repoRoot, 'scripts/build-editorial.mjs');
    if (existsSync(buildScript)) {
      execFileSync(process.execPath, [buildScript], { cwd: repoRoot, stdio: 'inherit' });
    }
  }

  if (opts.openPr && !opts.dryRun && written.length > 0) {
    openContentPullRequest(repoRoot, written);
  }

  return { packs: packs.length, results, writtenCount: written.length };
}

function printHelp() {
  console.log(`Usage: node scripts/sync-output-to-web.mjs [options]

Options:
  --output-dir <path>    Source output directory (default: ${DEFAULT_OUTPUT_DIR})
  --folder <dirName>     Sync one specific output pack folder
  --slug <slug>          Override derived kebab-case slug (requires --folder if >1 pack)
  --kind <travel|threads> Content type to generate (default: travel)
  --threads-url <url>    Required for --kind threads (https://www.threads.com/@savvysave_/post/<CODE>)
  --dry-run              Print planned actions without writing files or touching git
  --force                Overwrite existing JSON and gallery images
  --open-pr              Create branch, commit content files, push, and open PR via gh
  --help                 Show this help message
`);
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return fileURLToPath(import.meta.url) === resolve(entry);
}

if (isDirectRun()) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.help) {
      printHelp();
      process.exit(0);
    }
    const summary = syncOutputToWeb(opts);
    for (const item of summary.results) {
      const detail = item.reason ? ` (${item.reason})` : ` (${item.imageRelPaths.length} images)`;
      console.log(`[${item.action}] ${item.folder} -> ${item.jsonRelPath}${detail}`);
    }
    if (opts.dryRun) {
      console.log(`Dry run complete: inspected ${summary.packs} pack(s), 0 files written.`);
    } else {
      console.log(
        `Sync complete: inspected ${summary.packs} pack(s), wrote ${summary.writtenCount} pack(s).`,
      );
    }
  } catch (err) {
    console.error(`sync-output-to-web error: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
}
