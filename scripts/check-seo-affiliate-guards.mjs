#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { APP_RELEASE_STATE } from "../lib/release-state.mjs";

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".webp",
  ".jpg",
  ".jpeg",
  ".gif",
  ".ico",
  ".mp4",
  ".mov",
  ".webm",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".pdf",
  ".zip",
  ".gz",
]);

const TEXT_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md"]);

// Stale pre-postponement launch date (moved from 2026-12-21 to 2027-01-12).
const STALE_LAUNCH_DATE_PATTERNS = [
  {
    label: "stale '12/21' iOS launch date (moved to 2027/1/12)",
    re: /(?:12\/21|12\s*月\s*21\s*日?)\s*(?:iOS\s*)?(?:正式)?(?:上線|上线|上架|launch)/gi,
  },
  {
    label: "stale 'Dec 21' iOS launch date (moved to Jan 12, 2027)",
    re: /\b(?:Dec(?:ember)?\.?\s*21(?:st)?(?:,?\s*2026)?)\s+(?:iOS\s+)?(?:app\s+)?(?:launch|release)\b/gi,
  },
];

// Playwright strict-mode footgun: unscoped `page.locator('a[href=...]')` without `.first()/.nth()/.count()`
// breaks whenever a matching link is added to SiteChrome header/footer. Scope to main/header/footer/nav/container.
const UNSCOPED_E2E_ANCHOR_RE =
  /\bpage\.locator\(\s*(['"`])a\[href[^\n]*?\1\s*\)(?!\s*\.(?:first|last|nth|count)\s*\()/g;
// Savvy Free tier is 50 saved places (never stale 15-place copy).
const STALE_PRICING_PATTERNS = [
  { label: "stale '免費先存 15 家'", re: /免[費费](?:版)?(?:就能|可)?先?存\s*15\s*家/g },
  { label: "stale '15 處地點'", re: /15\s*處地點/g },
  { label: "stale '15 個已確認地點'", re: /15\s*個已確認地點/g },
  { label: "stale '15 個地點'", re: /15\s*個地點/g },
  { label: "stale '超過 15 處/筆/個地點'", re: /超過\s*15\s*(?:處|筆|個地點)/g },
  { label: "stale '15 saved places'", re: /\b15\s+(?:free\s+)?saved\s+places\b/gi },
  { label: "stale '15 free places'", re: /\b15\s+free\s+places\b/gi },
];

const UNWRAPPED_AFFILIATE_HOST_RE =
  /(?:^|\.)(?:klook|kkday|airalo|tiqets|gocity|radicalstorage|welcomepickups)\.com$/i;
const TPX_SHORTLINK_HOST_RE = /(?:^|\.)tpx\.lu$/i;
const TP_MEDIA_HOST_RE = /(?:^|\.)tp\.media$/i;
const TRIPCOM_HOST_RE = /(?:^|\.)trip\.com$/i;
const URL_TOKEN_RE = /https?:\/\/[^\s"'<>)\]]+/gi;
const SUB_ID_FIELD_KEY_RE = /^(?:sub_?id|trip_sub1)$/i;

// Klook 0%-commission exclusion signals (Events/Exhibitions, Dining Vouchers, Taipei 101 18104, Maokong 16902).
const KLOOK_EXCLUSION_PATTERNS = [
  { label: "Klook 0%-commission Events/Exhibitions ('展覽'/'特展'/'exhibition')", re: /展覽|特展|\bexhibition|\/activity\/228488\b|PIXAR_TICKET_URL/i },
  { label: "Klook 0%-commission Dining Vouchers ('餐券'/'dining voucher')", re: /餐券|\bdining\s+voucher/i },
  { label: "Klook 0%-commission Taipei 101 activity 18104", re: /(?:\/activity\/|\b)18104(?:-|\b)/i },
  { label: "Klook 0%-commission Maokong Gondola activity 16902", re: /(?:\/activity\/|\b)16902(?:-|\b)/i },
];

const REQUIRED_AFFILIATE_REL_TOKENS = ["nofollow", "sponsored", "noopener", "noreferrer"];

const REQUIRED_ROBOTS_QUERY_DISALLOWS = [
  "/*?*place=",
  "/*?*city=",
  "/*?*lang=",
];

const REQUIRED_ROBOTS_PRIVATE_DISALLOWS = [
  "/r/",
  "/u/",
  "/my/",
  "/api/affiliate-click/",
  "/api/out/",
];

const BEGIN_NEXTJS = "<!-- BEGIN:nextjs-agent-rules -->";
const END_NEXTJS = "<!-- END:nextjs-agent-rules -->";
const MAX_AGENTS_CUSTOM_PROSE_BYTES = 1024;
const HARDCODED_STORE_URL_PATTERNS = [
  {
    label: "hardcoded App Store URL (import APP_STORE_URL from lib/release-state.mjs)",
    re: /apps\.apple\.com\/[^\s"'<>)\]]*id6769216556/gi,
  },
  {
    label: "hardcoded TestFlight URL (import TESTFLIGHT_URL from lib/release-state.mjs)",
    re: /testflight\.apple\.com\/join\/aSVm9hRJ/gi,
  },
];

const PRELAUNCH_GUARDED_CTA_FILES = [
  "app/SiteChrome.tsx",
  "app/landing/LandingClient.tsx",
  "lib/shared-place.ts",
  "lib/shared-list.ts",
  "app/components/FoodHome.tsx",
  "app/components/ExploreHomeView.tsx",
];

const PRELAUNCH_FORBIDDEN_CTA_PATTERNS = [
  { label: "contradictory prelaunch copy '下載 App'", re: /下載 App/g },
  { label: "contradictory prelaunch copy 'Download App'", re: /Download App/g },
  { label: "contradictory prelaunch copy '下載 Savvy iOS App'", re: /下載 Savvy iOS App/g },
  { label: "contradictory prelaunch copy '免費預購下載'", re: /免費預購下載/g },
  { label: "contradictory prelaunch copy '免费预订下载'", re: /免费预订下载/g },
];

const AGENTS_FORBIDDEN_PATTERNS = [
  /\bSwift\/Xcode\b/i,
  /\bxcodebuild\b/i,
  /\bSolidity\b/i,
  /\bFoundry\b/i,
  /\bHardhat\b/i,
  /~\/|\/Users\/|\/workspace\//,
];

function walkTextFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const name = entry.name;
    if (name === "node_modules" || name === ".git" || name === ".next" || name === "assets") {
      continue;
    }
    const fullPath = join(dir, name);
    if (entry.isDirectory()) {
      walkTextFiles(fullPath, acc);
    } else if (entry.isFile()) {
      if (name.endsWith(".public.json")) continue;
      const ext = extname(name).toLowerCase();
      if (BINARY_EXTENSIONS.has(ext)) continue;
      if (!TEXT_EXTENSIONS.has(ext)) continue;
      acc.push(fullPath);
    }
  }
  return acc;
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function safeDecodePercent(text) {
  return text.replace(/(?:%[0-9A-Fa-f]{2})+/g, (seq) => {
    try {
      return decodeURIComponent(seq);
    } catch {
      return seq;
    }
  });
}

/**
 * 1. Stale pricing drift check ("15 saved places" / "15 處地點" vs canonical 50 free places).
 */
export function findStalePricingDriftInText(text) {
  const hits = [];
  for (const { label, re } of STALE_PRICING_PATTERNS) {
    re.lastIndex = 0;
    let match;
    while ((match = re.exec(text)) !== null) {
      hits.push({
        label,
        match: match[0],
        line: lineNumberAt(text, match.index),
      });
    }
  }
  return hits;
}

export function checkStalePricingDrift(rootDir) {
  const root = resolve(rootDir);
  const errors = [];
  const files = [
    ...walkTextFiles(join(root, "app")),
    ...walkTextFiles(join(root, "lib")),
    ...walkTextFiles(join(root, "content")),
    ...walkTextFiles(join(root, "data")),
  ];

  for (const file of files) {
    const rel = relative(root, file).replace(/\\/g, "/");
    const text = readFileSync(file, "utf8");
    for (const hit of findStalePricingDriftInText(text)) {
      errors.push(`${rel}:${hit.line}: ${hit.label} ("${hit.match}")`);
    }
  }
  return errors;
}

/**
 * 2. Travel JSON affiliate hygiene:
 *    - Zero `threads_*` sub-IDs in content/travel/*.json
 *    - Zero raw unwrapped klook.com / kkday.com / airalo.com URLs in content/travel/*.json
 */
export function auditTravelContentJson(data, relPath = "travel.json") {
  const errors = [];

  function inspectString(value, jsonPath) {
    URL_TOKEN_RE.lastIndex = 0;
    let match;
    while ((match = URL_TOKEN_RE.exec(value)) !== null) {
      // Trim trailing punctuation commonly attached in prose/markdown.
      const rawUrl = match[0].replace(/[.,;:!?]+$/, "");
      let parsed;
      try {
        parsed = new URL(rawUrl);
      } catch {
        continue;
      }

      if (UNWRAPPED_AFFILIATE_HOST_RE.test(parsed.hostname)) {
        errors.push(
          `${relPath} (${jsonPath}): raw unwrapped affiliate URL (${parsed.hostname}): ${rawUrl}`,
        );
      }

      if (TPX_SHORTLINK_HOST_RE.test(parsed.hostname)) {
        errors.push(
          `${relPath} (${jsonPath}): disallowed unattributed *.tpx.lu shortlink (${parsed.hostname}): ${rawUrl}`,
        );
      }

      if (TP_MEDIA_HOST_RE.test(parsed.hostname)) {
        const subIds = [...parsed.searchParams.entries()]
          .filter(([key]) => key.toLowerCase() === "sub_id")
          .map(([, val]) => val.trim())
          .filter(Boolean);
        if (subIds.length === 0) {
          errors.push(
            `${relPath} (${jsonPath}): tp.media affiliate link missing required sub_id: ${rawUrl}`,
          );
        }
      }

      if (TRIPCOM_HOST_RE.test(parsed.hostname)) {
        const lowerParams = new Map();
        for (const [key, val] of parsed.searchParams.entries()) {
          if (val.trim()) lowerParams.set(key.toLowerCase(), val.trim());
        }
        if (!lowerParams.has("trip_sub1")) {
          errors.push(
            `${relPath} (${jsonPath}): Trip.com affiliate link missing required trip_sub1: ${rawUrl}`,
          );
        }
        if (!lowerParams.has("allianceid") || !lowerParams.has("sid")) {
          errors.push(
            `${relPath} (${jsonPath}): Trip.com affiliate link missing Allianceid/SID: ${rawUrl}`,
          );
        }
      }

      for (const [key, paramVal] of parsed.searchParams.entries()) {
        if (SUB_ID_FIELD_KEY_RE.test(key) && /^threads_/i.test(paramVal.trim())) {
          errors.push(
            `${relPath} (${jsonPath}): disallowed threads_ sub-ID in ${key}=${paramVal}`,
          );
        }
      }
    }
  }

  function visit(node, jsonPath) {
    if (typeof node === "string") {
      inspectString(node, jsonPath);
      return;
    }
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        visit(node[i], `${jsonPath}[${i}]`);
      }
      return;
    }
    if (node && typeof node === "object") {
      for (const [key, val] of Object.entries(node)) {
        const nextPath = jsonPath ? `${jsonPath}.${key}` : key;
        if (typeof val === "string" && SUB_ID_FIELD_KEY_RE.test(key) && /^threads_/i.test(val.trim())) {
          errors.push(`${relPath} (${nextPath}): disallowed threads_ sub-ID field "${val}"`);
        }
        visit(val, nextPath);
      }
    }
  }

  visit(data, "$");
  return errors;
}

export function checkTravelContentAffiliates(rootDir) {
  const root = resolve(rootDir);
  const travelDir = join(root, "content/travel");
  if (!existsSync(travelDir)) return [];

  const errors = [];
  const entries = readdirSync(travelDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".json"))
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const file = join(travelDir, entry.name);
    const rel = relative(root, file).replace(/\\/g, "/");
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(file, "utf8"));
    } catch (err) {
      errors.push(`${rel}: invalid JSON (${err instanceof Error ? err.message : String(err)})`);
      continue;
    }
    errors.push(...auditTravelContentJson(parsed, rel));
  }
  return errors;
}

