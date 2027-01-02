import { safeTruncate } from './social-places-filter.mjs';

// Updated when the guide itself changes, not on every build or crawl.
export const GUIDE_PAGE_UPDATED_AT = '2026-12-03';
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STATION_UPDATED_AT_OVERRIDES = Object.freeze({
  ximen: '2026-12-28',
  xiangshan: '2026-12-28',
});

export const guideCityName = station => station.city === 'shanghai' ? '上海' : '台北';
export const guideStationName = station => station.station.endsWith('站') ? station.station : `${station.station}站`;
const guideLocationName = station => guideStationName(station).startsWith(guideCityName(station)) ? guideStationName(station) : `${guideCityName(station)}${guideStationName(station)}`;

const AUDIT_SPLIT_RE = /[；;]\s*(?=來源未標更新日|20\d{2}-\d{2}-\d{2}\s*(?:查詢|記錄|核對)|https?:\/\/)/u;

/**
 * Splits visible display copy from trailing verification stamps / raw URLs.
 * Used for both `hours` and `exit_walk` so raw URLs and audit dates never leak into UI.
 */
export function splitAuditField(raw) {
  if (typeof raw !== 'string') return { display: '', record: null };
  const trimmed = raw.trim();
  if (!trimmed) return { display: '', record: null };
  const splitIdx = trimmed.search(AUDIT_SPLIT_RE);
  let display = splitIdx >= 0 ? trimmed.slice(0, splitIdx).trim() : trimmed;
  let hasRecord = splitIdx >= 0;
  if (/https?:\/\/\S+/u.test(display)) {
    display = display.replace(/\s*https?:\/\/\S+/gu, '').replace(/[；;，,、\s]+$/u, '').trim();
    hasRecord = true;
  }
  return {
    display: display || '詳見資料來源',
    record: hasRecord ? trimmed : null,
  };
}

/** Compact exit/walk summary for tables and station cards. */
export function compactExitWalk(raw) {
  const { display } = splitAuditField(raw);
  if (!display || display === '詳見資料來源') return '';
  let cleaned = display
    .replace(/[（(][^）)]*(?:估計|非實測|參考|入口依現場)[^）)]*[）)]/gu, '')
    .replace(/，經[^；;]+；/gu, '，')
    .replace(/^地鐵[0-9／/]+號線/u, '')
    .replace(/[（(]地鐵([0-9A-Za-z]+)通道口[^）)]*[）)]/gu, '$1號口，')
    .replace(/[（(]([0-9A-Za-z]+)口[）)]/gu, '$1號口，')
    .replace(/\s+/g, ' ')
    .replace(/[；;，,、\s]+$/u, '')
    .trim();
  if (cleaned.length <= 28) return cleaned;
  const withoutTrailingParen = cleaned.replace(/[（(][^）)]+[）)]$/u, '').trim();
  if (withoutTrailingParen.length >= 6 && withoutTrailingParen.length <= 28) return withoutTrailingParen;
  const firstSegment = cleaned.split(/[。；;]/u)[0]?.trim();
  if (firstSegment && firstSegment.length >= 6 && firstSegment.length <= 28) return firstSegment;
  return safeTruncate(cleaned, 28);
}

/** Compact hours summary for quick comparison tables. */
export function compactHours(raw) {
  const { display } = splitAuditField(raw);
  if (!display || display === '詳見資料來源') return '';
  const cleaned = display
    .replace(/[（(][^）)]*(?:報導|影片|地圖參考|非外送時段|官方外送表)[^）)]*[）)]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= 42) return cleaned;
  const firstSegment = cleaned.split(/[。；;]/u)[0]?.trim();
  if (firstSegment && firstSegment.length >= 8 && firstSegment.length <= 46) return firstSegment;
  return safeTruncate(cleaned, 41);
}

/** Compact price label for tables (strips trailing source-year notes). */
export function compactPrice(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const cleaned = trimmed
    .replace(/[（(][^）)]*(?:食記|菜單|報導|影片|外送表|基本碗)[^）)]*[）)]/gu, '')
    .replace(/^20\d{2}(?:[-/]\d{2})?\s*(?:官方)?(?:外送表|食記|菜單)?\s*/u, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || trimmed;
}

const SIMPLIFIED_TO_TRADITIONAL = new Map([
  ['园', '園'], ['桥', '橋'], ['静', '靜'], ['黄', '黃'], ['学', '學'],
  ['陆', '陸'], ['汇', '匯'], ['庙', '廟'], ['馆', '館'], ['门', '門'],
  ['湾', '灣'], ['场', '場'], ['东', '東'], ['华', '華'], ['兴', '興'],
  ['万', '萬'], ['广', '廣'], ['龙', '龍'], ['风', '風'], ['头', '頭'],
  ['国', '國'], ['会', '會'], ['台', '台'], ['臺', '台'], ['铁', '鐵'],
  ['线', '線'], ['号', '號'], ['区', '區'], ['义', '義'], ['复', '復'],
]);

