import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shopSearchHref, guideHeading, guideTitle, guideDescription, guideUpdatedAt, GUIDE_PAGE_UPDATED_AT, STATION_SEO_TITLES, sanitizeDishForDescription, shopPhoto, shopMapLink, guideStructuredData, safeJsonLd, extractPriceRange } from '../../lib/metro-guide.mjs';

const station = {
  city: 'taipei', station: '台北車站', slug: 'taipei-main', date: '2026-10-23',
  shops: [{ key: 'first', name: '小店 & 茶', dish: '牛肉麵', address: '台北市中正區忠孝西路1號' }, { key: 'second', name: '另一店', price: '2025 食記 NT$60' }],
  images: { photos: ['/photos/second.jpg', '/photos/first.jpg'], slides: [] }, posts: { instagram: 'https://www.instagram.com/p/public/', threads: null },
};

test('guide headings avoid duplicate station suffix and describe only available details', () => {
  assert.equal(guideHeading(station), '台北車站美食攻略');
  assert.match(guideDescription(station), /^台北車站周邊2家店/);
  assert.doesNotMatch(guideDescription(station), /出口走法|營業資訊/);
  assert.doesNotMatch(guideDescription({ ...station, shops: [] }), /收錄。|，。/);
  assert.equal(guideHeading({ ...station, station: '雙連' }), '台北雙連站美食攻略');
  assert.equal(guideHeading({ ...station, city: 'shanghai', station: '豫園' }), '上海豫園站美食攻略');
  assert.equal(guideHeading({ ...station, station: '台北101／世貿' }), '台北101／世貿站美食攻略');
});

test('modification date is the later content/template date, independent of wall clock', () => {
  assert.equal(guideUpdatedAt(station), GUIDE_PAGE_UPDATED_AT);
  assert.equal(guideUpdatedAt({ ...station, date: '2027-01-01' }), '2027-01-01');
});

test('shop photos match stable identity rather than array position', () => {
  assert.equal(shopPhoto(station, station.shops[0]), '/photos/first.jpg');
  assert.equal(shopPhoto(station, { key: 'missing' }), undefined);
  assert.equal(shopPhoto(station, undefined), undefined);
});

test('map searches preserve branch address and special characters without invented coordinates', () => {
  const taipei = new URL(shopMapLink(station, station.shops[0]).href);
  assert.equal(taipei.origin + taipei.pathname, 'https://maps.apple.com/search');
  assert.equal(taipei.searchParams.get('query'), '台北 小店 & 茶 台北市中正區忠孝西路1號');
  const shanghai = new URL(shopMapLink({ ...station, city: 'shanghai', station: '靜安寺' }, { name: '小店 & 茶' }).href);
  assert.equal(shanghai.origin + shanghai.pathname, 'https://uri.amap.com/search');
  assert.equal(shanghai.searchParams.get('keyword'), '上海 小店 & 茶 靜安寺站');
  assert.equal(shanghai.searchParams.get('city'), '上海');
  assert.equal(shanghai.searchParams.get('callnative'), '0');
  assert.equal(shanghai.searchParams.has('center'), false);
  assert.equal(shanghai.searchParams.has('location'), false);
  const google = new URL(shopSearchHref(station, station.shops[0]));
  assert.equal(google.origin + google.pathname, 'https://www.google.com/maps/search/');
  assert.equal(google.searchParams.get('api'), '1');
  assert.equal(google.searchParams.get('query'), taipei.searchParams.get('query'));
  assert.equal(google.searchParams.has('query_place_id'), false);
});

