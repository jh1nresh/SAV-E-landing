import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  findOpenSyncPrs,
  isMetroFoodPack,
  runCloudWebSync,
} from '../../scripts/run-cloud-web-sync.mjs';
import { syncOutputToWeb } from '../../scripts/sync-output-to-web.mjs';

function makeMinimalWebp(width, height) {
  // Minimal valid VP8X extended WebP header (30 bytes) readable by readWebpDimensions
  const buf = Buffer.alloc(30);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(22, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8X', 12, 'ascii');
  buf.writeUInt32LE(10, 16);
  const wMinus1 = width - 1;
  const hMinus1 = height - 1;
  buf[24] = wMinus1 & 0xff;
  buf[25] = (wMinus1 >> 8) & 0xff;
  buf[26] = (wMinus1 >> 16) & 0xff;
  buf[27] = hMinus1 & 0xff;
  buf[28] = (hMinus1 >> 8) & 0xff;
  buf[29] = (hMinus1 >> 16) & 0xff;
  return buf;
}

test('findOpenSyncPrs filters only open content/sync-* PRs', () => {
  const fakeExec = () =>
    JSON.stringify([
      { number: 101, headRefName: 'feat/other', title: 'unrelated' },
      { number: 102, headRefName: 'content/sync-2026-12-25', title: 'sync' },
    ]);
  const open = findOpenSyncPrs('jh1nresh/SAV-E-landing', fakeExec);
  assert.equal(open.length, 1);
  assert.equal(open[0].number, 102);
});

test('runCloudWebSync aborts before opening PR if validate_pack.py --web-sync fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'savvy-cloud-sync-'));
  try {
    mkdirSync(join(dir, '_assets'), { recursive: true });
    writeFileSync(join(dir, '_assets', 'validate_pack.py'), '# stub\n');
    mkdirSync(join(dir, '2026-12-25-test-pack'), { recursive: true });

    let openPrCalled = false;
    const fakeSync = opts => {
      if (opts.openPr) openPrCalled = true;
      return {
        packs: 1,
        writtenCount: 0,
        results: [{ folder: '2026-12-25-test-pack', action: 'dry-run:create' }],
      };
    };
    const failingExec = () => {
      throw new Error('validate_pack failed: closed shop');
    };

    assert.throws(
      () =>
        runCloudWebSync(
          { outputDir: dir, repoRoot: dir, repoSlug: 'jh1nresh/SAV-E-landing' },
          { execFn: failingExec, syncFn: fakeSync },
        ),
      /closed shop/,
    );
    assert.equal(openPrCalled, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runCloudWebSync skips opening duplicate PR when a content/sync-* PR is already open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'savvy-cloud-sync-dup-'));
  try {
    mkdirSync(join(dir, '_assets'), { recursive: true });
    writeFileSync(join(dir, '_assets', 'validate_pack.py'), '# stub\n');
    mkdirSync(join(dir, '2026-12-25-test-pack'), { recursive: true });

    let openPrCalled = false;
    const fakeSync = opts => {
      if (opts.openPr) openPrCalled = true;
      return {
        packs: 1,
        writtenCount: 0,
        results: [{ folder: '2026-12-25-test-pack', action: 'dry-run:create' }],
      };
    };
    const fakeExec = cmd => {
      if (cmd === 'gh') {
        return JSON.stringify([{ number: 299, headRefName: 'content/sync-existing' }]);
      }
      return '';
    };

    const res = runCloudWebSync(
      { outputDir: dir, repoRoot: dir, repoSlug: 'jh1nresh/SAV-E-landing' },
      { execFn: fakeExec, syncFn: fakeSync },
    );
    assert.equal(res.status, 'skipped_existing_pr');
    assert.equal(openPrCalled, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('isMetroFoodPack detects Taipei MRT folder naming and direct_map_comment2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'savvy-metro-detect-'));
  try {
    assert.equal(isMetroFoodPack(dir, '2026-12-25-taipei-guting-food'), true);
    assert.equal(isMetroFoodPack(dir, '2026-12-25-taipei-winter-exhibitions'), false);
    writeFileSync(join(dir, 'slides.json'), JSON.stringify({ entry_experiment: 'direct_map_comment2' }));
    assert.equal(isMetroFoodPack(dir, '2026-12-25-custom-slug'), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('syncOutputToWeb copies prebuilt pin-01.webp when raw real_bgs is absent (cloud mode)', () => {
  const root = mkdtempSync(join(tmpdir(), 'savvy-prebuilt-pin-'));
  try {
    const outputDir = join(root, 'ops');
    const repoRoot = join(root, 'web');
    const packDir = join(outputDir, '2026-12-25-cloud-pin-test');
    mkdirSync(packDir, { recursive: true });
    mkdirSync(join(repoRoot, 'content', 'travel'), { recursive: true });
    mkdirSync(join(repoRoot, 'public', 'posts'), { recursive: true });

    writeFileSync(join(packDir, '01.webp'), makeMinimalWebp(1080, 1350));
    writeFileSync(join(packDir, '02.webp'), makeMinimalWebp(1080, 1350));
    writeFileSync(join(packDir, 'pin-01.webp'), makeMinimalWebp(320, 240));
    writeFileSync(
      join(packDir, 'slides.json'),
      JSON.stringify({
        slug: 'cloud-pin-test',
        platform: 'threads',
        cover: { title_lines: ['雲端測試'], subtitle: '測試副標', bg: 'real_bgs/cover.jpg' },
        items: [
          {
            index: '01',
            title: '測試老店',
            zone: '大安區',
            bg: 'real_bgs/missing-in-git.jpg',
            desc: '在地人氣老店\n湯頭濃郁順口',
            tag_label: '必點',
            tag_value: '招牌麵 NT$90',
          },
        ],
      }),
    );
    writeFileSync(
      join(packDir, 'threads-copy.md'),
      '# Copy\n## 主貼文\n```text\n測試老店推薦\n```\n',
    );

    const res = syncOutputToWeb({ outputDir, repoRoot, skipBuild: true });
    assert.equal(res.writtenCount, 1);
    assert.equal(existsSync(join(repoRoot, 'public', 'posts', 'cloud-pin-test', 'pin-01.webp')), true);
    assert.equal(res.results[0].record.places[0].photoSrc, '/posts/cloud-pin-test/pin-01.webp');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
