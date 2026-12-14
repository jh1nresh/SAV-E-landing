import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  parseDesignFrontmatter,
  runDesignTokenChecks,
} from "../../scripts/check-design-tokens.mjs";
import { findSecretLeaks, runForbiddenChecks } from "../../scripts/check-forbidden.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "../..");
const SCRIPT_PATH = join(REPO_ROOT, "scripts/check-design-tokens.mjs");

function makeSyntheticRepo(overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), "savvy-design-tokens-"));
  const baseFiles = {
    "DESIGN.md": readFileSync(join(REPO_ROOT, "DESIGN.md"), "utf8"),
    "public/assets/sakura-theme.css": readFileSync(
      join(REPO_ROOT, "public/assets/sakura-theme.css"),
      "utf8",
    ),
    "tailwind.config.ts": readFileSync(join(REPO_ROOT, "tailwind.config.ts"), "utf8"),
    "app/site.ts": `export const LANG_BOOT_SCRIPT = \`(() => {
  const savedTheme = localStorage.getItem("savvy.workspace.theme");
  const themeColor = savedTheme === "dark" ? "#0a0a09" : "#faf9f4";
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", themeColor));
})();\`;
`,
    "app/components/booking-cta.css": readFileSync(
      join(REPO_ROOT, "app/components/booking-cta.css"),
      "utf8",
    ),
    "public/trips/savvy-workspace.css": readFileSync(
      join(REPO_ROOT, "public/trips/savvy-workspace.css"),
      "utf8",
    ),
    "app/components/CleanClient.tsx": `"use client";
import type { SocialPlaceWithLinks } from "../../lib/social-places";
import { buildAppleMapsLink } from "../../lib/social-places-utils";
export function CleanClient(props: { place?: SocialPlaceWithLinks }) {
  return buildAppleMapsLink(props.place?.canonical_name ?? "");
}
`,
    "public/trips/vendor/sakuga-vfx/button.js": `export const press = () => ({ transform: "scale(0.98)" });\n`,
  };

  const merged = { ...baseFiles, ...overrides };
  for (const [rel, content] of Object.entries(merged)) {
    const full = join(dir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }
  return dir;
}

test("parseDesignFrontmatter extracts all 10 monochrome ink color tokens and motion easing", () => {
  const md = readFileSync(join(REPO_ROOT, "DESIGN.md"), "utf8");
  const { colors, motion } = parseDesignFrontmatter(md);
  assert.equal(colors.primary, "#1e1d1b");
  assert.equal(colors.secondary, "#5f5b55");
  assert.equal(colors.tertiary, "#b8481f");
  assert.equal(colors.neutral, "#faf9f4");
  assert.equal(colors.surface, "#ffffff");
  assert.equal(colors.darkCanvas, "#0a0a09");
  assert.equal(colors.darkSurface, "#141413");
  assert.equal(colors.darkInk, "#faf9f4");
  assert.equal(colors.darkMuted, "#9e9b95");
  assert.equal(colors.darkAccent, "#d9693e");
  assert.equal(motion.easeOut, "cubic-bezier(0.23, 1, 0.32, 1)");
});

test("live repository passes design-token, dark-mode, and client-boundary guard cleanly", () => {
  const t0 = performance.now();
  const result = runDesignTokenChecks(REPO_ROOT);
  const elapsedMs = performance.now() - t0;
  assert.equal(
    result.ok,
    true,
    `Expected zero violations on live repo, got:\n${result.violations.join("\n")}`,
  );
  assert.ok(result.scannedFiles > 20, `Expected >20 scanned files, got ${result.scannedFiles}`);
  assert.ok(elapsedMs < 300, `Expected <300ms runtime, got ${elapsedMs.toFixed(1)}ms`);
});

