import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import { normalizeAffiliateClick } from "../../lib/affiliate-clicks.mjs";
import {
  appendAppleCampaignParams,
  buildAppStoreClickEventPayload,
  inferCtaSurface,
} from "../../lib/app-store-attribution.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

registerHooks({
  resolve(specifier, context, nextResolve) {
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
});

const siteMod = await import("../../app/site.ts");

const STATIC_SCRIPT_PATH = resolve(repoRoot, "public/assets/static-attribution.js");
const STATIC_SCRIPT_SRC = readFileSync(STATIC_SCRIPT_PATH, "utf8");

function makeAnchor({ href = "", attrs = {}, textContent = "", parent = null } = {}) {
  const map = new Map(Object.entries(attrs));
  if (href && !map.has("href")) map.set("href", href);
  const anchor = {
    nodeType: 1,
    tagName: "A",
    parentElement: parent,
    textContent,
    get href() {
      return map.get("href") ?? "";
    },
    set href(val) {
      map.set("href", String(val));
    },
    getAttribute(name) {
      return map.has(name) ? map.get(name) : null;
    },
    setAttribute(name, val) {
      map.set(name, String(val));
    },
    matches(selector) {
      return selector.split(",").some((part) => {
        const s = part.trim();
        if (s === "a[href]") return map.has("href");
        if (s === "a[data-affiliate-subid]") return map.has("data-affiliate-subid");
        if (s === "a[data-aff-merchant]") return map.has("data-aff-merchant");
        return false;
      });
    },
    closest(selector) {
      return anchor.matches(selector) ? anchor : null;
    },
  };
  return anchor;
}

function createMockBrowser({
  url = "https://savvy.jeezlabs.io/",
  referrer = "",
  lang = "zh-Hant",
  readyState = "interactive",
  metas = {},
  anchors = [],
  initialStorage = {},
  throwStorage = false,
  sendBeaconImpl = null,
  fetchImpl = null,
  windowGlobals = {},
} = {}) {
  const parsedUrl = new URL(url);
  const storageMap = new Map(Object.entries(initialStorage));
  const sessionStorage = {
    getItem(k) {
      if (throwStorage) throw new Error("SecurityError");
      return storageMap.has(k) ? storageMap.get(k) : null;
    },
    setItem(k, v) {
      if (throwStorage) throw new Error("QuotaExceededError");
      storageMap.set(k, String(v));
    },
  };

  const docListeners = new Map();
  const winEvents = [];
  const beacons = [];
  const fetches = [];

  class MockBlob {
    constructor(parts, opts = {}) {
      this.parts = parts;
      this.type = opts.type || "";
    }
    text() {
      return this.parts.join("");
    }
  }

  class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  const documentObj = {
    readyState,
    referrer,
    documentElement: { lang },
    querySelector(selector) {
      const m = /^meta\[name="([^"]+)"\]$/.exec(selector);
      if (m && Object.hasOwn(metas, m[1])) {
        const val = metas[m[1]];
        return { getAttribute: (attr) => (attr === "content" ? val : null) };
      }
      return null;
    },
    querySelectorAll(selector) {
      if (selector === "a[href]") {
        return anchors.filter((a) => a.getAttribute("href") !== null);
      }
      if (selector === "a[data-affiliate-subid], a[data-aff-merchant]") {
        return anchors.filter(
          (a) =>
            a.getAttribute("data-affiliate-subid") !== null ||
            a.getAttribute("data-aff-merchant") !== null,
        );
      }
      return [];
    },
    addEventListener(type, fn, opts) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push({ fn, once: Boolean(opts && opts.once) });
    },
  };

  const navigatorObj = {
    sendBeacon:
      sendBeaconImpl !== null
        ? sendBeaconImpl
        : (targetUrl, body) => {
            beacons.push({
              url: targetUrl,
              type: body instanceof MockBlob ? body.type : "string",
              raw: body instanceof MockBlob ? body.text() : String(body),
            });
            return true;
          },
  };

  const fetchFn =
    fetchImpl !== null
      ? fetchImpl
      : async (targetUrl, init) => {
          fetches.push({ url: targetUrl, init });
          return { ok: true, status: 204 };
        };

  const windowObj = {
    location: {
      href: parsedUrl.href,
      origin: parsedUrl.origin,
      hostname: parsedUrl.hostname,
      pathname: parsedUrl.pathname,
      search: parsedUrl.search,
    },
    sessionStorage,
    dataLayer: [],
    dispatchEvent(ev) {
      winEvents.push(ev);
      return true;
    },
    ...windowGlobals,
  };

  const context = vm.createContext({
    window: windowObj,
    document: documentObj,
    navigator: navigatorObj,
    fetch: fetchFn,
    Blob: MockBlob,
    CustomEvent: MockCustomEvent,
    URL,
    URLSearchParams,
    crypto: globalThis.crypto,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Date,
    JSON,
    Math,
    Promise,
    Uint8Array,
  });

  function runScript() {
    vm.runInContext(STATIC_SCRIPT_SRC, context, { filename: "static-attribution.js" });
  }

  function emitDoc(type, event = {}) {
    const list = docListeners.get(type) ?? [];
    for (const entry of [...list]) {
      if (entry.once) {
        const idx = list.indexOf(entry);
        if (idx >= 0) list.splice(idx, 1);
      }
      entry.fn(event);
    }
  }

  return {
    window: windowObj,
    document: documentObj,
    storageMap,
    winEvents,
    beacons,
    fetches,
    runScript,
    emitDoc,
  };
}

