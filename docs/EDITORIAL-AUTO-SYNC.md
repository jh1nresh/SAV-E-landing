# Editorial Auto-Sync Runbook (`output/` → Website)

This runbook documents how Savvy daily content packs generated under `/Users/jhinresh/projects/savvy/output/` are synced into the website repository, validated, auto-merged, deployed, and submitted to search engines with zero manual boilerplate.

---

## 1. Quick 1-Line Commands

### Daily automation job (sync a new folder and open a content-only PR)
```bash
npm run sync:output -- --folder 2026-12-05-yilan-snacks-xhs --open-pr
```

### Preview what would be synced across all `output/` folders (zero writes, zero git mutations)
```bash
npm run sync:output -- --dry-run
```

### Sync a single folder locally without creating a PR
```bash
npm run sync:output -- --folder 2026-12-05-yilan-snacks-xhs
```

### Sync with an explicit custom website slug
```bash
npm run sync:output -- --folder 2026-12-05-yilan-snacks-xhs --slug yilan-local-snacks-top-6 --open-pr
```

### Sync a published Threads post (`content/threads/<CODE>.json`)
```bash
npm run sync:output -- \
  --folder 2026-12-04-taipei-winter-sweet-soup \
  --kind threads \
  --threads-url https://www.threads.com/@savvysave_/post/DgXXXXXXXXX \
  --open-pr
```

### Re-generate an already published guide intentionally
```bash
npm run sync:output -- --folder 2026-12-05-yilan-snacks-xhs --force
```
> **Idempotency guarantee:** By default (without `--force`), `sync:output` skips any pack whose target JSON already exists in `content/travel/` or `content/threads/` so hand-curated bilingual guides, affiliate links, and custom edits are never overwritten.

---

## 2. What `scripts/sync-output-to-web.mjs` Does

1. **Discovers valid packs** in `--output-dir` (default `/Users/jhinresh/projects/savvy/output`): folders containing numbered WebP cards (`01.webp`, `02.webp`, …) plus `slides.json`, `threads-copy.md`, `xhs-copy.md`, or `copy.md`. Non-pack directories (such as `_assets`, video kits, and character sheets) are ignored automatically.
2. **Measures real WebP dimensions in pure Node** (`VP8 `, `VP8L`, and `VP8X` headers — no ImageMagick or sharp dependency).
3. **Copies gallery cards** into `public/posts/<slug>/<NN>.webp` (matching `lib/post-images.mjs` `validatePostImages`).
4. **Generates schema-valid JSON** in `content/travel/<slug>.json` (or `content/threads/<CODE>.json`), converting Simplified Chinese copy from `*-xhs` packs into Traditional Chinese and stripping internal affiliate placeholders.
5. **Validates immediately** by running `validatePostImages` and `node scripts/build-editorial.mjs` to rebuild `lib/editorial.public.json`.
6. **Opens a content-only PR** only when `--open-pr` is explicitly passed (never commits or pushes without `--open-pr`).

---

## 3. End-to-End Auto-Publish & Indexing Flow

```text
Savvy daily output pack (/Users/jhinresh/projects/savvy/output/<folder>)
  │
  ▼  npm run sync:output -- --folder <folder> --open-pr
Content-only PR (content/travel/*.json + public/posts/<slug>/*.webp;
  lib/editorial.public.json is gitignored and rebuilt automatically in CI/build)
  │
  ▼  .github/workflows/editorial-content-automerge.yml
  ├── 1. gate (runs scripts/editorial-content-gate.mjs from trusted base SHA)
  │      Allows ONLY:
  │        - content/travel/<slug>.json
  │        - content/threads/<CODE>.json
  │        - public/(posts|travel)/<slug>/<NN|NNN>.(webp|png|jpg|jpeg)
  │        - lib/editorial.public.json
  │      Rejects deletes, renames, symlinks, path traversal, code, workflows, and package.json.
  ├── 2. validate (build-editorial.mjs + npm run check + npm run typecheck + npm run test:unit)
  └── 3. automerge (gh pr merge --auto --squash --match-head-commit "$HEAD_SHA")
  │
  ▼  Main branch protection runs full CI build + Playwright E2E → auto-squashes into main
  │
  ▼  Production deployment succeeds (GitHub deployment_status: success / Production)
  │
  ▼  .github/workflows/search-engine-notify.yml
     Runs scripts/notify-search-engines.mjs → submits updated sitemap/URLs to
     Google Search Console & IndexNow automatically.
```

---

## 4. Troubleshooting

- **PR did not auto-merge:** Check the `Editorial content auto-merge` workflow `gate` job logs. Any change to `lib/affiliates-core.mjs`, `app/**`, `scripts/**`, `package.json`, `.github/workflows/**`, or any file deletion/rename intentionally fails closed and requires normal human review.
- **Image validation failed:** Confirm every image in `public/posts/<slug>/` is a real file (not a symlink) matching `NN.webp` with `1..20` slides per post.
- **Custom affiliate links needed:** New auto-synced guides work immediately with default city/region affiliate rules; if a guide needs bespoke Klook/Trip.com seed entries in `lib/affiliates-core.mjs`, open a normal reviewed PR (code changes intentionally bypass content-only auto-merge).
