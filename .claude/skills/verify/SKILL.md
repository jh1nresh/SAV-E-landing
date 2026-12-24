---
name: verify
description: End-to-end verification gate for Savvy Web (sav-e-landing). Run before claiming any UI, routing, SEO, affiliate, CI, or performance change done.
---

# Savvy Web Verify Skill

Run these gates in order before opening a PR or reporting a task done. Do not claim completion if any required check fails or was skipped without explicit disclosure.

## 1. Deterministic Static, Unit & Build Gates

```bash
npm run check
npm run typecheck
npm run test:unit
NEXT_PUBLIC_TESTFLIGHT_URL=https://testflight.apple.com/join/ci-placeholder \
NEXT_PUBLIC_SAVVY_TEST_HOOKS=1 \
npm run build
```

## 2. Targeted Playwright E2E Checks

Run the specs covering touched surfaces (minimum baseline for funnel, map, and LCP changes):

```bash
NEXT_PUBLIC_TESTFLIGHT_URL=https://testflight.apple.com/join/ci-placeholder \
NEXT_PUBLIC_SAVVY_TEST_HOOKS=1 \
npx playwright test --project=chromium \
  tests/e2e/threads-map-funnel.spec.ts \
  tests/e2e/landing-lcp.spec.ts
```

For full-matrix or cross-browser changes, run `npm run test` or the matching `--project=webkit` spec.

## 3. Visual & Structured-Data Evidence (`evidence.json` + Screenshots)

Run against the production build (`--prod`), passing every touched route:

```bash
node scripts/verify-evidence.mjs --visual-only --prod \
  --routes /,/threads,/zh-tw/travel/taipei-dingxi-food,/app
```

Confirm in `.verify-evidence/<timestamp>/evidence.json` and by inspecting the generated mobile (`390x844`) and desktop (`1440x900`) screenshots:

- `"passed": true`
- HTTP `200` on every route with `redirected_from: null`
- `overflow_px <= 2`
- `json_ld_errors: []`, `console_errors: []`, `page_errors: []`, `failed_requests: []`
- Visual sanity: zero broken images, zero overlapping text/map pins, primary CTA visible above the fold on mobile.

## 4. Metric Proof (Performance / CI Optimization Tasks)

When optimizing latency, bundle size, or CI duration, measure Before vs. After under the exact same build and environment across at least 3 runs (report median):

- Web performance: FCP (ms), LCP (ms), CLS, and total transfer KB split by JS / Fonts / Images.
- CI duration: total wall-clock and per-job duration while preserving the required `build` status check name.

## 5. Hard Boundaries

- Never commit secrets, credentials, or private user data.
- Never deploy (`vercel --prod`), merge PRs, or mutate external services without explicit approval.
- Open a focused Draft PR with command evidence and screenshots rather than pushing directly to `main`.
