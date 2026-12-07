"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AffiliateItem } from "../../lib/affiliates";
import type {
  CityFacet,
  CreatorProfilePublic,
  PlaceCategory,
  SocialPlacePackPublic,
  SocialPlaceWithLinks,
} from "../../lib/social-places";
import { sanitizeSocialPlacePack } from "../../lib/social-places-filter.mjs";
import {
  buildAppleMapsLink,
  getCityDisplayLabel,
  joinPlacesWithLinks,
} from "../../lib/social-places";
import { TESTFLIGHT_URL } from "../site";
import { useSiteLang } from "../SiteChrome";
import TestList from "../TestList";
import AffiliateClickTracker from "../components/AffiliateClickTracker";
import ChinaSurvivalKit from "../components/ChinaSurvivalKit";
import UnbiasedConsensus from "../components/UnbiasedConsensus";
import "../components/booking-cta.css";

const CATEGORY_LABELS: Record<PlaceCategory, { zh: string; en: string }> = {
  restaurant: { zh: "餐廳", en: "Restaurant" },
  cafe: { zh: "咖啡", en: "Cafe" },
  dessert: { zh: "甜點", en: "Dessert" },
  bar: { zh: "酒吧", en: "Bar" },
  night_market: { zh: "夜市", en: "Night Market" },
  attraction: { zh: "景點", en: "Attraction" },
  hotel: { zh: "住宿", en: "Hotel" },
  shopping: { zh: "逛街", en: "Shopping" },
  street_walk: { zh: "散步", en: "Street Walk" },
  other: { zh: "地點", en: "Place" },
};

const PRECISION_LABELS: Record<string, { zh: string; en: string }> = {
  rooftop: { zh: "精準座標", en: "Rooftop pin" },
  street: { zh: "街道座標", en: "Street pin" },
  station_anchor: { zh: "地鐵站周邊座標", en: "Transit-area pin" },
  city_centroid: { zh: "城市參考點", en: "City anchor" },
};

function formatOfficialSocialLabel(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("instagram.com")) return "IG 官方 ↗";
    if (host.includes("threads.com") || host.includes("threads.net")) return "Threads 官方 ↗";
    if (host.includes("facebook.com") || host.includes("fb.com")) return "FB 粉專 ↗";
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "YouTube ↗";
    if (host.includes("line.me") || host.includes("lin.ee")) return "LINE 官方 ↗";
  } catch {
    /* ignore */
  }
  return "官方社群 ↗";
}

export interface ExploreClientProps {
  initialPlaces: SocialPlaceWithLinks[];
  creators: CreatorProfilePublic[];
  cities: CityFacet[];
  summary: SocialPlacePackPublic["summary"];
  affiliatesByCity: Record<string, AffiliateItem[]>;
  children?: ReactNode;
}

const PAGE_SIZE = 24;

