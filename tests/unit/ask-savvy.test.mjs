import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
      if (!existsSync(base)) {
        for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
          if (existsSync(base + ext)) {
            return { url: pathToFileURL(base + ext).href, shortCircuit: true };
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  ASK_SAVVY_SCENARIO_CONFIGS,
  BUNDLED_TRAVEL_GUIDES,
  buildEditorialSaveKey,
  isValidAskSavvyCoord,
  loadAskSavvyDataset,
  resolveAskSavvyGuideHref,
} = await import("../../app/lib/ask-savvy-data.ts");

const {
  askSavvyReducer,
  beginScenarioTransition,
  canGoBack,
  createInitialAskSavvyState,
  getFocusedPlace,
  getSelectedPlaces,
  getSelectedStops,
  getStopOrderForPlace,
  getVisiblePlaces,
} = await import("../../app/lib/ask-savvy-state.ts");

const {
  getPlannerWorkspaceHref,
  inspectPlannerTarget,
  retryFailedPlannerSave,
  savePlacesToPlanner,
  toPlannerPlace,
} = await import("../../app/lib/ask-savvy-planner.ts");

const {
  ASK_SAVVY_I18N,
  ASK_SAVVY_LOCALES,
  announceAskSavvyResults,
  announceAskSavvySelection,
  formatSaveResultSummary,
  formatTargetTripNotice,
  getAskSavvyCopy,
} = await import("../../app/lib/ask-savvy-i18n.ts");

const {
  ASK_SAVVY_EFFECTIVE_SAVE_SESSION_KEY,
  ASK_SAVVY_EVENT_NAMES,
  buildAskSavvyTelemetryEvent,
  emitAskSavvyTelemetry,
  resetAskSavvySessionTelemetry,
  resolveAskSavvyBeaconUrl,
} = await import("../../app/lib/ask-savvy-telemetry.ts");

const {
  MAX_DAYS_PER_TRIP,
  MAX_STOPS_PER_DAY,
  PLANNER_CUSTOM_PLACES_KEY,
  PLANNER_STORAGE_KEY,
  appendVerifiedPlaceToPlanner,
  parseStoredCustomPlaces,
  parseStoredTrips,
} = await import("../../app/explore/planner-data.ts");

const { validateAskSavvyConfig } = await import("../../scripts/check-ask-savvy.mjs");

// Source placeIds from content/travel/taipei-jingmei-food.json
const ID_GOOSE = "ChIJDWYf2gCqQjQRhOuzzigcwNc"; // #1
const ID_MINT_PASTA = "ChIJr1cQsgCqQjQRyN_8_vfFBm0"; // #2
const ID_AZHI = "ChIJUxwRvQCqQjQRXRb5ECjKGQA"; // #3
const ID_DANBING = "ChIJO-WduACqQjQRy7ZXvksgQMk"; // #4
const ID_TOKYO_CURRY = "ChIJ4SfdAdmrQjQRJ5tqyD-nHGI"; // #5
const ID_P_COFFEE = "ChIJyVzDaQCrQjQR2-G3NTj82TI"; // #6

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

// ═══════════════════════════════════════════════════════════════════════════
// 1. Data Loading, Missing-Guide Exclusion, Save Key Invariance & Coords Split
// ═══════════════════════════════════════════════════════════════════════════

test("loadAskSavvyDataset loads Jingmei 6 places with immutable ed-<slug>-<originalIndex> save keys", () => {
  const dataset = loadAskSavvyDataset({ locale: "zh-Hant" });
  const guide = dataset.guidesBySlug["taipei-jingmei-food"];

  assert.ok(guide, "taipei-jingmei-food guide must load");
  assert.equal(guide.totalPlacesCount, 6);
  assert.equal(guide.mappedPlacesCount, 6);
  assert.equal(guide.guideHref, "/zh-tw/travel/taipei-jingmei-food");
  assert.equal(guide.city, "台北");
  assert.equal(guide.cityEn, "Taipei");

  // Exact 1-based save keys matching InteractivePhotoMap & TravelGuideViews
  assert.equal(dataset.placesById[ID_GOOSE].saveKey, "ed-taipei-jingmei-food-1");
  assert.equal(dataset.placesById[ID_MINT_PASTA].saveKey, "ed-taipei-jingmei-food-2");
  assert.equal(dataset.placesById[ID_AZHI].saveKey, "ed-taipei-jingmei-food-3");
  assert.equal(dataset.placesById[ID_DANBING].saveKey, "ed-taipei-jingmei-food-4");
  assert.equal(dataset.placesById[ID_TOKYO_CURRY].saveKey, "ed-taipei-jingmei-food-5");
  assert.equal(dataset.placesById[ID_P_COFFEE].saveKey, "ed-taipei-jingmei-food-6");

  // Entry chips explicitly name Jingmei
  assert.ok(dataset.entryScenarioIds.includes("jingmei_all"));
  assert.equal(dataset.scenariosById["jingmei_all"].label, "景美有什麼好吃的？");
});

test("loadAskSavvyDataset returns strictly RSC-serializable plain objects (zero null-prototype maps)", () => {
  function assertPlainRscSerializable(value, path = "dataset") {
    if (value === null || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach((item, idx) => assertPlainRscSerializable(item, `${path}[${idx}]`));
      return;
    }
    assert.equal(
      Object.getPrototypeOf(value),
      Object.prototype,
      `${path} must be a plain object (Object.prototype) for React Server Component serialization`,
    );
    for (const [k, v] of Object.entries(value)) {
      assertPlainRscSerializable(v, `${path}.${k}`);
    }
  }

  for (const locale of ASK_SAVVY_LOCALES) {
    assertPlainRscSerializable(loadAskSavvyDataset({ locale }), `dataset(${locale})`);
  }
});

test("missing guide file (e.g., taipei-liuzhangli-food) is NEVER exposed, and works cleanly once provided", () => {
  const liuzhangliConfig = {
    id: "liuzhangli_all",
    guideSlug: "taipei-liuzhangli-food",
    isEntry: true,
    selectionAction: "browse",
    visibleMode: "guide-all",
    mapViewportMode: "all-visible",
    candidatePlaceIds: ["LZL_BEEF_NOODLE", "LZL_PASSER_COFFEE"],
    primaryPlaceId: "LZL_BEEF_NOODLE",
    nextScenarioIds: [],
    label: {
      "zh-Hant": "六張犁有什麼好吃的？",
      "zh-Hans": "六张犁有什么好吃的？",
      en: "What's good in Liuzhangli?",
      ja: "六張犁のおすすめは？",
      ko: "류장리 맛집 추천",
    },
    answer: {
      "zh-Hant": "六張犁精選 2 家。",
      "zh-Hans": "六张犁精选 2 家。",
      en: "2 curated picks in Liuzhangli.",
      ja: "六張犁の2軒。",
      ko: "류장리 2곳.",
    },
  };

  // Without taipei-liuzhangli-food in guidesBySlug -> scenario MUST NOT appear
  const withoutGuide = loadAskSavvyDataset({
    locale: "zh-Hant",
    scenarioConfigs: [...ASK_SAVVY_SCENARIO_CONFIGS, liuzhangliConfig],
  });
  assert.equal(withoutGuide.scenariosById["liuzhangli_all"], undefined);
  assert.equal(withoutGuide.entryScenarioIds.includes("liuzhangli_all"), false);

  // With taipei-liuzhangli-food provided -> loads seamlessly
  const mockLiuzhangliGuide = {
    slug: "taipei-liuzhangli-food",
    stationSlug: "liuzhangli",
    title: "六張犁站｜在地吃這 2 家",
    region: "台灣",
    city: "台北",
    places: [
      {
        name: "老宋記真善美牛肉麵",
        placeId: "LZL_BEEF_NOODLE",
        curation: "招牌牛肉麵",
        localAddress: "台北市大安區安居街47號",
        lat: 25.021,
        lng: 121.554,
      },
      {
        name: "passer",
        placeId: "LZL_PASSER_COFFEE",
        curation: "手沖咖啡",
        localAddress: "台北市大安區和平東路三段",
        // Deliberately omit lat/lng to verify total vs mapped count separation!
      },
    ],
  };

  const withGuide = loadAskSavvyDataset({
    locale: "zh-Hant",
    guidesBySlug: {
      ...BUNDLED_TRAVEL_GUIDES,
      "taipei-liuzhangli-food": mockLiuzhangliGuide,
    },
    scenarioConfigs: [...ASK_SAVVY_SCENARIO_CONFIGS, liuzhangliConfig],
  });

  assert.ok(withGuide.scenariosById["liuzhangli_all"]);
  assert.ok(withGuide.entryScenarioIds.includes("liuzhangli_all"));
  const lzlGuide = withGuide.guidesBySlug["taipei-liuzhangli-food"];
  assert.equal(lzlGuide.totalPlacesCount, 2);
  assert.equal(lzlGuide.mappedPlacesCount, 1);
  assert.equal(withGuide.placesById["LZL_PASSER_COFFEE"].hasValidCoords, false);
  assert.equal(withGuide.placesById["LZL_PASSER_COFFEE"].saveKey, "ed-taipei-liuzhangli-food-2");
});

test("coordinate validator rejects NaN, Infinity, Null Island, and out-of-range coords", () => {
  assert.equal(isValidAskSavvyCoord(24.9948, 121.5424), true);
  assert.equal(isValidAskSavvyCoord(0, 0), false);
  assert.equal(isValidAskSavvyCoord(NaN, 121.5), false);
  assert.equal(isValidAskSavvyCoord(25, Infinity), false);
  assert.equal(isValidAskSavvyCoord(91, 121.5), false);
  assert.equal(isValidAskSavvyCoord(25, 181), false);
  assert.equal(isValidAskSavvyCoord(undefined, 121.5), false);
});

test("switching language preserves original shop names, marks missing translations, and never changes recommended city", () => {
  for (const locale of ASK_SAVVY_LOCALES) {
    const ds = loadAskSavvyDataset({ locale });
    const guide = ds.guidesBySlug["taipei-jingmei-food"];
    assert.equal(guide.cityEn, "Taipei", `locale ${locale} must keep recommended city as Taipei`);

    const curry = ds.placesById[ID_TOKYO_CURRY];
    const coffee = ds.placesById[ID_P_COFFEE];
    assert.equal(curry.originalName, "東京廚房");
    assert.equal(coffee.originalName, "P. COFFEE ROASTER");

    if (locale === "en" || locale === "ja" || locale === "ko") {
      assert.equal(
        curry.isOriginalLanguageFallback,
        true,
        `locale ${locale} must flag missing translation as original language`,
      );
      assert.equal(guide.guideHref, "/zh-tw/travel/taipei-jingmei-food");
    } else if (locale === "zh-Hans") {
      assert.equal(curry.isOriginalLanguageFallback, false);
      assert.equal(guide.guideHref, "/zh-cn/travel/taipei-jingmei-food");
    } else {
      assert.equal(curry.isOriginalLanguageFallback, false);
      assert.equal(guide.guideHref, "/zh-tw/travel/taipei-jingmei-food");
    }
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. State Machine Transitions, Focus vs Selection, Back/Reset, Token Guard
// ═══════════════════════════════════════════════════════════════════════════

test("core Spec Section 8 flow: Jingmei 6 places -> 想吃咖哩 (東京廚房) -> 加一間咖啡店 (P. COFFEE ROASTER)", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  let state = createInitialAskSavvyState();

  // Step 1: Click "景美有什麼好吃的？"
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_all" }, ds);
  assert.equal(state.status, "ready");
  assert.equal(getVisiblePlaces(state, ds).length, 6);
  assert.equal(state.mapViewportMode, "all-visible");
  assert.deepEqual(state.selectedPlaceIds, []);

  // Focusing a pin / stepping cards ONLY changes focus, never selected list
  state = askSavvyReducer(state, { type: "FOCUS_PLACE", placeId: ID_DANBING }, ds);
  assert.equal(state.focusedPlaceId, ID_DANBING);
  assert.deepEqual(state.selectedPlaceIds, []);

  state = askSavvyReducer(state, { type: "STEP_CARD", delta: 1 }, ds);
  assert.equal(state.focusedPlaceId, ID_TOKYO_CURRY);
  assert.deepEqual(state.selectedPlaceIds, []);

  // Step 2: Click "想吃咖哩" -> focuses & selects 東京廚房 as Stop 1
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_curry" }, ds);
  assert.equal(getFocusedPlace(state, ds)?.originalName, "東京廚房");
  assert.deepEqual(state.selectedPlaceIds, [ID_TOKYO_CURRY]);
  assert.equal(getStopOrderForPlace(state, ID_TOKYO_CURRY), 1);

  // Step 3: Click "加一間咖啡店" -> keeps 東京廚房 as Stop 1, adds P. COFFEE ROASTER as Stop 2, focuses P. COFFEE ROASTER
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_add_coffee" }, ds);
  assert.equal(getFocusedPlace(state, ds)?.originalName, "P. COFFEE ROASTER");
  assert.deepEqual(state.selectedPlaceIds, [ID_TOKYO_CURRY, ID_P_COFFEE]);
  assert.equal(state.mapViewportMode, "selected");

  const stops = getSelectedStops(state, ds);
  assert.deepEqual(stops, [
    { placeId: ID_TOKYO_CURRY, saveKey: "ed-taipei-jingmei-food-5", order: 1 },
    { placeId: ID_P_COFFEE, saveKey: "ed-taipei-jingmei-food-6", order: 2 },
  ]);
});

test("replace Stop 1 keeps non-duplicate Stop 2, deduplicates if replacing with Stop 2, and remove re-indexes 1..N", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  let state = createInitialAskSavvyState();
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_curry" }, ds);
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_add_coffee" }, ds);

  // Replace Stop 1 with 鵝媽媽 -> Stop 1 becomes 鵝媽媽, Stop 2 stays P. COFFEE ROASTER
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_swap_goose" }, ds);
  assert.deepEqual(state.selectedPlaceIds, [ID_GOOSE, ID_P_COFFEE]);
  assert.deepEqual(getSelectedStops(state, ds), [
    { placeId: ID_GOOSE, saveKey: "ed-taipei-jingmei-food-1", order: 1 },
    { placeId: ID_P_COFFEE, saveKey: "ed-taipei-jingmei-food-6", order: 2 },
  ]);

  // Replacing Stop 1 with P. COFFEE ROASTER (which is already Stop 2) must deduplicate
  const deduped = askSavvyReducer(
    state,
    { type: "SELECT_PLACE", placeId: ID_P_COFFEE, mode: "replace-first" },
    ds,
  );
  assert.deepEqual(deduped.selectedPlaceIds, [ID_P_COFFEE]);

  // Removing Stop 1 re-indexes remaining Stop 2 -> Stop 1, while saveKey stays ed-taipei-jingmei-food-6!
  const afterRemove = askSavvyReducer(
    state,
    { type: "REMOVE_SELECTED_PLACE", placeId: ID_GOOSE },
    ds,
  );
  assert.deepEqual(afterRemove.selectedPlaceIds, [ID_P_COFFEE]);
  assert.deepEqual(getSelectedStops(afterRemove, ds), [
    { placeId: ID_P_COFFEE, saveKey: "ed-taipei-jingmei-food-6", order: 1 },
  ]);
  assert.equal(getSelectedPlaces(afterRemove, ds)[0].place.saveKey, "ed-taipei-jingmei-food-6");
});

test("back one turn restores earlier state, zero-results preserves selected places, and reset does not touch planner", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  let state = createInitialAskSavvyState();
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_all" }, ds);
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_curry" }, ds);
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_add_coffee" }, ds);

  // Trigger zero-results -> selected places MUST remain intact
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_late_night_none" }, ds);
  assert.equal(state.status, "zero-results");
  assert.deepEqual(state.visiblePlaceIds, []);
  assert.deepEqual(state.selectedPlaceIds, [ID_TOKYO_CURRY, ID_P_COFFEE]);

  // Clear filter restores visible places while still keeping selected places
  const cleared = askSavvyReducer(state, { type: "CLEAR_FILTER" }, ds);
  assert.equal(cleared.status, "ready");
  assert.equal(cleared.visiblePlaceIds.length, 6);
  assert.deepEqual(cleared.selectedPlaceIds, [ID_TOKYO_CURRY, ID_P_COFFEE]);

  // Back one turn from zero-results restores jingmei_add_coffee state
  assert.equal(canGoBack(state), true);
  state = askSavvyReducer(state, { type: "GO_BACK" }, ds);
  assert.equal(state.status, "ready");
  assert.equal(state.activeScenarioId, "jingmei_add_coffee");
  assert.deepEqual(state.selectedPlaceIds, [ID_TOKYO_CURRY, ID_P_COFFEE]);

  // Back again restores jingmei_curry state (only 東京廚房 selected)
  state = askSavvyReducer(state, { type: "GO_BACK" }, ds);
  assert.equal(state.activeScenarioId, "jingmei_curry");
  assert.deepEqual(state.selectedPlaceIds, [ID_TOKYO_CURRY]);

  // Reset clears exploration only
  const reset = askSavvyReducer(state, { type: "RESET" }, ds);
  assert.equal(reset.status, "idle");
  assert.deepEqual(reset.selectedPlaceIds, []);
  assert.deepEqual(reset.visiblePlaceIds, []);
  assert.equal(canGoBack(reset), false);
});

test("rapid clicks & out-of-order async token protection: only last selection wins and reset is never overwritten", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  let state = createInitialAskSavvyState();
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_all" }, ds);

  // Start request A (curry), then rapidly start request B (coffee) before A finishes
  const reqA = beginScenarioTransition(state, "jingmei_curry", ds);
  state = reqA.state;
  assert.equal(state.status, "loading");
  assert.equal(state.visiblePlaceIds.length, 6, "loading must keep previous valid results visible");

  const reqB = beginScenarioTransition(state, "jingmei_add_coffee", ds);
  state = reqB.state;

  // Request B resolves first (valid latest token)
  state = askSavvyReducer(
    state,
    {
      type: "RESOLVE_SCENARIO_REQUEST",
      requestToken: reqB.requestToken,
      resetEpoch: reqB.resetEpoch,
      scenarioId: "jingmei_add_coffee",
    },
    ds,
  );
  assert.equal(state.status, "ready");
  assert.equal(state.activeScenarioId, "jingmei_add_coffee");
  assert.deepEqual(state.selectedPlaceIds, [ID_P_COFFEE]);

  // Stale Request A arrives LATE -> MUST be ignored!
  const afterStaleA = askSavvyReducer(
    state,
    {
      type: "RESOLVE_SCENARIO_REQUEST",
      requestToken: reqA.requestToken,
      resetEpoch: reqA.resetEpoch,
      scenarioId: "jingmei_curry",
    },
    ds,
  );
  assert.equal(afterStaleA.activeScenarioId, "jingmei_add_coffee");
  assert.deepEqual(afterStaleA.selectedPlaceIds, [ID_P_COFFEE]);

  // Start request C, then user hits RESET before C resolves -> stale C MUST NOT overwrite reset!
  const reqC = beginScenarioTransition(afterStaleA, "jingmei_curry", ds);
  let afterReset = askSavvyReducer(reqC.state, { type: "RESET" }, ds);
  assert.equal(afterReset.status, "idle");

  afterReset = askSavvyReducer(
    afterReset,
    {
      type: "RESOLVE_SCENARIO_REQUEST",
      requestToken: reqC.requestToken,
      resetEpoch: reqC.resetEpoch,
      scenarioId: "jingmei_curry",
    },
    ds,
  );
  assert.equal(afterReset.status, "idle");
  assert.deepEqual(afterReset.selectedPlaceIds, []);
  assert.equal(afterReset.activeScenarioId, null);
});