function normalizeStationText(text) {
  return [...String(text || '')].map(ch => SIMPLIFIED_TO_TRADITIONAL.get(ch) ?? ch).join('');
}

function extractWalkCue(base) {
  const explicit = base.match(/步行約?\s*[0-9]+(?:[–—-][0-9]+)?\s*分鐘/u)?.[0]?.replace(/\s+/g, '')
    ?? base.match(/走約?\s*[0-9]+(?:[–—-][0-9]+)?\s*分鐘/u)?.[0]?.replace(/^走/u, '步行').replace(/\s+/g, '');
  if (explicit) return explicit;
  const approx = base.match(/(?:出口|號口|口)\s*約\s*([0-9]+(?:[–—-][0-9]+)?)\s*分鐘/u)?.[1];
  return approx ? `步行約${approx}分鐘` : '';
}

function parseExitToken(raw, city, stationName) {
  const { display } = splitAuditField(raw);
  if (!display || display === '詳見資料來源') return { exits: [], primaryLabel: '', walk: '' };
  const base = display.split(/[；;]/u)[0];
  const walk = extractWalkCue(base);

  // Skip exits explicitly belonging to a DIFFERENT named station (e.g. 常熟路站(8口) on 交通大學站)
  const normBase = normalizeStationText(base);
  const mentionedStation = normBase.match(/(?:地鐵[0-9]+號線|捷運)?([^\s（(、,，；;號線]{2,8}站)/u)?.[1]?.replace(/^(?:地鐵|捷運)/u, '');
  const cleanOwn = normalizeStationText(stationName).replace(/站$/u, '');
  const cleanMentioned = (mentionedStation || '').replace(/站$/u, '');
  const isOtherStation = Boolean(
    cleanMentioned && cleanOwn && !cleanMentioned.includes(cleanOwn) && !cleanOwn.includes(cleanMentioned),
  );

  const exits = [];
  let primaryLabel = '';

  const taipeiMatch = base.match(/([0-9A-Za-z]+(?:\s*[、,]\s*[0-9A-Za-z]+)*)\s*號?\s*出口/u);
  if (taipeiMatch) {
    const rawList = taipeiMatch[1].split(/[、,]/u).map(s => s.trim()).filter(Boolean);
    const hasHao = /號\s*出口/u.test(taipeiMatch[0]);
    for (const num of rawList) exits.push({ num, hasHao, kind: 'taipei' });
    primaryLabel = taipeiMatch[0].replace(/\s+/g, '');
  } else {
    const shanghaiMatch = base.match(/\(([0-9A-Za-z]+)口\)|([0-9A-Za-z]+)\s*號口|\(地鐵([0-9A-Za-z]+)通道口/u);
    if (shanghaiMatch) {
      const num = (shanghaiMatch[2] || shanghaiMatch[1] || shanghaiMatch[3]).trim();
      exits.push({ num, hasHao: true, kind: 'shanghai' });
      primaryLabel = `${num}號口`;
    }
  }

  return {
    exits: isOtherStation ? [] : exits,
    primaryLabel,
    walk,
    isOtherStation,
  };
}

function primaryExitInfo(station) {
  const counts = new Map();
  const walkByExit = new Map();
  let fallbackWalkCue = '';
  for (const shop of station.shops ?? []) {
    const raw = shop.exit_walk?.trim();
    if (!raw) continue;
    const base = splitAuditField(raw).display.split(/[；;]/u)[0];
    const taipeiExit = base.match(/([0-9A-Za-z]+(?:\s*[、,]\s*[0-9A-Za-z]+)*\s*號?\s*出口)/u)?.[1]?.replace(/\s+/g, '');
    const shanghaiExit = base.match(/\(([0-9A-Za-z]+口)\)|([0-9A-Za-z]+號口)/u);
    const exitLabel = taipeiExit || (shanghaiExit ? (shanghaiExit[2] || shanghaiExit[1].replace(/口$/u, '號口')) : '');
    const walk = extractWalkCue(base);
    if (exitLabel) {
      counts.set(exitLabel, (counts.get(exitLabel) ?? 0) + 1);
      if (walk && !walkByExit.has(exitLabel)) {
        walkByExit.set(exitLabel, walk);
      }
    } else if (walk && !fallbackWalkCue) {
      fallbackWalkCue = walk;
    }
  }
  const primaryExit = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  const walkCue = primaryExit ? (walkByExit.get(primaryExit) ?? '') : fallbackWalkCue;
  return { primaryExit, walkCue };
}

/**
 * Extracts up to `max` unique exit numbers belonging to this station, ordered by frequency then numeric order.
 * Returns e.g. { exits: ['1', '2'], label: '1・2號出口' } or { exits: ['7'], label: '7號口' }.
 */
export function extractStationExits(station, max = 2) {
  if (!station || !Number.isFinite(max) || max <= 0) return { exits: [], label: '' };
  const limit = Math.floor(max);
  if (limit <= 0) return { exits: [], label: '' };
  const freq = new Map();
  const meta = new Map();
  for (const shop of station.shops ?? []) {
    if (!shop.exit_walk) continue;
    const parsed = parseExitToken(shop.exit_walk, station.city, station.station);
    for (const ex of parsed.exits) {
      freq.set(ex.num, (freq.get(ex.num) ?? 0) + 1);
      if (!meta.has(ex.num)) meta.set(ex.num, ex);
    }
  }
  if (freq.size === 0) return { exits: [], label: '' };
  const ranked = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en', { numeric: true }))
    .slice(0, limit)
    .map(([num]) => num)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  if (ranked.length === 0) return { exits: [], label: '' };
  const sample = meta.get(ranked[0]);
  if (station.city === 'shanghai' || sample?.kind === 'shanghai') {
    return { exits: ranked, label: `${ranked.join('・')}號口` };
  }
  const allNumeric = ranked.every(n => /^\d+$/u.test(n));
  const suffix = allNumeric || sample?.hasHao ? '號出口' : '出口';
  return { exits: ranked, label: `${ranked.join('・')}${suffix}` };
}

const PRICE_NUM_PATTERN = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?';
const PRICE_EXTRACT_RE = new RegExp(
  `(?<![-−A-Za-z])(?:(?:NT|US|HK|TW)?\\$|¥|￥|RMB\\s*)\\s*(${PRICE_NUM_PATTERN})(?![\\d,])(?:\\s*[–—\\-~～]\\s*(?:(?:(?:NT|US|HK|TW)?\\$|¥|￥|RMB\\s*)\\s*)?(${PRICE_NUM_PATTERN})(?![\\d,]))?|(?<![\\d,\\-−])(${PRICE_NUM_PATTERN})(?![\\d,])(?:\\s*[–—\\-~～]\\s*(${PRICE_NUM_PATTERN})(?![\\d,]))?\\s*(?:元|塊)`,
  'giu',
);

/**
 * Extracts numeric meal prices from a single price string (handles single values,
 * shared-currency ranges like `$130–150` or `NT$80~120`, suffix ranges like `80–120元`,
 * and valid single-digit snack prices like `$8` / `9元`, while ignoring bare years like 2025/2026
 * and rejecting negative signs or out-of-range figures like `NT$12,000`).
 */
export function extractPriceNumbers(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  const nums = [];
  const matches = raw.matchAll(PRICE_EXTRACT_RE);
  for (const match of matches) {
    for (const candidate of [match[1], match[2], match[3], match[4]]) {
      if (!candidate) continue;
      const n = Number(candidate.replace(/,/g, ''));
      if (Number.isFinite(n) && n >= 1 && n <= 10000) {
        nums.push(n);
      }
    }
  }
  return nums;
}

/**
 * Extracts numeric meal price floor & ceiling from shop.price strings without matching years like 2025/2026.
 */
export function extractPriceRange(station) {
  const prices = [];
  for (const shop of station.shops ?? []) {
    prices.push(...extractPriceNumbers(shop.price));
  }
  if (!prices.length) return { min: null, max: null, currency: station.city === 'shanghai' ? '¥' : 'NT$', floorLabel: '', rangeLabel: '' };
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const currency = station.city === 'shanghai' ? '¥' : 'NT$';
  const floorLabel = `${currency}${min}起`;
  const rangeLabel = station.city === 'shanghai'
    ? (max > min ? `約¥${min}–${max}` : `約¥${min}起`)
    : (max > min ? `約${min}–${max}元` : `約${min}元起`);
  return { min, max, currency, floorLabel, rangeLabel };
}

/** Optional district/street hook for high-traffic hubs where searchers include the area name. */
export const STATION_AREA_HOOKS = {
  shuanglian: '赤峰街',
  dongmen: '永康街',
  'taipei-101-world-trade-center': '吳興街',
  'raohe-songshan': '饒河夜市',
  ximen: '西門町',
  shilin: '美德街',
  'longshan-temple': '萬華',
  gongguan: '台大公館',
  'zhongxiao-fuxing': '東區',
  'zhongxiao-dunhua': '東區',
  'shanghai-dapuqiao': '田子坊',
  'shanghai-lujiazui': '國金・正大',
  dingxi: '樂華夜市',
  'yongan-market': '四號公園',
  'taipei-bridge': '三和夜市',
  nanshijiao: '興南夜市',
  gangqian: '737巷',
  fuzhong: '湳雅夜市',
  'guangci-fengtian-temple': '福德街',
};

// Exported for backwards-compatibility with unit tests & tooling.
export const STATION_SEO_TITLES = Object.fromEntries([
  'shuanglian', 'taipei-101-world-trade-center', 'shilin', 'xiangshan', 'daan',
  'dongmen', 'houshanpi', 'nangang', 'taipei-main-station', 'nanjing-fuxing',
  'zhongxiao-fuxing', 'longshan-temple', 'gongguan', 'ximen',
  'shanghai-lujiazui', 'shanghai-dapuqiao', 'shanghai-jingan-temple',
].map(slug => [slug, (count, station) => station ? guideTitle(station) : `${slug}美食攻略（2027）${count}家必吃｜Savvy`]));

export function sanitizeDishForDescription(raw) {
  if (typeof raw !== 'string') return '';
  let text = raw.trim();
  if (!text) return '';
  if (/^[0-9一二三四五六七八九十]+號餐$/u.test(text)) return '';
  text = text
    .replace(/[（(]\s*(?:大|中|小)(?:份|碗)?\s*[）)]/gu, '')
    .replace(/[（(][^）)]*(?:\$|NT\$|¥|RMB|元)[^）)]*[）)]/gu, '');
  let prev;
  do {
    prev = text;
    text = text
      .replace(/\s*約\s*$/u, '')
      .replace(/\s*[0-9]+\s*(?:顆|個|入|粒|片|支|串|塊|份|碗)\s*$/u, '')
      .replace(/\s*(?:大份|中份|小份|大碗|中碗|小碗)\s*$/u, '')
      .replace(/\s+[大中小]\s*$/u, '')
      .trim();
  } while (text !== prev);
  return text.replace(/\s+/g, ' ').trim();
}

