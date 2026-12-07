"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { hrefWithLang } from "../site";
import { useSiteLang } from "../SiteChrome";

export type MetroLineMeta = {
  code: string;
  name: string;
  nameEn: string;
  shortName: string;
  shortNameEn: string;
  color: string;
  textColor: string;
};

export type NearestStationRef = {
  s: string;
  n: string;
  ne: string;
  l: string;
  st: number;
};

export type MetroLineSectionGroup = {
  code: string;
  slugs: string[];
};

export type MetroSearchItem = {
  /** Station slug */
  s: string;
  /** Station display name without 站 suffix if needed */
  n: string;
  /** Station English name */
  ne: string;
  /** Optional English/alias search string */
  a?: string;
  /** Line codes (e.g. ["R", "G"] or ["2", "7"]) */
  l: string[];
  /** Whether a full /metro/[slug] guide is live */
  c: boolean;
  /** Shop count (when covered) */
  k?: number;
  /** Extracted exits summary (e.g. "1・2號出口") */
  e?: string;
  /** Extracted exits summary in English (e.g. "Exits 1 & 2") */
  ee?: string;
  /** Extracted price floor (e.g. "NT$40起") */
  p?: string;
  /** Extracted price floor in English (e.g. "From NT$40") */
  pe?: string;
  /** Top 2–3 signature dishes (for compact card preview) */
  d?: string;
  /** Top 2–3 signature dishes in English */
  de?: string;
  /** Optional station card intro (zh) */
  i?: string;
  /** Optional station card intro (en) */
  ie?: string;
  /** Additional shop names & dishes beyond the 3-dish card preview (search-only) */
  q?: string;
  /** Nearest covered stations along shared line(s) for uncovered stations */
  near?: NearestStationRef[];
};

function StationCard({
  station,
  lineByCode,
  isEn,
  lang,
}: {
  station: MetroSearchItem;
  lineByCode: Map<string, MetroLineMeta>;
  isEn: boolean;
  lang: "zh-Hant" | "en";
}) {
  const priceTag = isEn ? station.pe ?? station.p : station.p;
  const exitTag = isEn ? station.ee ?? station.e : station.e;
  const dishes = isEn ? station.de || station.d : station.d;
  const intro = isEn ? station.ie || station.i : station.i;
  const stationTitle = isEn
    ? station.ne
    : station.n.endsWith("站")
      ? station.n
      : `${station.n}站`;
  const countText = station.k
    ? isEn
      ? `${station.k} ${station.k === 1 ? "spot" : "spots"}`
      : `${station.k} 家`
    : null;

  return (
    <a className="metro-station-card" href={hrefWithLang(`/metro/${station.s}`, lang)}>
      <div className="metro-card-top">
        <div className="metro-card-badges">
          {station.l.map((code) => {
            const info = lineByCode.get(code);
            return (
              <span
                key={code}
                className="metro-line-badge"
                style={{
                  backgroundColor: info?.color ?? "#5c6470",
                  color: info?.textColor ?? "#ffffff",
                }}
              >
                {isEn ? info?.shortNameEn ?? code : info?.shortName ?? code}
              </span>
            );
          })}
        </div>
        {priceTag && <span className="metro-price-tag">{priceTag}</span>}
      </div>
      <h3>
        {stationTitle}
        {countText ? <small>{countText}</small> : null}
      </h3>
      {exitTag && <span className="metro-exit-tag">{exitTag}</span>}
      {dishes && <p className="metro-card-dishes">{dishes}</p>}
      {intro && <p className="metro-card-intro">{intro}</p>}
      <span className="metro-card-cta">
        {isEn ? "View station guide →" : "看這站美食攻略 →"}
      </span>
    </a>
  );
}

