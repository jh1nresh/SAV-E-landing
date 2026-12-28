import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "../..");

const INNER_STYLESHEETS = [
  "public/assets/sakura-theme.css",
  "app/globals.css",
  "app/sakura-editorial.css",
  "app/zh-tw/guides/guides.css",
  "app/metro/food.css",
  "app/explore/explore.css",
  "app/docs/docs.css",
  "app/components/booking-cta.css",
  "app/components/unbiased-consensus.css",
  "app/components/china-survival-kit.css",
  "app/components/explore-home.css",
  "app/components/ask-savvy-home.css",
  "app/zh-tw/posts/post-gallery.css",
  "app/test-list.css",
];

function walkFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".next") {
      continue;
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function readRel(relPath) {
  return readFileSync(join(REPO_ROOT, relPath), "utf8");
}

function findUndefinedCssVars(fileContentsByPath) {
  const definitions = new Set();
  const usages = new Map();

  for (const [relPath, css] of Object.entries(fileContentsByPath)) {
    for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
      definitions.add(match[1]);
    }
    for (const match of css.matchAll(/var\(\s*(--[a-z0-9-]+)/gi)) {
      const name = match[1];
      if (!usages.has(name)) usages.set(name, new Set());
      usages.get(name).add(relPath);
    }
  }

  const undefinedVars = [];
  for (const [name, files] of [...usages.entries()].sort()) {
    if (!definitions.has(name)) {
      undefinedVars.push(`${name} (used in ${[...files].join(", ")})`);
    }
  }
  return undefinedVars;
}

function findUnstyledClasses(tsxSource, combinedCss) {
  const classes = new Set();
  for (const match of tsxSource.matchAll(/className="([^"]+)"/g)) {
    for (const token of match[1].trim().split(/\s+/)) {
      if (token) classes.add(token);
    }
  }
  const missing = [];
  for (const cls of [...classes].sort()) {
    const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const selectorRe = new RegExp(`\\.${escaped}(?![a-zA-Z0-9_-])`);
    if (!selectorRe.test(combinedCss)) {
      missing.push(cls);
    }
  }
  return missing;
}