export const guideHeading = station => {
  if (station && Object.hasOwn(STATION_EXIT_HEADING_OVERRIDES, station.slug)) {
    return STATION_EXIT_HEADING_OVERRIDES[station.slug];
  }
  return `${guideLocationName(station)}美食攻略`;
};

/** Exit-focused H1 headings matching proven high-CTR search demand on priority Taipei stations. */
const STATION_EXIT_HEADING_OVERRIDES = {
  ximen: '西門站6號出口美食｜步行5分鐘內必吃、價格與地圖',
  shilin: '士林捷運站2號出口美食｜早餐、小吃與步行路線',
  shuanglian: '雙連站美食地圖｜1號、2號出口必吃清單',
  'taipei-main-station': '台北車站美食｜依出口分類，不用繞路',
};

/** High-CTR query-matched title overrides for high-impression stations (must keep city + station + 美食攻略 + 2027). */
const STATION_CTR_TITLE_OVERRIDES = {
  ximen: (count, floorLabel) =>
    `西門站6號出口美食攻略（2027）｜台北西門町步行5分鐘內必吃${count}家${floorLabel ? `（${floorLabel}）` : ''}｜Savvy`,
  shilin: (count, floorLabel) =>
    `士林捷運站2號出口美食攻略（2027）｜台北${count}家早餐、小吃與步行路線${floorLabel ? `（${floorLabel}）` : ''}｜Savvy`,
  shuanglian: (count, floorLabel) =>
    `雙連站美食攻略（2027）｜台北1號、2號出口必吃清單${count}家${floorLabel ? `（${floorLabel}）` : ''}｜Savvy`,
  'taipei-main-station': (count, floorLabel) =>
    `台北車站美食攻略（2027）｜依出口分類Z6・M8必吃${count}家${floorLabel ? `（${floorLabel}）` : ''}｜Savvy`,
  'guangci-fengtian-temple': (count, floorLabel) =>
    `台北廣慈／奉天宮站美食攻略（2027）｜1號出口福德街${count}家水煎包・餡餅粥必吃${floorLabel ? `（${floorLabel}）` : ''}｜Savvy`,
};

