import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAX_DAYS_PER_TRIP,
  MAX_FX_AMOUNT,
  MAX_STOP_NOTE_LEN,
  MAX_STOPS_PER_DAY,
  MAX_TRIP_CITY_LEN,
  MAX_TRIP_TITLE_LEN,
  PLANNER_CURRENCIES,
  PLANNER_CUSTOM_PLACES_KEY,
  PLANNER_SEED_PLACES,
  PLANNER_SEED_TRIPS,
  PLANNER_STORAGE_KEY,
  addDayToTrip,
  addStopToTripDay,
  appendVerifiedPlaceToPlanner,
  buildAppRedirectUrl,
  cloneSeedTrips,
  convertCurrency,
  createPlannerTrip,
  deletePlannerTrip,
  isSafePlannerKey,
  loadCustomPlannerPlaces,
  loadPlannerTrips,
  parsePlannerHashRoute,
  parseStoredCustomPlaces,
  parseStoredTrips,
  removeStopFromTripDay,
  reorderStopInTripDay,
  resolveExploreTabState,
  resolvePocketCityPreview,
  resolvePocketCityScene,
  resolveTripCover,
  sanitizePlannerText,
  sanitizePlannerUrl,
  saveCustomPlannerPlaces,
  savePlannerTrips,
  updateTripStopNote,
} from "../../app/explore/planner-data.ts";

function createRng(seed = 0x5a770101) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

