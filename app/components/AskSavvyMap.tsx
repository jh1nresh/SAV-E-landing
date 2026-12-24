"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";

export type AskSavvyMapPlace = {
  placeId: string;
  originalIndex: number;
  name: string;
  localAddress: string;
  lat?: number;
  lng?: number;
  photoSrc?: string;
};

export type AskSavvyMapFraming = "all" | "focused" | "selected";

export type AskSavvyMapCopy = {
  mapRegionAria: string;
  unlockMap: string;
  lockScroll: string;
  tileFallback: string;
  noCoordsFallback: string;
  selectedStopAria: (order: number, name: string) => string;
  unselectedPinAria: (name: string) => string;
};

export type AskSavvyMapProps = {
  places: readonly AskSavvyMapPlace[];
  focusedPlaceId: string | null;
  selectedPlaceIds: readonly string[];
  framingMode: AskSavvyMapFraming;
  framingRevision: number;
  copy: AskSavvyMapCopy;
  onFocusPlace: (placeId: string) => void;
};

type MappablePlace = AskSavvyMapPlace & {
  lat: number;
  lng: number;
  displayLat: number;
  displayLng: number;
};

const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors';

const SPIDERFY_CLUSTER_THRESHOLD = 0.00004;
const SPIDERFY_BASE_RADIUS = 0.00015;
const MIN_PIN_SEPARATION_M = 135;
const METERS_PER_DEG_LAT = 111_320;
const FOCUS_ZOOM = 15;
const PIN_SIZE_PX = 44;

