#!/usr/bin/env node
/**
 * Deterministic cloud web-sync runner for GitHub Actions (`savvy-daily-web-sync.yml`).
 *
 * Replaces the local Antigravity `savvy-daily-web-sync` sidecar with zero LLM calls:
 * 1. Aborts cleanly if an open `content/sync-*` PR already exists (no duplicate PRs).
 * 2. Dry-runs `sync-output-to-web.mjs` against the checked-out `savvy-content-ops` repo.
 * 3. Runs `validate_pack.py --web-sync` (and `metro_preflight.py --pack-only` for Taipei MRT packs)
 *    on every newly discovered pack — failing closed on any invalid or closed-shop pack.
 * 4. Opens a content-only PR via `sync-output-to-web.mjs --open-pr` (triggering CI + auto-merge).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncOutputToWeb } from './sync-output-to-web.mjs';

const SYNC_BRANCH_PREFIX = 'content/sync-';
const METRO_FOLDER_RE = /-taipei-(?:mrt-)?[a-z-]+-food$/;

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

export function findOpenSyncPrs(repoSlug, execFn = execFileSync) {
  const raw = execFn(
    'gh',
    ['pr', 'list', '--repo', repoSlug, '--state', 'open', '--json', 'number,title,headRefName,url'],
    { encoding: 'utf8' },
  );
  const prs = JSON.parse(raw || '[]');
  return prs.filter(
    pr => typeof pr?.headRefName === 'string' && pr.headRefName.startsWith(SYNC_BRANCH_PREFIX),
  );
}

export function validateNewPackForWebSync({ outputDir, folder, pythonBin = 'python3', execFn = execFileSync }) {
  const assetsDir = join(outputDir, '_assets');
  const validateScript = join(assetsDir, 'validate_pack.py');
  const packDir = join(outputDir, folder);
  if (!existsSync(validateScript)) {
    throw new Error(`Missing validator script: ${validateScript}`);
  }

  execFn(pythonBin, [validateScript, packDir, '--web-sync'], { stdio: 'inherit' });

  const metroScript = join(assetsDir, 'metro_preflight.py');
  if (existsSync(metroScript) && isMetroFoodPack(packDir, folder)) {
    execFn(pythonBin, [metroScript, packDir, '--pack-only'], { stdio: 'inherit' });
  }
}

export function runCloudWebSync(rawOpts, deps = {}) {
  const outputDir = resolve(rawOpts.outputDir);
  const repoRoot = resolve(rawOpts.repoRoot || process.cwd());
  const execFn = deps.execFn ?? execFileSync;
  const syncFn = deps.syncFn ?? syncOutputToWeb;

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
      execFn,
    });
  }

  if (rawOpts.dryRun) {
    return { status: 'dry-run', pending: pending.map(p => p.folder), openPrs: [] };
  }

  if (!rawOpts.skipPrCheck) {
    const openPrs = findOpenSyncPrs(rawOpts.repoSlug, execFn);
    if (openPrs.length > 0) {
      return {
        status: 'skipped_existing_pr',
        pending: pending.map(p => p.folder),
        openPrs,
      };
    }
  }

  const applied = syncFn({ outputDir, repoRoot, openPr: true });
  return {
    status: 'synced',
    pending: pending.map(p => p.folder),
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
      console.log(`Dry-run passed validation for ${res.pending.length} pack(s): ${res.pending.join(', ')}`);
    } else if (res.status === 'skipped_existing_pr') {
      const nums = res.openPrs.map(pr => `#${pr.number} (${pr.headRefName})`).join(', ');
      console.log(`Skipped opening PR because auto-sync PR is already open: ${nums}`);
    } else {
      console.log(`Synced ${res.writtenCount} pack(s) and opened content-only PR: ${res.pending.join(', ')}`);
    }
  } catch (err) {
    console.error(`run-cloud-web-sync error: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
}
