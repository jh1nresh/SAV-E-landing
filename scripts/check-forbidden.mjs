#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hasUnapprovedVendorMention } from "./public-guide-copy.mjs";

const FORBIDDEN = ["本機互動原型", "10/25 預定", "INTERNAL_NOTE_MUST_NOT_SHIP", "#example"];
const GOOGLE_HOSTS = ["googleapis", "gstatic", "maps.google", "maps.googleapis"];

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
  ".sst",
]);

const BUILT_TEXT_EXTENSIONS = new Set([".html", ".js", ".json", ".rsc", ".txt", ".css"]);

const GOOGLE_VERIFY_FILE_RE = /[\\/]public[\\/]google[a-f0-9]+\.html$/i;
const GOOGLE_QUICK_RE = /google/i;
const SOCIAL_PACK_DATA_RE =
  /(?:^|\/)(?:social-places(?:-summary)?\.public\.json|public\/assets\/explore\/[^/]+\.json)$/;

// Deterministic secret-token detectors (avoid false positives on env var names or test fixtures).
const SECRET_PATTERNS = [
  {
    label: "Resend API token (re_...)",
    re: /(?<![A-Za-z0-9_])re_[A-Za-z0-9]{20,}\b/,
  },
  {
    label: "PEM private key header",
    re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  },
  {
    label: "Hardcoded SUPABASE_SERVICE_ROLE_KEY JWT",
    re: /\bSUPABASE_SERVICE_ROLE_KEY\s*[:=]\s*["']?eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  },
  {
    label: "Hardcoded RESEND_API_KEY token",
    re: /\bRESEND_API_KEY\s*[:=]\s*["']?re_[A-Za-z0-9]{10,}/,
  },
  {
    label: "GitHub personal access token",
    re: /(?<![A-Za-z0-9_])(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b/,
  },
  {
    label: "AWS Access Key ID",
    re: /(?<![A-Za-z0-9_])AKIA[0-9A-Z]{16}\b/,
  },
  {
    label: "LLM API secret key (sk-ant-/sk-proj-)",
    re: /(?<![A-Za-z0-9_])sk-(?:ant|proj)-[A-Za-z0-9_-]{20,}\b/,
  },
];

const LARGE_FILE_THRESHOLD = 128 * 1024;
// Minimal precheck needles: "oogle"/"OOGLE" already cover google/Google/GOOGLE/googleapis/maps.google.
const PRECHECK_BUFFERS = [
  ...FORBIDDEN,
  "gstatic",
  "oogle",
  "OOGLE",
  "PRIVATE KEY-----",
  "SUPABASE_SERVICE_ROLE_KEY",
  "RESEND_API_KEY",
  "ghp_",
  "github_pat_",
  "AKIA",
  "sk-ant-",
  "sk-proj-",
  "dangerouslySetInnerHTML",
].map((s) => Buffer.from(s, "utf8"));
const ELEPHANT_BUF = Buffer.from("小象", "utf8");
const NOTES_DOUBLE_BUF = Buffer.from(`"${"not" + "es"}"`, "utf8");
const NOTES_SINGLE_BUF = Buffer.from(`'${"not" + "es"}'`, "utf8");
const RE_PREFIX_BUF = Buffer.from("re_", "utf8");

function bufferHasResendTokenCandidate(buf) {
  let pos = 0;
  while ((pos = buf.indexOf(RE_PREFIX_BUF, pos)) !== -1) {
    const prev = pos > 0 ? buf[pos - 1] : 0;
    const isWordPrev =
      (prev >= 48 && prev <= 57) ||
      (prev >= 65 && prev <= 90) ||
      (prev >= 97 && prev <= 122) ||
      prev === 95;
    if (!isWordPrev) {
      let len = 0;
      for (let i = pos + 3; i < buf.length && len < 20; i += 1) {
        const c = buf[i];
        if (
          (c >= 48 && c <= 57) ||
          (c >= 65 && c <= 90) ||
          (c >= 97 && c <= 122)
        ) {
          len += 1;
        } else {
          break;
        }
      }
      if (len >= 20) return true;
    }
    pos += 3;
  }
  return false;
}

function bufferNeedsUtf8Scan(buf, { checkElephant = false, checkNotes = false } = {}) {
  for (const needle of PRECHECK_BUFFERS) {
    if (buf.includes(needle)) return true;
  }
  if (checkElephant && buf.includes(ELEPHANT_BUF)) return true;
  if (checkNotes && (buf.includes(NOTES_DOUBLE_BUF) || buf.includes(NOTES_SINGLE_BUF))) {
    return true;
  }
  return bufferHasResendTokenCandidate(buf);
}

function readTextIfNeeded(file, options) {
  let buf;
  try {
    buf = readFileSync(file);
  } catch {
    return null;
  }
  if (buf.length >= LARGE_FILE_THRESHOLD && !bufferNeedsUtf8Scan(buf, options)) {
    return null;
  }
  return buf.toString("utf8");
}

function walk(dir, { skipCache = false, onlyExtensions = null } = {}, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const name = entry.name;
    if (name === "node_modules" || name === ".git") continue;
    if (skipCache && name === "cache") continue;
    const p = join(dir, name);
    if (entry.isDirectory()) {
      walk(p, { skipCache: false, onlyExtensions }, acc);
    } else if (entry.isFile()) {
      const ext = extname(name).toLowerCase();
      if (BINARY_EXTENSIONS.has(ext)) continue;
      if (onlyExtensions && !onlyExtensions.has(ext)) continue;
      acc.push(p);
    }
  }
  return acc;
}

export function findSecretLeaks(text) {
  const hits = [];
  for (const { label, re } of SECRET_PATTERNS) {
    if (re.test(text)) hits.push(label);
  }
  return hits;
}

function stripJsCommentsPreservingStrings(text) {
  let out = "";
  let quote = "";
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = i + 1 < text.length ? text[i + 1] : "";

    if (inLineComment) {
      if (ch === "\n") {
        inLineComment = false;
        out += "\n";
      } else {
        out += " ";
      }
      continue;
    }

    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        out += "  ";
        i += 1;
      } else {
        out += ch === "\n" ? "\n" : " ";
      }
      continue;
    }

    if (quote) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === quote) {
        quote = "";
      }
      continue;
    }

    if (ch === "/" && next === "/") {
      inLineComment = true;
      out += "  ";
      i += 1;
    } else if (ch === "/" && next === "*") {
      inBlockComment = true;
      out += "  ";
      i += 1;
    } else {
      if (ch === '"' || ch === "'" || ch === "`") {
        quote = ch;
      }
      out += ch;
    }
  }

  return out;
}

