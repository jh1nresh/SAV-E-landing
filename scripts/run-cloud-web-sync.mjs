#!/usr/bin/env node
/**
 * Deterministic cloud web-sync runner for GitHub Actions (`savvy-daily-web-sync.yml`).
 *
 * Replaces the local Antigravity `savvy-daily-web-sync` sidecar with zero LLM calls:
 * 1. Dry-runs `sync-output-to-web.mjs` against the checked-out `savvy-content-ops` repo.
 * 2. Filters out packs already covered by an open `content/sync-*` PR (no duplicate PRs,
 *    without letting an older unrelated open sync PR starve newly arrived packs).
 * 3. Stages Google Drive original slide PNGs (`01.png..NN.png`) into an isolated temporary
 *    directory when Git omits `.png` files, verifying exact byte size, SHA-256 against
 *    `_assets/_drive_sync_state.json`, and pixel dimensions before running `validate_pack.py --web-sync`
 *    and `metro_preflight.py --pack-only` (keeping all slide checks 100% intact).
 * 4. Opens a content-only PR via `sync-output-to-web.mjs --open-pr` (triggering CI + auto-merge).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncOutputToWeb } from './sync-output-to-web.mjs';

const SYNC_BRANCH_PREFIX = 'content/sync-';
const METRO_FOLDER_RE = /-taipei-(?:mrt-)?[a-z-]+-food$/;
const NUMBERED_SLIDE_IMG_RE = /^\d{2,3}\.(?:png|jpg|jpeg)$/i;
const DEFAULT_STAGE_SCRIPT = join(
  dirname(fileURLToPath(import.meta.url)),
  'stage-drive-pack.py',
);

export function parseCloudSyncArgs(argv) {
  const opts = {
    outputDir: '',
    repoRoot: process.cwd(),
    repoSlug: process.env.GITHUB_REPOSITORY || 'jh1nresh/SAV-E-landing',
    dryRun: false,
    skipPrCheck: false,
    pythonBin: process.env.PYTHON_BIN || 'python3',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--output-dir') {
      opts.outputDir = argv[++i] ?? '';
    } else if (arg === '--repo-root') {
      opts.repoRoot = argv[++i] ?? opts.repoRoot;
    } else if (arg === '--repo') {
      opts.repoSlug = argv[++i] ?? opts.repoSlug;
    } else if (arg === '--python') {
      opts.pythonBin = argv[++i] ?? opts.pythonBin;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--skip-pr-check') {
      opts.skipPrCheck = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!opts.outputDir) {
    throw new Error('--output-dir is required');
  }
  return opts;
}

export function isMetroFoodPack(packDir, folderName) {
  if (METRO_FOLDER_RE.test(folderName)) return true;
  const slidesPath = join(packDir, 'slides.json');
  if (!existsSync(slidesPath)) return false;
  try {
    const slides = JSON.parse(readFileSync(slidesPath, 'utf8'));
    return slides?.entry_experiment === 'direct_map_comment2';
  } catch {
    return false;
  }
}

export function hasLocalSlideOriginals(packDir) {
  if (!existsSync(packDir)) return false;
  try {
    return readdirSync(packDir).some(
      name =>
        name.toLowerCase() !== 'contact-sheet.jpg' && NUMBERED_SLIDE_IMG_RE.test(name),
    );
  } catch {
    return false;
  }
}

export function hasDriveSlideManifest(outputDir, packDir, folderName) {
  const publishPath = join(packDir, 'publish.json');
  if (existsSync(publishPath)) {
    try {
      const pub = JSON.parse(readFileSync(publishPath, 'utf8'));
      if (Array.isArray(pub?.drive?.slides) && pub.drive.slides.length > 0) {
        return true;
      }
    } catch {
      // Fall through to root schedule / sync state inspection
    }
  }

  const schedulePath = join(outputDir, 'publish-schedule.json');
  if (existsSync(schedulePath)) {
    try {
      const doc = JSON.parse(readFileSync(schedulePath, 'utf8'));
      const matched = (doc?.schedule ?? []).find(j => j?.slug === folderName);
      if (Array.isArray(matched?.drive?.slides) && matched.drive.slides.length > 0) {
        return true;
      }
    } catch {
      // Fall through to sync state inspection
    }
  }

  const statePath = join(outputDir, '_assets', '_drive_sync_state.json');
  if (existsSync(statePath)) {
    try {
      const state = JSON.parse(readFileSync(statePath, 'utf8'));
      const uploaded = state?.uploaded ?? {};
      const prefix = `${folderName}/`;
      return Object.keys(uploaded).some(
        key =>
          key.startsWith(prefix) && NUMBERED_SLIDE_IMG_RE.test(key.slice(prefix.length)),
      );
    } catch {
      return false;
    }
  }

  return false;
}

export function needsDriveSlideStaging({ outputDir, packDir, folder }) {
  if (hasLocalSlideOriginals(packDir)) return false;
  return isMetroFoodPack(packDir, folder) || hasDriveSlideManifest(outputDir, packDir, folder);
}

export function findOpenSyncPrs(repoSlug, execFn = execFileSync) {
  const raw = execFn(
    'gh',
    [
      'pr',
      'list',
      '--repo',
      repoSlug,
      '--state',
      'open',
      '--json',
      'number,title,headRefName,url,files',
    ],
    { encoding: 'utf8' },
  );
  const prs = JSON.parse(raw || '[]');
  return prs.filter(
    pr => typeof pr?.headRefName === 'string' && pr.headRefName.startsWith(SYNC_BRANCH_PREFIX),
  );
}

export function filterUncoveredPendingPacks(pending, openPrs) {
  if (!Array.isArray(openPrs) || openPrs.length === 0) {
    return { toSync: pending, blockingPrs: [] };
  }
  const hasFileLists = openPrs.every(pr => Array.isArray(pr?.files));
  const pendingHavePaths = pending.every(
    item => typeof item?.jsonRelPath === 'string' && item.jsonRelPath.length > 0,
  );
  if (!hasFileLists || !pendingHavePaths) {
    return { toSync: [], blockingPrs: openPrs };
  }

  const coveredPaths = new Set();
  for (const pr of openPrs) {
    for (const file of pr.files) {
      const rel = typeof file === 'string' ? file : file?.path;
      if (typeof rel === 'string' && rel) {
        coveredPaths.add(rel);
      }
    }
  }

  const toSync = pending.filter(item => !coveredPaths.has(item.jsonRelPath));
  const pendingPathSet = new Set(pending.map(item => item.jsonRelPath));
  const blockingPrs = openPrs.filter(pr =>
    pr.files.some(file => {
      const rel = typeof file === 'string' ? file : file?.path;
      return typeof rel === 'string' && pendingPathSet.has(rel);
    }),
  );

  return {
    toSync,
    blockingPrs: blockingPrs.length > 0 ? blockingPrs : openPrs,
  };
}

export function validateNewPackForWebSync({
  outputDir,
  folder,
  pythonBin = 'python3',
  stageScriptPath = DEFAULT_STAGE_SCRIPT,
  execFn = execFileSync,
}) {
  const assetsDir = join(outputDir, '_assets');
  const validateScript = join(assetsDir, 'validate_pack.py');
  const metroScript = join(assetsDir, 'metro_preflight.py');
  const packDir = join(outputDir, folder);
  if (!existsSync(validateScript)) {
    throw new Error(`Missing validator script: ${validateScript}`);
  }

  const runMetro = isMetroFoodPack(packDir, folder);
  if (!needsDriveSlideStaging({ outputDir, packDir, folder })) {
    execFn(pythonBin, [validateScript, packDir, '--web-sync'], { stdio: 'inherit' });
    if (existsSync(metroScript) && runMetro) {
      execFn(pythonBin, [metroScript, packDir, '--pack-only'], { stdio: 'inherit' });
    }
    return { stagedFromDrive: false };
  }

  if (!existsSync(stageScriptPath)) {
    throw new Error(`Missing Drive staging helper: ${stageScriptPath}`);
  }

  const tmpRoot = mkdtempSync(join(tmpdir(), 'savvy-web-sync-stage-'));
  const stagedPackDir = join(tmpRoot, folder);
  try {
    execFn(
      pythonBin,
      [
        stageScriptPath,
        '--output-dir',
        outputDir,
        '--pack-dir',
        packDir,
        '--stage-dir',
        stagedPackDir,
      ],
      { stdio: 'inherit' },
    );
    execFn(pythonBin, [validateScript, stagedPackDir, '--web-sync'], { stdio: 'inherit' });
    if (existsSync(metroScript) && runMetro) {
      execFn(pythonBin, [metroScript, stagedPackDir, '--pack-only'], { stdio: 'inherit' });
    }
    return { stagedFromDrive: true };
  } finally {
    rmSync(tmpRoot, { recursive: true, force: true });
  }
}

export function runCloudWebSync(rawOpts, deps = {}) {
  const outputDir = resolve(rawOpts.outputDir);
  const repoRoot = resolve(rawOpts.repoRoot || process.cwd());
  const execFn = deps.execFn ?? execFileSync;
  const syncFn = deps.syncFn ?? syncOutputToWeb;
  const stageScriptPath = deps.stageScriptPath ?? DEFAULT_STAGE_SCRIPT;

  const preview = syncFn({ outputDir, repoRoot, dryRun: true });
  const pending = preview.results.filter(r => r.action === 'dry-run:create');
  if (pending.length === 0) {
    return { status: 'noop', pending: [], openPrs: [] };
  }

  for (const item of pending) {
    validateNewPackForWebSync({
      outputDir,
      folder: item.folder,
      pythonBin: rawOpts.pythonBin || 'python3',
      stageScriptPath,
      execFn,
    });
  }

  if (rawOpts.dryRun) {
    return { status: 'dry-run', pending: pending.map(p => p.folder), openPrs: [] };
  }

  let toSync = pending;
  if (!rawOpts.skipPrCheck) {
    const openPrs = findOpenSyncPrs(rawOpts.repoSlug, execFn);
    const filtered = filterUncoveredPendingPacks(pending, openPrs);
    toSync = filtered.toSync;
    if (toSync.length === 0) {
      return {
        status: 'skipped_existing_pr',
        pending: pending.map(p => p.folder),
        openPrs: filtered.blockingPrs,
      };
    }
  }

  const syncApplyOpts =
    toSync.length < pending.length
      ? { outputDir, repoRoot, openPr: true, folders: toSync.map(p => p.folder) }
      : { outputDir, repoRoot, openPr: true };
  const applied = syncFn(syncApplyOpts);
  return {
    status: 'synced',
    pending: toSync.map(p => p.folder),
    writtenCount: applied.writtenCount,
    openPrs: [],
  };
}

function isDirectRun() {
  const entry = process.argv[1];
  return Boolean(entry && fileURLToPath(import.meta.url) === resolve(entry));
}

if (isDirectRun()) {
  try {
    const opts = parseCloudSyncArgs(process.argv.slice(2));
    const res = runCloudWebSync(opts);
    if (res.status === 'noop') {
      console.log('No new packs to sync today.');
    } else if (res.status === 'dry-run') {
      console.log(
        `Dry-run passed validation for ${res.pending.length} pack(s): ${res.pending.join(', ')}`,
      );
    } else if (res.status === 'skipped_existing_pr') {
      const nums = res.openPrs.map(pr => `#${pr.number} (${pr.headRefName})`).join(', ');
      console.log(`Skipped opening PR because auto-sync PR is already open: ${nums}`);
    } else {
      console.log(
        `Synced ${res.writtenCount} pack(s) and opened content-only PR: ${res.pending.join(', ')}`,
      );
    }
  } catch (err) {
    console.error(`run-cloud-web-sync error: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
}