const STATION_CTR_DESC_TAILS = {
  shilin: '涵蓋2號出口早餐小吃與1號出口步行路線、價位與公休。',
  shuanglian: '整理1號、2號出口必吃清單、價位與週末營業速查。',
  'taipei-main-station': '依Z6、M8與站前周邊出口分類，趕車吃飯不用繞路。',
};

/**
 * Unified, high-CTR `<title>` (~28–46 chars) across ALL Taipei & Shanghai station pages.
 * Always includes city, station name, `美食攻略`, `2027`, exit hook (when present), shop count, and price floor.
 */
export function guideTitle(station) {
  const loc = guideLocationName(station);
  const count = station.shops?.length ?? 0;
  const { label: exitHook } = extractStationExits(station, 2);
  const { floorLabel } = extractPriceRange(station);
  if (Object.hasOwn(STATION_CTR_TITLE_OVERRIDES, station.slug)) {
    return STATION_CTR_TITLE_OVERRIDES[station.slug](count, floorLabel);
  }
  const areaHook = Object.hasOwn(STATION_AREA_HOOKS, station.slug)
    ? STATION_AREA_HOOKS[station.slug]
    : '';
  const prefix = `${loc}美食攻略（2027）`;

  if (exitHook && floorLabel) {
    const withArea = areaHook ? `${prefix}${areaHook}${exitHook}${count}家必吃${floorLabel}｜Savvy` : '';
    if (withArea && withArea.length <= 39) return withArea;
    return `${prefix}${exitHook}${count}家必吃${floorLabel}｜Savvy`;
  }
  if (exitHook) {
    const withArea = areaHook ? `${prefix}${areaHook}${exitHook}${count}家必吃｜Savvy` : '';
    if (withArea && withArea.length <= 38) return withArea;
    return `${prefix}${exitHook}${count}家必吃與價位｜Savvy`;
  }
  if (floorLabel) {
    const withArea = areaHook ? `${prefix}${areaHook}${count}家必吃${floorLabel}｜Savvy` : '';
    if (withArea && withArea.length <= 38) return withArea;
    return `${prefix}${count}家必吃與價位${floorLabel}｜Savvy`;
  }
  if (areaHook) {
    return `${prefix}${areaHook}${count}家必吃與交通｜Savvy`;
  }
  return `${prefix}${count}家必吃與交通｜Savvy`;
}

