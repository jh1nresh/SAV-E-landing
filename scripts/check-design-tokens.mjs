#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REQUIRED_COLOR_KEYS = [
  "primary",
  "secondary",
  "tertiary",
  "neutral",
  "surface",
  "darkCanvas",
  "darkSurface",
  "darkInk",
  "darkMuted",
  "darkAccent",
];

const TEXT_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".css",
  ".html",
  ".svg",
]);

const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);

const ERA0_LEGACY_HEX_RE =
  /#(?:f7e9ec|e96d89|e85d3f|2e5a44|251f36|fff9eb|f26b4a|0e4a33|5a4fd8|8f8df7|1d1a4a|faf9fd|f3f1fa)\b/gi;
const COMIC_SHADOW_RE = /\b(?:2px\s+3px\s+0|3px\s+4px\s+0|4px\s+5px\s+0)\b/gi;
const PURPLE_TW_RE =
  /(?<![a-zA-Z0-9_-])(?:bg-purple-|text-purple-|bg-violet-|bg-indigo-)[a-zA-Z0-9[\]/.:-]*/g;
const TRANSITION_ALL_RE = /\btransition\s*:\s*all\b/gi;
const CSS_ANIMATION_RE =
  /(?:@keyframes\b|(?<![A-Za-z0-9_-])animation(?:-name)?\s*:[ \t]*(?!none\b)[^\s;}\n][^;}\n]*)/i;
const REDUCED_MOTION_RE = /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i;

const CLIENT_BANNED_JSON_RE = /(?:^|\/)social-places\.public\.json$/;
const CLIENT_BANNED_MODULE_RE =
  /(?:^|\/|@\/)lib\/social-places(?:\.(?:ts|tsx|js|jsx|mjs|cjs))?$/;

const EDITORIAL_MEDIA_MODIFIERS = [
  ".home-explore-media--coastal",
  ".home-explore-media--transit",
  ".home-explore-media--atelier",
  ".home-explore-media--garden",
];

function toPosix(p) {
  return p.replace(/\\/g, "/");
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

export function parseDesignFrontmatter(markdown) {
  const fmMatch = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!fmMatch) {
    throw new Error("DESIGN.md is missing YAML frontmatter (--- ... ---)");
  }
  const frontmatter = fmMatch[1];
  const colors = Object.create(null);
  const motion = Object.create(null);
  let section = null;
  let motionSub = null;

  for (const rawLine of frontmatter.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (!/^\s/.test(rawLine)) {
      if (/^colors\s*:/.test(rawLine)) section = "colors";
      else if (/^motion\s*:/.test(rawLine)) section = "motion";
      else section = null;
      motionSub = null;
      continue;
    }

    if (section === "colors") {
      const m = rawLine.match(/^\s{2}([A-Za-z0-9_-]+)\s*:\s*["']?([^"'#]*#[0-9a-fA-F]{3,8})["']?/);
      if (m) {
        colors[m[1]] = m[2].trim().toLowerCase();
      }
    } else if (section === "motion") {
      const subMatch = rawLine.match(/^\s{2}([A-Za-z0-9_-]+)\s*:\s*$/);
      if (subMatch) {
        motionSub = subMatch[1];
        continue;
      }
      if (motionSub) {
        const kv = rawLine.match(/^\s{4}([A-Za-z0-9_-]+)\s*:\s*["']?([^"']+?)["']?\s*$/);
        if (kv) {
          motion[`${motionSub}.${kv[1]}`] = kv[2].trim().toLowerCase();
        }
      }
    }
  }

  const missing = REQUIRED_COLOR_KEYS.filter((k) => !colors[k]);
  if (missing.length > 0) {
    throw new Error(`DESIGN.md frontmatter missing colors: ${missing.join(", ")}`);
  }
  const easeOut = motion["fast.timingFunction"];
  if (!easeOut) {
    throw new Error("DESIGN.md frontmatter missing motion.fast.timingFunction");
  }
  return { colors, motion: { easeOut } };
}