test("save key invariance property: saveKey stays ed-<slug>-<originalIndex> across arbitrary selection orders", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  const expectedKeys = new Map([
    [ID_GOOSE, "ed-taipei-jingmei-food-1"],
    [ID_MINT_PASTA, "ed-taipei-jingmei-food-2"],
    [ID_AZHI, "ed-taipei-jingmei-food-3"],
    [ID_DANBING, "ed-taipei-jingmei-food-4"],
    [ID_TOKYO_CURRY, "ed-taipei-jingmei-food-5"],
    [ID_P_COFFEE, "ed-taipei-jingmei-food-6"],
  ]);

  const permutations = [
    [ID_P_COFFEE, ID_TOKYO_CURRY],
    [ID_DANBING, ID_GOOSE, ID_AZHI],
    [ID_MINT_PASTA, ID_P_COFFEE, ID_GOOSE, ID_TOKYO_CURRY],
  ];

  for (const order of permutations) {
    let state = createInitialAskSavvyState();
    for (const pid of order) {
      state = askSavvyReducer(state, { type: "SELECT_PLACE", placeId: pid, mode: "append" }, ds);
    }
    const stops = getSelectedStops(state, ds);
    assert.equal(stops.length, order.length);
    stops.forEach((stop, idx) => {
      assert.equal(stop.order, idx + 1);
      assert.equal(stop.saveKey, expectedKeys.get(stop.placeId));
      assert.equal(toPlannerPlace(ds.placesById[stop.placeId]).id, expectedKeys.get(stop.placeId));
    });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. Planner Persistence, Read-Back Verification & All Failure / Edge Modes
// ═══════════════════════════════════════════════════════════════════════════

test("planner save on fresh browser, reload persistence, duplicate idempotency, and guide-page duplicate parity", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  const curry = ds.placesById[ID_TOKYO_CURRY];
  const coffee = ds.placesById[ID_P_COFFEE];
  const storage = makeMemoryStorage();

  // Pre-save inspection on blank browser identifies default Taipei trip
  const inspection = inspectPlannerTarget(curry.city, curry.cityEn, { locale: "zh-Hant", storage });
  assert.equal(inspection.kind, "existing-same-city");
  assert.equal(inspection.targetTripId, "taipei-food");
  assert.equal(inspection.isDefaultSeedTrip, true);

  // Save 2 selected places
  const firstReport = savePlacesToPlanner([curry, coffee], { locale: "zh-Hant", storage });
  assert.equal(firstReport.status, "saved");
  assert.equal(firstReport.added.length, 2);
  assert.equal(firstReport.alreadyExists.length, 0);
  assert.equal(firstReport.failed.length, 0);
  assert.equal(firstReport.targetTripId, "taipei-food");

  // Reload read-back confirms both places present once each, existing seed stops preserved
  const tripsAfterSave = parseStoredTrips(storage.getItem(PLANNER_STORAGE_KEY));
  const taipeiTrip = tripsAfterSave.find((t) => t.id === "taipei-food");
  assert.ok(taipeiTrip);
  const flatStops = taipeiTrip.days.flat();
  assert.equal(flatStops.filter((k) => k === "ed-taipei-jingmei-food-5").length, 1);
  assert.equal(flatStops.filter((k) => k === "ed-taipei-jingmei-food-6").length, 1);
  assert.ok(flatStops.includes("shop-xiaowang"), "existing stops must remain untouched");

  const customAfterSave = parseStoredCustomPlaces(storage.getItem(PLANNER_CUSTOM_PLACES_KEY));
  assert.equal(customAfterSave["ed-taipei-jingmei-food-5"].name, "東京廚房");
  assert.equal(customAfterSave["ed-taipei-jingmei-food-6"].name, "P. COFFEE ROASTER");

  // Second save click never duplicates
  const dupReport = savePlacesToPlanner([curry, coffee], { locale: "zh-Hant", storage });
  assert.equal(dupReport.status, "already-exists");
  assert.equal(dupReport.added.length, 0);
  assert.equal(dupReport.alreadyExists.length, 2);
  assert.equal(dupReport.failed.length, 0);

  // Adding the exact same place from InteractivePhotoMap on the original guide page must NOT duplicate!
  withMockWindowStorage(storage, () => {
    const guideAddResult = appendVerifiedPlaceToPlanner({
      id: buildEditorialSaveKey("taipei-jingmei-food", 5),
      name: curry.originalName,
      city: curry.city,
      note: curry.curation,
      address: curry.localAddress,
      image: curry.photoSrc ?? undefined,
      guideUrl: curry.guideHref,
      guideTitle: curry.guideTitle,
    });
    assert.equal(guideAddResult.alreadyPresent, true);
    assert.equal(guideAddResult.saved, true);
  });

  const tripsAfterGuideAdd = parseStoredTrips(storage.getItem(PLANNER_STORAGE_KEY));
  const stopsAfterGuideAdd = tripsAfterGuideAdd.find((t) => t.id === "taipei-food").days.flat();
  assert.equal(stopsAfterGuideAdd.filter((k) => k === "ed-taipei-jingmei-food-5").length, 1);
});

test("planner save when user has zero trips ([]) creates a new local trip and preserves existing notes on later saves", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  const curry = ds.placesById[ID_TOKYO_CURRY];
  const coffee = ds.placesById[ID_P_COFFEE];
  const storage = makeMemoryStorage({ [PLANNER_STORAGE_KEY]: "[]" });

  const inspection = inspectPlannerTarget(curry.city, curry.cityEn, { locale: "zh-Hant", storage });
  assert.equal(inspection.kind, "will-create-local");
  assert.match(formatTargetTripNotice("zh-Hant", inspection), /建立/);

  const report = savePlacesToPlanner([curry], { locale: "zh-Hant", storage });
  assert.equal(report.status, "saved");
  assert.equal(report.createdNewTrip, true);
  assert.equal(report.added.length, 1);

  // Add a user note and a 2nd day to the created trip, then save coffee -> days & notes MUST survive
  const trips = parseStoredTrips(storage.getItem(PLANNER_STORAGE_KEY));
  trips[0].days.push(["custom-day2-stop"]);
  trips[0].notes = { "ed-taipei-jingmei-food-5": "記得先私訊粉專訂位" };
  storage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(trips));

  const secondSave = savePlacesToPlanner([curry, coffee], { locale: "zh-Hant", storage });
  assert.equal(secondSave.status, "saved");
  assert.equal(secondSave.added.length, 1);
  assert.equal(secondSave.alreadyExists.length, 1);

  const reloaded = parseStoredTrips(storage.getItem(PLANNER_STORAGE_KEY));
  assert.equal(reloaded[0].days.length, 2);
  assert.deepEqual(reloaded[0].days[1], ["custom-day2-stop"]);
  assert.equal(reloaded[0].notes?.["ed-taipei-jingmei-food-5"], "記得先私訊粉專訂位");
});

