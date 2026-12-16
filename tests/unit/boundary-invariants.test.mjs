import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { negotiate } from "../../lib/negotiate.mjs";
import {
  isCalendarDate,
  isNewStore,
  resolveClock,
  taipeiDate,
} from "../../lib/metro-logic.mjs";
import { createClickRateLimiter } from "../../lib/affiliate-clicks.mjs";
import { createSignupRateLimiter } from "../../lib/test-list-resend.mjs";
import {
  contentOnlyFromNameStatus,
  parseNameStatus as parseMetroNameStatus,
} from "../../scripts/metro-content-gate.mjs";
import {
  editorialContentOnlyFromNameStatus,
  parseNameStatus as parseEditorialNameStatus,
} from "../../scripts/editorial-content-gate.mjs";
import { APP_STORE_ID, APP_STORE_URL, LANG_BOOT_SCRIPT, TESTFLIGHT_URL, applyWorkspaceDownloadUrls } from "../../app/site.ts";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function createRng(seed = 0x5a77c001) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

// ═══════════════════════════════════════════════════════════════════════════
// Suite C — Protocol, Calendar, Rate-Limiter, Content-Gate & Design-Token Parity
// (C13, C16, C18, C19, C20, + next.config.ts /earlyaccess parity)
// ═══════════════════════════════════════════════════════════════════════════

test("Suite C (C18): 100 seeded trials — negotiate honors RFC 9110 max(q) for duplicate same-specificity ranges", () => {
  // Exact counterexample from C18
  assert.equal(negotiate("text/html;q=0, text/html;q=1"), "html");
  assert.equal(negotiate("text/markdown;q=0, text/markdown;q=0.8"), "markdown");
  assert.equal(negotiate("text/html;q=0, text/html;q=0"), null);
  assert.equal(negotiate("text/html;q=0.2, text/html;q=0.9, text/markdown;q=0.5"), "html");
  // Higher parameter count still takes precedence per RFC 9110
  assert.equal(negotiate("text/markdown;q=1, text/markdown;charset=utf-8;q=0, text/html;q=0.5"), "html");

  const rng = createRng(0xc18001);
  const mediaTypes = ["text/html", "text/markdown", "text/*", "*/*", "application/json"];
  const qs = ["0", "0.1", "0.5", "0.8", "1", ""];
  const allowedResults = new Set(["html", "markdown", null]);

  for (let i = 0; i < 100; i++) {
    const count = 1 + Math.floor(rng() * 5);
    const parts = [];
    for (let j = 0; j < count; j++) {
      const mt = pick(rng, mediaTypes);
      const q = pick(rng, qs);
      parts.push(q ? `${mt};q=${q}` : mt);
    }
    const header = parts.join(", ");
    const result = negotiate(header);
    assert.ok(allowedResults.has(result), `unexpected negotiate result ${String(result)} for ${header}`);

    // Duplicate exact media range with higher q must beat earlier q=0
    const target = rng() < 0.5 ? "html" : "markdown";
    const dupHeader = `text/${target};q=0, text/${target};q=0.7`;
    assert.equal(negotiate(dupHeader), target);
  }
});

