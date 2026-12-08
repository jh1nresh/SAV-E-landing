"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AffiliateItem } from "../../lib/affiliates";
import { normalizeExploreCitySlug } from "../../lib/explore-cities.mjs";
import {
  EXPLORE_CATEGORY_LABELS,
  EXPLORE_PRECISION_LABELS,
} from "../../lib/explore-seo.mjs";
import {
  buildPlaceSearchIndex,
  filterSocialPlaces,
  mergeSocialPlacesList,
  resolveCreatorCitiesEntry,
  resolveCreatorParam,
  sanitizeSocialPlacePack,
  type CreatorCitiesIndex,
} from "../../lib/social-places-filter.mjs";
import {
  buildAppleMapsLink,
  getCityDisplayLabel,
  hydrateCityShardPlaces,
  joinPlacesWithLinks,
  type CityFacet,
  type CreatorProfilePublic,
  type SocialPlacePackPublic,
  type SocialPlaceWithLinks,
} from "../../lib/social-places-utils";
import { TESTFLIGHT_URL } from "../site";
import { useSiteLang } from "../SiteChrome";
import TestList from "../TestList";
import AffiliateClickTracker from "../components/AffiliateClickTracker";
import ChinaSurvivalKit from "../components/ChinaSurvivalKit";
import UnbiasedConsensus from "../components/UnbiasedConsensus";
import "../components/booking-cta.css";

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function formatOfficialSocialLabel(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (hostMatches(host, "instagram.com")) return "IG 官方 ↗";
    if (hostMatches(host, "threads.com") || hostMatches(host, "threads.net")) return "Threads 官方 ↗";
    if (hostMatches(host, "facebook.com") || hostMatches(host, "fb.com")) return "FB 粉專 ↗";
    if (hostMatches(host, "youtube.com") || hostMatches(host, "youtu.be")) return "YouTube ↗";
    if (hostMatches(host, "line.me") || hostMatches(host, "lin.ee")) return "LINE 官方 ↗";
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
  const [isLoadingCityShard, setIsLoadingCityShard] = useState<boolean>(false);
  const [isResolvingCreatorParam, setIsResolvingCreatorParam] = useState<boolean>(false);
  const [isLoadingCreatorShards, setIsLoadingCreatorShards] = useState<boolean>(false);
  const [refreshingIds, setRefreshingIds] = useState<Record<string, boolean>>({});
  const [refreshStatusById, setRefreshStatusById] = useState<Record<string, string>>({});
  const remoteFilterGenRef = useRef<number>(0);
  const remoteAbortRef = useRef<AbortController | null>(null);
  const cityShardCacheRef = useRef<Map<string, SocialPlaceWithLinks[]>>(new Map());
  const creatorCitiesIndexRef = useRef<CreatorCitiesIndex | null>(null);
  const creatorCitiesPromiseRef = useRef<Promise<CreatorCitiesIndex | null> | null>(null);
  const userChangedCreatorRef = useRef<boolean>(false);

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
    setPlaces((prev) => mergeSocialPlacesList(prev, incoming, overwrite));
  }

  function mergeRemotePlaces(incoming: unknown[], overwrite = false): void {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    const rawPlaces: Record<string, unknown>[] = [];
    const rawLinks: Record<string, unknown>[] = [];
    for (const raw of incoming) {
      if (!raw || typeof raw !== "object") continue;
      const obj = raw as Record<string, unknown>;
      const pid = typeof obj.savvy_place_id === "string" ? obj.savvy_place_id : "";
      if (!pid) continue;
      rawPlaces.push(obj);
      const linksArr = Array.isArray(obj.social_links)
        ? obj.social_links
        : Array.isArray(obj.links)
          ? obj.links
          : [];
      for (const rawLink of linksArr) {
        if (!rawLink || typeof rawLink !== "object") continue;
        const linkObj = rawLink as Record<string, unknown>;
        rawLinks.push(
          typeof linkObj.savvy_place_id === "string" && linkObj.savvy_place_id
            ? linkObj
            : { ...linkObj, savvy_place_id: pid },
        );
      }
    }
    if (rawPlaces.length === 0 || rawLinks.length === 0) return;
    const clean = sanitizeSocialPlacePack({
      places: rawPlaces,
      social_links: rawLinks,
      creators: [],
    });
    const sanitized = joinPlacesWithLinks(clean);
    if (sanitized.length > 0) {
      mergePlacesList(sanitized, overwrite);
    }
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
    if (selectedCity === "all" && selectedCreator === "all" && trimmedQ.length < 2) return;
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
    if (selectedCity === "all" && selectedCreator === "all" && trimmedQ.length < 2) {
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

  function loadCreatorCitiesIndex(): Promise<CreatorCitiesIndex | null> {
    if (creatorCitiesIndexRef.current) {
      return Promise.resolve(creatorCitiesIndexRef.current);
    }
    if (!creatorCitiesPromiseRef.current) {
      creatorCitiesPromiseRef.current = fetch("/assets/explore/creator-cities.json")
        .then((res) => (res.ok ? (res.json() as Promise<CreatorCitiesIndex>) : null))
        .then((data) => {
          if (data && typeof data === "object") {
            creatorCitiesIndexRef.current = data;
            return data;
          }
          creatorCitiesPromiseRef.current = null;
          return null;
        })
        .catch(() => {
          creatorCitiesPromiseRef.current = null;
          return null;
        });
    }
    return creatorCitiesPromiseRef.current;
  }

  function ensureCreatorInDirectory(handle: string, creatorCities: string[] = []): void {
    setCreatorDirectory((prev) => {
      if (prev.some((c) => c.creator_handle === handle)) return prev;
      return [
        ...prev,
        {
          creator_id: handle.replace(/^@+/, "").toLowerCase(),
          creator_handle: handle,
          display_name: handle,
          ownership: "external_public",
          default_trust_tier: "verified_creator",
          platforms: [],
          profile_urls: {},
          cities: creatorCities,
        },
      ];
    });
  }

  function absorbShardCreators(hydrated: SocialPlaceWithLinks[]): void {
    setCreatorDirectory((prev) => {
      const indexByHandle = new Map<string, number>();
      for (let i = 0; i < prev.length; i++) {
        indexByHandle.set(prev[i].creator_handle, i);
      }
      let next: CreatorProfilePublic[] | null = null;
      const added: CreatorProfilePublic[] = [];
      for (const place of hydrated) {
        for (const link of place.links) {
          if (!link.creator_handle) continue;
          const existingIdx = indexByHandle.get(link.creator_handle);
          if (existingIdx !== undefined) {
            if (existingIdx >= 0) {
              const existing = (next ?? prev)[existingIdx];
              const needsDisplayUpgrade =
                Boolean(link.creator_display_name) &&
                existing.display_name === existing.creator_handle &&
                link.creator_display_name !== existing.display_name;
              const needsPlatformUpgrade =
                existing.platforms.length === 0 && Boolean(link.platform);
              if (needsDisplayUpgrade || needsPlatformUpgrade) {
                if (!next) next = [...prev];
                next[existingIdx] = {
                  ...existing,
                  display_name: needsDisplayUpgrade
                    ? (link.creator_display_name as string)
                    : existing.display_name,
                  ownership: needsPlatformUpgrade ? link.ownership : existing.ownership,
                  default_trust_tier: needsPlatformUpgrade
                    ? link.trust_tier
                    : existing.default_trust_tier,
                  platforms: needsPlatformUpgrade ? [link.platform] : existing.platforms,
                };
              }
            }
            continue;
          }
          indexByHandle.set(link.creator_handle, -1);
          added.push({
            creator_id: link.creator_id,
            creator_handle: link.creator_handle,
            display_name: link.creator_display_name ?? link.creator_handle,
            ownership: link.ownership,
            default_trust_tier: link.trust_tier,
            platforms: [link.platform],
            profile_urls: {},
            cities: [place.city],
          });
        }
      }
      if (!next && added.length === 0) return prev;
      return added.length > 0 ? [...(next ?? prev), ...added] : (next as CreatorProfilePublic[]);
    });
  }

  async function fetchAndMergeCityShard(
    citySlug: string,
    signal: AbortSignal,
  ): Promise<void> {
    if (cityShardCacheRef.current.has(citySlug)) return;
    const res = await fetch(`/assets/explore/${encodeURIComponent(citySlug)}.json`, {
      signal,
    });
    if (!res.ok) return;
    const payload = (await res.json()) as { places?: unknown } | null;
    if (signal.aborted || !payload) return;
    const hydrated = hydrateCityShardPlaces(payload.places);
    cityShardCacheRef.current.set(citySlug, hydrated);
    if (hydrated.length > 0) {
      mergePlacesList(hydrated);
      absorbShardCreators(hydrated);
    }
  }

  useEffect(() => {
    if (selectedCity !== "all") {
      setIsLoadingCreatorShards(false);
      if (cityShardCacheRef.current.has(selectedCity)) {
        setIsLoadingCityShard(false);
        return;
      }
      const controller = new AbortController();
      let active = true;
      setIsLoadingCityShard(true);
      void fetchAndMergeCityShard(selectedCity, controller.signal)
        .catch(() => {
          /* keep initial SSR featured places and/or remote catalog results */
        })
        .finally(() => {
          if (active) setIsLoadingCityShard(false);
        });
      return () => {
        active = false;
        controller.abort();
      };
    }

    setIsLoadingCityShard(false);
    if (selectedCreator === "all") {
      setIsLoadingCreatorShards(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setIsLoadingCreatorShards(true);
    void (async () => {
      try {
        const index = await loadCreatorCitiesIndex();
        if (!active || !index) return;
        const entry = resolveCreatorCitiesEntry(selectedCreator, index);
        if (!entry || entry.cities.length === 0) return;
        const missingCities = entry.cities.filter(
          (citySlug) => !cityShardCacheRef.current.has(citySlug),
        );
        if (missingCities.length === 0) return;
        const concurrency = Math.min(4, missingCities.length);
        let cursor = 0;
        await Promise.all(
          Array.from({ length: concurrency }, async () => {
            while (active && !controller.signal.aborted) {
              const nextIdx = cursor++;
              if (nextIdx >= missingCities.length) break;
              try {
                await fetchAndMergeCityShard(missingCities[nextIdx], controller.signal);
              } catch {
                /* keep already-loaded shards if one city shard fails or aborts */
              }
            }
          }),
        );
      } finally {
        if (active) setIsLoadingCreatorShards(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedCity, selectedCreator]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawCityParam = params.get("city");
    const cityParam = rawCityParam ? normalizeExploreCitySlug(rawCityParam) : "";
    const effectiveCity =
      cityParam && (cityParam === "all" || cities.some((c) => c.id === cityParam))
        ? cityParam
        : "all";
    if (effectiveCity !== "all") {
      setSelectedCity(effectiveCity);
    }

    const rawCreatorParam = params.get("creator");
    if (!rawCreatorParam || !rawCreatorParam.trim()) return;
    const trimmedLower = rawCreatorParam.trim().toLowerCase();
    if (trimmedLower === "all" || trimmedLower === "@all") return;

    const resolvedTop = resolveCreatorParam(rawCreatorParam, creators);
    if (resolvedTop) {
      if (!userChangedCreatorRef.current) {
        setSelectedCreator(resolvedTop);
      }
      return;
    }

    let active = true;
    setIsResolvingCreatorParam(true);
    void loadCreatorCitiesIndex()
      .then((index) => {
        if (!active || userChangedCreatorRef.current) return;
        const entry = resolveCreatorCitiesEntry(rawCreatorParam, index);
        if (entry) {
          ensureCreatorInDirectory(entry.handle, entry.cities);
          if (effectiveCity === "all" && entry.cities.length > 0) {
            setIsLoadingCreatorShards(true);
          }
          setSelectedCreator(entry.handle);
        }
      })
      .finally(() => {
        if (active) setIsResolvingCreatorParam(false);
      });

    return () => {
      active = false;
    };
  }, [cities, creators]);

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
    const cityMeta = cityMetaById.get(city);
    const nextHasMainland =
      city === "all" ||
      (cityMeta
        ? cityMeta.isMainland
        : places.some(
            (place) =>
              place.city === city && place.region_jurisdiction === "CN_MAINLAND",
          ));
    if (!nextHasMainland) {
      setOnlyChinaKit(false);
    }
    syncUrl(city, selectedCreator);
  }

  function handleSelectCreator(handle: string) {
    userChangedCreatorRef.current = true;
    if (handle !== "all") {
      ensureCreatorInDirectory(handle);
    }
    setSelectedCreator(handle);
    setVisibleCount(PAGE_SIZE);
    syncUrl(selectedCity, handle);
  }

  const searchIndex = useMemo(() => buildPlaceSearchIndex(places), [places]);

  const creatorCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const cityIndices =
      selectedCity === "all" ? null : (searchIndex.byCity.get(selectedCity) ?? []);
    const countPlace = (place: SocialPlaceWithLinks) => {
      const handles = new Set<string>();
      for (const link of place.links) handles.add(link.creator_handle);
      for (const handle of handles) {
        counts.set(handle, (counts.get(handle) ?? 0) + 1);
      }
    };
    if (cityIndices) {
      for (let i = 0; i < cityIndices.length; i++) {
        countPlace(places[cityIndices[i]]);
      }
    } else {
      for (let i = 0; i < places.length; i++) {
        countPlace(places[i]);
      }
    }
    return counts;
  }, [places, selectedCity, searchIndex]);

  const filteredPlaces = useMemo(
    () =>
      filterSocialPlaces(
        places,
        {
          city: selectedCity,
          creator: selectedCreator,
          onlyChinaKit,
          query,
        },
        searchIndex,
      ),
    [places, selectedCity, selectedCreator, onlyChinaKit, query, searchIndex],
  );

  const mapPins = useMemo(() => {
    if (selectedCity === "all" || filteredPlaces.length === 0) return [];
    const validPlaces = filteredPlaces.filter(
      (p) =>
        p.canonical_wgs84 &&
        Number.isFinite(p.canonical_wgs84.lat) &&
        Number.isFinite(p.canonical_wgs84.lng),
    );
    if (validPlaces.length === 0) return [];
    const lats = validPlaces.map((p) => p.canonical_wgs84.lat);
    const lngs = validPlaces.map((p) => p.canonical_wgs84.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(maxLat - minLat, 0.015);
    const spanLng = Math.max(maxLng - minLng, 0.02);

    return validPlaces.slice(0, 18).map((place, index) => {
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

  const cityMetaById = useMemo(
    () => new Map(cities.map((c) => [c.id, c])),
    [cities],
  );

  const activeAffiliates = useMemo(() => {
    const direct = affiliatesByCity[selectedCity];
    if (direct) return direct;
    const regionBuckets: Record<string, string> = {
      tw: "taiwan",
      cn: "china",
      jp: "japan",
      kr: "korea",
      hk_mo: "hong_kong",
      au: "australia",
      us: "usa",
    };
    const cityMeta = cityMetaById.get(selectedCity);
    const regionBucket = cityMeta?.regionId ? regionBuckets[cityMeta.regionId] : undefined;
    const fallbackBucket =
      regionBucket && affiliatesByCity[regionBucket] ? regionBucket : "all";
    const baseItems = affiliatesByCity[fallbackBucket] ?? affiliatesByCity.all ?? [];
    if (selectedCity === "all" || selectedCity === fallbackBucket) return baseItems;
    const fromPrefix = `explore_${fallbackBucket}_`;
    const toPrefix = `explore_${selectedCity}_`;
    return baseItems.map((item) => ({
      ...item,
      subId: item.subId.replace(fromPrefix, toPrefix),
      href: item.href.replaceAll(fromPrefix, toPrefix),
    }));
  }, [affiliatesByCity, selectedCity, cityMetaById]);

  const activeCityLabel =
    selectedCity === "all"
      ? { zh: "全球熱門城市", en: "Global Cities" }
      : getCityDisplayLabel(selectedCity);

  const hasMainlandInView = useMemo(() => {
    if (selectedCity !== "all") {
      const meta = cityMetaById.get(selectedCity);
      if (meta) return meta.isMainland;
    }
    return cities.some((c) => c.isMainland);
  }, [selectedCity, cityMetaById, cities]);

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
            onChange={(event) => {
              setQuery(event.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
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
                    fill={isSelected ? "var(--sakura-focus, #B8481F)" : "var(--sakura-primary, #1E1D1B)"}
                    stroke="var(--sakura-paper, #FAF9F4)"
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
          {isLoadingCityShard
            ? isEn
              ? `Loading ${activeCityLabel.en} verified spots...`
              : `載入 ${activeCityLabel.zh} 無業配核實地點中…`
            : isResolvingCreatorParam || isLoadingCreatorShards
              ? isEn
                ? `Loading ${selectedCreator !== "all" ? selectedCreator : "creator"} verified spots...`
                : `載入 ${selectedCreator !== "all" ? selectedCreator : "創作者"} 無業配核實地點中…`
              : isEn
                ? `Showing ${filteredPlaces.length} verified ${filteredPlaces.length === 1 ? "place" : "places"}`
                : `目前顯示 ${filteredPlaces.length} 處無業配核實地點`}
        </span>
        {(selectedCity !== "all" || selectedCreator !== "all" || query || onlyChinaKit) && (
          <button
            type="button"
            className="explore-pill"
            onClick={() => {
              userChangedCreatorRef.current = true;
              setSelectedCity("all");
              setSelectedCreator("all");
              setQuery("");
              setOnlyChinaKit(false);
              setVisibleCount(PAGE_SIZE);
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
            {isLoadingCityShard || isResolvingCreatorParam || isLoadingCreatorShards
              ? isEn
                ? "Loading verified places..."
                : "載入無業配核實地點中…"
              : isEn
                ? "No verified places match the current filters."
                : "目前篩選條件沒有符合的已核實地點，試著切換城市或創作者看看。"}
          </p>
        </div>
      ) : (
        <>
          <div className="explore-grid">
            {filteredPlaces.slice(0, visibleCount).map((place) => {
            const cityLabel = getCityDisplayLabel(place.city);
            const categoryLabel =
              EXPLORE_CATEGORY_LABELS[place.category] ?? EXPLORE_CATEGORY_LABELS.other;
            const precisionLabel =
              EXPLORE_PRECISION_LABELS[place.coord_precision] ??
              EXPLORE_PRECISION_LABELS.city_centroid;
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