export const guideUpdatedAt = station => {
  const override = station?.slug && Object.hasOwn(STATION_UPDATED_AT_OVERRIDES, station.slug)
    ? STATION_UPDATED_AT_OVERRIDES[station.slug]
    : '';
  const candidates = [GUIDE_PAGE_UPDATED_AT, station?.date, override].filter(
    value => typeof value === 'string' && ISO_DATE_RE.test(value),
  );
  return candidates.reduce((best, cur) => (cur > best ? cur : best), GUIDE_PAGE_UPDATED_AT);
};
export const shopAnchor = (shop, index) => `shop-${shop.key || index + 1}`;

function cleanTagline(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '')
    .replace(/[。！!]+$/u, '')
    .trim();
}

/**
 * High-CTR `<meta description>` (~75–110 chars) packed with real shops, signature dishes,
 * exit walking cues, price range, and station tagline — zero boilerplate UI filler.
 */
export function guideDescription(station) {
  const loc = guideLocationName(station);
  const shops = station.shops ?? [];
  const count = shops.length;
  if (count === 0) {
    return `${loc}周邊美食攻略，整理精選餐廳、出口步行距離與參考價位。`;
  }

  if (station.slug === 'ximen') {
    return `台北西門町6號出口附近${count}家店怎麼走？從西門站6號出口到阿宗麵線、成都楊桃冰各約2–3分鐘，天天利美食坊約3–5分鐘，鴨肉扁和老天祿滷味約5分鐘。附價格與地圖。`;
  }

  const { primaryExit, walkCue } = primaryExitInfo(station);
  const exitWalkCue = primaryExit
    ? (walkCue ? `從${primaryExit}${walkCue}` : `從${primaryExit}出發`)
    : walkCue;
  const { rangeLabel } = extractPriceRange(station);

  const highlights = shops
    .map(shop => {
      const name = shop.name?.trim();
      const dish = sanitizeDishForDescription(shop.dish);
      if (name && dish && !name.includes(dish) && dish.length <= 10) return `${name}（${dish}）`;
      return name || dish;
    })
    .filter(Boolean)
    .slice(0, 3);

  const tagline = cleanTagline(station.tagline);
  const leadParts = [`${loc}周邊${count}家店`];
  if (exitWalkCue) leadParts.push(exitWalkCue);
  let desc = leadParts.join('，');
  if (rangeLabel) desc += `（${rangeLabel}）`;
  if (highlights.length) desc += `：${highlights.join('、')}`;
  desc += '。';

  if (Object.hasOwn(STATION_CTR_DESC_TAILS, station.slug)) {
    desc += STATION_CTR_DESC_TAILS[station.slug];
  } else if (tagline && !desc.includes(tagline) && (desc.length + tagline.length + 1) <= 115) {
    desc += `${tagline}。`;
  } else if (desc.length < 75) {
    const extraDishes = shops.slice(3).map(s => sanitizeDishForDescription(s.dish)).filter(Boolean).slice(0, 2);
    if (extraDishes.length) {
      desc += `另有${extraDishes.join('、')}，附價位與公休日速查。`;
    } else if (station.slug === 'shuanglian') {
      desc += '比較價位、週末營業與赤峰街散步路線。';
    }
  }
  return desc;
}

export function shopPhoto(station, shop) {
  if (!shop?.key || !Array.isArray(station.images?.photos)) return undefined;
  return station.images.photos.find(path => path.split('/').at(-1)?.replace(/\.[^.]+$/, '') === shop.key);
}

export function shopMapLink(station, shop) {
  const query = shopMapQuery(station, shop);
  if (station.city === 'shanghai') {
    const params = new URLSearchParams({ keyword: query, city: '上海', view: 'map', src: 'savvy', callnative: '0' });
    return { href: `https://uri.amap.com/search?${params}`, label: '高德地圖搜尋' };
  }
  return { href: `https://maps.apple.com/search?${new URLSearchParams({ query })}`, label: 'Apple 地圖搜尋' };
}

function shopMapQuery(station, shop) {
  return [guideCityName(station), shop.name, shop.address || guideStationName(station)].filter(Boolean).join(' ');
}

export function shopSearchHref(station, shop) {
  return 'https://www.google.com/maps/search/?api=1&' + new URLSearchParams({ query: shopMapQuery(station, shop) });
}

const shuanglianVerifiedHours = { atian: 'Mo-Fr 10:00-15:00', yuanzai: 'Tu-Su 11:00-21:00' };