test("Suite C (C19): 100 seeded trials — resolveClock always returns a valid calendar date and rejects impossible dates", () => {
  const fixedNow = new Date("2026-11-10T04:00:00.000Z"); // 2026-11-10 in Asia/Taipei
  const expectedFallback = taipeiDate(fixedNow);
  assert.equal(expectedFallback, "2026-11-10");

  const impossibleDates = [
    "2026-02-29", // non-leap year
    "2026-02-30",
    "2026-02-31",
    "2026-04-31",
    "2026-06-31",
    "2026-09-31",
    "2026-11-31",
    "2026-00-10",
    "2026-13-01",
    "2026-99-99",
    "2026-01-00",
    "2026-01-32",
    "not-a-date",
    "",
  ];
  for (const bad of impossibleDates) {
    assert.equal(isCalendarDate(bad), false, `expected invalid calendar date: ${bad}`);
    assert.equal(resolveClock(bad, fixedNow), expectedFallback, `resolveClock(${bad}) must fall back`);
    assert.equal(
      resolveClock(new URLSearchParams({ clock: bad }), fixedNow),
      expectedFallback,
      `resolveClock(?clock=${bad}) must fall back`,
    );
  }

  // Leap day in a real leap year is accepted
  assert.equal(isCalendarDate("2024-02-29"), true);
  assert.equal(resolveClock("2024-02-29", fixedNow), "2024-02-29");

  const rng = createRng(0xc19001);
  for (let i = 0; i < 100; i++) {
    const year = 2024 + Math.floor(rng() * 5);
    const month = String(Math.floor(rng() * 15)).padStart(2, "0");
    const day = String(Math.floor(rng() * 35)).padStart(2, "0");
    const candidate = `${year}-${month}-${day}`;
    const resolved = resolveClock(candidate, fixedNow);
    assert.equal(isCalendarDate(resolved), true, `resolveClock(${candidate}) returned invalid date: ${resolved}`);
    if (isCalendarDate(candidate)) {
      assert.equal(resolved, candidate);
    } else {
      assert.equal(resolved, expectedFallback);
    }
  }

  // Monotonic NEW badge window with a fresh post store
  const freshStore = {
    kind: "post",
    backfill: false,
    addedAt: "2026-11-01",
    sourcePosts: [{ date: "2026-10-31" }],
  };
  assert.equal(isNewStore(freshStore, "2026-10-31"), false);
  for (let d = 1; d <= 7; d++) {
    const ymd = `2026-11-${String(d).padStart(2, "0")}`;
    assert.equal(isNewStore(freshStore, ymd), true, `day ${d - 1} should be NEW`);
  }
  assert.equal(isNewStore(freshStore, "2026-11-08"), false);
});

test("Suite C (C13): click & signup rate limiters fail closed for maxPerWindow <= 0 / NaN and enforce exact quotas", () => {
  const factories = [
    ["click", createClickRateLimiter],
    ["signup", createSignupRateLimiter],
  ];

  for (const [name, createLimiter] of factories) {
    // Non-positive or NaN maxPerWindow must NEVER admit even the first request
    for (const badMax of [0, -1, -100, Number.NaN]) {
      const allow = createLimiter({ maxPerWindow: badMax, windowMs: 60_000, maxEntries: 10 });
      assert.equal(allow("203.0.113.1", 1_000), false, `${name} limiter must deny on first call when maxPerWindow=${badMax}`);
      assert.equal(allow("203.0.113.2", 1_000), false);
    }

    // Exact quota & window expiry across varied maxPerWindow and maxEntries
    for (const maxPerWindow of [1, 3, 5]) {
      for (const maxEntries of [1, 4, 16]) {
        const windowMs = 10_000;
        const allow = createLimiter({ maxPerWindow, windowMs, maxEntries });
        const t0 = 100_000;
        for (let k = 0; k < maxPerWindow; k++) {
          assert.equal(allow("198.51.100.9", t0 + k), true, `${name} should admit #${k + 1}/${maxPerWindow}`);
        }
        assert.equal(allow("198.51.100.9", t0 + maxPerWindow), false, `${name} should deny after ${maxPerWindow}`);
        // After window expires, IP is admitted again
        assert.equal(allow("198.51.100.9", t0 + windowMs + 1), true, `${name} should admit after window expiry`);
      }
    }
  }
});

