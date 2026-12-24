import type {
  AskSavvyDataset,
  AskSavvyMapViewportMode,
  AskSavvyPlace,
} from "./ask-savvy-data";

export type AskSavvyStatus = "idle" | "loading" | "ready" | "zero-results";

export interface AskSavvySelectedStop {
  placeId: string;
  saveKey: string;
  /** Contiguous 1-based selection order (1..N). Never used as planner save key. */
  order: number;
}

export interface AskSavvyTurnSnapshot {
  status: Exclude<AskSavvyStatus, "loading">;
  activeScenarioId: string | null;
  activeGuideSlug: string | null;
  visiblePlaceIds: readonly string[];
  focusedPlaceId: string | null;
  selectedPlaceIds: readonly string[];
  mapViewportMode: AskSavvyMapViewportMode;
  lastNonEmptyScenarioId: string | null;
}

export interface AskSavvyState {
  status: AskSavvyStatus;
  activeScenarioId: string | null;
  activeGuideSlug: string | null;
  visiblePlaceIds: readonly string[];
  /** Currently focused place on card/map. Separate from selectedPlaceIds. */
  focusedPlaceId: string | null;
  /** User-selected stops to save, in selection order (1..N). */
  selectedPlaceIds: readonly string[];
  mapViewportMode: AskSavvyMapViewportMode;
  history: readonly AskSavvyTurnSnapshot[];
  /** Monotonic sequence guarding rapid/out-of-order transitions. */
  requestSeq: number;
  /** Active in-flight request token when status === "loading". */
  pendingRequestToken: number | null;
  lastNonEmptyScenarioId: string | null;
  /** Incremented on every RESET so stale async resolutions can never overwrite a reset. */
  resetEpoch: number;
}

export type AskSavvySelectPlaceMode = "append" | "replace-first" | "toggle";

export type AskSavvyAction =
  | { type: "SELECT_SCENARIO"; scenarioId: string }
  | { type: "BEGIN_SCENARIO_REQUEST"; scenarioId: string }
  | {
      type: "RESOLVE_SCENARIO_REQUEST";
      requestToken: number;
      resetEpoch: number;
      scenarioId: string;
    }
  | { type: "FOCUS_PLACE"; placeId: string }
  | { type: "STEP_CARD"; delta: -1 | 1 }
  | { type: "SELECT_PLACE"; placeId: string; mode?: AskSavvySelectPlaceMode }
  | { type: "REMOVE_SELECTED_PLACE"; placeId: string }
  | { type: "CLEAR_FILTER" }
  | { type: "GO_BACK" }
  | { type: "RESET" };

const MAX_HISTORY_DEPTH = 25;

export function createInitialAskSavvyState(): AskSavvyState {
  return {
    status: "idle",
    activeScenarioId: null,
    activeGuideSlug: null,
    visiblePlaceIds: [],
    focusedPlaceId: null,
    selectedPlaceIds: [],
    mapViewportMode: "all-visible",
    history: [],
    requestSeq: 0,
    pendingRequestToken: null,
    lastNonEmptyScenarioId: null,
    resetEpoch: 0,
  };
}

function makeSnapshot(state: AskSavvyState): AskSavvyTurnSnapshot {
  return {
    status: state.status === "loading" ? (state.activeScenarioId ? "ready" : "idle") : state.status,
    activeScenarioId: state.activeScenarioId,
    activeGuideSlug: state.activeGuideSlug,
    visiblePlaceIds: [...state.visiblePlaceIds],
    focusedPlaceId: state.focusedPlaceId,
    selectedPlaceIds: [...state.selectedPlaceIds],
    mapViewportMode: state.mapViewportMode,
    lastNonEmptyScenarioId: state.lastNonEmptyScenarioId,
  };
}

function pushHistory(state: AskSavvyState): readonly AskSavvyTurnSnapshot[] {
  const next = [...state.history, makeSnapshot(state)];
  if (next.length > MAX_HISTORY_DEPTH) {
    return next.slice(next.length - MAX_HISTORY_DEPTH);
  }
  return next;
}

