#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TAIPEI_LINE_SLUGS } from "../lib/metro-lines-network.mjs";
import { EXPLORE_CITY_REGISTRY } from "../lib/explore-cities.mjs";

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

  for (const sample of extracted.samples) {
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

  return { ok: errors.length === 0, checkedRoutes: extracted.samples.length, errors };
}

function extractProxyCacheableMatcher(proxySource) {
  const fnMatch = proxySource.match(
    /export\s+function\s+isPublicCacheableHtmlPath\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
  );
  if (!fnMatch) return null;
  const body = fnMatch[1];
  const exact = new Set();
  const prefixes = [];

  for (const m of body.matchAll(/path\s*===\s*["'](\/[^"']*)["']/g)) {
    exact.add(m[1]);
  }
  for (const m of body.matchAll(/path\.startsWith\(\s*["'](\/[^"']*\/)["']\s*\)/g)) {
    prefixes.push(m[1]);
  }
  const arrayMatches = body.matchAll(/\[([\s\S]*?)\]\.includes\(\s*path\s*\)/g);
  for (const arr of arrayMatches) {
    for (const item of arr[1].matchAll(/["'](\/[^"']*)["']/g)) {
      exact.add(item[1]);
    }
  }

  return (pathname) => exact.has(pathname) || prefixes.some((p) => pathname.startsWith(p));
}

export const OPTION_A_REQUIRED_ROUTES = [
  "/",
  "/zh-cn",
  "/en",
  "/ja",
  "/ko",
  "/app",
  "/zh-cn/app",
  "/en/app",
  "/ja/app",
  "/ko/app",
];

function discoverStaticAppRoutes(appDir) {
  const routes = [];
  if (!existsSync(appDir)) return routes;

  const walk = (dir, segments) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".next") {
        continue;
      }
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        // Skip dynamic segments ([slug]), route groups, and API routes.
        if (entry.name.startsWith("[") || entry.name.startsWith("(") || entry.name === "api") {
          continue;
        }
        walk(full, [...segments, entry.name]);
      } else if (entry.isFile() && entry.name === "page.tsx") {
        routes.push(segments.length === 0 ? "/" : `/${segments.join("/")}`);
      }
    }
  };

  walk(appDir, []);
  return routes.sort();
}

/**
 * Verify every static App Router page under app/ (including all 10 Option A 5-locale
 * home & /app routes) is registered across proxy.ts, next.config.ts, and vercel.json.
 */