test("Suite C (C20): 100 seeded trials — metro & editorial auto-merge content gates fail closed on truncated/malformed/R/C/D/T/U records", () => {
  // Direct counterexamples from C20
  assert.equal(
    editorialContentOnlyFromNameStatus(parseEditorialNameStatus("A\0content/travel/ok.json\0D\0")),
    false,
  );
  assert.equal(
    contentOnlyFromNameStatus(parseMetroNameStatus("A\0content/metro/daily/2026-11-02/web.json\0D\0")),
    false,
  );
  // 3-field R/C records followed by valid A record must NOT desync and must fail closed
  const metroRenamePlusAdd =
    "R100\0content/metro/daily/2026-11-01/web.json\0content/metro/daily/2026-11-02/web.json\0A\0content/metro/daily/2026-11-03/web.json\0";
  const metroParsed = parseMetroNameStatus(metroRenamePlusAdd);
  assert.equal(metroParsed.length, 2);
  assert.equal(metroParsed[0].status, "R");
  assert.equal(contentOnlyFromNameStatus(metroParsed), false);

  const editorialCopyTruncated = "C090\0content/travel/old.json\0";
  assert.deepEqual(parseEditorialNameStatus(editorialCopyTruncated), []);
  assert.equal(editorialContentOnlyFromNameStatus(parseEditorialNameStatus(editorialCopyTruncated)), false);

  const metroCopyTruncated = "C090\0content/metro/daily/2026-11-01/web.json\0";
  assert.deepEqual(parseMetroNameStatus(metroCopyTruncated), []);
  assert.equal(contentOnlyFromNameStatus(parseMetroNameStatus(metroCopyTruncated)), false);

  // Empty path inside a record must fail closed
  assert.equal(editorialContentOnlyFromNameStatus(parseEditorialNameStatus("A\0\0M\0lib/editorial.public.json\0")), false);
  assert.equal(contentOnlyFromNameStatus(parseMetroNameStatus("A\0\0M\0content/metro/daily/2026-11-02/web.json\0")), false);

  // Backslash traversal in metro gate must fail closed
  assert.equal(
    contentOnlyFromNameStatus(parseMetroNameStatus("A\0content\\metro\\daily\\2026-11-02\\web.json\0")),
    false,
  );

  // 100 seeded NUL-delimited fuzz trials across both gates
  const rng = createRng(0xc20001);
  const validMetroPaths = [
    "content/metro/daily/2026-11-02/web.json",
    "content/metro/stations/taipei/banqiao.json",
    "content/metro/images/taipei/17-nangang/photos/shop.webp",
  ];
  const validEditorialPaths = [
    "content/travel/yilan-snacks.json",
    "content/threads/Dgbt9Luj4xB.json",
    "public/posts/yilan-snacks/01.webp",
    "lib/editorial.public.json",
  ];
  const unsafePaths = [
    "package.json",
    "app/site.ts",
    ".github/workflows/ci.yml",
    "content/travel/../package.json",
    "content/metro/stations.json",
  ];
  const unsafeStatuses = ["D", "R100", "C095", "T", "U", "X"];

  for (let i = 0; i < 100; i++) {
    const isMetro = i % 2 === 0;
    const goodPaths = isMetro ? validMetroPaths : validEditorialPaths;
    const parse = isMetro ? parseMetroNameStatus : parseEditorialNameStatus;
    const check = isMetro ? contentOnlyFromNameStatus : editorialContentOnlyFromNameStatus;

    const injectHazard = rng() < 0.7;
    const chunks = [];
    const safeCount = 1 + Math.floor(rng() * 3);
    for (let k = 0; k < safeCount; k++) {
      chunks.push(rng() < 0.5 ? "A" : "M", pick(rng, goodPaths));
    }

    if (injectHazard) {
      const mode = Math.floor(rng() * 4);
      if (mode === 0) {
        // Unsafe status with full fields
        const st = pick(rng, unsafeStatuses);
        if (st.startsWith("R") || st.startsWith("C")) {
          chunks.push(st, pick(rng, goodPaths), pick(rng, goodPaths));
        } else {
          chunks.push(st, pick(rng, goodPaths));
        }
      } else if (mode === 1) {
        // Truncated trailing status without path
        chunks.push(pick(rng, ["A", "D", "R100", "C080"]));
      } else if (mode === 2) {
        // Truncated 2-field R/C without destination path
        chunks.push(pick(rng, ["R100", "C080"]), pick(rng, goodPaths));
      } else {
        // Disallowed path with A/M
        chunks.push("M", pick(rng, unsafePaths));
      }
    }

    const raw = chunks.join("\0") + "\0";
    const eligible = check(parse(raw));
    assert.equal(eligible, !injectHazard, `gate mismatch on trial ${i} (injectHazard=${injectHazard}): ${JSON.stringify(chunks)}`);
  }
});

