// Updated when the guide itself changes, not on every build or crawl.
export const GUIDE_PAGE_UPDATED_AT = '2026-11-26';

export const guideCityName = station => station.city === 'shanghai' ? '上海' : '台北';
export const guideStationName = station => station.station.endsWith('站') ? station.station : `${station.station}站`;
const guideLocationName = station => guideStationName(station).startsWith(guideCityName(station)) ? guideStationName(station) : `${guideCityName(station)}${guideStationName(station)}`;
function primaryExitInfo(station) {
  const counts = new Map();
  const walkByExit = new Map();
  let fallbackWalkCue = '';
  for (const shop of station.shops ?? []) {
    const raw = shop.exit_walk?.trim();
    if (!raw) continue;
    const base = raw.split(/[；;]/u)[0];
    const taipeiExit = base.match(/([0-9A-Za-z]+(?:[、,][0-9A-Za-z]+)*號?出口)/u)?.[1];
    const shanghaiExit = base.match(/\(([0-9A-Za-z]+口)\)|([0-9A-Za-z]+號口)/u);
    const exitLabel = taipeiExit || (shanghaiExit ? (shanghaiExit[2] || shanghaiExit[1].replace(/口$/u, '號口')) : '');
    const walk = base.match(/步行約?\s*[0-9]+(?:[–—-][0-9]+)?\s*分鐘/u)?.[0]?.replace(/\s+/g, '') ?? '';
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

export const STATION_SEO_TITLES = {
  shuanglian: count => `台北雙連站美食攻略：${count}家早餐小吃與赤峰街甜點｜Savvy`,
  'taipei-101-world-trade-center': count => `台北101／世貿站美食攻略：${count}家吳興街平價小吃推薦與2號出口走法｜Savvy`,
  shilin: count => `台北士林捷運站2號出口美食攻略：美德街紅豆餅、手工蛋餅與周邊${count}家必吃｜Savvy`,
  xiangshan: count => `台北象山站2號出口美食攻略：${count}家拉麵、牛肉麵與早午餐小吃推薦｜Savvy`,
  daan: count => `台北大安站美食攻略：${count}家早餐豆漿、蛋餅與老字號小吃（出口步行5分鐘）｜Savvy`,
  dongmen: count => `台北東門站美食攻略：永康街${count}家小籠包、蔥抓餅、牛肉麵與芒果冰推薦｜Savvy`,
  houshanpi: count => `台北後山埤捷運站3號出口美食攻略：同德路鍋貼、涼麵與便當小吃${count}選｜Savvy`,
  nangang: count => `台北南港站美食攻略：南港路一段、興中路牛肉麵與水餃${count}家推薦｜Savvy`,
  'taipei-main-station': count => `台北車站美食攻略：許昌街平價小吃、牛肉麵與周邊${count}家必吃推薦｜Savvy`,
  'nanjing-fuxing': count => `台北南京復興站美食攻略：${count}家上班族午餐、海南雞飯與平價小吃推薦｜Savvy`,
  'zhongxiao-fuxing': count => `台北捷運忠孝復興站美食攻略：東區${count}家平價小吃、麵食與出口走法｜Savvy`,
  'longshan-temple': count => `台北龍山寺站美食攻略：萬華老字號小吃${count}家與捷運出口美食地圖｜Savvy`,
  gongguan: count => `台北捷運公館站美食攻略（1號／4號出口）：台大周邊${count}家平價小吃推薦｜Savvy`,
  ximen: count => `台北西門站美食攻略：西門町6號出口${count}家平價小吃與老字號麵店推薦｜Savvy`,
  'shanghai-lujiazui': count => `上海陸家嘴站美食攻略：${count}家必吃本幫菜、商場位置與地圖推薦｜Savvy`,
  'shanghai-dapuqiao': count => `上海打浦橋站美食攻略：田子坊周邊${count}家本幫菜、蟹粉麵與地鐵出口地圖｜Savvy`,
  'shanghai-jingan-temple': count => `上海靜安寺站美食攻略：${count}家在地必吃麵館、湯包鍋貼與地鐵出口指南｜Savvy`,
};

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

export const guideHeading = station => station.slug === 'shuanglian'
  ? '台北雙連站美食攻略：早餐、赤峰街午餐與甜點'
  : `${guideLocationName(station)}美食攻略`;
export const guideTitle = station => {
  if (Object.hasOwn(STATION_SEO_TITLES, station.slug)) {
    return STATION_SEO_TITLES[station.slug](station.shops.length);
  }
  const { primaryExit } = primaryExitInfo(station);
  return `${guideHeading(station)}：${primaryExit}${station.shops.length}家必吃餐點與交通｜Savvy`;
};
export const guideUpdatedAt = station => station.date > GUIDE_PAGE_UPDATED_AT ? station.date : GUIDE_PAGE_UPDATED_AT;
export const shopAnchor = (shop, index) => `shop-${shop.key || index + 1}`;

export function guideDescription(station) {
  if (station.slug === 'shuanglian') {
    return `台北雙連站周邊${station.shops.length}家店：蚵仔麵線、阿田麵、紅豆餅、燒麻糬與麵茶刨冰。比較參考價格、週末時段、捷運出口和赤峰街散步路線。`;
  }
  const dishes = station.shops.map(shop => sanitizeDishForDescription(shop.dish)).filter(Boolean).slice(0, 3).join('、');
  const { primaryExit, walkCue } = primaryExitInfo(station);
  const exitWalkCue = primaryExit
    ? (walkCue ? `從${primaryExit}${walkCue}` : `從${primaryExit}出發`)
    : walkCue;
  const details = ['推薦餐點', '店家位置'];
  if (station.shops.some(shop => shop.price?.trim())) details.push('參考價格');
  if (station.shops.some(shop => shop.exit_walk?.trim())) details.push('出口走法');
  if (station.shops.some(shop => shop.hours?.trim())) details.push('營業資訊');
  return `${guideLocationName(station)}周邊${station.shops.length}家店${exitWalkCue ? `，${exitWalkCue}` : ''}${dishes ? `，收錄${dishes}` : ''}。整理${details.join('、')}與資料來源，選好店家後可開啟地圖查位置。`;
}

export function shopPhoto(station, shop) {
  if (!shop?.key) return undefined;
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
  const images = station.images.photos.map(path => `${origin}${path}`);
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
        citation: Object.values(station.posts).filter(value => typeof value === 'string' && /^https?:\/\//.test(value)),
        mainEntity: { '@id': `${url}#shops` },
      },
      {
        '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Savvy', item: `${origin}/` },
          station.city === 'shanghai'
            ? { '@type': 'ListItem', position: 2, name: '上海地鐵美食地圖', item: `${origin}/shanghai` }
            : { '@type': 'ListItem', position: 2, name: '捷運美食攻略', item: `${origin}/metro` },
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

export const safeJsonLd = value => JSON.stringify(value).replace(/</g, '\\u003c');