function findBalancedDelimiter(text, openIdx, openCh, closeCh) {
  let depth = 0;
  let quote = "";
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = openIdx; i < text.length; i += 1) {
    const ch = text[i];
    const next = i + 1 < text.length ? text[i + 1] : "";
    if (inLineComment) {
      if (ch === "\n") inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === quote) {
        quote = "";
      }
      continue;
    }
    if (ch === "/" && next === "/") {
      inLineComment = true;
      i += 1;
    } else if (ch === "/" && next === "*") {
      inBlockComment = true;
      i += 1;
    } else if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if (ch === openCh) {
      depth += 1;
    } else if (ch === closeCh) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function isApprovedSafeHtmlExpr(expr) {
  const trimmed = expr.replace(/,\s*$/, "").trim();
  if (/^[A-Z][A-Z0-9_]*_SCRIPT$/.test(trimmed)) return true;
  if (/^`[^`$]*`$/.test(trimmed) || /^"[^"]*"$/.test(trimmed) || /^'[^']*'$/.test(trimmed)) {
    return true;
  }
  const fnMatch = /^(?:safeJsonLd|serializeGuideSchema)\s*\(/.exec(trimmed);
  if (fnMatch) {
    const openParen = fnMatch[0].length - 1;
    const closeParen = findBalancedDelimiter(trimmed, openParen, "(", ")");
    return closeParen === trimmed.length - 1;
  }
  return false;
}

/**
 * Enforce that every `dangerouslySetInnerHTML={{ __html: ... }}` in app/ or lib/
 * routes through an approved XSS-safe serializer (`safeJsonLd`, `serializeGuideSchema`),
 * an uppercase static `*_SCRIPT` constant, or a static literal with zero `${...}` interpolation.
 * Blocks raw `JSON.stringify(...)` (which allows `</script>` breakout) and unescaped dynamic HTML.
 */
export function findUnsafeHtmlInjections(text) {
  if (!text.includes("dangerouslySetInnerHTML")) return [];
  const hits = [];
  const rx = /dangerouslySetInnerHTML\s*=\s*\{/g;
  let match;
  while ((match = rx.exec(text)) !== null) {
    const lineStart = text.lastIndexOf("\n", match.index) + 1;
    const prefixOnLine = text.slice(lineStart, match.index);
    if (/^\s*(?:\/\/|\*)/.test(prefixOnLine)) continue;
    const line = text.slice(0, match.index).split("\n").length;
    const outerOpen = match.index + match[0].length - 1;
    const outerClose = findBalancedDelimiter(text, outerOpen, "{", "}");
    if (outerClose === -1) {
      hits.push(`line ${line}: unparseable dangerouslySetInnerHTML expression`);
      continue;
    }
    const outerBody = stripJsCommentsPreservingStrings(
      text.slice(outerOpen + 1, outerClose),
    ).trim();
    const inner =
      outerBody.startsWith("{") && outerBody.endsWith("}")
        ? outerBody.slice(1, -1).trim()
        : outerBody;
    const htmlMatch = /^__html\s*:\s*([\s\S]+)$/.exec(inner);
    const expr = htmlMatch ? htmlMatch[1].trim() : inner;
    if (!isApprovedSafeHtmlExpr(expr)) {
      if (/\bJSON\.stringify\s*\(/.test(expr)) {
        hits.push(`line ${line}: raw JSON.stringify inside dangerouslySetInnerHTML (use safeJsonLd or serializeGuideSchema)`);
      } else {
        hits.push(`line ${line}: unapproved dangerouslySetInnerHTML expression (${expr.slice(0, 60)})`);
      }
    }
  }
  return hits;
}

export function runForbiddenChecks(rootDir) {
  const root = resolve(rootDir);
  const errors = [];

  const sourceFiles = [
    ...walk(join(root, "app")),
    ...walk(join(root, "lib")),
    ...walk(join(root, "public")),
    join(root, "README.md"),
    join(root, "data/guides.json"),
  ].filter(
    (f) => existsSync(f) && !f.endsWith("metro.public.json") && !f.includes("Iansui"),
  );

  const sourceHits = [];
  const hostHits = [];
  const vendorSourceHits = [];
  const elephantHits = [];
  const secretSourceHits = [];
  const unsafeHtmlHits = [];

  // Single-pass scan over all source text files (zero binary decoding, zero git subprocesses / ENOBUFS).
  let libSocialPackBuf = null;
  for (const file of sourceFiles) {
    const rel = relative(root, file).replace(/\\/g, "/");
    const checkElephant = rel !== "data/guides.json" && !SOCIAL_PACK_DATA_RE.test(rel);
    let buf;
    try {
      buf = readFileSync(file);
    } catch {
      continue;
    }
    if (rel === "lib/social-places.public.json") {
      libSocialPackBuf = buf;
    } else if (
      rel === "public/assets/social-places.public.json" &&
      libSocialPackBuf &&
      buf.equals(libSocialPackBuf)
    ) {
      continue;
    }
    if (buf.length >= LARGE_FILE_THRESHOLD && !bufferNeedsUtf8Scan(buf, { checkElephant })) {
      continue;
    }
    const text = buf.toString("utf8");

    for (const needle of FORBIDDEN) {
      if (text.includes(needle)) sourceHits.push(`${rel}: ${needle}`);
    }

    for (const host of GOOGLE_HOSTS) {
      if (text.includes(host)) hostHits.push(`${rel}: ${host}`);
    }

    if (
      !GOOGLE_VERIFY_FILE_RE.test(file) &&
      GOOGLE_QUICK_RE.test(text) &&
      hasUnapprovedVendorMention(text)
    ) {
      vendorSourceHits.push(rel);
    }

    // Skip generated social-places creator packs (which legitimately cite YouTuber "@elephantgogo" / "小象愛出門").
    if (checkElephant && text.includes("小象")) {
      elephantHits.push(rel);
    }

    const secrets = findSecretLeaks(text);
    for (const label of secrets) {
      secretSourceHits.push(`${rel}: ${label}`);
    }

    if (/\.(?:tsx?|jsx?|mjs)$/.test(rel) && (rel.startsWith("app/") || rel.startsWith("lib/"))) {
      for (const hit of findUnsafeHtmlInjections(text)) {
        unsafeHtmlHits.push(`${rel}: ${hit}`);
      }
    }
  }

  // Secret-only scan over scripts/, .github/, content/, root config files, AGENTS.md, and DESIGN.md
  // (enforces the AGENTS.md "Never commit secrets/credentials" boundary across non-app files).
  const secretOnlyFiles = [
    ...walk(join(root, "scripts")),
    ...walk(join(root, ".github")),
    ...walk(join(root, "content")),
    join(root, "proxy.ts"),
    join(root, "next.config.ts"),
    join(root, "vercel.json"),
    join(root, "package.json"),
    join(root, "AGENTS.md"),
    join(root, "DESIGN.md"),
  ].filter((f) => existsSync(f));

  for (const file of secretOnlyFiles) {
    const text = readTextIfNeeded(file);
    if (text === null) continue;
    const rel = relative(root, file).replace(/\\/g, "/");
    for (const label of findSecretLeaks(text)) {
      secretSourceHits.push(`${rel}: ${label}`);
    }
  }

  if (sourceHits.length) {
    errors.push("forbidden strings in source:\n" + sourceHits.join("\n"));
  }
  if (hostHits.length) {
    errors.push("maps/font hosts in source:\n" + hostHits.join("\n"));
  }
  if (vendorSourceHits.length) {
    errors.push("vendor name in source:\n" + vendorSourceHits.join("\n"));
  }
  if (elephantHits.length) {
    errors.push("elephant copy still referenced:\n" + elephantHits.join("\n"));
  }
  if (secretSourceHits.length) {
    errors.push("potential secret leaked in source:\n" + secretSourceHits.join("\n"));
  }
  if (unsafeHtmlHits.length) {
    errors.push("unsafe dangerouslySetInnerHTML usage in source:\n" + unsafeHtmlHits.join("\n"));
  }

  // Single-pass scan over .next build output (explicitly skipping .next/cache).
  const nextDir = join(root, ".next");
  if (existsSync(nextDir)) {
    const built = walk(nextDir, {
      skipCache: true,
      onlyExtensions: BUILT_TEXT_EXTENSIONS,
    });

    const builtHits = [];
    const noteHits = [];
    const vendorBuilt = [];
    const secretBuilt = [];

    const privateKey = "not" + "es";
    const doubleQuotedKey = `"${privateKey}"`;
    const singleQuotedKey = `'${privateKey}'`;

    for (const file of built) {
      const text = readTextIfNeeded(file, { checkNotes: true });
      if (text === null) continue;

      const rel = relative(root, file).replace(/\\/g, "/");

      for (const needle of FORBIDDEN) {
        if (text.includes(needle)) builtHits.push(`${rel}: ${needle}`);
      }

      if (text.includes(doubleQuotedKey) || text.includes(singleQuotedKey)) {
        noteHits.push(rel);
      }

      const isPageBuilt =
        /\.(html|rsc)$/.test(rel) ||
        /\/app[_/]/.test(rel) ||
        /\/app\/metro\//.test(rel);
      if (isPageBuilt && GOOGLE_QUICK_RE.test(text) && hasUnapprovedVendorMention(text)) {
        vendorBuilt.push(rel);
      }

      const secrets = findSecretLeaks(text);
      for (const label of secrets) {
        secretBuilt.push(`${rel}: ${label}`);
      }
    }

    if (builtHits.length) {
      errors.push("forbidden strings in build output:\n" + builtHits.join("\n"));
    }
    if (noteHits.length) {
      errors.push("private field leaked into build output:\n" + noteHits.join("\n"));
    }
    if (vendorBuilt.length) {
      errors.push("vendor name leaked into page build output:\n" + vendorBuilt.join("\n"));
    }
    if (secretBuilt.length) {
      errors.push("potential secret leaked into build output:\n" + secretBuilt.join("\n"));
    }
  }

  return { ok: errors.length === 0, errors };
}

const isCli =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const targetRoot = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
  const result = runForbiddenChecks(targetRoot);
  if (!result.ok) {
    for (const err of result.errors) {
      console.error(err);
    }
    process.exit(1);
  }
  console.log("check-forbidden: ok");
  // Stop before any statement appended after this call can run.
  process.exit(0);
}