function isValidLatLng(lat: unknown, lng: unknown): boolean {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

function applyDeterministicSpiderfy(places: readonly AskSavvyMapPlace[]): MappablePlace[] {
  const valid = places.filter(
    (p): p is AskSavvyMapPlace & { lat: number; lng: number } => isValidLatLng(p.lat, p.lng),
  );
  const assignedCluster = new Array<number>(valid.length).fill(-1);
  const clusters: number[][] = [];

  for (let i = 0; i < valid.length; i += 1) {
    if (assignedCluster[i] !== -1) continue;
    const clusterId = clusters.length;
    const members = [i];
    assignedCluster[i] = clusterId;
    for (let j = i + 1; j < valid.length; j += 1) {
      if (assignedCluster[j] !== -1) continue;
      if (
        Math.abs(valid[i].lat - valid[j].lat) <= SPIDERFY_CLUSTER_THRESHOLD &&
        Math.abs(valid[i].lng - valid[j].lng) <= SPIDERFY_CLUSTER_THRESHOLD
      ) {
        assignedCluster[j] = clusterId;
        members.push(j);
      }
    }
    clusters.push(members);
  }

  const out: MappablePlace[] = valid.map((p) => ({
    ...p,
    displayLat: p.lat,
    displayLng: p.lng,
  }));

  for (const members of clusters) {
    if (members.length <= 1) continue;
    const count = members.length;
    for (let k = 0; k < count; k += 1) {
      const idx = members[k];
      const ring = Math.floor(k / 8);
      const inRingCount = Math.min(8, count - ring * 8);
      const angle = (2 * Math.PI * (k % 8)) / inRingCount - Math.PI / 2;
      const radius = SPIDERFY_BASE_RADIUS * (1 + ring * 0.6);
      const latCos = Math.max(0.2, Math.cos((out[idx].lat * Math.PI) / 180));
      out[idx].displayLat = out[idx].lat + radius * Math.sin(angle);
      out[idx].displayLng = out[idx].lng + (radius * Math.cos(angle)) / latCos;
    }
  }

  // Deterministic minimum-separation relaxation so dense neighborhood clusters
  // never occlude each other's clickable pin centers at FOCUS_ZOOM (15).
  if (out.length > 1) {
    const meanLat = out.reduce((sum, p) => sum + p.lat, 0) / out.length;
    const metersPerDegLng = Math.max(
      10_000,
      METERS_PER_DEG_LAT * Math.cos((meanLat * Math.PI) / 180),
    );
    for (let iter = 0; iter < 16; iter += 1) {
      let moved = false;
      for (let i = 0; i < out.length; i += 1) {
        for (let j = i + 1; j < out.length; j += 1) {
          const dx = (out[j].displayLng - out[i].displayLng) * metersPerDegLng;
          const dy = (out[j].displayLat - out[i].displayLat) * METERS_PER_DEG_LAT;
          const dist = Math.hypot(dx, dy);
          if (dist < MIN_PIN_SEPARATION_M) {
            const safeDist = dist > 0.01 ? dist : 0.01;
            const push = (MIN_PIN_SEPARATION_M - dist) * 0.52;
            const ux = dist > 0.01 ? dx / safeDist : Math.cos(i + j);
            const uy = dist > 0.01 ? dy / safeDist : Math.sin(i + j);
            const dLng = (ux * push) / metersPerDegLng;
            const dLat = (uy * push) / METERS_PER_DEG_LAT;
            out[i].displayLng -= dLng;
            out[i].displayLat -= dLat;
            out[j].displayLng += dLng;
            out[j].displayLat += dLat;
            moved = true;
          }
        }
      }
      if (!moved) break;
    }
  }

  return out;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function buildPinElement(
  place: MappablePlace,
  isFocused: boolean,
  selectedOrder: number | null,
  copy: AskSavvyMapCopy,
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  const classes = ["ask-pin-btn"];
  if (isFocused) classes.push("is-focused");
  if (selectedOrder !== null) classes.push("is-selected");
  if (!place.photoSrc) classes.push("is-fallback");
  button.className = classes.join(" ");
  button.dataset.placeId = place.placeId;
  button.dataset.focused = isFocused ? "true" : "false";
  button.dataset.selectedOrder = selectedOrder !== null ? String(selectedOrder) : "";
  button.dataset.testid = `ask-map-pin-${place.originalIndex}`;
  button.setAttribute(
    "aria-label",
    selectedOrder !== null
      ? copy.selectedStopAria(selectedOrder, place.name)
      : copy.unselectedPinAria(place.name),
  );
  button.setAttribute("aria-pressed", isFocused ? "true" : "false");

  const monogram = document.createElement("span");
  monogram.className = "ask-pin-monogram";
  monogram.textContent = place.name.trim().slice(0, 1) || String(place.originalIndex);
  button.appendChild(monogram);

  if (place.photoSrc) {
    const img = document.createElement("img");
    img.className = "ask-pin-photo";
    img.src = place.photoSrc;
    img.alt = "";
    img.width = PIN_SIZE_PX;
    img.height = PIN_SIZE_PX;
    img.decoding = "async";
    img.loading = "eager";
    img.addEventListener(
      "error",
      () => {
        img.remove();
        button.classList.add("is-fallback");
      },
      { once: true },
    );
    button.appendChild(img);
  }

  const badge = document.createElement("span");
  badge.className = "ask-pin-order";
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = selectedOrder !== null ? String(selectedOrder) : "";
  badge.hidden = selectedOrder === null;
  button.appendChild(badge);

  return button;
}

export default function AskSavvyMap({
  places,
  focusedPlaceId,
  selectedPlaceIds,
  framingMode,
  framingRevision,
  copy,
  onFocusPlace,
}: AskSavvyMapProps) {
  const displayPlaces = useMemo(() => applyDeterministicSpiderfy(places), [places]);
  const [mapInteractive, setMapInteractive] = useState(false);
  const [tileDegraded, setTileDegraded] = useState(false);
  const [reducedMotionState, setReducedMotionState] = useState(false);
  const [lastCameraAnimated, setLastCameraAnimated] = useState(false);

  const mapWrapRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<
    Array<{ place: MappablePlace; marker: L.Marker; el: HTMLButtonElement }>
  >([]);
  const onFocusRef = useRef(onFocusPlace);
  const copyRef = useRef(copy);
  const initialCameraDoneRef = useRef(false);

  onFocusRef.current = onFocusPlace;
  copyRef.current = copy;

  const selectedOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    selectedPlaceIds.forEach((id, idx) => {
      map.set(id, idx + 1);
    });
    return map;
  }, [selectedPlaceIds]);

  const placesSignature = useMemo(
    () => displayPlaces.map((p) => `${p.placeId}:${p.displayLat}:${p.displayLng}`).join("|"),
    [displayPlaces],
  );

  // Track reduced-motion media query
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotionState(mql.matches);
    sync();
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", sync);
      return () => mql.removeEventListener("change", sync);
    }
    return undefined;
  }, []);

  // Initialize Leaflet map and pins whenever the mappable place set changes
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || displayPlaces.length === 0) return;

    initialCameraDoneRef.current = false;

    const map = L.map(container, {
      scrollWheelZoom: false,
      dragging: false,
      touchZoom: false,
      boxZoom: false,
      doubleClickZoom: true,
      zoomControl: true,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer(OSM_TILE_URL, {
      maxZoom: 19,
      attribution: OSM_ATTRIBUTION,
    });

    tileLayer.on("tileerror", () => {
      setTileDegraded(true);
    });
    tileLayer.on("tileload", () => {
      setTileDegraded(false);
    });
    tileLayer.addTo(map);

    const createdMarkers: Array<{
      place: MappablePlace;
      marker: L.Marker;
      el: HTMLButtonElement;
    }> = [];
    const allCoords: L.LatLngExpression[] = [];

    displayPlaces.forEach((place, idx) => {
      const isFocused = place.placeId === focusedPlaceId;
      const order = selectedOrderMap.get(place.placeId) ?? null;
      const el = buildPinElement(place, isFocused, order, copyRef.current);
      const icon = L.divIcon({
        className: "ask-pin-icon",
        html: el,
        iconSize: [PIN_SIZE_PX, PIN_SIZE_PX],
        iconAnchor: [PIN_SIZE_PX / 2, PIN_SIZE_PX / 2],
      });
      const marker = L.marker([place.displayLat, place.displayLng], {
        icon,
        zIndexOffset: isFocused
          ? 700
          : order !== null
            ? 500 - order
            : 100 + (displayPlaces.length - idx),
        keyboard: false,
      }).addTo(map);

      const handleFocus = () => {
        onFocusRef.current(place.placeId);
      };

      marker.on("click", handleFocus);
      el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleFocus();
        }
      });

      createdMarkers.push({ place, marker, el });
      allCoords.push([place.displayLat, place.displayLng]);
    });

    if (allCoords.length === 1) {
      map.setView(allCoords[0], FOCUS_ZOOM, { animate: false });
    } else if (allCoords.length > 1) {
      map.fitBounds(L.latLngBounds(allCoords), {
        padding: [44, 44],
        maxZoom: FOCUS_ZOOM,
        animate: false,
      });
    }

    mapRef.current = map;
    markersRef.current = createdMarkers;

    const frameId = window.requestAnimationFrame(() => {
      map.invalidateSize(false);
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      markersRef.current = [];
      mapRef.current = null;
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placesSignature]);

  // Synchronize pin focus + numbered selection order badges without re-creating the map
  useEffect(() => {
    const count = markersRef.current.length;
    markersRef.current.forEach(({ place, marker, el }, idx) => {
      const isFocused = place.placeId === focusedPlaceId;
      const order = selectedOrderMap.get(place.placeId) ?? null;
      el.classList.toggle("is-focused", isFocused);
      el.classList.toggle("is-selected", order !== null);
      el.dataset.focused = isFocused ? "true" : "false";
      el.dataset.selectedOrder = order !== null ? String(order) : "";
      el.setAttribute("aria-pressed", isFocused ? "true" : "false");
      el.setAttribute(
        "aria-label",
        order !== null
          ? copy.selectedStopAria(order, place.name)
          : copy.unselectedPinAria(place.name),
      );
      const badge = el.querySelector<HTMLSpanElement>(".ask-pin-order");
      if (badge) {
        badge.textContent = order !== null ? String(order) : "";
        badge.hidden = order === null;
      }
      marker.setZIndexOffset(
        isFocused ? 700 : order !== null ? 500 - order : 100 + (count - idx),
      );
    });
  }, [focusedPlaceId, selectedOrderMap, copy]);

  // Camera framing: frame all pins, focus 1 pin, or frame selected stops together
  useEffect(() => {
    const map = mapRef.current;
    if (!map || displayPlaces.length === 0) return;

    map.invalidateSize(false);

    const reduced = prefersReducedMotion();
    const shouldAnimate = !reduced && initialCameraDoneRef.current;
    initialCameraDoneRef.current = true;
    setLastCameraAnimated(shouldAnimate);

    const frameAll = () => {
      const coords = displayPlaces.map((p) => [p.displayLat, p.displayLng] as L.LatLngExpression);
      if (coords.length === 1) {
        map.setView(coords[0], FOCUS_ZOOM, { animate: shouldAnimate });
      } else if (coords.length > 1) {
        map.fitBounds(L.latLngBounds(coords), {
          padding: [44, 44],
          maxZoom: FOCUS_ZOOM,
          animate: shouldAnimate,
          duration: shouldAnimate ? 0.4 : 0,
        });
      }
    };

    const focusOne = (target: MappablePlace) => {
      if (shouldAnimate) {
        map.flyTo([target.displayLat, target.displayLng], FOCUS_ZOOM, {
          animate: true,
          duration: 0.45,
        });
      } else {
        map.setView([target.displayLat, target.displayLng], FOCUS_ZOOM, {
          animate: false,
        });
      }
    };

    if (framingMode === "selected") {
      const selectedPlaces = selectedPlaceIds
        .map((id) => displayPlaces.find((p) => p.placeId === id))
        .filter((p): p is MappablePlace => Boolean(p));
      if (selectedPlaces.length >= 2) {
        const bounds = L.latLngBounds(
          selectedPlaces.map((p) => [p.displayLat, p.displayLng] as L.LatLngExpression),
        );
        map.fitBounds(bounds, {
          padding: [56, 56],
          maxZoom: FOCUS_ZOOM,
          animate: shouldAnimate,
          duration: shouldAnimate ? 0.45 : 0,
        });
        return;
      }
      if (selectedPlaces.length === 1) {
        focusOne(selectedPlaces[0]);
        return;
      }
      frameAll();
      return;
    }

    if (framingMode === "focused" && focusedPlaceId) {
      const target = displayPlaces.find((p) => p.placeId === focusedPlaceId);
      if (target) {
        focusOne(target);
        return;
      }
    }

    frameAll();
  }, [displayPlaces, framingMode, framingRevision, focusedPlaceId, selectedPlaceIds]);

  // Toggle Leaflet drag/touch zoom without trapping mobile vertical scroll by default
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (mapInteractive) {
      map.dragging.enable();
      map.touchZoom.enable();
    } else {
      map.dragging.disable();
      map.touchZoom.disable();
    }
  }, [mapInteractive]);

  // Re-lock map scrolling when tapping outside
  useEffect(() => {
    if (!mapInteractive) return;
    const handlePointerDown = (event: PointerEvent) => {
      const wrap = mapWrapRef.current;
      if (!wrap || !(event.target instanceof Node)) return;
      if (!wrap.contains(event.target)) {
        setMapInteractive(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown, { passive: true });
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [mapInteractive]);

  if (displayPlaces.length === 0) {
    return (
      <div className="ask-map-empty" data-testid="ask-map-no-coords" role="status">
        <p>{copy.noCoordsFallback}</p>
      </div>
    );
  }

  return (
    <div className="ask-map-shell">
      <div
        ref={mapWrapRef}
        className={`ask-map-wrap ${mapInteractive ? "ask-map-wrap--unlocked" : "ask-map-wrap--locked"}${tileDegraded ? " ask-map-wrap--degraded" : ""}`}
        data-testid="ask-savvy-map"
        data-scroll-locked={mapInteractive ? "false" : "true"}
        data-motion-mode={reducedMotionState ? "reduced" : "normal"}
        data-last-camera-animated={lastCameraAnimated ? "true" : "false"}
        data-framing-mode={framingMode}
      >
        <div
          ref={mapContainerRef}
          className="ask-map-canvas"
          role="application"
          aria-label={copy.mapRegionAria}
        />
        <button
          type="button"
          className="ask-map-interact-toggle"
          data-testid="ask-map-interact-toggle"
          aria-pressed={mapInteractive}
          onClick={() => setMapInteractive((prev) => !prev)}
        >
          {mapInteractive ? copy.lockScroll : copy.unlockMap}
        </button>
      </div>
      {tileDegraded ? (
        <p className="ask-map-tile-banner" data-testid="ask-map-tile-fallback" role="status">
          {copy.tileFallback}
        </p>
      ) : null}
    </div>
  );
}