test("synthetic clean repo passes CLI exit 0", () => {
  const dir = makeSyntheticRepo();
  try {
    const out = execFileSync("node", [SCRIPT_PATH, dir], { encoding: "utf8" });
    assert.match(out, /check-design-tokens: ok/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negative probe: Era-0 legacy hex in app/ and vendor/sakuga-vfx/*.js fails with file:line", () => {
  const dir = makeSyntheticRepo({
    "app/sample.css": `.hero {\n  color: #e96d89;\n}\n`,
    "public/trips/vendor/sakuga-vfx/button.js": `const accent = "#5a4fd8";\n`,
  });
  try {
    const res = runDesignTokenChecks(dir);
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some((v) => v.includes("app/sample.css:2:") && v.includes("#e96d89")),
      `Missing app/sample.css:2 violation: ${res.violations.join("; ")}`,
    );
    assert.ok(
      res.violations.some(
        (v) =>
          v.includes("public/trips/vendor/sakuga-vfx/button.js:1:") && v.includes("#5a4fd8"),
      ),
      `Missing vendor/sakuga-vfx violation: ${res.violations.join("; ")}`,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negative probe: Sakuga comic hard offset shadows and purple Tailwind classes fail", () => {
  const dir = makeSyntheticRepo({
    "app/BadCard.tsx": `export function BadCard() {\n  return <div className="bg-purple-500 text-purple-900">hi</div>;\n}\n`,
    "app/bad-card.css": `.card {\n  box-shadow: 2px 3px 0 #1e1d1b;\n}\n`,
  });
  try {
    const res = runDesignTokenChecks(dir);
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some((v) => v.includes("app/BadCard.tsx:2:") && v.includes("bg-purple-500")),
    );
    assert.ok(
      res.violations.some((v) => v.includes("app/bad-card.css:2:") && v.includes("2px 3px 0")),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negative probe: transition: all in CSS and inline HTML <style> fails", () => {
  const dir = makeSyntheticRepo({
    "app/jank.css": `.btn {\n  transition: all 200ms ease;\n}\n`,
    "public/trips/test.html": `<!doctype html><style>\n.x { transition: all 150ms; }\n</style>`,
  });
  try {
    const res = runDesignTokenChecks(dir);
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some((v) => v.includes("app/jank.css:2:") && v.includes("transition: all")),
    );
    assert.ok(
      res.violations.some(
        (v) => v.includes("public/trips/test.html:2:") && v.includes("transition: all"),
      ),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negative probe: use client static import of social-places or social-places.public.json fails (while import type passes)", () => {
  const dir = makeSyntheticRepo({
    "app/LeakyJson.tsx": `"use client";\nimport pack from "../lib/social-places.public.json";\nexport const n = pack.length;\n`,
    "app/LeakyModule.tsx": `"use client";\nimport {\n  getSocialPlacePack,\n} from "@/lib/social-places";\nexport const p = getSocialPlacePack;\n`,
  });
  try {
    const res = runDesignTokenChecks(dir);
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some(
        (v) => v.includes("app/LeakyJson.tsx:2:") && v.includes("social-places.public.json"),
      ),
      `Violations: ${res.violations.join("; ")}`,
    );
    assert.ok(
      res.violations.some(
        (v) => v.includes("app/LeakyModule.tsx:2:") && v.includes("@/lib/social-places"),
      ),
      `Violations: ${res.violations.join("; ")}`,
    );
    assert.equal(
      res.violations.some((v) => v.includes("CleanClient.tsx")),
      false,
      "Type-only import from lib/social-places and value import from lib/social-places-utils must be allowed",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negative probe: DESIGN.md <-> sakura-theme.css / tailwind.config.ts / app/site.ts token drift fails", () => {
  const badTheme = readFileSync(
    join(REPO_ROOT, "public/assets/sakura-theme.css"),
    "utf8",
  ).replace("--sakura-focus: #b8481f;", "--sakura-focus: #ff0000;");
  const badTailwind = readFileSync(join(REPO_ROOT, "tailwind.config.ts"), "utf8").replace(
    'primary: "#1E1D1B"',
    'primary: "#000000"',
  );
  const badSite = `export const LANG_BOOT_SCRIPT = \`(() => {
  const themeColor = savedTheme === "dark" ? "#251f36" : "#ffffff";
})();\`;\n`;

  const dir = makeSyntheticRepo({
    "public/assets/sakura-theme.css": badTheme,
    "tailwind.config.ts": badTailwind,
    "app/site.ts": badSite,
  });
  try {
    const res = runDesignTokenChecks(dir);
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some(
        (v) => v.includes("public/assets/sakura-theme.css:") && v.includes("--sakura-focus"),
      ),
    );
    assert.ok(
      res.violations.some((v) => v.includes("tailwind.config.ts:") && v.includes('"primary"')),
    );
    assert.ok(res.violations.some((v) => v.includes("app/site.ts:2:") && v.includes("#251f36")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negative probe: bare light hex in booking-cta.css or missing dark-mode editorial override fails", () => {
  const dir = makeSyntheticRepo({
    "app/components/booking-cta.css": `.booking-cta__top-pick {\n  background: #faf9f4;\n}\n`,
    "public/trips/savvy-workspace.css": `.home-explore-media--coastal{background-color:#efece6}\n`,
  });
  try {
    const res = runDesignTokenChecks(dir);
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some(
        (v) => v.includes("app/components/booking-cta.css:2:") && v.includes("#faf9f4"),
      ),
    );
    assert.ok(
      res.violations.some(
        (v) =>
          v.includes("public/trips/savvy-workspace.css:") &&
          v.includes(".home-explore-media--coastal"),
      ),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("check-forbidden secret-token guards catch leaks without false positives on env names", () => {
  // Env-var names and normal code must never trigger false positives.
  assert.deepEqual(
    findSecretLeaks(
      `const a = process.env.SUPABASE_SERVICE_ROLE_KEY;\nconst b = env.RESEND_API_KEY?.trim();\nconst c = "re_short";\n`,
    ),
    [],
  );

  // Real secret patterns must be caught deterministically.
  const resendToken = "re_" + "AbCdEf0123456789GhIjKlMn";
  const pemHeader = "-----BEGIN " + "RSA PRIVATE KEY-----";
  const supaJwt = "SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0";
  const resendAssign = "RESEND_API_KEY=re_1234567890abcdef";

  assert.ok(findSecretLeaks(`const k = "${resendToken}";`).length > 0);
  assert.ok(findSecretLeaks(pemHeader).length > 0);
  assert.ok(findSecretLeaks(supaJwt).length > 0);
  assert.ok(findSecretLeaks(resendAssign).length > 0);

  // Full synthetic repo run catches leaked secret in app/ and skips binary .png cleanly.
  const ghPat = "ghp_" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8";
  const awsKey = "AKIA" + "1234567890ABCDEF";
  const llmKey = "sk-ant-" + "api03_ABCDEFGHIJKLMNOPQRSTUVWX";
  assert.ok(findSecretLeaks(`const g = "${ghPat}";`).length > 0);
  assert.ok(findSecretLeaks(`const a = "${awsKey}";`).length > 0);
  assert.ok(findSecretLeaks(`const l = "${llmKey}";`).length > 0);

  const dir = mkdtempSync(join(tmpdir(), "savvy-forbidden-secret-"));
  try {
    mkdirSync(join(dir, "app"), { recursive: true });
    mkdirSync(join(dir, "public"), { recursive: true });
    mkdirSync(join(dir, "scripts"), { recursive: true });
    mkdirSync(join(dir, ".github/workflows"), { recursive: true });
    writeFileSync(join(dir, "app/leak.ts"), `export const k = "${resendToken}";\n`, "utf8");
    writeFileSync(join(dir, "scripts/leak.mjs"), `export const g = "${ghPat}";\n`, "utf8");
    writeFileSync(join(dir, ".github/workflows/ci.yml"), `env:\n  KEY: ${awsKey}\n`, "utf8");
    writeFileSync(join(dir, "AGENTS.md"), `# test\n${llmKey}\n`, "utf8");
    writeFileSync(join(dir, "public/test.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const res = runForbiddenChecks(dir);
    assert.equal(res.ok, false);
    assert.ok(
      res.errors.some((e) => e.includes("app/leak.ts") && e.includes("Resend API token")),
      `Expected secret leak error in app/, got: ${res.errors.join("; ")}`,
    );
    assert.ok(
      res.errors.some(
        (e) => e.includes("scripts/leak.mjs") && e.includes("GitHub personal access token"),
      ),
      `Expected secret leak error in scripts/, got: ${res.errors.join("; ")}`,
    );
    assert.ok(
      res.errors.some(
        (e) => e.includes(".github/workflows/ci.yml") && e.includes("AWS Access Key ID"),
      ),
      `Expected secret leak error in .github/, got: ${res.errors.join("; ")}`,
    );
    assert.ok(
      res.errors.some(
        (e) => e.includes("AGENTS.md") && e.includes("LLM API secret key"),
      ),
      `Expected secret leak error in AGENTS.md, got: ${res.errors.join("; ")}`,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negative probe: hairline token, --ease-out, and prefers-reduced-motion drift in sakura-theme.css fail", () => {
  const baseTheme = readFileSync(join(REPO_ROOT, "public/assets/sakura-theme.css"), "utf8");
  const badTheme = baseTheme
    .replace("--sakura-line: rgba(30, 29, 27, 0.14);", "--sakura-line: rgba(0, 0, 0, 0.5);")
    .replace("--sakura-line: rgba(255, 255, 255, 0.11);", "--sakura-line: rgba(255, 255, 255, 0.5);")
    .replace("--ease-out: cubic-bezier(0.23, 1, 0.32, 1);", "--ease-out: linear;")
    .replace("@media (prefers-reduced-motion: reduce)", "@media (max-width: 1px)");

  const dir = makeSyntheticRepo({
    "public/assets/sakura-theme.css": badTheme,
  });
  try {
    const res = runDesignTokenChecks(dir);
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some((v) => v.includes("light token --sakura-line")),
      `Missing light --sakura-line violation: ${res.violations.join("; ")}`,
    );
    assert.ok(
      res.violations.some((v) => v.includes("dark token --sakura-line")),
      `Missing dark --sakura-line violation: ${res.violations.join("; ")}`,
    );
    assert.ok(
      res.violations.some((v) => v.includes("light token --ease-out")),
      `Missing --ease-out violation: ${res.violations.join("; ")}`,
    );
    assert.ok(
      res.violations.some((v) => v.includes("prefers-reduced-motion: reduce")),
      `Missing prefers-reduced-motion violation: ${res.violations.join("; ")}`,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negative probe: CSS @keyframes/animation without prefers-reduced-motion guard fails while guarded or animation:none passes", () => {
  const badDir = makeSyntheticRepo({
    "app/keyframes-bad.css": `@keyframes pulse {\n  from { opacity: 0.4; }\n  to { opacity: 1; }\n}\n`,
    "app/anim-bad.css": `.badge {\n  animation: pulse 200ms ease;\n}\n`,
  });
  try {
    const res = runDesignTokenChecks(badDir);
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some(
        (v) =>
          v.includes("app/keyframes-bad.css:1:") &&
          v.includes("prefers-reduced-motion: reduce"),
      ),
      `Expected @keyframes reduced-motion violation, got: ${res.violations.join("; ")}`,
    );
    assert.ok(
      res.violations.some(
        (v) =>
          v.includes("app/anim-bad.css:2:") &&
          v.includes("prefers-reduced-motion: reduce"),
      ),
      `Expected animation reduced-motion violation, got: ${res.violations.join("; ")}`,
    );
  } finally {
    rmSync(badDir, { recursive: true, force: true });
  }

  const goodDir = makeSyntheticRepo({
    "app/anim-good.css": `@keyframes pulse {\n  from { opacity: 0.4; }\n  to { opacity: 1; }\n}\n.badge { animation: pulse 200ms ease; }\n@media (prefers-reduced-motion: reduce) { .badge { animation: none; } }\n`,
    "app/anim-none.css": `/* animation: pulse 200ms ease; */\n.static { animation: none; }\n`,
  });
  try {
    const res = runDesignTokenChecks(goodDir);
    assert.equal(res.ok, true, `Unexpected violations: ${res.violations.join("; ")}`);
  } finally {
    rmSync(goodDir, { recursive: true, force: true });
  }
});
