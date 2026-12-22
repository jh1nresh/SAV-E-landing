import { readFileSync, appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Travel guide JSON: content/travel/<slug>.json */
export const TRAVEL_JSON = /^content\/travel\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/;
/** Threads post JSON: content/threads/<CODE>.json */
export const THREADS_JSON = /^content\/threads\/[A-Za-z0-9_-]+\.json$/;
/** Post or travel gallery image: public/(posts|travel)/<slug>/[pin-]<NN|NNN>.(webp|png|jpg|jpeg) */
export const EDITORIAL_IMAGE =
  /^public\/(?:posts|travel)\/[a-z0-9]+(?:-[a-z0-9]+)*\/(?:pin-)?\d{2,3}\.(?:webp|png|jpg|jpeg)$/;
/** Generated public editorial bundle rebuilt by scripts/build-editorial.mjs */
export const EDITORIAL_BUNDLE = /^lib\/editorial\.public\.json$/;

export function isAllowedEditorialContentPath(path) {
  if (typeof path !== 'string' || !path || path.includes('\0') || path.includes('\\')) {
    return false;
  }
  if (path.split('/').some(part => part === '..' || part === '.' || !part)) {
    return false;
  }
  return (
    TRAVEL_JSON.test(path) ||
    THREADS_JSON.test(path) ||
    EDITORIAL_IMAGE.test(path) ||
    EDITORIAL_BUNDLE.test(path)
  );
}

/**
 * Editorial content auto-merge gate: only travel/threads JSON, gallery images,
 * and lib/editorial.public.json.
 * Rejects code, workflows, package.json, docs, symlinks (caller), and deletes (caller).
 */
export function editorialContentOnly(files) {
  return Array.isArray(files) && files.length > 0 && files.every(isAllowedEditorialContentPath);
}

/** Parse `git diff --name-status --no-renames -z` records into { status, path } entries. Fails closed on malformed/truncated records. */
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
 * Eligible when every change is an allowed path add/modify; no deletes, renames,
 * copies, or typechanges.
 */
export function editorialContentOnlyFromNameStatus(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return false;
  return entries.every(
    ({ status, path }) =>
      (status === 'A' || status === 'M') && isAllowedEditorialContentPath(path),
  );
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return fileURLToPath(import.meta.url) === resolve(entry);
}

if (isDirectRun()) {
  const raw = readFileSync(0, 'utf8');
  let eligible;
  let message;
  if (raw.includes('\0') && /^[AMDCRTUXB!]/.test(raw)) {
    const entries = parseNameStatus(raw);
    eligible = editorialContentOnlyFromNameStatus(entries);
    message = eligible
      ? 'All changed files are editorial content JSON, gallery images, or editorial.public.json (no deletes/code/workflows).'
      : 'Skipping auto-merge: empty diff, deletes, or changes outside allowed editorial content paths. Human review required.';
  } else {
    const files = raw.split('\0').filter(Boolean);
    eligible = editorialContentOnly(files);
    message = eligible
      ? 'All changed files are editorial content JSON, gallery images, or editorial.public.json.'
      : 'Skipping auto-merge: empty diff or changes outside allowed editorial content paths. Human review required.';
  }
  console.log(message);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `eligible=${eligible}\n`);
  }
}
