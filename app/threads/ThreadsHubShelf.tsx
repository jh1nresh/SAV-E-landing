"use client";

import { Children, useState, type ReactNode } from "react";

export type ThreadsHubFilterEntry = {
  city: string;
  mappable: boolean;
  searchIndex: string;
};

export default function ThreadsHubShelf({
  entries,
  cities,
  children,
}: {
  entries: ThreadsHubFilterEntry[];
  cities: string[];
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("all");

  const cards = Children.toArray(children);
  const normalizedQuery = query.trim().toLowerCase();

  const visible = cards.filter((_, idx) => {
    const entry = entries[idx];
    if (!entry) return false;
    if (activeFilter === "mappable" && !entry.mappable) return false;
    if (activeFilter !== "all" && activeFilter !== "mappable" && entry.city !== activeFilter) {
      return false;
    }
    if (normalizedQuery && !entry.searchIndex.includes(normalizedQuery)) {
      return false;
    }
    return true;
  });

  const isFiltered = Boolean(normalizedQuery) || activeFilter !== "all";

  return (
    <>
      <div className="th-controls">
        <label className="th-search-wrap">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="7" />
            <path d="m16 16 5 5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            className="th-search-input"
            aria-label="搜尋站名、城市或店名（例如：頂溪、竹林雞肉）"
            placeholder="搜站名、城市或店名（例：頂溪、竹林雞肉、景美）"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="th-pills" role="group" aria-label="快速篩選美食地圖">
          <button
            type="button"
            className="th-pill"
            aria-pressed={activeFilter === "all"}
            onClick={() => setActiveFilter("all")}
          >
            全部
          </button>
          <button
            type="button"
            className="th-pill"
            aria-pressed={activeFilter === "mappable"}
            onClick={() => setActiveFilter("mappable")}
          >
            含互動實拍地圖
          </button>
          {cities.map((city) => (
            <button
              key={city}
              type="button"
              className="th-pill"
              aria-pressed={activeFilter === city}
              onClick={() => setActiveFilter(city)}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {isFiltered ? (
        <div className="th-status" role="status">
          <span>
            {visible.length > 0
              ? `找到 ${visible.length} 份實拍名單`
              : "找不到符合的美食地圖，試試其他站名或店名。"}
          </span>
          <button
            type="button"
            className="th-reset-btn"
            onClick={() => {
              setQuery("");
              setActiveFilter("all");
            }}
          >
            清除篩選
          </button>
        </div>
      ) : null}

      <div className="th-grid" data-testid="threads-hub-grid">
        {visible}
      </div>
    </>
  );
}