test("static landing HTML loads /assets/static-attribution.js and injectStaticAttributionMeta sanitizes meta injection while App Router / and /earlyaccess use AffiliateClickTracker", async () => {
  const envKeys = [
    "NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN",
    "NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN",
    "NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL",
    "NEXT_PUBLIC_FUNNEL_BEACON_URL",
  ];
  const saved = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));

  try {
    const landingStaticHtml = readFileSync(resolve(repoRoot, "public/landing/index.html"), "utf8");
    assert.match(
      landingStaticHtml,
      /<script\b[^>]*src="\/assets\/static-attribution\.js"[^>]*>/,
      "public/landing/index.html must load /assets/static-attribution.js",
    );

    // 1. Valid provider token + valid https funnel beacon URL
    process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN = "126789012";
    delete process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN;
    process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL =
      "https://save-backend-production.up.railway.app/v0/analytics/events";
    delete process.env.NEXT_PUBLIC_FUNNEL_BEACON_URL;

    const injectedHtml = siteMod.injectStaticAttributionMeta(landingStaticHtml);
    assert.ok(
      injectedHtml.includes('<meta name="savvy-apple-pt" content="126789012">'),
      "injectStaticAttributionMeta must inject sanitized savvy-apple-pt meta tag",
    );
    assert.ok(
      injectedHtml.includes(
        '<meta name="savvy-funnel-beacon" content="https://save-backend-production.up.railway.app/v0/analytics/events">',
      ),
      "injectStaticAttributionMeta must inject sanitized savvy-funnel-beacon meta tag",
    );

    // 2. Fallback to NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN when primary is empty string
    process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN = "   ";
    process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN = "98765432";
    const fallbackHtml = siteMod.injectStaticAttributionMeta(landingStaticHtml);
    assert.ok(fallbackHtml.includes('<meta name="savvy-apple-pt" content="98765432">'));

    // 3. XSS / invalid provider tokens & non-HTTPS / credentialed funnel URLs are strictly omitted
    const badTokens = [
      '"><script>alert(1)</script>',
      "123",
      "12345678901234567",
      "pt-123456",
      "1234 5678",
    ];
    const badBeacons = [
      "javascript:alert(1)",
      "http://save-backend-production.up.railway.app/v0/analytics/events",
      "https://user:pass@evil.example/events",
      "//evil.example/events",
      'https://evil.example/" onload="alert(1)',
      "/\\evil.example",
    ];

    for (const badPt of badTokens) {
      for (const badBeacon of badBeacons) {
        process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN = badPt;
        delete process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN;
        process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL = badBeacon;
        delete process.env.NEXT_PUBLIC_FUNNEL_BEACON_URL;

        const html = siteMod.injectStaticAttributionMeta(landingStaticHtml);
        assert.equal(html.includes('name="savvy-apple-pt"'), false, `rejected pt: ${badPt}`);
        assert.equal(
          html.includes('name="savvy-funnel-beacon"'),
          false,
          `rejected beacon: ${badBeacon}`,
        );
        assert.equal(html.includes("<script>alert(1)</script>"), false);
      }
    }

    // 4. App Router / and /earlyaccess share AffiliateClickTracker with the same env vars
    assert.equal(existsSync(resolve(repoRoot, "app/page.tsx")), true);
    assert.equal(existsSync(resolve(repoRoot, "app/earlyaccess/page.tsx")), true);
    const trackerSrc = readFileSync(
      resolve(repoRoot, "app/components/AffiliateClickTracker.tsx"),
      "utf8",
    );
    assert.match(trackerSrc, /NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN/);
    assert.match(trackerSrc, /NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL/);

    // 4. injectStaticAttributionMeta is idempotent (no duplicate tags on repeat calls)
    const sampleDoc = "<!doctype html><html><head><title>x</title></head><body></body></html>";
    const once = siteMod.injectStaticAttributionMeta(sampleDoc, {
      providerToken: "126789012",
      funnelBeaconUrl: "https://save-backend-production.up.railway.app/v0/analytics/events",
    });
    const twice = siteMod.injectStaticAttributionMeta(once, {
      providerToken: "126789012",
      funnelBeaconUrl: "https://save-backend-production.up.railway.app/v0/analytics/events",
    });
    assert.equal(twice, once);
    assert.equal((twice.match(/savvy-apple-pt/g) ?? []).length, 1);
    assert.equal((twice.match(/savvy-funnel-beacon/g) ?? []).length, 1);
  } finally {
    for (const k of envKeys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});