function parseCssBlockVars(cssText, blockRegex) {
  const match = blockRegex.exec(cssText);
  if (!match) return null;
  const blockStart = match.index + match[0].indexOf("{") + 1;
  const body = match[1];
  const vars = Object.create(null);
  const declRe = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let m;
  while ((m = declRe.exec(body)) !== null) {
    vars[m[1].toLowerCase()] = {
      value: m[2].trim().toLowerCase(),
      line: lineNumberAt(cssText, blockStart + m.index),
    };
  }
  return { vars, line: lineNumberAt(cssText, match.index) };
}

function checkSakuraThemeParity(rootDir, colors, motion, violations) {
  const relPath = "public/assets/sakura-theme.css";
  const absPath = join(rootDir, relPath);
  if (!existsSync(absPath)) {
    violations.push(`${relPath}:1: missing required stylesheet`);
    return;
  }
  const css = readFileSync(absPath, "utf8");
  const light = parseCssBlockVars(css, /:root\s*\{([^}]*)\}/);
  const dark = parseCssBlockVars(css, /:root\[data-theme=["']dark["']\]\s*\{([^}]*)\}/);

  if (!light) {
    violations.push(`${relPath}:1: missing :root { ... } token block`);
  } else {
    const expectedLight = [
      ["--sakura-canvas", colors.neutral],
      ["--sakura-paper", colors.surface],
      ["--sakura-surface", colors.surface],
      ["--sakura-ink", colors.primary],
      ["--sakura-muted", colors.secondary],
      ["--sakura-line", "rgba(30, 29, 27, 0.14)"],
      ["--sakura-primary", colors.primary],
      ["--sakura-action-ink", colors.neutral],
      ["--sakura-brand", colors.primary],
      ["--sakura-focus", colors.tertiary],
      ["--ink-accent", colors.tertiary],
      ["--ease-out", motion.easeOut],
    ];
    for (const [token, expected] of expectedLight) {
      const actual = light.vars[token];
      if (!actual) {
        violations.push(`${relPath}:${light.line}: missing light token ${token} (expected ${expected})`);
      } else if (actual.value !== expected) {
        violations.push(
          `${relPath}:${actual.line}: light token ${token} is ${actual.value}, expected ${expected} (DESIGN.md)`,
        );
      }
    }
  }

  if (!dark) {
    violations.push(`${relPath}:1: missing :root[data-theme="dark"] { ... } token block`);
  } else {
    const expectedDark = [
      ["--sakura-canvas", colors.darkCanvas],
      ["--sakura-paper", colors.darkSurface],
      ["--sakura-surface", colors.darkSurface],
      ["--sakura-ink", colors.darkInk],
      ["--sakura-muted", colors.darkMuted],
      ["--sakura-line", "rgba(255, 255, 255, 0.11)"],
      ["--sakura-primary", colors.darkInk],
      ["--sakura-action-ink", colors.darkCanvas],
      ["--sakura-brand", colors.darkInk],
      ["--sakura-focus", colors.darkAccent],
      ["--ink-accent", colors.darkAccent],
    ];
    for (const [token, expected] of expectedDark) {
      const actual = dark.vars[token];
      if (!actual) {
        violations.push(`${relPath}:${dark.line}: missing dark token ${token} (expected ${expected})`);
      } else if (actual.value !== expected) {
        violations.push(
          `${relPath}:${actual.line}: dark token ${token} is ${actual.value}, expected ${expected} (DESIGN.md)`,
        );
      }
    }
  }

  if (!REDUCED_MOTION_RE.test(css)) {
    violations.push(
      `${relPath}:1: missing @media (prefers-reduced-motion: reduce) guard (DESIGN.md)`,
    );
  }
}

function checkTailwindParity(rootDir, colors, violations) {
  const relPath = "tailwind.config.ts";
  const absPath = join(rootDir, relPath);
  if (!existsSync(absPath)) {
    violations.push(`${relPath}:1: missing required tailwind config`);
    return;
  }
  const src = readFileSync(absPath, "utf8");
  const colorsBlock = /colors\s*:\s*\{([^}]*)\}/.exec(src);
  if (!colorsBlock) {
    violations.push(`${relPath}:1: missing theme.extend.colors block`);
    return;
  }
  const blockStart = colorsBlock.index + colorsBlock[0].indexOf("{") + 1;
  const body = colorsBlock[1];
  const parsed = Object.create(null);
  const entryRe = /["']?([a-zA-Z0-9-]+)["']?\s*:\s*["'](#[0-9a-fA-F]{3,8})["']/g;
  let m;
  while ((m = entryRe.exec(body)) !== null) {
    parsed[m[1]] = {
      value: m[2].toLowerCase(),
      line: lineNumberAt(src, blockStart + m.index),
    };
  }

  const expected = [
    ["primary", colors.primary],
    ["secondary", colors.secondary],
    ["tertiary", colors.tertiary],
    ["neutral", colors.neutral],
    ["surface", colors.surface],
    ["canvas", colors.neutral],
    ["ink", colors.primary],
    ["muted", colors.secondary],
    ["accent", colors.tertiary],
    ["dark-canvas", colors.darkCanvas],
    ["dark-surface", colors.darkSurface],
    ["dark-ink", colors.darkInk],
    ["dark-muted", colors.darkMuted],
    ["dark-accent", colors.darkAccent],
  ];

  const blockLine = lineNumberAt(src, colorsBlock.index);
  for (const [key, exp] of expected) {
    const actual = parsed[key];
    if (!actual) {
      violations.push(`${relPath}:${blockLine}: missing tailwind color "${key}" (expected ${exp})`);
    } else if (actual.value !== exp) {
      violations.push(
        `${relPath}:${actual.line}: tailwind color "${key}" is ${actual.value}, expected ${exp} (DESIGN.md)`,
      );
    }
  }
}

function checkSiteBootThemeColor(rootDir, colors, violations) {
  const relPath = "app/site.ts";
  const absPath = join(rootDir, relPath);
  if (!existsSync(absPath)) {
    violations.push(`${relPath}:1: missing app/site.ts`);
    return;
  }
  const src = readFileSync(absPath, "utf8");
  const bootMatch = /export\s+const\s+LANG_BOOT_SCRIPT\s*=\s*`([\s\S]*?)`;/.exec(src);
  if (!bootMatch) {
    violations.push(`${relPath}:1: missing LANG_BOOT_SCRIPT export`);
    return;
  }
  const bootStart = bootMatch.index + bootMatch[0].indexOf("`") + 1;
  const bootBody = bootMatch[1];
  const themeColorMatch = /const\s+themeColor\s*=\s*([^\n;]+)/.exec(bootBody);
  if (!themeColorMatch) {
    violations.push(
      `${relPath}:${lineNumberAt(src, bootMatch.index)}: LANG_BOOT_SCRIPT missing themeColor assignment`,
    );
    return;
  }
  const line = lineNumberAt(src, bootStart + themeColorMatch.index);
  const expr = themeColorMatch[1].toLowerCase();
  if (expr.includes("#251f36")) {
    violations.push(
      `${relPath}:${line}: LANG_BOOT_SCRIPT uses retired purple #251f36 (expected ${colors.darkCanvas} / ${colors.neutral})`,
    );
  }
  if (!expr.includes(colors.darkCanvas) || !expr.includes(colors.neutral)) {
    violations.push(
      `${relPath}:${line}: LANG_BOOT_SCRIPT themeColor must use ${colors.darkCanvas} (dark) and ${colors.neutral} (light)`,
    );
  }
}

function walkTextFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".next") {
      continue;
    }
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTextFiles(fullPath, acc);
    } else if (TEXT_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
      acc.push(fullPath);
    }
  }
  return acc;
}