function applySelectionUpdate(
  current: readonly string[],
  placeId: string,
  mode: AskSavvySelectPlaceMode,
): readonly string[] {
  if (mode === "toggle") {
    if (current.includes(placeId)) {
      return current.filter((id) => id !== placeId);
    }
    return [...current, placeId];
  }
  if (mode === "replace-first") {
    if (current.length === 0) {
      return [placeId];
    }
    // Keep any existing non-duplicate stops from stop 2 onward.
    const rest = current.slice(1).filter((id) => id !== placeId);
    return [placeId, ...rest];
  }
  // mode === "append"
  if (current.includes(placeId)) {
    return current;
  }
  return [...current, placeId];
}

function applyScenario(
  state: AskSavvyState,
  scenarioId: string,
  dataset: AskSavvyDataset,
  nextRequestSeq: number,
): AskSavvyState {
  const scenario = Object.hasOwn(dataset.scenariosById, scenarioId)
    ? dataset.scenariosById[scenarioId]
    : undefined;
  if (!scenario) {
    return {
      ...state,
      requestSeq: nextRequestSeq,
      pendingRequestToken: null,
    };
  }

  const guide = Object.hasOwn(dataset.guidesBySlug, scenario.guideSlug)
    ? dataset.guidesBySlug[scenario.guideSlug]
    : undefined;
  if (!guide) {
    return {
      ...state,
      requestSeq: nextRequestSeq,
      pendingRequestToken: null,
    };
  }

  const guidePlaceIds = guide.places.map((p) => p.placeId);
  const history = pushHistory(state);

  // Zero-results scenario: preserve selectedPlaceIds untouched.
  if (scenario.candidatePlaceIds.length === 0) {
    const fallbackScenarioId =
      state.lastNonEmptyScenarioId ??
      (state.activeScenarioId && state.visiblePlaceIds.length > 0 ? state.activeScenarioId : null) ??
      dataset.entryScenarioIds.find((id) => dataset.scenariosById[id]?.guideSlug === guide.slug) ??
      null;
    return {
      ...state,
      status: "zero-results",
      activeScenarioId: scenario.id,
      activeGuideSlug: guide.slug,
      visiblePlaceIds: [],
      focusedPlaceId: null,
      selectedPlaceIds: state.selectedPlaceIds,
      mapViewportMode: "all-visible",
      history,
      requestSeq: nextRequestSeq,
      pendingRequestToken: null,
      lastNonEmptyScenarioId: fallbackScenarioId,
    };
  }

  const visiblePlaceIds =
    scenario.visibleMode === "candidates" ? [...scenario.candidatePlaceIds] : guidePlaceIds;

  let nextSelected = state.selectedPlaceIds;
  if (scenario.primaryPlaceId) {
    if (scenario.selectionAction === "replace-first") {
      nextSelected = applySelectionUpdate(nextSelected, scenario.primaryPlaceId, "replace-first");
    } else if (scenario.selectionAction === "append") {
      nextSelected = applySelectionUpdate(nextSelected, scenario.primaryPlaceId, "append");
    }
  }

  const nextFocused =
    scenario.primaryPlaceId && visiblePlaceIds.includes(scenario.primaryPlaceId)
      ? scenario.primaryPlaceId
      : visiblePlaceIds[0] ?? null;

  const viewportMode: AskSavvyMapViewportMode =
    scenario.mapViewportMode === "selected" && nextSelected.length >= 2
      ? "selected"
      : scenario.mapViewportMode === "selected"
        ? "focused"
        : scenario.mapViewportMode;

  return {
    ...state,
    status: "ready",
    activeScenarioId: scenario.id,
    activeGuideSlug: guide.slug,
    visiblePlaceIds,
    focusedPlaceId: nextFocused,
    selectedPlaceIds: nextSelected,
    mapViewportMode: viewportMode,
    history,
    requestSeq: nextRequestSeq,
    pendingRequestToken: null,
    lastNonEmptyScenarioId: scenario.id,
  };
}

/**
 * Helper for async scenario loaders: returns the next loading state along with
 * the requestToken and resetEpoch needed to safely commit the result later.
 */
export function beginScenarioTransition(
  state: AskSavvyState,
  scenarioId: string,
  dataset: AskSavvyDataset,
): { state: AskSavvyState; requestToken: number; resetEpoch: number } {
  const nextState = askSavvyReducer(
    state,
    { type: "BEGIN_SCENARIO_REQUEST", scenarioId },
    dataset,
  );
  return {
    state: nextState,
    requestToken: nextState.requestSeq,
    resetEpoch: nextState.resetEpoch,
  };
}