export function checkAppRouterCoverage(rootDir) {
  const root = resolve(rootDir);
  const errors = [];
  const appDir = join(root, "app");
  const proxyPath = join(root, "proxy.ts");
  const nextConfigPath = join(root, "next.config.ts");
  const vercelPath = join(root, "vercel.json");

  if (!existsSync(appDir) || !existsSync(proxyPath) || !existsSync(nextConfigPath) || !existsSync(vercelPath)) {
    return { ok: true, staticRoutesChecked: 0, errors };
  }

  const discovered = discoverStaticAppRoutes(appDir);
  const discoveredSet = new Set(discovered);

  for (const requiredRoute of OPTION_A_REQUIRED_ROUTES) {
    if (!discoveredSet.has(requiredRoute)) {
      const expectedFile = requiredRoute === "/" ? "app/page.tsx" : `app${requiredRoute}/page.tsx`;
      errors.push(`Option A route missing App Router page: ${requiredRoute} (expected ${expectedFile})`);
    }
  }

  const proxySrc = readFileSync(proxyPath, "utf8");
  const isCacheableInProxy = extractProxyCacheableMatcher(proxySrc);
  if (!isCacheableInProxy) {
    errors.push("proxy.ts missing isPublicCacheableHtmlPath()");
    return { ok: false, staticRoutesChecked: discovered.length, errors };
  }

  const nextConfigSrc = readFileSync(nextConfigPath, "utf8");
  const headersBlock = nextConfigSrc.match(/async\s+headers\s*\(\)\s*\{([\s\S]*?)\n  \},?/)?.[1] ?? "";
  const nextPublicSources = [];
  for (const m of headersBlock.matchAll(
    /source:\s*["']([^"']+)["']\s*,\s*headers:\s*publicHtmlHeaders/g,
  )) {
    nextPublicSources.push(m[1]);
  }

  let vercelConfig;
  try {
    vercelConfig = JSON.parse(readFileSync(vercelPath, "utf8"));
  } catch {
    return { ok: false, staticRoutesChecked: discovered.length, errors: ["vercel.json is invalid JSON"] };
  }
  const vercelHeaders = Array.isArray(vercelConfig.headers) ? vercelConfig.headers : [];
  const vercelVaryRules = vercelHeaders
    .filter(
      (rule) =>
        typeof rule?.source === "string" &&
        Array.isArray(rule.headers) &&
        rule.headers.some((h) => h.key === "Vary" && /\bAccept\b/.test(String(h.value ?? ""))),
    )
    .map((rule) => new RegExp(`^${rule.source}$`));

  for (const route of discovered) {
    if (!isCacheableInProxy(route)) {
      errors.push(
        `App Router coverage drift: ${route} has a page.tsx but is NOT matched by isPublicCacheableHtmlPath() in proxy.ts`,
      );
    }
    if (!nextPublicSources.some((src) => matchesNextHeaderSource(src, route))) {
      errors.push(
        `App Router coverage drift: ${route} has a page.tsx but is missing publicHtmlHeaders in next.config.ts`,
      );
    }
    if (!vercelVaryRules.some((re) => re.test(route))) {
      errors.push(
        `App Router coverage drift: ${route} has a page.tsx but is missing Vary: Accept rule in vercel.json`,
      );
    }
  }

  return { ok: errors.length === 0, staticRoutesChecked: discovered.length, errors };
}

const HOME_ENTRYPOINT_FILES = [
  "app/page.tsx",
  "app/zh-cn/page.tsx",
  "app/en/page.tsx",
  "app/ja/page.tsx",
  "app/ko/page.tsx",
  "app/threads/page.tsx",
];

const HOME_BANNED_IMPORT_RE =
  /(?:^|\/)(?:ExploreClient|ExplorePlannerPanel|TrustLensStage|ExploreHomeView|AppShowcasePage|LandingClient|InteractivePhotoMap|interactive-photo-map\.css|leaflet(?:\/.*)?|social-places\.public\.json|lib\/social-places|lib\/home-curated)(?:\.(?:ts|tsx|js|jsx|mjs|cjs))?$/;

// Interactive map chunks on the homepage must be lazy-loaded via next/dynamic after interaction,
// never statically imported into the initial SSR homepage graph.
const HOME_BANNED_STATIC_ONLY_RE = /(?:^|\/)AskSavvyMap(?:\.(?:ts|tsx|js|jsx|mjs|cjs))?$/;

const APP_ENTRYPOINT_FILES = [
  "app/app/page.tsx",
  "app/zh-cn/app/page.tsx",
  "app/en/app/page.tsx",
  "app/ja/app/page.tsx",
  "app/ko/app/page.tsx",
];

const APP_BANNED_ASK_SAVVY_IMPORT_RE =
  /(?:^|\/)(?:AskSavvy[A-Za-z0-9_-]*|ask-savvy-[A-Za-z0-9_-]*)(?:\.(?:ts|tsx|js|jsx|mjs|cjs|css))?$/;

function resolveLocalAppImport(fromFile, specifier) {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) return null;
  const base = resolve(fromFile, "..", specifier);
  for (const candidate of [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    `${base}.mjs`,
    `${base}.js`,
    join(base, "index.tsx"),
    join(base, "index.ts"),
  ]) {
    if (existsSync(candidate) && CODE_EXTENSIONS.has(extname(candidate).toLowerCase())) {
      return candidate;
    }
  }
  return null;
}

/**
 * Enforce Option A SSR Homepage bundle-isolation boundary:
 * Neither `/` nor any localized home root (`/zh-cn`, `/en`, `/ja`, `/ko`) nor any
 * app/ module transitively imported by them may import heavy interactive Explore
 * client modules (`ExploreClient`, `ExplorePlannerPanel`, `TrustLensStage`).
 */