test("static-attribution.js captures UTM + external referrer into savvy_aff_attr_v1 and decorates apps.apple.com idempotently with parity to lib/app-store-attribution.mjs", () => {
  const cases = [
    {
      name: "Threads launch campaign with meta pt",
      url: "https://savvy.jeezlabs.io/?utm_source=Threads&utm_medium=social&utm_campaign=taipei-yuanshan&utm_content=slide8",
      referrer: "https://www.threads.net/@savvysave_/post/abc",
      metas: { "savvy-apple-pt": "126789012" },
      providerToken: "126789012",
      href: "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
    },
    {
      name: "Long campaign token shortened to 30 chars",
      url: "https://savvy.jeezlabs.io/earlyaccess?utm_source=instagram&utm_campaign=very-long-taipei-food-carousel-campaign-2026-12&utm_content=bio-cta-slide-08",
      referrer: "https://l.instagram.com/",
      metas: { "savvy-apple-pt": "99887766" },
      providerToken: "99887766",
      href: "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
    },
    {
      name: "Direct visit without utm_source leaves App Store URL untouched",
      url: "https://savvy.jeezlabs.io/planner",
      referrer: "https://savvy.jeezlabs.io/explore",
      metas: { "savvy-apple-pt": "126789012" },
      providerToken: "126789012",
      href: "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
    },
    {
      name: "Pre-tagged App Store URL preserves existing pt/ct/mt",
      url: "https://savvy.jeezlabs.io/?utm_source=threads&utm_campaign=override",
      referrer: "",
      metas: { "savvy-apple-pt": "126789012" },
      providerToken: "126789012",
      href: "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556?pt=999999&ct=manual&mt=8",
    },
    {
      name: "TestFlight link is never rewritten with App Store params",
      url: "https://savvy.jeezlabs.io/earlyaccess?utm_source=threads&utm_campaign=beta",
      referrer: "https://www.threads.net/",
      metas: { "savvy-apple-pt": "126789012" },
      providerToken: "126789012",
      href: "https://testflight.apple.com/join/aSVm9hRJ",
    },
  ];

  for (const tc of cases) {
    const anchor = makeAnchor({ href: tc.href, textContent: "  Pre-Order on App Store  " });
    const env = createMockBrowser({
      url: tc.url,
      referrer: tc.referrer,
      readyState: "loading",
      metas: tc.metas,
      anchors: [anchor],
    });

    env.runScript();
    env.emitDoc("DOMContentLoaded");

    const rawAttr = env.storageMap.get("savvy_aff_attr_v1");
    const attr = rawAttr ? JSON.parse(rawAttr) : {};
    const sid = env.storageMap.get("savvy_aff_sid_v1");
    assert.match(sid ?? "", /^[a-zA-Z0-9_-]{8,64}$/, `${tc.name}: valid session id`);

    const expected = appendAppleCampaignParams(tc.href, attr, tc.providerToken);
    assert.equal(anchor.href, expected.href, `${tc.name}: DOMContentLoaded decoration parity`);

    // pointerdown & contextmenu are idempotent and must NOT fire premature beacons
    env.emitDoc("pointerdown", { target: anchor });
    env.emitDoc("contextmenu", { target: anchor });
    assert.equal(anchor.href, expected.href, `${tc.name}: pointerdown idempotency`);
    assert.equal(env.beacons.length, 0, `${tc.name}: pointerdown must not fire beacon`);

    // click fires exactly 1 funnel beacon matching buildAppStoreClickEventPayload
    const textChild = { nodeType: 3, parentElement: anchor };
    env.emitDoc("click", { target: textChild });
    assert.equal(anchor.href, expected.href, `${tc.name}: click idempotency`);
    assert.equal(env.beacons.length, 1, `${tc.name}: click fires 1 funnel beacon`);

    const sent = env.beacons[0];
    assert.equal(
      sent.url,
      "https://save-backend-production.up.railway.app/v0/analytics/events",
      `${tc.name}: default funnel URL`,
    );
    assert.equal(sent.type, "text/plain", `${tc.name}: cross-origin sendBeacon MIME`);
    const body = JSON.parse(sent.raw);

    const parsedPage = new URL(tc.url).pathname;
    const expectedPayload = buildAppStoreClickEventPayload({
      destination: tc.href.includes("testflight.apple.com") ? "testflight" : "app_store",
      href: expected.href,
      page: parsedPage,
      locale: "zh-Hant",
      label: "Pre-Order on App Store",
      attribution: attr,
      sessionId: sid,
      appleCt: expected.ct,
      applePt: expected.pt,
      ts: Date.parse(body.timestamp),
    });

    assert.equal(body.event, expectedPayload.analyticsBody.event, `${tc.name}: event parity`);
    assert.equal(body.distinct_id, expectedPayload.analyticsBody.distinct_id, `${tc.name}: distinct_id`);
    assert.deepEqual(body.properties, expectedPayload.analyticsBody.properties, `${tc.name}: properties parity`);

    // Non-middle auxclick (button=2) does not fire; middle auxclick (button=1) fires
    env.emitDoc("auxclick", { button: 2, target: anchor });
    assert.equal(env.beacons.length, 1);
    env.emitDoc("auxclick", { button: 1, target: anchor });
    assert.equal(env.beacons.length, 2);

    // Re-running script on same document does not double-register listeners
    env.runScript();
    env.emitDoc("click", { target: anchor });
    assert.equal(env.beacons.length, 3);
  }

  assert.equal(inferCtaSurface("/planner"), "planner");
  assert.equal(inferCtaSurface("/earlyaccess"), "earlyaccess");
});

