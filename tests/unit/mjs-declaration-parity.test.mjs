import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * Extract all runtime value export names declared in a .d.ts / .d.mts file.
 * Ignores type-only exports (`export type ...`, `export interface ...`).
 */
function parseDeclaredValueExports(dtsSource) {
  // Strip single-line and block comments so commented examples never pollute export sets.
  const stripped = dtsSource
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");

  const names = new Set();

  for (const match of stripped.matchAll(
    /\bexport\s+(?:declare\s+)?(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g,
  )) {
    names.add(match[1]);
  }

  for (const match of stripped.matchAll(/\bexport\s+(?!type\b)\{([^}]+)\}/g)) {
    for (const rawItem of match[1].split(",")) {
      const item = rawItem.trim();
      if (!item || /^type\s+/.test(item)) continue;
      const parts = item.split(/\s+as\s+/);
      const exported = parts[parts.length - 1].trim();
      if (exported && exported !== "default") names.add(exported);
    }
  }

  return names;
}

test("parseDeclaredValueExports distinguishes runtime value exports from type-only exports", () => {
  const sample = `
    export type Foo = string;
    export interface Bar { x: number; }
    // export function commentedOut(): void;
    export const ALPHA: string;
    export declare function beta(x: number): boolean;
    export { type Foo, gamma as delta };
  `;
  const parsed = parseDeclaredValueExports(sample);
  assert.deepEqual([...parsed].sort(), ["ALPHA", "beta", "delta"]);
});

test("every paired .mjs and .d.ts/.d.mts file in lib/ and tests/ maintains 1:1 runtime export parity", async () => {
  const dirs = ["lib", "tests"];
  let checkedPairs = 0;
  const failures = [];

  for (const relDir of dirs) {
    const absDir = join(repoRoot, relDir);
    const files = readdirSync(absDir);
    const mjsFiles = files.filter((name) => name.endsWith(".mjs")).sort();

    for (const mjsName of mjsFiles) {
      const stem = mjsName.slice(0, -4);
      const dtsName = files.find((f) => f === `${stem}.d.mts` || f === `${stem}.d.ts`);
      if (!dtsName) {
        if (relDir === "lib") {
          failures.push(
            `${relDir}/${mjsName} is missing a paired ${stem}.d.mts or ${stem}.d.ts declaration (prevents silent any-typed imports)`,
          );
        }
        continue;
      }

      checkedPairs += 1;
      const mod = await import(pathToFileURL(join(absDir, mjsName)).href);
      const runtimeExports = new Set(Object.keys(mod).filter((key) => key !== "default"));
      const dtsSource = readFileSync(join(absDir, dtsName), "utf8");
      const declaredExports = parseDeclaredValueExports(dtsSource);

      const ghostDeclarations = [...declaredExports].filter((name) => !runtimeExports.has(name)).sort();
      const untypedExports = [...runtimeExports].filter((name) => !declaredExports.has(name)).sort();

      if (ghostDeclarations.length > 0) {
        failures.push(
          `${relDir}/${dtsName} declares exports missing at runtime in ${relDir}/${mjsName}: ${ghostDeclarations.join(", ")}`,
        );
      }
      if (untypedExports.length > 0) {
        failures.push(
          `${relDir}/${mjsName} exports symbols missing from ${relDir}/${dtsName}: ${untypedExports.join(", ")}`,
        );
      }
    }
  }

  assert.ok(checkedPairs >= 14, `expected >= 14 paired .mjs/.d.ts modules, checked ${checkedPairs}`);
  assert.deepEqual(failures, [], `MJS <-> DTS export parity violations:\n${failures.join("\n")}`);
});
