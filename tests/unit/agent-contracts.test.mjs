import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const agentsPath = new URL("../../AGENTS.md", import.meta.url);
const pkgPath = new URL("../../package.json", import.meta.url);

const BEGIN_NEXTJS = "<!-- BEGIN:nextjs-agent-rules -->";
const END_NEXTJS = "<!-- END:nextjs-agent-rules -->";
const MAX_CUSTOM_PROSE_BYTES = 1024;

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