test("static-attribution.js dispatches valid /api/affiliate-click payloads (accepted by normalizeAffiliateClick) and falls back to fetch keepalive when sendBeacon fails", () => {
  const klookAnchor = makeAnchor({
    href: "https://tp.media/r?marker=810133&trs=605221&p=4110&sub_id=travel_taipei-dec_klook&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2F",
    attrs: {
      "data-aff-merchant": "klook",
      "data-aff-subid": "travel_taipei-dec_klook",
      "data-aff-surface": "travel",
      "data-aff-slug": "taipei-dec",
      "data-aff-variant": "card",
      "data-aff-position": "0",
      "data-aff-label": "早鳥特展票",
    },
    textContent: "查看早鳥票",
  });

  const env = createMockBrowser({
    url: "https://savvy.jeezlabs.io/planner?utm_source=threads&utm_medium=social&utm_campaign=dec_exhibitions",
    referrer: "https://www.threads.net/",
    anchors: [klookAnchor],
    sendBeaconImpl: () => false, // Force fetch keepalive fallback
  });

  env.runScript();
  env.emitDoc("click", { target: klookAnchor });

  assert.equal(env.fetches.length, 1, "must fall back to fetch when sendBeacon returns false");
  const req = env.fetches[0];
  assert.equal(req.url, "/api/affiliate-click");
  assert.equal(req.init.method, "POST");
  assert.equal(req.init.keepalive, true);
  assert.equal(req.init.credentials, "same-origin");

  const payload = JSON.parse(req.init.body);
  const normalized = normalizeAffiliateClick(payload, {
    country: "TW",
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
  });
  assert.ok(normalized, "affiliate beacon payload must pass normalizeAffiliateClick()");
  assert.equal(normalized.sub_id, "travel_taipei-dec_klook");
  assert.equal(normalized.merchant, "klook");
  assert.equal(normalized.surface, "travel");
  assert.equal(normalized.slug, "taipei-dec");
  assert.equal(normalized.utm_source, "threads");
  assert.equal(normalized.referrer_host, "www.threads.net");
  assert.equal(normalized.page, "/planner");
  assert.equal(env.winEvents.length, 1);
  assert.equal(env.winEvents[0].type, "savvy:affiliate_click");
  assert.equal(env.window.dataLayer.length, 1);
  assert.equal(env.window.dataLayer[0].event, "savvy_affiliate_click");
});