function hasLoneSurrogate(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      if (next < 0xdc00 || next > 0xdfff) return true;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function withMockWindowStorage(storageImpl, fn) {
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
  const prevWindow = globalThis.window;
  globalThis.window = { localStorage: storageImpl };
  try {
    return fn();
  } finally {
    if (hadWindow) {
      globalThis.window = prevWindow;
    } else {
      delete globalThis.window;
    }
  }
}

function makeMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

const PROTO_KEYS = [
  "__proto__",
  "__PROTO__",
  " __proto__ ",
  "constructor",
  "Constructor",
  "prototype",
  "toString",
  "valueOf",
  "hasOwnProperty",
];

// ═══════════════════════════════════════════════════════════════════════════
// 1. Storage Corruption, Private Mode Throws & Prototype-Pollution Shield
// ═══════════════════════════════════════════════════════════════════════════

test("parseStoredTrips & parseStoredCustomPlaces survive 30+ corrupt, truncated, non-array, and proto-polluting payloads", () => {
  const corruptPayloads = [
    null,
    "",
    "   ",
    "{",
    "[",
    "null",
    "true",
    "false",
    "42",
    '"just a string"',
    "{}",
    '{"__proto__":{"polluted":true}}',
    "[null, 123, true, {}, []]",
    JSON.stringify([{ id: "", title: "No ID", city: "台北", days: [[]] }]),
    JSON.stringify([{ id: "__proto__", title: "Proto", city: "台北", days: [[]] }]),
    JSON.stringify([{ id: "constructor", title: "Ctor", city: "台北", days: [[]] }]),
    JSON.stringify([{ id: "valid", title: "   \u0000\u0007  ", city: "台北", days: [[]] }]),
    JSON.stringify([{ id: "valid", title: "Bad days", city: "台北", days: "not-array" }]),
    JSON.stringify([{ id: "valid", title: "Bad day row", city: "台北", days: [["ok"], "bad"] }]),
  ];

  for (const raw of corruptPayloads) {
    const trips = parseStoredTrips(raw);
    assert.equal(trips.length, PLANNER_SEED_TRIPS.length, `expected seed fallback for ${String(raw)}`);
    assert.equal(Object.prototype.polluted, undefined, "Object.prototype must never be polluted");
  }

  // Intentional empty [] is preserved (user deleted all trips)
  assert.deepEqual(parseStoredTrips("[]"), []);

  // Valid + hostile mixed payload sanitizes cleanly: dedupes trip IDs, caps days/stops, drops proto notes, blocks bad URLs
  const hostileMixed = JSON.stringify([
    {
      id: "trip-a",
      title: "  \u0000台北\t美食\n".padEnd(200, "x"),
      city: "台北".repeat(40),
      image: "javascript:alert(1)",
      days: [], // empty days recovered to [[]]
      notes: {
        __proto__: "evil",
        constructor: "evil",
        wukang: "  必吃\u0000紅燒肉  ",
      },
    },
    {
      id: "trip-a", // duplicate trip ID ignored
      title: "Duplicate",
      city: "上海",
      days: [["wukang"]],
    },
    {
      id: "trip-b",
      title: "Oversized",
      city: "東京",
      image: "/trips/news-assets/discovery-live-tokyo.webp",
      days: Array.from({ length: 45 }, (_, d) =>
        d === 0
          ? ["wukang", "wukang", "__proto__", "constructor", ...Array.from({ length: 80 }, (_, s) => `s-${s}`)]
          : [],
      ),
    },
  ]);

  const parsed = parseStoredTrips(hostileMixed);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].id, "trip-a");
  assert.ok(parsed[0].title.length <= MAX_TRIP_TITLE_LEN);
  assert.ok(!/[\u0000-\u001F\u007F]/.test(parsed[0].title));
  assert.ok(parsed[0].city.length <= MAX_TRIP_CITY_LEN);
  assert.equal(parsed[0].image, null);
  assert.deepEqual(parsed[0].days, [[]]);
  assert.equal(Object.getPrototypeOf(parsed[0].notes), null);
  assert.equal(parsed[0].notes.wukang, "必吃 紅燒肉");
  assert.equal("__proto__" in parsed[0].notes, false);

  assert.equal(parsed[1].id, "trip-b");
  assert.equal(parsed[1].image, "/trips/news-assets/discovery-live-tokyo.webp");
  assert.equal(parsed[1].days.length, MAX_DAYS_PER_TRIP);
  assert.equal(parsed[1].days[0].length, MAX_STOPS_PER_DAY);
  assert.equal(new Set(parsed[1].days[0]).size, parsed[1].days[0].length);
  assert.equal(parsed[1].days[0].includes("__proto__"), false);

  // parseStoredCustomPlaces rejects proto keys, malformed entries, and unsafe URLs
  const rawPlaces = JSON.stringify({
    __proto__: { id: "__proto__", name: "Pollute", city: "X", note: "" },
    constructor: { id: "constructor", name: "Ctor", city: "X", note: "" },
    bad: null,
    badArr: [],
    noName: { id: "noName", name: "   ", city: "台北", note: "" },
    good: {
      id: "svp_1",
      name: "  永康牛肉麵\u0007 ",
      city: "台北",
      note: "招牌紅燒",
      image: "data:image/svg+xml,<svg/>",
      guideUrl: "javascript:alert(1)",
    },
    goodWithHttps: {
      id: "svp_2",
      name: "蘭心",
      city: "上海",
      note: "紅燒肉",
      image: "https://savvy.jeezlabs.io/trips/assets/thumb-05.webp",
      guideUrl: "/zh-tw/travel/shanghai-benbang?place=lan-xin",
    },
  });
  const places = parseStoredCustomPlaces(rawPlaces);
  assert.equal(Object.getPrototypeOf(places), null);
  assert.equal(Object.keys(places).length, 2);
  assert.equal(places.svp_1.image, undefined);
  assert.equal(places.svp_1.guideUrl, undefined);
  assert.equal(places.svp_2.image, "https://savvy.jeezlabs.io/trips/assets/thumb-05.webp");
  assert.equal(places.svp_2.guideUrl, "/zh-tw/travel/shanghai-benbang?place=lan-xin");
  assert.equal(Object.prototype.polluted, undefined);
});

