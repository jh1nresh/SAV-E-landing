"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type MetroLineMeta = {
  code: string;
  name: string;
  shortName: string;
  color: string;
  textColor: string;
};

export type NearestStationRef = {
  s: string;
  n: string;
  l: string;
  st: number;
};

export type MetroSearchItem = {
  /** Station slug */
  s: string;
  /** Station display name without 站 suffix if needed */
  n: string;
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
  /** Extracted price floor (e.g. "NT$40起") */
  p?: string;
  /** Top 2–3 signature dishes (for compact card preview) */
  d?: string;
  /** Additional shop names & dishes beyond the 3-dish card preview (search-only) */
  q?: string;
  /** Nearest covered stations along shared line(s) for uncovered stations */
  near?: NearestStationRef[];
};

export default function MetroGuideDirectory({
  items,
  lines,
  placeholder = "搜尋捷運站名、菜色或區域（例：士林、牛肉麵、板橋、永康）",
  cityLabel = "台北捷運",
  totalLiveCount,
  children,
}: {
  items: MetroSearchItem[];
  lines: MetroLineMeta[];
  placeholder?: string;
  cityLabel?: string;
  totalLiveCount: number;
  children?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [activeLine, setActiveLine] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const initialValue = inputRef.current?.value;
    if (initialValue) {
      setQuery((prev) => (prev === "" ? initialValue : prev));
    }
  }, []);

  const lineByCode = useMemo(
    () => new Map(lines.map((line) => [line.code, line])),
    [lines],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0 || activeLine.length > 0;

  const matches = useMemo(() => {
    if (!isSearching) return [];
    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
    return items
      .filter((item) => {
        if (activeLine && !item.l.includes(activeLine)) return false;
        if (tokens.length === 0) return item.c;
        const haystack = [
          item.n,
          `${item.n}站`,
          item.s.replaceAll("-", " "),
          item.a ?? "",
          item.e ?? "",
          item.d ?? "",
          item.q ?? "",
          ...item.l.map((code) => {
            const info = lineByCode.get(code);
            return info ? `${code} ${info.name} ${info.shortName}` : code;
          }),
        ]
          .join(" ")
          .toLowerCase();
        return tokens.every((token) => haystack.includes(token));
      })
      .sort((a, b) => {
        if (a.c !== b.c) return a.c ? -1 : 1;
        if (normalizedQuery) {
          const aExact = a.n.toLowerCase().startsWith(normalizedQuery) ? 0 : 1;
          const bExact = b.n.toLowerCase().startsWith(normalizedQuery) ? 0 : 1;
          if (aExact !== bExact) return aExact - bExact;
        }
        return 0;
      });
  }, [items, activeLine, normalizedQuery, isSearching, lineByCode]);

  const coveredMatches = matches.filter((m) => m.c);
  const uncoveredMatches = matches.filter((m) => !m.c);

  return (
    <>
      <section className="metro-search-panel" aria-label={`搜尋${cityLabel}美食攻略`}>
        <form
          className="metro-search-row"
          onSubmit={(event) => {
            event.preventDefault();
            inputRef.current?.blur();
          }}
        >
          <label className="metro-search-label" htmlFor="metro-station-search">
            快速找站點或必吃料理
          </label>
          <div className="metro-search-input-wrap">
            <input
              ref={inputRef}
              id="metro-station-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={placeholder}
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
                清除
              </button>
            )}
          </div>
        </form>

        {lines.length > 1 && (
          <div className="metro-line-chips" role="group" aria-label="依路線篩選">
            <button
              type="button"
              className="metro-line-chip"
              aria-pressed={activeLine === ""}
              onClick={() => setActiveLine("")}
            >
              全部（{totalLiveCount} 站）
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
                {line.shortName}
              </button>
            ))}
          </div>
        )}

        {isSearching && (
          <div className="metro-search-results" role="region" aria-live="polite">
            <p className="metro-search-status">
              {coveredMatches.length > 0 && `找到 ${coveredMatches.length} 個已上線美食攻略站點`}
              {coveredMatches.length > 0 && uncoveredMatches.length > 0 && " · "}
              {uncoveredMatches.length > 0 && `${uncoveredMatches.length} 個鄰近推薦站點`}
              {matches.length === 0 && "找不到完全符合的站點或料理，試試看站名關鍵字或點「清除」瀏覽全部站點。"}
            </p>

            {coveredMatches.length > 0 && (
              <div className="metro-card-grid">
                {coveredMatches.map((station) => (
                  <a className="metro-station-card" href={`/metro/${station.s}`} key={station.s}>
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
                              {info?.shortName ?? code}
                            </span>
                          );
                        })}
                      </div>
                      {station.p && <span className="metro-price-tag">{station.p}</span>}
                    </div>
                    <h3>
                      {station.n.endsWith("站") ? station.n : `${station.n}站`}
                      {station.k ? <small>{station.k} 家</small> : null}
                    </h3>
                    {station.e && <span className="metro-exit-tag">{station.e}</span>}
                    {station.d && <p className="metro-card-dishes">{station.d}</p>}
                    <span className="metro-card-cta">看這站美食攻略 →</span>
                  </a>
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
                            {info?.shortName ?? code}
                          </span>
                        );
                      })}
                      <span className="metro-soon-tag">攻略整理中</span>
                    </div>
                    <h3>{station.n.endsWith("站") ? station.n : `${station.n}站`}</h3>
                    {station.near && station.near.length > 0 ? (
                      <div className="metro-nearest-links">
                        <p>同線最近已上線美食攻略：</p>
                        {station.near.map((near) => {
                          const nearLine = lineByCode.get(near.l);
                          return (
                            <a
                              key={`${station.s}-${near.s}`}
                              className="metro-nearest-link"
                              href={`/metro/${near.s}`}
                            >
                              {near.n.endsWith("站") ? near.n : `${near.n}站`}美食（{nearLine?.shortName ?? near.l}・隔 {near.st} 站）→
                            </a>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="guide-small">可以先點「清除」逛全部熱門捷運美食站點。</p>
                    )}
                    <a className="metro-explore-link" href="/#trips">
                      到探索工作區找更多台北美食 →
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
      {children ? (
        <div className="metro-directory-body" hidden={isSearching}>
          {children}
        </div>
      ) : null}
    </>
  );
}
