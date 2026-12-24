import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const repoRoot = new URL("../../", import.meta.url);
const agentsPath = new URL("../../AGENTS.md", import.meta.url);
const verifySkillPath = new URL("../../.claude/skills/verify/SKILL.md", import.meta.url);
const pkgPath = new URL("../../package.json", import.meta.url);

const BEGIN_NEXTJS = "<!-- BEGIN:nextjs-agent-rules -->";
const END_NEXTJS = "<!-- END:nextjs-agent-rules -->";
const MAX_CUSTOM_PROSE_BYTES = 1024;
const MAX_VERIFY_SKILL_BYTES = 4096;

const FORBIDDEN_PATTERNS = [
  /\bSwift\/Xcode\b/i,
  /\bxcodebuild\b/i,
  /\bSolidity\b/i,
  /\bFoundry\b/i,
  /\bHardhat\b/i,
  /~\/|\/Users\/|\/workspace\//,
];

/**
 * Validate repo-local AGENTS.md against deterministic contract invariants:
 * - No wrong-stack boilerplate or machine-specific paths
 * - Managed Next.js marker block intact and ordered
 * - Every `npm run <script>` reference exists in package.json#scripts
 * - Irreducible safety boundaries (secrets + explicit approval) remain intact
 * - Non-managed custom prose stays under MAX_CUSTOM_PROSE_BYTES
 */
export function validateAgentsMd(text, packageScripts) {
  const errors = [];

  for (const forbidden of FORBIDDEN_PATTERNS) {
    if (forbidden.test(text)) {
      errors.push(`AGENTS.md matched forbidden pattern ${forbidden}`);
    }
  }

  const beginIdx = text.indexOf(BEGIN_NEXTJS);
  const endIdx = text.indexOf(END_NEXTJS);
  if (beginIdx === -1 || endIdx === -1 || endIdx <= beginIdx) {
    errors.push("AGENTS.md missing or misordered Next.js managed agent-rules markers");
  }

  const scriptRefs = new Set();
  for (const match of text.matchAll(/`npm run ([a-zA-Z0-9:_-]+)`/g)) {
    scriptRefs.add(match[1]);
  }
  for (const scriptName of scriptRefs) {
    if (!Object.prototype.hasOwnProperty.call(packageScripts, scriptName)) {
      errors.push(`AGENTS.md references unknown package.json script: npm run ${scriptName}`);
    }
  }

  if (!/never commit secrets/i.test(text)) {
    errors.push("AGENTS.md missing secrets/credentials safety boundary");
  }
  if (!/explicit approval/i.test(text)) {
    errors.push("AGENTS.md missing explicit-approval safety boundary");
  }

  const customProse =
    beginIdx !== -1 && endIdx > beginIdx
      ? `${text.slice(0, beginIdx)}${text.slice(endIdx + END_NEXTJS.length)}`
      : text;
  const customBytes = Buffer.byteLength(customProse.trim(), "utf8");
  if (customBytes > MAX_CUSTOM_PROSE_BYTES) {
    errors.push(
      `AGENTS.md custom prose is ${customBytes} bytes (max ${MAX_CUSTOM_PROSE_BYTES} bytes)`,
    );
  }

  return errors;
}

test("AGENTS.md passes all deterministic contract, script-parity, boundary, and budget checks", () => {
  const text = readFileSync(agentsPath, "utf8");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const errors = validateAgentsMd(text, pkg.scripts ?? {});
  assert.deepEqual(errors, [], `AGENTS.md contract violations:\n${errors.join("\n")}`);
});

test("negative probes: validateAgentsMd catches script drift, wrong-stack/paths, stripped boundaries, broken markers, and bloat", () => {
  const validText = readFileSync(agentsPath, "utf8");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const scripts = pkg.scripts ?? {};

  const badScript = validateAgentsMd(
    validText.replace("`npm run check`", "`npm run phantom-check`"),
    scripts,
  );
  assert.ok(
    badScript.some((e) => e.includes("npm run phantom-check")),
    `Expected unknown script violation, got: ${badScript.join("; ")}`,
  );

  const badPath = validateAgentsMd(`${validText}\nSee /Users/alice/notes.md\n`, scripts);
  assert.ok(
    badPath.some((e) => e.includes("forbidden pattern")),
    `Expected personal path violation, got: ${badPath.join("; ")}`,
  );

  const strippedBoundary = validateAgentsMd(
    validText.replace(/Never commit secrets[^\n]*/i, "Keep it tidy."),
    scripts,
  );
  assert.ok(
    strippedBoundary.some((e) => e.includes("secrets/credentials safety boundary")),
    `Expected safety boundary violation, got: ${strippedBoundary.join("; ")}`,
  );

  const missingMarkers = validateAgentsMd(
    validText.replace(BEGIN_NEXTJS, ""),
    scripts,
  );
  assert.ok(
    missingMarkers.some((e) => e.includes("Next.js managed agent-rules markers")),
    `Expected marker violation, got: ${missingMarkers.join("; ")}`,
  );

  const bloated = validateAgentsMd(`${"x".repeat(1200)}\n${validText}`, scripts);
  assert.ok(
    bloated.some((e) => e.includes("custom prose is")),
    `Expected prose budget violation, got: ${bloated.join("; ")}`,
  );
});

