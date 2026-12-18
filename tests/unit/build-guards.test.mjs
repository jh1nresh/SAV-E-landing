import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  findBuildScriptViolations,
  findFloatingDependencyViolations,
  MAX_BUILD_LINE,
  violationInText,
} from "../../scripts/guard-build-scripts.mjs";
import { findUnsafeHtmlInjections } from "../../scripts/check-forbidden.mjs";
import { decideIgnore, isSkippablePath } from "../../scripts/ignore-build.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const node = process.execPath;
const guardScript = join(repoRoot, "scripts/guard-build-scripts.mjs");
const ignoreScript = join(repoRoot, "scripts/ignore-build.mjs");

test("current build entrypoints have no trailer and the guard process exits 0", () => {
  assert.deepEqual(findBuildScriptViolations(repoRoot), []);
  const result = spawnSync(node, [guardScript], { cwd: repoRoot, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
});

test("guard rejects an overlong line and the known trailer marker", () => {
  assert.match(violationInText(`${"x".repeat(MAX_BUILD_LINE + 1)}\n`), /characters/);
  assert.equal(violationInText("export const answer = 1;\n"), null);
  assert.equal(violationInText(`export const marker = "global.o" + "=";\n`), null);
  assert.equal(violationInText("global.o" + "=1;\n"), "obfuscated build trailer marker");

  const root = mkdtempSync(join(tmpdir(), "guard-"));
  mkdirSync(join(root, "scripts"));
  writeFileSync(join(root, "scripts/clean.mjs"), "export const answer = 1;\n");
  for (const name of ["postcss.config.js", "tailwind.config.ts", "next.config.ts", "proxy.ts"]) {
    writeFileSync(join(root, name), "export const answer = 1;\n");
  }
  writeFileSync(join(root, "package.json"), JSON.stringify({ dependencies: { react: "^19.2.7" } }));
  assert.deepEqual(findBuildScriptViolations(root), []);
  writeFileSync(join(root, "postcss.config.js"), `module.exports = {};\n${"x".repeat(MAX_BUILD_LINE + 5)}\n`);
  assert.match(findBuildScriptViolations(root).join("\n"), /postcss\.config\.js/);
  rmSync(root, { recursive: true, force: true });
});

test("guard rejects floating dependency versions (latest/*) in package.json", () => {
  assert.deepEqual(findFloatingDependencyViolations(repoRoot), []);
  const root = mkdtempSync(join(tmpdir(), "guard-deps-"));
  try {
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({
        dependencies: { react: "latest" },
        devDependencies: { typescript: "*", eslint: "^9.0.0" },
      }),
    );
    const hits = findFloatingDependencyViolations(root);
    assert.equal(hits.length, 2);
    assert.match(hits[0], /dependencies\.react.*latest/);
    assert.match(hits[1], /devDependencies\.typescript.*\*/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("dangerouslySetInnerHTML XSS guard permits safe serializers/static scripts and rejects raw JSON.stringify or dynamic concat", () => {
  const safeSamples = [
    `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd({ "@context": "https://schema.org", text: JSON.stringify(payload), nested: { ok: true } }) }} />`,
    `<><p>Don't visit https://example.com</p><script type="application/ld+json" dangerouslySetInnerHTML={{ // Drive's schema\n __html: serializeGuideSchema(schema) }} /></>`,
    `<script dangerouslySetInnerHTML={{ __html: LANG_BOOT_SCRIPT }} />`,
    `<script dangerouslySetInnerHTML={{ __html: \`(function(){console.log(JSON.stringify("https://example.com"))})()\` }} />`,
  ];
  for (const sample of safeSamples) {
    assert.deepEqual(findUnsafeHtmlInjections(sample), [], sample);
  }

  const unsafeSamples = [
    `<script dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }} />`,
    `<><p>https://example.com</p><script dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }} /></>`,
    `<><p>Don't skip</p><script dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }} /></>`,
    `<script dangerouslySetInnerHTML={{ // Serialize the user's payload.\n __html: JSON.stringify(payload) }} />`,
    `<script dangerouslySetInnerHTML={{ /* } */ __html: JSON.stringify(payload) }} />`,
    `<script dangerouslySetInnerHTML={{ __html: safeJsonLd(payload) + extra }} />`,
    `<script dangerouslySetInnerHTML={{ __html: \`<div>\${userInput}</div>\` }} />`,
    `<div dangerouslySetInnerHTML={{ __html: rawHtml }} />`,
    `<script dangerouslySetInnerHTML={{ __html: safeJsonLd(unclosed`,
  ];
  for (const sample of unsafeSamples) {
    assert.ok(findUnsafeHtmlInjections(sample).length > 0, `expected violation for: ${sample}`);
  }
});

test("ignore decision builds site and content changes, and skips docs, workflows, and the inbox branch", () => {
  assert.equal(isSkippablePath("docs/GTM-INBOX.md"), true);
  assert.equal(isSkippablePath("content/metro/daily/taipei/2026-11-07/web.json"), false);
  assert.equal(isSkippablePath("app/page.tsx"), false);
  assert.equal(isSkippablePath("scripts/make-og.mjs"), false);

  const content = "content/metro/daily/shanghai/2026-11-13/web.json";
  assert.equal(decideIgnore({ ref: "content/metro-inbox/shanghai", previousAvailable: true, paths: [content] }).action, "build");
  assert.equal(decideIgnore({ ref: "main", previousAvailable: true, paths: ["docs/SEARCH-GUIDES.md", "README.md"] }).action, "skip");
  assert.equal(decideIgnore({ ref: "cursor/example-5e95", previousAvailable: true, paths: [".github/workflows/ci.yml", "app/page.tsx"] }).action, "build");
  assert.equal(decideIgnore({ ref: "main", previousAvailable: true, paths: [] }).action, "skip");
  assert.equal(decideIgnore({ ref: "main", previousAvailable: false, paths: ["README.md"] }).action, "build");
  assert.equal(decideIgnore({ ref: "main", previousAvailable: true, paths: null }).action, "build");
  assert.equal(decideIgnore({ ref: "refs/heads/gtm/inbox", previousAvailable: true, paths: ["app/page.tsx", content] }).action, "skip");
  assert.equal(decideIgnore({ ref: "codex/example", previousAvailable: true, paths: ["tests/unit/bounded-build.test.mjs"] }).action, "build");
});

test("ignore command exit code skips a docs-only diff and builds an app diff", () => {
  const cwd = mkdtempSync(join(tmpdir(), "ignore-git-"));
  const git = (args) => {
    const result = spawnSync("git", args, { cwd, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git(["init"]);
  git(["config", "user.email", "bounded-build@example.com"]);
  git(["config", "user.name", "bounded-build"]);
  git(["config", "commit.gpgsign", "false"]);
  git(["config", "diff.renames", "true"]);
  writeFileSync(join(cwd, "README.md"), "readme\n");
  mkdirSync(join(cwd, "app"));
  writeFileSync(join(cwd, "app/page.tsx"), "export default function Page(){return null}\n");
  git(["add", "."]);
  git(["commit", "-m", "base"]);
  const base = git(["rev-parse", "HEAD"]);
  writeFileSync(join(cwd, "README.md"), "readme changed\n");
  git(["add", "."]);
  git(["commit", "-m", "docs"]);
  const docs = git(["rev-parse", "HEAD"]);
  writeFileSync(join(cwd, "app/page.tsx"), "export default function Page(){return \"x\"}\n");
  git(["add", "."]);
  git(["commit", "-m", "app"]);
  const app = git(["rev-parse", "HEAD"]);

  const run = (env) => spawnSync(node, [ignoreScript], { cwd, encoding: "utf8", env: { ...process.env, ...env } });
  const docsOnly = run({ VERCEL_GIT_PREVIOUS_SHA: base, VERCEL_GIT_COMMIT_SHA: docs, VERCEL_GIT_COMMIT_REF: "cursor/docs-5e95" });
  assert.equal(docsOnly.status, 0, docsOnly.stderr);
  assert.match(docsOnly.stderr, /skip/);
  const appChange = run({ VERCEL_GIT_PREVIOUS_SHA: docs, VERCEL_GIT_COMMIT_SHA: app, VERCEL_GIT_COMMIT_REF: "content/metro-day" });
  assert.equal(appChange.status, 1, appChange.stderr);
  assert.match(appChange.stderr, /build/);
  const inbox = run({ VERCEL_GIT_PREVIOUS_SHA: docs, VERCEL_GIT_COMMIT_SHA: app, VERCEL_GIT_COMMIT_REF: "gtm/inbox" });
  assert.equal(inbox.status, 0, inbox.stderr);
  const first = run({ VERCEL_GIT_COMMIT_REF: "main" });
  assert.equal(first.status, 1, first.stderr);

  mkdirSync(join(cwd, "docs"));
  git(["mv", "app/page.tsx", "docs/page.tsx"]);
  git(["commit", "-m", "move homepage into docs"]);
  const moved = git(["rev-parse", "HEAD"]);
  const movedSite = run({ VERCEL_GIT_PREVIOUS_SHA: app, VERCEL_GIT_COMMIT_SHA: moved, VERCEL_GIT_COMMIT_REF: "cursor/move-5e95" });
  assert.equal(movedSite.status, 1, movedSite.stderr);
  assert.match(movedSite.stderr, /app\/page\.tsx/);

  writeFileSync(join(cwd, "docs/note.md"), "note\n");
  git(["add", "docs/note.md"]);
  git(["commit", "-m", "docs note"]);
  const noted = git(["rev-parse", "HEAD"]);
  git(["mv", "docs/note.md", "docs/renamed.md"]);
  git(["commit", "-m", "rename inside docs"]);
  const renamed = git(["rev-parse", "HEAD"]);
  const docsRename = run({ VERCEL_GIT_PREVIOUS_SHA: noted, VERCEL_GIT_COMMIT_SHA: renamed, VERCEL_GIT_COMMIT_REF: "cursor/docs-rename-5e95" });
  assert.equal(docsRename.status, 0, docsRename.stderr);
  rmSync(cwd, { recursive: true, force: true });
});

function findUnguardedGitCommitTests(testsDir) {
  const violations = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith(".mjs")) {
        const src = readFileSync(full, "utf8");
        const stripped = src
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/\/\/[^\n]*/g, "");
        const invokesGit =
          /(?:execFileSync|spawnSync|execSync)\s*\(\s*["']git["']/.test(stripped) &&
          /(?:["']commit["']|git\s+[^`"'\n]*\bcommit\b)/.test(stripped);
        if (!invokesGit) continue;
        const disablesGpgSign =
          /commit\.gpgsign\s*=\s*false/i.test(stripped) ||
          /["']commit\.gpgsign["']\s*,\s*["']false["']/i.test(stripped);
        if (!disablesGpgSign) {
          violations.push(
            `${full}: invokes git commit without disabling commit.gpgsign (pass -c commit.gpgsign=false or git config commit.gpgsign false so tests never hang on SSH/GPG signing)`,
          );
        }
      }
    }
  };
  walk(testsDir);
  return violations;
}

test("hermetic git guard: every test running git commit disables commit.gpgsign and rejects unguarded git commits", () => {
  const liveViolations = findUnguardedGitCommitTests(join(repoRoot, "tests"));
  assert.deepEqual(liveViolations, []);

  // Synthetic negative probe
  const dir = mkdtempSync(join(tmpdir(), "git-hermetic-probe-"));
  try {
    writeFileSync(
      join(dir, "bad.test.mjs"),
      `import { execFileSync } from "node:child_process";\nexecFileSync("git", ["commit", "-m", "boom"]);\n`,
    );
    writeFileSync(
      join(dir, "good.test.mjs"),
      `import { execFileSync } from "node:child_process";\nexecFileSync("git", ["-c", "commit.gpgsign=false", "commit", "-m", "ok"]);\n`,
    );
    const probe = findUnguardedGitCommitTests(dir);
    assert.equal(probe.length, 1);
    assert.match(probe[0], /bad\.test\.mjs.*commit\.gpgsign/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