export function checkHomepageBundleIsolation(rootDir) {
  const root = resolve(rootDir);
  const appRoot = join(root, "app");
  const errors = [];
  const visited = new Set();
  const queue = [];

  for (const rel of HOME_ENTRYPOINT_FILES) {
    const abs = join(root, rel);
    if (existsSync(abs)) {
      queue.push({ abs, chain: [rel] });
    }
  }

  const staticImportRe =
    /(?:^|\r?\n)[ \t]*import\s+(?:(type\b)[\s\S]*?from\s*|[\s\S]*?\bfrom\s*)?["']([^"']+)["']/g;
  const dynamicImportRe = /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g;

  while (queue.length > 0) {
    const { abs, chain } = queue.shift();
    if (visited.has(abs)) continue;
    visited.add(abs);

    const rel = toPosix(relative(root, abs));
    const src = readFileSync(abs, "utf8");

    staticImportRe.lastIndex = 0;
    let m;
    while ((m = staticImportRe.exec(src)) !== null) {
      const isTypeOnly = Boolean(m[1]);
      const specifier = m[2];
      if (isTypeOnly) continue;
      const line = lineNumberAt(src, m.index + (m[0].startsWith("\n") || m[0].startsWith("\r") ? 1 : 0));
      if (HOME_BANNED_IMPORT_RE.test(specifier) || HOME_BANNED_STATIC_ONLY_RE.test(specifier)) {
        errors.push(
          `${rel}:${line}: homepage SSR bundle boundary violation — must not statically import "${specifier}" (via ${chain.join(" -> ")})`,
        );
        continue;
      }
      const resolvedTarget = resolveLocalAppImport(abs, specifier);
      if (resolvedTarget && resolvedTarget.startsWith(appRoot + "/") && !visited.has(resolvedTarget)) {
        queue.push({ abs: resolvedTarget, chain: [...chain, toPosix(relative(root, resolvedTarget))] });
      }
    }

    dynamicImportRe.lastIndex = 0;
    while ((m = dynamicImportRe.exec(src)) !== null) {
      const specifier = m[1];
      const line = lineNumberAt(src, m.index);
      if (HOME_BANNED_IMPORT_RE.test(specifier)) {
        errors.push(
          `${rel}:${line}: homepage SSR bundle boundary violation — must not dynamically load "${specifier}" (via ${chain.join(" -> ")})`,
        );
      }
    }
  }

  return { ok: errors.length === 0, filesChecked: visited.size, errors };
}

/**
 * Enforce /app showcase isolation boundary:
 * Neither `/app` nor any localized `/<locale>/app` page nor any app/ module transitively
 * imported by them (statically or dynamically) may import Ask Savvy homepage components,
 * styles, or data/logic modules.
 */