export function guideStructuredData(station, origin, faq = []) {
  const url = `${origin}/metro/${station.slug}`;
  const images = (station.images?.photos ?? []).map(path => `${origin}${path}`);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article', '@id': `${url}#article`, headline: guideHeading(station),
        description: guideDescription(station), url, mainEntityOfPage: url,
        datePublished: station.date, dateModified: guideUpdatedAt(station), inLanguage: 'zh-Hant',
        author: { '@type': 'Organization', name: 'Savvy', url: origin },
        publisher: { '@type': 'Organization', name: 'Savvy', url: origin },
        ...(images.length ? { image: images } : {}),
        citation: Object.values(station.posts ?? {}).filter(value => typeof value === 'string' && /^https?:\/\//.test(value)),
        mainEntity: { '@id': `${url}#shops` },
      },
      {
        '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Savvy', item: `${origin}/` },
          station.city === 'shanghai'
            ? { '@type': 'ListItem', position: 2, name: '上海地鐵美食攻略', item: `${origin}/shanghai` }
            : { '@type': 'ListItem', position: 2, name: '台北捷運美食攻略', item: `${origin}/metro` },
          { '@type': 'ListItem', position: 3, name: guideHeading(station), item: url },
        ],
      },
      {
        '@type': 'ItemList', '@id': `${url}#shops`, name: `${guideStationName(station)}收錄店家`,
        numberOfItems: station.shops.length,
        itemListElement: station.shops.map((shop, index) => ({
          '@type': 'ListItem', position: index + 1, name: shop.name || '店家',
          url: `${url}#${shopAnchor(shop, index)}`,
          ...(shop.name && shop.address ? {
            item: {
              '@type': 'FoodEstablishment',
              name: shop.name,
              address: {
                '@type': 'PostalAddress',
                streetAddress: shop.address,
                addressCountry: station.city === 'shanghai' ? 'CN' : 'TW',
              },
              ...(station.slug === 'shuanglian' && Object.hasOwn(shuanglianVerifiedHours, shop.key) ? { openingHours: shuanglianVerifiedHours[shop.key] } : {}),
            },
          } : {}),
        })),
      },
      ...(faq.length ? [{
        '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: 'zh-Hant',
        mainEntity: faq.map(({ question, answer }) => ({
          '@type': 'Question', name: question,
          acceptedAnswer: { '@type': 'Answer', text: answer },
        })),
      }] : []),
    ],
  };
}

/** CollectionPage + ItemList + BreadcrumbList JSON-LD for /metro and /shanghai hubs. */
export function metroHubSchema({ origin, path, title, description, stations, breadcrumbs }) {
  const url = `${origin}${path}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${url}#collection`,
        name: title,
        description,
        url,
        inLanguage: 'zh-Hant',
        mainEntity: { '@id': `${url}#itemlist` },
      },
      {
        '@type': 'ItemList',
        '@id': `${url}#itemlist`,
        numberOfItems: stations.length,
        itemListElement: stations.map((station, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: station.name,
          url: `${origin}/metro/${station.slug}`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: breadcrumbs.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: crumb.name,
          item: `${origin}${crumb.path}`,
        })),
      },
    ],
  };
}

export const safeJsonLd = value =>
  (JSON.stringify(value) ?? 'null')
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const STATION_NAME_EN_OVERRIDES = Object.freeze(Object.assign(Object.create(null), {
  'guangci-fengtian-temple': 'Guangci / Fengtian Temple',
  'taipei-101-world-trade-center': 'Taipei 101 / World Trade Center',
  'chiang-kai-shek-memorial-hall': 'Chiang Kai-Shek Memorial Hall',
  'ntu-hospital': 'NTU Hospital',
  'sun-yat-sen-memorial-hall': 'Sun Yat-Sen Memorial Hall',
  xiaojudan: 'Taipei Arena',
  'raohe-songshan': 'Songshan (Raohe)',
  'st-ignatius-high-school': 'St. Ignatius High School',
  'shanghai-yuyuan': 'Yuyuan Garden',
  'shanghai-jingan-temple': "Jing'an Temple",
  'shanghai-south-huangpi-road': 'South Huangpi Rd',
  'shanghai-jiaotong-university': 'Jiaotong University',
  'shanghai-dapuqiao': 'Dapuqiao',
  'shanghai-nanjing-west-road': 'Nanjing West Road',
  'shanghai-lujiazui': 'Lujiazui',
  'shanghai-xujiahui': 'Xujiahui',
}));

