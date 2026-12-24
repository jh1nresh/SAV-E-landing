"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type AskSavvyDataset,
  type AskSavvyGuideSummary,
  type AskSavvyPlace,
} from "../lib/ask-savvy-data";
import {
  announceAskSavvyResults,
  announceAskSavvySelection,
  formatSaveResultSummary,
  formatTargetTripNotice,
  getAskSavvyCopy,
} from "../lib/ask-savvy-i18n";
import {
  getPlannerWorkspaceHref,
  inspectPlannerTarget,
  retryFailedPlannerSave,
  savePlacesToPlanner,
  type AskSavvySaveReport,
  type AskSavvySaveStatus,
  type PlannerTargetInspection,
} from "../lib/ask-savvy-planner";
import {
  askSavvyReducer,
  canGoBack,
  createInitialAskSavvyState,
  getFocusedPlace,
  getSelectedPlaces,
  getStopOrderForPlace,
  getVisiblePlaces,
  type AskSavvyState,
} from "../lib/ask-savvy-state";
import {
  emitAskSavvyTelemetry,
  type AskSavvyResultCategory,
} from "../lib/ask-savvy-telemetry";
import { hrefWithLang, localePathPrefix, type SiteLang } from "../site";
import type {
  AskSavvyMapCopy,
  AskSavvyMapFraming,
  AskSavvyMapPlace,
  AskSavvyMapProps,
} from "./AskSavvyMap";

const AskSavvyMapDynamic = dynamic<AskSavvyMapProps>(
  () => import("./AskSavvyMap"),
  {
    ssr: false,
    loading: () => (
      <div className="ask-map-skeleton" role="status" aria-busy="true">
        Loading map…
      </div>
    ),
  },
);

export interface AskSavvyClientProps {
  dataset: AskSavvyDataset;
  locale: SiteLang;
}

function mapSaveStatusToTelemetryCategory(
  status: AskSavvySaveStatus,
  report: AskSavvySaveReport,
): AskSavvyResultCategory {
  if (status === "saved") return "saved";
  if (status === "already-exists") return "already_exists";
  if (status === "partial") return "partial";
  if (status === "cross-city-blocked") return "cross_city_blocked";
  if (status === "storage-blocked") return "storage_blocked";
  if (report.failed.some((item) => item.reason === "trip-full")) return "trip_full";
  return "failed";
}

function toMapFraming(mode: AskSavvyState["mapViewportMode"]): AskSavvyMapFraming {
  if (mode === "selected") return "selected";
  if (mode === "focused") return "focused";
  return "all";
}

function mergeRetryReport(
  previous: AskSavvySaveReport,
  retry: AskSavvySaveReport,
): AskSavvySaveReport {
  const addedMap = new Map<string, AskSavvyPlace>();
  for (const p of previous.added) addedMap.set(p.saveKey, p);
  for (const p of retry.added) addedMap.set(p.saveKey, p);

  const existingMap = new Map<string, AskSavvyPlace>();
  for (const p of previous.alreadyExists) {
    if (!addedMap.has(p.saveKey)) existingMap.set(p.saveKey, p);
  }
  for (const p of retry.alreadyExists) {
    if (!addedMap.has(p.saveKey)) existingMap.set(p.saveKey, p);
  }

  const added = Array.from(addedMap.values());
  const alreadyExists = Array.from(existingMap.values());
  const failed = retry.failed;

  let status: AskSavvySaveStatus;
  if (failed.length === 0) {
    status = added.length > 0 ? "saved" : "already-exists";
  } else if (added.length > 0 || alreadyExists.length > 0) {
    status = "partial";
  } else {
    status = retry.status;
  }

  return {
    ...retry,
    status,
    targetTripId: retry.targetTripId ?? previous.targetTripId,
    targetTripTitle: retry.targetTripTitle ?? previous.targetTripTitle,
    createdNewTrip: previous.createdNewTrip || retry.createdNewTrip,
    added,
    alreadyExists,
    failed,
    sourceGuideHref: retry.sourceGuideHref ?? previous.sourceGuideHref,
  };
}