/**
 * Validate repo-local `.claude/skills/verify/SKILL.md` against deterministic invariants:
 * - Valid YAML frontmatter with `name: verify` and non-empty `description`
 * - No wrong-stack boilerplate or machine-specific paths
 * - Every `npm run <script>` exists in package.json#scripts
 * - Every referenced repo-relative script or e2e spec path exists on disk
 * - Hard safety boundaries (secrets + explicit approval) remain intact
 * - File stays concise under MAX_VERIFY_SKILL_BYTES
 */
export function validateVerifySkillMd(text, packageScripts, fileExists = (rel) => existsSync(new URL(rel, repoRoot))) {
  const errors = [];

  const fmMatch = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fmMatch) {
    errors.push("verify SKILL.md missing YAML frontmatter");
  } else {
    const fm = fmMatch[1];
    if (!/^name:\s*verify\s*$/m.test(fm)) {
      errors.push("verify SKILL.md frontmatter must declare `name: verify`");
    }
    if (!/^description:\s*\S+/m.test(fm)) {
      errors.push("verify SKILL.md frontmatter missing non-empty `description`");
    }
  }

  for (const forbidden of FORBIDDEN_PATTERNS) {
    if (forbidden.test(text)) {
      errors.push(`verify SKILL.md matched forbidden pattern ${forbidden}`);
    }
  }

  for (const match of text.matchAll(/\bnpm run ([a-zA-Z0-9:_-]+)\b/g)) {
    const scriptName = match[1];
    if (!Object.prototype.hasOwnProperty.call(packageScripts, scriptName)) {
      errors.push(`verify SKILL.md references unknown package.json script: npm run ${scriptName}`);
    }
  }

  for (const match of text.matchAll(/\b((?:scripts|tests\/e2e)\/[a-zA-Z0-9._/-]+\.(?:mjs|ts))\b/g)) {
    const relPath = match[1];
    if (!fileExists(relPath)) {
      errors.push(`verify SKILL.md references missing repo path: ${relPath}`);
    }
  }

  if (!/never commit secrets/i.test(text)) {
    errors.push("verify SKILL.md missing secrets/credentials safety boundary");
  }
  if (!/explicit approval/i.test(text)) {
    errors.push("verify SKILL.md missing explicit-approval safety boundary");
  }

  const bytes = Buffer.byteLength(text, "utf8");
  if (bytes > MAX_VERIFY_SKILL_BYTES) {
    errors.push(`verify SKILL.md is ${bytes} bytes (max ${MAX_VERIFY_SKILL_BYTES} bytes)`);
  }

  return errors;
}

test(".claude/skills/verify/SKILL.md passes frontmatter, script/path parity, boundary, and budget checks", () => {
  const text = readFileSync(verifySkillPath, "utf8");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const errors = validateVerifySkillMd(text, pkg.scripts ?? {});
  assert.deepEqual(errors, [], `verify SKILL.md contract violations:\n${errors.join("\n")}`);
});

test("negative probes: validateVerifySkillMd catches bad frontmatter, phantom scripts, missing paths, and stripped boundaries", () => {
  const validText = readFileSync(verifySkillPath, "utf8");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const scripts = pkg.scripts ?? {};

  const badName = validateVerifySkillMd(validText.replace("name: verify", "name: other"), scripts);
  assert.ok(
    badName.some((e) => e.includes("name: verify")),
    `Expected frontmatter name violation, got: ${badName.join("; ")}`,
  );

  const badScript = validateVerifySkillMd(
    validText.replace("npm run check", "npm run phantom-verify"),
    scripts,
  );
  assert.ok(
    badScript.some((e) => e.includes("npm run phantom-verify")),
    `Expected unknown script violation, got: ${badScript.join("; ")}`,
  );

  const badPath = validateVerifySkillMd(
    validText.replace("scripts/verify-evidence.mjs", "scripts/does-not-exist.mjs"),
    scripts,
  );
  assert.ok(
    badPath.some((e) => e.includes("scripts/does-not-exist.mjs")),
    `Expected missing path violation, got: ${badPath.join("; ")}`,
  );

  const strippedSafety = validateVerifySkillMd(
    validText.replace(/explicit approval/gi, "auto"),
    scripts,
  );
  assert.ok(
    strippedSafety.some((e) => e.includes("explicit-approval")),
    `Expected safety boundary violation, got: ${strippedSafety.join("; ")}`,
  );
});
