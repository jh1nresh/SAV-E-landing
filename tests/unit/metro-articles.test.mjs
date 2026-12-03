import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { articleMapStores } from '../../lib/metro-articles.mjs';
import { buildFoodStations } from '../../scripts/metro-content.mjs';
import { foodShopRows, footNote, imageAlt, isNewStore, FOOD_DISCLAIMER } from '../../lib/metro-logic.mjs';

const food = buildFoodStations(resolve('.'));

test('every article shop appears once with matching optional photo and exact display fields', () => {
  const stores = articleMapStores(food);
  assert.equal(stores.length, food.reduce((sum, s) => sum + s.shops.length, 0));
  assert.equal(new Set(stores.map(s => s.id)).size, stores.length);
  for (const station of food) {
    const list = stores.filter(s => s.stationId === (station.map_id ?? station.slug));
    assert.deepEqual(list.map(s => s.name), station.shops.map(s => s.name));
    for (const [i, store] of list.entries()) {
      assert.deepEqual(store.article, station.shops[i]);
      if (store.image) {
        assert.equal(store.image.split('/').at(-1).split('.')[0], station.shops[i].key);
      }
      assert.deepEqual(foodShopRows(store.article), foodShopRows(station.shops[i]));
      assert.equal(footNote(store), FOOD_DISCLAIMER);
      assert.equal(imageAlt(store), store.dish || store.name);
    }
  }
  const ximen = stores.find(s => s.id === 'article-ximen-azong');
  assert.equal(ximen.name, '阿宗麵線');
  assert.match(ximen.image, /\/10-ximen\/photos\/azong\.webp$/);
  const fuxing = stores.find(s => s.id === 'article-zhongxiao-fuxing-jiucai');
  assert.equal(fuxing.name, '江蘇菜盒店');
  assert.match(fuxing.image, /\/09-zhongxiao-fuxing\/photos\/jiucai\.webp$/);
});

test('reordered photos preserve identity, missing photos are allowed, and invalid/ambiguous mapping fails', () => {
  const station = structuredClone(food[0]);
  const expected = articleMapStores([station]);
  station.images.photos.reverse();
  assert.deepEqual(articleMapStores([station]), expected);

  // Photo-less stations are allowed cleanly.
  const noPhotos = structuredClone(station);
  noPhotos.images.photos = [];
  const noPhotoStores = articleMapStores([noPhotos]);
  assert.equal(noPhotoStores.length, noPhotos.shops.length);
  assert.ok(noPhotoStores.every(s => s.image === undefined));

  for (const change of [
    s => { s.shops[0].key = null; },
    s => { s.shops[0].name = ' '; },
    s => { s.shops[1].key = s.shops[0].key; },
    s => { s.images.photos.push(s.images.photos[0]); },
  ]) {
    const invalid = structuredClone(station);
    change(invalid);
    assert.throws(() => articleMapStores([invalid]), /requires|duplicate|multiple photos/);
  }
});

test('new daily/per-station article without DESIGN entry or photos builds cleanly', () => {
  const root = mkdtempSync(join(tmpdir(), 'metro-article-sync-'));
  try {
    const dir = join(root, 'content/metro');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'stations.json'), '[]');
    const station = {
      n: 44, date: '2026-12-03', slug: 'xihu', station: '西湖',
      shops: [{ key: 'new-shop', name: '新店', price: '$60–80', exit_walk: '1 號出口，3–5 分鐘', address: '<地址>', hours: null }],
      images: { photos: [], slides: [] }, posts: {},
    };
    const perStationDir = join(dir, 'stations/taipei');
    mkdirSync(perStationDir, { recursive: true });
    writeFileSync(join(perStationDir, 'xihu.json'), JSON.stringify(station));
    const [published] = buildFoodStations(root);
    assert.equal(published.slug, 'xihu');
    assert.equal(published.map, undefined);
    assert.deepEqual(published.metro_lines, ['BR']);
    assert.equal(published.tier, 1);
    const [first] = articleMapStores([published]);
    assert.equal(first.stationId, 'xihu');
    assert.equal(first.image, undefined);
    assert.equal(first.article.price, '$60–80');
    assert.equal(first.article.exit_walk, '1 號出口，3–5 分鐘');
    assert.equal(first.article.hours, null);
    assert.deepEqual(first.sourcePosts, []);
    assert.equal(isNewStore(first, '2026-12-03'), false);
  } finally { rmSync(root, { recursive: true }); }
});