test("static-attribution.js gracefully survives blocked sessionStorage, corrupt stored JSON, and honors custom window/meta funnel overrides", () => {
  const appleAnchor = makeAnchor({
    href: "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
    attrs: { "data-cta-surface": "landing_hero" },
    textContent: "App Store 免費預購",
  });

  // 1. Blocked sessionStorage still decorates from URL search params and sends beacon
  const blockedEnv = createMockBrowser({
    url: "https://savvy.jeezlabs.io/?utm_source=x&utm_campaign=launch_day",
    anchors: [appleAnchor],
    throwStorage: true,
    windowGlobals: {
      __SAVVY_APP_STORE_PROVIDER_TOKEN: "55443322",
      __SAVVY_FUNNEL_BEACON_URL: "https://custom-funnel.example.com/events",
    },
  });
  blockedEnv.runScript();
  assert.equal(
    appleAnchor.href,
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556?pt=55443322&ct=x_launch_day&mt=8",
  );
  blockedEnv.emitDoc("click", { target: appleAnchor });
  assert.equal(blockedEnv.beacons.length, 1);
  assert.equal(blockedEnv.beacons[0].url, "https://custom-funnel.example.com/events");
  const body = JSON.parse(blockedEnv.beacons[0].raw);
  assert.equal(body.properties.surface, "landing_hero");
  assert.equal(body.properties.apple_pt, "55443322");
  assert.equal(body.properties.apple_ct, "x_launch_day");
  assert.match(body.distinct_id, /^web_[a-f0-9]{32}$/);

  // Second click with blocked sessionStorage keeps the same in-memory session distinct_id
  blockedEnv.emitDoc("click", { target: appleAnchor });
  assert.equal(blockedEnv.beacons.length, 2);
  const body2 = JSON.parse(blockedEnv.beacons[1].raw);
  assert.equal(body2.distinct_id, body.distinct_id);

  // 2. Corrupt sessionStorage JSON does not throw and preserves session attribution on valid UTM
  const corruptEnv = createMockBrowser({
    url: "https://savvy.jeezlabs.io/?utm_source=ig",
    initialStorage: { savvy_aff_attr_v1: "{not valid json" },
    anchors: [],
  });
  corruptEnv.runScript();
  assert.deepEqual(JSON.parse(corruptEnv.storageMap.get("savvy_aff_attr_v1")), {
    utm_source: "ig",
  });
});

test("new social arrivals replace stale campaign fields without losing untagged internal attribution", () => {
  const saved = { utm_source: "instagram", utm_campaign: "map", utm_content: "story", referrer_host: "l.instagram.com" };
  for (const [query, expected] of [
    ["?utm_source=threads", "threads"],
    ["?utm_source=instagram&utm_campaign=trip", "instagram_trip"],
    ["", "instagram_map_story"],
  ]) {
    const anchor = makeAnchor({ href: "https://apps.apple.com/app/id6769216556" });
    const env = createMockBrowser({
      url: "https://savvy.jeezlabs.io/trips" + query,
      anchors: [anchor],
      initialStorage: { savvy_aff_attr_v1: JSON.stringify(saved) },
    });
    env.runScript();
    assert.equal(new URL(anchor.href).searchParams.get("ct"), expected);
    const current = JSON.parse(env.storageMap.get("savvy_aff_attr_v1"));
    assert.equal(current.referrer_host, query ? undefined : saved.referrer_host);
  }
});