export function checkAppShowcaseIsolation(rootDir) {
  const root = resolve(rootDir);
  const appRoot = join(root, "app");
  const errors = [];
  const visited = new Set();
  const queue = [];

  for (const rel of APP_ENTRYPOINT_FILES) {
    const abs = join(root, rel);
    if (existsSync(abs)) {
      queue.push({ abs, chain: [rel] });
    }
  }

  const staticImportRe =
    /(?:^|\r?\n)[ \t]*import\s+(?:(type\b)[\s\S]*?from\s*|[\s\S]*?\bfrom\s*)?["']([^"']+)["']/g;
  const dynamicImportRe = /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g;

  while (queue.length > 0) {
    const { abs, chain } = queue.shift();
    if (visited.has(abs)) continue;
    visited.add(abs);

    const rel = toPosix(relative(root, abs));
    const src = readFileSync(abs, "utf8");

    staticImportRe.lastIndex = 0;
    let m;
    while ((m = staticImportRe.exec(src)) !== null) {
      const specifier = m[2];
      const line = lineNumberAt(src, m.index + (m[0].startsWith("\n") || m[0].startsWith("\r") ? 1 : 0));
      if (APP_BANNED_ASK_SAVVY_IMPORT_RE.test(specifier)) {
        errors.push(
          `${rel}:${line}: /app showcase isolation violation — must not import Ask Savvy module "${specifier}" (via ${chain.join(" -> ")})`,
        );
        continue;
      }
      const resolvedTarget = resolveLocalAppImport(abs, specifier);
      if (resolvedTarget && resolvedTarget.startsWith(appRoot + "/") && !visited.has(resolvedTarget)) {
        queue.push({ abs: resolvedTarget, chain: [...chain, toPosix(relative(root, resolvedTarget))] });
      }
    }

    dynamicImportRe.lastIndex = 0;
    while ((m = dynamicImportRe.exec(src)) !== null) {
      const specifier = m[1];
      const line = lineNumberAt(src, m.index);
      if (APP_BANNED_ASK_SAVVY_IMPORT_RE.test(specifier)) {
        errors.push(
          `${rel}:${line}: /app showcase isolation violation — must not dynamically load Ask Savvy module "${specifier}" (via ${chain.join(" -> ")})`,
        );
        continue;
      }
      const resolvedTarget = resolveLocalAppImport(abs, specifier);
      if (resolvedTarget && resolvedTarget.startsWith(appRoot + "/") && !visited.has(resolvedTarget)) {
        queue.push({ abs: resolvedTarget, chain: [...chain, toPosix(relative(root, resolvedTarget))] });
      }
    }
  }

  return { ok: errors.length === 0, filesChecked: visited.size, errors };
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

const REQUIRED_PLANNER_301_REDIRECTS = [
  { source: "/planner", destination: "/explore?tab=planner" },
  { source: "/planner/", destination: "/explore?tab=planner" },
  { source: "/planner.md", destination: "/explore.md" },
  { source: "/trips/index.html", destination: "/explore?tab=planner" },
];

function escapeRe(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Verify retired standalone /planner workspace is removed and permanently 301-redirected
 * into /explore?tab=planner (before /:path+/), with zero stale standalone headers.
 */
export function checkRetiredPlannerContracts(rootDir) {
  const root = resolve(rootDir);
  const errors = [];

  for (const retired of ["app/planner/route.ts", "public/trips/index.html"]) {
    if (existsSync(join(root, retired))) {
      errors.push(`${retired}: retired /planner file must not exist`);
    }
  }

  const nextConfigPath = join(root, "next.config.ts");
  if (existsSync(nextConfigPath)) {
    const src = readFileSync(nextConfigPath, "utf8");
    const slashRuleMatch = /\{\s*source:\s*["']\/:path\+\/["'][^}]*\}/.exec(src);
    const slashRuleIdx = slashRuleMatch ? slashRuleMatch.index : Number.POSITIVE_INFINITY;
    for (const { source, destination } of REQUIRED_PLANNER_301_REDIRECTS) {
      const ruleRe = new RegExp(
        `\\{\\s*source:\\s*["']${escapeRe(source)}["']\\s*,\\s*destination:\\s*["']${escapeRe(destination)}["']\\s*,\\s*statusCode:\\s*301\\s*\\}`,
      );
      const match = ruleRe.exec(src);
      if (!match) {
        errors.push(
          `next.config.ts: missing strict 301 redirect { source: "${source}", destination: "${destination}", statusCode: 301 }`,
        );
      } else if (match.index > slashRuleIdx) {
        errors.push(
          `next.config.ts: 301 redirect for "${source}" must appear before "/:path+/" to prevent 308->301 double redirects`,
        );
      }
    }
    if (/source:\s*["']\/planner["']\s*,\s*headers:\s*publicHtmlHeaders/.test(src)) {
      errors.push('next.config.ts: retired "/planner" must not stay in publicHtmlHeaders');
    }
  }

  const proxyPath = join(root, "proxy.ts");
  if (existsSync(proxyPath)) {
    const proxySrc = readFileSync(proxyPath, "utf8");
    const extracted = extractProxyCacheableSamples(proxySrc);
    if (extracted.ok && extracted.samples.includes("/planner")) {
      errors.push('proxy.ts: retired "/planner" must not stay in isPublicCacheableHtmlPath()');
    }
  }

  return { ok: errors.length === 0, errors };
}

const PLANNER_LINK_SCAN_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".mjs",
  ".js",
  ".json",
  ".html",
  ".css",
  ".md",
]);

const RETIRED_PLANNER_HREF_RE =
  /(?:https:\/\/savvy\.jeezlabs\.io|["'`(])(\/planner(?:\.md)?(?:[/?#][^"'`)\s]*)?)(?=["'`)\s])/g;

function walkFilesByExt(dir, exts, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".next") {
      continue;
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFilesByExt(full, exts, acc);
    } else if (entry.isFile() && exts.has(extname(entry.name).toLowerCase())) {
      acc.push(full);
    }
  }
  return acc;
}

function isAllowedPlannerFallbackLine(relPath, lineText) {
  if (relPath === "lib/markdown.ts" && /path\s*===\s*["']\/planner["']/.test(lineText)) {
    return true;
  }
  if (
    relPath === "lib/app-store-attribution.mjs" &&
    /startsWith\(\s*["']\/planner["']\s*\)/.test(lineText)
  ) {
    return true;
  }
  return false;
}

/**
 * Enforce zero stray /planner hrefs or URLs across app/, lib/, content/, and public/landing/,
 * allowlisting only explicit legacy fallback handlers.
 */
export function checkRetiredPlannerLinks(rootDir) {
  const root = resolve(rootDir);
  const files = [
    ...walkFilesByExt(join(root, "app"), PLANNER_LINK_SCAN_EXTENSIONS),
    ...walkFilesByExt(join(root, "lib"), PLANNER_LINK_SCAN_EXTENSIONS),
    ...walkFilesByExt(join(root, "content"), PLANNER_LINK_SCAN_EXTENSIONS),
    ...walkFilesByExt(join(root, "public/landing"), PLANNER_LINK_SCAN_EXTENSIONS),
  ];

  const errors = [];
  for (const file of files) {
    const rel = toPosix(relative(root, file));
    if (rel.endsWith(".public.json")) continue;
    const text = readFileSync(file, "utf8");
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const lineText = lines[i];
      if (!lineText.includes("/planner")) continue;
      if (isAllowedPlannerFallbackLine(rel, lineText)) continue;
      RETIRED_PLANNER_HREF_RE.lastIndex = 0;
      let match;
      while ((match = RETIRED_PLANNER_HREF_RE.exec(lineText)) !== null) {
        errors.push(
          `${rel}:${i + 1}: stray retired /planner link ${match[1]} (use /explore?tab=planner or /explore.md)`,
        );
      }
    }
  }

  return { ok: errors.length === 0, filesScanned: files.length, errors };
}

const EXPLORE_CITY_SLUGS = new Set(EXPLORE_CITY_REGISTRY.map((c) => c.id));

/**
 * Verify all PLANNER_SEED_PLACES[*].guideUrl targets and every POCKET_CITY_SCENES index.html
 * (plus still.png for POCKET_CITY_STILLS) in app/explore/planner-data.ts resolve cleanly on disk.
 */
export function checkPlannerDataContracts(rootDir) {
  const root = resolve(rootDir);
  const plannerDataPath = join(root, "app/explore/planner-data.ts");
  if (!existsSync(plannerDataPath)) {
    return { ok: true, guidesChecked: 0, scenesChecked: 0, errors: [] };
  }

  const src = readFileSync(plannerDataPath, "utf8");
  const errors = [];
  let scenesChecked = 0;
  let guidesChecked = 0;

  // 1. Pocket City scene HTML files (POCKET_CITY_SCENES)
  const scenesBlock = src.match(/const\s+POCKET_CITY_SCENES[\s\S]*?new\s+Map\(\[([\s\S]*?)\]\);/)?.[1] ?? "";
  const scenes = new Set();
  for (const m of scenesBlock.matchAll(/\[\s*["'][^"']+["']\s*,\s*["']([^"']+)["']\s*\]/g)) {
    scenes.add(m[1]);
  }
  for (const scene of [...scenes].sort()) {
    scenesChecked += 1;
    const htmlRel = `public/trips/pocket-city/${scene}/index.html`;
    if (!existsSync(join(root, htmlRel))) {
      errors.push(`app/explore/planner-data.ts: missing Pocket City scene HTML ${htmlRel}`);
    }
  }

  // 2. Pocket City still preview PNGs (POCKET_CITY_STILLS)
  const stillsBlock = src.match(/const\s+POCKET_CITY_STILLS\s*=\s*new\s+Set\(\[([\s\S]*?)\]\);/)?.[1] ?? "";
  for (const m of stillsBlock.matchAll(/["']([^"']+)["']/g)) {
    const scene = m[1];
    const stillRel = `public/trips/pocket-city/${scene}/still.png`;
    if (!existsSync(join(root, stillRel))) {
      errors.push(`app/explore/planner-data.ts: missing Pocket City still image ${stillRel}`);
    }
  }

  // 3. Seed place guideUrl targets (PLANNER_SEED_PLACES)
  const metroPath = join(root, "app/metro/metro.public.json");
  const stationSlugs = new Set();
  if (existsSync(metroPath)) {
    const metro = JSON.parse(readFileSync(metroPath, "utf8"));
    for (const st of [...(metro.foodStations ?? []), ...(metro.shanghaiFoodStations ?? [])]) {
      if (typeof st?.slug === "string") stationSlugs.add(st.slug);
    }
  }

  const guideUrlRe = /guideUrl:\s*["']([^"']+)["']/g;
  let gm;
  while ((gm = guideUrlRe.exec(src)) !== null) {
    const rawUrl = gm[1];
    const line = lineNumberAt(src, gm.index);
    const pathname = rawUrl.split(/[?#]/)[0];
    guidesChecked += 1;

    if (pathname === "/planner" || pathname.startsWith("/planner/")) {
      errors.push(`app/explore/planner-data.ts:${line}: retired /planner guideUrl ${rawUrl}`);
    } else if (pathname.startsWith("/zh-tw/travel/")) {
      const slug = pathname.slice("/zh-tw/travel/".length);
      const travelFile = join(root, `content/travel/${slug}.json`);
      if (!existsSync(travelFile)) {
        errors.push(`app/explore/planner-data.ts:${line}: missing zh-tw travel guide for ${rawUrl}`);
      } else {
        try {
          const parsed = JSON.parse(readFileSync(travelFile, "utf8"));
          if (parsed?.enOnly) {
            errors.push(`app/explore/planner-data.ts:${line}: zh-tw guideUrl points to enOnly guide ${rawUrl}`);
          }
        } catch {
          errors.push(`app/explore/planner-data.ts:${line}: invalid JSON in content/travel/${slug}.json`);
        }
      }
    } else if (pathname.startsWith("/en/travel/")) {
      const slug = pathname.slice("/en/travel/".length);
      const travelFile = join(root, `content/travel/${slug}.json`);
      if (!existsSync(travelFile)) {
        errors.push(`app/explore/planner-data.ts:${line}: missing en travel guide for ${rawUrl}`);
      } else {
        try {
          const parsed = JSON.parse(readFileSync(travelFile, "utf8"));
          if (!parsed?.en) {
            errors.push(`app/explore/planner-data.ts:${line}: en guideUrl missing en content in ${slug}.json`);
          }
        } catch {
          errors.push(`app/explore/planner-data.ts:${line}: invalid JSON in content/travel/${slug}.json`);
        }
      }
    } else if (pathname.startsWith("/metro/") || pathname.startsWith("/en/metro/")) {
      const slug = pathname.split("/").pop();
      if (stationSlugs.size > 0 && !stationSlugs.has(slug)) {
        errors.push(`app/explore/planner-data.ts:${line}: unknown metro station slug in guideUrl ${rawUrl}`);
      }
    } else if (pathname.startsWith("/explore/")) {
      const citySlug = pathname.slice("/explore/".length);
      if (!EXPLORE_CITY_SLUGS.has(citySlug)) {
        errors.push(`app/explore/planner-data.ts:${line}: unknown explore city slug in guideUrl ${rawUrl}`);
      }
    } else if (pathname.startsWith("/trips/")) {
      if (!existsSync(join(root, "public", pathname))) {
        errors.push(`app/explore/planner-data.ts:${line}: missing static asset for guideUrl ${rawUrl}`);
      }
    } else {
      errors.push(`app/explore/planner-data.ts:${line}: unrecognized planner guideUrl target ${rawUrl}`);
    }
  }

  return { ok: errors.length === 0, guidesChecked, scenesChecked, errors };
}

const REQUIRED_SPLIT_SITEMAP_PATHS = [
  "/sitemap-index.xml",
  "/sitemap-core.xml",
  "/sitemap-travel.xml",
  "/sitemap-metro.xml",
  "/sitemap-posts.xml",
  "/sitemap-places.xml",
];

/**
 * Verify every split sitemap route handler exists under app/ and is allowlisted in proxy.ts
 * PUBLIC_STATIC_PATHS so XML crawlers bypass HTML/Markdown negotiation cleanly.
 */
export function checkSplitSitemapContracts(rootDir) {
  const root = resolve(rootDir);
  const errors = [];
  const proxyPath = join(root, "proxy.ts");
  const proxySrc = existsSync(proxyPath) ? readFileSync(proxyPath, "utf8") : "";

  for (const sitemapPath of REQUIRED_SPLIT_SITEMAP_PATHS) {
    const routeFile = join(root, "app", sitemapPath.slice(1), "route.ts");
    if (!existsSync(routeFile)) {
      errors.push(`missing split sitemap route handler: app${sitemapPath}/route.ts`);
    }
    if (proxySrc && !proxySrc.includes(`"${sitemapPath}"`) && !proxySrc.includes(`'${sitemapPath}'`)) {
      errors.push(`proxy.ts PUBLIC_STATIC_PATHS missing ${sitemapPath}`);
    }
  }

  return { ok: errors.length === 0, sitemapsChecked: REQUIRED_SPLIT_SITEMAP_PATHS.length, errors };
}

export function runRouteContractChecks(rootDir) {
  const assets = checkPublicAssetRefs(rootDir);
  const parity = checkRouteHeaderParity(rootDir);
  const appCoverage = checkAppRouterCoverage(rootDir);
  const homeIsolation = checkHomepageBundleIsolation(rootDir);
  const appIsolation = checkAppShowcaseIsolation(rootDir);
  const contentLinks = checkContentInternalLinks(rootDir);
  const plannerRetirement = checkRetiredPlannerContracts(rootDir);
  const plannerLinks = checkRetiredPlannerLinks(rootDir);
  const plannerData = checkPlannerDataContracts(rootDir);
  const splitSitemaps = checkSplitSitemapContracts(rootDir);
  const errors = [
    ...assets.errors,
    ...parity.errors,
    ...appCoverage.errors,
    ...homeIsolation.errors,
    ...appIsolation.errors,
    ...contentLinks.errors,
    ...plannerRetirement.errors,
    ...plannerLinks.errors,
    ...plannerData.errors,
    ...splitSitemaps.errors,
  ];
  return {
    ok: errors.length === 0,
    filesScanned: assets.filesScanned,
    refsChecked: assets.refsChecked,
    checkedRoutes: parity.checkedRoutes,
    staticRoutesChecked: appCoverage.staticRoutesChecked,
    homeBoundaryFilesChecked: homeIsolation.filesChecked,
    appBoundaryFilesChecked: appIsolation.filesChecked,
    contentLinksChecked: contentLinks.linksChecked,
    plannerGuidesChecked: plannerData.guidesChecked,
    plannerScenesChecked: plannerData.scenesChecked,
    sitemapsChecked: splitSitemaps.sitemapsChecked,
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
    `check-route-contracts: ok (${result.refsChecked} asset refs across ${result.filesScanned} files, ${result.checkedRoutes} cacheable route contracts, ${result.staticRoutesChecked} static App Router pages, ${result.homeBoundaryFilesChecked} home bundle-boundary files, ${result.appBoundaryFilesChecked} app isolation files, ${result.contentLinksChecked} internal content links, ${result.plannerGuidesChecked} planner guides, ${result.plannerScenesChecked} pocket-city scenes)`,
  );
  // Stop before any statement appended after this call can run.
  process.exit(0);
}