function hasUseClientDirective(src) {
  const stripped = src.replace(/^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*/, "");
  return /^["']use client["'](?:\s*;|\s*\r?\n|\s*$)/.test(stripped);
}

function checkClientImportBoundary(relPath, src, violations) {
  if (!hasUseClientDirective(src)) return;

  // Match static ES imports (single-line or multi-line), including side-effect imports.
  const staticImportRe =
    /(?:^|\r?\n)[ \t]*import\s+(?:(type\b)[\s\S]*?from\s*|[\s\S]*?\bfrom\s*)?["']([^"']+)["']/g;
  let m;
  while ((m = staticImportRe.exec(src)) !== null) {
    const isTypeOnly = Boolean(m[1]);
    const specifier = m[2];
    const line = lineNumberAt(src, m.index + (m[0].startsWith("\n") || m[0].startsWith("\r") ? 1 : 0));
    if (CLIENT_BANNED_JSON_RE.test(specifier)) {
      violations.push(
        `${relPath}:${line}: "use client" module must not import "${specifier}" (23 MB client bundle boundary)`,
      );
    } else if (!isTypeOnly && CLIENT_BANNED_MODULE_RE.test(specifier)) {
      violations.push(
        `${relPath}:${line}: "use client" module must not value-import "${specifier}" (use lib/social-places-utils or import type)`,
      );
    }
  }

  // Match dynamic import("...") or require("...").
  const dynamicImportRe = /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g;
  while ((m = dynamicImportRe.exec(src)) !== null) {
    const specifier = m[1];
    const line = lineNumberAt(src, m.index);
    if (CLIENT_BANNED_JSON_RE.test(specifier) || CLIENT_BANNED_MODULE_RE.test(specifier)) {
      violations.push(
        `${relPath}:${line}: "use client" module must not dynamically load "${specifier}"`,
      );
    }
  }
}

function checkCssSpecificRules(relPath, src, violations) {
  if (relPath === "app/components/booking-cta.css") {
    const lines = src.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const strippedVars = lines[i].replace(/var\([^)]*\)/g, "");
      const m = strippedVars.match(/#(?:faf9f4|efece6)\b/gi);
      if (m) {
        violations.push(
          `${relPath}:${i + 1}: bare light hex ${m[0]} outside var(--sakura-*) breaks dark-mode tokenization`,
        );
      }
    }
  }

  if (relPath === "public/trips/savvy-workspace.css") {
    for (const selector of EDITORIAL_MEDIA_MODIFIERS) {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const darkOverrideRe = new RegExp(`:root\\[data-theme=["']dark["']\\][^\\n{]*${escaped}\\b`);
      if (!darkOverrideRe.test(src)) {
        violations.push(
          `${relPath}:1: missing :root[data-theme="dark"] override for ${selector} (C15 dark-mode contrast guard)`,
        );
      }
    }
  }
}