export default function ExploreClient({
  initialPlaces,
  creators,
  cities,
  summary,
  affiliatesByCity,
  children,
}: ExploreClientProps) {
  const { lang } = useSiteLang();
  const isEn = lang === "en";

  const [places, setPlaces] = useState<SocialPlaceWithLinks[]>(initialPlaces);
  const [creatorDirectory, setCreatorDirectory] = useState<CreatorProfilePublic[]>(creators);
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedCreator, setSelectedCreator] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [onlyChinaKit, setOnlyChinaKit] = useState<boolean>(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [remoteNextOffset, setRemoteNextOffset] = useState<number | null>(null);
  const [remoteTotal, setRemoteTotal] = useState<number | null>(null);
  const [isLoadingRemote, setIsLoadingRemote] = useState<boolean>(false);
  const [refreshingIds, setRefreshingIds] = useState<Record<string, boolean>>({});
  const [refreshStatusById, setRefreshStatusById] = useState<Record<string, string>>({});
  const remoteFilterGenRef = useRef<number>(0);
  const remoteAbortRef = useRef<AbortController | null>(null);

  const apiBase = useMemo(() => {
    const raw = process.env.NEXT_PUBLIC_SAVVY_API_URL?.trim() || "https://save-backend-production.up.railway.app";
    if (!raw) return null;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
      return parsed.origin + parsed.pathname.replace(/\/+$/, "");
    } catch {
      return null;
    }
  }, []);

  function mergePlacesList(incoming: SocialPlaceWithLinks[], overwrite = false): void {
    if (incoming.length === 0) return;
    setPlaces((prev) => {
      const byId = new Map<string, SocialPlaceWithLinks>();
      for (const item of prev) byId.set(item.savvy_place_id, item);
      for (const item of incoming) {
        const existing = byId.get(item.savvy_place_id);
        if (overwrite || !existing || item.links.length > existing.links.length) {
          byId.set(item.savvy_place_id, item);
        }
      }
      return Array.from(byId.values());
    });
  }

  function mergeRemotePlaces(incoming: unknown[], overwrite = false): void {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    const mapped: SocialPlaceWithLinks[] = [];
    for (const raw of incoming) {
      if (!raw || typeof raw !== "object") continue;
      const obj = raw as Record<string, unknown>;
      const pid = typeof obj.savvy_place_id === "string" ? obj.savvy_place_id : "";
      if (!pid) continue;
      const rawLinks = Array.isArray(obj.social_links) ? obj.social_links : [];
      mapped.push({
        ...(obj as unknown as SocialPlaceWithLinks),
        links: rawLinks as SocialPlaceWithLinks["links"],
      });
    }
    mergePlacesList(mapped, overwrite);
  }

  async function handleRefreshPlaceReviews(placeId: string): Promise<void> {
    if (!apiBase || refreshingIds[placeId]) return;
    setRefreshingIds((prev) => ({ ...prev, [placeId]: true }));
    try {
      const res = await fetch(
        `${apiBase}/public/v0/places/${encodeURIComponent(placeId)}/reviews/refresh`,
        {
          method: "POST",
          headers: { Accept: "application/json" },
        },
      );
      if (res.status === 429) {
        setRefreshStatusById((prev) => ({
          ...prev,
          [placeId]: isEn ? "Rate limit reached — retry soon" : "查詢過頻，請稍後再試",
        }));
        return;
      }
      if (!res.ok) {
        setRefreshStatusById((prev) => ({
          ...prev,
          [placeId]: isEn ? "Could not fetch right now" : "暫時無法連線查詢",
        }));
        return;
      }
      const payload = (await res.json()) as {
        added_links?: number;
        cached?: boolean;
        place?: unknown;
      };
      if (payload.place) {
        mergeRemotePlaces([payload.place], true);
      }
      const added = typeof payload.added_links === "number" ? payload.added_links : 0;
      setRefreshStatusById((prev) => ({
        ...prev,
        [placeId]:
          added > 0
            ? isEn
              ? `Updated (+${added} recent reviews)`
              : `已補入 ${added} 則近兩年口碑`
            : payload.cached
              ? isEn
                ? "Recently checked (24h cache)"
                : "近 24 小時內已查過最新口碑"
              : isEn
                ? "No new 2025-2026 posts found"
                : "目前無新增 2025–2026 公開貼文",
      }));
    } catch {
      setRefreshStatusById((prev) => ({
        ...prev,
        [placeId]: isEn ? "Could not fetch right now" : "暫時無法連線查詢",
      }));
    } finally {
      setRefreshingIds((prev) => ({ ...prev, [placeId]: false }));
    }
  }

  async function fetchRemoteCatalogPage(offset: number, generation: number): Promise<void> {
    if (!apiBase) return;
    const trimmedQ = query.trim();
    if (selectedCity === "all" && trimmedQ.length < 2) return;
    const params = new URLSearchParams();
    params.set("limit", "100");
    params.set("offset", String(offset));
    if (selectedCity !== "all") params.set("city", selectedCity);
    if (trimmedQ.length >= 2) params.set("q", trimmedQ);
    if (selectedCreator !== "all") params.set("creator", selectedCreator);

    remoteAbortRef.current?.abort();
    const controller = new AbortController();
    remoteAbortRef.current = controller;

    setIsLoadingRemote(true);
    try {
      const res = await fetch(`${apiBase}/public/v0/places?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok || generation !== remoteFilterGenRef.current) return;
      const payload = (await res.json()) as {
        places?: unknown[];
        total?: number;
        has_more?: boolean;
        next_offset?: number | null;
      };
      if (generation !== remoteFilterGenRef.current) return;
      if (Array.isArray(payload.places)) {
        mergeRemotePlaces(payload.places);
      }
      if (typeof payload.total === "number") setRemoteTotal(payload.total);
      setRemoteNextOffset(payload.has_more && typeof payload.next_offset === "number" ? payload.next_offset : null);
    } catch {
      /* gracefully retain bundled snapshot when backend is unreachable or aborted */
    } finally {
      if (generation === remoteFilterGenRef.current) {
        setIsLoadingRemote(false);
      }
    }
  }

  useEffect(() => {
    const generation = ++remoteFilterGenRef.current;
    remoteAbortRef.current?.abort();
    remoteAbortRef.current = null;
    if (!apiBase) return;
    const trimmedQ = query.trim();
    if (selectedCity === "all" && trimmedQ.length < 2) {
      setRemoteNextOffset(null);
      setRemoteTotal(null);
      setIsLoadingRemote(false);
      return;
    }
    setRemoteNextOffset(null);
    const timer = window.setTimeout(() => {
      void fetchRemoteCatalogPage(0, generation);
    }, trimmedQ ? 280 : 0);
    return () => {
      window.clearTimeout(timer);
      remoteAbortRef.current?.abort();
    };
  }, [apiBase, selectedCity, selectedCreator, query]);

  useEffect(() => {
    let active = true;
    fetch("/assets/social-places.public.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((raw) => {
        if (!active || !raw) return;
        const clean = sanitizeSocialPlacePack(raw);
        if (clean.creators.length > creators.length) {
          setCreatorDirectory(clean.creators);
        }
        const joined = joinPlacesWithLinks(clean);
        if (joined.length > 0) {
          mergePlacesList(joined);
        }
      })
      .catch(() => {
        /* keep initial SSR featured places */
      });
    return () => {
      active = false;
    };
  }, [creators.length]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cityParam = params.get("city")?.toLowerCase();
    const creatorParam = params.get("creator")?.toLowerCase();
    if (cityParam && (cityParam === "all" || cities.some((c) => c.id === cityParam))) {
      setSelectedCity(cityParam);
    }
    if (creatorParam && creatorParam !== "all") {
      const bare = creatorParam.replace(/^@/, "").replace(/_+$/, "");
      const match = creatorDirectory.find((c) => {
        const hBare = c.creator_handle.toLowerCase().replace(/^@/, "").replace(/_+$/, "");
        const iBare = c.creator_id.toLowerCase().replace(/^@/, "").replace(/_+$/, "");
        return hBare === bare || iBare === bare;
      });
      if (match) setSelectedCreator(match.creator_handle);
    }
  }, [cities, creatorDirectory]);

  function syncUrl(nextCity: string, nextCreator: string) {
    try {
      const url = new URL(window.location.href);
      if (nextCity === "all") url.searchParams.delete("city");
      else url.searchParams.set("city", nextCity);
      if (nextCreator === "all") url.searchParams.delete("creator");
      else url.searchParams.set("creator", nextCreator.replace(/^@/, ""));
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      /* ignore history issues */
    }
  }

  function handleSelectCity(city: string) {
    setSelectedCity(city);
    setVisibleCount(PAGE_SIZE);
    const nextHasMainland =
      city === "all" ||
      places.some(
        (place) =>
          place.city === city && place.region_jurisdiction === "CN_MAINLAND",
      );
    if (!nextHasMainland) {
      setOnlyChinaKit(false);
    }
    syncUrl(city, selectedCreator);
  }

  function handleSelectCreator(handle: string) {
    setSelectedCreator(handle);
    setVisibleCount(PAGE_SIZE);
    syncUrl(selectedCity, handle);
  }

  const creatorCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const cityFiltered =
      selectedCity === "all"
        ? places
        : places.filter((place) => place.city === selectedCity);
    for (const place of cityFiltered) {
      const handles = new Set(place.links.map((link) => link.creator_handle));
      for (const handle of handles) {
        counts.set(handle, (counts.get(handle) ?? 0) + 1);
      }
    }
    return counts;
  }, [places, selectedCity]);

  const filteredPlaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return places.filter((place) => {
      if (selectedCity !== "all" && place.city !== selectedCity) return false;
      if (
        selectedCreator !== "all" &&
        !place.links.some((link) => link.creator_handle === selectedCreator)
      ) {
        return false;
      }
      if (onlyChinaKit && place.region_jurisdiction !== "CN_MAINLAND") {
        return false;
      }
      if (q) {
        const haystack = [
          place.canonical_name,
          place.localized_names.zh_hant ?? "",
          place.localized_names.zh_hans ?? "",
          place.localized_names.en ?? "",
          place.district ?? "",
          place.address ?? "",
          place.nearest_transit ?? "",
          place.unbiased_consensus.summary,
          place.unbiased_consensus.summary_en ?? "",
          ...place.unbiased_consensus.highlights,
          ...(place.unbiased_consensus.highlights_en ?? []),
          ...place.unbiased_consensus.caveats,
          ...(place.unbiased_consensus.caveats_en ?? []),
          ...(place.unbiased_consensus.must_order ?? []).map((d) => `${d.en} ${d.local}`),
          ...place.links.map((link) => `${link.creator_handle} ${link.creator_display_name ?? ""}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [places, selectedCity, selectedCreator, onlyChinaKit, query]);

  const mapPins = useMemo(() => {
    if (selectedCity === "all" || filteredPlaces.length === 0) return [];
    const lats = filteredPlaces.map((p) => p.canonical_wgs84.lat);
    const lngs = filteredPlaces.map((p) => p.canonical_wgs84.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(maxLat - minLat, 0.015);
    const spanLng = Math.max(maxLng - minLng, 0.02);

    return filteredPlaces.slice(0, 18).map((place, index) => {
      const normX = (place.canonical_wgs84.lng - minLng) / spanLng;
      const normY = 1 - (place.canonical_wgs84.lat - minLat) / spanLat;
      const jitterX = ((index % 3) - 1) * 4;
      const jitterY = (Math.floor(index / 3) % 2 === 0 ? -1 : 1) * 3;
      return {
        place,
        x: Math.round(58 + normX * 524 + jitterX),
        y: Math.round(36 + normY * 144 + jitterY),
      };
    });
  }, [filteredPlaces, selectedCity]);

  const visibleCreators = useMemo(() => {
    if (
      selectedCreator === "all" ||
      creators.some((c) => c.creator_handle === selectedCreator)
    ) {
      return creators;
    }
    const activeCreator = creatorDirectory.find(
      (c) => c.creator_handle === selectedCreator,
    );
    return activeCreator ? [activeCreator, ...creators] : creators;
  }, [creators, creatorDirectory, selectedCreator]);

  const activeAffiliates =
    affiliatesByCity[selectedCity] ?? affiliatesByCity.all ?? [];
  const activeCityLabel =
    selectedCity === "all"
      ? { zh: "台北・上海", en: "Taipei & Shanghai" }
      : getCityDisplayLabel(selectedCity);

  const hasMainlandInView = places.some(
    (place) =>
      place.region_jurisdiction === "CN_MAINLAND" &&
      (selectedCity === "all" || place.city === selectedCity),
  );

  useEffect(() => {
    if (onlyChinaKit && !hasMainlandInView) {
      setOnlyChinaKit(false);
    }
  }, [onlyChinaKit, hasMainlandInView]);

  function focusPlace(placeId: string) {
    setHighlightedId(placeId);
    const el = document.getElementById(placeId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  return (
    <main className="guide-shell explore-shell" lang={lang}>
      <a className="guide-back" href="/metro">
        {isEn ? "← Back to Metro food maps" : "← 回到台北・上海捷運美食地圖"}
      </a>

      <header className="guide-header">
        <p className="guide-eyebrow">
          {isEn
            ? "SAVVY · UNBIASED SOCIAL MAP"
            : "SAVVY · 無業配創作者口碑地圖"}
        </p>
        <h1 className="guide-title">
          {isEn
            ? "What People Really Say — Zero Paid Ads"
            : "別人怎麼說：無業配美食與旅遊地圖"}
        </h1>
        <p className="guide-lead">
          {isEn
            ? "Compare honest highlights, real caveats, and Mainland China survival tips across verified creators like @savvysave_ and @zeke_6973 — with paid promotions automatically quarantined."
            : "把 @savvysave_、@zeke_6973 與社群核實口碑整理在同一張地圖：自動攔截業配與公關文，同時看「好評亮點」、「老實說雷點」與進大陸打車／地鐵／海外支付資訊。"}
        </p>

        <div className="explore-stats" aria-label={isEn ? "Verification statistics" : "無業配核實統計"}>
          <div className="explore-stat">
            <span className="explore-stat__num">{summary.total_places}</span>
            <span className="explore-stat__label">
              {isEn ? "Verified places" : "已核實地點"}
            </span>
          </div>
          <div className="explore-stat">
            <span className="explore-stat__num">{summary.total_verified_links}</span>
            <span className="explore-stat__label">
              {isEn ? "Ad-free sources" : "無業配公開來源"}
            </span>
          </div>
          <div className="explore-stat">
            <span className="explore-stat__num">{summary.creators_indexed}</span>
            <span className="explore-stat__label">
              {isEn ? "Creators indexed" : "收錄創作者"}
            </span>
          </div>
          <div className="explore-stat">
            <span className="explore-stat__num">{summary.total_quarantined_links}</span>
            <span className="explore-stat__label">
              {isEn ? "Paid ads blocked" : "已攔截疑似業配"}
            </span>
          </div>
        </div>
      </header>

      <section className="explore-controls" aria-label={isEn ? "Filter places" : "篩選地點"}>
        <div className="explore-control-group">
          <span className="explore-control-label">
            {isEn ? "CITY" : "選擇城市"}
          </span>
          <div className="explore-pills" role="group" aria-label={isEn ? "Filter by city" : "依城市篩選"}>
            <button
              type="button"
              className="explore-pill"
              aria-pressed={selectedCity === "all"}
              onClick={() => handleSelectCity("all")}
            >
              <span>{isEn ? "All Cities" : "全部城市"}</span>
              <span className="explore-pill__count">{summary.total_places}</span>
            </button>
            {cities.map((city) => (
              <button
                key={city.id}
                type="button"
                className="explore-pill"
                aria-pressed={selectedCity === city.id}
                onClick={() => handleSelectCity(city.id)}
              >
                <span>{isEn ? city.labelEn : `${city.labelZh} ${city.labelEn}`}</span>
                <span className="explore-pill__count">{city.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="explore-control-group">
          <span className="explore-control-label">
            {isEn ? "CREATOR COLLECTION" : "創作者口袋名單"}
          </span>
          <div className="explore-pills" role="group" aria-label={isEn ? "Filter by creator" : "依創作者篩選"}>
            <button
              type="button"
              className="explore-pill"
              aria-pressed={selectedCreator === "all"}
              onClick={() => handleSelectCreator("all")}
            >
              <span>{isEn ? "All Creators" : "全部創作者"}</span>
            </button>
            {visibleCreators.map((creator) => {
              const count = creatorCounts.get(creator.creator_handle) ?? 0;
              return (
                <button
                  key={creator.creator_handle}
                  type="button"
                  className="explore-pill"
                  aria-pressed={selectedCreator === creator.creator_handle}
                  onClick={() => handleSelectCreator(creator.creator_handle)}
                >
                  <span>
                    {creator.creator_handle}
                    {creator.display_name && creator.display_name !== creator.creator_handle
                      ? ` (${creator.display_name})`
                      : ""}
                  </span>
                  <span className="explore-pill__count">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="explore-search-row">
          <input
            type="search"
            className="explore-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              isEn
                ? "Search place, district, signature dish, or caveat..."
                : "搜尋店名、地鐵站、招牌菜或注意事項（例如：紅燒肉、雙連、排隊）"
            }
            aria-label={isEn ? "Search verified places" : "搜尋已核實地點"}
          />
          {(hasMainlandInView || onlyChinaKit) && (
            <button
              type="button"
              className="explore-pill"
              aria-pressed={onlyChinaKit}
              onClick={() => setOnlyChinaKit((prev) => !prev)}
            >
              {isEn ? "China Survival Kit only" : "只看含進大陸安心條"}
            </button>
          )}
        </div>
      </section>

      {mapPins.length > 0 && (
        <section className="explore-minimap" aria-label={isEn ? "City pin overview" : "城市座標總覽"}>
          <div className="explore-minimap__head">
            <h2 className="explore-minimap__title">
              {isEn
                ? `${activeCityLabel.en} Verified Pins (${mapPins.length})`
                : `${activeCityLabel.zh}無業配核實點位（顯示 ${mapPins.length} 處）`}
            </h2>
            <span className="explore-minimap__hint">
              {isEn
                ? "Click any pin to jump to its unbiased consensus"
                : "點擊任一座標點，快速跳到「別人怎麼說」卡片"}
            </span>
          </div>
          <svg
            className="explore-minimap__svg"
            viewBox="0 0 640 220"
            role="img"
            aria-label={
              isEn
                ? `Relative map coordinates of ${mapPins.length} verified places in ${activeCityLabel.en}`
                : `${activeCityLabel.zh} ${mapPins.length} 處核實地點相對位置示意圖`
            }
          >
            <g stroke="currentColor" strokeOpacity="0.1" strokeWidth="1">
              <line x1="0" y1="55" x2="640" y2="55" />
              <line x1="0" y1="110" x2="640" y2="110" />
              <line x1="0" y1="165" x2="640" y2="165" />
              <line x1="160" y1="0" x2="160" y2="220" />
              <line x1="320" y1="0" x2="320" y2="220" />
              <line x1="480" y1="0" x2="480" y2="220" />
            </g>
            {mapPins.map(({ place, x, y }) => {
              const isSelected = highlightedId === place.savvy_place_id;
              return (
                <g
                  key={place.savvy_place_id}
                  className="explore-minimap__pin"
                  transform={`translate(${x}, ${y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={place.canonical_name}
                  onClick={() => focusPlace(place.savvy_place_id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      focusPlace(place.savvy_place_id);
                    }
                  }}
                >
                  <circle
                    r={isSelected ? 9 : 6.5}
                    fill={isSelected ? "var(--sakura-brand, #5a4fd8)" : "var(--sakura-primary, #8f8df7)"}
                    stroke="var(--sakura-edge, #1d1a4a)"
                    strokeWidth="2"
                  />
                  <text x="11" y="4">
                    {place.canonical_name.slice(0, 10)}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>
      )}

      <div className="explore-results-meta" role="status">
        <span>
          {isEn
            ? `Showing ${filteredPlaces.length} verified ${filteredPlaces.length === 1 ? "place" : "places"}`
            : `目前顯示 ${filteredPlaces.length} 處無業配核實地點`}
        </span>
        {(selectedCity !== "all" || selectedCreator !== "all" || query || onlyChinaKit) && (
          <button
            type="button"
            className="explore-pill"
            onClick={() => {
              setSelectedCity("all");
              setSelectedCreator("all");
              setQuery("");
              setOnlyChinaKit(false);
              syncUrl("all", "all");
            }}
          >
            {isEn ? "Reset filters" : "重設篩選"}
          </button>
        )}
      </div>

      {filteredPlaces.length === 0 ? (
        <div className="explore-empty">
          <p>
            {isEn
              ? "No verified places match the current filters."
              : "目前篩選條件沒有符合的已核實地點，試著切換城市或創作者看看。"}
          </p>
        </div>
      ) : (
        <>
          <div className="explore-grid">
            {filteredPlaces.slice(0, visibleCount).map((place) => {
            const cityLabel = getCityDisplayLabel(place.city);
            const categoryLabel = CATEGORY_LABELS[place.category] ?? CATEGORY_LABELS.other;
            const precisionLabel =
              PRECISION_LABELS[place.coord_precision] ?? PRECISION_LABELS.city_centroid;
            const secondaryName = isEn
              ? place.localized_names.zh_hant ?? place.localized_names.zh_hans
              : place.localized_names.en;
            const displayName = isEn
              ? place.localized_names.en ?? place.canonical_name
              : place.localized_names.zh_hant ?? place.canonical_name;

            return (
              <article
                key={place.savvy_place_id}
                id={place.savvy_place_id}
                className={`explore-card${highlightedId === place.savvy_place_id ? " explore-card--active" : ""}`}
              >
                {place.cover_image?.url && (
                  <figure className="explore-card__media">
                    <img
                      src={place.cover_image.url}
                      alt={displayName}
                      loading="lazy"
                      decoding="async"
                      width={800}
                      height={450}
                    />
                    {place.cover_image.source === "wikimedia_commons" &&
                      place.cover_image.attribution && (
                        <figcaption className="explore-card__credit">
                          {place.cover_image.attribution}
                        </figcaption>
                      )}
                  </figure>
                )}
                <div className="explore-card__top">
                  <span className="explore-tag">
                    {isEn ? cityLabel.en : cityLabel.zh}
                    {place.district ? ` · ${place.district}` : ""}
                  </span>
                  <span className="explore-tag">
                    {isEn ? categoryLabel.en : categoryLabel.zh}
                  </span>
                  {place.region_jurisdiction === "CN_MAINLAND" && (
                    <span className="explore-tag explore-tag--cn">
                      {isEn ? "CN Inbound Kit" : "進大陸支援"}
                    </span>
                  )}
                  <span className="explore-tag">
                    {isEn ? precisionLabel.en : precisionLabel.zh}
                  </span>
                </div>

                <h2 className="explore-card__title">{displayName}</h2>
                {secondaryName && secondaryName !== displayName && (
                  <p className="explore-card__sub">{secondaryName}</p>
                )}

                <ul className="explore-card__facts">
                  {place.nearest_transit && (
                    <li>
                      <strong>{isEn ? "Transit: " : "交通："}</strong>
                      {place.nearest_transit}
                    </li>
                  )}
                  {place.address && (
                    <li>
                      <strong>{isEn ? "Address: " : "地址："}</strong>
                      {place.address}
                    </li>
                  )}
                  {place.place_info?.opening_hours && (
                    <li>
                      <strong>{isEn ? "Hours: " : "營業："}</strong>
                      {place.place_info.opening_hours}
                    </li>
                  )}
                  {place.place_info?.phone && (
                    <li>
                      <strong>{isEn ? "Phone: " : "電話："}</strong>
                      {place.place_info.phone}
                    </li>
                  )}
                </ul>

                {(place.place_info?.website ||
                  (place.place_info?.official_socials?.length ?? 0) > 0) && (
                  <div className="explore-card__official-links">
                    {place.place_info?.website && (
                      <a
                        className="explore-card__official-pill"
                        href={place.place_info.website}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {isEn ? "Website ↗" : "官網 ↗"}
                      </a>
                    )}
                    {(place.place_info?.official_socials ?? []).slice(0, 3).map((socialUrl) => (
                      <a
                        key={socialUrl}
                        className="explore-card__official-pill"
                        href={socialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {formatOfficialSocialLabel(socialUrl)}
                      </a>
                    ))}
                  </div>
                )}

                {place.region_jurisdiction === "CN_MAINLAND" &&
                  place.inbound_china_kit && (
                    <ChinaSurvivalKit
                      kit={place.inbound_china_kit}
                      placeName={displayName}
                      lang={lang}
                    />
                  )}

                <UnbiasedConsensus
                  savvyPlaceId={place.savvy_place_id}
                  regionJurisdiction={place.region_jurisdiction}
                  consensus={place.unbiased_consensus}
                  links={place.links}
                  lang={lang}
                  onSelectCreator={(handle) => handleSelectCreator(handle)}
                />

                <div className="explore-card__actions">
                  {apiBase && (
                    <button
                      type="button"
                      className="explore-card__action-link"
                      disabled={Boolean(refreshingIds[place.savvy_place_id])}
                      onClick={() => void handleRefreshPlaceReviews(place.savvy_place_id)}
                    >
                      {refreshingIds[place.savvy_place_id]
                        ? isEn
                          ? "Checking 2025–2026 reviews..."
                          : "搜尋近兩年口碑中…"
                        : refreshStatusById[place.savvy_place_id]
                          ? refreshStatusById[place.savvy_place_id]
                          : isEn
                            ? "Fetch 2025–2026 reviews"
                            : "即時查 2025–2026 大家怎麼說"}
                    </button>
                  )}
                  <a
                    className="explore-card__action-link"
                    href={buildAppleMapsLink(place)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {isEn ? "Apple Maps ↗" : "Apple 地圖 ↗"}
                  </a>
                  {place.region_jurisdiction === "CN_MAINLAND" &&
                    place.inbound_china_kit?.amap_map_url && (
                      <a
                        className="explore-card__action-link"
                        href={place.inbound_china_kit.amap_map_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {isEn ? "Amap ↗" : "高德地圖 ↗"}
                      </a>
                    )}
                  <a
                    className="explore-card__save-btn"
                    href={TESTFLIGHT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {isEn ? "Open in Savvy App ↗" : "在 Savvy App 收藏 ↗"}
                  </a>
                </div>
              </article>
            );
          })}
          </div>
          {(filteredPlaces.length > visibleCount || remoteNextOffset !== null) && (
            <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginTop: "24px", flexWrap: "wrap" }}>
              {filteredPlaces.length > visibleCount && (
                <button
                  type="button"
                  className="explore-pill"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  {isEn
                    ? `Load more (${filteredPlaces.length - visibleCount} remaining)`
                    : `載入更多無業配地點（還有 ${filteredPlaces.length - visibleCount} 處）`}
                </button>
              )}
              {remoteNextOffset !== null && filteredPlaces.length <= visibleCount + PAGE_SIZE && (
                <button
                  type="button"
                  className="explore-pill"
                  disabled={isLoadingRemote}
                  onClick={() => {
                    void fetchRemoteCatalogPage(
                      remoteNextOffset,
                      remoteFilterGenRef.current,
                    );
                    setVisibleCount((prev) => prev + PAGE_SIZE);
                  }}
                >
                  {isLoadingRemote
                    ? isEn
                      ? "Loading full catalog..."
                      : "正在載入全台完整店家庫..."
                    : isEn
                      ? `Load more from full catalog (${remoteTotal ?? ""} total)`
                      : `從完整店家庫載入更多（共 ${remoteTotal ?? ""} 處）`}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {activeAffiliates.length > 0 && (
        <section
          className="booking-cta booking-cta--card"
          aria-labelledby="explore-booking-heading"
        >
          <AffiliateClickTracker />
          <div className="booking-cta__head">
            <h2 className="booking-cta__title" id="explore-booking-heading">
              {isEn
                ? `${activeCityLabel.en} Travel Essentials & No-VPN eSIM`
                : `${activeCityLabel.zh}行前必備：票券、交通與免翻牆 eSIM`}
            </h2>
            <span className="booking-cta__tag">合作預訂｜Active Partners</span>
          </div>
          <div className="booking-cta__grid">
            {activeAffiliates.map((item, index) => (
              <a
                key={item.subId}
                className="booking-cta__item"
                href={item.href}
                target="_blank"
                rel="sponsored noopener noreferrer"
                data-affiliate-subid={item.subId}
                data-affiliate-merchant={item.merchant}
                data-affiliate-surface="explore"
                data-affiliate-slug={selectedCity}
                data-affiliate-variant="card"
                data-affiliate-position={index}
                data-affiliate-label={item.label}
              >
                <span className="booking-cta__item-top">
                  <span className="booking-cta__merchant">{item.merchantLabel}</span>
                  {item.badge && (
                    <span className="booking-cta__badge">{item.badge}</span>
                  )}
                </span>
                <span className="booking-cta__label">{item.label} ↗</span>
                {item.sublabel && (
                  <span className="booking-cta__sublabel">{item.sublabel}</span>
                )}
              </a>
            ))}
          </div>
          <p className="booking-cta__disclosure">
            含合作夥伴連結（僅顯示啟用中之合作平台），透過連結預訂我們可能獲得分潤，不影響您的購買價格。Affiliate
            links: we may earn a commission at no extra cost to you.
          </p>
        </section>
      )}

      <section className="explore-funnel" aria-labelledby="explore-app-cta">
        <h2 id="explore-app-cta">
          {isEn
            ? "Keep all your saved spots in one ad-free map with Savvy iOS"
            : "把 Threads、IG、小紅書看到的好店，全存進 Savvy 自己的地圖"}
        </h2>
        <p>
          {isEn
            ? "Stop juggling Dianping, Meituan, Amap, and screenshots. Share any link to Savvy to see unbiased highlights, honest caveats, and a full-screen Simplified Chinese taxi card offline."
            : "不用在大眾點評、高德地圖與一堆截圖之間切換。在 iPhone 把貼文連結分享給 Savvy，直接看無業配「別人怎麼說」、進大陸安心打車卡，出門一鍵導航。"}
        </p>
        <div className="explore-funnel__actions">
          <a
            className="guide-button"
            href={TESTFLIGHT_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {isEn ? "Open in Savvy App (TestFlight) ↗" : "開啟 Savvy iOS 測試版 (TestFlight) ↗"}
          </a>
          <TestList />
          <a className="explore-funnel__secondary" href="/#app">
            {isEn ? "Preview Web Workspace →" : "先試用網頁版行程工作區 →"}
          </a>
        </div>
      </section>

      {children}

      <nav className="guide-related" aria-label={isEn ? "More Savvy guides" : "更多 Savvy 攻略"}>
        <h2>{isEn ? "Explore more guides" : "延伸探索"}</h2>
        <a href="/metro">{isEn ? "Taipei & Shanghai Metro food maps →" : "台北・上海捷運美食地圖 →"}</a>
        <a href="/zh-tw/travel">{isEn ? "City travel guides →" : "自由行攻略總覽 →"}</a>
        <a href="/zh-tw/posts">{isEn ? "@savvysave_ Threads archive →" : "@savvysave_ 城市貼文彙整 →"}</a>
        <a href="/zh-tw/guides">{isEn ? "How to organize saved places →" : "收藏整理指南 →"}</a>
      </nav>
    </main>
  );
}