test('structured data describes published article and actual shops without unsupported ratings or offers', () => {
  const data = guideStructuredData(station, 'https://savvy.jeezlabs.io');
  const [article, breadcrumbs, list] = data['@graph'];
  assert.equal(article.datePublished, '2026-10-23');
  assert.equal(article.dateModified, GUIDE_PAGE_UPDATED_AT);
  assert.deepEqual(article.citation, ['https://www.instagram.com/p/public/']);
  assert.equal(breadcrumbs.itemListElement.at(-1).item, article.url);
  assert.deepEqual(list.itemListElement.map(item => [item.position, item.name, item.url.split('#')[1]]), [[1, '小店 & 茶', 'shop-first'], [2, '另一店', 'shop-second']]);
  assert.deepEqual(list.itemListElement[0].item, {
    '@type': 'FoodEstablishment',
    name: '小店 & 茶',
    address: { '@type': 'PostalAddress', streetAddress: '台北市中正區忠孝西路1號', addressCountry: 'TW' },
  });
  assert.equal(list.itemListElement[1].item, undefined);
  assert.doesNotMatch(JSON.stringify(data), /aggregateRating|reviewRating|priceRange|offers|geo/);

  const shanghaiStation = {
    ...station,
    city: 'shanghai',
    station: '豫園',
    slug: 'shanghai-yuyuan',
    shops: [{ key: 'nanxiang', name: '南翔饅頭店', dish: '鮮肉小籠', address: '上海市黃浦區豫園路87號', exit_walk: '地鐵14號線豫园站(7口)606公尺，步行約8分鐘' }],
  };
  const shanghaiData = guideStructuredData(shanghaiStation, 'https://savvy.jeezlabs.io');
  assert.equal(shanghaiData['@graph'][1].itemListElement[1].item, 'https://savvy.jeezlabs.io/shanghai');
  assert.equal(shanghaiData['@graph'][2].itemListElement[0].item.address.addressCountry, 'CN');
  assert.match(guideTitle(shanghaiStation), /7號口1家必吃/);
  assert.match(guideDescription(shanghaiStation), /7號口步行約8分鐘/);
});

test('JSON-LD cannot close its script element even with malicious text', () => {
  const input = { headline: '</script><script>alert(1)</script>' };
  const serialized = safeJsonLd(input);
  assert.equal(serialized.includes('<'), false);
  assert.deepEqual(JSON.parse(serialized), input);
});

test('sanitizeDishForDescription strips scraped combo numbers, portions, quantities and trailing approximations', () => {
  assert.equal(sanitizeDishForDescription('1號餐'), '');
  assert.equal(sanitizeDishForDescription('韭菜盒 約'), '韭菜盒');
  assert.equal(sanitizeDishForDescription('麻醬涼麵 小份'), '麻醬涼麵');
  assert.equal(sanitizeDishForDescription('甜不辣 小碗'), '甜不辣');
  assert.equal(sanitizeDishForDescription('綜合麵線 大碗'), '綜合麵線');
  assert.equal(sanitizeDishForDescription('小籠包 10 顆'), '小籠包');
  assert.equal(sanitizeDishForDescription('鍋貼10個'), '鍋貼');
  assert.equal(sanitizeDishForDescription('生魷魚羹麵 小'), '生魷魚羹麵');
  assert.equal(sanitizeDishForDescription('黑金滷肉飯（小）'), '黑金滷肉飯');
  assert.equal(sanitizeDishForDescription('招牌涼麵（大）'), '招牌涼麵');
  assert.equal(sanitizeDishForDescription('東貝拉特選松厚（小份）'), '東貝拉特選松厚');
  assert.equal(sanitizeDishForDescription('炸紅燒肉（可點 $100 一份）配肉粥'), '炸紅燒肉配肉粥');
  assert.equal(sanitizeDishForDescription('招牌牛肉麵小碗'), '招牌牛肉麵');
  assert.equal(sanitizeDishForDescription('黃金燒麻糬（包起司）'), '黃金燒麻糬（包起司）');
  assert.equal(sanitizeDishForDescription('紅燒牛肉麵'), '紅燒牛肉麵');
});

test('bespoke quick-win station SEO titles and sanitized descriptions satisfy all published station invariants', () => {
  const pub = JSON.parse(readFileSync(new URL('../../app/metro/metro.public.json', import.meta.url), 'utf8'));
  const allStations = [...pub.foodStations, ...pub.shanghaiFoodStations];
  const titles = new Set();
  const descriptions = new Set();

  for (const slug of [
    'shuanglian', 'taipei-101-world-trade-center', 'shilin', 'xiangshan', 'daan',
    'dongmen', 'houshanpi', 'nangang', 'taipei-main-station', 'nanjing-fuxing',
    'zhongxiao-fuxing', 'longshan-temple', 'gongguan', 'ximen',
    'shanghai-lujiazui', 'shanghai-dapuqiao', 'shanghai-jingan-temple',
  ]) {
    assert.equal(Object.hasOwn(STATION_SEO_TITLES, slug), true, `missing STATION_SEO_TITLES entry for ${slug}`);
  }

  for (const item of allStations) {
    const title = guideTitle(item);
    const desc = guideDescription(item);
    assert.match(title, /美食攻略/, `${item.slug} title must include 美食攻略`);
    assert.match(title, item.city === 'shanghai' ? /上海/ : /台北/, `${item.slug} title must include city`);
    if (item.city === 'shanghai') {
      assert.equal(title.includes(`${item.station}站美食攻略`), true, `${item.slug} title must include ${item.station}站美食攻略`);
    }
    assert.equal(desc.includes(`${item.shops.length}家店`), true, `${item.slug} description must include shop count`);
    assert.doesNotMatch(desc, /1號餐|韭菜盒 約|小份|小碗|大碗(?!公)|10 顆|（小）|（大）|\$100/, `${item.slug} description leaked scraping noise: ${desc}`);
    assert.doesNotMatch(desc, /從步行|從[^，]+出口，/, `${item.slug} description has awkward exit phrasing: ${desc}`);
    assert.equal(titles.has(title), false, `duplicate title: ${title}`);
    assert.equal(descriptions.has(desc), false, `duplicate description: ${desc}`);
    titles.add(title);
    descriptions.add(desc);
  }
});

