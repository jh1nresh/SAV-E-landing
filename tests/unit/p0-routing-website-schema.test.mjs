import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGIN = "https://savvy.jeezlabs.io";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
    }
    if (specifier === "next/navigation") {
      return nextResolve("next/navigation.js", context);
    }
    if (specifier === "next/dynamic") {
      return nextResolve("next/dynamic.js", context);
    }
    if (specifier.endsWith(".css")) {
      return {
        url: "data:text/javascript,export default {};",
        shortCircuit: true,
      };
    }
    let base = null;
    if (specifier.startsWith("@/")) {
      base = resolve(repoRoot, specifier.slice(2));
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (base && !existsSync(base)) {
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        if (existsSync(base + ext)) {
          return { url: pathToFileURL(base + ext).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith("file:") && url.endsWith(".json")) {
      return {
        format: "json",
        source: readFileSync(fileURLToPath(url), "utf8"),
        shortCircuit: true,
      };
    }
    if (url.startsWith("file:") && url.endsWith(".tsx")) {
      const ts = awaitTs();
      const raw = readFileSync(fileURLToPath(url), "utf8");
      const transpiled = ts.transpileModule(raw, {
        fileName: fileURLToPath(url),
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      });
      return {
        format: "module",
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const tsMod = await import("typescript");
function awaitTs() {
  return tsMod.default ?? tsMod;
}

const { NextRequest } = await import("next/server");
const siteMod = await import("../../app/site.ts");
const robotsMod = await import("../../app/robots.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const proxyMod = await import("../../proxy.ts");
const homeRoutingMod = await import("../../lib/home-routing.mjs");
const homeCuratedMod = await import("../../lib/home-curated.ts");
const exploreHomeMod = await import("../../app/components/ExploreHomeView.tsx");
const appShowcaseMod = await import("../../app/components/AppShowcasePage.tsx");

function makeReq(path, { method = "GET", accept = "text/html" } = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method,
    headers: accept ? { Accept: accept } : {},
  });
}

test("P0-1: discoveryHref targets canonical indexable /explore across all 5 locales without 404 or robots-disallowed query params", () => {
  const coreUrls = new Set(sitemapMod.getCoreSitemapEntries().map((e) => e.url));
  const allUrls = new Set(sitemapMod.default().map((e) => e.url));
  const disallowedQueryKeys = robotsMod.PARAMETER_DISALLOW_PATHS.map((p) =>
    p.replace(/^\/\*\?\*/, "").replace(/=$/, ""),
  );
  assert.ok(disallowedQueryKeys.includes("view"), "robots.ts PARAMETER_DISALLOW_PATHS must include view");

  for (const lang of siteMod.SITE_LANGS) {
    const href = siteMod.discoveryHref(lang);
    assert.equal(href, "/explore", `discoveryHref(${lang}) must target /explore`);
    assert.equal(href.includes("view=food"), false, `discoveryHref(${lang}) must never leak ?view=food`);

    const parsed = new URL(`${ORIGIN}${href}`);
    for (const qk of disallowedQueryKeys) {
      assert.equal(
        parsed.searchParams.has(qk),
        false,
        `discoveryHref(${lang}) must not emit robots-disallowed query key "${qk}"`,
      );
    }

    // Route file existence proof (never 404s to non-existent /en/explore, /ja/explore, etc.)
    const routeFile = join(repoRoot, "app", parsed.pathname.slice(1), "page.tsx");
    assert.equal(existsSync(routeFile), true, `missing App Router page for ${href}: ${routeFile}`);
    assert.equal(coreUrls.has(parsed.href), true, `${parsed.href} must exist in sitemap-core.xml`);
    assert.equal(allUrls.has(parsed.href), true, `${parsed.href} must exist in sitemap.xml`);
  }
});

test("P0-1b: ExploreHomeView (/discover/<lang> via ?view=food) is noindex, follow, canonicalizes to /explore without ?view=food hreflang, while direct ?view=food rewrite still functions and robots.ts blocks /*?*view=", () => {
  for (const locale of siteMod.SITE_LANGS) {
    const meta = exploreHomeMod.getExploreHomeMetadata(locale);
    assert.deepEqual(
      meta.robots,
      { index: false, follow: true },
      `ExploreHomeView(${locale}) must set robots: { index: false, follow: true }`,
    );
    assert.equal(
      meta.alternates?.canonical,
      `${ORIGIN}/explore`,
      `ExploreHomeView(${locale}) canonical must point to ${ORIGIN}/explore`,
    );
    assert.equal(
      String(meta.alternates?.canonical).includes("view=food"),
      false,
      `ExploreHomeView(${locale}) canonical must never contain view=food`,
    );
    assert.equal(
      meta.alternates?.languages,
      undefined,
      `ExploreHomeView(${locale}) must not emit a ?view=food hreflang cluster`,
    );
    assert.equal(meta.openGraph?.url, `${ORIGIN}/explore`);

    const schema = exploreHomeMod.buildExploreHomeSchema(
      locale,
      homeCuratedMod.getCuratedHomeData(locale),
    );
    assert.equal(
      JSON.stringify(schema).includes("view=food"),
      false,
      `buildExploreHomeSchema(${locale}) must not emit ?view=food URLs`,
    );
  }

  // Direct visits to /?view=food and /<locale>?view=food continue rewriting functionally to /discover/<locale>
  for (const [entryPath, expectedLocale] of [
    ["/?view=food", "zh-Hant"],
    ["/zh-cn?view=food", "zh-Hans"],
    ["/en?view=food", "en"],
    ["/ja?view=food", "ja"],
    ["/ko?view=food", "ko"],
  ]) {
    const res = proxyMod.proxy(makeReq(entryPath));
    assert.equal(res.status, 200, `${entryPath} direct rewrite status`);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    const rewriteTarget = res.headers.get("x-middleware-rewrite") ?? "";
    assert.ok(
      rewriteTarget.includes(`/discover/${expectedLocale}`),
      `expected ${entryPath} to rewrite to /discover/${expectedLocale}, got ${rewriteTarget}`,
    );
  }

  // robots.ts disallows /*?*view= for wildcard and every explicit AI/search crawler
  const robotsConfig = robotsMod.default();
  assert.ok(robotsConfig.rules.length > 10);
  for (const rule of robotsConfig.rules) {
    assert.equal(rule.allow, "/");
    assert.ok(
      Array.isArray(rule.disallow) && rule.disallow.includes("/*?*view="),
      `robots.ts rule for ${rule.userAgent} must disallow /*?*view=`,
    );
  }
});

test("P0-2: /app and /<locale>/app deduplicate against / and /<locale> via noindex, follow + homepage canonical & exclusion from sitemap while preserving HTTP 200 route contracts", () => {
  const coreUrls = new Set(sitemapMod.getCoreSitemapEntries().map((e) => e.url));
  const allUrls = new Set(sitemapMod.default().map((e) => e.url));

  for (const locale of siteMod.SITE_LANGS) {
    const homePath = homeRoutingMod.homePathForLocale(locale);
    const appPath = appShowcaseMod.appCanonicalPath(locale);
    const expectedCanonical = `${ORIGIN}${homePath}`;

    // Homepage (home=true): indexable, self-canonical, full 5-locale + x-default hreflang
    const homeMeta = appShowcaseMod.getAppShowcaseMetadata(locale, true);
    assert.equal(homeMeta.robots, undefined, `Home (${homePath}) must remain indexable`);
    assert.equal(homeMeta.alternates?.canonical, expectedCanonical);
    assert.deepEqual(homeMeta.alternates?.languages, homeRoutingMod.HOME_HREFLANG);
    assert.equal(homeMeta.openGraph?.url, expectedCanonical);
    assert.equal(coreUrls.has(expectedCanonical), true, `Home ${expectedCanonical} must stay in sitemap-core.xml`);

    // /app duplicate (home=false): noindex, follow, canonicalized to localized homepage, excluded from sitemap
    const appMeta = appShowcaseMod.getAppShowcaseMetadata(locale, false);
    assert.deepEqual(
      appMeta.robots,
      { index: false, follow: true },
      `${appPath} must set robots: { index: false, follow: true }`,
    );
    assert.equal(
      appMeta.alternates?.canonical,
      expectedCanonical,
      `${appPath} canonical must consolidate onto ${expectedCanonical}`,
    );
    assert.equal(
      appMeta.alternates?.languages,
      undefined,
      `${appPath} must not emit competing /app hreflang links`,
    );
    assert.equal(appMeta.openGraph?.url, expectedCanonical);
    assert.equal(coreUrls.has(`${ORIGIN}${appPath}`), false, `${appPath} must be excluded from sitemap-core.xml`);
    assert.equal(allUrls.has(`${ORIGIN}${appPath}`), false, `${appPath} must be excluded from sitemap.xml`);

    // HTTP 200 route contract & cacheability preserved for QR/UTM/attribution traffic
    const appPageFile = join(repoRoot, "app", appPath.slice(1), "page.tsx");
    assert.equal(existsSync(appPageFile), true, `Option A route page must remain on disk: ${appPageFile}`);
    assert.equal(proxyMod.isPublicCacheableHtmlPath(appPath), true, `${appPath} must remain cacheable HTTP 200`);
  }
});

test("P0-3: Homepage JSON-LD emits valid @type WebSite (#website) with name 'Savvy' and zero dangling @id references", () => {
  for (const locale of siteMod.SITE_LANGS) {
    for (const isHome of [true, false]) {
      const schema = appShowcaseMod.buildAppShowcaseSchema(locale, isHome);
      const graph = schema["@graph"];
      assert.ok(Array.isArray(graph), "schema.@graph must be an array");

      const websiteNodes = graph.filter((node) => node["@type"] === "WebSite");
      assert.equal(websiteNodes.length, 1, `expected exactly 1 WebSite node (${locale}, home=${isHome})`);
      const website = websiteNodes[0];
      assert.equal(website["@id"], `${ORIGIN}/#website`);
      assert.equal(website.url, `${ORIGIN}/`);
      assert.equal(website.name, "Savvy");
      assert.deepEqual(website.alternateName, ["Savvy 美食地圖", "Savvy App"]);

      // Graph referential integrity: every { "@id": "..." } reference resolves inside the same @graph
      const definedIds = new Set(
        graph.map((node) => node["@id"]).filter((id) => typeof id === "string"),
      );
      const checkRefs = (value, pathLabel) => {
        if (!value || typeof value !== "object") return;
        if (Array.isArray(value)) {
          value.forEach((item, idx) => checkRefs(item, `${pathLabel}[${idx}]`));
          return;
        }
        const keys = Object.keys(value);
        if (keys.length === 1 && keys[0] === "@id" && typeof value["@id"] === "string") {
          assert.equal(
            definedIds.has(value["@id"]),
            true,
            `dangling JSON-LD @id reference ${value["@id"]} at ${pathLabel} (${locale}, home=${isHome})`,
          );
          return;
        }
        for (const [k, v] of Object.entries(value)) {
          if (k === "@id") continue;
          checkRefs(v, `${pathLabel}.${k}`);
        }
      };
      checkRefs(graph, "@graph");
    }
  }
});

test("P0-4: getFeaturedBofuGuideLinks footer labels updated from 2026 to 2027 across all 5 locales while keeping live sitemap hrefs", () => {
  const coreUrls = new Set(sitemapMod.getCoreSitemapEntries().map((e) => e.url));

  const expectedLabelsByLang = {
    "zh-Hant": ["2027 美食地圖 App 比較", "2027 無業配口碑數據報告"],
    "zh-Hans": ["2027 美食地图 App 对比", "2027 无广口碑数据报告"],
    en: [
      "Mapstr Alternatives (2027)",
      "Google Maps Saved Places Alternatives",
      "Triply vs Savvy",
      "2027 Ad-Free Data Report",
    ],
  };

  for (const locale of siteMod.SITE_LANGS) {
    const links = siteMod.getFeaturedBofuGuideLinks(locale);
    assert.ok(links.length >= 2);
    for (const link of links) {
      assert.doesNotMatch(
        link.label,
        /\b2026\b|2026/,
        `stale 2026 footer label remained for ${locale}: ${link.label}`,
      );
      assert.equal(
        coreUrls.has(`${ORIGIN}${link.href}`),
        true,
        `footer BoFu link href ${link.href} (${locale}) must resolve to a live sitemap-core.xml URL`,
      );
    }
  }

  assert.deepEqual(
    siteMod.getFeaturedBofuGuideLinks("zh-Hant").map((l) => l.label),
    expectedLabelsByLang["zh-Hant"],
  );
  assert.deepEqual(
    siteMod.getFeaturedBofuGuideLinks("zh-Hans").map((l) => l.label),
    expectedLabelsByLang["zh-Hans"],
  );
  for (const locale of ["en", "ja", "ko"]) {
    assert.deepEqual(
      siteMod.getFeaturedBofuGuideLinks(locale).map((l) => l.label),
      expectedLabelsByLang.en,
    );
  }
});
