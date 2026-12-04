# AGENTS.md — SAV-E-landing

Next.js landing site and metro/editorial guides for Savvy.

## Verification

- Content + static guards: `npm run check` (`prepare:content`, `check-forbidden`, `check-glyphs`, `check-output`)
- Typecheck: `npm run typecheck`
- Unit tests: `npm run test:unit`
- Full build / E2E: `npm run build` / `npm test`

## Boundaries

- Never commit secrets, credentials, or private user data.
- Require explicit approval before deploying (`vercel --prod`), merging PRs, or mutating external services.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
