import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, generateKeyPairSync } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createInterface } from 'node:readline';
import { deflateSync } from 'node:zlib';
import {
  filterUncoveredPendingPacks,
  findOpenSyncPrs,
  isMetroFoodPack,
  needsDriveSlideStaging,
  runCloudWebSync,
  validateNewPackForWebSync,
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

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function makeValidGrayscalePng(width, height, fillByte = 0x22) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit grayscale
  ihdr[9] = 0;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const rowLen = 1 + width;
  const raw = Buffer.alloc(rowLen * height, fillByte);
  for (let y = 0; y < height; y += 1) {
    raw[y * rowLen] = 0; // filter type 0
  }
  const idat = deflateSync(raw, { level: 1 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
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

test('filterUncoveredPendingPacks does not starve new packs behind an unrelated open content/sync-* PR', () => {
  const pending = [
    {
      folder: '2026-12-24-taipei-mrt-jiangzicui-xhs',
      jsonRelPath: 'content/travel/taipei-mrt-jiangzicui.json',
    },
    {
      folder: '2026-12-25-taipei-fuzhong-food',
      jsonRelPath: 'content/travel/taipei-fuzhong-food.json',
    },
  ];
  const openPrs = [
    {
      number: 281,
      headRefName: 'content/sync-2026-12-24-3-packs',
      files: [{ path: 'content/travel/taipei-mrt-jiangzicui.json' }],
    },
  ];
  const partial = filterUncoveredPendingPacks(pending, openPrs);
  assert.deepEqual(
    partial.toSync.map(p => p.folder),
    ['2026-12-25-taipei-fuzhong-food'],
  );

  const allCovered = filterUncoveredPendingPacks([pending[0]], openPrs);
  assert.equal(allCovered.toSync.length, 0);
  assert.equal(allCovered.blockingPrs[0].number, 281);
});

test('isMetroFoodPack detects Taipei MRT folder naming and direct_map_comment2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'savvy-metro-detect-'));
  try {
    assert.equal(isMetroFoodPack(dir, '2026-12-25-taipei-guting-food'), true);
    assert.equal(isMetroFoodPack(dir, '2026-12-25-taipei-winter-exhibitions'), false);
    writeFileSync(
      join(dir, 'slides.json'),
      JSON.stringify({ entry_experiment: 'direct_map_comment2' }),
    );
    assert.equal(isMetroFoodPack(dir, '2026-12-25-custom-slug'), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validateNewPackForWebSync stages Drive original PNGs into a temp dir, runs metro preflight on real PNGs, and cleans up', async () => {
  const root = mkdtempSync(join(tmpdir(), 'savvy-drive-stage-e2e-'));
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const png1 = makeValidGrayscalePng(1080, 1350, 0x33);
  const png2 = makeValidGrayscalePng(1080, 1350, 0x66);
  const sha1 = createHash('sha256').update(png1).digest('hex');
  const sha2 = createHash('sha256').update(png2).digest('hex');
  const mockDriveDir = join(root, '_mock_drive');
  mkdirSync(mockDriveDir, { recursive: true });
  writeFileSync(join(mockDriveDir, 'file_id_slide_01'), png1);
  writeFileSync(join(mockDriveDir, 'file_id_slide_02'), png2);

  // Spawn mock OAuth + Drive API server in a child process so synchronous execFileSync never blocks it
  const serverScript = [
    "import { createVerify } from 'node:crypto';",
    "import { existsSync, readFileSync, writeFileSync } from 'node:fs';",
    "import { createServer } from 'node:http';",
    "import { join } from 'node:path';",
    'const [driveDir, pubKeyB64, flagFile] = process.argv.slice(1);',
    "const pubKey = Buffer.from(pubKeyB64, 'base64').toString('utf8');",
    'const srv = createServer((req, res) => {',
    "  const url = new URL(req.url, 'http://127.0.0.1');",
    "  if (req.method === 'POST' && url.pathname === '/token') {",
    "    let body = '';",
    '    req.on("data", c => { body += c; });',
    '    req.on("end", () => {',
    '      const params = new URLSearchParams(body);',
    "      const parts = (params.get('assertion') || '').split('.');",
    "      const v = createVerify('RSA-SHA256');",
    '      v.update(`${parts[0]}.${parts[1]}`);',
    '      v.end();',
    "      if (parts.length !== 3 || !v.verify(pubKey, Buffer.from(parts[2], 'base64url'))) {",
    '        res.writeHead(401); res.end("bad jwt"); return;',
    '      }',
    "      writeFileSync(flagFile, 'ok');",
    "      res.writeHead(200, { 'Content-Type': 'application/json' });",
    "      res.end(JSON.stringify({ access_token: 'mock_drive_token_ok', expires_in: 3600 }));",
    '    });',
    '    return;',
    '  }',
    '  const m = url.pathname.match(/^\\/files\\/([A-Za-z0-9_-]+)$/);',
    "  if (req.method === 'GET' && m && url.searchParams.get('alt') === 'media') {",
    "    if (req.headers.authorization !== 'Bearer mock_drive_token_ok') {",
    '      res.writeHead(403); res.end("forbidden"); return;',
    '    }',
    '    const fp = join(driveDir, m[1]);',
    '    if (!existsSync(fp)) { res.writeHead(404); res.end("missing"); return; }',
    "    res.writeHead(200, { 'Content-Type': 'image/png' });",
    '    res.end(readFileSync(fp));',
    '    return;',
    '  }',
    '  res.writeHead(404); res.end("not found");',
    '});',
    "srv.listen(0, '127.0.0.1', () => console.log(String(srv.address().port)));",
  ].join('\n');

  const tokenFlagPath = join(root, 'token_issued.flag');
  const srvProc = spawn(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      serverScript,
      mockDriveDir,
      Buffer.from(publicKey, 'utf8').toString('base64'),
      tokenFlagPath,
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  );

  const rl = createInterface({ input: srvProc.stdout });
  const portLine = await new Promise((resolvePort, rejectPort) => {
    rl.once('line', resolvePort);
    srvProc.once('exit', code => rejectPort(new Error(`mock server exited early (${code})`)));
  });
  const baseUrl = `http://127.0.0.1:${portLine.trim()}`;

  try {
    const folder = '2026-12-25-taipei-fuzhong-food';
    const assetsDir = join(root, '_assets');
    const packDir = join(root, folder);
    mkdirSync(assetsDir, { recursive: true });
    mkdirSync(packDir, { recursive: true });

    writeFileSync(join(packDir, '01.webp'), makeMinimalWebp(1080, 1350));
    writeFileSync(join(packDir, '02.webp'), makeMinimalWebp(1080, 1350));
    writeFileSync(
      join(packDir, 'slides.json'),
      JSON.stringify({
        platform: 'threads',
        track: 'A',
        entry_experiment: 'direct_map_comment2',
        cover: { title: '府中站測試', bg: 'real_bgs/01.jpg' },
        items: [{ index: '01', title: '北門田不辣', bg: 'real_bgs/01.jpg' }],
      }),
    );
    writeFileSync(join(packDir, 'evidence.json'), JSON.stringify({ passed: true }));
    writeFileSync(
      join(packDir, 'publish.json'),
      JSON.stringify({
        slug: folder,
        drive: {
          folder_id: 'drive_folder_fuzhong',
          slide_count: 2,
          slides: [
            { order: 1, filename: '01.png', file_id: 'file_id_slide_01', size: png1.length },
            { order: 2, filename: '02.png', file_id: 'file_id_slide_02', size: png2.length },
          ],
        },
      }),
    );
    writeFileSync(
      join(assetsDir, '_drive_sync_state.json'),
      JSON.stringify({
        uploaded: {
          [`${folder}/01.png`]: 'file_id_slide_01',
          [`${folder}/02.png`]: 'file_id_slide_02',
        },
        hashes: {
          [`${folder}/01.png`]: sha1,
          [`${folder}/02.png`]: sha2,
        },
      }),
    );

    // Validators enforce that 01.png and 02.png exist locally in stagedPackDir AND basename === folder
    const strictValidatorPy = [
      'import sys',
      'from pathlib import Path',
      'p = Path(sys.argv[1]).resolve()',
      `assert p.name == ${JSON.stringify(folder)}, f"unexpected folder name: {p.name}"`,
      'assert (p / "01.png").is_file() and (p / "02.png").is_file(), "missing staged PNGs"',
      'Path(sys.argv[1], ".checked").write_text("ok")',
    ].join('\n');
    writeFileSync(join(assetsDir, 'validate_pack.py'), strictValidatorPy);
    writeFileSync(join(assetsDir, 'metro_preflight.py'), strictValidatorPy);

    assert.equal(needsDriveSlideStaging({ outputDir: root, packDir, folder }), true);

    // Base64-encode SA JSON (>2000 chars) to also exercise >255-byte Linux NAME_MAX safety
    const saBase64 = Buffer.from(
      JSON.stringify({
        type: 'service_account',
        client_email: 'drive-test@savvy-test.iam.gserviceaccount.com',
        private_key: privateKey,
        token_uri: `${baseUrl}/token`,
      }),
      'utf8',
    ).toString('base64');

    const observedStageDirs = [];
    const childEnv = {
      ...process.env,
      GSC_SERVICE_ACCOUNT_JSON: saBase64,
      GDRIVE_SERVICE_ACCOUNT_JSON: '',
      SAVVY_GOOGLE_TOKEN_URL: `${baseUrl}/token`,
      SAVVY_DRIVE_API_BASE: baseUrl,
      SAVVY_DISABLE_GDRIVE_CLI: '1',
    };
    const wrappedExec = (cmd, args, opts = {}) => {
      const stageIdx = args.indexOf('--stage-dir');
      if (stageIdx !== -1 && args[stageIdx + 1]) {
        observedStageDirs.push(args[stageIdx + 1]);
      }
      return execFileSync(cmd, args, { ...opts, env: childEnv });
    };

    const res = validateNewPackForWebSync({
      outputDir: root,
      folder,
      execFn: wrappedExec,
    });
    assert.equal(res.stagedFromDrive, true);
    assert.equal(existsSync(tokenFlagPath), true);
    assert.equal(observedStageDirs.length, 1);
    assert.equal(basename(observedStageDirs[0]), folder);
    // Temp directory is cleaned up and source Git pack directory stays 100% PNG-free
    assert.equal(existsSync(observedStageDirs[0]), false);
    assert.equal(
      readdirSync(packDir).some(name => name.endsWith('.png')),
      false,
    );

    // Corrupt slide 02 on Drive -> must fail closed on SHA-256 mismatch and still clean up temp dir
    const tampered = Buffer.from(png2);
    tampered[tampered.length - 1] ^= 0xff;
    writeFileSync(join(mockDriveDir, 'file_id_slide_02'), tampered);

    assert.throws(
      () =>
        validateNewPackForWebSync({
          outputDir: root,
          folder,
          execFn: wrappedExec,
        }),
      /Command failed/,
    );
    assert.equal(existsSync(observedStageDirs[1]), false);
  } finally {
    rl.close();
    srvProc.kill();
    rmSync(root, { recursive: true, force: true });
  }
});

test('stage-drive-pack.py verifies PNG integrity and dimensions without Pillow (PIL)', () => {
  const root = mkdtempSync(join(tmpdir(), 'savvy-stage-nopil-'));
  try {
    const validPng = makeValidGrayscalePng(1080, 1350, 0x44);
    const validPath = join(root, '01.png');
    writeFileSync(validPath, validPng);

    // Flip a byte inside IDAT without fixing CRC (CRC mismatch)
    const badCrcPng = Buffer.from(validPng);
    badCrcPng[badCrcPng.length - 16] ^= 0xff;
    const badCrcPath = join(root, '02.png');
    writeFileSync(badCrcPath, badCrcPng);

    // Replace IDAT payload with corrupt zlib data and valid chunk CRC
    const ihdrEnd = 8 + 4 + 4 + 13 + 4;
    const badIdatPng = Buffer.concat([
      validPng.subarray(0, ihdrEnd),
      pngChunk('IDAT', Buffer.from([0x78, 0x9c, 0xff, 0xff])),
      pngChunk('IEND', Buffer.alloc(0)),
    ]);
    const badIdatPath = join(root, '03.png');
    writeFileSync(badIdatPath, badIdatPng);

    // Valid CRC + valid zlib stream, but invalid PNG filter byte (5)
    const rawInvalidFilter = Buffer.alloc((1 + 4) * 4, 0);
    rawInvalidFilter[0] = 5;
    const badFilterIhdr = Buffer.alloc(13);
    badFilterIhdr.writeUInt32BE(4, 0);
    badFilterIhdr.writeUInt32BE(4, 4);
    badFilterIhdr[8] = 8;
    badFilterIhdr[9] = 0;
    const badFilterPng = Buffer.concat([
      validPng.subarray(0, 8),
      pngChunk('IHDR', badFilterIhdr),
      pngChunk('IDAT', deflateSync(rawInvalidFilter)),
      pngChunk('IEND', Buffer.alloc(0)),
    ]);
    const badFilterPath = join(root, '04.png');
    writeFileSync(badFilterPath, badFilterPng);

    // Truncated PNG and non-PNG bytes
    const truncatedPath = join(root, '05.png');
    writeFileSync(truncatedPath, validPng.subarray(0, 20));
    const nonPngPath = join(root, '06.jpg');
    writeFileSync(
      nonPngPath,
      Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]),
    );

    const stageScript = join(process.cwd(), 'scripts', 'stage-drive-pack.py');
    const pyCheck = [
      'import hashlib, importlib.util, sys',
      'from pathlib import Path',
      'sys.modules["PIL"] = None',
      'sys.modules["PIL.Image"] = None',
      'spec = importlib.util.spec_from_file_location("stage_drive_pack", sys.argv[1])',
      'mod = importlib.util.module_from_spec(spec)',
      'spec.loader.exec_module(mod)',
      'def make_spec(p):',
      '    b = p.read_bytes()',
      '    return {"size": len(b), "sha256": hashlib.sha256(b).hexdigest()}',
      'root = Path(sys.argv[2])',
      'mod.verify_staged_slide(root / "01.png", make_spec(root / "01.png"), expected_dims=(1080, 1350))',
      'for fname, dims, needle in [',
      '    ("01.png", (1080, 1440), "dimension"),',
      '    ("02.png", (1080, 1350), "CRC mismatch"),',
      '    ("03.png", (1080, 1350), "IDAT"),',
      '    ("04.png", (4, 4), "filter byte"),',
      '    ("05.png", (1080, 1350), "truncated"),',
      '    ("06.jpg", (1080, 1350), "Pillow"),',
      ']:',
      '    p = root / fname',
      '    try:',
      '        mod.verify_staged_slide(p, make_spec(p), expected_dims=dims)',
      '    except mod.DriveStageError as exc:',
      '        assert needle in str(exc), f"{fname}: expected {needle!r} in {exc!r}"',
      '    else:',
      '        raise AssertionError(f"{fname}: expected DriveStageError")',
      'print("ok")',
    ].join('\n');

    const out = execFileSync('python3', ['-c', pyCheck, stageScript, root], {
      encoding: 'utf8',
    });
    assert.equal(out.trim(), 'ok');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('resolve_expected_canvas counts slides.json.routes alongside cover, items, cheat_sheet, and cta', () => {
  const root = mkdtempSync(join(tmpdir(), 'savvy-route-canvas-'));
  try {
    const stageScript = join(process.cwd(), 'scripts', 'stage-drive-pack.py');
    const routePack = join(root, '2026-12-27-route-pack');
    mkdirSync(routePack, { recursive: true });
    writeFileSync(
      join(routePack, 'slides.json'),
      JSON.stringify({
        platform: 'threads',
        cover: { title_lines: ['路線測試'] },
        routes: [
          { eyebrow: '路線 A', title: '上午散步' },
          { eyebrow: '路線 B', title: '下午順遊' },
        ],
        cta: { title: '收藏地圖' },
      }),
    );

    const mixedPack = join(root, '2026-12-27-mixed-xhs');
    mkdirSync(mixedPack, { recursive: true });
    writeFileSync(
      join(mixedPack, 'slides.json'),
      JSON.stringify({
        platform: 'xhs',
        cover: { title_lines: ['綜合測試'] },
        map_preview: { title: '地圖' },
        items: [{ index: '01', title: '店一' }],
        routes: [{ eyebrow: '路線 1', title: '串聯走法' }],
        cheat_sheet: { title: '速查表', rows: [] },
        cta: { title: '收藏' },
      }),
    );

    const pyCheck = [
      'import importlib.util, sys',
      'from pathlib import Path',
      'spec = importlib.util.spec_from_file_location("stage_drive_pack", sys.argv[1])',
      'mod = importlib.util.module_from_spec(spec)',
      'spec.loader.exec_module(mod)',
      'root = Path(sys.argv[2])',
      'assert mod.resolve_expected_canvas(root / "2026-12-27-route-pack") == (4, (1080, 1350))',
      'assert mod.resolve_expected_canvas(root / "2026-12-27-mixed-xhs") == (6, (1080, 1440))',
      'print("ok")',
    ].join('\n');

    const out = execFileSync('python3', ['-c', pyCheck, stageScript, root], {
      encoding: 'utf8',
    });
    assert.equal(out.trim(), 'ok');
  } finally {
    rmSync(root, { recursive: true, force: true });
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