test("storage SecurityError & QuotaExceededError degrade gracefully without throwing", () => {
  const securityErrorStorage = {
    getItem() {
      const err = new Error("Access denied");
      err.name = "SecurityError";
      throw err;
    },
    setItem() {
      const err = new Error("Quota exceeded");
      err.name = "QuotaExceededError";
      throw err;
    },
  };

  withMockWindowStorage(securityErrorStorage, () => {
    const trips = loadPlannerTrips();
    assert.equal(trips.length, PLANNER_SEED_TRIPS.length);
    assert.equal(savePlannerTrips(trips), false);
    const custom = loadCustomPlannerPlaces();
    assert.equal(Object.keys(custom).length, 0);
    assert.equal(saveCustomPlannerPlaces(custom), false);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. URL Sanitization, Prototype Key Shield, Hashes & #app Redirect Guard
// ═══════════════════════════════════════════════════════════════════════════

test("sanitizePlannerUrl blocks XSS, protocol-relative, backslash, http, control-char, and oversized URLs", () => {
  const blockedUrls = [
    "",
    "   ",
    null,
    undefined,
    123,
    "javascript:alert(1)",
    "JAVASCRIPT:void(0)",
    "  javascript:alert(document.domain)",
    "data:text/html,<script>alert(1)</script>",
    "data:image/svg+xml,<svg onload=alert(1)>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "ftp://example.com/a",
    "http://evil.example/phish",
    "http://savvy.jeezlabs.io/explore",
    "//evil.example/phish",
    "///evil.example/phish",
    "/\\evil.example/phish", // Frozen Overlord Replay Seed #2
    "/explore\\evil", // Frozen Overlord Replay Seed #2
    "/explore\nSet-Cookie: a=1",
    "/explore\r\nHeader: 1",
    "/explore\u0000null",
    `/${"a".repeat(600)}`,
    `https://example.com/${"a".repeat(600)}`,
    "relative/no-leading-slash",
  ];
  for (const bad of blockedUrls) {
    assert.equal(
      sanitizePlannerUrl(bad),
      undefined,
      `sanitizePlannerUrl must reject hostile URL: ${JSON.stringify(bad)}`,
    );
  }

  const allowedUrls = [
    ["/explore/tokyo", "/explore/tokyo"],
    ["/zh-tw/travel/shanghai-benbang?place=lan-xin", "/zh-tw/travel/shanghai-benbang?place=lan-xin"],
    ["/metro/longshan-temple#shop-xiaowang", "/metro/longshan-temple#shop-xiaowang"],
    ["https://www.exchangerate-api.com/", "https://www.exchangerate-api.com/"],
    ["  https://savvy.jeezlabs.io/explore?tab=planner  ", "https://savvy.jeezlabs.io/explore?tab=planner"],
  ];
  for (const [input, expected] of allowedUrls) {
    assert.equal(sanitizePlannerUrl(input), expected);
  }
});

test("parsePlannerHashRoute, buildAppRedirectUrl & resolveExploreTabState handle malformed URIs, proto keys, and #app lang preservation", () => {
  for (const badHash of [
    "",
    "#",
    "#   ",
    "#unknown",
    "#trip/",
    "#trip/%E0%A4%A",
    "#trip/%",
    "#trip/%ZZ",
    "#trip/__proto__",
    "#trip/constructor",
    "#trip/prototype",
    "#trip/toString",
    `#trip/${"x".repeat(200)}`,
  ]) {
    assert.equal(parsePlannerHashRoute(badHash), null, `expected null for hash ${badHash}`);
  }

  assert.deepEqual(parsePlannerHashRoute("#app"), { kind: "app" });
  assert.deepEqual(parsePlannerHashRoute("#APP?from=nav"), { kind: "app" });
  assert.deepEqual(parsePlannerHashRoute("#trips"), { kind: "trips" });
  assert.deepEqual(parsePlannerHashRoute("#planner"), { kind: "trips" });
  assert.deepEqual(parsePlannerHashRoute("#new-trip"), { kind: "new-trip" });
  assert.deepEqual(parsePlannerHashRoute("#trip/shanghai-walk"), { kind: "trip", tripId: "shanghai-walk" });
  assert.deepEqual(parsePlannerHashRoute("#trip/shanghai-walk?day=2"), { kind: "trip", tripId: "shanghai-walk" });
  assert.deepEqual(parsePlannerHashRoute("#trip/%E5%8F%B0%E5%8C%97"), { kind: "trip", tripId: "台北" });
  // Frozen Overlord Replay Seed #4b: case-insensitive #TRIP/<id>
  assert.deepEqual(parsePlannerHashRoute("#TRIP/shanghai-walk"), { kind: "trip", tripId: "shanghai-walk" });

  // #app redirect routes to /app, preserves supported ?lang=, and strips tab=planner / #app
  assert.equal(buildAppRedirectUrl(""), "/app");
  assert.equal(buildAppRedirectUrl("?tab=planner"), "/app");
  assert.equal(buildAppRedirectUrl("?tab=planner&lang=zh-TW"), "/app");
  assert.equal(buildAppRedirectUrl("?tab=planner&lang=zh-Hant"), "/app");
  assert.equal(buildAppRedirectUrl("?tab=planner&lang=ja"), "/app?lang=ja");
  assert.equal(buildAppRedirectUrl("?tab=planner&lang=ja_JP"), "/app?lang=ja");
  assert.equal(buildAppRedirectUrl("?tab=planner&lang=en-US"), "/app?lang=en");
  assert.equal(buildAppRedirectUrl("?tab=planner&lang=zh-CN"), "/app?lang=zh-Hans");
  assert.equal(buildAppRedirectUrl("?tab=planner&lang=ko_KR"), "/app?lang=ko");
  assert.equal(buildAppRedirectUrl("?tab=planner&lang=fr"), "/app");

  assert.deepEqual(resolveExploreTabState("?tab=planner&lang=ja", "#app"), {
    kind: "redirect",
    to: "/app?lang=ja",
  });
  assert.deepEqual(resolveExploreTabState("?tab=planner", ""), {
    kind: "tab",
    tab: "planner",
    hashRoute: null,
  });
  assert.deepEqual(resolveExploreTabState("", "#trip/taipei-food"), {
    kind: "tab",
    tab: "planner",
    hashRoute: { kind: "trip", tripId: "taipei-food" },
  });
  assert.deepEqual(resolveExploreTabState("?city=tokyo", ""), {
    kind: "tab",
    tab: "discover",
    hashRoute: null,
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. Frozen Overlord Gate 2 Replay Seeds (Real Bugs Found in Audit)
// ═══════════════════════════════════════════════════════════════════════════

test("Overlord Replay Seed #1 (seed-note-live-space): updateTripStopNote preserves trailing spaces during live typing so multi-word notes work", () => {
  let trips = cloneSeedTrips();
  // Simulate typing "Best ramen" character by character into controlled <input onChange>
  const typed = "Best ramen";
  let acc = "";
  for (const ch of typed) {
    acc += ch;
    trips = updateTripStopNote(trips, "shanghai-walk", "wukang", acc);
    const stored = trips[0].notes?.wukang ?? "";
    assert.equal(
      stored,
      acc,
      `live note typing dropped character at ${JSON.stringify(acc)} -> got ${JSON.stringify(stored)}`,
    );
  }
  // Whitespace-only clears note key cleanly
  trips = updateTripStopNote(trips, "shanghai-walk", "wukang", "   ");
  assert.equal(trips[0].notes?.wukang, undefined);
});

test("Overlord Replay Seed #3 (seed-surrogate-truncate): sanitizePlannerText never splits UTF-16 emoji surrogate pairs", () => {
  const inputs = [
    `a${"🍜".repeat(45)}`,
    `${"🏯".repeat(25)}`,
    `台北${"👨‍👩‍👧‍👦".repeat(20)}`,
    `x${"🧋".repeat(80)}`,
  ];
  for (const input of inputs) {
    for (const maxLen of [1, 5, 40, 80, 140]) {
      const out = sanitizePlannerText(input, maxLen);
      assert.ok(out.length <= maxLen, `exceeded maxLen=${maxLen}: ${out.length}`);
      assert.equal(
        hasLoneSurrogate(out),
        false,
        `lone UTF-16 surrogate leaked for maxLen=${maxLen} on ${input.slice(0, 10)}`,
      );
    }
  }
});

test("Overlord Replay Seed #4 (seed-trimmed-ids): mutations trim valid tripId & stopId consistently", () => {
  const trips = cloneSeedTrips();
  const removed = removeStopFromTripDay(trips, " shanghai-walk ", 0, " wukang ");
  assert.equal(
    removed[0].days[0].includes("wukang"),
    false,
    "removeStopFromTripDay must trim tripId and stopId before matching",
  );
  const deleted = deletePlannerTrip(trips, " taipei-food ");
  assert.equal(deleted.length, 1);
  assert.equal(deleted[0].id, "shanghai-walk");
});

test("Overlord Replay Seed #5 (seed-append-full-day0 & empty-trips recovery): appendVerifiedPlaceToPlanner never silently drops stops or leaves unsanitized metadata", () => {
  // Case A: empty trips [] -> creates fresh trip and persists place
  const emptyMem = makeMemoryStorage({ [PLANNER_STORAGE_KEY]: "[]" });
  withMockWindowStorage(emptyMem, () => {
    const res = appendVerifiedPlaceToPlanner({
      id: "svp_kyoto_1",
      name: "  京都拉麵\u0000 ",
      nameEn: "  Kyoto Ramen\u0007 ".repeat(20),
      city: "京都",
      cityEn: "Kyoto\u0000City".repeat(15),
      note: "濃郁雞白湯",
      address: "Kyoto\u0000".repeat(60),
      guideUrl: "/place/kyoto-ramen",
      guideTitle: "Guide\u0007".repeat(40),
    });
    assert.ok(res.tripId.length > 0);
    assert.equal(res.alreadyPresent, false);
    const savedTrips = loadPlannerTrips();
    assert.equal(savedTrips.length, 1);
    assert.equal(savedTrips[0].days[0].includes("svp_kyoto_1"), true);
    const savedCustom = loadCustomPlannerPlaces();
    assert.ok(!/[\u0000-\u001F\u007F]/.test(savedCustom.svp_kyoto_1.nameEn ?? ""));
    assert.ok((savedCustom.svp_kyoto_1.nameEn ?? "").length <= MAX_TRIP_TITLE_LEN);
    assert.ok((savedCustom.svp_kyoto_1.cityEn ?? "").length <= MAX_TRIP_CITY_LEN);
    assert.ok((savedCustom.svp_kyoto_1.address ?? "").length <= 160);
    assert.ok((savedCustom.svp_kyoto_1.guideTitle ?? "").length <= MAX_TRIP_TITLE_LEN);
  });

  // Case B: Day 0 already at MAX_STOPS_PER_DAY (50) -> must overflow into Day 1 (or append a day), NOT silently drop!
  const fullDayTrip = {
    id: "full-day0",
    title: "滿載台北",
    city: "台北",
    image: null,
    days: [Array.from({ length: MAX_STOPS_PER_DAY }, (_, i) => `stop-${i}`)],
  };
  const fullMem = makeMemoryStorage({ [PLANNER_STORAGE_KEY]: JSON.stringify([fullDayTrip]) });
  withMockWindowStorage(fullMem, () => {
    const res = appendVerifiedPlaceToPlanner({
      id: "svp_overflow_51",
      name: "第51家好店",
      city: "台北",
      note: "必點",
    });
    assert.equal(res.tripId, "full-day0");
    assert.equal(res.alreadyPresent, false);
    const savedTrips = loadPlannerTrips();
    const hasStop = savedTrips[0].days.some((day) => day.includes("svp_overflow_51"));
    assert.equal(hasStop, true, "appendVerifiedPlaceToPlanner must not silently drop stop when Day 0 is full");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. Rapid Creation, FX Math Extremes & Cover/Pocket City Resolution
// ═══════════════════════════════════════════════════════════════════════════

test("createPlannerTrip guarantees unique IDs under 50 rapid same-ms calls and clamps hostile daysCount", () => {
  let trips = cloneSeedTrips();
  const seen = new Set(trips.map((t) => t.id));
  for (let i = 0; i < 50; i += 1) {
    const res = createPlannerTrip(trips, {
      title: `Rapid Trip ${i}`,
      city: "東京",
      daysCount: i % 5 === 0 ? Number.NaN : i % 5 === 1 ? Number.POSITIVE_INFINITY : i % 5 === 2 ? -10 : i % 5 === 3 ? 999 : 3,
    });
    assert.ok(res.created, `trip ${i} must be created`);
    assert.equal(seen.has(res.created.id), false, `duplicate trip ID ${res.created.id}`);
    seen.add(res.created.id);
    assert.ok(res.created.days.length >= 1 && res.created.days.length <= MAX_DAYS_PER_TRIP);
    trips = res.trips;
  }

  // Whitespace-only or control-only titles are rejected cleanly
  for (const badTitle of ["", "   ", "\t\n\u0000"]) {
    const res = createPlannerTrip(trips, { title: badTitle, city: "台北", daysCount: 2 });
    assert.equal(res.created, null);
    assert.equal(res.trips.length, trips.length);
  }
});

test("convertCurrency is finite, non-negative, bounded at MAX_FX_AMOUNT, and resilient to hostile inputs", () => {
  for (const from of PLANNER_CURRENCIES) {
    for (const to of PLANNER_CURRENCIES) {
      for (const bad of ["", "abc", "-50", "-0", "0", "NaN", "Infinity", "-Infinity"]) {
        const out = convertCurrency(bad, from, to);
        assert.equal(out, to === "JPY" ? "0" : "0.00", `bad amount ${bad} (${from}->${to}) -> ${out}`);
      }
      const capped = convertCurrency("1e308", from, to);
      const atMax = convertCurrency(String(MAX_FX_AMOUNT), from, to);
      assert.equal(capped, atMax, `1e308 must clamp to MAX_FX_AMOUNT for ${from}->${to}`);
      assert.equal(capped.includes("NaN") || capped.includes("Infinity"), false);
    }
  }
  // Hostile currency codes never crash or pull Object.prototype
  for (const badCode of [...PROTO_KEYS, "BTC", ""]) {
    assert.equal(convertCurrency("100", badCode, "TWD"), "0.00");
    assert.equal(convertCurrency("100", "TWD", badCode), "0.00");
  }
});

test("resolvePocketCityScene, resolvePocketCityPreview & resolveTripCover reject unsafe trip images and cover all 9 cities", () => {
  for (const [city, expected] of [
    ["上海", "Shanghai"],
    ["臺北市", "Taipei"],
    ["東京", "Tokyo"],
    ["北京", "Beijing"],
    ["京都", "Kyoto"],
    ["重慶", "Chongqing"],
    ["首爾", "Seoul"],
    ["Los Angeles", "Los-Angeles"],
    ["New York", "New-York"],
  ]) {
    const scene = resolvePocketCityScene(city);
    assert.equal(scene, expected);
    const preview = resolvePocketCityPreview(
      { id: "t1", title: "Test", city, days: [[]], image: "javascript:alert(1)" },
      scene,
    );
    assert.equal(preview.htmlHref, `/trips/pocket-city/${scene}/index.html`);
    assert.ok(preview.previewImg.startsWith("/"), `previewImg must be root-relative: ${preview.previewImg}`);
    if (scene === "Shanghai" || scene === "Taipei") {
      assert.equal(preview.previewImg, `/trips/pocket-city/${scene}/still.png`);
    } else {
      assert.equal(preview.previewImg.endsWith("/still.png"), false);
    }
  }
  const unknownCover = resolveTripCover({
    id: "t2",
    title: "Mystery",
    city: "Reykjavik",
    image: "javascript:alert(1)",
    days: [[]],
  });
  assert.equal(unknownCover.src, "/assets/editorial/city-taipei.webp");
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. Overlord Gate 2 — 200-Step Deterministic State-Machine Fuzzer
// ═══════════════════════════════════════════════════════════════════════════

test("Overlord Gate 2 fuzzer: 200 seeded adversarial state-machine transitions preserve every trip/day/stop/storage invariant", () => {
  const rng = createRng(0x0fe2102d);
  const seedStopIds = PLANNER_SEED_PLACES.map((p) => p.id);
  const hostileIds = [...PROTO_KEYS, "", "   ", "stop-x", " stop-y ", "wukang", "anfu", "custom-1"];
  const hostileNotes = [
    "",
    "   ",
    "Best ramen ",
    "必點紅燒肉\u0000\u0007排隊",
    `a${"🍜".repeat(80)}`,
    "x".repeat(300),
  ];

  let trips = cloneSeedTrips();

  function assertAllInvariants(list, step) {
    const ids = new Set();
    for (const trip of list) {
      assert.ok(isSafePlannerKey(trip.id), `step ${step}: unsafe trip id ${trip.id}`);
      assert.equal(ids.has(trip.id), false, `step ${step}: duplicate trip id ${trip.id}`);
      ids.add(trip.id);
      assert.ok(trip.title.length > 0 && trip.title.length <= MAX_TRIP_TITLE_LEN, `step ${step}: bad title`);
      assert.equal(hasLoneSurrogate(trip.title), false, `step ${step}: lone surrogate in title`);
      assert.ok(trip.days.length >= 1 && trip.days.length <= MAX_DAYS_PER_TRIP, `step ${step}: days out of bounds`);
      for (const day of trip.days) {
        assert.ok(day.length <= MAX_STOPS_PER_DAY, `step ${step}: stops/day exceeded`);
        assert.equal(new Set(day).size, day.length, `step ${step}: duplicate stop in day`);
        for (const s of day) {
          assert.ok(isSafePlannerKey(s), `step ${step}: unsafe stop id ${s}`);
        }
      }
      if (trip.notes) {
        for (const [k, v] of Object.entries(trip.notes)) {
          assert.ok(isSafePlannerKey(k), `step ${step}: unsafe note key ${k}`);
          assert.ok(v.length <= MAX_STOP_NOTE_LEN, `step ${step}: note too long`);
          assert.equal(/[\u0000-\u001F\u007F]/.test(v), false, `step ${step}: control char in note`);
          assert.equal(hasLoneSurrogate(v), false, `step ${step}: lone surrogate in note`);
        }
      }
    }
    assert.equal(Object.prototype.polluted, undefined, `step ${step}: Object.prototype polluted`);
  }

  for (let step = 0; step < 200; step += 1) {
    const op = Math.floor(rng() * 8);
    const targetTrip = trips.length > 0 ? pick(rng, trips) : null;
    const tripId = targetTrip && rng() < 0.8 ? targetTrip.id : pick(rng, hostileIds);

    if (op === 0 || (trips.length === 0 && op < 3)) {
      const res = createPlannerTrip(trips, {
        title: rng() < 0.75 ? `Trip ${step} 🍜` : pick(rng, ["", "   ", `a${"🍜".repeat(50)}`]),
        city: pick(rng, ["台北", "上海", "東京", "", "京都".repeat(30)]),
        daysCount: pick(rng, [-3, 0, 1, 2, 7, 40, Number.NaN]),
      });
      trips = res.trips;
    } else if (op === 1) {
      trips = deletePlannerTrip(trips, tripId);
    } else if (op === 2) {
      trips = addDayToTrip(trips, tripId);
    } else if (op === 3) {
      const dayIdx = pick(rng, [-1, 0, 1, 2, 99, Number.NaN, 0.5]);
      const stopId = rng() < 0.6 ? pick(rng, seedStopIds) : pick(rng, hostileIds);
      trips = addStopToTripDay(trips, tripId, dayIdx, stopId);
    } else if (op === 4) {
      const dayIdx = pick(rng, [-1, 0, 1, 50]);
      const stopIdx = pick(rng, [-1, 0, 1, 2, 99, Number.NaN]);
      const delta = rng() < 0.5 ? -1 : 1;
      trips = reorderStopInTripDay(trips, tripId, dayIdx, stopIdx, delta);
    } else if (op === 5) {
      const dayIdx = pick(rng, [-1, 0, 1, 50]);
      const stopId = rng() < 0.6 ? pick(rng, seedStopIds) : pick(rng, hostileIds);
      trips = removeStopFromTripDay(trips, tripId, dayIdx, stopId);
    } else if (op === 6) {
      const stopId = rng() < 0.6 ? pick(rng, seedStopIds) : pick(rng, hostileIds);
      trips = updateTripStopNote(trips, tripId, stopId, pick(rng, hostileNotes));
    } else {
      // Full JSON round-trip persistence check
      const roundTripped = parseStoredTrips(JSON.stringify(trips));
      assert.equal(roundTripped.length, trips.length, `step ${step}: round-trip trip count drift`);
      trips = roundTripped;
    }

    assertAllInvariants(trips, step);
  }
});