function maskCommentsAndStrings(code) {
  // Replace comments and non-merchant string contents with spaces so property checks
  // like `primary: true` never false-match text inside comments or label strings.
  let out = "";
  let mode = "code";
  let esc = false;
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const next = code[i + 1];
    if (mode === "line") {
      if (ch === "\n") {
        mode = "code";
        out += "\n";
      } else {
        out += " ";
      }
      continue;
    }
    if (mode === "block") {
      if (ch === "*" && next === "/") {
        mode = "code";
        out += "  ";
        i += 1;
      } else {
        out += ch === "\n" ? "\n" : " ";
      }
      continue;
    }
    if (mode === "sq" || mode === "dq" || mode === "tpl") {
      if (esc) {
        esc = false;
        out += " ";
        continue;
      }
      if (ch === "\\") {
        esc = true;
        out += " ";
        continue;
      }
      if (
        (mode === "sq" && ch === "'") ||
        (mode === "dq" && ch === '"') ||
        (mode === "tpl" && ch === "`")
      ) {
        mode = "code";
        out += ch;
      } else {
        out += ch === "\n" ? "\n" : " ";
      }
      continue;
    }
    if (ch === "/" && next === "/") {
      mode = "line";
      out += "  ";
      i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      mode = "block";
      out += "  ";
      i += 1;
      continue;
    }
    if (ch === "'") {
      mode = "sq";
      out += ch;
      continue;
    }
    if (ch === '"') {
      mode = "dq";
      out += ch;
      continue;
    }
    if (ch === "`") {
      mode = "tpl";
      out += ch;
      continue;
    }
    out += ch;
  }
  return out;
}