export default function AskSavvyClient({ dataset, locale }: AskSavvyClientProps) {
  const copy = useMemo(() => getAskSavvyCopy(locale), [locale]);
  const [state, setState] = useState<AskSavvyState>(() => createInitialAskSavvyState());
  const [mapActivated, setMapActivated] = useState(false);
  const [framingRevision, setFramingRevision] = useState(0);
  const [brokenPhotos, setBrokenPhotos] = useState<Record<string, boolean>>({});
  const [saveReport, setSaveReport] = useState<AskSavvySaveReport | null>(null);
  const [targetInspection, setTargetInspection] = useState<PlannerTargetInspection | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const hasStartedRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const defaultGuide: AskSavvyGuideSummary | null = useMemo(() => {
    if (!dataset.defaultGuideSlug) return null;
    return dataset.guidesBySlug[dataset.defaultGuideSlug] ?? null;
  }, [dataset]);

  const activeGuide: AskSavvyGuideSummary | null = useMemo(() => {
    if (state.activeGuideSlug && dataset.guidesBySlug[state.activeGuideSlug]) {
      return dataset.guidesBySlug[state.activeGuideSlug];
    }
    return defaultGuide;
  }, [dataset, state.activeGuideSlug, defaultGuide]);

  const activeScenario = useMemo(() => {
    if (!state.activeScenarioId) return null;
    return dataset.scenariosById[state.activeScenarioId] ?? null;
  }, [dataset, state.activeScenarioId]);

  const visiblePlaces = useMemo(() => getVisiblePlaces(state, dataset), [state, dataset]);
  const focusedPlace = useMemo(() => getFocusedPlace(state, dataset), [state, dataset]);
  const selectedPlaces = useMemo(() => getSelectedPlaces(state, dataset), [state, dataset]);

  const entryScenarios = useMemo(
    () =>
      dataset.entryScenarioIds
        .map((id) => dataset.scenariosById[id])
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [dataset],
  );

  const nextScenarios = useMemo(() => {
    if (!activeScenario) return [];
    return activeScenario.nextScenarioIds
      .map((id) => dataset.scenariosById[id])
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [activeScenario, dataset]);

  const exploreHref = useMemo(() => hrefWithLang("/explore", locale), [locale]);
  const appHref = useMemo(
    () => (locale === "zh-Hant" ? "/app" : `${localePathPrefix(locale)}/app`),
    [locale],
  );
  const plannerFallbackHref = useMemo(() => getPlannerWorkspaceHref(locale), [locale]);

  const refreshTargetInspection = useCallback(() => {
    if (!activeGuide) return;
    const inspection = inspectPlannerTarget(activeGuide.city, activeGuide.cityEn, { locale });
    setTargetInspection(inspection);
  }, [activeGuide, locale]);

  // Emit ask_view once on mount & inspect local planner target safely on client
  useEffect(() => {
    emitAskSavvyTelemetry({
      event: "ask_view",
      locale,
      entry: "home",
    });
  }, [locale]);

  useEffect(() => {
    refreshTargetInspection();
    const handleSync = () => refreshTargetInspection();
    window.addEventListener("storage", handleSync);
    window.addEventListener("focus", handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("focus", handleSync);
    };
  }, [refreshTargetInspection]);

  const mapPlaces: AskSavvyMapPlace[] = useMemo(
    () =>
      visiblePlaces.map((p) => ({
        placeId: p.placeId,
        originalIndex: p.originalIndex,
        name: p.originalName,
        localAddress: p.localAddress,
        lat: p.lat ?? undefined,
        lng: p.lng ?? undefined,
        photoSrc: p.photoSrc ?? undefined,
      })),
    [visiblePlaces],
  );

  const mapCopy: AskSavvyMapCopy = useMemo(
    () => ({
      mapRegionAria: copy.mapRegionAria,
      unlockMap: copy.mapUnlockLabel,
      lockScroll: copy.mapLockLabel,
      tileFallback: copy.mapTileErrorNotice,
      noCoordsFallback: copy.noCoordsBadge,
      selectedStopAria: (order, name) => `${copy.stopOrderBadge(order)} ${name}`,
      unselectedPinAria: (name) => name,
    }),
    [copy],
  );

  const handleSelectScenario = useCallback(
    (scenarioId: string) => {
      setMapActivated(true);
      setSaveReport(null);

      const nextState = askSavvyReducer(
        stateRef.current,
        { type: "SELECT_SCENARIO", scenarioId },
        dataset,
      );
      stateRef.current = nextState;
      setState(nextState);
      setFramingRevision((rev) => rev + 1);

      if (!hasStartedRef.current) {
        hasStartedRef.current = true;
        emitAskSavvyTelemetry({
          event: "ask_start",
          locale,
          entry: "home",
          scenarioCode: scenarioId,
        });
      }

      const guide = nextState.activeGuideSlug
        ? dataset.guidesBySlug[nextState.activeGuideSlug]
        : null;
      const isZero = nextState.status === "zero-results";
      const totalCount = isZero ? 0 : guide?.totalPlacesCount ?? nextState.visiblePlaceIds.length;
      const mappedCount = isZero ? 0 : guide?.mappedPlacesCount ?? 0;

      emitAskSavvyTelemetry({
        event: "ask_results",
        locale,
        entry: "home",
        scenarioCode: scenarioId,
        totalCount,
        mappedCount,
        selectedCount: nextState.selectedPlaceIds.length,
        resultCategory: isZero ? "zero_results" : "ok",
      });

      setLiveAnnouncement(announceAskSavvyResults(locale, totalCount, mappedCount, isZero));
      refreshTargetInspection();
    },
    [dataset, locale, refreshTargetInspection],
  );

  const handlePreviewTileClick = useCallback(
    (placeId: string) => {
      const entryId = dataset.entryScenarioIds[0];
      if (!entryId) return;
      setMapActivated(true);
      setSaveReport(null);

      const opened = askSavvyReducer(
        stateRef.current,
        { type: "SELECT_SCENARIO", scenarioId: entryId },
        dataset,
      );
      const focused = askSavvyReducer(
        opened,
        { type: "FOCUS_PLACE", placeId },
        dataset,
      );
      stateRef.current = focused;
      setState(focused);
      setFramingRevision((rev) => rev + 1);

      if (!hasStartedRef.current) {
        hasStartedRef.current = true;
        emitAskSavvyTelemetry({
          event: "ask_start",
          locale,
          entry: "home",
          scenarioCode: entryId,
        });
      }
      refreshTargetInspection();
    },
    [dataset, locale, refreshTargetInspection],
  );

  const handleFocusPlace = useCallback(
    (placeId: string) => {
      const nextState = askSavvyReducer(
        stateRef.current,
        { type: "FOCUS_PLACE", placeId },
        dataset,
      );
      stateRef.current = nextState;
      setState(nextState);
      setFramingRevision((rev) => rev + 1);
    },
    [dataset],
  );

  const handleStepCard = useCallback(
    (delta: -1 | 1) => {
      const nextState = askSavvyReducer(
        stateRef.current,
        { type: "STEP_CARD", delta },
        dataset,
      );
      stateRef.current = nextState;
      setState(nextState);
      setFramingRevision((rev) => rev + 1);
    },
    [dataset],
  );

  const handleSelectPlace = useCallback(
    (place: AskSavvyPlace, mode: "append" | "replace-first" | "toggle" = "toggle") => {
      setSaveReport(null);
      const wasSelected = stateRef.current.selectedPlaceIds.includes(place.placeId);
      const nextState = askSavvyReducer(
        stateRef.current,
        { type: "SELECT_PLACE", placeId: place.placeId, mode },
        dataset,
      );
      stateRef.current = nextState;
      setState(nextState);
      setFramingRevision((rev) => rev + 1);

      const actionKind: "selected" | "replaced" | "removed" =
        mode === "replace-first"
          ? "replaced"
          : mode === "toggle" && wasSelected
            ? "removed"
            : "selected";

      setLiveAnnouncement(
        announceAskSavvySelection(
          locale,
          place.originalName,
          nextState.selectedPlaceIds.length,
          actionKind,
        ),
      );

      emitAskSavvyTelemetry({
        event: "ask_select",
        locale,
        entry: "home",
        scenarioCode: nextState.activeScenarioId ?? undefined,
        selectedCount: nextState.selectedPlaceIds.length,
      });
    },
    [dataset, locale],
  );

  const handleRemoveSelected = useCallback(
    (place: AskSavvyPlace) => {
      setSaveReport(null);
      const nextState = askSavvyReducer(
        stateRef.current,
        { type: "REMOVE_SELECTED_PLACE", placeId: place.placeId },
        dataset,
      );
      stateRef.current = nextState;
      setState(nextState);
      setFramingRevision((rev) => rev + 1);

      setLiveAnnouncement(
        announceAskSavvySelection(
          locale,
          place.originalName,
          nextState.selectedPlaceIds.length,
          "removed",
        ),
      );

      emitAskSavvyTelemetry({
        event: "ask_select",
        locale,
        entry: "home",
        scenarioCode: nextState.activeScenarioId ?? undefined,
        selectedCount: nextState.selectedPlaceIds.length,
      });
    },
    [dataset, locale],
  );

  const handleClearFilter = useCallback(() => {
    setSaveReport(null);
    const nextState = askSavvyReducer(stateRef.current, { type: "CLEAR_FILTER" }, dataset);
    stateRef.current = nextState;
    setState(nextState);
    setFramingRevision((rev) => rev + 1);

    const guide = nextState.activeGuideSlug
      ? dataset.guidesBySlug[nextState.activeGuideSlug]
      : null;
    if (guide) {
      setLiveAnnouncement(
        announceAskSavvyResults(locale, guide.totalPlacesCount, guide.mappedPlacesCount, false),
      );
    }
  }, [dataset, locale]);

  const handleGoBack = useCallback(() => {
    setSaveReport(null);
    const nextState = askSavvyReducer(stateRef.current, { type: "GO_BACK" }, dataset);
    stateRef.current = nextState;
    setState(nextState);
    setFramingRevision((rev) => rev + 1);
  }, [dataset]);

  const handleReset = useCallback(() => {
    setSaveReport(null);
    const nextState = askSavvyReducer(stateRef.current, { type: "RESET" }, dataset);
    stateRef.current = nextState;
    setState(nextState);
    setFramingRevision((rev) => rev + 1);
    refreshTargetInspection();
  }, [dataset, refreshTargetInspection]);

  const runSave = useCallback(
    (placesToSave: readonly AskSavvyPlace[]) => {
      if (placesToSave.length === 0) return;
      const report = savePlacesToPlanner(placesToSave, { locale });
      setSaveReport(report);
      refreshTargetInspection();

      const summary = formatSaveResultSummary(locale, report);
      setLiveAnnouncement(summary);

      emitAskSavvyTelemetry({
        event: "ask_save_result",
        locale,
        entry: "home",
        scenarioCode: stateRef.current.activeScenarioId ?? undefined,
        selectedCount: placesToSave.length,
        addedCount: report.added.length,
        alreadyExistsCount: report.alreadyExists.length,
        failedCount: report.failed.length,
        resultCategory: mapSaveStatusToTelemetryCategory(report.status, report),
      });
    },
    [locale, refreshTargetInspection],
  );

  const handleRetryFailed = useCallback(() => {
    if (!saveReport || saveReport.failed.length === 0) return;
    const retryRes = retryFailedPlannerSave(saveReport, { locale });
    const merged = mergeRetryReport(saveReport, retryRes);
    setSaveReport(merged);
    refreshTargetInspection();

    const summary = formatSaveResultSummary(locale, merged);
    setLiveAnnouncement(summary);

    emitAskSavvyTelemetry({
      event: "ask_save_result",
      locale,
      entry: "home",
      scenarioCode: stateRef.current.activeScenarioId ?? undefined,
      selectedCount: saveReport.failed.length,
      addedCount: retryRes.added.length,
      alreadyExistsCount: retryRes.alreadyExists.length,
      failedCount: retryRes.failed.length,
      resultCategory: mapSaveStatusToTelemetryCategory(retryRes.status, retryRes),
    });
  }, [saveReport, locale, refreshTargetInspection]);

  const handleOpenPlannerClick = useCallback(() => {
    emitAskSavvyTelemetry({
      event: "ask_open_planner",
      locale,
      entry: "home",
      scenarioCode: stateRef.current.activeScenarioId ?? undefined,
      selectedCount: stateRef.current.selectedPlaceIds.length,
    });
  }, [locale]);

  const markPhotoBroken = useCallback((placeId: string) => {
    setBrokenPhotos((prev) => (prev[placeId] ? prev : { ...prev, [placeId]: true }));
  }, []);

  const focusedIndex = useMemo(() => {
    if (!focusedPlace) return -1;
    return visiblePlaces.findIndex((p) => p.placeId === focusedPlace.placeId);
  }, [focusedPlace, visiblePlaces]);

  const focusedStopOrder = focusedPlace
    ? getStopOrderForPlace(state, focusedPlace.placeId)
    : null;

  const isIdle = state.status === "idle";
  const isZeroResults = state.status === "zero-results";
  const showBack = canGoBack(state);
  const canReset = !isIdle || state.selectedPlaceIds.length > 0;

  return (
    <section className="ask-interactive" aria-labelledby="ask-hero-heading">
      {/* Screen-reader polite live announcements for results, selection, and save feedback */}
      <div
        className="ask-sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="ask-live-region"
      >
        {liveAnnouncement}
      </div>

      {/* 1. Above-the-fold: Headline + Single Prompt + Explicit Neighborhood Preset Chips */}
      <header className="ask-hero">
        <div className="ask-hero-top">
          <p className="ask-kicker">
            <span className="ask-kicker-dot" aria-hidden="true" />
            <span>{copy.eyebrow}</span>
            <span aria-hidden="true">·</span>
            <span>{copy.neighborhoodScopeNote}</span>
          </p>
          <div className="ask-hero-links">
            <a className="ask-inline-link" href={exploreHref} data-testid="ask-hero-explore-link">
              {copy.exploreFullMapLabel} →
            </a>
            <a className="ask-inline-link" href={appHref} data-testid="ask-hero-app-link">
              {copy.appEntryLabel} →
            </a>
          </div>
        </div>

        <h1 id="ask-hero-heading" className="ask-hero-title">
          {copy.headline}
        </h1>
        <p className="ask-hero-prompt" data-testid="ask-prompt-line">
          {copy.prompt}
        </p>

        <div
          className="ask-chip-row"
          role="group"
          aria-label={copy.controlsRegionAria}
          data-testid="ask-entry-chips"
        >
          {entryScenarios.map((scenario, idx) => {
            const isActive = state.activeScenarioId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                className={`ask-scenario-chip${idx === 0 && isIdle ? " ask-scenario-chip--primary" : ""}`}
                aria-pressed={isActive}
                data-scenario-id={scenario.id}
                data-testid={`ask-chip-${scenario.id}`}
                onClick={() => handleSelectScenario(scenario.id)}
              >
                {scenario.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* 2. Interactive Split Stage (Desktop: Left Controls / Right Map / Bottom Cards; Mobile: Q -> Map -> Card -> Next) */}
      <div className="ask-stage" data-status={state.status} data-testid="ask-stage">
        {/* Region A: Latest Question, 1-Sentence Answer, Back/Reset */}
        <section
          className="ask-region-question"
          aria-label={copy.controlsRegionAria}
          data-testid="ask-question-panel"
        >
          <div className="ask-q-head">
            <span className="ask-q-badge">
              {activeGuide ? `${activeGuide.city} · ${activeGuide.title}` : copy.neighborhoodScopeNote}
            </span>
            {!isIdle ? (
              <div className="ask-q-controls">
                <button
                  type="button"
                  className="ask-tool-btn"
                  data-testid="ask-back-btn"
                  disabled={!showBack}
                  onClick={handleGoBack}
                >
                  {copy.backOneTurnLabel}
                </button>
                <button
                  type="button"
                  className="ask-tool-btn"
                  data-testid="ask-reset-btn"
                  disabled={!canReset}
                  onClick={handleReset}
                >
                  {copy.resetLabel}
                </button>
              </div>
            ) : null}
          </div>

          {activeScenario ? (
            <>
              <h2 className="ask-q-current" data-testid="ask-active-question">
                {activeScenario.label}
              </h2>
              <p className="ask-q-answer" data-testid="ask-active-answer">
                {activeScenario.answer}
              </p>
            </>
          ) : (
            <>
              <h2 className="ask-q-current">
                {defaultGuide ? defaultGuide.title : copy.neighborhoodScopeNote}
              </h2>
              <p className="ask-q-answer">{copy.localBrowserNote}</p>
            </>
          )}

          {activeGuide ? (
            <div className="ask-count-row" data-testid="ask-place-count-summary">
              <span>
                {copy.guidePlaceCountSummary(
                  activeGuide.totalPlacesCount,
                  activeGuide.mappedPlacesCount,
                )}
              </span>
              {activeGuide.mappedPlacesCount < activeGuide.totalPlacesCount ? (
                <span className="ask-count-missing" data-testid="ask-partial-coords-count">
                  {activeGuide.totalPlacesCount - activeGuide.mappedPlacesCount} {copy.noCoordsBadge}
                </span>
              ) : null}
              <a
                className="ask-inline-link"
                href={activeGuide.guideHref}
                data-testid="ask-source-guide-link"
              >
                {copy.sourceGuideLabel} →
              </a>
            </div>
          ) : null}
        </section>

        {/* Region B: Map Primary (Static Real-Photo Preview while idle; Lazy Leaflet Map once user interacts) */}
        <section
          className="ask-region-map"
          aria-label={copy.mapRegionAria}
          data-testid="ask-map-region"
        >
          {mapActivated && !isIdle ? (
            isZeroResults ? (
              <div className="ask-map-empty" data-testid="ask-map-zero-state" role="status">
                <p>{copy.zeroResultsTitle}</p>
              </div>
            ) : (
              <AskSavvyMapDynamic
                places={mapPlaces}
                focusedPlaceId={state.focusedPlaceId}
                selectedPlaceIds={state.selectedPlaceIds}
                framingMode={toMapFraming(state.mapViewportMode)}
                framingRevision={framingRevision}
                copy={mapCopy}
                onFocusPlace={handleFocusPlace}
              />
            )
          ) : defaultGuide ? (
            <div className="ask-preview-stage" data-testid="ask-idle-preview">
              <div className="ask-preview-head">
                <p className="ask-preview-title">{defaultGuide.title}</p>
                <p className="ask-preview-meta">
                  {copy.guidePlaceCountSummary(
                    defaultGuide.totalPlacesCount,
                    defaultGuide.mappedPlacesCount,
                  )}
                </p>
              </div>
              <div className="ask-preview-grid">
                {defaultGuide.places.slice(0, 6).map((place) => {
                  const hasPhoto = Boolean(place.photoSrc) && !brokenPhotos[place.placeId];
                  return (
                    <button
                      key={place.placeId}
                      type="button"
                      className="ask-preview-tile"
                      data-testid={`ask-preview-tile-${place.originalIndex}`}
                      onClick={() => handlePreviewTileClick(place.placeId)}
                    >
                      <span className="ask-preview-photo-wrap">
                        {hasPhoto && place.photoSrc ? (
                          <img
                            src={place.photoSrc}
                            alt={place.originalName}
                            width={320}
                            height={240}
                            loading="eager"
                            decoding="async"
                            onError={() => markPhotoBroken(place.placeId)}
                          />
                        ) : (
                          <span className="ask-preview-photo-fallback" aria-hidden="true">
                            {place.originalName.slice(0, 1)}
                          </span>
                        )}
                      </span>
                      <span className="ask-preview-name">{place.originalName}</span>
                    </button>
                  );
                })}
              </div>
              <div className="ask-preview-foot">
                <span>{copy.selectionOrderDisclaimer}</span>
                <a className="ask-inline-link" href={defaultGuide.guideHref}>
                  {copy.sourceGuideLabel} →
                </a>
              </div>
            </div>
          ) : null}
        </section>

        {/* Region C: Synced Current Place Card + Prev/Next + Candidate Strip (or Zero-Results) */}
        {!isIdle ? (
          <section
            className="ask-region-cards"
            aria-label={copy.cardsRegionAria}
            data-testid="ask-cards-region"
          >
            {isZeroResults ? (
              <div className="ask-zero-box" data-testid="ask-zero-results" role="status">
                <h3 className="ask-zero-title">{copy.zeroResultsTitle}</h3>
                <p className="ask-zero-desc">{copy.zeroResultsBody}</p>
                <div className="ask-action-row">
                  <button
                    type="button"
                    className="ask-btn-primary"
                    data-testid="ask-clear-filter"
                    onClick={handleClearFilter}
                  >
                    {copy.clearFilterLabel}
                  </button>
                  <a className="ask-btn-secondary" href={exploreHref}>
                    {copy.exploreFullMapLabel}
                  </a>
                </div>
              </div>
            ) : focusedPlace ? (
              <>
                <div className="ask-cards-bar">
                  <div className="ask-cards-nav">
                    <button
                      type="button"
                      className="ask-nav-btn"
                      data-testid="ask-card-prev"
                      disabled={visiblePlaces.length <= 1}
                      onClick={() => handleStepCard(-1)}
                    >
                      ← {copy.prevCardLabel}
                    </button>
                    <span className="ask-cards-pos" data-testid="ask-card-position">
                      {copy.cardPositionLabel(
                        focusedIndex >= 0 ? focusedIndex + 1 : 1,
                        visiblePlaces.length,
                      )}
                    </span>
                    <button
                      type="button"
                      className="ask-nav-btn"
                      data-testid="ask-card-next"
                      disabled={visiblePlaces.length <= 1}
                      onClick={() => handleStepCard(1)}
                    >
                      {copy.nextCardLabel} →
                    </button>
                  </div>
                </div>

                <article
                  className={`ask-active-card${focusedStopOrder !== null ? " is-selected" : ""}`}
                  data-testid="ask-active-card"
                  data-place-id={focusedPlace.placeId}
                  data-selected={focusedStopOrder !== null ? "true" : "false"}
                >
                  <div className="ask-active-media">
                    {focusedPlace.photoSrc && !brokenPhotos[focusedPlace.placeId] ? (
                      <img
                        src={focusedPlace.photoSrc}
                        alt={focusedPlace.originalName}
                        width={480}
                        height={360}
                        loading="eager"
                        decoding="async"
                        onError={() => markPhotoBroken(focusedPlace.placeId)}
                      />
                    ) : (
                      <div className="ask-photo-fallback" data-testid="ask-photo-fallback">
                        <span className="ask-photo-fallback-char" aria-hidden="true">
                          {focusedPlace.originalName.slice(0, 1)}
                        </span>
                        <span>{copy.photoFallbackLabel}</span>
                      </div>
                    )}
                  </div>

                  <div className="ask-active-body">
                    <div className="ask-active-head">
                      <h3 className="ask-active-name" data-testid="ask-active-card-name">
                        {focusedPlace.originalName}
                      </h3>
                      {focusedStopOrder !== null ? (
                        <span
                          className="ask-status-pill ask-status-pill--selected"
                          data-testid="ask-active-card-order"
                        >
                          ✓ {copy.stopOrderBadge(focusedStopOrder)}
                        </span>
                      ) : null}
                      {!focusedPlace.hasValidCoords ? (
                        <span
                          className="ask-status-pill ask-status-pill--warn"
                          data-testid="ask-no-coords-badge"
                        >
                          {copy.noCoordsBadge}
                        </span>
                      ) : null}
                      {focusedPlace.isOriginalLanguageFallback ? (
                        <span className="ask-status-pill" data-testid="ask-original-lang-badge">
                          {copy.originalLangBadge}
                        </span>
                      ) : null}
                    </div>

                    <p className="ask-active-meta">
                      {focusedPlace.rating !== null ? `★ ${focusedPlace.rating.toFixed(1)} · ` : ""}
                      {focusedPlace.metro || focusedPlace.category}
                    </p>

                    <p className="ask-active-curation" data-testid="ask-active-card-curation">
                      {focusedPlace.curation}
                    </p>

                    {focusedPlace.localAddress ? (
                      <p className="ask-active-address" data-testid="ask-active-card-address">
                        {focusedPlace.localAddress}
                      </p>
                    ) : null}

                    <div className="ask-active-source">
                      {focusedPlace.mapHref ? (
                        <a
                          className="ask-inline-link"
                          href={focusedPlace.mapHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid="ask-active-card-map-link"
                        >
                          {copy.viewLocationLabel} ↗
                        </a>
                      ) : null}
                      <a
                        className="ask-inline-link"
                        href={focusedPlace.guideHref}
                        data-testid="ask-active-card-guide-link"
                      >
                        {copy.sourceGuideLabel}（{focusedPlace.guideTitle}）
                      </a>
                    </div>

                    {selectedPlaces.length === 0 && targetInspection ? (
                      <div
                        className={`ask-notice-box${targetInspection.kind === "other-city-only" || targetInspection.kind === "storage-blocked" ? " ask-notice-box--warn" : ""}`}
                        data-testid="ask-card-target-notice"
                        data-target-kind={targetInspection.kind}
                      >
                        <p>{formatTargetTripNotice(locale, targetInspection)}</p>
                        {targetInspection.kind === "other-city-only" ? (
                          <div className="ask-action-row">
                            <a
                              className="ask-btn-secondary"
                              href={targetInspection.plannerCreateHref}
                              data-testid="ask-card-cross-city-create-link"
                              onClick={handleOpenPlannerClick}
                            >
                              {copy.openPlannerCreateTripLabel} →
                            </a>
                          </div>
                        ) : null}
                        {targetInspection.kind === "storage-blocked" && activeGuide ? (
                          <div className="ask-action-row">
                            <a className="ask-inline-link" href={activeGuide.guideHref}>
                              {copy.sourceGuideLabel} →
                            </a>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="ask-active-actions">
                      <button
                        type="button"
                        className={
                          focusedStopOrder !== null ? "ask-btn-secondary" : "ask-btn-primary"
                        }
                        aria-pressed={focusedStopOrder !== null}
                        data-testid="ask-card-select-btn"
                        onClick={() => handleSelectPlace(focusedPlace, "toggle")}
                      >
                        {focusedStopOrder !== null
                          ? `✓ ${copy.selectedPlaceLabel}（${copy.stopOrderBadge(focusedStopOrder)}）`
                          : copy.selectPlaceLabel}
                      </button>

                      {state.selectedPlaceIds.length >= 1 && focusedStopOrder !== 1 ? (
                        <button
                          type="button"
                          className="ask-btn-secondary"
                          data-testid="ask-card-replace-stop1-btn"
                          onClick={() => handleSelectPlace(focusedPlace, "replace-first")}
                        >
                          {copy.replaceStop1Label}
                        </button>
                      ) : null}

                      <button
                        type="button"
                        className="ask-btn-secondary"
                        data-testid="ask-card-save-single"
                        onClick={() => runSave([focusedPlace])}
                      >
                        {copy.saveSingleLabel}
                      </button>
                    </div>
                  </div>
                </article>

                {visiblePlaces.length > 1 ? (
                  <div
                    className="ask-mini-grid"
                    role="list"
                    aria-label={copy.cardsRegionAria}
                    data-testid="ask-mini-cards"
                  >
                    {visiblePlaces.map((place) => {
                      const isFocused = place.placeId === focusedPlace.placeId;
                      const stopOrder = getStopOrderForPlace(state, place.placeId);
                      const hasPhoto = Boolean(place.photoSrc) && !brokenPhotos[place.placeId];
                      return (
                        <button
                          key={place.placeId}
                          type="button"
                          role="listitem"
                          className={`ask-mini-card${isFocused ? " is-focused" : ""}${stopOrder !== null ? " is-selected" : ""}`}
                          aria-pressed={isFocused}
                          data-place-id={place.placeId}
                          data-testid={`ask-mini-card-${place.originalIndex}`}
                          onClick={() => handleFocusPlace(place.placeId)}
                        >
                          <span className="ask-mini-thumb">
                            {hasPhoto && place.photoSrc ? (
                              <img
                                src={place.photoSrc}
                                alt=""
                                width={40}
                                height={40}
                                loading="lazy"
                                decoding="async"
                                onError={() => markPhotoBroken(place.placeId)}
                              />
                            ) : (
                              place.originalName.slice(0, 1)
                            )}
                          </span>
                          <span className="ask-mini-info">
                            <span className="ask-mini-name">{place.originalName}</span>
                            <span className="ask-mini-sub">
                              {stopOrder !== null
                                ? `✓ ${copy.stopOrderBadge(stopOrder)}`
                                : !place.hasValidCoords
                                  ? copy.noCoordsBadge
                                  : place.indexLabel}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </>
            ) : null}
          </section>
        ) : null}

        {/* Region D: Next-Step Scenario Chips, Selected List, Pre-Save Notice & Verified Save Result */}
        <section className="ask-region-next" data-testid="ask-next-region">
          {nextScenarios.length > 0 ? (
            <div className="ask-panel-card" data-testid="ask-next-steps">
              <p className="ask-panel-label">{copy.nextStepsHeading}</p>
              <div className="ask-chip-row">
                {nextScenarios.map((scenario) => (
                  <button
                    key={scenario.id}
                    type="button"
                    className="ask-scenario-chip"
                    data-scenario-id={scenario.id}
                    data-testid={`ask-chip-${scenario.id}`}
                    onClick={() => handleSelectScenario(scenario.id)}
                  >
                    {scenario.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {selectedPlaces.length > 0 || saveReport ? (
            <div className="ask-panel-card" data-testid="ask-selection-panel">
              {selectedPlaces.length > 0 ? (
                <>
                  <p className="ask-panel-label">
                    {copy.selectedListHeading(selectedPlaces.length)}
                  </p>
                  <ol className="ask-selected-list" data-testid="ask-selected-list">
                    {selectedPlaces.map(({ place, order }) => (
                      <li
                        key={place.placeId}
                        className="ask-selected-item"
                        data-testid={`ask-selected-stop-${order}`}
                        data-place-id={place.placeId}
                      >
                        <button
                          type="button"
                          className="ask-selected-focus-btn"
                          onClick={() => handleFocusPlace(place.placeId)}
                        >
                          <span className="ask-order-pill" aria-hidden="true">
                            {order}
                          </span>
                          <span className="ask-selected-name">{place.originalName}</span>
                        </button>
                        <button
                          type="button"
                          className="ask-remove-btn"
                          data-testid={`ask-remove-stop-${order}`}
                          aria-label={`${copy.removeStopLabel(order)}: ${place.originalName}`}
                          onClick={() => handleRemoveSelected(place)}
                        >
                          {copy.removeStopLabel(order)}
                        </button>
                      </li>
                    ))}
                  </ol>
                  <p className="ask-order-hint">{copy.selectionOrderDisclaimer}</p>

                  {/* Pre-save target trip notice */}
                  {targetInspection ? (
                    <div
                      className={`ask-notice-box${targetInspection.kind === "other-city-only" || targetInspection.kind === "storage-blocked" ? " ask-notice-box--warn" : ""}`}
                      data-testid="ask-target-trip-notice"
                      data-target-kind={targetInspection.kind}
                    >
                      <p>{formatTargetTripNotice(locale, targetInspection)}</p>
                      {targetInspection.kind === "other-city-only" ? (
                        <div className="ask-action-row">
                          <a
                            className="ask-btn-secondary"
                            href={targetInspection.plannerCreateHref}
                            data-testid="ask-cross-city-create-link"
                            onClick={handleOpenPlannerClick}
                          >
                            {copy.openPlannerCreateTripLabel} →
                          </a>
                        </div>
                      ) : null}
                      {targetInspection.kind === "storage-blocked" && activeGuide ? (
                        <div className="ask-action-row">
                          <a className="ask-inline-link" href={activeGuide.guideHref}>
                            {copy.sourceGuideLabel} →
                          </a>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="ask-action-row">
                    <button
                      type="button"
                      className="ask-btn-primary"
                      data-testid="ask-save-selected"
                      onClick={() => runSave(selectedPlaces.map((item) => item.place))}
                    >
                      {copy.saveSelectedLabel(selectedPlaces.length)}
                    </button>
                  </div>
                </>
              ) : null}

              {/* Post-save verified per-item summary */}
              {saveReport ? (
                <div
                  className="ask-save-summary"
                  data-testid="ask-save-summary"
                  data-save-status={saveReport.status}
                  role="region"
                  aria-live="polite"
                >
                  <p className="ask-save-summary-title" data-testid="ask-save-summary-text">
                    {formatSaveResultSummary(locale, saveReport)}
                  </p>
                  <p className="ask-save-summary-detail">{copy.localBrowserNote}</p>

                  <ul className="ask-save-item-list" data-testid="ask-save-item-list">
                    {saveReport.added.map((place) => (
                      <li
                        key={`added-${place.saveKey}`}
                        className="ask-save-item-row"
                        data-item-status="added"
                      >
                        <span>{place.originalName}</span>
                        <span className="ask-save-status">✓ +1</span>
                      </li>
                    ))}
                    {saveReport.alreadyExists.map((place) => (
                      <li
                        key={`exists-${place.saveKey}`}
                        className="ask-save-item-row"
                        data-item-status="already-exists"
                      >
                        <span>{place.originalName}</span>
                        <span className="ask-save-status">{copy.selectedPlaceLabel}</span>
                      </li>
                    ))}
                    {saveReport.failed.map(({ place, reason }) => (
                      <li
                        key={`failed-${place.saveKey}`}
                        className="ask-save-item-row"
                        data-item-status="failed"
                        data-failure-reason={reason}
                      >
                        <span>{place.originalName}</span>
                        <span className="ask-save-status ask-save-status--failed">
                          {copy.failureReasons[reason]}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="ask-action-row">
                    {saveReport.failed.length > 0 &&
                    saveReport.status !== "cross-city-blocked" ? (
                      <button
                        type="button"
                        className="ask-btn-primary"
                        data-testid="ask-retry-failed"
                        onClick={handleRetryFailed}
                      >
                        {copy.retryFailedLabel(saveReport.failed.length)}
                      </button>
                    ) : null}

                    {saveReport.status === "cross-city-blocked" ? (
                      <a
                        className="ask-btn-primary"
                        href={saveReport.plannerCreateHref}
                        data-testid="ask-open-planner-cta"
                        onClick={handleOpenPlannerClick}
                      >
                        {copy.openPlannerCreateTripLabel} →
                      </a>
                    ) : (
                      <a
                        className={
                          saveReport.failed.length > 0 ? "ask-btn-secondary" : "ask-btn-primary"
                        }
                        href={saveReport.plannerWorkspaceHref || plannerFallbackHref}
                        data-testid="ask-open-planner-cta"
                        onClick={handleOpenPlannerClick}
                      >
                        {copy.openPlannerLabel} →
                      </a>
                    )}

                    <a
                      className="ask-btn-secondary"
                      href={appHref}
                      data-testid="ask-open-app-cta"
                    >
                      {copy.appEntryLabel}
                    </a>

                    {saveReport.sourceGuideHref ? (
                      <a
                        className="ask-inline-link"
                        href={saveReport.sourceGuideHref}
                        data-testid="ask-save-source-guide-link"
                      >
                        {copy.sourceGuideLabel} →
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
    </section>
  );
}
