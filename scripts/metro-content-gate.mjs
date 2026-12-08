import { readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Daily content JSON: legacy Taipei path, or content/metro/daily/<city>/YYYY-MM-DD/web.json */
export const DAILY_WEB_JSON = /^content\/metro\/daily\/(?:(?:taipei|shanghai)\/)?\d{4}-\d{2}-\d{2}\/web\.json$/;
/** Per-station content JSON: content/metro/stations/(taipei|shanghai)/<slug>.json */
export const STATION_JSON = /^content\/metro\/stations\/(?:taipei|shanghai)\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/;
/** Station images under images/[<city>/]<NN-slug>/{photos|slides|slides_zh|slides_en}/ (2- or 3-digit n) */
export const METRO_IMAGE = /^content\/metro\/images\/(?:(?:taipei|shanghai)\/)?\d{2,3}-[a-z0-9]+(?:-[a-z0-9]+)*\/(?:photos|slides|slides_zh|slides_en)\/[a-zA-Z0-9_-]+\.(?:webp|jpg|jpeg|png)$/;

export function isAllowedMetroContentPath(path) {
  if (typeof path !== 'string' || !path || path.includes('\0') || path.includes('\\')) return false;
  if (path.split('/').some(part => part === '..' || part === '.' || !part)) return false;
  return DAILY_WEB_JSON.test(path) || STATION_JSON.test(path) || METRO_IMAGE.test(path);
}

/**
 * Content auto-merge gate: only explicit daily/station JSON + image paths.
 * Rejects code, workflows, DESIGN config, docs, build.py, stations.json, symlinks (caller), deletes (caller).
 */
export function contentOnly(files) {
  return Array.isArray(files) && files.length > 0 && files.every(isAllowedMetroContentPath);
}

/** Parse `git diff --name-status -z` records into { status, path } entries. Fails closed on malformed/truncated records. */
export function parseNameStatus(buffer) {
  const raw = String(buffer ?? '');
  if (!raw) return [];
  const body = raw.endsWith('\0') ? raw.slice(0, -1) : raw;
  if (!body) return [];
  const parts = body.split('\0');
  const out = [];
  for (let i = 0; i < parts.length; ) {
    const rawStatus = parts[i];
    if (!rawStatus || !/^[AMDCRTUXB]/.test(rawStatus)) return [];
    const status = rawStatus[0];
    if (status === 'R' || status === 'C') {
      const fromPath = parts[i + 1];
      const toPath = parts[i + 2];
      if (!fromPath || !toPath) return [];
      out.push({ status, path: toPath, fromPath });
      i += 3;
      continue;
    }
    const path = parts[i + 1];
    if (!path) return [];
    out.push({ status, path });
    i += 2;
  }
  return out;
}

/**
 * Eligible when every change is an allowed path add/modify; no deletes, renames, copies, or typechanges.
 */
export function contentOnlyFromNameStatus(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return false;
  return entries.every(({ status, path }) =>
    (status === 'A' || status === 'M') && isAllowedMetroContentPath(path));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const raw = readFileSync(0, 'utf8');
  let eligible;
  let message;
  if (raw.includes('\0') && /^[AMDCRTUXB!]/.test(raw)) {
    const entries = parseNameStatus(raw);
    eligible = contentOnlyFromNameStatus(entries);
    message = eligible
      ? 'All changed files are Metro content JSON or images (no deletes/code/DESIGN).'
      : 'Skipping auto-merge: empty diff, deletes, or changes outside allowed content/image paths. Human review required.';
  } else {
    const files = raw.split('\0').filter(Boolean);
    eligible = contentOnly(files);
    message = eligible
      ? 'All changed files are Metro content JSON or images.'
      : 'Skipping auto-merge: empty diff or changes outside allowed content/image paths. Human review required.';
  }
  console.log(message);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `eligible=${eligible}\n`);
}