function checkHtmlInlineStyleTransitionAll(relPath, src, violations) {
  const styleBlockRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = styleBlockRe.exec(src)) !== null) {
    const contentStart = m.index + m[0].indexOf(">") + 1;
    const styleBody = m[1];
    TRANSITION_ALL_RE.lastIndex = 0;
    let t;
    while ((t = TRANSITION_ALL_RE.exec(styleBody)) !== null) {
      const line = lineNumberAt(src, contentStart + t.index);
      violations.push(`${relPath}:${line}: disallowed "transition: all" in inline CSS`);
    }
  }
}

export function runDesignTokenChecks(rootDir) {
  const absRoot = resolve(rootDir);
  const violations = [];

  const designPath = join(absRoot, "DESIGN.md");
  if (!existsSync(designPath)) {
    return {
      ok: false,
      violations: ["DESIGN.md:1: missing DESIGN.md"],
      scannedFiles: 0,
    };
  }

  let colors;
  let motion;
  try {
    ({ colors, motion } = parseDesignFrontmatter(readFileSync(designPath, "utf8")));
  } catch (err) {
    return {
      ok: false,
      violations: [`DESIGN.md:1: ${err.message}`],
      scannedFiles: 0,
    };
  }

  // 1. Token parity checks across DESIGN.md, sakura-theme.css, tailwind.config.ts, app/site.ts
  checkSakuraThemeParity(absRoot, colors, motion, violations);
  checkTailwindParity(absRoot, colors, violations);
  checkSiteBootThemeColor(absRoot, colors, violations);

  // 2. Scan app/, public/assets/, public/trips/ (including vendor/sakuga-vfx/*.js)
  const files = [
    ...walkTextFiles(join(absRoot, "app")),
    ...walkTextFiles(join(absRoot, "public", "assets")),
    ...walkTextFiles(join(absRoot, "public", "trips")),
  ];

  for (const absFile of files) {
    const relPath = toPosix(relative(absRoot, absFile));
    const ext = extname(absFile).toLowerCase();
    const src = readFileSync(absFile, "utf8");

    ERA0_LEGACY_HEX_RE.lastIndex = 0;
    if (ERA0_LEGACY_HEX_RE.test(src)) {
      ERA0_LEGACY_HEX_RE.lastIndex = 0;
      const byLine = new Map();
      let m;
      while ((m = ERA0_LEGACY_HEX_RE.exec(src)) !== null) {
        const lineNo = lineNumberAt(src, m.index);
        const set = byLine.get(lineNo) ?? new Set();
        set.add(m[0].toLowerCase());
        byLine.set(lineNo, set);
      }
      for (const [lineNo, hexSet] of byLine) {
        violations.push(
          `${relPath}:${lineNo}: disallowed Era-0 legacy hex (${[...hexSet].join(", ")})`,
        );
      }
    }

    COMIC_SHADOW_RE.lastIndex = 0;
    if (COMIC_SHADOW_RE.test(src)) {
      COMIC_SHADOW_RE.lastIndex = 0;
      let m;
      while ((m = COMIC_SHADOW_RE.exec(src)) !== null) {
        const lineNo = lineNumberAt(src, m.index);
        violations.push(
          `${relPath}:${lineNo}: disallowed Sakuga comic hard offset shadow (${m[0]})`,
        );
      }
    }

    PURPLE_TW_RE.lastIndex = 0;
    if (PURPLE_TW_RE.test(src)) {
      PURPLE_TW_RE.lastIndex = 0;
      let m;
      while ((m = PURPLE_TW_RE.exec(src)) !== null) {
        const lineNo = lineNumberAt(src, m.index);
        violations.push(
          `${relPath}:${lineNo}: disallowed purple/lavender Tailwind class (${m[0]})`,
        );
      }
    }

    if (ext === ".css") {
      TRANSITION_ALL_RE.lastIndex = 0;
      if (TRANSITION_ALL_RE.test(src)) {
        TRANSITION_ALL_RE.lastIndex = 0;
        let m;
        while ((m = TRANSITION_ALL_RE.exec(src)) !== null) {
          const lineNo = lineNumberAt(src, m.index);
          violations.push(`${relPath}:${lineNo}: disallowed "transition: all" in CSS`);
        }
      }
      const uncommented = src.replace(/\/\*[\s\S]*?\*\//g, (block) =>
        block.replace(/[^\n]/g, " "),
      );
      const animMatch = CSS_ANIMATION_RE.exec(uncommented);
      if (animMatch && !REDUCED_MOTION_RE.test(uncommented)) {
        const lineNo = lineNumberAt(src, animMatch.index);
        violations.push(
          `${relPath}:${lineNo}: CSS defines @keyframes/animation without @media (prefers-reduced-motion: reduce) guard`,
        );
      }
      checkCssSpecificRules(relPath, src, violations);
    }

    if (ext === ".html") {
      checkHtmlInlineStyleTransitionAll(relPath, src, violations);
    }

    if (relPath.startsWith("app/") && CODE_EXTENSIONS.has(ext)) {
      checkClientImportBoundary(relPath, src, violations);
    }
  }

  return {
    ok: violations.length === 0,
    violations,
    scannedFiles: files.length,
  };
}

const isCli =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const targetRoot = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
  const t0 = performance.now();
  const result = runDesignTokenChecks(targetRoot);
  const elapsedMs = Math.round(performance.now() - t0);

  if (!result.ok) {
    console.error(
      `check-design-tokens: FAILED (${result.violations.length} violation(s) across ${result.scannedFiles} files in ${elapsedMs}ms):`,
    );
    for (const v of result.violations) {
      console.error(`  - ${v}`);
    }
    process.exit(1);
  }

  console.log(`check-design-tokens: ok (${result.scannedFiles} files, ${elapsedMs}ms)`);
  process.exit(0);
}