export function askSavvyReducer(
  state: AskSavvyState,
  action: AskSavvyAction,
  dataset: AskSavvyDataset,
): AskSavvyState {
  switch (action.type) {
    case "SELECT_SCENARIO": {
      const nextSeq = state.requestSeq + 1;
      return applyScenario(state, action.scenarioId, dataset, nextSeq);
    }

    case "BEGIN_SCENARIO_REQUEST": {
      const nextSeq = state.requestSeq + 1;
      // Preserve last valid results while loading so UI never flashes blank.
      return {
        ...state,
        status: "loading",
        requestSeq: nextSeq,
        pendingRequestToken: nextSeq,
      };
    }

    case "RESOLVE_SCENARIO_REQUEST": {
      // Stale request or reset-invalidated response: discard silently.
      if (
        action.requestToken !== state.requestSeq ||
        action.resetEpoch !== state.resetEpoch
      ) {
        return state;
      }
      return applyScenario(state, action.scenarioId, dataset, state.requestSeq);
    }

    case "FOCUS_PLACE": {
      if (!Object.hasOwn(dataset.placesById, action.placeId)) {
        return state;
      }
      // Focusing a pin or card NEVER alters selectedPlaceIds.
      return {
        ...state,
        focusedPlaceId: action.placeId,
        mapViewportMode: "focused",
      };
    }

    case "STEP_CARD": {
      if (state.visiblePlaceIds.length === 0) return state;
      const currentIdx = state.focusedPlaceId
        ? state.visiblePlaceIds.indexOf(state.focusedPlaceId)
        : -1;
      const baseIdx = currentIdx >= 0 ? currentIdx : 0;
      const nextIdx =
        (baseIdx + action.delta + state.visiblePlaceIds.length) %
        state.visiblePlaceIds.length;
      const nextPlaceId = state.visiblePlaceIds[nextIdx];
      // Card stepping changes browsing focus only; selectedPlaceIds stays untouched.
      return {
        ...state,
        focusedPlaceId: nextPlaceId,
        mapViewportMode: "focused",
      };
    }

    case "SELECT_PLACE": {
      if (!Object.hasOwn(dataset.placesById, action.placeId)) {
        return state;
      }
      const mode = action.mode ?? "append";
      const nextSelected = applySelectionUpdate(state.selectedPlaceIds, action.placeId, mode);
      const changed =
        nextSelected.length !== state.selectedPlaceIds.length ||
        nextSelected.some((id, i) => id !== state.selectedPlaceIds[i]);
      const history = changed ? pushHistory(state) : state.history;
      const nextViewport: AskSavvyMapViewportMode =
        nextSelected.length >= 2 ? "selected" : "focused";
      return {
        ...state,
        focusedPlaceId: action.placeId,
        selectedPlaceIds: nextSelected,
        mapViewportMode: nextViewport,
        history,
      };
    }

    case "REMOVE_SELECTED_PLACE": {
      if (!state.selectedPlaceIds.includes(action.placeId)) {
        return state;
      }
      const history = pushHistory(state);
      const nextSelected = state.selectedPlaceIds.filter((id) => id !== action.placeId);
      const nextFocused =
        state.focusedPlaceId && state.visiblePlaceIds.includes(state.focusedPlaceId)
          ? state.focusedPlaceId
          : nextSelected[0] ?? state.visiblePlaceIds[0] ?? null;
      const nextViewport: AskSavvyMapViewportMode =
        nextSelected.length >= 2
          ? "selected"
          : nextFocused
            ? "focused"
            : "all-visible";
      return {
        ...state,
        selectedPlaceIds: nextSelected,
        focusedPlaceId: nextFocused,
        mapViewportMode: nextViewport,
        history,
      };
    }

    case "CLEAR_FILTER": {
      const targetScenarioId =
        state.lastNonEmptyScenarioId ?? dataset.entryScenarioIds[0] ?? null;
      const targetGuideSlug =
        (targetScenarioId && dataset.scenariosById[targetScenarioId]?.guideSlug) ||
        state.activeGuideSlug ||
        dataset.defaultGuideSlug;
      const guide = targetGuideSlug ? dataset.guidesBySlug[targetGuideSlug] : undefined;
      if (!guide) {
        return state;
      }
      const visiblePlaceIds = guide.places.map((p) => p.placeId);
      const nextFocused =
        (state.selectedPlaceIds[0] && visiblePlaceIds.includes(state.selectedPlaceIds[0])
          ? state.selectedPlaceIds[0]
          : visiblePlaceIds[0]) ?? null;
      return {
        ...state,
        status: "ready",
        activeScenarioId: targetScenarioId,
        activeGuideSlug: guide.slug,
        visiblePlaceIds,
        focusedPlaceId: nextFocused,
        selectedPlaceIds: state.selectedPlaceIds,
        mapViewportMode: state.selectedPlaceIds.length >= 2 ? "selected" : "all-visible",
        history: pushHistory(state),
        requestSeq: state.requestSeq + 1,
        pendingRequestToken: null,
      };
    }

    case "GO_BACK": {
      if (state.history.length === 0) return state;
      const prev = state.history[state.history.length - 1];
      return {
        status: prev.status,
        activeScenarioId: prev.activeScenarioId,
        activeGuideSlug: prev.activeGuideSlug,
        visiblePlaceIds: prev.visiblePlaceIds,
        focusedPlaceId: prev.focusedPlaceId,
        selectedPlaceIds: prev.selectedPlaceIds,
        mapViewportMode: prev.mapViewportMode,
        history: state.history.slice(0, -1),
        requestSeq: state.requestSeq + 1,
        pendingRequestToken: null,
        lastNonEmptyScenarioId: prev.lastNonEmptyScenarioId,
        resetEpoch: state.resetEpoch,
      };
    }

    case "RESET": {
      // Clears exploration state only; never touches local planner storage.
      return {
        ...createInitialAskSavvyState(),
        requestSeq: state.requestSeq + 1,
        resetEpoch: state.resetEpoch + 1,
      };
    }

    default:
      return state;
  }
}

