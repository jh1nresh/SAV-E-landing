import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  EDITORIAL_BUNDLE,
  EDITORIAL_IMAGE,
  THREADS_JSON,
  TRAVEL_JSON,
  editorialContentOnly,
  editorialContentOnlyFromNameStatus,
  isAllowedEditorialContentPath,
  parseNameStatus,
} from '../../scripts/editorial-content-gate.mjs';
import {
  STATION_SLUG_MAP,
  buildParagraphFromText,
  buildThreadPostFromPack,
  buildTravelGuideFromPack,
  discoverOutputPacks,
  isEnglishOnlyPack,
  isSelfGuideLink,
  isSimplifiedVariantPack,
  listExistingSyncBranches,
  normalizeTaiwanAddress,
  parseArgs,
  parseCopyMarkdown,
  readWebpDimensions,
  resolveStagePaths,
  resolveStationSlug,
  resolveSyncBranchName,
  sanitizePublicText,
  slugFromFolder,
  syncOutputToWeb,
  toTraditionalZh,
} from '../../scripts/sync-output-to-web.mjs';
import { validatePostImages } from '../../lib/post-images.mjs';
import { getAffiliatesForPage, getTravelMerchantLink } from '../../lib/affiliates-core.mjs';
import { findBuildScriptViolations } from '../../scripts/guard-build-scripts.mjs';

const repoRootDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
registerHooks({
  resolve(specifier, context, nextResolve) {
    let base = null;
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file:')
    ) {
      base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (base && !existsSync(base)) {
      for (const ext of ['.ts', '.tsx', '.mjs', '.js']) {
        if (existsSync(base + ext)) {
          return { url: pathToFileURL(base + ext).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file:') && url.endsWith('.json')) {
      return {
        format: 'json',
        source: readFileSync(fileURLToPath(url), 'utf8'),
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

function makeVp8Webp(width, height) {
  const buf = Buffer.alloc(30);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(22, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8 ', 12, 'ascii');
  buf.writeUInt32LE(10, 16);
  // Frame tag: keyframe (bit 0 = 0)
  buf[20] = 0x10;
  buf[21] = 0x00;
  buf[22] = 0x00;
  // Start code 0x9d 0x01 0x2a
  buf[23] = 0x9d;
  buf[24] = 0x01;
  buf[25] = 0x2a;
  buf.writeUInt16LE(width & 0x3fff, 26);
  buf.writeUInt16LE(height & 0x3fff, 28);
  return buf;
}

function makeVp8lWebp(width, height) {
  const buf = Buffer.alloc(25);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(17, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8L', 12, 'ascii');
  buf.writeUInt32LE(5, 16);
  buf[20] = 0x2f;
  const bits = (((height - 1) & 0x3fff) << 14) | ((width - 1) & 0x3fff);
  buf.writeUInt32LE(bits >>> 0, 21);
  return buf;
}

function makeVp8xWebp(width, height) {
  const buf = Buffer.alloc(30);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(22, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8X', 12, 'ascii');
  buf.writeUInt32LE(10, 16);
  const wMinus1 = width - 1;
  const hMinus1 = height - 1;
  buf[24] = wMinus1 & 0xff;
  buf[25] = (wMinus1 >>> 8) & 0xff;
  buf[26] = (wMinus1 >>> 16) & 0xff;
  buf[27] = hMinus1 & 0xff;
  buf[28] = (hMinus1 >>> 8) & 0xff;
  buf[29] = (hMinus1 >>> 16) & 0xff;
  return buf;
}

test('readWebpDimensions parses VP8, VP8L, and VP8X headers and rejects invalid buffers', () => {
  assert.deepEqual(readWebpDimensions(makeVp8Webp(1080, 1350)), { width: 1080, height: 1350 });
  assert.deepEqual(readWebpDimensions(makeVp8lWebp(1080, 1440)), { width: 1080, height: 1440 });
  assert.deepEqual(readWebpDimensions(makeVp8xWebp(1920, 1080)), { width: 1920, height: 1080 });

  // Also test VP8 with upper scale bits set in width/height fields
  const vp8Scaled = makeVp8Webp(1080, 1350);
  vp8Scaled.writeUInt16LE((2 << 14) | 1080, 26);
  vp8Scaled.writeUInt16LE((1 << 14) | 1350, 28);
  assert.deepEqual(readWebpDimensions(vp8Scaled), { width: 1080, height: 1350 });

  assert.throws(() => readWebpDimensions(Buffer.from('not a webp')), /too short|Invalid WebP/);
  assert.throws(() => readWebpDimensions(Buffer.alloc(32)), /RIFF\/WEBP/);
  const badVp8 = makeVp8Webp(100, 100);
  badVp8[23] = 0x00;
  assert.throws(() => readWebpDimensions(badVp8), /start code/);
  const badVp8l = makeVp8lWebp(100, 100);
  badVp8l[20] = 0x00;
  assert.throws(() => readWebpDimensions(badVp8l), /0x2f/);
});

test('editorial-content-gate allowlist permits only safe editorial content and rejects traversal/code/deletes', () => {
  const allowed = [
    'content/travel/taipei-winter-sweet-soup.json',
    'content/travel/taichung-local-food-top-6.json',
    'content/threads/Dgbt9Luj4xB.json',
    'content/threads/De9MN_VlRw-.json',
    'public/posts/taipei-winter-sweet-soup/01.webp',
    'public/posts/shanghai-disneyland-guide/14.webp',
    'public/travel/yilan-snacks/001.png',
    'public/travel/yilan-snacks/02.jpg',
    'public/travel/yilan-snacks/03.jpeg',
    'lib/editorial.public.json',
  ];
  assert.equal(editorialContentOnly(allowed), true);
  assert.ok(TRAVEL_JSON.test(allowed[0]));
  assert.ok(THREADS_JSON.test(allowed[2]));
  assert.ok(EDITORIAL_IMAGE.test(allowed[4]));
  assert.ok(EDITORIAL_IMAGE.test('public/posts/taipei-dingxi-food/pin-01.webp'));
  assert.ok(EDITORIAL_IMAGE.test('public/posts/taipei-dingxi-food/pin-06.webp'));
  assert.equal(EDITORIAL_IMAGE.test('public/posts/taipei-dingxi-food/pin-evil.webp'), false);
  assert.equal(
    editorialContentOnly([
      'content/travel/taipei-dingxi-food.json',
      'public/posts/taipei-dingxi-food/pin-01.webp',
    ]),
    true,
  );
  assert.ok(EDITORIAL_BUNDLE.test(allowed[9]));

  const rejected = [
    '',
    'package.json',
    'lib/affiliates-core.mjs',
    'scripts/sync-output-to-web.mjs',
    'scripts/editorial-content-gate.mjs',
    '.github/workflows/editorial-content-automerge.yml',
    'app/page.tsx',
    'content/travel/../package.json',
    'content/travel/./foo.json',
    'content/travel/Bad_Slug.json',
    'content/travel/nested/foo.json',
    'content/threads/bad/code.json',
    'public/posts/taipei-winter-sweet-soup/../evil.webp',
    'public/posts/taipei-winter-sweet-soup/cover.webp',
    'public/posts/taipei-winter-sweet-soup/1.webp',
    'public/posts/taipei-winter-sweet-soup/01.svg',
    'public/posts/taipei-winter-sweet-soup/01.webp\0.png',
    'public\\posts\\taipei-winter-sweet-soup\\01.webp',
    'docs/EDITORIAL-AUTO-SYNC.md',
  ];
  for (const bad of rejected) {
    assert.equal(isAllowedEditorialContentPath(bad), false, `expected reject: ${bad}`);
  }
  assert.equal(editorialContentOnly([]), false);
  assert.equal(editorialContentOnly([allowed[0], 'package.json']), false);

  // Name-status checks: allow A/M, reject D/R/C/T
  const addModRaw = 'A\0content/travel/yilan-snacks.json\0M\0lib/editorial.public.json\0';
  assert.equal(editorialContentOnlyFromNameStatus(parseNameStatus(addModRaw)), true);

  const deleteRaw = 'D\0content/travel/yilan-snacks.json\0';
  assert.equal(editorialContentOnlyFromNameStatus(parseNameStatus(deleteRaw)), false);

  const renameRaw =
    'R100\0content/travel/old.json\0content/travel/new.json\0';
  assert.equal(editorialContentOnlyFromNameStatus(parseNameStatus(renameRaw)), false);

  const typechangeRaw = 'T\0public/posts/yilan-snacks/01.webp\0';
  assert.equal(editorialContentOnlyFromNameStatus(parseNameStatus(typechangeRaw)), false);
});

test('slugFromFolder maps curated folders and normalizes future dated/platform folders', () => {
  assert.equal(slugFromFolder('2026-12-03-taipei-dec-exhibitions'), 'taipei-dec-2026-exhibitions');
  assert.equal(slugFromFolder('shanghai-disneyland-guide'), 'shanghai-disneyland-guide');
  assert.equal(slugFromFolder('2026-12-04-taipei-winter-sweet-soup'), 'taipei-winter-sweet-soup');
  assert.equal(slugFromFolder('2026-12-03-taichung-xhs-food'), 'taichung-local-food-top-6');
  assert.equal(slugFromFolder('2026-12-04-taiwan-daoxiaomian-xhs'), 'taiwan-daoxiaomian-top-6');
  assert.equal(slugFromFolder('2026-12-04-chiayi-turkey-rice-xhs'), 'chiayi-turkey-rice-top-6');

  assert.equal(slugFromFolder('2026-12-05-yilan-snacks-xhs'), 'yilan-snacks');
  assert.equal(slugFromFolder('2026-12-06-tainan-beef-soup-threads'), 'tainan-beef-soup');
  assert.equal(slugFromFolder('tokyo_ramen_guide'), 'tokyo-ramen-guide');
  assert.throws(() => slugFromFolder(''), /non-empty/);
  assert.throws(() => slugFromFolder('---'), /valid slug/);
});

test('toTraditionalZh and parseCopyMarkdown handle XHS and Threads copy cleanly', () => {
  const converted = toTraditionalZh(
    '听劝交作业｜嘉义刘里长火鸡肉饭与台中山河鲁肉饭、肉员、萝卜干（台币）',
  );
  assert.equal(converted, '嘉義劉里長火雞肉飯與台中山河魯肉飯、肉圓、蘿蔔乾（台幣）');

  const md = [
    '# 台北湯圓必吃｜Threads 貼文文案',
    '',
    '## 一、主貼文',
    '```text',
    '《台北湯圓必吃》',
    '01 御品元冰火湯圓',
    '📌 出門前先看公休日。',
    '```',
    '## 二、作者第 1 則留言',
    '```text',
    '2 個避坑補充：',
    '・雙連圓仔湯週一休。',
    '```',
    '## 三、作者第 2 則留言',
    '```text',
    '[聯盟佔位提醒｜台灣體驗餐券給 Klook]',
    '・待補 Klook 短鏈',
    '```',
  ].join('\n');
  const parsed = parseCopyMarkdown(md);
  assert.equal(parsed.heading, '台北湯圓必吃');
  assert.match(parsed.mainPost, /御品元冰火湯圓/);
  assert.ok(parsed.tips.some(t => t.includes('雙連圓仔湯週一休')));
  assert.ok(parsed.tips.every(t => !t.includes('聯盟佔位提醒')));
});

test('buildTravelGuideFromPack, buildThreadPostFromPack, dry-run, and idempotency work end-to-end', () => {
  const work = mkdtempSync(join(tmpdir(), 'savvy-sync-test-'));
  try {
    const outDir = join(work, 'output');
    const repoRoot = join(work, 'repo');
    mkdirSync(join(outDir, '_assets'), { recursive: true });
    mkdirSync(join(outDir, 'video-only-kit'), { recursive: true });
    writeFileSync(join(outDir, 'video-only-kit', 'demo.mp4'), 'video');

    // Pack 1: Simplified Chinese XHS pack with cheat_sheet
    const packDir = join(outDir, '2026-12-05-yilan-snacks-xhs');
    mkdirSync(packDir, { recursive: true });
    writeFileSync(join(packDir, '01.webp'), makeVp8xWebp(1080, 1440));
    writeFileSync(join(packDir, '02.webp'), makeVp8Webp(1080, 1440));
    writeFileSync(join(packDir, '03.webp'), makeVp8lWebp(1080, 1440));
    writeFileSync(join(packDir, '04.webp'), makeVp8Webp(1080, 1440));
    writeFileSync(
      join(packDir, 'slides.json'),
      JSON.stringify({
        slug: 'yilan-snacks-xhs',
        platform: 'xhs',
        font_locale: 'sc',
        title: '听劝交作业｜宜兰必吃小吃 2 家',
        cover: {
          stamp: '宜兰',
          title_lines: ['宜兰必吃小吃', '2家老店清单'],
          subtitle: '三星葱油饼 · 蒜味肉羹',
        },
        items: [
          {
            index: '01',
            zone: '宜兰礁溪',
            title: '柯氏葱油饼',
            hook: '现擀半煎炸加蛋',
            desc: '外酥内软带满满三星葱香，刷甜辣酱最对味。',
            tag_label: '营业',
            tag_value: '礁溪路四段128号 · 09:00-18:00',
          },
        ],
        cheat_sheet: {
          title: '宜兰老店速查表',
          subtitle: '出发前先看营业时间',
          columns: ['店名 / 区域', '招牌必点', '营业提醒'],
          rows: [
            {
              index: '01',
              shop: '柯氏葱油饼',
              area: '礁溪',
              dish: '加蛋葱油饼',
              tip: '09:00-18:00（周三休）',
            },
          ],
        },
        cta: { summary_line1: '宜兰小吃' },
      }),
    );
    writeFileSync(
      join(packDir, 'xhs-copy.md'),
      '# 宜兰必吃小吃（小红书文案包）\n\n```text\n宜兰老店整理。\n⚠️ 周末排队较久，建议早点到。\n```\n',
    );

    const packs = discoverOutputPacks(outDir);
    assert.equal(packs.length, 1);
    assert.equal(packs[0].folder, '2026-12-05-yilan-snacks-xhs');
    assert.equal(packs[0].defaultSlug, 'yilan-snacks');

    const guide = buildTravelGuideFromPack(packs[0]);
    assert.equal(guide.slug, 'yilan-snacks');
    assert.equal(guide.region, '台灣');
    assert.equal(guide.city, '宜蘭');
    assert.equal(guide.date, '2026-12-05');
    assert.ok(!guide.title.includes('听劝'), 'should convert/strip simplified XHS prefix');
    assert.equal(guide.images.length, 4);
    assert.deepEqual(
      guide.images.map(i => [i.src, i.width, i.height]),
      [
        ['/posts/yilan-snacks/01.webp', 1080, 1440],
        ['/posts/yilan-snacks/02.webp', 1080, 1440],
        ['/posts/yilan-snacks/03.webp', 1080, 1440],
        ['/posts/yilan-snacks/04.webp', 1080, 1440],
      ],
    );
    assert.ok(guide.sections.length >= 2);
    for (const section of guide.sections) {
      assert.ok(section.heading.trim().length > 0);
      assert.ok(section.paragraphs.length > 0);
      if (section.table) {
        for (const row of section.table.rows) {
          assert.equal(row.length, section.table.columns.length);
        }
      }
    }

    // Dry run must write ZERO files
    mkdirSync(repoRoot, { recursive: true });
    const drySummary = syncOutputToWeb({
      outputDir: outDir,
      repoRoot,
      dryRun: true,
      skipBuild: true,
    });
    assert.equal(drySummary.writtenCount, 0);
    assert.equal(drySummary.results[0].action, 'dry-run:create');
    assert.equal(existsSync(join(repoRoot, 'content/travel/yilan-snacks.json')), false);
    assert.equal(existsSync(join(repoRoot, 'public/posts/yilan-snacks/01.webp')), false);

    // Real write creates JSON and images that pass validatePostImages
    const writeSummary = syncOutputToWeb({
      outputDir: outDir,
      repoRoot,
      skipBuild: true,
    });
    assert.equal(writeSummary.writtenCount, 1);
    assert.equal(writeSummary.results[0].action, 'create');
    const writtenGuide = JSON.parse(
      readFileSync(join(repoRoot, 'content/travel/yilan-snacks.json'), 'utf8'),
    );
    assert.doesNotThrow(() => validatePostImages(writtenGuide, repoRoot));

    // Hand-edit JSON and re-run without --force: must idempotently SKIP without clobbering
    const curatedSentinel = { ...writtenGuide, title: '手寫精修版宜蘭攻略' };
    writeFileSync(
      join(repoRoot, 'content/travel/yilan-snacks.json'),
      JSON.stringify(curatedSentinel, null, 2),
    );
    const secondRun = syncOutputToWeb({
      outputDir: outDir,
      repoRoot,
      skipBuild: true,
    });
    assert.equal(secondRun.writtenCount, 0);
    assert.equal(secondRun.results[0].action, 'skip');
    const stillCurated = JSON.parse(
      readFileSync(join(repoRoot, 'content/travel/yilan-snacks.json'), 'utf8'),
    );
    assert.equal(stillCurated.title, '手寫精修版宜蘭攻略');

    // --force explicitly overwrites
    const forceRun = syncOutputToWeb({
      outputDir: outDir,
      repoRoot,
      force: true,
      skipBuild: true,
    });
    assert.equal(forceRun.writtenCount, 1);
    assert.equal(forceRun.results[0].action, 'overwrite');

    // Threads mode validates URL and generates content/threads/<CODE>.json
    assert.throws(
      () => buildThreadPostFromPack(packs[0], { threadsUrl: 'https://example.com/post/123' }),
      /threads-url/,
    );
    const threadPost = buildThreadPostFromPack(packs[0], {
      threadsUrl: 'https://www.threads.com/@savvysave_/post/DgTestCode_1',
    });
    assert.equal(threadPost.code, 'DgTestCode_1');
    assert.equal(threadPost.url, 'https://www.threads.com/@savvysave_/post/DgTestCode_1');
    assert.ok(threadPost.text.trim().length > 0);
    assert.doesNotThrow(() => validatePostImages(threadPost, repoRoot));

    const threadSync = syncOutputToWeb({
      outputDir: outDir,
      repoRoot,
      folder: '2026-12-05-yilan-snacks-xhs',
      kind: 'threads',
      threadsUrl: 'https://www.threads.com/@savvysave_/post/DgTestCode_1',
      skipBuild: true,
    });
    assert.equal(threadSync.writtenCount, 1);
    assert.ok(existsSync(join(repoRoot, 'content/threads/DgTestCode_1.json')));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('parseArgs validates flags and editorial scripts satisfy guard-build-scripts', () => {
  assert.throws(() => parseArgs(['--kind', 'unknown']), /Invalid --kind/);
  assert.throws(() => parseArgs(['--kind', 'threads']), /requires --threads-url/);
  assert.throws(() => parseArgs(['--not-a-flag']), /Unknown CLI argument/);

  const parsed = parseArgs([
    '--folder',
    '2026-12-04-taipei-winter-sweet-soup',
    '--dry-run',
    '--open-pr',
  ]);
  assert.equal(parsed.folder, '2026-12-04-taipei-winter-sweet-soup');
  assert.equal(parsed.dryRun, true);
  assert.equal(parsed.openPr, true);

  const violations = findBuildScriptViolations(process.cwd());
  assert.deepEqual(violations, []);

  // Gate CLI smoke check via stdin
  const gateOut = execFileSync(
    process.execPath,
    ['scripts/editorial-content-gate.mjs'],
    {
      input: 'A\0content/travel/yilan-snacks.json\0A\0public/posts/yilan-snacks/01.webp\0',
      encoding: 'utf8',
    },
  );
  assert.match(gateOut, /All changed files are editorial content/);
});

test('resolveStagePaths skips gitignored lib/editorial.public.json and stages it only when tracked', () => {
  const work = mkdtempSync(join(tmpdir(), 'savvy-stage-paths-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd: work });
    mkdirSync(join(work, 'content/travel'), { recursive: true });
    mkdirSync(join(work, 'public/posts/yilan-snacks'), { recursive: true });
    mkdirSync(join(work, 'lib'), { recursive: true });
    writeFileSync(join(work, 'content/travel/yilan-snacks.json'), '{}\n');
    writeFileSync(join(work, 'public/posts/yilan-snacks/01.webp'), makeVp8Webp(100, 100));
    writeFileSync(join(work, 'lib/editorial.public.json'), '{}\n');

    const synced = [
      {
        jsonRelPath: 'content/travel/yilan-snacks.json',
        imageRelPaths: ['public/posts/yilan-snacks/01.webp'],
      },
    ];

    // Case 1: /lib/editorial.public.json is ignored (matches repo .gitignore)
    writeFileSync(join(work, '.gitignore'), '/lib/editorial.public.json\n');
    const ignoredStage = resolveStagePaths(work, synced);
    assert.deepEqual(ignoredStage, [
      'content/travel/yilan-snacks.json',
      'public/posts/yilan-snacks/01.webp',
    ]);
    assert.doesNotThrow(() =>
      execFileSync('git', ['add', '--', ...ignoredStage], { cwd: work, stdio: 'ignore' }),
    );

    // Case 2: lib/editorial.public.json is NOT ignored
    writeFileSync(join(work, '.gitignore'), '');
    const trackedStage = resolveStagePaths(work, synced);
    assert.deepEqual(trackedStage, [
      'content/travel/yilan-snacks.json',
      'public/posts/yilan-snacks/01.webp',
      'lib/editorial.public.json',
    ]);
    assert.doesNotThrow(() =>
      execFileSync('git', ['add', '--', ...trackedStage], { cwd: work, stdio: 'ignore' }),
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('buildTravelGuideFromPack preserves main copy in copy-only packs regardless of tips and infers Disney cities accurately', () => {
  const work = mkdtempSync(join(tmpdir(), 'savvy-copy-only-'));
  try {
    const cases = [
      {
        name: 'copy-only with separate tips block',
        folder: '2026-12-06-tainan-beef-soup-threads',
        copyMd: [
          '# 台南牛肉湯必吃名單｜Threads 貼文文案',
          '',
          '## 一、主貼文',
          '```text',
          '整理台南 3 家在地老饕早起也要排的溫體牛肉湯。',
          '',
          '01 六千泓佐土產牛肉：清晨五點抽號碼牌，頭湯最鮮甜。',
          '',
          '02 文章牛肉湯：安平宵夜與早餐都吃得到，招牌牛腩湯必點。',
          '```',
          '## 二、作者第 1 則留言',
          '```text',
          '2 個避坑補充：',
          '・週二多數牛墟休市，出發前先確認公休。',
          '```',
        ].join('\n'),
        slides: null,
        expectedMainSnippet: '六千泓佐土產牛肉',
        expectedTipSnippet: '週二多數牛墟休市',
        expectedCity: '台南',
        expectedRegion: '台灣',
      },
      {
        name: 'copy-only with inline warning tip only',
        folder: '2026-12-07-kaohsiung-duck-rice',
        copyMd: [
          '# 高雄鴨肉飯精選',
          '',
          '```text',
          '鴨肉珍煙燻香氣足，肉燥淋飯配下水湯最剛好。',
          '',
          '⚠️ 鹽埕老店週二固定公休，建議十一點半前抵達。',
          '```',
        ].join('\n'),
        slides: null,
        expectedMainSnippet: '鴨肉珍煙燻香氣足',
        expectedTipSnippet: '鹽埕老店週二固定公休',
        expectedCity: '高雄',
        expectedRegion: '台灣',
      },
      {
        name: 'copy-only without any tips',
        folder: '2026-12-08-tokyo-disney-guide',
        copyMd: [
          '# 東京迪士尼攻略',
          '',
          '```text',
          '東京迪士尼海洋新園區奇幻泉鄉攻略，建議入園立刻抽 DPA。',
          '```',
        ].join('\n'),
        slides: null,
        expectedMainSnippet: '奇幻泉鄉攻略',
        expectedTipSnippet: null,
        expectedCity: '東京',
        expectedRegion: '日本',
      },
      {
        name: 'slides.json without items/routes/cheat_sheet still preserves main copy alongside tips',
        folder: '2026-12-09-hk-disney-guide',
        copyMd: [
          '# 香港迪士尼一日攻略｜Threads 貼文文案',
          '',
          '```text',
          '香港迪士尼魔雪奇緣世界排隊動線與夜間煙火卡位整理。',
          '```',
          '```text',
          '・提早入園證建議於開園前一小時進場。',
          '```',
        ].join('\n'),
        slides: {
          title: '香港迪士尼一日攻略',
          cover: { stamp: '香港' },
        },
        expectedMainSnippet: '魔雪奇緣世界排隊動線',
        expectedTipSnippet: '提早入園證',
        expectedCity: '香港',
        expectedRegion: '香港',
      },
    ];

    for (const tc of cases) {
      const packDir = join(work, tc.folder);
      mkdirSync(packDir, { recursive: true });
      writeFileSync(join(packDir, '01.webp'), makeVp8Webp(1080, 1350));
      writeFileSync(join(packDir, 'threads-copy.md'), tc.copyMd);
      if (tc.slides) {
        writeFileSync(join(packDir, 'slides.json'), JSON.stringify(tc.slides));
      }
      const [pack] = discoverOutputPacks(work).filter(p => p.folder === tc.folder);
      assert.ok(pack, `pack discovered for ${tc.name}`);
      const guide = buildTravelGuideFromPack(pack);

      assert.equal(guide.city, tc.expectedCity, `city mismatch for ${tc.name}`);
      assert.equal(guide.region, tc.expectedRegion, `region mismatch for ${tc.name}`);

      // Primary content section must always come first and retain mainPost prose
      assert.ok(guide.sections.length >= 1, `sections non-empty for ${tc.name}`);
      const primaryText = guide.sections[0].paragraphs.map(p => p.text).join('\n');
      assert.ok(
        primaryText.includes(tc.expectedMainSnippet),
        `${tc.name}: expected primary section to contain "${tc.expectedMainSnippet}", got: ${primaryText}`,
      );

      const tipsSections = guide.sections.filter(s => s.heading.includes('避坑'));
      if (tc.expectedTipSnippet) {
        assert.equal(tipsSections.length, 1, `${tc.name}: expected tips section`);
        const tipsText = tipsSections[0].paragraphs.map(p => p.text).join('\n');
        assert.ok(
          tipsText.includes(tc.expectedTipSnippet),
          `${tc.name}: expected tips section to contain "${tc.expectedTipSnippet}"`,
        );
        assert.equal(guide.sections.length, 3, `${tc.name}: expected main + tips + comparison sections`);
      } else {
        assert.equal(tipsSections.length, 0, `${tc.name}: expected no tips section`);
        assert.equal(guide.sections.length, 2, `${tc.name}: expected main + comparison sections`);
      }

      // Generated guides must satisfy affiliate CI checks out-of-the-box with zero code edits
      for (const locale of ['zh-Hant', 'en']) {
        const offers = getAffiliatesForPage('travel', guide.slug, { locale });
        assert.ok(offers.length >= 3, `${tc.name}: expected >= 3 offers (${locale})`);
      }
      const airaloLink = getTravelMerchantLink(guide.slug, 'Airalo');
      assert.ok(airaloLink, `${tc.name}: expected active Airalo table link (p=8310)`);
      assert.equal(new URL(airaloLink.href).searchParams.get('p'), '8310');
      let linkedMerchantRows = 0;
      const seenTableSubIds = new Set();
      for (const section of guide.sections) {
        if (!section.table) continue;
        for (const [firstCell] of section.table.rows) {
          const link = getTravelMerchantLink(guide.slug, firstCell, { locale: 'zh-Hant' });
          if (['Klook', 'Trip.com', 'Trip.com eSIM', 'Airalo', 'KKday'].includes(firstCell)) {
            assert.ok(link, `${tc.name}: expected table link for ${firstCell}`);
            assert.equal(seenTableSubIds.has(link.subId), false, `${tc.name}: duplicate subId ${link.subId}`);
            seenTableSubIds.add(link.subId);
            if (firstCell === 'Trip.com eSIM' || firstCell === 'Airalo') {
              assert.equal(link.merchant, 'airalo');
              const url = new URL(link.href);
              assert.equal(url.origin + url.pathname, 'https://tp.media/r');
              assert.equal(url.searchParams.get('p'), '8310');
            }
            linkedMerchantRows += 1;
          } else {
            assert.equal(link, null, `${tc.name}: non-merchant row "${firstCell}" must not link`);
          }
        }
      }
      assert.ok(
        linkedMerchantRows >= 3,
        `${tc.name}: expected >= 3 linked merchant rows for CI parity, got ${linkedMerchantRows}`,
      );

      for (const section of guide.sections) {
        assert.ok(section.paragraphs.length > 0, `${tc.name}: non-empty paragraphs`);
        for (const p of section.paragraphs) {
          assert.ok(p.text.trim().length > 0, `${tc.name}: non-empty paragraph text`);
        }
      }
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('isSimplifiedVariantPack and syncOutputToWeb exclude -sc variants while keeping standalone XHS and TC packs', () => {
  const excludedCases = [
    { folder: '2026-12-06-kaohsiung-winter-hotpot-sc', slides: { font_locale: 'sc' }, copyKind: 'threads' },
    { folder: '2026-12-07-taipei-xingtiangong-food-sc', slides: null, copyKind: 'threads' },
    { folder: '2026-12-09-taipei-nanjing-sanmin-food-zh-cn', slides: null, copyKind: 'threads' },
    { folder: '2026-12-09-taipei-nanjing-sanmin-food-zh-hans', slides: null, copyKind: 'threads' },
    { folder: '2026-12-10-kaohsiung-hotpot-alt', slides: { slug: 'kaohsiung-hotpot-sc' }, copyKind: 'threads' },
    { folder: '2026-12-10-kaohsiung-hotpot-alt', slides: { font_locale: 'sc' }, copyKind: 'threads' },
    { folder: '2026-12-10-taiwan-xhs-food-sc', slides: { platform: 'xhs', font_locale: 'sc' }, copyKind: 'xhs' },
  ];
  for (const tc of excludedCases) {
    assert.equal(
      isSimplifiedVariantPack({ folder: tc.folder, copyKind: tc.copyKind }, tc.slides),
      true,
      `expected excluded: ${tc.folder}`,
    );
  }

  const keptCases = [
    { folder: '2026-12-06-kaohsiung-winter-hotpot', slides: null, copyKind: 'threads' },
    { folder: '2026-12-08-tainan-xhs-food', slides: { platform: 'xhs', font_locale: 'sc' }, copyKind: 'xhs' },
    { folder: '2026-12-09-stinky-tofu-meesua-xhs', slides: { font_locale: 'sc' }, copyKind: 'xhs' },
    { folder: '2026-12-10-taipei-scenic-walk', slides: null, copyKind: 'threads' },
  ];
  for (const tc of keptCases) {
    assert.equal(
      isSimplifiedVariantPack({ folder: tc.folder, copyKind: tc.copyKind }, tc.slides),
      false,
      `expected kept: ${tc.folder}`,
    );
  }

  // End-to-end sync verification: -sc variants are skipped even with --folder or --force
  const work = mkdtempSync(join(tmpdir(), 'savvy-sc-skip-'));
  try {
    const outDir = join(work, 'output');
    const repoRoot = join(work, 'repo');
    mkdirSync(repoRoot, { recursive: true });

    const scDir = join(outDir, '2026-12-06-kaohsiung-winter-hotpot-sc');
    mkdirSync(scDir, { recursive: true });
    writeFileSync(join(scDir, '01.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(
      join(scDir, 'slides.json'),
      JSON.stringify({ slug: 'kaohsiung-winter-hotpot-top-6-sc', font_locale: 'sc', title: '高雄暖冬火锅' }),
    );
    writeFileSync(join(scDir, 'threads-copy.md'), '# 高雄暖冬火锅\n\n```text\n火锅清单。\n```\n');

    const tcDir = join(outDir, '2026-12-06-kaohsiung-winter-hotpot');
    mkdirSync(tcDir, { recursive: true });
    writeFileSync(join(tcDir, '01.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(join(tcDir, 'threads-copy.md'), '# 高雄暖冬火鍋\n\n```text\n老字號火鍋名單。\n```\n');

    const xhsDir = join(outDir, '2026-12-08-tainan-xhs-food');
    mkdirSync(xhsDir, { recursive: true });
    writeFileSync(join(xhsDir, '01.webp'), makeVp8Webp(1080, 1440));
    writeFileSync(
      join(xhsDir, 'slides.json'),
      JSON.stringify({ slug: 'tainan-xhs-food', platform: 'xhs', font_locale: 'sc', title: '台南小吃' }),
    );
    writeFileSync(join(xhsDir, 'xhs-copy.md'), '# 台南小吃\n\n```text\n台南牛肉汤。\n```\n');

    const bulk = syncOutputToWeb({ outputDir: outDir, repoRoot, skipBuild: true });
    assert.equal(bulk.writtenCount, 2);
    const scResult = bulk.results.find(r => r.folder === '2026-12-06-kaohsiung-winter-hotpot-sc');
    assert.equal(scResult?.action, 'skip');
    assert.match(scResult?.reason ?? '', /simplified Chinese/i);
    assert.equal(existsSync(join(repoRoot, 'content/travel/kaohsiung-winter-hotpot-sc.json')), false);
    assert.equal(existsSync(join(repoRoot, 'public/posts/kaohsiung-winter-hotpot-sc/01.webp')), false);
    assert.equal(existsSync(join(repoRoot, 'content/travel/kaohsiung-winter-hotpot.json')), true);
    assert.equal(existsSync(join(repoRoot, 'content/travel/tainan-food.json')), true);

    const forcedSc = syncOutputToWeb({
      outputDir: outDir,
      repoRoot,
      folder: '2026-12-06-kaohsiung-winter-hotpot-sc',
      force: true,
      skipBuild: true,
    });
    assert.equal(forcedSc.writtenCount, 0);
    assert.equal(forcedSc.results[0].action, 'skip');
    assert.equal(existsSync(join(repoRoot, 'content/travel/kaohsiung-winter-hotpot-sc.json')), false);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('buildParagraphFromText and buildTravelGuideFromPack convert HTTPS URLs into valid clickable paragraph links', () => {
  const cases = [
    {
      name: 'trailing colon + klook short link',
      input: '高雄皮克斯展 Klook 獨家預售直達連結（12/17 前雙人票 1,650）： https://klook.tpx.lu/BVY7IaRt',
      expectedHrefs: ['https://klook.tpx.lu/BVY7IaRt'],
      expectedLabels: ['前往 Klook 預訂'],
      expectedText: '高雄皮克斯展 Klook 獨家預售直達連結（12/17 前雙人票 1,650）',
    },
    {
      name: 'inline CJK parenthesized trip.com link with trailing period',
      input: '即時房價參考（https://www.trip.com/t/Ibsin6jqGX2）。',
      expectedHrefs: ['https://www.trip.com/t/Ibsin6jqGX2'],
      expectedLabels: ['前往 Trip.com 查看'],
      expectedText: '即時房價參考。',
    },
    {
      name: 'tp.media affiliate redirect for klook',
      input: '・烏來湯屋方案：https://tp.media/r?marker=810133&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F60461%2F',
      expectedHrefs: [
        'https://tp.media/r?marker=810133&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F60461%2F',
      ],
      expectedLabels: ['前往 Klook 預訂'],
    },
    {
      name: 'duplicate URLs are deduplicated and non-https URLs are not turned into links',
      input:
        '預約連結 https://klook.tpx.lu/Dup1 與重複 https://klook.tpx.lu/Dup1 和不安全 http://insecure.example.com/path',
      expectedHrefs: ['https://klook.tpx.lu/Dup1'],
      expectedLabels: ['前往 Klook 預訂'],
    },
    {
      name: 'bare standalone URL still yields non-empty paragraph text',
      input: 'https://www.kkday.com/zh-tw/product/12345',
      expectedHrefs: ['https://www.kkday.com/zh-tw/product/12345'],
      expectedLabels: ['前往 KKday 預訂'],
    },
    {
      name: 'URL followed immediately by Chinese sentence delimiter preserves subsequent sentence',
      input: '訂票：https://klook.tpx.lu/BVY7IaRt。週二固定休館。',
      expectedHrefs: ['https://klook.tpx.lu/BVY7IaRt'],
      expectedLabels: ['前往 Klook 預訂'],
      expectedText: '訂票。週二固定休館。',
    },
    {
      name: 'forbidden Google hosts are never added to links',
      input: '地圖 https://maps.google.com/?q=taipei 與 https://fonts.googleapis.com/css',
      expectedHrefs: [],
      expectedLabels: [],
    },
  ];

  for (const tc of cases) {
    const para = buildParagraphFromText(tc.input);
    assert.ok(para.text.trim().length > 0, `${tc.name}: non-empty text`);
    const actualHrefs = (para.links ?? []).map(l => l.href);
    const actualLabels = (para.links ?? []).map(l => l.label);
    assert.deepEqual(actualHrefs, tc.expectedHrefs, `${tc.name}: hrefs mismatch`);
    assert.deepEqual(actualLabels, tc.expectedLabels, `${tc.name}: labels mismatch`);
    if (tc.expectedText) {
      assert.equal(para.text, tc.expectedText, `${tc.name}: text mismatch`);
    }
    for (const link of para.links ?? []) {
      assert.equal(new URL(link.href).protocol, 'https:', `${tc.name}: https protocol`);
      assert.ok(link.label.trim().length > 0, `${tc.name}: non-empty label`);
      assert.equal(para.text.includes(link.href), false, `${tc.name}: raw URL stripped from text`);
    }
  }

  // End-to-end pack test reproducing the Mundo Pixar two-line booking CTA comment
  const work = mkdtempSync(join(tmpdir(), 'savvy-links-e2e-'));
  try {
    const packDir = join(work, '2026-12-08-kaohsiung-mundo-pixar');
    mkdirSync(packDir, { recursive: true });
    writeFileSync(join(packDir, '01.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(
      join(packDir, 'threads-copy.md'),
      [
        '# 高雄皮克斯世界巡迴展攻略｜Threads 貼文文案',
        '',
        '## 一、主貼文',
        '```text',
        '高雄皮克斯展 12/18 登場，預售票倒數中。',
        '```',
        '## 二、作者第 1 則留言',
        '```text',
        '2 個入場提醒：',
        '・週二固定休館。',
        '```',
        '## 三、作者第 2 則留言',
        '```text',
        '高雄《Mundo Pixar》Klook 獨家預售直達連結（12/17 前雙人票 1,650）：',
        'https://klook.tpx.lu/BVY7IaRt',
        '```',
      ].join('\n'),
    );

    const [pack] = discoverOutputPacks(work, { folder: '2026-12-08-kaohsiung-mundo-pixar' });
    const guide = buildTravelGuideFromPack(pack);
    const tipsSection = guide.sections.find(s => s.heading.includes('避坑'));
    assert.ok(tipsSection, 'expected tips section');

    const bookingPara = tipsSection.paragraphs.find(p =>
      p.links?.some(l => l.href.startsWith('https://tp.media/r?') && l.href.includes('228488-mundo-pixar-experience')),
    );
    assert.ok(bookingPara, 'expected known klook.tpx.lu shortlink canonicalized into tp.media/r with sub_id');
    const bookingUrl = new URL(bookingPara.links[0].href);
    assert.equal(bookingUrl.searchParams.get('p'), '4110');
    assert.equal(bookingUrl.searchParams.get('sub_id'), 'web_kaohsiung-mundo-pixar_p1');
    assert.equal(
      bookingUrl.searchParams.get('u'),
      'https://www.klook.com/zh-TW/activity/228488-mundo-pixar-experience/',
    );
    assert.match(bookingPara.text, /Mundo Pixar/);
    assert.equal(bookingPara.text.includes('https://'), false);
    assert.equal(bookingPara.links[0].label, '前往 Klook 預訂');

    // Invariants across every section: unique paragraph text, no raw booking URLs in text/tldr/faqs
    for (const section of guide.sections) {
      const seenText = new Set();
      for (const p of section.paragraphs) {
        assert.ok(p.text.trim().length > 0);
        assert.equal(seenText.has(p.text), false, `duplicate paragraph text: ${p.text}`);
        seenText.add(p.text);
        assert.equal(/https:\/\/klook\.tpx\.lu/.test(p.text), false, 'no raw Klook URL in text');
        const seenHref = new Set();
        for (const l of p.links ?? []) {
          assert.equal(new URL(l.href).protocol, 'https:');
          assert.ok(l.label.trim().length > 0);
          assert.equal(seenHref.has(l.href), false);
          seenHref.add(l.href);
        }
      }
    }
    for (const line of guide.tldr ?? []) {
      assert.equal(/https:\/\//.test(line), false, 'no raw URL in tldr');
    }
    for (const faq of guide.faqs ?? []) {
      assert.equal(/https:\/\//.test(faq.a), false, 'no raw URL in faq');
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('isEnglishOnlyPack and buildTravelGuideFromPack publish *-en packs as enOnly guides for /en/travel', () => {
  assert.equal(isEnglishOnlyPack('2026-12-09-taipei-xingtiangong-locals-en'), true);
  assert.equal(isEnglishOnlyPack('2026-12-09-taipei-guide', { slug: 'taipei-guide-en' }), true);
  assert.equal(isEnglishOnlyPack('2026-12-09-taipei-guide', { font_locale: 'en' }), true);
  assert.equal(isEnglishOnlyPack('2026-12-09-taipei-green-tea'), false);
  assert.equal(isEnglishOnlyPack('2026-12-09-taipei-ramen'), false);

  const work = mkdtempSync(join(tmpdir(), 'savvy-en-only-'));
  try {
    const packDir = join(work, '2026-12-09-taipei-xingtiangong-locals-en');
    mkdirSync(packDir, { recursive: true });
    writeFileSync(join(packDir, '01.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(join(packDir, '02.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(
      join(packDir, 'slides.json'),
      JSON.stringify({
        slug: 'taipei-xingtiangong-locals-en',
        title: 'Xingtian Temple Station Taipei: 6 Local Eats',
        cover: {
          stamp: '台北',
          subtitle: 'Skip the tourist traps · Verified Taipei MRT picks',
        },
        items: [
          {
            index: '01',
            zone: 'Exit 3 · Cozy Korean Spot',
            title: 'Dong Hui Korean',
            hook: 'Pork Bone Potato Soup · Pancake',
            desc: 'An office-worker favorite tucked in a Songjiang alley.',
            tag_label: 'INFO',
            tag_value: '29 Ln. 259, Songjiang Rd · 11:30–14:00',
          },
        ],
        cta: { summary_line1: 'Taipei MRT picks' },
      }),
    );

    const [pack] = discoverOutputPacks(work, { folder: '2026-12-09-taipei-xingtiangong-locals-en' });
    assert.equal(pack.isEnglishOnly, true);
    assert.equal(pack.isSimplifiedVariant, false);

    const guide = buildTravelGuideFromPack(pack);
    assert.equal(guide.enOnly, true);
    assert.equal(guide.region, 'Taiwan');
    assert.equal(guide.city, 'Taipei');
    assert.ok(guide.en, 'enOnly guide must populate guide.en');
    assert.equal(guide.en.title, 'Xingtian Temple Station Taipei: 6 Local Eats');
    assert.equal(guide.en.region, 'Taiwan');
    assert.equal(guide.en.city, 'Taipei');
    assert.equal(guide.en.sections.length, guide.sections.length);
    for (const section of guide.en.sections) {
      assert.equal(/[\u4e00-\u9fff]/.test(section.heading), false, `CJK leaked into English heading: ${section.heading}`);
      for (const p of section.paragraphs) {
        assert.equal(/[\u4e00-\u9fff]/.test(p.text), false, `CJK leaked into English paragraph: ${p.text}`);
      }
    }
    for (const img of guide.images) {
      assert.equal(/[\u4e00-\u9fff]/.test(img.alt), false, `CJK leaked into English image alt: ${img.alt}`);
    }

    // New Taipei must match before the broader Taipei pattern (both TC + hyphenated slug and EN)
    const ntDir = join(work, '2026-12-10-new-taipei-guide');
    mkdirSync(ntDir, { recursive: true });
    writeFileSync(join(ntDir, '01.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(
      join(ntDir, 'slides.json'),
      JSON.stringify({ slug: 'new-taipei-guide', title: '新北一日遊', cover: { stamp: '新北' } }),
    );
    const [ntPack] = discoverOutputPacks(work, { folder: '2026-12-10-new-taipei-guide' });
    const ntGuide = buildTravelGuideFromPack(ntPack);
    assert.equal(ntGuide.city, '新北');
    assert.equal(ntGuide.region, '台灣');

    const ntEnDir = join(work, '2026-12-10-new-taipei-walks-en');
    mkdirSync(ntEnDir, { recursive: true });
    writeFileSync(join(ntEnDir, '01.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(
      join(ntEnDir, 'slides.json'),
      JSON.stringify({ slug: 'new-taipei-walks-en', title: 'New Taipei Day Walks' }),
    );
    const [ntEnPack] = discoverOutputPacks(work, { folder: '2026-12-10-new-taipei-walks-en' });
    const ntEnGuide = buildTravelGuideFromPack(ntEnPack);
    assert.equal(ntEnGuide.city, 'New Taipei');
    assert.equal(ntEnGuide.en?.city, 'New Taipei');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('resolveSyncBranchName guarantees collision-free minimal suffix across existing branch sets', () => {
  const now = new Date('2026-12-11T09:30:00.000Z');

  assert.throws(() => resolveSyncBranchName([]), /at least one slug/);
  assert.throws(() => resolveSyncBranchName(['Bad_Slug']), /Invalid slug/);

  // Single-pack and multi-pack base naming when no collision exists
  assert.equal(
    resolveSyncBranchName(['taiwan-bubble-tea'], { now, existingBranches: [] }),
    'content/sync-taiwan-bubble-tea',
  );
  assert.equal(
    resolveSyncBranchName(['a', 'b', 'c'], { now, existingBranches: [] }),
    'content/sync-2026-12-11-3-packs',
  );

  // Case-insensitive & refs/heads/ normalization
  assert.equal(
    resolveSyncBranchName(['a', 'b', 'c'], {
      now,
      existingBranches: ['refs/heads/content/sync-2026-12-11-3-packs', 'CONTENT/SYNC-2026-12-11-3-PACKS-2'],
    }),
    'content/sync-2026-12-11-3-packs-3',
  );

  // Property/invariant check across diverse collision patterns (including gaps and dense prefixes)
  const slugCases = [['taiwan-bubble-tea'], ['a', 'b'], ['a', 'b', 'c']];
  const maskCases = [0, 1, 2, 3, 5, 7, 11, 15, 23, 31, 63];
  for (const slugs of slugCases) {
    const base = resolveSyncBranchName(slugs, { now, existingBranches: [] });
    for (const mask of maskCases) {
      const existing = [];
      if (mask & 1) existing.push(base);
      for (let bit = 1; bit < 6; bit++) {
        if (mask & (1 << bit)) existing.push(`${base}-${bit + 1}`);
      }
      const chosen = resolveSyncBranchName(slugs, { now, existingBranches: existing });
      const existingLower = new Set(existing.map(b => b.toLowerCase()));
      assert.equal(chosen.startsWith('content/sync-'), true);
      assert.equal(existingLower.has(chosen.toLowerCase()), false, `${chosen} collided with existing`);
      if (chosen === base) {
        assert.equal(existingLower.has(base), false);
      } else {
        const m = chosen.match(/-(\d+)$/);
        assert.ok(m, `expected numeric suffix on ${chosen}`);
        const n = Number(m[1]);
        assert.ok(n >= 2);
        assert.equal(existingLower.has(base), true);
        for (let k = 2; k < n; k++) {
          assert.equal(existingLower.has(`${base}-${k}`), true, `expected ${base}-${k} to exist before ${chosen}`);
        }
      }
    }
  }
});

test('listExistingSyncBranches combines local and remote origin refs to avoid non-fast-forward push', () => {
  const work = mkdtempSync(join(tmpdir(), 'savvy-sync-branches-'));
  try {
    const bare = join(work, 'origin.git');
    const seed = join(work, 'seed');
    const clone = join(work, 'clone');
    const git = (cwd, ...args) =>
      execFileSync(
        'git',
        [
          '-c',
          'commit.gpgsign=false',
          '-c',
          'tag.gpgsign=false',
          '-c',
          'core.hooksPath=/dev/null',
          ...args,
        ],
        {
          cwd,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          env: {
            ...process.env,
            GIT_CONFIG_GLOBAL: '/dev/null',
            GIT_CONFIG_NOSYSTEM: '1',
            GIT_AUTHOR_NAME: 'Test',
            GIT_AUTHOR_EMAIL: 'test@example.com',
            GIT_COMMITTER_NAME: 'Test',
            GIT_COMMITTER_EMAIL: 'test@example.com',
          },
        },
      );

    mkdirSync(bare, { recursive: true });
    mkdirSync(seed, { recursive: true });
    git(bare, 'init', '--bare');
    git(seed, 'init', '-b', 'main');
    writeFileSync(join(seed, 'README.md'), 'init\n');
    git(seed, 'add', 'README.md');
    git(seed, 'commit', '-m', 'init');
    git(seed, 'remote', 'add', 'origin', bare);
    git(seed, 'push', '-u', 'origin', 'main');

    // Push a remote-only merged sync branch and an unrelated branch
    git(seed, 'checkout', '-b', 'content/sync-2026-12-11-3-packs');
    git(seed, 'push', '-u', 'origin', 'content/sync-2026-12-11-3-packs');
    git(seed, 'checkout', '-b', 'feat/unrelated');
    git(seed, 'push', '-u', 'origin', 'feat/unrelated');

    // Fresh detached clone (no local copy of the remote sync branch, plus a local-only -2 branch)
    git(work, 'clone', '--single-branch', '--branch', 'main', bare, clone);
    git(clone, 'branch', 'content/sync-2026-12-11-3-packs-2');

    const existing = listExistingSyncBranches(clone);
    assert.equal(existing.has('content/sync-2026-12-11-3-packs'), true);
    assert.equal(existing.has('content/sync-2026-12-11-3-packs-2'), true);
    assert.equal(existing.has('feat/unrelated'), false);

    const nextBranch = resolveSyncBranchName(['a', 'b', 'c'], {
      now: new Date('2026-12-11T09:30:00.000Z'),
      existingBranches: existing,
    });
    assert.equal(nextBranch, 'content/sync-2026-12-11-3-packs-3');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('isSelfGuideLink detects circular guide URLs across locales, casing, suffixes, and query params', () => {
  const slug = 'shanghai-nye-hotels';
  const selfUrls = [
    `https://savvy.jeezlabs.io/travel/${slug}`,
    `https://savvy.jeezlabs.io/travel/${slug}/`,
    `https://savvy.jeezlabs.io/zh-tw/travel/${slug}`,
    `https://savvy.jeezlabs.io/en/travel/${slug}/`,
    `https://savvy.jeezlabs.io/ja/travel/${slug}.md`,
    `https://savvy.jeezlabs.io/ko/travel/${slug}?utm_source=threads#section-2`,
    `https://www.savvy.jeezlabs.io/ZH-TW/TRAVEL/${slug.toUpperCase()}`,
  ];
  for (const href of selfUrls) {
    assert.equal(isSelfGuideLink(href, slug), true, `expected self-link match for ${href}`);
  }

  const nonSelfUrls = [
    'https://savvy.jeezlabs.io/zh-tw/travel/shanghai-disney-hotels',
    `https://savvy.jeezlabs.io/zh-tw/travel/${slug}/extra`,
    `https://tw.trip.com/hotels/detail/?trip_sub1=${slug}`,
    `https://example.com/zh-tw/travel/${slug}`,
    'not-a-valid-url',
  ];
  for (const href of nonSelfUrls) {
    assert.equal(isSelfGuideLink(href, slug), false, `expected non-self match for ${href}`);
  }
  assert.equal(isSelfGuideLink(selfUrls[0], ''), false);
});

test('buildTravelGuideFromPack attaches appendix direct booking links and strips circular self-links', () => {
  const work = mkdtempSync(join(tmpdir(), 'savvy-appendix-links-'));
  try {
    const packDir = join(work, '2026-12-14-sample-nye-hotels');
    mkdirSync(packDir, { recursive: true });
    writeFileSync(join(packDir, '01.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(join(packDir, '02.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(join(packDir, '03.webp'), makeVp8Webp(1080, 1350));

    writeFileSync(
      join(packDir, 'slides.json'),
      JSON.stringify({
        title: '台北跨年飯店精選',
        cover: { stamp: '台北', subtitle: '跨年飯店實測比較' },
        items: [
          {
            index: '01',
            title: '第一飯店',
            zone: '信義區',
            hook: '正對煙火',
            desc: '步行 2 分鐘，細節詳見 https://savvy.jeezlabs.io/zh-tw/travel/sample-nye-hotels 即可。',
            tag_label: '位置',
            tag_value: '信義區松壽路',
          },
          {
            index: '02',
            title: '第二飯店',
            zone: '大安區',
            hook: '高空景觀',
            desc: '避開交管人潮。',
            tag_label: '位置',
            tag_value: '大安區敦南',
          },
        ],
      }),
    );

    writeFileSync(
      join(packDir, 'threads-copy.md'),
      [
        '# 台北跨年飯店精選｜Threads 貼文',
        '',
        '> 官網完整攻略頁：`https://savvy.jeezlabs.io/zh-tw/travel/sample-nye-hotels`',
        '',
        '```text',
        '《台北跨年飯店精選》',
        '01 第一飯店',
        '02 第二飯店',
        '```',
        '',
        '```text',
        '・訂房務必認明 101 景觀房名。',
        '・相關延伸攻略：https://savvy.jeezlabs.io/zh-tw/travel/taipei-dec-2026-exhibitions',
        '```',
        '',
        '```text',
        '・第一飯店即時房價：https://tw.trip.com/hotels/detail/?cityId=617&hotelId=101&locale=zh-TW',
        '其他飯店的 Trip 單店直達連結全整理在同一頁，免得這裡貼太多連結洗版：',
        'https://savvy.jeezlabs.io/zh-tw/travel/sample-nye-hotels',
        '```',
        '',
        '## 四、附錄：飯店 Trip.com 聯盟直達專頁',
        '',
        '- 01 第一飯店（`hotelId=101`）：`https://tw.trip.com/hotels/detail/?cityId=617&hotelId=101&trip_sub1=01&locale=zh-TW`',
        '- 02 第二飯店（`hotelId=202`）：`https://tw.trip.com/hotels/detail/?cityId=617&hotelId=202&trip_sub1=02&locale=zh-TW`',
        '- 額外交通票券：`https://www.klook.com/zh-TW/activity/12345/`',
        '- [聯盟佔位提醒] 待補 Trip.com：https://tw.trip.com/hotels/detail/?hotelId=999',
      ].join('\n'),
    );

    const parsed = parseCopyMarkdown(readFileSync(join(packDir, 'threads-copy.md'), 'utf8'));
    assert.equal(parsed.appendixLinks.length, 3);
    assert.equal(parsed.appendixLinks[0].index, '01');
    assert.equal(parsed.appendixLinks[1].index, '02');
    assert.equal(parsed.appendixLinks[2].index, null);

    const [pack] = discoverOutputPacks(work, { folder: '2026-12-14-sample-nye-hotels' });
    const guide = buildTravelGuideFromPack(pack);

    // Every item paragraph carries its matching appendix Trip.com direct booking link (with Allianceid/SID)
    const picksSection = guide.sections.find(s => s.heading.includes('精選 2 大重點'));
    assert.ok(picksSection);
    const link1 = new URL(picksSection.paragraphs[0].links?.[0]?.href ?? '');
    assert.equal(link1.hostname, 'tw.trip.com');
    assert.equal(link1.searchParams.get('hotelId'), '101');
    assert.equal(link1.searchParams.get('Allianceid'), '11467744');
    assert.equal(link1.searchParams.get('SID'), '336761006');
    const link2 = new URL(picksSection.paragraphs[1].links?.[0]?.href ?? '');
    assert.equal(link2.hostname, 'tw.trip.com');
    assert.equal(link2.searchParams.get('hotelId'), '202');
    assert.equal(link2.searchParams.get('Allianceid'), '11467744');
    // Structured places[] are automatically generated with ticketHref so MobileStickyTicketBar activates
    assert.equal(guide.places?.length, 2);
    assert.equal(guide.places?.[0]?.ticketHref, picksSection.paragraphs[0].links?.[0]?.href);
    // Self-link inside item prose was stripped without dropping the item prose
    assert.ok(picksSection.paragraphs[0].text.includes('第一飯店'));
    assert.equal(picksSection.paragraphs[0].text.includes('sample-nye-hotels'), false);

    // No section in the entire guide contains a circular self-link
    const allParagraphs = guide.sections.flatMap(s => s.paragraphs);
    for (const para of allParagraphs) {
      assert.equal(para.text.includes('洗版'), false, 'Threads-only self-link bridge text should be dropped');
      for (const link of para.links ?? []) {
        assert.equal(isSelfGuideLink(link.href, guide.slug), false, `unexpected self-link ${link.href}`);
      }
    }

    // Non-self cross-guide link and Travelpayouts-wrapped unmatched Klook appendix link are both preserved
    const allHrefs = allParagraphs.flatMap(p => (p.links ?? []).map(l => l.href));
    assert.ok(allHrefs.includes('https://savvy.jeezlabs.io/zh-tw/travel/taipei-dec-2026-exhibitions'));
    const wrappedKlook = allHrefs.find(h => h.startsWith('https://tp.media/r?') && h.includes('12345'));
    assert.ok(wrappedKlook, 'raw klook.com appendix link must be wrapped via tp.media/r');
    const klookUrl = new URL(wrappedKlook);
    assert.equal(klookUrl.searchParams.get('p'), '4110');
    assert.match(klookUrl.searchParams.get('sub_id') ?? '', /^web_sample-nye-hotels_p\d+$/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('build-editorial.mjs rejects travel guides containing circular self-links', () => {
  const work = mkdtempSync(join(tmpdir(), 'savvy-self-link-guard-'));
  try {
    mkdirSync(join(work, 'content', 'travel'), { recursive: true });
    mkdirSync(join(work, 'public', 'posts', 'loop-guide'), { recursive: true });
    writeFileSync(join(work, 'public', 'posts', 'loop-guide', '01.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(
      join(work, 'content', 'travel', 'loop-guide.json'),
      JSON.stringify({
        slug: 'loop-guide',
        title: '測試自連攻略',
        region: '台灣',
        city: '台北',
        date: '2026-12-14',
        description: '測試循環連結阻擋',
        images: [{ src: '/posts/loop-guide/01.webp', alt: '封面', width: 1080, height: 1350 }],
        sections: [
          {
            heading: '測試區塊',
            paragraphs: [
              {
                text: '點這裡看完整攻略',
                links: [{ label: '查看 Savvy 完整攻略', href: 'https://savvy.jeezlabs.io/zh-tw/travel/loop-guide' }],
              },
            ],
          },
        ],
      }),
    );

    const builderScript = join(process.cwd(), 'scripts', 'build-editorial.mjs');
    assert.throws(
      () =>
        execFileSync(process.execPath, [builderScript], {
          cwd: work,
          env: { ...process.env, SAVVY_EDITORIAL_FORCE: '1' },
          stdio: 'pipe',
        }),
      /Circular self-link in guide: loop-guide\.json/,
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('sync-output-to-web.mjs and affiliates-url.mjs have zero dependency on gitignored generated bundles', () => {
  const syncSrc = readFileSync(join(process.cwd(), 'scripts', 'sync-output-to-web.mjs'), 'utf8');
  const urlSrc = readFileSync(join(process.cwd(), 'lib', 'affiliates-url.mjs'), 'utf8');
  assert.doesNotMatch(syncSrc, /affiliates-core\.mjs/, 'sync-output-to-web.mjs must import affiliates-url.mjs instead of affiliates-core.mjs');
  assert.doesNotMatch(syncSrc, /^import\b.*(?:editorial|metro)\.public\.json/m);
  assert.doesNotMatch(urlSrc, /(?:editorial|metro)\.public\.json/);
});

test('sanitizePublicText replaces Google Maps/地圖 with 線上地圖 without producing 地圖 地圖', () => {
  assert.equal(sanitizePublicText('宋朝在 Google 地圖顯示每日營業'), '宋朝在 線上地圖顯示每日營業');
  assert.equal(sanitizePublicText('參考 Google Maps 與 Google Map 評論'), '參考 線上地圖 與 線上地圖 評論');
  assert.equal(sanitizePublicText('在 Google 地图查看营业时间'), '在 線上地圖查看营业时间');
  assert.equal(sanitizePublicText('在 Google（10:30–00:00）略有出入'), '在 地圖（10:30–00:00）略有出入');
  assert.equal(sanitizePublicText('Google 地圖').includes('地圖 地圖'), false);
  assert.equal(/google/i.test(sanitizePublicText('Google 地圖 Google Maps Google')), false);
});

test('non-affiliate MRT food pack emits structured places[], maps 永和/頂溪 to 新北, joins audit, and resolves stationSlug', () => {
  const work = mkdtempSync(join(tmpdir(), 'savvy-dingxi-sync-'));
  try {
    const packDir = join(work, '2026-12-18-taipei-dingxi-food');
    mkdirSync(packDir, { recursive: true });
    writeFileSync(join(packDir, '01.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(join(packDir, '02.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(join(packDir, '03.webp'), makeVp8Webp(1080, 1350));
    writeFileSync(
      join(packDir, 'slides.json'),
      JSON.stringify({
        title: '頂溪站｜永和巷弄在地吃這 2 家',
        cover: { stamp: '台北', subtitle: '銷魂雞飯 · 老宅滷肉飯' },
        items: [
          {
            index: '01',
            title: '竹林雞肉-永和總店',
            zone: '竹林路39巷 · 帶皮嫩雞',
            hook: '銷魂雞飯 $80–$130',
            desc: '去骨帶皮嫩雞配半熟蛋。',
            tag_label: '資訊',
            tag_value: '竹林路39巷13號 · 11:00–19:30',
          },
          {
            index: '02',
            title: '宋朝',
            zone: '復興街市場 · 深夜滷肉飯',
            hook: '滷肉飯 $35 起',
            desc: '手切松阪肉滷肉飯。',
            tag_label: '資訊',
            tag_value: '復興街72號1樓 · 17:00–00:00',
          },
        ],
      }),
    );
    writeFileSync(
      join(packDir, 'threads-copy.md'),
      [
        '# 頂溪站｜永和巷弄在地吃這 2 家｜Threads 貼文文案',
        '',
        '```text',
        '頂溪站巷弄美食清單。',
        '```',
        '```text',
        '・宋朝在 Google 地圖顯示每日營業，出發前請看官方公告。',
        '```',
      ].join('\n'),
    );
    writeFileSync(
      join(packDir, 'places-open-audit.json'),
      JSON.stringify({
        items: [
          {
            title: '竹林雞肉-永和總店',
            ok: true,
            place_id: 'ChIJ9b45QOupQjQRRokt23BLGwE',
            formatted_address: '234台灣新北市永和區竹林路39巷13號',
            weekday_hours: ['星期一: 11:00 – 19:30'],
            rating: 4.1,
            user_rating_count: 4582,
            lat: 25.0146663,
            lng: 121.5184932,
          },
          {
            title: '宋朝',
            ok: true,
            place_id: 'google_bad_id',
            formatted_address: '234台灣新北市永和區復興街72號1樓',
            rating: 4.1,
            user_rating_count: 1424,
            lat: 0,
            lng: 0,
          },
        ],
      }),
    );

    const [pack] = discoverOutputPacks(work, { folder: '2026-12-18-taipei-dingxi-food' });
    const guide = buildTravelGuideFromPack(pack, {
      threadsUrl: 'https://www.threads.com/@savvysave_/post/DTestDingxi1/',
    });

    assert.equal(guide.city, '新北');
    assert.equal(guide.region, '台灣');
    assert.equal(guide.stationSlug, 'dingxi');
    assert.equal(guide.threadsUrl, 'https://www.threads.com/@savvysave_/post/DTestDingxi1');
    assert.equal(guide.places?.length, 2);

    const p0 = guide.places[0];
    assert.equal(p0.name, '竹林雞肉-永和總店');
    assert.equal(p0.ticketHref, undefined);
    assert.equal(p0.placeId, 'ChIJ9b45QOupQjQRRokt23BLGwE');
    assert.equal(p0.rating, 4.1);
    assert.equal(p0.reviewCount, 4582);
    assert.deepEqual(p0.hours, ['星期一: 11:00 – 19:30']);
    assert.equal(p0.formattedAddress, '234台灣新北市永和區竹林路39巷13號');
    assert.equal(p0.lat, 25.0146663);
    assert.equal(p0.lng, 121.5184932);

    // Invalid (0,0) coords and place_id containing "google" must be dropped
    const p1 = guide.places[1];
    assert.equal(p1.name, '宋朝');
    assert.equal(p1.placeId, undefined);
    assert.equal(p1.lat, undefined);
    assert.equal(p1.lng, undefined);
    assert.equal(p1.formattedAddress, '234台灣新北市永和區復興街72號1樓');

    const serialized = JSON.stringify(guide);
    assert.equal(serialized.includes('地圖 地圖'), false);
    assert.equal(serialized.includes('線上地圖'), true);
    assert.equal(/google/i.test(serialized), false);

    // STATION_SLUG_MAP & resolveStationSlug coverage
    assert.equal(resolveStationSlug('taipei-dingxi-food'), 'dingxi');
    assert.equal(resolveStationSlug('taipei-zhongshan-elementary-food'), 'zhongshan-elementary-school');
    assert.equal(resolveStationSlug('taipei-bridge-food'), 'taipei-bridge');
    assert.equal(resolveStationSlug('unknown-guide'), null);
    assert.ok(Object.keys(STATION_SLUG_MAP).length >= 16);

    // Real committed taipei-dingxi-food.json invariants (including PR3 live coords + pin-XX.webp)
    const committedDingxi = JSON.parse(
      readFileSync(join(repoRootDir, 'content', 'travel', 'taipei-dingxi-food.json'), 'utf8'),
    );
    assert.equal(committedDingxi.city, '新北');
    assert.equal(committedDingxi.stationSlug, 'dingxi');
    assert.equal(committedDingxi.places?.length, 6);
    assert.equal(JSON.stringify(committedDingxi).includes('地圖 地圖'), false);
    for (const [idx, place] of committedDingxi.places.entries()) {
      assert.equal(typeof place.lat, 'number', `place ${idx} missing lat`);
      assert.equal(typeof place.lng, 'number', `place ${idx} missing lng`);
      assert.equal(
        place.photoSrc,
        `/posts/taipei-dingxi-food/pin-${String(idx + 1).padStart(2, '0')}.webp`,
      );
      assert.equal(
        existsSync(join(repoRootDir, 'public', place.photoSrc)),
        true,
        `missing pin thumbnail ${place.photoSrc}`,
      );
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('build-editorial.mjs validates stationSlug, lat/lng, placeId, and photoSrc on places[]', () => {
  const work = mkdtempSync(join(tmpdir(), 'savvy-editorial-validate-'));
  const builderScript = join(repoRootDir, 'scripts', 'build-editorial.mjs');
  const writeGuide = (slug, patch) => {
    mkdirSync(join(work, 'content', 'travel'), { recursive: true });
    mkdirSync(join(work, 'public', 'posts', slug), { recursive: true });
    writeFileSync(join(work, 'public', 'posts', slug, '01.webp'), makeVp8Webp(1080, 1350));
    const base = {
      slug,
      title: '測試美食攻略',
      region: '台灣',
      city: '新北',
      date: '2026-12-18',
      description: '測試結構化地點驗證',
      images: [{ src: `/posts/${slug}/01.webp`, alt: '封面', width: 1080, height: 1350 }],
      places: [
        {
          name: '竹林雞肉-永和總店',
          nameEn: '竹林雞肉-永和總店',
          localName: '竹林雞肉-永和總店',
          localAddress: '新北市永和區竹林路39巷13號',
          category: '永和美食',
          categoryEn: 'Yonghe Food',
          curation: '招牌銷魂雞飯',
          curationEn: 'Signature chicken rice',
          mapHref: 'https://maps.apple.com/?q=test',
          mapLabel: 'Apple 地圖查看位置',
          mapLabelEn: 'Open in Apple Maps',
        },
      ],
      sections: [{ heading: '介紹', paragraphs: [{ text: '測試段落。' }] }],
    };
    writeFileSync(join(work, 'content', 'travel', `${slug}.json`), JSON.stringify({ ...base, ...patch }));
  };
  const runBuilder = () =>
    execFileSync(process.execPath, [builderScript], {
      cwd: work,
      env: { ...process.env, SAVVY_EDITORIAL_FORCE: '1' },
      stdio: 'pipe',
    });

  try {
    // Valid case passes
    writeGuide('valid-guide', {
      stationSlug: 'dingxi',
      places: [
        {
          name: '竹林雞肉',
          nameEn: 'Zhulin Chicken',
          localName: '竹林雞肉',
          localAddress: '新北市永和區竹林路39巷13號',
          category: '永和美食',
          categoryEn: 'Food',
          curation: '銷魂雞飯',
          curationEn: 'Chicken rice',
          mapHref: 'https://maps.apple.com/?q=test',
          mapLabel: 'Apple 地圖查看位置',
          mapLabelEn: 'Open in Apple Maps',
          placeId: 'ChIJ9b45QOupQjQRRokt23BLGwE',
          photoSrc: '/posts/valid-guide/01.webp',
          lat: 25.0146,
          lng: 121.5184,
        },
      ],
    });
    assert.doesNotThrow(runBuilder);

    // Invalid stationSlug fails
    writeGuide('valid-guide', { stationSlug: 'not-a-real-station' });
    assert.throws(runBuilder, /Invalid stationSlug/);

    // Invalid (0, 0) lat/lng fails
    writeGuide('valid-guide', {
      stationSlug: 'dingxi',
      places: [
        {
          name: '竹林雞肉',
          nameEn: 'Zhulin Chicken',
          localName: '竹林雞肉',
          localAddress: '新北市永和區竹林路39巷13號',
          category: '永和美食',
          categoryEn: 'Food',
          curation: '銷魂雞飯',
          curationEn: 'Chicken rice',
          mapHref: 'https://maps.apple.com/?q=test',
          mapLabel: 'Apple 地圖查看位置',
          mapLabelEn: 'Open in Apple Maps',
          lat: 0,
          lng: 0,
        },
      ],
    });
    assert.throws(runBuilder, /Invalid place lat\/lng/);

    // placeId containing "google" fails
    writeGuide('valid-guide', {
      stationSlug: 'dingxi',
      places: [
        {
          name: '竹林雞肉',
          nameEn: 'Zhulin Chicken',
          localName: '竹林雞肉',
          localAddress: '新北市永和區竹林路39巷13號',
          category: '永和美食',
          categoryEn: 'Food',
          curation: '銷魂雞飯',
          curationEn: 'Chicken rice',
          mapHref: 'https://maps.apple.com/?q=test',
          mapLabel: 'Apple 地圖查看位置',
          mapLabelEn: 'Open in Apple Maps',
          placeId: 'google_12345',
        },
      ],
    });
    assert.throws(runBuilder, /Invalid placeId/);

    // Missing photoSrc file fails
    writeGuide('valid-guide', {
      stationSlug: 'dingxi',
      places: [
        {
          name: '竹林雞肉',
          nameEn: 'Zhulin Chicken',
          localName: '竹林雞肉',
          localAddress: '新北市永和區竹林路39巷13號',
          category: '永和美食',
          categoryEn: 'Food',
          curation: '銷魂雞飯',
          curationEn: 'Chicken rice',
          mapHref: 'https://maps.apple.com/?q=test',
          mapLabel: 'Apple 地圖查看位置',
          mapLabelEn: 'Open in Apple Maps',
          photoSrc: '/posts/valid-guide/missing.webp',
        },
      ],
    });
    assert.throws(runBuilder, /Invalid or missing place photoSrc/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('getFeaturedTravelGuideForStation excludes duplicate redirects and picks newest canonical guide', async () => {
  const { getFeaturedTravelGuideForStation } = await import('../../app/zh-tw/travel/content.ts');

  // Real editorial bundle: dingxi maps to taipei-dingxi-food
  const dingxi = getFeaturedTravelGuideForStation('dingxi');
  assert.equal(dingxi?.slug, 'taipei-dingxi-food');
  assert.equal(dingxi?.places?.length, 6);

  // Real editorial bundle: xingtian-temple picks newest non-enOnly guide (2026-12-17)
  const xingtian = getFeaturedTravelGuideForStation('xingtian-temple');
  assert.equal(xingtian?.slug, 'taipei-mrt-xingtian-temple');

  // Real editorial bundle: zhongxiao-xinsheng excludes redirected taipei-mrt-zhongxiao-xinsheng
  const zx = getFeaturedTravelGuideForStation('zhongxiao-xinsheng');
  assert.equal(zx?.slug, 'taipei-zhongxiao-xinsheng-food');

  // Synthetic test: redirected slug with newer date must still be excluded
  const synthetic = [
    { slug: 'taipei-mrt-zhongxiao-xinsheng', stationSlug: 'zhongxiao-xinsheng', date: '2026-12-30', title: 'dup', region: '台灣', city: '台北', description: 'd', sections: [] },
    { slug: 'taipei-zhongxiao-xinsheng-food', stationSlug: 'zhongxiao-xinsheng', date: '2026-12-12', title: 'canon', region: '台灣', city: '台北', description: 'd', sections: [] },
  ];
  assert.equal(getFeaturedTravelGuideForStation('zhongxiao-xinsheng', synthetic)?.slug, 'taipei-zhongxiao-xinsheng-food');
  assert.equal(getFeaturedTravelGuideForStation('nonexistent-station'), null);
});

test('daily MRT guide slugs resolve only to known stations, including new stations and aliases', () => {
  assert.equal(resolveStationSlug('taipei-gongguan-food'), 'gongguan');
  assert.equal(resolveStationSlug('taipei-mrt-jiangzicui-food'), 'jiangzicui');
  assert.equal(resolveStationSlug('taipei-bridge-food'), 'taipei-bridge');
  assert.equal(resolveStationSlug('taipei-mrt-city-hall'), 'taipei-city-hall');
  assert.equal(resolveStationSlug('taipei-mrt-nanjing-fuxing'), 'nanjing-fuxing');
  assert.equal(resolveStationSlug('taipei-mrt-songjiang-nanjing'), 'songjiang-nanjing');
  assert.equal(resolveStationSlug('taipei-mrt-zhongshan'), 'zhongshan');
  assert.equal(resolveStationSlug('taipei-mrt-ximen'), 'ximen');
  assert.equal(resolveStationSlug('taipei-mrt-tech-building'), 'technology-building');
  assert.equal(resolveStationSlug('taipei-not-a-station-food'), null);
  assert.equal(resolveStationSlug('taipei-late-night-supper'), null);
  assert.equal(resolveStationSlug('beijing-mizhongshan'), null);
});

test('SC-to-TC conversion preserves Taiwan admin 里 and converts 乌/槛/鱿/为准 accurately', () => {
  assert.equal(
    toTraditionalZh('110台湾台北市信义区新仁里忠孝东路四段553巷6弄6号1楼'),
    '110台灣台北市信義區新仁里忠孝東路四段553巷6弄6號1樓',
  );
  assert.equal(
    toTraditionalZh('10491台灣臺北市中山區中吉里四平街45號'),
    '10491台灣臺北市中山區中吉里四平街45號',
  );
  assert.equal(
    toTraditionalZh('里面的明太子乌龙与辣鱿鱼，门槛低、打烊以现场为准，已批准。'),
    '裡面的明太子烏龍與辣魷魚，門檻低、打烊以現場為準，已批准。',
  );
  // Overlord grief seeds: prose after 市/區 must STILL convert 里 -> 裡
  assert.equal(toTraditionalZh('夜市里面很多小吃'), '夜市裡面很多小吃');
  assert.equal(toTraditionalZh('信义区这里很好逛'), '信義區這裡很好逛');
  assert.equal(toTraditionalZh('菜市场里老店'), '菜市場裡老店');
  assert.equal(toTraditionalZh('夜市巷子里'), '夜市巷子裡');
  assert.equal(toTraditionalZh('这区哪里好吃'), '這區哪裡好吃');
  assert.equal(
    normalizeTaiwanAddress('111台灣臺北市士林區 號 中山北路五段505巷27號 No'),
    '111台灣臺北市士林區中山北路五段505巷27號',
  );
  assert.equal(
    normalizeTaiwanAddress('111台灣臺北市士林區福林里 號 中山北路五段505巷27號 1樓 No'),
    '111台灣臺北市士林區福林里中山北路五段505巷27號 1樓',
  );
  assert.equal(
    normalizeTaiwanAddress('111台灣臺北市士林區福佳里美崙街2號'),
    '111台灣臺北市士林區福佳里美崙街2號',
  );
});

test('parseCopyMarkdown strips social comment lead-ins and PR #309/#310 guides meet hygiene invariants', () => {
  const parsed = parseCopyMarkdown([
    '# 市政府站美食｜XHS文案包',
    '## 一、正文',
    '```text',
    '市政府站 6 家必吃。',
    '```',
    '## 二、留言 1',
    '```text',
    '把这次实查避坑清单补在留言区，逛市政府站少跑空👇',
    '1）胡饕米粉汤台北市府店已永久歇业。',
    '你在市政府站还有哪家口袋小店？评论区接力！',
    '```',
  ].join('\n'));
  assert.deepEqual(parsed.tips, ['1）胡饕米粉汤台北市府店已永久歇业。']);

  const cityHall = JSON.parse(readFileSync('content/travel/taipei-mrt-city-hall.json', 'utf8'));
  assert.equal(cityHall.stationSlug, 'taipei-city-hall');
  const cityHallRaw = JSON.stringify(cityHall);
  assert.doesNotMatch(cityHallRaw, /[乌槛鱿]|為准|新仁裡|敦厚裡|興雅裡|補在留言區|留言區接力|👇/);

  const shilin = JSON.parse(readFileSync('content/travel/taipei-shilin-food.json', 'utf8'));
  assert.equal(shilin.stationSlug, 'shilin');
  assert.equal(shilin.places[0].localAddress, '111台灣臺北市士林區中山北路五段505巷27號');
  assert.ok(shilin.tldr.every(line => !/[:：]$/.test(line)), 'tldr should not contain dangling colon headers');
});

test('station picks match the six published food pack entries and have distinct, usable map pins', async () => {
  const { getFeaturedTravelGuideForStation } = await import('../../app/zh-tw/travel/content.ts');
  for (const station of ['dazhi', 'liuzhangli', 'jiangzicui', 'jingmei']) {
    const slug = 'taipei-' + station + '-food';
    const guide = JSON.parse(readFileSync('content/travel/' + slug + '.json', 'utf8'));
    assert.equal(guide.stationSlug, station);
    const featured = getFeaturedTravelGuideForStation(station);
    assert.equal(featured?.slug, slug);
    assert.equal(featured.places.length, 6);
    assert.equal(new Set(featured.places.map(p => p.placeId)).size, 6);
    assert.equal(new Set(featured.places.map(p => p.name)).size, 6);
    for (const p of featured.places) {
      assert.ok(p.placeId && p.lat > 24 && p.lat < 26 && p.lng > 120 && p.lng < 122);
      assert.ok(guide.description.includes(p.name), p.name);
    }
  }
});

test('daily metro sync rejects the wrong station, swapped copy, missing coordinates and duplicate branches', () => {
  const root = mkdtempSync(join(tmpdir(), 'savvy-metro-sync-'));
  try {
    const folder = '2026-12-24-taipei-gongguan-food';
    const dir = join(root, folder);
    mkdirSync(dir);
    writeFileSync(join(dir, '01.webp'), makeVp8Webp(1080, 1350));
    const items = Array.from({ length: 6 }, (_, i) => ({
      title: '店家' + i, place_id: 'branch-' + i, ok: true, lat: 25 + i / 100, lng: 121,
    }));
    const copy = items.map((item, i) => '0' + (i + 1) + ' ' + item.title + '｜地址').join('\n');
    const write = (file, body) => writeFileSync(join(dir, file), body);
    write('slides.json', JSON.stringify({ title: '公館站', items, entry_experiment: 'direct_map_comment2' }));
    const build = (station, rows, audit) => {
      write('threads-copy.md', rows + '\nhttps://savvy.jeezlabs.io/metro/' + station + '?utm_source=threads');
      write('places-open-audit.json', JSON.stringify({ items: audit }));
      return buildTravelGuideFromPack(discoverOutputPacks(root)[0]);
    };
    assert.equal(build('gongguan', copy, items).places.length, 6);
    assert.throws(() => build('dazhi', copy, items), /station URL/);
    assert.throws(() => build('gongguan', copy.replace('店家0', '店家1'), items), /post names/);
    for (const change of [{ lat: null }, { place_id: items[1].place_id }, { place_id: '' }]) {
      assert.throws(() => build('gongguan', copy, [{ ...items[0], ...change }, ...items.slice(1)]), /audited/);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