test("planner cross-city protection: does NOT silently add Taipei spots to Shanghai-only trips", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  const curry = ds.placesById[ID_TOKYO_CURRY];
  const coffee = ds.placesById[ID_P_COFFEE];
  const shanghaiOnly = [
    {
      id: "shanghai-walk",
      title: "上海弄堂散步",
      city: "上海",
      days: [["wukang", "anfu"]],
      notes: { wukang: "早上光線最好" },
    },
  ];
  const storage = makeMemoryStorage({
    [PLANNER_STORAGE_KEY]: JSON.stringify(shanghaiOnly),
  });

  const inspection = inspectPlannerTarget(curry.city, curry.cityEn, { locale: "zh-Hant", storage });
  assert.equal(inspection.kind, "other-city-only");
  assert.deepEqual(inspection.otherCities, ["上海"]);
  assert.equal(inspection.plannerCreateHref, "/explore?tab=planner#new-trip");
  assert.match(formatTargetTripNotice("zh-Hant", inspection), /上海/);

  const report = savePlacesToPlanner([curry, coffee], { locale: "zh-Hant", storage });
  assert.equal(report.status, "cross-city-blocked");
  assert.equal(report.added.length, 0);
  assert.equal(report.failed.length, 2);
  assert.equal(report.failed[0].reason, "cross-city-blocked");

  // Shanghai trip must remain completely untouched
  const after = parseStoredTrips(storage.getItem(PLANNER_STORAGE_KEY));
  assert.equal(after.length, 1);
  assert.deepEqual(after[0].days, [["wukang", "anfu"]]);
  assert.equal(after[0].notes?.wukang, "早上光線最好");
});