export function stationNameEn(slug, explicitEn) {
  if (typeof explicitEn === 'string' && explicitEn.trim()) return explicitEn.trim();
  const key = String(slug || '').trim().toLowerCase();
  if (Object.hasOwn(STATION_NAME_EN_OVERRIDES, key)) return STATION_NAME_EN_OVERRIDES[key];
  return key
    .replace(/^shanghai-/, '')
    .split('-')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatExitsEn(zhExitLabel) {
  if (typeof zhExitLabel !== 'string' || !zhExitLabel.trim()) return '';
  const cleaned = zhExitLabel.trim().replace(/(?:號出口|出口|號口|口)$/u, '');
  const parts = cleaned
    .split(/[・、,]/u)
    .map(part => part.replace(/(?:號出口|出口|號口|口)$/u, '').trim())
    .filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return `Exit ${parts[0]}`;
  if (parts.length === 2) return `Exits ${parts[0]} & ${parts[1]}`;
  return `Exits ${parts.slice(0, -1).join(', ')} & ${parts[parts.length - 1]}`;
}

export function formatPriceEn(zhPriceLabel) {
  if (typeof zhPriceLabel !== 'string' || !zhPriceLabel.trim()) return '';
  const trimmed = zhPriceLabel.trim();
  const parseAmount = (raw) => {
    const n = Number(String(raw).replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  };
  const fmtAmount = (raw) => String(raw).replace(/,/g, '');
  const formatRange = (currency, rawA, rawB) => {
    const a = parseAmount(rawA);
    const b = parseAmount(rawB);
    if (a === null || b === null) return '';
    const [lo, hi] = a <= b ? [fmtAmount(rawA), fmtAmount(rawB)] : [fmtAmount(rawB), fmtAmount(rawA)];
    return lo === hi ? `${currency}${lo}` : `${currency}${lo}–${hi}`;
  };
  const num = '(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)';
  const sep = '\\s*[–—\\-~～]\\s*';

  const twdRange = trimmed.match(new RegExp(`^約?\\s*${num}${sep}${num}\\s*元$`, 'u'));
  if (twdRange) return formatRange('NT$', twdRange[1], twdRange[2]);
  const twdFloor = trimmed.match(new RegExp(`^約?\\s*${num}\\s*元\\s*起$`, 'u'));
  if (twdFloor) return `From NT$${fmtAmount(twdFloor[1])}`;
  const twdSingle = trimmed.match(new RegExp(`^約?\\s*${num}\\s*元$`, 'u'));
  if (twdSingle) return `NT$${fmtAmount(twdSingle[1])}`;

  const cnyRange = trimmed.match(new RegExp(`^約?\\s*[¥￥]\\s*${num}${sep}[¥￥]?\\s*${num}$`, 'u'));
  if (cnyRange) return formatRange('¥', cnyRange[1], cnyRange[2]);
  const cnyFloor = trimmed.match(new RegExp(`^約?\\s*[¥￥]\\s*${num}\\s*起$`, 'u'));
  if (cnyFloor) return `From ¥${fmtAmount(cnyFloor[1])}`;
  const cnySingle = trimmed.match(new RegExp(`^約?\\s*[¥￥]\\s*${num}$`, 'u'));
  if (cnySingle) return `¥${fmtAmount(cnySingle[1])}`;

  const cleaned = trimmed.replace(/^約\s*/u, '').replace(/￥/g, '¥');
  if (cleaned.endsWith('起')) return `From ${cleaned.slice(0, -1).trim()}`;
  return cleaned;
}

export function guideHeadingEn(station) {
  const city = station.city === 'shanghai' ? 'Shanghai' : 'Taipei';
  const name = stationNameEn(station.slug, station.name_en);
  const withCity = name.toLowerCase().startsWith(city.toLowerCase()) ? name : `${city} ${name}`;
  const withStation = /\bstation$/i.test(withCity) ? withCity : `${withCity} Station`;
  return `${withStation} Food Guide`;
}

/** Priority exit order for stations with explicit exit-targeted search demand. */
const PREFERRED_EXIT_ORDER = {
  ximen: ['6'],
  xiangshan: ['2', '1', '__nearby__'],
  shilin: ['2', '1'],
  shuanglian: ['1', '2'],
  'taipei-main-station': ['Z6', 'M8', '__underground__'],
};

/**
 * Extracts minimum & maximum walking minutes from an exit_walk string (e.g. "6號出口約2–3分鐘" -> { min: 2, max: 3 }).
 * Also recognizes "右手邊" / "出站即達" as 1 minute for sorting without fabricating text.
 */
export function parseWalkMinutes(raw) {
  const { display } = splitAuditField(raw);
  if (!display || display === '詳見資料來源') return { min: null, max: null };
  const rangeMatch = display.match(/([0-9]+)\s*[–—\-~～]\s*([0-9]+)\s*分鐘/u);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      return { min: Math.min(a, b), max: Math.max(a, b) };
    }
  }
  const singleMatch = display.match(/(?:步行約?|走路不到|走約?|約|不到)?\s*([0-9]+)\s*分鐘/u);
  if (singleMatch) {
    const n = Number(singleMatch[1]);
    if (Number.isFinite(n)) return { min: n, max: n };
  }
  if (/右手邊|左手邊|出口旁|出站即/u.test(display)) {
    return { min: 1, max: 1 };
  }
  return { min: null, max: null };
}