export default function MetroGuideDirectory({
  items,
  lines,
  lineSections,
  sectionId,
  sectionHeadingZh,
  sectionHeadingEn,
  titleZh,
  titleEn,
  placeholder = "搜尋捷運站名、菜色或區域（例：士林、牛肉麵、板橋、永康）",
  placeholderEn = "Search MRT station, dish, or area (e.g., Shilin, beef noodles, Banqiao, Yongkang)",
  cityLabel = "台北捷運",
  cityLabelEn = "Taipei MRT",
  totalLiveCount,
  children,
}: {
  items: MetroSearchItem[];
  lines: MetroLineMeta[];
  lineSections?: MetroLineSectionGroup[];
  sectionId?: string;
  sectionHeadingZh?: string;
  sectionHeadingEn?: string;
  titleZh?: string;
  titleEn?: string;
  placeholder?: string;
  placeholderEn?: string;
  cityLabel?: string;
  cityLabelEn?: string;
  totalLiveCount: number;
  children?: ReactNode;
}) {
  const { lang } = useSiteLang();
  const isEn = lang === "en";
  const [query, setQuery] = useState("");
  const [activeLine, setActiveLine] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const initialValue = inputRef.current?.value;
    if (initialValue) {
      setQuery((prev) => (prev === "" ? initialValue : prev));
    }
  }, []);

  useEffect(() => {
    if (!titleZh || !titleEn) return;
    document.title = isEn ? titleEn : titleZh;
  }, [isEn, titleZh, titleEn]);

  const lineByCode = useMemo(
    () => new Map(lines.map((line) => [line.code, line])),
    [lines],
  );

  const itemBySlug = useMemo(
    () => new Map(items.map((item) => [item.s, item])),
    [items],
  );

  const indexedItems = useMemo(
    () =>
      items.map((item) => ({
        item,
        nLow: item.n.toLowerCase(),
        neLow: item.ne.toLowerCase(),
        haystack: [
          item.n,
          `${item.n}站`,
          item.ne,
          item.s.replaceAll("-", " "),
          item.a ?? "",
          item.e ?? "",
          item.ee ?? "",
          item.d ?? "",
          item.de ?? "",
          item.q ?? "",
          ...item.l.map((code) => {
            const info = lineByCode.get(code);
            return info
              ? `${code} ${info.name} ${info.nameEn} ${info.shortName} ${info.shortNameEn}`
              : code;
          }),
        ]
          .join(" ")
          .toLowerCase(),
      })),
    [items, lineByCode],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0 || activeLine.length > 0;

  const matches = useMemo(() => {
    if (!isSearching) return [];
    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
    return indexedItems
      .filter(({ item, haystack }) => {
        if (activeLine && !item.l.includes(activeLine)) return false;
        if (tokens.length === 0) return item.c;
        return tokens.every((token) => haystack.includes(token));
      })
      .sort((a, b) => {
        if (a.item.c !== b.item.c) return a.item.c ? -1 : 1;
        if (normalizedQuery) {
          const aExact =
            a.nLow.startsWith(normalizedQuery) || a.neLow.startsWith(normalizedQuery) ? 0 : 1;
          const bExact =
            b.nLow.startsWith(normalizedQuery) || b.neLow.startsWith(normalizedQuery) ? 0 : 1;
          if (aExact !== bExact) return aExact - bExact;
        }
        return 0;
      })
      .map(({ item }) => item);
  }, [indexedItems, activeLine, normalizedQuery, isSearching]);

  const coveredMatches = matches.filter((m) => m.c);
  const uncoveredMatches = matches.filter((m) => !m.c);
  const coveredItems = useMemo(() => items.filter((item) => item.c), [items]);

  const activeCityLabel = isEn ? cityLabelEn : cityLabel;

  return (
    <>
      <section
        className="metro-search-panel"
        aria-label={isEn ? `Search ${activeCityLabel} food guides` : `搜尋${activeCityLabel}美食攻略`}
      >
        <form
          className="metro-search-row"
          onSubmit={(event) => {
            event.preventDefault();
            inputRef.current?.blur();
          }}
        >
          <label className="metro-search-label" htmlFor="metro-station-search">
            {isEn ? "Quickly find a station or signature dish" : "快速找站點或必吃料理"}
          </label>
          <div className="metro-search-input-wrap">
            <input
              ref={inputRef}
              id="metro-station-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={isEn ? placeholderEn : placeholder}
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            {isSearching && (
              <button
                type="button"
                className="metro-search-clear"
                onClick={() => {
                  setQuery("");
                  setActiveLine("");
                }}
              >
                {isEn ? "Clear" : "清除"}
              </button>
            )}
          </div>
        </form>

        {lines.length > 1 && (
          <div
            className="metro-line-chips"
            role="group"
            aria-label={isEn ? "Filter by metro line" : "依路線篩選"}
          >
            <button
              type="button"
              className="metro-line-chip"
              aria-pressed={activeLine === ""}
              onClick={() => setActiveLine("")}
            >
              {isEn ? `All (${totalLiveCount} stations)` : `全部（${totalLiveCount} 站）`}
            </button>
            {lines.map((line) => (
              <button
                key={line.code}
                type="button"
                className="metro-line-chip"
                aria-pressed={activeLine === line.code}
                onClick={() => setActiveLine(activeLine === line.code ? "" : line.code)}
              >
                <span
                  className="metro-line-dot"
                  style={{ backgroundColor: line.color }}
                  aria-hidden="true"
                />
                {isEn ? line.shortNameEn : line.shortName}
              </button>
            ))}
          </div>
        )}

        {isSearching && (
          <div className="metro-search-results" role="region" aria-live="polite">
            <p className="metro-search-status">
              {coveredMatches.length > 0 &&
                (isEn
                  ? `Found ${coveredMatches.length} live station ${coveredMatches.length === 1 ? "guide" : "guides"}`
                  : `找到 ${coveredMatches.length} 個已上線美食攻略站點`)}
              {coveredMatches.length > 0 && uncoveredMatches.length > 0 && " · "}
              {uncoveredMatches.length > 0 &&
                (isEn
                  ? `${uncoveredMatches.length} nearby ${uncoveredMatches.length === 1 ? "station" : "stations"} with recommendations`
                  : `${uncoveredMatches.length} 個鄰近推薦站點`)}
              {matches.length === 0 &&
                (isEn
                  ? 'No exact match found. Try another station or dish keyword, or click "Clear" to browse all stations.'
                  : "找不到完全符合的站點或料理，試試看站名關鍵字或點「清除」瀏覽全部站點。")}
            </p>

            {coveredMatches.length > 0 && (
              <div className="metro-card-grid">
                {coveredMatches.map((station) => (
                  <StationCard
                    key={station.s}
                    station={station}
                    lineByCode={lineByCode}
                    isEn={isEn}
                    lang={lang}
                  />
                ))}
              </div>
            )}

            {uncoveredMatches.length > 0 && (
              <div className="metro-uncovered-grid">
                {uncoveredMatches.slice(0, 8).map((station) => (
                  <div className="metro-uncovered-card" key={station.s}>
                    <div className="metro-card-badges">
                      {station.l.map((code) => {
                        const info = lineByCode.get(code);
                        return (
                          <span
                            key={code}
                            className="metro-line-badge"
                            style={{
                              backgroundColor: info?.color ?? "#5c6470",
                              color: info?.textColor ?? "#ffffff",
                            }}
                          >
                            {isEn ? info?.shortNameEn ?? code : info?.shortName ?? code}
                          </span>
                        );
                      })}
                      <span className="metro-soon-tag">
                        {isEn ? "Guide in progress" : "攻略整理中"}
                      </span>
                    </div>
                    <h3>
                      {isEn
                        ? station.ne
                        : station.n.endsWith("站")
                          ? station.n
                          : `${station.n}站`}
                    </h3>
                    {station.near && station.near.length > 0 ? (
                      <div className="metro-nearest-links">
                        <p>
                          {isEn
                            ? "Nearest live food guides on the same line:"
                            : "同線最近已上線美食攻略："}
                        </p>
                        {station.near.map((near) => {
                          const nearLine = lineByCode.get(near.l);
                          return (
                            <a
                              key={`${station.s}-${near.s}`}
                              className="metro-nearest-link"
                              href={hrefWithLang(`/metro/${near.s}`, lang)}
                            >
                              {isEn
                                ? `${near.ne} Food Guide (${nearLine?.shortNameEn ?? near.l} · ${near.st} ${near.st === 1 ? "stop" : "stops"} away) →`
                                : `${near.n.endsWith("站") ? near.n : `${near.n}站`}美食（${nearLine?.shortName ?? near.l}・隔 ${near.st} 站）→`}
                            </a>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="guide-small">
                        {isEn
                          ? 'Click "Clear" to browse all popular metro food stations.'
                          : "可以先點「清除」逛全部熱門捷運美食站點。"}
                      </p>
                    )}
                    <a className="metro-explore-link" href={hrefWithLang("/explore", lang)}>
                      {isEn
                        ? "Explore more eats on the Creator Map →"
                        : "到創作者地圖找更多美食 →"}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="metro-directory-body" hidden={isSearching}>
        {lineSections && lineSections.length > 0 ? (
          <div id={sectionId ?? "taipei"} className="metro-line-sections">
            {lineSections.map((group) => {
              const line = lineByCode.get(group.code);
              if (!line) return null;
              const stations = group.slugs
                .map((slug) => itemBySlug.get(slug))
                .filter((item): item is MetroSearchItem => Boolean(item));
              if (stations.length === 0) return null;
              return (
                <section
                  key={line.code}
                  id={`line-${line.code}`}
                  className="metro-line-section"
                  aria-labelledby={`line-heading-${line.code}`}
                >
                  <div className="metro-line-section-header">
                    <span
                      className="metro-line-badge metro-line-badge-lg"
                      style={{ backgroundColor: line.color, color: line.textColor }}
                    >
                      {line.code}
                    </span>
                    <h2 id={`line-heading-${line.code}`}>
                      {isEn
                        ? `${line.nameEn} (${line.shortNameEn}) Food Guide`
                        : `${line.name}（${line.shortName}）美食攻略`}
                    </h2>
                    <span className="metro-line-count">
                      {isEn
                        ? `${stations.length} ${stations.length === 1 ? "station" : "stations"}`
                        : `${stations.length} 站`}
                    </span>
                  </div>

                  <div className="metro-card-grid">
                    {stations.map((station) => (
                      <StationCard
                        key={`${line.code}-${station.s}`}
                        station={station}
                        lineByCode={lineByCode}
                        isEn={isEn}
                        lang={lang}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : sectionId ? (
          <section
            id={sectionId}
            className="metro-line-section"
            aria-labelledby={`${sectionId}-stations-heading`}
          >
            <div className="metro-line-section-header">
              <h2 id={`${sectionId}-stations-heading`}>
                {isEn
                  ? sectionHeadingEn ?? `${cityLabelEn} Stations`
                  : sectionHeadingZh ?? `${cityLabel}精選站點一覽`}
              </h2>
              <span className="metro-line-count">
                {isEn
                  ? `${coveredItems.length} ${coveredItems.length === 1 ? "station" : "stations"}`
                  : `${coveredItems.length} 站`}
              </span>
            </div>

            <div className="metro-card-grid">
              {coveredItems.map((station) => (
                <StationCard
                  key={station.s}
                  station={station}
                  lineByCode={lineByCode}
                  isEn={isEn}
                  lang={lang}
                />
              ))}
            </div>
          </section>
        ) : (
          children ?? null
        )}
      </div>
    </>
  );
}