test("planner full trip reports trip-full failure accurately without mutating existing stops", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  const curry = ds.placesById[ID_TOKYO_CURRY];
  const coffee = ds.placesById[ID_P_COFFEE];

  // Construct a completely full Taipei trip (MAX_DAYS_PER_TRIP x MAX_STOPS_PER_DAY)
  const fullDays = Array.from({ length: MAX_DAYS_PER_TRIP }, (_, d) =>
    Array.from({ length: MAX_STOPS_PER_DAY }, (_, s) => `filler-${d}-${s}`),
  );
  // Put curry inside Day 1 so we verify mixed alreadyExists + trip-full handling!
  fullDays[0][0] = curry.saveKey;

  const storage = makeMemoryStorage({
    [PLANNER_STORAGE_KEY]: JSON.stringify([
      {
        id: "taipei-full",
        title: "已滿台北行程",
        city: "台北",
        days: fullDays,
      },
    ]),
  });

  const report = savePlacesToPlanner([curry, coffee], { locale: "zh-Hant", storage });
  assert.equal(report.status, "partial");
  assert.equal(report.added.length, 0);
  assert.equal(report.alreadyExists.length, 1);
  assert.equal(report.alreadyExists[0].placeId, ID_TOKYO_CURRY);
  assert.equal(report.failed.length, 1);
  assert.equal(report.failed[0].place.placeId, ID_P_COFFEE);
  assert.equal(report.failed[0].reason, "trip-full");

  const summary = formatSaveResultSummary("zh-Hant", report);
  assert.match(summary, /新增 0 家/);
  assert.match(summary, /已存在 1 家/);
  assert.match(summary, /失敗 1 家/);
});