function checkPageSingleChromeAndShell(
  relPath,
  src,
  resolvedSources = [src],
  canonicalMainRe = /<main\b[^>]*className=["'][^"']*\b(?:guide-shell|legal)\b/,
  canonicalShellLabel = "guide-shell|legal",
) {
  const errors = [];
  if (/<header[^>]*className=["'][^"']*\bsite-chrome\b/i.test(src)) {
    errors.push(`${relPath}: must not render <header className="site-chrome"> (owned solely by SiteChrome.tsx)`);
  }
  if (/<footer[^>]*className=["'][^"']*\bsite\b/i.test(src)) {
    errors.push(`${relPath}: must not render <footer className="site"> (owned solely by SiteChrome.tsx)`);
  }
  if (/<main(?:\s*>|\s+(?!className=)[^>]*>)/.test(src)) {
    errors.push(`${relPath}: bare <main> without canonical shell className (${canonicalShellLabel})`);
  }
  const hasCanonicalMain = resolvedSources.some((code) => canonicalMainRe.test(code));
  if (!hasCanonicalMain) {
    errors.push(`${relPath}: missing canonical <main className="${canonicalShellLabel}"> in page or its delegate view`);
  }
  return errors;
}

function checkEmilMotionRules(relPath, css) {
  const errors = [];
  if (/\btransition\s*:\s*all\b/i.test(css)) {
    errors.push(`${relPath}: disallowed "transition: all" (specify exact GPU-safe properties)`);
  }
  if (/\bscale\(\s*0\s*\)/i.test(css)) {
    errors.push(`${relPath}: disallowed scale(0) entry (start from scale(0.95) + opacity: 0)`);
  }
  if (/\bease-in\b(?!-out)/i.test(css)) {
    errors.push(`${relPath}: disallowed ease-in on UI transition (use var(--ease-out))`);
  }
  if (/\b(?:transition|animation)\s*:/.test(css) && !/prefers-reduced-motion\s*:\s*reduce/.test(css)) {
    errors.push(`${relPath}: uses transitions/animations without @media (prefers-reduced-motion: reduce)`);
  }
  return errors;
}

test("Gate 1: zero undefined CSS custom properties across all inner-page stylesheets", () => {
  const contents = Object.fromEntries(INNER_STYLESHEETS.map((p) => [p, readRel(p)]));
  const undefinedVars = findUndefinedCssVars(contents);
  assert.deepEqual(
    undefinedVars,
    [],
    `Found undefined CSS variables (breaks light/dark monochrome ink parity):\n${undefinedVars.join("\n")}`,
  );
});

test("Gate 2: unified 2-tier container widths and zero global bare section padding hijack", () => {
  const globals = readRel("app/globals.css");
  const guidesCss = readRel("app/zh-tw/guides/guides.css");
  const exploreCss = readRel("app/explore/explore.css");
  const docsCss = readRel("app/docs/docs.css");

  assert.match(globals, /--inner-shell-max\s*:\s*1180px\s*;/);
  assert.match(globals, /--inner-article-max\s*:\s*840px\s*;/);
  assert.match(globals, /--inner-shell-gutter\s*:/);
  assert.doesNotMatch(
    globals,
    /(?:^|\n)section\s*\{[^}]*padding\s*:/,
    "app/globals.css must not set global bare `section { padding: ... }` (breaks inner page alignment)",
  );

  assert.match(globals, /nav\.top\s*\{[^}]*var\(--inner-shell-max\)/);
  assert.match(globals, /\.legal\s*\{[^}]*max-width\s*:\s*var\(--inner-article-max\)/);
  assert.match(guidesCss, /\.guide-shell\s*\{[^}]*max-width\s*:\s*var\(--inner-shell-max/);
  assert.match(guidesCss, /\.guide-article\s*\{[^}]*max-width\s*:\s*var\(--inner-article-max/);
  assert.match(exploreCss, /\.explore-shell\s*\{[^}]*max-width\s*:\s*var\(--inner-shell-max/);
  assert.match(docsCss, /\.docs-hub\s*\{[^}]*max-width\s*:\s*var\(--inner-shell-max/);
});

test("Gate 3: every inner Next.js page enforces single-chrome and canonical <main> shell", () => {
  const pageFiles = walkFiles(join(REPO_ROOT, "app"))
    .filter((f) => f.endsWith("/page.tsx") || f.endsWith("\\page.tsx"))
    .map((f) => relative(REPO_ROOT, f).replace(/\\/g, "/"))
    .sort();

  assert.ok(pageFiles.length >= 16, `Expected >=16 inner page.tsx routes, found ${pageFiles.length}`);

  const delegateMap = {
    "app/discover/[lang]/page.tsx": ["app/components/FoodHome.tsx"],
    "app/page.tsx": ["app/components/AskSavvyHome.tsx"],
    "app/zh-cn/page.tsx": ["app/components/AskSavvyHome.tsx"],
    "app/en/page.tsx": ["app/components/AskSavvyHome.tsx"],
    "app/ja/page.tsx": ["app/components/AskSavvyHome.tsx"],
    "app/ko/page.tsx": ["app/components/AskSavvyHome.tsx"],
    "app/app/page.tsx": ["app/components/AppShowcasePage.tsx", "app/landing/LandingClient.tsx"],
    "app/zh-cn/app/page.tsx": ["app/components/AppShowcasePage.tsx", "app/landing/LandingClient.tsx"],
    "app/en/app/page.tsx": ["app/components/AppShowcasePage.tsx", "app/landing/LandingClient.tsx"],
    "app/ja/app/page.tsx": ["app/components/AppShowcasePage.tsx", "app/landing/LandingClient.tsx"],
    "app/ko/app/page.tsx": ["app/components/AppShowcasePage.tsx", "app/landing/LandingClient.tsx"],
    "app/earlyaccess/page.tsx": ["app/earlyaccess/EarlyAccessPageClient.tsx"],
    "app/about/page.tsx": ["app/InfoPage.tsx"],
    "app/contact/page.tsx": ["app/InfoPage.tsx"],
    "app/privacy/page.tsx": ["app/components/LegalDocumentView.tsx"],
    "app/terms/page.tsx": ["app/components/LegalDocumentView.tsx"],
    "app/explore/page.tsx": ["app/explore/ExploreClient.tsx"],
    "app/zh-tw/travel/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/zh-tw/travel/[slug]/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/zh-cn/travel/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/zh-cn/travel/[slug]/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/en/travel/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/en/travel/[slug]/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/ja/travel/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/ja/travel/[slug]/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/ko/travel/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/ko/travel/[slug]/page.tsx": ["app/components/TravelGuideViews.tsx"],
    "app/zh-cn/metro/page.tsx": ["app/components/LocalizedMetroViews.tsx"],
    "app/zh-cn/metro/[slug]/page.tsx": ["app/components/LocalizedMetroViews.tsx"],
    "app/ja/metro/page.tsx": ["app/components/LocalizedMetroViews.tsx"],
    "app/ja/metro/[slug]/page.tsx": ["app/components/LocalizedMetroViews.tsx"],
    "app/ko/metro/page.tsx": ["app/components/LocalizedMetroViews.tsx"],
    "app/ko/metro/[slug]/page.tsx": ["app/components/LocalizedMetroViews.tsx"],
    "app/zh-cn/guides/page.tsx": ["app/components/LocalizedGuidesViews.tsx"],
    "app/zh-cn/guides/[slug]/page.tsx": ["app/components/LocalizedGuidesViews.tsx"],
    "app/ja/guides/page.tsx": ["app/components/LocalizedGuidesViews.tsx"],
    "app/ko/guides/page.tsx": ["app/components/LocalizedGuidesViews.tsx"],
  };
  const askHomeRoutes = new Set([
    "app/page.tsx",
    "app/en/page.tsx",
    "app/zh-cn/page.tsx",
    "app/ja/page.tsx",
    "app/ko/page.tsx",
  ]);
  const landingRoutes = new Set([
    "app/app/page.tsx",
    "app/zh-cn/app/page.tsx",
    "app/en/app/page.tsx",
    "app/ja/app/page.tsx",
    "app/ko/app/page.tsx",
    "app/earlyaccess/page.tsx",
  ]);
  const askHomeMainRe = /<main\b[^>]*className=["'][^"']*\bask-home\b/;
  const landingMainRe = /<main\b[^>]*className=["'][^"']*\b(?:sl-page|sl-ea-page)\b/;

  const violations = [];
  for (const relPath of pageFiles) {
    const src = readRel(relPath);
    const delegates = (delegateMap[relPath] ?? []).map(readRel);
    const isFood = relPath === "app/discover/[lang]/page.tsx";
    const isAskHome = askHomeRoutes.has(relPath);
    const isLandingRoute = landingRoutes.has(relPath);
    violations.push(
      ...checkPageSingleChromeAndShell(
        relPath,
        src,
        [src, ...delegates],
        isAskHome
          ? askHomeMainRe
          : isLandingRoute
            ? landingMainRe
            : isFood
              ? /<main\b[^>]*className="food-home"/
              : undefined,
        isAskHome
          ? "ask-home"
          : isLandingRoute
            ? "sl-page|sl-ea-page"
            : isFood
              ? "food-home"
              : "guide-shell|legal",
      ),
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Inner page shell/chrome contract violations:\n${violations.join("\n")}`,
  );

  // Editorial index hubs must use the unified flat masthead (.guide-header--index)
  for (const hubFile of [
    "app/components/TravelGuideViews.tsx",
    "app/zh-tw/posts/page.tsx",
    "app/zh-tw/guides/page.tsx",
    "app/en/guides/page.tsx",
    "app/docs/DocsHubClient.tsx",
  ]) {
    assert.match(
      readRel(hubFile),
      /guide-header--index/,
      `${hubFile} must use unified .guide-header--index masthead`,
    );
  }
});

test("Gate 4: 100% of JSX classes in /explore/[city] and ExplorePlannerPanel have matching CSS definitions", () => {
  const cityPage = readRel("app/explore/[city]/page.tsx");
  const plannerPanel = readRel("app/explore/ExplorePlannerPanel.tsx");
  const combinedCss = [
    "app/editorial-details.css",
    "app/editorial-sections.css",
    "app/globals.css",
    "app/sakura-editorial.css",
    "app/zh-tw/guides/guides.css",
    "app/explore/explore.css",
    "app/components/booking-cta.css",
    "app/components/unbiased-consensus.css",
  ]
    .map(readRel)
    .join("\n");

  const missingCity = findUnstyledClasses(cityPage, combinedCss);
  assert.deepEqual(
    missingCity,
    [],
    `Found unstyled className tokens in app/explore/[city]/page.tsx:\n${missingCity.join("\n")}`,
  );

  const missingPlanner = findUnstyledClasses(plannerPanel, combinedCss);
  assert.deepEqual(
    missingPlanner,
    [],
    `Found unstyled className tokens in app/explore/ExplorePlannerPanel.tsx:\n${missingPlanner.join("\n")}`,
  );
});

test("Gate 5: Emil Design Engineering motion & reduced-motion invariants across inner stylesheets", () => {
  const violations = [];
  for (const relPath of INNER_STYLESHEETS) {
    violations.push(...checkEmilMotionRules(relPath, readRel(relPath)));
  }
  assert.deepEqual(
    violations,
    [],
    `Emil Design Engineering CSS violations:\n${violations.join("\n")}`,
  );

  // Origin-aware popover entrance on .explore-popover and .lang-menu
  const exploreCss = readRel("app/explore/explore.css");
  const sakuraTheme = readRel("public/assets/sakura-theme.css");
  assert.match(exploreCss, /\.explore-popover\s*\{[^}]*transform-origin:\s*top left/);
  assert.match(exploreCss, /@starting-style\s*\{[\s\S]*?\.explore-popover[\s\S]*?scale\(0\.95\)/);
  assert.match(sakuraTheme, /\.lang-menu\s*\{[^}]*transform-origin:\s*top right/);
  assert.match(sakuraTheme, /@starting-style\s*\{[\s\S]*?\.lang-menu:not\(\[hidden\]\)[\s\S]*?scale\(0\.95\)/);
});

test("Gate 6: Home (/) Ask Savvy entrypoint and /app Kree8 iOS showcase stay cleanly isolated, with food discovery & legacy hash redirects intact", () => {
  const homePages = [
    ["app/page.tsx", "zh-Hant"],
    ["app/en/page.tsx", "en"],
    ["app/ja/page.tsx", "ja"],
    ["app/ko/page.tsx", "ko"],
    ["app/zh-cn/page.tsx", "zh-Hans"],
  ];
  const appPages = [
    ["app/app/page.tsx", "zh-Hant"],
    ["app/en/app/page.tsx", "en"],
    ["app/ja/app/page.tsx", "ja"],
    ["app/ko/app/page.tsx", "ko"],
    ["app/zh-cn/app/page.tsx", "zh-Hans"],
  ];
  const askSavvyHome = readRel("app/components/AskSavvyHome.tsx");
  const exploreHomeView = readRel("app/components/ExploreHomeView.tsx");
  const appShowcase = readRel("app/components/AppShowcasePage.tsx");
  const landingClient = readRel("app/landing/LandingClient.tsx");
  const siteChrome = readRel("app/SiteChrome.tsx");

  // All 5 localized homepages mount isolated AskSavvyHome with metadata + JSON-LD and no AppShowcase/ExploreClient bloat
  for (const [relPath, locale] of homePages) {
    const src = readRel(relPath);
    assert.match(src, /export async function generateMetadata/, `${relPath} must export generateMetadata`);
    assert.match(src, new RegExp(`<AskSavvyHome locale="${locale}"`), `${relPath} must render <AskSavvyHome locale="${locale}" />`);
    assert.match(src, /application\/ld\+json/, `${relPath} must emit JSON-LD structured data`);
    assert.doesNotMatch(src, /searchParams/, `${relPath} must stay static (no searchParams)`);
    assert.doesNotMatch(src, /AppShowcaseView|AppShowcasePage|LandingClient|ExploreClient/, `${relPath} must stay isolated from /app showcase & ExploreClient`);
    assert.doesNotMatch(src, /location\.replace\(["']\/planner/, `${relPath} must never redirect to retired /planner`);
  }

  // AskSavvyHome keeps legacy hash redirects (#app -> /app, #trips -> /explore?tab=planner) and stays isolated
  const askSavvyHomeCode = askSavvyHome.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "");
  assert.match(askSavvyHomeCode, /ASK_SAVVY_LEGACY_HASH_SCRIPT/);
  assert.match(askSavvyHomeCode, /#app/);
  assert.match(askSavvyHomeCode, /const target = pathLang \? p \+ "\/app" : "\/app"/);
  assert.match(askSavvyHomeCode, /trips\|new-trip\|trip\\\\\/\[\^\?\\\\s\]\+\|collection\|atlas\|journey/);
  assert.doesNotMatch(askSavvyHomeCode, /AppShowcaseView|AppShowcasePage|LandingClient|ExploreClient|ExploreHomeView/);
  assert.doesNotMatch(askSavvyHomeCode, /location\.replace\(["']\/planner/);

  // SiteChrome must never inject a sitewide Ask Savvy dialog
  assert.doesNotMatch(siteChrome, /AskSavvy|ask-savvy/);

  // ?view=food discovery rewrite and ExploreHomeView stay intact without ExploreClient
  const discovery = readRel("app/discover/[lang]/page.tsx");
  assert.match(discovery, /<FoodHome locale=/);
  assert.doesNotMatch(discovery, /ExploreClient/);
  assert.doesNotMatch(exploreHomeView, /ExploreClient/);
  assert.match(exploreHomeView, /trips\|new-trip\|trip\\\\\/\[\^\?\\\\s\]\+\|collection\|atlas\|journey/);
  assert.match(exploreHomeView, /#app/);
  assert.match(exploreHomeView, /const target = pathLang \? p \+ "\/app" : "\/app"/);
  assert.doesNotMatch(exploreHomeView, /location\.replace\(["']\/planner/);

  // All 5 /app pages remain frozen on AppShowcaseView + LandingClient and NEVER import Ask Savvy
  for (const [relPath, locale] of appPages) {
    const src = readRel(relPath);
    assert.match(src, new RegExp(`<AppShowcaseView locale="${locale}"`), `${relPath} must keep <AppShowcaseView locale="${locale}" />`);
    assert.match(src, /getAppShowcaseMetadata/, `${relPath} must keep getAppShowcaseMetadata`);
    assert.doesNotMatch(src, /AskSavvy|ask-savvy/, `${relPath} must never import Ask Savvy modules`);
  }
  assert.match(appShowcase, /LandingClient/);
  assert.match(appShowcase, /"@type":\s*"SoftwareApplication"/);
  assert.match(appShowcase, /"@type":\s*"FAQPage"/);
  assert.doesNotMatch(appShowcase, /AskSavvy|ask-savvy/);
  assert.match(landingClient, /id="sk-hero-heading"/);
  assert.match(landingClient, /LinksToPinsConveyor/);
  assert.doesNotMatch(landingClient, /AskSavvy|ask-savvy/);
});

test("Negative-probe self-test: architecture gates reject undefined vars, double chrome, bare <main>, unstyled classes, and bad transitions", () => {
  assert.ok(
    findUndefinedCssVars({ "a.css": ".x { color: var(--savvy-ghost); }" }).length === 1,
    "must flag undefined CSS variable",
  );
  assert.ok(
    checkPageSingleChromeAndShell(
      "app/bad/page.tsx",
      `<main className="guide-shell"><header className="site-chrome" /></main>`,
    ).some((e) => e.includes("site-chrome")),
    "must reject double site-chrome header inside page",
  );
  assert.ok(
    checkPageSingleChromeAndShell("app/bare/page.tsx", `<main><div>hi</div></main>`).some((e) =>
      e.includes("bare <main>"),
    ),
    "must reject bare <main> without canonical shell class",
  );
  assert.deepEqual(
    findUnstyledClasses(`<div className="known-cls ghost-cls" />`, `.known-cls { color: red; }`),
    ["ghost-cls"],
    "must flag unstyled JSX class names",
  );
  assert.ok(
    checkEmilMotionRules("bad.css", `.a { transition: all 200ms ease-in; transform: scale(0); }`).length >= 3,
    "must flag transition:all, ease-in, scale(0), and missing reduced-motion",
  );
});