/**
 * 3. Klook 0%-commission exclusions must NEVER be marked `primary: true` in lib/affiliates-core.mjs.
 *    Uses a comment- and string-aware balanced-brace scanner so apostrophes in comments/labels never desync parsing.
 */
export function findKlookPrimaryExclusionsInSource(source) {
  const errors = [];
  const braceStack = [];
  let mode = "code"; // code | sq | dq | tpl | line | block
  let esc = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];

    if (mode === "line") {
      if (ch === "\n") mode = "code";
      continue;
    }
    if (mode === "block") {
      if (ch === "*" && next === "/") {
        mode = "code";
        i += 1;
      }
      continue;
    }
    if (mode === "sq" || mode === "dq" || mode === "tpl") {
      if (esc) {
        esc = false;
        continue;
      }
      if (ch === "\\") {
        esc = true;
        continue;
      }
      if (
        (mode === "sq" && ch === "'") ||
        (mode === "dq" && ch === '"') ||
        (mode === "tpl" && ch === "`")
      ) {
        mode = "code";
      }
      continue;
    }

    if (ch === "/" && next === "/") {
      mode = "line";
      i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      mode = "block";
      i += 1;
      continue;
    }
    if (ch === "'") {
      mode = "sq";
      continue;
    }
    if (ch === '"') {
      mode = "dq";
      continue;
    }
    if (ch === "`") {
      mode = "tpl";
      continue;
    }

    if (ch === "{") {
      braceStack.push(i);
    } else if (ch === "}" && braceStack.length > 0) {
      const start = braceStack.pop();
      const slice = source.slice(start, i + 1);
      const masked = maskCommentsAndStrings(slice);
      // Leaf seed objects have no nested object braces in actual code.
      if (masked.slice(1, -1).includes("{")) continue;
      if (!/(?:^|[{,\s])primary\s*:\s*true\b/.test(masked)) continue;
      // Check merchant property at code level and read its literal value from the unmasked slice.
      const merchantKeyMatch = /(?:^|[{,\s])merchant\s*:\s*(?=["'])/.exec(masked);
      if (!merchantKeyMatch) continue;
      const valStart = merchantKeyMatch.index + merchantKeyMatch[0].length;
      if (!/^["']klook["']/.test(slice.slice(valStart))) continue;

      const decoded = safeDecodePercent(slice);
      const line = lineNumberAt(source, start);
      const labelMatch = slice.match(/\blabel\s*:\s*["']([^"']+)["']/);
      const labelSummary = labelMatch ? ` ("${labelMatch[1]}")` : "";

      for (const { label, re } of KLOOK_EXCLUSION_PATTERNS) {
        if (re.test(decoded)) {
          errors.push(`lib/affiliates-core.mjs:${line}: ${label} marked primary: true${labelSummary}`);
        }
      }
    }
  }

  return errors;
}

export function checkKlookPrimaryExclusions(rootDir) {
  const file = join(resolve(rootDir), "lib/affiliates-core.mjs");
  if (!existsSync(file)) {
    return ["lib/affiliates-core.mjs: missing file"];
  }
  const source = readFileSync(file, "utf8");
  const errors = findKlookPrimaryExclusionsInSource(source);
  const tpxRe = /https?:\/\/[^\s"'<>)\]]*\.tpx\.lu\/[^\s"'<>)\]]*/gi;
  let match;
  while ((match = tpxRe.exec(source)) !== null) {
    errors.push(
      `lib/affiliates-core.mjs:${lineNumberAt(source, match.index)}: disallowed unattributed *.tpx.lu shortlink ("${match[0]}")`,
    );
  }
  return errors;
}

function findBalancedEnd(masked, openIdx, openChar, closeChar) {
  let depth = 0;
  for (let i = openIdx; i < masked.length; i += 1) {
    if (masked[i] === openChar) depth += 1;
    else if (masked[i] === closeChar) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function hasAffiliateOutboundHrefCall(tag) {
  const masked = maskCommentsAndStrings(tag);
  const hrefMatch = /(?<![\w$-])href\s*=\s*\{/.exec(masked);
  if (!hrefMatch) return false;

  const openBrace = hrefMatch.index + hrefMatch[0].length - 1;
  const closeBrace = findBalancedEnd(masked, openBrace, "{", "}");
  if (closeBrace === -1) return false;

  let expr = masked.slice(openBrace + 1, closeBrace).trim();
  while (expr.startsWith("(") && findBalancedEnd(expr, 0, "(", ")") === expr.length - 1) {
    expr = expr.slice(1, -1).trim();
  }

  const callMatch = /^buildAffiliateOutboundHref\s*\(/.exec(expr);
  if (!callMatch) return false;
  const openParen = callMatch[0].length - 1;
  const closeParen = findBalancedEnd(expr, openParen, "(", ")");
  if (closeParen !== expr.length - 1) return false;

  return expr.slice(openParen + 1, closeParen).trim().length > 0;
}

/**
 * 9. Outbound affiliate anchor rel & /api/out href guard:
 *    Every `<a ... data-affiliate-subid=...>` across `app/` must carry
 *    `rel="nofollow sponsored noopener noreferrer"` and route `href` through a real
 *    `buildAffiliateOutboundHref(...)` JSX call expression so bots/crawlers do not follow
 *    affiliate redirects and inflate click metrics.
 */
export function findMissingAffiliateRelInSource(source, relPath = "component.tsx") {
  const errors = [];
  const anchorRe = /<a\b[^>]*\bdata-affiliate-subid\b[^>]*>/gs;
  let match;
  while ((match = anchorRe.exec(source)) !== null) {
    const tag = match[0];
    const line = lineNumberAt(source, match.index);
    const relMatch = tag.match(/(?<![\w$-])rel\s*=\s*["']([^"']+)["']/);
    if (!relMatch) {
      errors.push(`${relPath}:${line}: outbound affiliate <a> missing rel attribute`);
    } else {
      const tokens = new Set(relMatch[1].trim().toLowerCase().split(/\s+/));
      const missing = REQUIRED_AFFILIATE_REL_TOKENS.filter((tok) => !tokens.has(tok));
      if (missing.length > 0) {
        errors.push(
          `${relPath}:${line}: outbound affiliate <a> rel="${relMatch[1]}" missing required token(s): ${missing.join(", ")}`,
        );
      }
    }
    if (!hasAffiliateOutboundHrefCall(tag)) {
      errors.push(
        `${relPath}:${line}: outbound affiliate <a> must route href through buildAffiliateOutboundHref(...) to prevent crawler click inflation`,
      );
    }
  }
  return errors;
}

export function checkAffiliateLinkRelAttributes(rootDir) {
  const root = resolve(rootDir);
  const files = walkTextFiles(join(root, "app")).filter(
    (file) => file.endsWith(".tsx") || file.endsWith(".jsx"),
  );
  const errors = [];
  for (const file of files) {
    const rel = relative(root, file).replace(/\\/g, "/");
    errors.push(...findMissingAffiliateRelInSource(readFileSync(file, "utf8"), rel));
  }
  return errors;
}

/**
 * 4. app/robots.ts must block parameterized duplicate query URLs and preserve private disallows
 *    without globally blocking root `/`.
 */
export function auditRobotsSource(source) {
  const errors = [];

  for (const pattern of REQUIRED_ROBOTS_QUERY_DISALLOWS) {
    if (!source.includes(`"${pattern}"`) && !source.includes(`'${pattern}'`)) {
      errors.push(`app/robots.ts: missing required query-param disallow "${pattern}"`);
    }
  }

  for (const priv of REQUIRED_ROBOTS_PRIVATE_DISALLOWS) {
    if (!source.includes(`"${priv}"`) && !source.includes(`'${priv}'`)) {
      errors.push(`app/robots.ts: missing required private path disallow "${priv}"`);
    }
  }

  // Catch accidental blanket disallow of root "/".
  if (/\bdisallow\s*:\s*(?:["']\/["']|\[\s*["']\/["'])/.test(source)) {
    errors.push('app/robots.ts: blanket disallow "/" detected');
  }
  const disallowArrayMatch = source.match(/DISALLOW[^=]*=\s*\[([\s\S]*?)\]/g);
  if (disallowArrayMatch) {
    for (const block of disallowArrayMatch) {
      if (/(?:^|[,[\s])["']\/["'](?=\s*[,\]])/.test(block)) {
        errors.push('app/robots.ts: blanket disallow "/" inside disallow list');
      }
    }
  }

  return errors;
}

export function checkRobotsQueryDisallows(rootDir) {
  const file = join(resolve(rootDir), "app/robots.ts");
  if (!existsSync(file)) {
    return ["app/robots.ts: missing file"];
  }
  return auditRobotsSource(readFileSync(file, "utf8"));
}

/**
 * 5. AGENTS.md deterministic contract guard (script parity, Next.js managed markers,
 *    irreducible safety boundaries, no wrong-stack/personal paths, prose byte budget).
 */
export function auditAgentsMd(text, packageScripts = {}) {
  const errors = [];

  for (const forbidden of AGENTS_FORBIDDEN_PATTERNS) {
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
  if (customBytes > MAX_AGENTS_CUSTOM_PROSE_BYTES) {
    errors.push(
      `AGENTS.md custom prose is ${customBytes} bytes (max ${MAX_AGENTS_CUSTOM_PROSE_BYTES} bytes)`,
    );
  }

  return errors;
}

export function checkAgentsMdContract(rootDir) {
  const root = resolve(rootDir);
  const agentsFile = join(root, "AGENTS.md");
  const pkgFile = join(root, "package.json");
  if (!existsSync(agentsFile)) return ["AGENTS.md: missing file"];
  if (!existsSync(pkgFile)) return ["package.json: missing file"];
  const agentsText = readFileSync(agentsFile, "utf8");
  const pkg = JSON.parse(readFileSync(pkgFile, "utf8"));
  return auditAgentsMd(agentsText, pkg.scripts ?? {});
}

/**
 * 6. Stale launch-date drift check (iOS launch postponed from 12/21 to 2027/1/12).
 */
export function findStaleLaunchDateDriftInText(text) {
  const hits = [];
  for (const { label, re } of STALE_LAUNCH_DATE_PATTERNS) {
    re.lastIndex = 0;
    let match;
    while ((match = re.exec(text)) !== null) {
      hits.push({
        label,
        match: match[0],
        line: lineNumberAt(text, match.index),
      });
    }
  }
  return hits;
}

export function checkStaleLaunchDateDrift(rootDir) {
  const root = resolve(rootDir);
  const errors = [];
  const files = [
    ...walkTextFiles(join(root, "app")),
    ...walkTextFiles(join(root, "lib")),
    ...walkTextFiles(join(root, "content")),
    ...walkTextFiles(join(root, "data")),
  ];

  for (const file of files) {
    const rel = relative(root, file).replace(/\\/g, "/");
    const text = readFileSync(file, "utf8");
    for (const hit of findStaleLaunchDateDriftInText(text)) {
      errors.push(`${rel}:${hit.line}: ${hit.label} ("${hit.match}")`);
    }
  }
  return errors;
}

/**
 * 7. E2E strict-mode guard: disallow unscoped `page.locator('a[href...]')` in tests/e2e/*.spec.ts
 *    so adding sitewide header/footer navigation links never breaks unrelated E2E assertions.
 */
export function findUnscopedE2eAnchorLocators(source, relPath = "spec.ts") {
  const errors = [];
  const masked = maskCommentsAndStrings(source);
  // Scan original source at offsets where the call itself is in live code (not commented out).
  UNSCOPED_E2E_ANCHOR_RE.lastIndex = 0;
  let match;
  while ((match = UNSCOPED_E2E_ANCHOR_RE.exec(source)) !== null) {
    if (masked.slice(match.index, match.index + 4) !== "page") continue;
    const line = lineNumberAt(source, match.index);
    errors.push(
      `${relPath}:${line}: unscoped page.locator('a[href...]') violates Playwright strict-mode hygiene; scope to main, header, nav, footer, or a container selector`,
    );
  }
  return errors;
}

export function checkScopedE2eAnchorLocators(rootDir) {
  const root = resolve(rootDir);
  const e2eDir = join(root, "tests/e2e");
  if (!existsSync(e2eDir)) return [];
  const errors = [];
  const entries = readdirSync(e2eDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".spec.ts"))
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const file = join(e2eDir, entry.name);
    const rel = relative(root, file).replace(/\\/g, "/");
    errors.push(...findUnscopedE2eAnchorLocators(readFileSync(file, "utf8"), rel));
  }
  return errors;
}

/**
 * 8. Release-state CTA & URL single-source guard:
 *    - Ban hardcoded App Store (`id6769216556`) or TestFlight (`aSVm9hRJ`) URLs in app/ & lib/
 *      outside `lib/release-state.mjs`.
 *    - When in default `prelaunch` state, ban contradictory download copy across guarded CTA surfaces.
 */
export function findHardcodedStoreUrlsInSource(source, relPath) {
  if (relPath === "lib/release-state.mjs") return [];
  const errors = [];
  for (const { label, re } of HARDCODED_STORE_URL_PATTERNS) {
    re.lastIndex = 0;
    let match;
    while ((match = re.exec(source)) !== null) {
      const line = lineNumberAt(source, match.index);
      errors.push(`${relPath}:${line}: ${label} ("${match[0]}")`);
    }
  }
  return errors;
}

function stripCommentsPreserveLines(code) {
  let out = "";
  let mode = "code";
  let esc = false;
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const next = code[i + 1];
    if (mode === "line") {
      if (ch === "\n") {
        mode = "code";
        out += "\n";
      } else {
        out += " ";
      }
      continue;
    }
    if (mode === "block") {
      if (ch === "*" && next === "/") {
        mode = "code";
        out += "  ";
        i += 1;
      } else {
        out += ch === "\n" ? "\n" : " ";
      }
      continue;
    }
    if (mode === "sq" || mode === "dq" || mode === "tpl") {
      out += ch;
      if (esc) {
        esc = false;
        continue;
      }
      if (ch === "\\") {
        esc = true;
        continue;
      }
      if (
        (mode === "sq" && ch === "'") ||
        (mode === "dq" && ch === '"') ||
        (mode === "tpl" && ch === "`")
      ) {
        mode = "code";
      }
      continue;
    }
    if (ch === "/" && next === "/") {
      mode = "line";
      out += "  ";
      i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      mode = "block";
      out += "  ";
      i += 1;
      continue;
    }
    if (ch === "'") mode = "sq";
    else if (ch === '"') mode = "dq";
    else if (ch === "`") mode = "tpl";
    out += ch;
  }
  return out;
}

export function findPrelaunchForbiddenCtaInSource(source, relPath) {
  const cleaned = stripCommentsPreserveLines(source);
  const errors = [];
  for (const { label, re } of PRELAUNCH_FORBIDDEN_CTA_PATTERNS) {
    re.lastIndex = 0;
    let match;
    while ((match = re.exec(cleaned)) !== null) {
      const line = lineNumberAt(cleaned, match.index);
      errors.push(`${relPath}:${line}: ${label} ("${match[0]}")`);
    }
  }
  return errors;
}

export function checkReleaseStateCtaGuards(rootDir, { releaseState = APP_RELEASE_STATE } = {}) {
  const root = resolve(rootDir);
  const errors = [];
  const files = [
    ...walkTextFiles(join(root, "app")),
    ...walkTextFiles(join(root, "lib")),
  ];
  for (const file of files) {
    const rel = relative(root, file).replace(/\\/g, "/");
    if (rel === "lib/release-state.mjs") continue;
    const text = readFileSync(file, "utf8");
    errors.push(...findHardcodedStoreUrlsInSource(text, rel));
  }
  if (releaseState === "prelaunch") {
    for (const rel of PRELAUNCH_GUARDED_CTA_FILES) {
      const full = join(root, rel);
      if (!existsSync(full)) continue;
      const text = readFileSync(full, "utf8");
      errors.push(...findPrelaunchForbiddenCtaInSource(text, rel));
    }
  }
  return errors;
}

export function runSeoAffiliateGuards(rootDir) {
  const root = resolve(rootDir);
  const stalePricing = checkStalePricingDrift(root);
  const staleLaunchDate = checkStaleLaunchDateDrift(root);
  const travelAffiliates = checkTravelContentAffiliates(root);
  const klookPrimaryExclusions = checkKlookPrimaryExclusions(root);
  const robotsDisallows = checkRobotsQueryDisallows(root);
  const agentsContract = checkAgentsMdContract(root);
  const scopedE2eAnchors = checkScopedE2eAnchorLocators(root);
  const releaseStateCta = checkReleaseStateCtaGuards(root);
  const affiliateRelAttributes = checkAffiliateLinkRelAttributes(root);

  const errors = [
    ...stalePricing,
    ...staleLaunchDate,
    ...travelAffiliates,
    ...klookPrimaryExclusions,
    ...robotsDisallows,
    ...agentsContract,
    ...scopedE2eAnchors,
    ...releaseStateCta,
    ...affiliateRelAttributes,
  ];

  return {
    ok: errors.length === 0,
    errors,
    summary: {
      stalePricing,
      staleLaunchDate,
      travelAffiliates,
      klookPrimaryExclusions,
      robotsDisallows,
      agentsContract,
      scopedE2eAnchors,
      releaseStateCta,
      affiliateRelAttributes,
    },
  };
}

const isCli =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const targetRoot = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
  const result = runSeoAffiliateGuards(targetRoot);
  if (!result.ok) {
    console.error(`check-seo-affiliate-guards: failed (${result.errors.length} violation(s)):`);
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log("check-seo-affiliate-guards: ok");
  process.exit(0);
}