test("planner storage-blocked handles SecurityError/QuotaExceededError cleanly without throwing", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  const curry = ds.placesById[ID_TOKYO_CURRY];
  const coffee = ds.placesById[ID_P_COFFEE];

  const blockedStorage = {
    getItem() {
      throw new Error("SecurityError: storage disabled");
    },
    setItem() {
      throw new Error("SecurityError: storage disabled");
    },
  };

  const inspection = inspectPlannerTarget(curry.city, curry.cityEn, {
    locale: "zh-Hant",
    storage: blockedStorage,
  });
  assert.equal(inspection.kind, "storage-blocked");

  const report = savePlacesToPlanner([curry, coffee], {
    locale: "zh-Hant",
    storage: blockedStorage,
  });
  assert.equal(report.status, "storage-blocked");
  assert.equal(report.added.length, 0);
  assert.equal(report.failed.length, 2);
  assert.equal(report.sourceGuideHref, "/zh-tw/travel/taipei-jingmei-food");
  assert.match(formatSaveResultSummary("zh-Hant", report), /保存受限/);
});

test("partial 2nd-item failure + retryFailedPlannerSave retries ONLY failed 2nd item and confirms read-back", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  const curry = ds.placesById[ID_TOKYO_CURRY];
  const coffee = ds.placesById[ID_P_COFFEE];

  const backing = makeMemoryStorage();
  let tripsWrites = 0;
  let failNextTripWrite = true;

  const flakyStorage = {
    getItem(key) {
      return backing.getItem(key);
    },
    setItem(key, value) {
      if (key === PLANNER_STORAGE_KEY) {
        tripsWrites += 1;
        // Succeed on 1st item's trip write, fail on 2nd item's trip write!
        if (tripsWrites === 2 && failNextTripWrite) {
          throw new Error("QuotaExceededError on second item");
        }
      }
      backing.setItem(key, value);
    },
  };

  const firstAttempt = savePlacesToPlanner([curry, coffee], {
    locale: "zh-Hant",
    storage: flakyStorage,
  });

  assert.equal(firstAttempt.status, "partial");
  assert.equal(firstAttempt.added.length, 1);
  assert.equal(firstAttempt.added[0].placeId, ID_TOKYO_CURRY);
  assert.equal(firstAttempt.failed.length, 1);
  assert.equal(firstAttempt.failed[0].place.placeId, ID_P_COFFEE);
  assert.equal(firstAttempt.failed[0].reason, "write-failed");

  // Now clear the simulated fault and retry ONLY failed items
  failNextTripWrite = false;
  const retryReport = retryFailedPlannerSave(firstAttempt, {
    locale: "zh-Hant",
    storage: flakyStorage,
  });

  assert.equal(retryReport.status, "saved");
  assert.equal(retryReport.added.length, 1);
  assert.equal(retryReport.added[0].placeId, ID_P_COFFEE);
  assert.equal(retryReport.alreadyExists.length, 0);
  assert.equal(retryReport.failed.length, 0);

  // Confirm final storage has both places exactly once
  const finalTrips = parseStoredTrips(backing.getItem(PLANNER_STORAGE_KEY));
  const finalStops = finalTrips.find((t) => t.id === "taipei-food").days.flat();
  assert.equal(finalStops.filter((k) => k === "ed-taipei-jingmei-food-5").length, 1);
  assert.equal(finalStops.filter((k) => k === "ed-taipei-jingmei-food-6").length, 1);
});

test("silent storage drop triggers readback-missing failure and RESET never mutates planner storage", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  const curry = ds.placesById[ID_TOKYO_CURRY];
  const coffee = ds.placesById[ID_P_COFFEE];

  // Silent-drop storage: setItem does not throw, but never persists PLANNER_STORAGE_KEY
  const silentDropStorage = {
    getItem() {
      return null;
    },
    setItem() {
      // intentionally drop writes silently
    },
  };
  const dropReport = savePlacesToPlanner([curry], {
    locale: "zh-Hant",
    storage: silentDropStorage,
  });
  assert.equal(dropReport.status, "failed");
  assert.equal(dropReport.added.length, 0);
  assert.equal(dropReport.failed.length, 1);
  assert.equal(dropReport.failed[0].reason, "readback-missing");

  // RESET clears exploration state ONLY and leaves saved planner storage completely untouched
  const storage = makeMemoryStorage();
  let state = createInitialAskSavvyState();
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_curry" }, ds);
  state = askSavvyReducer(state, { type: "SELECT_SCENARIO", scenarioId: "jingmei_add_coffee" }, ds);
  const saveRes = savePlacesToPlanner([curry, coffee], { locale: "zh-Hant", storage });
  assert.equal(saveRes.status, "saved");
  const snapshotBeforeReset = storage.dump();

  state = askSavvyReducer(state, { type: "RESET" }, ds);
  assert.equal(state.status, "idle");
  assert.deepEqual(state.selectedPlaceIds, []);
  assert.deepEqual(storage.dump(), snapshotBeforeReset);
});

