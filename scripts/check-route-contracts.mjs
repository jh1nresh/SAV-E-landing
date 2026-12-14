#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TAIPEI_LINE_SLUGS } from "../lib/metro-lines-network.mjs";

const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".mjs", ".js", ".css", ".html"]);

const ASSET_REF_RE =
  /["'(\s](\/(?:assets|landing|trips|posts|metro\/images)\/[A-Za-z0-9._/-]+\.(?:webp|png|jpg|jpeg|svg|woff2|css|js|html|json))(?=["')?#\s])/g;

// Dynamic Next.js route handlers mounted under static-looking prefixes.
const DYNAMIC_ROUTE_ALLOWLIST = new Set(["/trips/library.json"]);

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

function walkCodeFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".next") {
      continue;
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkCodeFiles(full, acc);
    } else if (entry.isFile() && CODE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
      acc.push(full);
    }
  }
  return acc;
}

/**
 * Verify every static public asset path referenced in app/, lib/, public/landing/,
 * and public/trips/ exists on disk under public/.
 */
export function checkPublicAssetRefs(rootDir) {
  const root = resolve(rootDir);
  const files = [
    ...walkCodeFiles(join(root, "app")),
    ...walkCodeFiles(join(root, "lib")),
    ...walkCodeFiles(join(root, "public/landing")),
    ...walkCodeFiles(join(root, "public/trips")),
  ];

  const errors = [];
  let refsChecked = 0;

  for (const file of files) {
    const text = readFileSync(file, "utf8");
    const rel = toPosix(relative(root, file));
    ASSET_REF_RE.lastIndex = 0;
    let match;
    while ((match = ASSET_REF_RE.exec(text)) !== null) {
      const ref = match[1];
      if (ref.includes("${") || DYNAMIC_ROUTE_ALLOWLIST.has(ref)) continue;
      refsChecked += 1;
      const target = join(root, "public", ref);
      if (!existsSync(target)) {
        const line = lineNumberAt(text, match.index);
        errors.push(`${rel}:${line}: missing public asset ${ref} (expected public${ref})`);
      }
    }
  }

  return { ok: errors.length === 0, filesScanned: files.length, refsChecked, errors };
}

/**
 * Parse canonical public cacheable HTML paths from proxy.ts isPublicCacheableHtmlPath().
 * Returns representative concrete sample paths for each exact path and prefix rule.
 */
export function extractProxyCacheableSamples(proxySource) {
  const fnMatch = proxySource.match(
    /export\s+function\s+isPublicCacheableHtmlPath\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
  );
  if (!fnMatch) {
    return { ok: false, samples: [], error: "proxy.ts missing isPublicCacheableHtmlPath()" };
  }
  const body = fnMatch[1];
  const samples = new Set();

  for (const m of body.matchAll(/path\s*===\s*["'](\/[^"']*)["']/g)) {
    samples.add(m[1]);
  }
  for (const m of body.matchAll(/path\.startsWith\(\s*["'](\/[^"']*\/)["']\s*\)/g)) {
    samples.add(`${m[1]}sample-slug`);
  }
  const arrayMatches = body.matchAll(/\[([\s\S]*?)\]\.includes\(\s*path\s*\)/g);
  for (const arr of arrayMatches) {
    for (const item of arr[1].matchAll(/["'](\/[^"']*)["']/g)) {
      samples.add(item[1]);
    }
  }

  return { ok: true, samples: [...samples].sort(), error: null };
}

function matchesNextHeaderSource(sourcePattern, pathname) {
  if (sourcePattern === pathname) return true;
  if (sourcePattern.endsWith("/:path*")) {
    const prefix = sourcePattern.slice(0, -"/:path*".length);
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return true;
  }
  return false;
}

/**
 * Verify cache/Vary header parity across proxy.ts, next.config.ts, and vercel.json,
 * plus AASA application/json + nosniff parity across all configs and public/.well-known/.
 */
