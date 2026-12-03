import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TAIPEI_LINES,
  TAIPEI_LINE_CODES,
  TAIPEI_LINE_BY_CODE,
  TAIPEI_NETWORK_STATIONS,
  TAIPEI_STATION_BY_SLUG,
  getNetworkStation,
  getStationLines,
  getLineStations,
  getRelatedStationSlugs,
  getNearestCoveredStations,
} from '../../lib/metro-lines-network.mjs';

const LIVE_23 = [
  'xiaojudan', 'raohe-songshan', 'shuanglian', 'dongmen', 'houshanpi', 'shilin',
  'gongguan', 'nanjing-fuxing', 'zhongxiao-fuxing', 'ximen', 'daan', 'guting',
  'zhongshan', 'daqiaotou', 'chiang-kai-shek-memorial-hall', 'taipei-city-hall',
  'nangang', 'taipei-101-world-trade-center', 'taipei-main-station',
  'longshan-temple', 'sun-yat-sen-memorial-hall', 'xiangshan', 'tamsui',
];

const TIER1_30 = [
  'zhongxiao-dunhua', 'zhongxiao-xinsheng', 'shandao-temple', 'yongchun',
  'songjiang-nanjing', 'taipower-building', 'nanjing-sanmin', 'beimen',
  'jingmei', 'xinyi-anhe', 'minquan-west-road', 'yuanshan', 'jiantan',
  'shipai', 'beitou', 'xingtian-temple', 'zhongshan-elementary-school',
  'liuzhangli', 'technology-building', 'dazhi', 'xihu', 'gangqian',
  'banqiao', 'xinpu', 'fuzhong', 'jiangzicui', 'dingxi', 'yongan-market',
  'nanshijiao', 'taipei-bridge',
];

test('Taipei Metro network registry has exact 6 lines and 119 unique stations', () => {
  assert.deepEqual(TAIPEI_LINE_CODES, ['R', 'BL', 'G', 'O', 'BR', 'Y']);
  assert.equal(TAIPEI_LINES.length, 6);
  assert.equal(TAIPEI_LINE_BY_CODE.R.color, '#e3002c');
  assert.equal(TAIPEI_LINE_BY_CODE.BL.color, '#0070bd');
  assert.equal(TAIPEI_LINE_BY_CODE.G.color, '#008659');
  assert.equal(TAIPEI_LINE_BY_CODE.O.color, '#f8b61c');
  assert.equal(TAIPEI_LINE_BY_CODE.BR.color, '#c48c31');
  assert.equal(TAIPEI_LINE_BY_CODE.Y.color, '#ffdb00');

  assert.equal(TAIPEI_NETWORK_STATIONS.length, 119);
  assert.equal(new Set(TAIPEI_NETWORK_STATIONS.map(s => s.slug)).size, 119);
  assert.equal(Object.keys(TAIPEI_STATION_BY_SLUG).length, 119);

  assert.equal(getLineStations('R').length, 29);
  assert.equal(getLineStations('BL').length, 23);
  assert.equal(getLineStations('G').length, 20);
  assert.equal(getLineStations('O').length, 26);
  assert.equal(getLineStations('BR').length, 24);
  assert.equal(getLineStations('Y').length, 14);
});

test('all 23 live slugs, 30 Tier-1 slugs, and key transfer stations match verbatim', () => {
  for (const slug of [...LIVE_23, ...TIER1_30]) {
    const station = getNetworkStation(slug);
    assert.ok(station, `missing required slug ${slug}`);
    assert.equal(station.tier, 1, `expected tier 1 for ${slug}`);
  }
  const expectedTransfers = {
    'taipei-main-station': ['R', 'BL'],
    'zhongxiao-xinsheng': ['BL', 'O'],
    'songjiang-nanjing': ['G', 'O'],
    'minquan-west-road': ['R', 'O'],
    daan: ['R', 'BR'],
    'zhongxiao-fuxing': ['BL', 'BR'],
    'nanjing-fuxing': ['G', 'BR'],
    dongmen: ['R', 'O'],
    guting: ['G', 'O'],
    'chiang-kai-shek-memorial-hall': ['R', 'G'],
    zhongshan: ['R', 'G'],
    ximen: ['BL', 'G'],
    'nangang-exhibition-center': ['BL', 'BR'],
    banqiao: ['BL', 'Y'],
    dapinglin: ['G', 'Y'],
    jingan: ['O', 'Y'],
    touqianzhuang: ['O', 'Y'],
  };
  for (const [slug, lines] of Object.entries(expectedTransfers)) {
    assert.deepEqual(getStationLines(slug), lines, slug);
  }
  assert.deepEqual(getStationLines('unknown-slug'), []);
});

test('getRelatedStationSlugs returns deterministic MRT-adjacent live stations without coordinates', () => {
  const rel = getRelatedStationSlugs('daan', LIVE_23, 6);
  assert.equal(rel.length, 6);
  assert.equal(rel.includes('daan'), false);
  assert.equal(rel[0], 'zhongxiao-fuxing');
  assert.ok(rel.includes('dongmen'));
  assert.ok(rel.includes('taipei-101-world-trade-center'));
  // Deterministic across input ordering
  assert.deepEqual(getRelatedStationSlugs('daan', [...LIVE_23].reverse(), 6), rel);
});

test('getNearestCoveredStations computes exact stop distances including branches and transfers', () => {
  // Luzhou branch joins O at daqiaotou (5 stops from luzhou)
  const fromLuzhou = getNearestCoveredStations('luzhou', LIVE_23, 2);
  assert.deepEqual(fromLuzhou[0], { slug: 'daqiaotou', name: '大橋頭', line: 'O', stops: 5 });
  assert.deepEqual(fromLuzhou[1], { slug: 'dongmen', name: '東門', line: 'O', stops: 11 });

  // Xinbeitou branch is 1 stop from beitou
  const fromXinbeitou = getNearestCoveredStations('xinbeitou', [...LIVE_23, ...TIER1_30], 2);
  assert.deepEqual(fromXinbeitou[0], { slug: 'beitou', name: '北投', line: 'R', stops: 1 });

  // Xiaobitan branch is 1 stop from qizhang, 3 stops from jingmei
  const fromXiaobitan = getNearestCoveredStations('xiaobitan', [...LIVE_23, ...TIER1_30], 1);
  assert.deepEqual(fromXiaobitan[0], { slug: 'jingmei', name: '景美', line: 'G', stops: 3 });

  // Y line station falls back to whole-network BFS if fewer than limit live stations exist on Y
  const fromZhonghe = getNearestCoveredStations('zhonghe', [...LIVE_23, ...TIER1_30], 2);
  assert.equal(fromZhonghe.length, 2);
  assert.deepEqual(fromZhonghe[0], { slug: 'banqiao', name: '板橋', line: 'Y', stops: 4 });
});
