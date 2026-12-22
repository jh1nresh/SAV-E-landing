"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isValidCoord } from "../../lib/editorial-list-payload";
import { appendVerifiedPlaceToPlanner } from "../explore/planner-data";
import { hrefWithLang, type SiteLang } from "../site";
import type {
  InteractivePhotoMapPlace,
  InteractivePhotoMapProps,
} from "./InteractivePhotoMapMount";
import "./interactive-photo-map.css";

type DisplayPlace = InteractivePhotoMapPlace & {
  displayLat: number;
  displayLng: number;
};

type MapUiCopy = {
  heading: string;
  mappedCount: (n: number) => string;
  partialBadge: (mapped: number, total: number) => string;
  unlockMap: string;
  lockScroll: string;
  savePrimary: (n: number) => string;
  copyLink: string;
  copiedLink: string;
  addAllPlanner: string;
  addedAllPlanner: string;
  openPlanner: string;
  addCardPlanner: string;
  addedCardPlanner: string;
  truncatedNote: (n: number) => string;
  mapRegionAria: string;
  cardsRegionAria: string;
  offlineHint: string;
};

const MAP_UI_COPY: Record<SiteLang, MapUiCopy> = {
  "zh-Hant": {
    heading: "互動實拍美食地圖",
    mappedCount: (n) => `共 ${n} 家實拍地標`,
    partialBadge: (k, n) => `已標記 ${k}/${n} 家座標`,
    unlockMap: "互動縮放地圖",
    lockScroll: "鎖定捲動",
    savePrimary: (n) => `把這 ${n} 家存進 Savvy 地圖`,
    copyLink: "複製清單連結",
    copiedLink: "已複製清單連結",
    addAllPlanner: "加入網頁行程",
    addedAllPlanner: "已加入網頁行程",
    openPlanner: "前往行程表 →",
    addCardPlanner: "+ 網頁行程",
    addedCardPlanner: "已加入",
    truncatedNote: (n) => `為符合 App 連結上限，一鍵清單收錄前 ${n} 家。`,
    mapRegionAria: "實拍美食互動地圖",
    cardsRegionAria: "地圖對應實拍店家卡片，可左右滑動",
    offlineHint: "離線或圖磚受限模式：仍可點擊照片地標與下方店卡。",
  },
  "zh-Hans": {
    heading: "互动实拍美食地图",
    mappedCount: (n) => `共 ${n} 家实拍地标`,
    partialBadge: (k, n) => `已标记 ${k}/${n} 家坐标`,
    unlockMap: "互动缩放地图",
    lockScroll: "锁定滚动",
    savePrimary: (n) => `把这 ${n} 家存进 Savvy 地图`,
    copyLink: "复制清单链接",
    copiedLink: "已复制清单链接",
    addAllPlanner: "加入网页行程",
    addedAllPlanner: "已加入网页行程",
    openPlanner: "前往行程表 →",
    addCardPlanner: "+ 网页行程",
    addedCardPlanner: "已加入",
    truncatedNote: (n) => `为符合 App 链接上限，一键清单收录前 ${n} 家。`,
    mapRegionAria: "实拍美食互动地图",
    cardsRegionAria: "地图对应实拍店家卡片，可左右滑动",
    offlineHint: "离线或瓦片受限模式：仍可点击照片地标与下方店卡。",
  },
  en: {
    heading: "Interactive Real-Photo Map",
    mappedCount: (n) => `${n} mapped photo pins`,
    partialBadge: (k, n) => `${k}/${n} mapped`,
    unlockMap: "Pan & zoom map",
    lockScroll: "Lock scroll",
    savePrimary: (n) => `Save all ${n} spots to Savvy Map`,
    copyLink: "Copy list link",
    copiedLink: "Link copied",
    addAllPlanner: "Add to Web Planner",
    addedAllPlanner: "Added to Web Planner",
    openPlanner: "Open planner →",
    addCardPlanner: "+ Web planner",
    addedCardPlanner: "Added",
    truncatedNote: (n) => `One-tap list includes the first ${n} spots to stay within iOS link limits.`,
    mapRegionAria: "Interactive real-photo food map",
    cardsRegionAria: "Shop photo cards synced with map pins",
    offlineHint: "Map tiles unavailable offline — pins and shop cards still work.",
  },
  ja: {
    heading: "実写フォトマップ",
    mappedCount: (n) => `${n} 件の写真ピン`,
    partialBadge: (k, n) => `${k}/${n} 件の座標を表示`,
    unlockMap: "地図を操作する",
    lockScroll: "スクロール固定",
    savePrimary: (n) => `この ${n} 軒を Savvy マップへ保存`,
    copyLink: "リストURLをコピー",
    copiedLink: "コピーしました",
    addAllPlanner: "Webプランナーへ追加",
    addedAllPlanner: "プランナーに追加済み",
    openPlanner: "プランナーを見る →",
    addCardPlanner: "+ プランナー",
    addedCardPlanner: "追加済み",
    truncatedNote: (n) => `リンク上限のため先頭 ${n} 軒を収録しています。`,
    mapRegionAria: "実写写真グルメマップ",
    cardsRegionAria: "マップ連動スポットカード一覧",
    offlineHint: "地図タイル非表示モード：写真ピンとカードは引き続き操作できます。",
  },
  ko: {
    heading: "실사 사진 인터랙티브 지도",
    mappedCount: (n) => `사진 핀 ${n}곳`,
    partialBadge: (k, n) => `${k}/${n}곳 좌표 표시`,
    unlockMap: "지도 조작하기",
    lockScroll: "스크롤 잠금",
    savePrimary: (n) => `이 ${n}곳 Savvy 지도에 저장`,
    copyLink: "리스트 링크 복사",
    copiedLink: "링크 복사됨",
    addAllPlanner: "웹 플래너에 추가",
    addedAllPlanner: "웹 플래너에 추가됨",
    openPlanner: "플래너 열기 →",
    addCardPlanner: "+ 웹 플래너",
    addedCardPlanner: "추가됨",
    truncatedNote: (n) => `링크 길이 제한으로 상위 ${n}곳이 포함됩니다.`,
    mapRegionAria: "실사 사진 맛집 지도",
    cardsRegionAria: "지도 핀과 연동된 맛집 카드 목록",
    offlineHint: "오프라인 타일 모드: 사진 핀과 카드는 정상 작동합니다.",
  },
};