test("planner retry still reports failure if trip persists but custom-place metadata write fails or is silently dropped", () => {
  const ds = loadAskSavvyDataset({ locale: "zh-Hant" });
  const curry = ds.placesById[ID_TOKYO_CURRY];
  const backing = makeMemoryStorage();

  let customWriteMode = "drop"; // "drop" | "throw" | "ok"
  const partialDropStorage = {
    getItem(key) {
      return backing.getItem(key);
    },
    setItem(key, value) {
      if (key === PLANNER_CUSTOM_PLACES_KEY) {
        if (customWriteMode === "drop") return;
        if (customWriteMode === "throw") throw new Error("QuotaExceededError on custom places");
      }
      backing.setItem(key, value);
    },
  };

  // 1. Initial save: trips write succeeds, custom places write silently dropped -> readback-missing
  const first = savePlacesToPlanner([curry], {
    locale: "zh-Hant",
    storage: partialDropStorage,
  });
  assert.equal(first.status, "failed");
  assert.equal(first.added.length, 0);
  assert.equal(first.alreadyExists.length, 0);
  assert.equal(first.failed.length, 1);
  assert.equal(first.failed[0].reason, "readback-missing");

  // Confirm trip key actually persisted while custom place metadata is missing
  const persistedTrips = parseStoredTrips(backing.getItem(PLANNER_STORAGE_KEY));
  assert.ok(persistedTrips.find((t) => t.id === "taipei-food").days.flat().includes(curry.saveKey));
  assert.equal(Object.hasOwn(parseStoredCustomPlaces(backing.getItem(PLANNER_CUSTOM_PLACES_KEY)), curry.saveKey), false);

  // 2. Retry while custom-place writes are still silently dropped -> MUST NOT report already-exists
  const retryStillDropped = retryFailedPlannerSave(first, {
    locale: "zh-Hant",
    storage: partialDropStorage,
  });
  assert.equal(retryStillDropped.status, "failed");
  assert.equal(retryStillDropped.alreadyExists.length, 0);
  assert.equal(retryStillDropped.failed.length, 1);
  assert.equal(retryStillDropped.failed[0].reason, "readback-missing");

  // 3. Retry while custom-place write throws -> reports write-failed
  customWriteMode = "throw";
  const retryThrows = retryFailedPlannerSave(retryStillDropped, {
    locale: "zh-Hant",
    storage: partialDropStorage,
  });
  assert.equal(retryThrows.status, "failed");
  assert.equal(retryThrows.alreadyExists.length, 0);
  assert.equal(retryThrows.failed.length, 1);
  assert.equal(retryThrows.failed[0].reason, "write-failed");

  // 4. Once custom-place writes work -> retry repairs metadata, verifies read-back, and succeeds
  customWriteMode = "ok";
  const retryRepaired = retryFailedPlannerSave(retryThrows, {
    locale: "zh-Hant",
    storage: partialDropStorage,
  });
  assert.equal(retryRepaired.status, "already-exists");
  assert.equal(retryRepaired.alreadyExists.length, 1);
  assert.equal(retryRepaired.failed.length, 0);
  const repairedCustom = parseStoredCustomPlaces(backing.getItem(PLANNER_CUSTOM_PLACES_KEY));
  assert.equal(repairedCustom[curry.saveKey]?.name, "東京廚房");
});

