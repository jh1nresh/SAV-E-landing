import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import vm from "node:vm";
import { parseSiteLang, parseSiteLangStrict, SITE_LANG_ALIASES } from "../../lib/site-lang.mjs";
import { isEnglishLandingLang } from "../../lib/landing-ssr.mjs";

const REPO_ROOT = resolve(import.meta.dirname, "../..");

function extractLangBootScript() {
  const siteTs = readFileSync(resolve(REPO_ROOT, "app/site.ts"), "utf8");
  const match = siteTs.match(/export const LANG_BOOT_SCRIPT = `([\s\S]*?)`;/);
  assert.ok(match, "LANG_BOOT_SCRIPT must exist in app/site.ts");
  return match[1].replace("${JSON.stringify(SITE_LANG_ALIASES)}", JSON.stringify(SITE_LANG_ALIASES));
}

function runLangBootScript({ search = "", pathname = "/", savedTheme = null } = {}) {
  const script = extractLangBootScript();
  const classes = new Set();
  const dataset = {};
  const metas = [
    { content: "#ffffff", setAttribute(k, v) { if (k === "content") this.content = v; } },
    { content: "#0a0a0a", setAttribute(k, v) { if (k === "content") this.content = v; } },
  ];
  const root = {
    lang: "",
    dataset,
    classList: { add: (c) => classes.add(c) },
  };
  const sandbox = {
    URLSearchParams,
    location: { search, pathname, origin: "https://savvy.jeezlabs.io" },
    localStorage: {
      getItem: (key) => (key === "savvy.workspace.theme" ? savedTheme : null),
    },
    document: {
      documentElement: root,
      head: { append() {} },
      createElement: () => ({}),
      querySelectorAll: (sel) => (sel === 'meta[name="theme-color"]' ? metas : []),
    },
    window: null,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(script, sandbox);
  return { lang: root.lang, theme: dataset.theme, themeColors: metas.map((m) => m.content) };
}

test("Gate 1a: en-* SSR, LANG_BOOT_SCRIPT, and client locale parsing stay in strict 3-way parity", () => {
  const cases = [
    ["en", "en"],
    ["en-us", "en"],
    ["en-gb", "en"],
    ["en-au", "en"],
    ["en-ca", "en"],
    ["en_AU", "en"],
    ["zh-hant", "zh-Hant"],
    ["zh-hans", "zh-Hans"],
    ["ja", "ja"],
    ["ko", "ko"],
    ["fr", "zh-Hant"],
  ];

  for (const [raw, expected] of cases) {
    assert.equal(parseSiteLang(raw), expected, `parseSiteLang(${raw})`);
    assert.equal(
      isEnglishLandingLang(raw),
      expected === "en",
      `isEnglishLandingLang(${raw}) must match parseSiteLang`,
    );
    assert.equal(
      parseSiteLangStrict(raw) === "en",
      expected === "en",
      `parseSiteLangStrict(${raw}) English parity`,
    );
    const booted = runLangBootScript({ search: `?lang=${encodeURIComponent(raw)}` });
    assert.equal(booted.lang, expected, `LANG_BOOT_SCRIPT(?lang=${raw}) must match parseSiteLang`);
  }

  // Light-mode reload syncs root.dataset.theme and ALL theme-color metas
  const lightBoot = runLangBootScript({ savedTheme: "light" });
  assert.equal(lightBoot.theme, "light");
  assert.deepEqual(lightBoot.themeColors, ["#ffffff", "#ffffff"]);

  const darkBoot = runLangBootScript({ savedTheme: "dark" });
  assert.equal(darkBoot.theme, "dark");
  assert.deepEqual(darkBoot.themeColors, ["#0a0a0a", "#0a0a0a"]);
});

test("Gate 1b: zero Taxi/driver strings in app/landing/*", () => {
  const landingDir = resolve(REPO_ROOT, "app/landing");
  const bannedRe = /taxi|driver|司機|司机|計程車|出租車|出租车|タクシー|택시|기사님|運転手/i;
  const files = readdirSync(landingDir).filter((f) => /\.(ts|tsx|css|mjs|js)$/.test(f));
  assert.ok(files.length >= 3, "Expected landing source files");

  for (const file of files) {
    const content = readFileSync(resolve(landingDir, file), "utf8");
    const match = content.match(bannedRe);
    assert.equal(
      match,
      null,
      `Forbidden taxi/driver copy "${match?.[0]}" found in app/landing/${file}`,
    );
  }
});

test("Gate 1c: zero dead CRAFT_SCREENS / neighborPins fields and WAI-ARIA tabs stay wired", () => {
  const dataSrc = readFileSync(resolve(REPO_ROOT, "app/landing/landing-data.ts"), "utf8");
  const clientSrc = readFileSync(resolve(REPO_ROOT, "app/landing/LandingClient.tsx"), "utf8");

  for (const deadSymbol of ["CRAFT_SCREENS", "CraftScreen", "neighborPins", "pinX", "pinY", "heroStage"]) {
    assert.equal(
      dataSrc.includes(deadSymbol),
      false,
      `Dead symbol "${deadSymbol}" must not be re-introduced in app/landing/landing-data.ts`,
    );
  }

  assert.match(clientSrc, /aria-controls="demo-poster-panel"/);
  assert.match(clientSrc, /id="demo-poster-panel"[\s\S]*?role="tabpanel"/);
  assert.match(clientSrc, /aria-labelledby=\{`demo-tab-\$\{activeClue\.id\}`\}/);
});