const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">OpenStreetMap</a> contributors';

const SPIDERFY_CLUSTER_THRESHOLD = 0.00004;
const SPIDERFY_BASE_RADIUS = 0.00015;

/**
 * Deterministic spiral/circle spiderfy offset (~0.00015 deg) so shops sharing
 * identical or near-identical coordinates never permanently occlude each other.
 */
function applyDeterministicSpiderfy(places: readonly InteractivePhotoMapPlace[]): DisplayPlace[] {
  const valid = places.filter((p) => isValidCoord(p.lat, p.lng));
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

  const out: DisplayPlace[] = valid.map((p) => ({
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

  return out;
}

function buildPinElement(place: DisplayPlace, isActive: boolean, index: number): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `ipm-pin-btn${isActive ? " is-active" : ""}${place.photoSrc ? "" : " is-fallback"}`;
  button.dataset.pinIndex = String(index);
  button.dataset.testid = `photo-map-pin-${index + 1}`;
  button.setAttribute("aria-label", `${place.indexLabel} ${place.name}`);
  button.setAttribute("aria-pressed", isActive ? "true" : "false");

  const monogram = document.createElement("span");
  monogram.className = "ipm-pin-monogram";
  monogram.textContent = place.indexLabel;
  button.appendChild(monogram);

  if (place.photoSrc) {
    const img = document.createElement("img");
    img.className = "ipm-pin-photo";
    img.src = place.photoSrc;
    img.alt = "";
    img.width = 48;
    img.height = 48;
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
  badge.className = "ipm-pin-num";
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = place.indexLabel;
  button.appendChild(badge);

  return button;
}

export default function InteractivePhotoMap({
  slug,
  title,
  city,
  guideHref,
  locale,
  places,
  totalPlacesCount,
  saveListHref,
  saveListCount,
  saveListTruncated = false,
}: InteractivePhotoMapProps) {
  const ui = MAP_UI_COPY[locale] ?? MAP_UI_COPY["zh-Hant"];
  const displayPlaces = useMemo(() => applyDeterministicSpiderfy(places), [places]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [mapInteractive, setMapInteractive] = useState(false);
  const [tileDegraded, setTileDegraded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedCardIds, setSavedCardIds] = useState<Record<string, boolean>>({});
  const [allSavedToPlanner, setAllSavedToPlanner] = useState(false);
  const [brokenCardPhotos, setBrokenCardPhotos] = useState<Record<string, boolean>>({});

  const shellRef = useRef<HTMLElement>(null);
  const mapWrapRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const cardsTrackRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Array<{ marker: L.Marker; el: HTMLButtonElement }>>([]);

  const scrollCardIntoView = useCallback((index: number) => {
    const track = cardsTrackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(`[data-card-index="${index}"]`);
    if (!card) return;
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const trackRect = track.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const targetLeft = Math.max(0, track.scrollLeft + (cardRect.left - trackRect.left) - 14);
    track.scrollTo({
      left: targetLeft,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, []);

  const panToPlace = useCallback(
    (index: number) => {
      const map = mapRef.current;
      const target = displayPlaces[index];
      if (!map || !target) return;
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      map.panTo([target.displayLat, target.displayLng], {
        animate: !reducedMotion,
        duration: 0.35,
      });
    },
    [displayPlaces],
  );

  // Initialize Leaflet map once for current mappable places
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || displayPlaces.length === 0) return;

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

    // Silently degrade on offline/tile failure — never call console.error
    tileLayer.on("tileerror", () => {
      setTileDegraded(true);
    });
    tileLayer.on("tileload", () => {
      setTileDegraded(false);
    });
    tileLayer.addTo(map);

    const createdMarkers: Array<{ marker: L.Marker; el: HTMLButtonElement }> = [];
    const latLngs: L.LatLngExpression[] = [];

    displayPlaces.forEach((place, idx) => {
      const el = buildPinElement(place, idx === 0, idx);
      const icon = L.divIcon({
        className: "ipm-pin-icon",
        html: el,
        iconSize: [48, 48],
        iconAnchor: [24, 24],
      });
      const marker = L.marker([place.displayLat, place.displayLng], {
        icon,
        zIndexOffset: idx === 0 ? 600 : 100 + (displayPlaces.length - idx),
        keyboard: false,
      }).addTo(map);

      const handleSelect = () => {
        setActiveIndex(idx);
        scrollCardIntoView(idx);
      };

      marker.on("click", handleSelect);
      el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleSelect();
        }
      });

      createdMarkers.push({ marker, el });
      latLngs.push([place.displayLat, place.displayLng]);
    });

    if (latLngs.length === 1) {
      map.setView(latLngs[0], 16, { animate: false });
    } else if (latLngs.length > 1) {
      map.fitBounds(L.latLngBounds(latLngs), {
        padding: [42, 42],
        maxZoom: 16,
        animate: false,
      });
    }

    mapRef.current = map;
    markersRef.current = createdMarkers;

    // Ensure proper tile/container dimensions after mount
    const frameId = window.requestAnimationFrame(() => {
      map.invalidateSize(false);
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      markersRef.current = [];
      mapRef.current = null;
      map.remove();
    };
  }, [displayPlaces, scrollCardIntoView]);

  // Keep pin active styling & zIndex synchronized with activeIndex
  useEffect(() => {
    markersRef.current.forEach(({ marker, el }, idx) => {
      const isActive = idx === activeIndex;
      el.classList.toggle("is-active", isActive);
      el.setAttribute("aria-pressed", isActive ? "true" : "false");
      marker.setZIndexOffset(isActive ? 600 : 100 + (displayPlaces.length - idx));
    });
  }, [activeIndex, displayPlaces.length]);

  // Toggle Leaflet drag/pinch-zoom without hijacking vertical page scroll by default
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

  // Re-lock map scrolling when tapping outside the map viewport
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

  const handleCardSelect = useCallback(
    (index: number) => {
      setActiveIndex(index);
      panToPlace(index);
    },
    [panToPlace],
  );

  const handleCopyLink = useCallback(async () => {
    if (!saveListHref || typeof window === "undefined") return;
    const fullUrl = new URL(saveListHref, window.location.origin).toString();
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullUrl);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const input = document.createElement("textarea");
        input.value = fullUrl;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        ok = document.execCommand("copy");
        document.body.removeChild(input);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    }
  }, [saveListHref]);

  const handleAddSingleToPlanner = useCallback(
    (place: DisplayPlace) => {
      const result = appendVerifiedPlaceToPlanner({
        id: `ed-${slug}-${place.id}`,
        name: place.name,
        nameEn: place.nameEn,
        city,
        note: place.curation,
        address: place.localAddress,
        image: place.photoSrc,
        guideUrl: guideHref,
        guideTitle: title,
      });
      if (result.saved) {
        setSavedCardIds((prev) => ({ ...prev, [place.id]: true }));
      }
    },
    [slug, city, guideHref, title],
  );

  const handleAddAllToPlanner = useCallback(() => {
    const nextSaved: Record<string, boolean> = {};
    let anySaved = false;
    for (const place of displayPlaces) {
      const result = appendVerifiedPlaceToPlanner({
        id: `ed-${slug}-${place.id}`,
        name: place.name,
        nameEn: place.nameEn,
        city,
        note: place.curation,
        address: place.localAddress,
        image: place.photoSrc,
        guideUrl: guideHref,
        guideTitle: title,
      });
      if (result.saved) {
        nextSaved[place.id] = true;
        anySaved = true;
      }
    }
    if (anySaved) {
      setSavedCardIds((prev) => ({ ...prev, ...nextSaved }));
      setAllSavedToPlanner(true);
    }
  }, [displayPlaces, slug, city, guideHref, title]);

  if (displayPlaces.length === 0) return null;

  const isPartial = totalPlacesCount > displayPlaces.length;
  const plannerHref = hrefWithLang("/explore?tab=planner", locale);

  return (
    <section
      ref={shellRef}
      className="ipm-shell"
      id="interactive-map"
      aria-label={ui.mapRegionAria}
      data-testid="interactive-photo-map"
    >
      <div className="ipm-head">
        <div className="ipm-head-main">
          <h2 className="ipm-title">{ui.heading}</h2>
          <span className="ipm-badge">{ui.mappedCount(displayPlaces.length)}</span>
          {isPartial ? (
            <span className="ipm-badge ipm-badge--partial" data-testid="photo-map-partial-badge">
              {ui.partialBadge(displayPlaces.length, totalPlacesCount)}
            </span>
          ) : null}
        </div>
      </div>

      <div
        ref={mapWrapRef}
        className={`ipm-map-wrap ${mapInteractive ? "ipm-map-wrap--unlocked" : "ipm-map-wrap--locked"}${tileDegraded ? " ipm-map-wrap--degraded" : ""}`}
        data-scroll-locked={mapInteractive ? "false" : "true"}
      >
        <div
          ref={mapContainerRef}
          className="ipm-map-canvas"
          role="application"
          aria-label={ui.mapRegionAria}
        />
        <button
          type="button"
          className="ipm-interact-toggle"
          data-testid="photo-map-interact-toggle"
          aria-pressed={mapInteractive}
          onClick={() => setMapInteractive((prev) => !prev)}
        >
          {mapInteractive ? ui.lockScroll : ui.unlockMap}
        </button>
      </div>

      <div className="ipm-cards-wrap">
        <div
          ref={cardsTrackRef}
          className="ipm-cards-track"
          role="region"
          aria-label={ui.cardsRegionAria}
          tabIndex={0}
        >
          {displayPlaces.map((place, idx) => {
            const isActive = idx === activeIndex;
            const showPhoto = Boolean(place.photoSrc) && !brokenCardPhotos[place.id];
            const isCardSaved = Boolean(savedCardIds[place.id]);
            return (
              <article
                key={place.id}
                className={`ipm-card${isActive ? " is-active" : ""}`}
                data-card-index={idx}
                data-testid={`photo-map-card-${idx + 1}`}
              >
                <button
                  type="button"
                  className="ipm-card-trigger"
                  aria-pressed={isActive}
                  onClick={() => handleCardSelect(idx)}
                >
                  <div className="ipm-card-thumb">
                    {showPhoto ? (
                      <img
                        src={place.photoSrc}
                        alt={place.name}
                        width={64}
                        height={64}
                        loading="eager"
                        decoding="async"
                        onError={() =>
                          setBrokenCardPhotos((prev) => ({ ...prev, [place.id]: true }))
                        }
                      />
                    ) : (
                      <span className="ipm-card-thumb-fallback" aria-hidden="true">
                        {place.indexLabel}
                      </span>
                    )}
                    <span className="ipm-card-num" aria-hidden="true">
                      {place.indexLabel}
                    </span>
                  </div>
                  <div className="ipm-card-info">
                    <h3 className="ipm-card-name">{place.name}</h3>
                    <p className="ipm-card-meta">
                      {place.rating ? `★ ${place.rating.toFixed(1)} · ` : ""}
                      {place.metro || place.localAddress}
                    </p>
                    <p className="ipm-card-curation">{place.curation}</p>
                  </div>
                </button>
                <div className="ipm-card-foot">
                  <button
                    type="button"
                    className="ipm-card-plan-btn"
                    data-saved={isCardSaved ? "true" : "false"}
                    onClick={() => handleAddSingleToPlanner(place)}
                  >
                    {isCardSaved ? ui.addedCardPlanner : ui.addCardPlanner}
                  </button>
                  <a
                    className="ipm-card-map-link"
                    href={place.mapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {place.mapLabel} ↗
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="ipm-actions">
        {saveListHref ? (
          <a
            className="ipm-cta-primary"
            href={saveListHref}
            data-testid="photo-map-save-list-cta"
          >
            {ui.savePrimary(saveListCount || displayPlaces.length)}
          </a>
        ) : null}
        {saveListHref ? (
          <button
            type="button"
            className="ipm-cta-secondary"
            data-testid="photo-map-copy-link"
            onClick={handleCopyLink}
          >
            {copied ? ui.copiedLink : ui.copyLink}
          </button>
        ) : null}
        <button
          type="button"
          className="ipm-cta-planner"
          data-testid="photo-map-add-planner"
          onClick={handleAddAllToPlanner}
        >
          {allSavedToPlanner ? ui.addedAllPlanner : ui.addAllPlanner}
        </button>
        {allSavedToPlanner ? (
          <p className="ipm-action-note" role="status">
            {ui.addedAllPlanner} · <a href={plannerHref}>{ui.openPlanner}</a>
          </p>
        ) : null}
        {saveListTruncated ? (
          <p className="ipm-action-note">{ui.truncatedNote(saveListCount)}</p>
        ) : null}
        {tileDegraded ? <p className="ipm-action-note">{ui.offlineHint}</p> : null}
      </div>
    </section>
  );
}