test("getPlannerWorkspaceHref never emits retired /planner links", () => {
  for (const locale of ASK_SAVVY_LOCALES) {
    const base = getPlannerWorkspaceHref(locale);
    const createNew = getPlannerWorkspaceHref(locale, { createNew: true });
    assert.ok(base.startsWith("/explore?tab=planner"), `${locale} base href must use /explore?tab=planner`);
    assert.ok(createNew.endsWith("#new-trip"));
    assert.equal(base.startsWith("/planner"), false);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. Five-Locale i18n Completeness & Announcements
// ═══════════════════════════════════════════════════════════════════════════

test("all 5 locales have complete UI copy, exact spec zh-Hant strings, and live announcements", () => {
  assert.deepEqual([...ASK_SAVVY_LOCALES], ["zh-Hant", "zh-Hans", "en", "ja", "ko"]);
  assert.equal(ASK_SAVVY_I18N["zh-Hant"].prompt, "選一個問題，看看地圖怎麼變。");
  assert.equal(ASK_SAVVY_I18N["zh-Hant"].zeroResultsTitle, "這篇還沒有符合的店");

  for (const locale of ASK_SAVVY_LOCALES) {
    const copy = getAskSavvyCopy(locale);
    assert.ok(copy.headline.length > 0);
    assert.ok(copy.prompt.length > 0);
    assert.ok(copy.zeroResultsTitle.length > 0);
    assert.ok(copy.guidePlaceCountSummary(6, 6).includes("6"));
    assert.ok(copy.guidePlaceCountSummary(6, 4).includes("6"));
    assert.ok(copy.guidePlaceCountSummary(6, 4).includes("4"));
    assert.ok(copy.saveSelectedLabel(2).includes("2"));
    assert.ok(copy.retryFailedLabel(1).includes("1"));
    assert.ok(copy.removeStopLabel(2).includes("2"));
    assert.ok(copy.stopOrderBadge(1).includes("1"));

    assert.ok(announceAskSavvyResults(locale, 6, 6).includes("6"));
    assert.equal(announceAskSavvyResults(locale, 0, 0, true), copy.zeroResultsTitle);
    assert.ok(announceAskSavvySelection(locale, "東京廚房", 1, "selected").includes("東京廚房"));
    assert.ok(announceAskSavvySelection(locale, "東京廚房", 1, "replaced").includes("東京廚房"));
    assert.ok(announceAskSavvySelection(locale, "東京廚房", 0, "removed").includes("東京廚房"));
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. Privacy-Safe Telemetry Contract
// ═══════════════════════════════════════════════════════════════════════════

test("telemetry emits only allowlisted fields, enforces 1 effective_save per session, and strips unsafe inputs", () => {
  resetAskSavvySessionTelemetry();

  assert.deepEqual([...ASK_SAVVY_EVENT_NAMES], [
    "ask_view",
    "ask_start",
    "ask_results",
    "ask_select",
    "ask_save_result",
    "ask_open_planner",
  ]);

  // Free-text scenarioCode with spaces/Chinese/URLs is dropped cleanly
  const badCodePayload = buildAskSavvyTelemetryEvent({
    event: "ask_start",
    locale: "zh-Hant",
    scenarioCode: "想吃牛肉麵 https://evil.example/?q=secret",
    ts: 1700000000000,
  });
  assert.equal(badCodePayload.scenario_code, undefined);
  assert.deepEqual(Object.keys(badCodePayload).sort(), ["entry", "event", "locale", "ts"]);

  // Valid preset scenario code
  const validPayload = buildAskSavvyTelemetryEvent({
    event: "ask_results",
    locale: "en",
    entry: "home",
    scenarioCode: "jingmei_all",
    totalCount: 6,
    mappedCount: 6,
    resultCategory: "ok",
    ts: 1700000000001,
  });
  assert.equal(validPayload.scenario_code, "jingmei_all");
  assert.equal(validPayload.total_count, 6);
  assert.equal(validPayload.mapped_count, 6);
  assert.equal(validPayload.result_category, "ok");

  // Already-exists save (addedCount=0) does NOT count as effective_save
  const existingSave = buildAskSavvyTelemetryEvent({
    event: "ask_save_result",
    locale: "zh-Hant",
    addedCount: 0,
    alreadyExistsCount: 2,
    failedCount: 0,
    resultCategory: "already_exists",
  });
  assert.equal(existingSave.effective_save, false);

  // First real addedCount >= 1 counts once per session
  const firstAdded = buildAskSavvyTelemetryEvent({
    event: "ask_save_result",
    locale: "zh-Hant",
    addedCount: 2,
    alreadyExistsCount: 0,
    failedCount: 0,
    resultCategory: "saved",
  });
  assert.equal(firstAdded.effective_save, true);

  // Second save in same session does NOT double-count effective_save
  const secondAdded = buildAskSavvyTelemetryEvent({
    event: "ask_save_result",
    locale: "zh-Hant",
    addedCount: 1,
    alreadyExistsCount: 0,
    failedCount: 0,
    resultCategory: "saved",
  });
  assert.equal(secondAdded.effective_save, false);

  // emitAskSavvyTelemetry works safely without window (SSR)
  const ssrEmitted = emitAskSavvyTelemetry({
    event: "ask_view",
    locale: "ja",
    ts: 1700000000002,
  });
  assert.equal(ssrEmitted.event, "ask_view");
});

test("telemetry effective_save deduplication survives simulated reload via sessionStorage and degrades safely when blocked", () => {
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
  const prevWindow = globalThis.window;

  try {
    // 1. Persists across simulated reload / language switch (module state reset, sessionStorage retained)
    const mockSessionStorage = makeMemoryStorage();
    globalThis.window = { sessionStorage: mockSessionStorage };
    resetAskSavvySessionTelemetry();

    const firstSave = buildAskSavvyTelemetryEvent({
      event: "ask_save_result",
      locale: "zh-Hant",
      addedCount: 2,
      resultCategory: "saved",
    });
    assert.equal(firstSave.effective_save, true);
    assert.equal(mockSessionStorage.getItem(ASK_SAVVY_EFFECTIVE_SAVE_SESSION_KEY), "1");

    // Simulate page reload / language switch: reset in-memory flag while preserving sessionStorage
    resetAskSavvySessionTelemetry({ clearSessionStorage: false });

    const afterReloadSave = buildAskSavvyTelemetryEvent({
      event: "ask_save_result",
      locale: "en",
      addedCount: 1,
      resultCategory: "saved",
    });
    assert.equal(afterReloadSave.effective_save, false);

    // Full reset clears sessionStorage marker too
    resetAskSavvySessionTelemetry();
    assert.equal(mockSessionStorage.getItem(ASK_SAVVY_EFFECTIVE_SAVE_SESSION_KEY), null);

    // 2. Blocked sessionStorage throws SecurityError -> degrades safely to in-memory dedupe
    globalThis.window = {
      sessionStorage: {
        getItem() {
          throw new Error("SecurityError: sessionStorage blocked");
        },
        setItem() {
          throw new Error("SecurityError: sessionStorage blocked");
        },
        removeItem() {
          throw new Error("SecurityError: sessionStorage blocked");
        },
      },
    };
    resetAskSavvySessionTelemetry();

    const blockedFirst = buildAskSavvyTelemetryEvent({
      event: "ask_save_result",
      locale: "ja",
      addedCount: 1,
      resultCategory: "saved",
    });
    assert.equal(blockedFirst.effective_save, true);

    const blockedSecond = buildAskSavvyTelemetryEvent({
      event: "ask_save_result",
      locale: "ja",
      addedCount: 1,
      resultCategory: "saved",
    });
    assert.equal(blockedSecond.effective_save, false);
  } finally {
    if (hadWindow) {
      globalThis.window = prevWindow;
    } else {
      delete globalThis.window;
    }
    resetAskSavvySessionTelemetry();
  }
});

test("telemetry beacon resolves options > meta > NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL, no-ops when empty, and supports fetch keepalive fallback", () => {
  const prevPrimaryEnv = process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL;
  const prevAliasEnv = process.env.NEXT_PUBLIC_FUNNEL_BEACON_URL;
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
  const prevWindow = globalThis.window;
  const hadDocument = Object.prototype.hasOwnProperty.call(globalThis, "document");
  const prevDocument = globalThis.document;
  const hadNavigator = Object.prototype.hasOwnProperty.call(globalThis, "navigator");
  const prevNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const hadFetch = Object.prototype.hasOwnProperty.call(globalThis, "fetch");
  const prevFetch = globalThis.fetch;

  let metaContent = "";
  const setMeta = (val) => {
    metaContent = val;
  };

  try {
    delete process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL;
    delete process.env.NEXT_PUBLIC_FUNNEL_BEACON_URL;

    globalThis.document = {
      querySelector(sel) {
        if (sel === 'meta[name="savvy-funnel-beacon"]' && metaContent !== null) {
          return { content: metaContent };
        }
        return null;
      },
    };

    const beaconCalls = [];
    const fetchCalls = [];
    let beaconReturnValue = true;

    globalThis.window = {
      dispatchEvent() {},
      dataLayer: [],
    };
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      writable: true,
      value: {
        sendBeacon(url, blob) {
          beaconCalls.push({ url, blob });
          return beaconReturnValue;
        },
      },
    });
    globalThis.fetch = async (url, init) => {
      fetchCalls.push({ url, init });
      return { ok: true };
    };

    // 1. All empty / unset -> null & complete no-op
    setMeta("   ");
    assert.equal(resolveAskSavvyBeaconUrl(), null);
    assert.equal(resolveAskSavvyBeaconUrl({ beaconUrl: "   " }), null);
    emitAskSavvyTelemetry({ event: "ask_view", locale: "zh-Hant", ts: 1700000001000 });
    assert.equal(beaconCalls.length, 0);
    assert.equal(fetchCalls.length, 0);

    // 2. Falls back to NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL (with whitespace trimming)
    process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL = "  https://analytics.savvy.example/v0/events  ";
    assert.equal(
      resolveAskSavvyBeaconUrl(),
      "https://analytics.savvy.example/v0/events",
    );
    emitAskSavvyTelemetry({
      event: "ask_start",
      locale: "zh-Hant",
      scenarioCode: "jingmei_all",
      ts: 1700000001001,
    });
    assert.equal(beaconCalls.length, 1);
    assert.equal(beaconCalls[0].url, "https://analytics.savvy.example/v0/events");
    assert.equal(fetchCalls.length, 0);

    // 3. Meta tag overrides env var
    setMeta(" /api/funnel ");
    assert.equal(resolveAskSavvyBeaconUrl(), "/api/funnel");

    // 4. Explicit options.beaconUrl overrides meta tag and env var
    assert.equal(
      resolveAskSavvyBeaconUrl({ beaconUrl: "https://override.savvy.example/beacon" }),
      "https://override.savvy.example/beacon",
    );

    // 5. Rejects insecure http:// and falls through to valid env var
    setMeta("http://insecure.example/events");
    assert.equal(
      resolveAskSavvyBeaconUrl({ beaconUrl: "javascript:alert(1)" }),
      "https://analytics.savvy.example/v0/events",
    );

    // 6. Falls back to fetch(keepalive: true) when sendBeacon returns false
    beaconReturnValue = false;
    setMeta("");
    emitAskSavvyTelemetry({
      event: "ask_open_planner",
      locale: "en",
      selectedCount: 2,
      ts: 1700000001002,
    });
    assert.equal(fetchCalls.length, 1);
    assert.equal(fetchCalls[0].url, "https://analytics.savvy.example/v0/events");
    assert.equal(fetchCalls[0].init.keepalive, true);
    assert.equal(fetchCalls[0].init.credentials, "omit");
    const parsedBody = JSON.parse(fetchCalls[0].init.body);
    assert.deepEqual(Object.keys(parsedBody).sort(), [
      "entry",
      "event",
      "locale",
      "selected_count",
      "ts",
    ]);
  } finally {
    if (prevPrimaryEnv === undefined) {
      delete process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL;
    } else {
      process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL = prevPrimaryEnv;
    }
    if (prevAliasEnv === undefined) {
      delete process.env.NEXT_PUBLIC_FUNNEL_BEACON_URL;
    } else {
      process.env.NEXT_PUBLIC_FUNNEL_BEACON_URL = prevAliasEnv;
    }
    if (hadWindow) globalThis.window = prevWindow;
    else delete globalThis.window;
    if (hadDocument) globalThis.document = prevDocument;
    else delete globalThis.document;
    if (hadNavigator && prevNavigatorDesc) {
      Object.defineProperty(globalThis, "navigator", prevNavigatorDesc);
    } else {
      delete globalThis.navigator;
    }
    if (hadFetch) globalThis.fetch = prevFetch;
    else delete globalThis.fetch;
    resetAskSavvySessionTelemetry();
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// 6. Build-Time Scenario Validator (`scripts/check-ask-savvy.mjs`)
// ═══════════════════════════════════════════════════════════════════════════

test("validateAskSavvyConfig passes on live repo config", () => {
  const res = validateAskSavvyConfig(repoRoot);
  assert.equal(res.ok, true, `unexpected validator errors: ${res.errors.join("; ")}`);
  assert.ok(res.scenariosChecked >= 9);
  assert.ok(res.placesChecked >= 6);
  assert.ok(res.linksChecked >= 10);
});

test("validateAskSavvyConfig catches missing guide, invalid placeId, duplicate scenario IDs, dangling nextScenarioIds, and broken locale copy", () => {
  // 1. Missing guide slug
  const missingGuideRes = validateAskSavvyConfig(repoRoot, {
    scenarioConfigs: [
      {
        ...ASK_SAVVY_SCENARIO_CONFIGS[0],
        id: "broken_guide",
        guideSlug: "taipei-nonexistent-station-food",
        nextScenarioIds: [],
      },
    ],
  });
  assert.equal(missingGuideRes.ok, false);
  assert.ok(missingGuideRes.errors.some((e) => e.includes("missing travel guide JSON")));

  // 2. Non-existent placeId
  const badPlaceRes = validateAskSavvyConfig(repoRoot, {
    scenarioConfigs: [
      {
        ...ASK_SAVVY_SCENARIO_CONFIGS[0],
        id: "bad_place",
        candidatePlaceIds: ["ChIJ_DOES_NOT_EXIST"],
        primaryPlaceId: "ChIJ_DOES_NOT_EXIST",
        nextScenarioIds: [],
      },
    ],
  });
  assert.equal(badPlaceRes.ok, false);
  assert.ok(badPlaceRes.errors.some((e) => e.includes("does not exist in guide")));

  // 3. Duplicate scenario IDs & duplicate nextScenarioIds & dangling nextScenarioId
  const dupRes = validateAskSavvyConfig(repoRoot, {
    scenarioConfigs: [
      {
        ...ASK_SAVVY_SCENARIO_CONFIGS[0],
        id: "dup_id",
        nextScenarioIds: ["ghost_step", "ghost_step"],
      },
      {
        ...ASK_SAVVY_SCENARIO_CONFIGS[0],
        id: "dup_id",
        nextScenarioIds: [],
      },
    ],
  });
  assert.equal(dupRes.ok, false);
  assert.ok(dupRes.errors.some((e) => e.includes("duplicate scenario id")));
  assert.ok(dupRes.errors.some((e) => e.includes("duplicate nextScenarioId")));
  assert.ok(dupRes.errors.some((e) => e.includes("dangling nextScenarioId")));

  // 4. Non-allowZeroResults scenario with empty candidates
  const emptyCandidatesRes = validateAskSavvyConfig(repoRoot, {
    scenarioConfigs: [
      {
        ...ASK_SAVVY_SCENARIO_CONFIGS[0],
        id: "empty_not_allowed",
        candidatePlaceIds: [],
        primaryPlaceId: undefined,
        allowZeroResults: false,
        nextScenarioIds: [],
      },
    ],
  });
  assert.equal(emptyCandidatesRes.ok, false);
  assert.ok(emptyCandidatesRes.errors.some((e) => e.includes("cannot be empty")));

  // 5. Missing locale translation on scenario label
  const missingLocaleRes = validateAskSavvyConfig(repoRoot, {
    scenarioConfigs: [
      {
        ...ASK_SAVVY_SCENARIO_CONFIGS[0],
        id: "missing_ko_label",
        nextScenarioIds: [],
        label: {
          ...ASK_SAVVY_SCENARIO_CONFIGS[0].label,
          ko: "",
        },
      },
    ],
  });
  assert.equal(missingLocaleRes.ok, false);
  assert.ok(missingLocaleRes.errors.some((e) => e.includes('locale "ko"')));

  // 6. resolveAskSavvyGuideHref never links /en/travel/<slug> when English translation is absent
  const jingmeiRaw = BUNDLED_TRAVEL_GUIDES["taipei-jingmei-food"];
  assert.equal(resolveAskSavvyGuideHref(jingmeiRaw, "en"), "/zh-tw/travel/taipei-jingmei-food");
  assert.equal(resolveAskSavvyGuideHref(jingmeiRaw, "zh-Hans"), "/zh-cn/travel/taipei-jingmei-food");
});