test('guideDescription pairs walkCue only with shops at the selected primaryExit', () => {
  const mixedWithWalk = {
    ...station,
    station: '古亭',
    slug: 'mixed-with-walk',
    shops: [
      { key: 'a', name: 'A店', dish: '麵', exit_walk: '古亭站6號出口步行約12分鐘' },
      { key: 'b', name: 'B店', dish: '飯', exit_walk: '古亭站5號出口步行4分鐘' },
      { key: 'c', name: 'C店', dish: '湯', exit_walk: '古亭站5號出口' },
    ],
  };
  assert.match(guideDescription(mixedWithWalk), /從5號出口步行4分鐘/);
  assert.doesNotMatch(guideDescription(mixedWithWalk), /12分鐘/);

  const mixedWithoutPrimaryWalk = {
    ...station,
    city: 'shanghai',
    station: '打浦橋',
    slug: 'mixed-no-primary-walk',
    shops: [
      { key: 'a', name: 'A店', dish: '菜', exit_walk: '地鐵9號線打浦桥站(地鐵1通道口-日月光中心)370公尺，步行約5分鐘' },
      { key: 'b', name: 'B店', dish: '麵', exit_walk: '打浦橋站4號口，經徐家匯路至B店；約300公尺／7分鐘' },
      { key: 'c', name: 'C店', dish: '飯', exit_walk: '打浦橋站4號口，經泰康路至C店；約550公尺／10分鐘' },
    ],
  };
  assert.match(guideDescription(mixedWithoutPrimaryWalk), /從4號口出發/);
  assert.doesNotMatch(guideDescription(mixedWithoutPrimaryWalk), /步行約5分鐘/);

  const pub = JSON.parse(readFileSync(new URL('../../app/metro/metro.public.json', import.meta.url), 'utf8'));
  const dapuqiao = pub.shanghaiFoodStations.find(item => item.slug === 'shanghai-dapuqiao');
  assert.ok(dapuqiao, 'expected shanghai-dapuqiao in metro.public.json');
  const dapuqiaoDesc = guideDescription(dapuqiao);
  assert.match(dapuqiaoDesc, /從4號口出發/);
  assert.doesNotMatch(dapuqiaoDesc, /從4號口步行約5分鐘/);
});

test('extractPriceRange parses shared-currency ranges, single-digit snack prices, and ignores years', () => {
  const cases = [
    { prices: ['$130–150'], min: 130, max: 150, rangeLabel: '約130–150元' },
    { prices: ['NT$80~120'], min: 80, max: 120, rangeLabel: '約80–120元' },
    { prices: ['100-180元'], min: 100, max: 180, rangeLabel: '約100–180元' },
    { prices: ['$8／顆', '$45'], min: 8, max: 45, rangeLabel: '約8–45元' },
    { prices: ['$9.5/顆', '$85'], min: 9.5, max: 85, rangeLabel: '約9.5–85元' },
    { prices: ['6.5元', '12.5-15.5元'], min: 6.5, max: 15.5, rangeLabel: '約6.5–15.5元' },
    { prices: ['2026 食記 7元', '$55/$40'], min: 7, max: 55, rangeLabel: '約7–55元' },
    { prices: ['2026 參考（無標價）'], min: null, max: null, rangeLabel: '' },
  ];
  for (const c of cases) {
    const res = extractPriceRange({ city: 'taipei', shops: c.prices.map((price, i) => ({ key: `s${i}`, price })) });
    assert.equal(res.min, c.min, JSON.stringify(c));
    assert.equal(res.max, c.max, JSON.stringify(c));
    assert.equal(res.rangeLabel, c.rangeLabel, JSON.stringify(c));
  }
});