export function checkRouteHeaderParity(rootDir) {
  const root = resolve(rootDir);
  const errors = [];

  const proxyPath = join(root, "proxy.ts");
  const nextConfigPath = join(root, "next.config.ts");
  const vercelPath = join(root, "vercel.json");
  const aasaPath = join(root, "public/.well-known/apple-app-site-association");

  for (const [label, p] of [
    ["proxy.ts", proxyPath],
    ["next.config.ts", nextConfigPath],
    ["vercel.json", vercelPath],
    ["public/.well-known/apple-app-site-association", aasaPath],
  ]) {
    if (!existsSync(p)) {
      errors.push(`missing required route contract file: ${label}`);
    }
  }
  if (errors.length > 0) {
    return { ok: false, checkedRoutes: 0, errors };
  }

  const proxySrc = readFileSync(proxyPath, "utf8");
  const nextConfigSrc = readFileSync(nextConfigPath, "utf8");
  let vercelConfig;
  try {
    vercelConfig = JSON.parse(readFileSync(vercelPath, "utf8"));
  } catch (err) {
    return {
      ok: false,
      checkedRoutes: 0,
      errors: [`vercel.json is invalid JSON: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  // 1. Validate AASA JSON schema and Team/Bundle ID shape
  try {
    const aasa = JSON.parse(readFileSync(aasaPath, "utf8"));
    const appIDs = aasa?.applinks?.details?.[0]?.appIDs;
    const components = aasa?.applinks?.details?.[0]?.components;
    const clipApps = aasa?.appclips?.apps;
    if (!Array.isArray(appIDs) || appIDs.length === 0) {
      errors.push("public/.well-known/apple-app-site-association: missing applinks.details[0].appIDs");
    } else {
      for (const id of appIDs) {
        if (typeof id !== "string" || !/^[A-Z0-9]{10}\.[A-Za-z0-9.-]+$/.test(id)) {
          errors.push(`public/.well-known/apple-app-site-association: malformed appID ${JSON.stringify(id)}`);
        }
      }
    }
    if (!Array.isArray(components) || components.length === 0) {
      errors.push("public/.well-known/apple-app-site-association: missing applinks.details[0].components");
    }
    if (!Array.isArray(clipApps) || clipApps.length === 0) {
      errors.push("public/.well-known/apple-app-site-association: missing appclips.apps");
    }
  } catch (err) {
    errors.push(
      `public/.well-known/apple-app-site-association is invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  // 2. Verify AASA Content-Type & X-Content-Type-Options in vercel.json and next.config.ts
  const headersBlock = nextConfigSrc.match(/async\s+headers\s*\(\)\s*\{([\s\S]*?)\n  \},?/)?.[1] ?? "";
  if (!headersBlock) {
    errors.push("next.config.ts: missing async headers() block");
  } else {
    const aasaNextBlock = headersBlock.match(
      /source:\s*["']\/\.well-known\/apple-app-site-association["'][\s\S]*?\]/,
    )?.[0];
    if (
      !aasaNextBlock ||
      !/key:\s*["']Content-Type["']\s*,\s*value:\s*["']application\/json["']/.test(aasaNextBlock) ||
      !/key:\s*["']X-Content-Type-Options["']\s*,\s*value:\s*["']nosniff["']/.test(aasaNextBlock)
    ) {
      errors.push(
        "next.config.ts: /.well-known/apple-app-site-association must set Content-Type: application/json and X-Content-Type-Options: nosniff",
      );
    }
  }

  const vercelHeaders = Array.isArray(vercelConfig.headers) ? vercelConfig.headers : [];
  const aasaVercelRule = vercelHeaders.find(
    (rule) => rule?.source === "/.well-known/apple-app-site-association",
  );
  if (
    !aasaVercelRule ||
    !Array.isArray(aasaVercelRule.headers) ||
    !aasaVercelRule.headers.some((h) => h.key === "Content-Type" && h.value === "application/json") ||
    !aasaVercelRule.headers.some((h) => h.key === "X-Content-Type-Options" && h.value === "nosniff")
  ) {
    errors.push(
      "vercel.json: /.well-known/apple-app-site-association must set Content-Type: application/json and X-Content-Type-Options: nosniff",
    );
  }

  // 3. Cross-check every non-root public cacheable HTML route from proxy.ts against next.config.ts & vercel.json
  const extracted = extractProxyCacheableSamples(proxySrc);
  if (!extracted.ok) {
    errors.push(extracted.error);
    return { ok: false, checkedRoutes: 0, errors };
  }

  const nextPublicSources = [];
  for (const m of headersBlock.matchAll(
    /source:\s*["']([^"']+)["']\s*,\s*headers:\s*publicHtmlHeaders/g,
  )) {
    nextPublicSources.push(m[1]);
  }

  const vercelVaryRules = vercelHeaders
    .filter(
      (rule) =>
        typeof rule?.source === "string" &&
        Array.isArray(rule.headers) &&
        rule.headers.some((h) => h.key === "Vary" && /\bAccept\b/.test(String(h.value ?? ""))),
    )
    .map((rule) => new RegExp(`^${rule.source}$`));

  const nonRootSamples = extracted.samples.filter((p) => p !== "/");
  for (const sample of nonRootSamples) {
    if (!nextPublicSources.some((src) => matchesNextHeaderSource(src, sample))) {
      errors.push(
        `route cache parity drift: ${sample} is cacheable in proxy.ts but missing publicHtmlHeaders in next.config.ts`,
      );
    }
    if (!vercelVaryRules.some((re) => re.test(sample))) {
      errors.push(
        `route Vary parity drift: ${sample} is cacheable in proxy.ts but missing Vary: Accept rule in vercel.json`,
      );
    }
  }

  return { ok: errors.length === 0, checkedRoutes: nonRootSamples.length, errors };
}

const TRAVEL_INTERNAL_LINK_RE =
  /(?:https:\/\/savvy\.jeezlabs\.io|"|\()(\/(?:en\/metro\/lines|en\/metro|metro|en\/travel|zh-tw\/travel)\/[a-z0-9-]+)(?=["')#?\s])/g;

const TAIPEI_LINE_HUB_SLUGS = new Set(TAIPEI_LINE_SLUGS);

/**
 * Verify every internal /metro/*, /en/metro/*, /en/metro/lines/*, /en/travel/*, and /zh-tw/travel/*
 * link inside content/travel/*.json points to a real station, implemented MRT line hub route,
 * or published travel guide (and never links /zh-tw/travel/<slug> to an enOnly guide).
 */
export function checkContentInternalLinks(rootDir) {
  const root = resolve(rootDir);
  const travelDir = join(root, "content/travel");
  const metroPath = join(root, "app/metro/metro.public.json");
  const hasLineHubRoute = existsSync(join(root, "app/en/metro/lines/[line]/page.tsx"));
  if (!existsSync(travelDir)) {
    return { ok: true, filesScanned: 0, linksChecked: 0, errors: [] };
  }

  const stationSlugs = new Set();
  if (existsSync(metroPath)) {
    const metro = JSON.parse(readFileSync(metroPath, "utf8"));
    for (const st of [...(metro.foodStations ?? []), ...(metro.shanghaiFoodStations ?? [])]) {
      if (typeof st?.slug === "string") stationSlugs.add(st.slug);
    }
  }

  const travelFiles = readdirSync(travelDir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  const zhTravelSlugs = new Set();
  const enTravelSlugs = new Set();
  const parsedTexts = [];

  for (const file of travelFiles) {
    const full = join(travelDir, file);
    const text = readFileSync(full, "utf8");
    const slug = file.replace(/\.json$/, "");
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (!parsed?.enOnly) zhTravelSlugs.add(slug);
    if (parsed?.en) enTravelSlugs.add(slug);
    parsedTexts.push({ file, text });
  }

  const errors = [];
  let linksChecked = 0;

  for (const { file, text } of parsedTexts) {
    const rel = `content/travel/${file}`;
    TRAVEL_INTERNAL_LINK_RE.lastIndex = 0;
    let match;
    while ((match = TRAVEL_INTERNAL_LINK_RE.exec(text)) !== null) {
      const target = match[1];
      linksChecked += 1;
      const line = lineNumberAt(text, match.index);
      if (target.startsWith("/en/metro/lines/")) {
        const lineSlug = target.slice("/en/metro/lines/".length);
        if (!hasLineHubRoute || !TAIPEI_LINE_HUB_SLUGS.has(lineSlug)) {
          errors.push(`${rel}:${line}: dangling MRT line hub link ${target}`);
        }
      } else if (target.startsWith("/en/metro/") || target.startsWith("/metro/")) {
        const stSlug = target.split("/").pop();
        if (stationSlugs.size > 0 && !stationSlugs.has(stSlug)) {
          errors.push(`${rel}:${line}: dangling metro station link ${target}`);
        }
      } else if (target.startsWith("/en/travel/")) {
        const tSlug = target.slice("/en/travel/".length);
        if (!enTravelSlugs.has(tSlug)) {
          errors.push(`${rel}:${line}: dangling English travel guide link ${target}`);
        }
      } else if (target.startsWith("/zh-tw/travel/")) {
        const tSlug = target.slice("/zh-tw/travel/".length);
        if (!zhTravelSlugs.has(tSlug)) {
          errors.push(`${rel}:${line}: dangling zh-tw travel guide link ${target}`);
        }
      }
    }
  }

  return { ok: errors.length === 0, filesScanned: travelFiles.length, linksChecked, errors };
}

export function runRouteContractChecks(rootDir) {
  const assets = checkPublicAssetRefs(rootDir);
  const parity = checkRouteHeaderParity(rootDir);
  const contentLinks = checkContentInternalLinks(rootDir);
  const errors = [...assets.errors, ...parity.errors, ...contentLinks.errors];
  return {
    ok: errors.length === 0,
    filesScanned: assets.filesScanned,
    refsChecked: assets.refsChecked,
    checkedRoutes: parity.checkedRoutes,
    contentLinksChecked: contentLinks.linksChecked,
    errors,
  };
}

const isCli =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const targetRoot = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
  const result = runRouteContractChecks(targetRoot);
  if (!result.ok) {
    for (const err of result.errors) {
      console.error(err);
    }
    process.exit(1);
  }
  console.log(
    `check-route-contracts: ok (${result.refsChecked} asset refs across ${result.filesScanned} files, ${result.checkedRoutes} cacheable route contracts, ${result.contentLinksChecked} internal content links)`,
  );
  // Stop before any statement appended after this call can run.
  process.exit(0);
}
