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
| Curated Explore Home (5-Locale) | `/`, `/zh-cn`, `/en`, `/ja`, `/ko` | `app/page.tsx`, `app/components/ExploreHomeView.tsx`, `lib/home-curated.ts` |
| iOS App Showcase (5-Locale) | `/app`, `/zh-cn/app`, `/en/app`, `/ja/app`, `/ko/app`, `/earlyaccess` | `app/app/page.tsx`, `app/components/AppShowcasePage.tsx`, `app/landing/` |
| Taipei & Shanghai Metro Food Guides | `/metro`, `/metro/[station]`, `/{zh-cn,en,ja,ko}/metro`, `/shanghai` | `app/metro/`, `app/shanghai/`, `app/components/LocalizedMetroViews.tsx` |
| Explore / Social Places & Planner | `/explore`, `/explore/[city]`, `/place/[slug]`, `/p/[slug]` | `app/explore/`, `app/place/`, `app/p/` |
| Travel Guides & Posts | `/{zh-tw,zh-cn,en,ja,ko}/travel`, `/zh-tw/posts`, `/{zh-tw,zh-cn,en,ja,ko}/guides` | `app/components/TravelGuideViews.tsx`, `app/zh-tw/posts/`, `app/zh-tw/guides/` |
| Chrome & Design Tokens | global | `app/SiteChrome.tsx`, `app/globals.css`, `app/sakura-editorial.css`, `app/components/explore-home.css` |

## Deterministic Gates (`package.json`)

- `npm run check`: content prep + design tokens + forbidden checks + glyphs + output + route contracts.
- `npm run typecheck`: `tsc --noEmit`.
- `npm run test:unit`: `node --test tests/unit/*.test.mjs`.
- `npm run test`: unit tests + Playwright E2E (`tests/e2e/`).
- `npm run sync:output`: syncs daily carousel packs from `../output/` into web content.

## Required Review Evidence Before Merging UI Changes

1. `.verify-evidence/<timestamp>/evidence.json` with `"passed": true`.
2. Visual inspection (`read_file`) of both mobile (`390×844`) and desktop (`1440×900`) screenshots for every touched route.
