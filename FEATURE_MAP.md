# Savvy Web (`sav-e-landing`) — Feature & Verification Map

Compact map for agents modifying `savvy.jeezlabs.io`.

## 1-Command Verification Loop (Hands & Eyes)

```bash
# Full static gates + mobile/desktop visual evidence screenshots
npm run verify:evidence

# Fast visual-only check on specific routes
node scripts/verify-evidence.mjs --visual-only --routes /,/metro,/explore
```

Outputs `.verify-evidence/<timestamp>/evidence.json` + full-page mobile (`390×844`) and desktop (`1440×900`) screenshots, asserting HTTP 200, zero console/page/request errors, and zero horizontal overflow.

## Core Routes & Files (`app/`)

| Surface | Route(s) | Source |
| --- | --- | --- |
| Landing / Home | `/`, `/zh-tw`, `/en`, `/landing` | `app/page.tsx`, `app/zh-tw/`, `app/en/`, `app/landing/` |
| Taipei Metro Food Guides | `/metro`, `/metro/[station]` | `app/metro/`, generated from `data/metro.json` via `scripts/build-metro.mjs` |
| Explore / Social Places | `/explore`, `/place/[slug]`, `/p/[slug]` | `app/explore/`, `app/place/`, `app/p/` |
| Editorial / Trips / Shanghai | `/trips`, `/shanghai`, `/list` | `app/trips/`, `app/shanghai/`, `app/list/` |
| Chrome & Design Tokens | global | `app/SiteChrome.tsx`, `app/globals.css`, `app/sakura-editorial.css` |

## Deterministic Gates (`package.json`)

- `npm run check`: content prep + design tokens + forbidden checks + glyphs + output + route contracts.
- `npm run typecheck`: `tsc --noEmit`.
- `npm run test:unit`: `node --test tests/unit/*.test.mjs`.
- `npm run test`: unit tests + Playwright E2E (`tests/e2e/`).
- `npm run sync:output`: syncs daily carousel packs from `../output/` into web content.

## Required Review Evidence Before Merging UI Changes

1. `.verify-evidence/<timestamp>/evidence.json` with `"passed": true`.
2. Visual inspection (`read_file`) of both mobile (`390×844`) and desktop (`1440×900`) screenshots for every touched route.