function classifyShopExit(shop, station) {
  const raw = shop?.exit_walk;
  const { display } = splitAuditField(raw);
  if (!display || display === '詳見資料來源') {
    return {
      key: '__nearby__',
      id: 'exit-nearby',
      exitCode: null,
      label: `${guideStationName(station)}周邊步行`,
      labelEn: 'Around the Station',
      rankBucket: 3,
    };
  }

  const parsed = parseExitToken(raw, station.city, station.station);
  if (parsed.exits.length > 0) {
    const first = parsed.exits[0];
    const code = first.num.toUpperCase();
    const isUndergroundNamed = /地下街\s*[A-Za-z0-9]+\s*號?\s*出口/u.test(display);
    if (station.city === 'shanghai' || first.kind === 'shanghai') {
      return {
        key: code,
        id: `exit-${code.toLowerCase()}`,
        exitCode: code,
        label: `${code} 號口`,
        labelEn: `Exit ${code}`,
        rankBucket: 1,
      };
    }
    const isNumeric = /^\d+$/u.test(code);
    const label = isUndergroundNamed
      ? `地下街 ${code} 出口`
      : isNumeric
        ? `${code} 號出口`
        : `${code} 出口`;
    const labelEn = isUndergroundNamed ? `Underground Mall Exit ${code}` : `Exit ${code}`;
    return {
      key: code,
      id: `exit-${code.toLowerCase()}`,
      exitCode: code,
      label,
      labelEn,
      rankBucket: 1,
    };
  }

  if (/地下街出口/u.test(display)) {
    return {
      key: '__underground__',
      id: 'exit-underground',
      exitCode: null,
      label: '地下街出口',
      labelEn: 'Underground Mall Exit',
      rankBucket: 2,
    };
  }

  return {
    key: '__nearby__',
    id: 'exit-nearby',
    exitCode: null,
    label: `${guideStationName(station)}周邊步行`,
    labelEn: 'Around the Station',
    rankBucket: 3,
  };
}

/**
 * Deterministically groups a station's shops by verified exit from `shop.exit_walk`.
 * Never fabricates exit numbers, walking times, or prices.
 */
export function groupShopsByExit(station) {
  const shops = Array.isArray(station?.shops) ? station.shops : [];
  if (shops.length === 0) return [];

  const groupsMap = new Map();

  for (let index = 0; index < shops.length; index += 1) {
    const shop = shops[index];
    if (!shop?.name) continue;
    const exitInfo = classifyShopExit(shop, station);
    const walk = parseWalkMinutes(shop.exit_walk);
    const entry = {
      shop,
      index,
      anchor: shopAnchor(shop, index),
      name: shop.name.trim(),
      dish: sanitizeDishForDescription(shop.dish) || shop.dish?.trim() || '',
      price: compactPrice(shop.price) || '',
      exitWalk: compactExitWalk(shop.exit_walk) || '',
      walkMinutes: walk.min,
      walkMaxMinutes: walk.max,
      hours: compactHours(shop.hours) || '',
      address: shop.address?.trim() || '',
    };

    if (!groupsMap.has(exitInfo.key)) {
      groupsMap.set(exitInfo.key, {
        ...exitInfo,
        shops: [],
      });
    }
    groupsMap.get(exitInfo.key).shops.push(entry);
  }

  const preferred = Object.hasOwn(PREFERRED_EXIT_ORDER, station.slug)
    ? PREFERRED_EXIT_ORDER[station.slug]
    : [];

  const sortedGroups = [...groupsMap.values()].sort((a, b) => {
    const prefA = preferred.indexOf(a.key);
    const prefB = preferred.indexOf(b.key);
    if (prefA !== -1 || prefB !== -1) {
      if (prefA === -1) return 1;
      if (prefB === -1) return -1;
      return prefA - prefB;
    }
    if (a.rankBucket !== b.rankBucket) return a.rankBucket - b.rankBucket;
    if (b.shops.length !== a.shops.length) return b.shops.length - a.shops.length;
    return a.key.localeCompare(b.key, 'en', { numeric: true });
  });

  return sortedGroups.map(group => {
    const sortedShops = group.shops.slice().sort((a, b) => {
      const ma = a.walkMinutes ?? Number.POSITIVE_INFINITY;
      const mb = b.walkMinutes ?? Number.POSITIVE_INFINITY;
      if (ma !== mb) return ma - mb;
      return a.index - b.index;
    });

    const mins = sortedShops
      .flatMap(s => [s.walkMinutes, s.walkMaxMinutes])
      .filter(n => typeof n === 'number' && Number.isFinite(n));
    let walkSummary = '';
    if (mins.length > 0) {
      const lo = Math.min(...mins);
      const hi = Math.max(...mins);
      walkSummary = hi > lo ? `步行約 ${lo}–${hi} 分鐘` : `步行約 ${lo} 分鐘`;
    }

    return {
      id: group.id,
      exitCode: group.exitCode,
      label: group.label,
      labelEn: group.labelEn,
      walkSummary,
      shops: sortedShops,
    };
  });
}