test("Suite C (C16 + C7 + /earlyaccess): theme-color parity across site.ts, layout.tsx, SiteChrome.tsx, sakura-theme.css & next.config.ts", () => {
  const siteSrc = readFileSync(join(repoRoot, "app/site.ts"), "utf8");
  const layoutSrc = readFileSync(join(repoRoot, "app/layout.tsx"), "utf8");
  const chromeSrc = readFileSync(join(repoRoot, "app/SiteChrome.tsx"), "utf8");
  const themeCss = readFileSync(join(repoRoot, "public/assets/sakura-theme.css"), "utf8");
  const nextConfigSrc = readFileSync(join(repoRoot, "next.config.ts"), "utf8");

  // Single source of truth for Build 253 Pure Gallery White light (#ffffff) & dark (#0a0a0a) theme-color
  assert.ok(LANG_BOOT_SCRIPT.includes('"#0a0a0a"'), "LANG_BOOT_SCRIPT must use #0a0a0a dark theme-color");
  assert.ok(LANG_BOOT_SCRIPT.includes('"#ffffff"'), "LANG_BOOT_SCRIPT must use #ffffff light theme-color");
  assert.ok(layoutSrc.includes('"#0a0a0a"') && layoutSrc.includes('"#ffffff"'));
  assert.ok(chromeSrc.includes('"#0a0a0a"') && chromeSrc.includes('"#ffffff"'));
  assert.ok(themeCss.includes("--sakura-canvas: #ffffff;") && themeCss.includes("--sakura-canvas: #0a0a0a;"));

  // Retired Sakura purple & Era-0 hexes must never reappear in boot/chrome/theme files
  const retiredHexes = ["#251f36", "#f7e9ec", "#e96d89", "#e85d3f", "#2e5a44"];
  for (const hex of retiredHexes) {
    for (const [label, src] of [
      ["app/site.ts", siteSrc],
      ["app/layout.tsx", layoutSrc],
      ["app/SiteChrome.tsx", chromeSrc],
      ["public/assets/sakura-theme.css", themeCss],
    ]) {
      assert.equal(src.toLowerCase().includes(hex), false, `${label} must not contain retired hex ${hex}`);
    }
  }

  // APP_STORE_URL (Pre-Order) and TESTFLIGHT_URL (Beta Testing) are both valid trimmed HTTPS URLs (C7)
  assert.equal(new URL(APP_STORE_URL).protocol, "https:");
  assert.equal(APP_STORE_URL, APP_STORE_URL.trim());
  assert.ok(APP_STORE_URL.includes(`id${APP_STORE_ID}`));
  assert.equal(new URL(TESTFLIGHT_URL).protocol, "https:");
  assert.equal(TESTFLIGHT_URL, TESTFLIGHT_URL.trim());
  assert.ok(TESTFLIGHT_URL.includes("testflight.apple.com/join/"));
  assert.notEqual(APP_STORE_URL, TESTFLIGHT_URL);

  // Smart App Banner meta tag is wired globally in app/layout.tsx (itunes.appId)
  assert.match(layoutSrc, /itunes:\s*\{[\s\S]*appId:\s*APP_STORE_ID/);

  // applyWorkspaceDownloadUrls substitutes custom campaign URLs in both JSON-LD and HTML attributes
  const sampleWorkspaceHtml = [
    `<script type="application/ld+json">{"@graph":[{"@type":"SoftwareApplication","downloadUrl":"https://apps.apple.com/app/savvy-turn-links-into-pins/id${APP_STORE_ID}","installUrl":"https://apps.apple.com/app/savvy-turn-links-into-pins/id${APP_STORE_ID}"}]}</script>`,
    `<a href="https://apps.apple.com/app/savvy-turn-links-into-pins/id${APP_STORE_ID}">App Store</a>`,
    `<a href="https://testflight.apple.com/join/aSVm9hRJ">TestFlight</a>`,
  ].join("\n");
  const campaignStore = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556?pt=123&ct=web&mt=8";
  const customTf = "https://testflight.apple.com/join/CustomBeta99";
  const rewritten = applyWorkspaceDownloadUrls(sampleWorkspaceHtml, {
    appStoreUrl: campaignStore,
    testflightUrl: customTf,
  });
  const jsonLdMatch = rewritten.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(jsonLdMatch, "workspace HTML must contain JSON-LD script");
  const parsedLd = JSON.parse(jsonLdMatch[1]);
  const appNode = parsedLd["@graph"].find((n) => n["@type"] === "SoftwareApplication");
  assert.equal(appNode.downloadUrl, campaignStore);
  assert.equal(appNode.installUrl, campaignStore);
  assert.ok(rewritten.includes(`href="${campaignStore.replaceAll("&", "&amp;")}"`));
  assert.ok(rewritten.includes(`href="${customTf}"`));
  // Invalid schemes safely fall back to defaults
  const rejected = applyWorkspaceDownloadUrls(sampleWorkspaceHtml, {
    appStoreUrl: "javascript:alert(1)",
    testflightUrl: "http://evil.example/tf",
  });
  assert.equal(rejected.includes("javascript:"), false);
  assert.equal(rejected.includes("evil.example"), false);

  // /earlyaccess has publicHtmlHeaders parity in next.config.ts
  assert.match(nextConfigSrc, /source:\s*["']\/earlyaccess["']\s*,\s*headers:\s*publicHtmlHeaders/);
});