export function getSelectedStops(
  state: AskSavvyState,
  dataset: AskSavvyDataset,
): AskSavvySelectedStop[] {
  const out: AskSavvySelectedStop[] = [];
  for (const placeId of state.selectedPlaceIds) {
    const place = Object.hasOwn(dataset.placesById, placeId)
      ? dataset.placesById[placeId]
      : undefined;
    if (!place) continue;
    out.push({
      placeId: place.placeId,
      saveKey: place.saveKey,
      order: out.length + 1,
    });
  }
  return out;
}

export function getSelectedPlaces(
  state: AskSavvyState,
  dataset: AskSavvyDataset,
): Array<{ place: AskSavvyPlace; order: number }> {
  const out: Array<{ place: AskSavvyPlace; order: number }> = [];
  for (const placeId of state.selectedPlaceIds) {
    const place = Object.hasOwn(dataset.placesById, placeId)
      ? dataset.placesById[placeId]
      : undefined;
    if (!place) continue;
    out.push({ place, order: out.length + 1 });
  }
  return out;
}

export function getVisiblePlaces(
  state: AskSavvyState,
  dataset: AskSavvyDataset,
): AskSavvyPlace[] {
  const out: AskSavvyPlace[] = [];
  for (const placeId of state.visiblePlaceIds) {
    const place = Object.hasOwn(dataset.placesById, placeId)
      ? dataset.placesById[placeId]
      : undefined;
    if (place) out.push(place);
  }
  return out;
}

export function getFocusedPlace(
  state: AskSavvyState,
  dataset: AskSavvyDataset,
): AskSavvyPlace | null {
  if (!state.focusedPlaceId) return null;
  return Object.hasOwn(dataset.placesById, state.focusedPlaceId)
    ? dataset.placesById[state.focusedPlaceId]
    : null;
}

export function getStopOrderForPlace(state: AskSavvyState, placeId: string): number | null {
  const idx = state.selectedPlaceIds.indexOf(placeId);
  return idx >= 0 ? idx + 1 : null;
}

export function canGoBack(state: AskSavvyState): boolean {
  return state.history.length > 0;
}
