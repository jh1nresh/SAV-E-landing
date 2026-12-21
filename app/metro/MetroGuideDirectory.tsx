"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { metroHref, hrefWithLang, pickLang, type SiteLang } from "../site";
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
  photo?: string;
  display?: string;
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

const DIR_COPY = {
  viewStation: {
    "zh-Hant": "看這站美食攻略 →",
    "zh-Hans": "看这站美食攻略 →",
    en: "View station guide →",
    ja: "この駅のグルメを見る →",
    ko: "이 역 맛집 보기 →",
  },
  searchLabel: {
    "zh-Hant": "快速找站點或必吃料理",
    "zh-Hans": "快速找站点或必吃料理",
    en: "Quickly find a station or signature dish",
    ja: "駅名や料理名ですばやく検索",
    ko: "역 이름이나 대표 메뉴로 빠르게 검색",
  },
  clear: {
    "zh-Hant": "清除",
    "zh-Hans": "清除",
    en: "Clear",
    ja: "クリア",
    ko: "초기화",
  },
  filterByLine: {
    "zh-Hant": "依路線篩選",
    "zh-Hans": "按线路筛选",
    en: "Filter by metro line",
    ja: "路線で絞り込む",
    ko: "노선별 필터",
  },
  noMatch: {
    "zh-Hant": "找不到完全符合的站點或料理，試試看站名關鍵字或點「清除」瀏覽全部站點。",
    "zh-Hans": "找不到完全符合的站点或料理，试试站名关键词或点「清除」浏览全部站点。",
    en: 'No exact match found. Try another station or dish keyword, or click "Clear" to browse all stations.',
    ja: "一致する駅や料理が見つかりませんでした。別のキーワードを試すか「クリア」で全駅をご覧ください。",
    ko: "일치하는 역이나 메뉴가 없습니다. 다른 키워드를 입력하거나 '초기화'를 눌러 전체 역을 확인해 주세요.",
  },
  guideInProgress: {
    "zh-Hant": "攻略整理中",
    "zh-Hans": "攻略整理中",
    en: "Guide in progress",
    ja: "ガイド準備中",
    ko: "가이드 준비 중",
  },
  nearestLive: {
    "zh-Hant": "同線最近已上線美食攻略：",
    "zh-Hans": "同线最近已上线美食攻略：",
    en: "Nearest live food guides on the same line:",
    ja: "同じ路線で近くの公開済みグルメガイド：",
    ko: "같은 노선의 가까운 맛집 가이드:",
  },
  clearToBrowse: {
    "zh-Hant": "可以先點「清除」逛全部熱門捷運美食站點。",
    "zh-Hans": "可以先点「清除」逛全部热门地铁美食站点。",
    en: 'Click "Clear" to browse all popular metro food stations.',
    ja: "「クリア」を押して人気の駅グルメ一覧をご覧ください。",
    ko: "'초기화'를 눌러 모든 인기 역 맛집을 둘러보세요.",
  },
  exploreCreatorMap: {
    "zh-Hant": "到創作者地圖找更多美食 →",
    "zh-Hans": "到创作者地图找更多美食 →",
    en: "Explore more eats on the Creator Map →",
    ja: "広告なしマップでさらに探す →",
    ko: "크리에이터 지도에서 더 찾아보기 →",
  },
} as const;

function formatSpotCount(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `${count} ${count === 1 ? "spot" : "spots"}`;
    case "zh-Hans":
      return `${count} 家`;
    case "ja":
      return `${count}件`;
    case "ko":
      return `${count}곳`;
    default:
      return `${count} 家`;
  }
}

function formatStationCount(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `${count} ${count === 1 ? "station" : "stations"}`;
    case "zh-Hans":
      return `${count} 站`;
    case "ja":
      return `${count}駅`;
    case "ko":
      return `${count}개 역`;
    default:
      return `${count} 站`;
  }
}

function formatAllChip(total: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `All (${total} stations)`;
    case "zh-Hans":
      return `全部（${total} 站）`;
    case "ja":
      return `すべて（${total}駅）`;
    case "ko":
      return `전체 (${total}개 역)`;
    default:
      return `全部（${total} 站）`;
  }
}

function formatFoundCovered(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `Found ${count} live station ${count === 1 ? "guide" : "guides"}`;
    case "zh-Hans":
      return `找到 ${count} 个已上线美食攻略站点`;
    case "ja":
      return `${count}駅の公開グルメガイドが見つかりました`;
    case "ko":
      return `공개된 맛집 역 가이드 ${count}곳을 찾았습니다`;
    default:
      return `找到 ${count} 個已上線美食攻略站點`;
  }
}

function formatFoundUncovered(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `${count} nearby ${count === 1 ? "station" : "stations"} with recommendations`;
    case "zh-Hans":
      return `${count} 个邻近推荐站点`;
    case "ja":
      return `周辺おすすめ駅 ${count}件`;
    case "ko":
      return `인근 추천 역 ${count}곳`;
    default:
      return `${count} 個鄰近推薦站點`;
  }
}

function StationCard({
  station,
  lineByCode,
  lang,
}: {
  station: MetroSearchItem;
  lineByCode: Map<string, MetroLineMeta>;
  lang: SiteLang;
}) {
  const preferEn = lang === "en" || lang === "ja" || lang === "ko";
  const priceTag = preferEn ? station.pe ?? station.p : station.p;
  const exitTag = preferEn ? station.ee ?? station.e : station.e;
  const dishes = preferEn ? station.de || station.d : station.d;
  const intro = preferEn ? station.ie || station.i : station.i;
  const stationTitle =
    lang === "en"
      ? station.ne
      : lang === "ja"
        ? `${station.n}駅 (${station.ne})`
        : lang === "ko"
          ? `${station.ne} (${station.n})`
          : station.n.endsWith("站")
            ? station.n
            : `${station.n}站`;
  const countText = station.k ? formatSpotCount(station.k, lang) : null;

  return (
    <a className="metro-station-card" href={metroHref(lang)+"/"+station.s}>
      {station.photo && <img className="station-photo" src={station.photo} alt="" width={108} height={108} loading="lazy"/>}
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
                {preferEn ? info?.shortNameEn ?? code : info?.shortName ?? code}
              </span>
            );
          })}
        </div>
        {priceTag && <span className="metro-price-tag">{priceTag}</span>}
      </div>
      <h3>
        {station.display ?? stationTitle}
        {countText ? <small>{countText}</small> : null}
      </h3>
      {exitTag && <span className="metro-exit-tag">{exitTag}</span>}
      {dishes && <p className="metro-card-dishes">{dishes}</p>}
      {intro && <p className="metro-card-intro">{intro}</p>}
      <span className="metro-card-cta">{pickLang(DIR_COPY.viewStation, lang)}</span>
    </a>
  );
}

export default function MetroGuideDirectory({
  items,
  lines,
  lineSections,
  sectionId,
  sectionHeadingZh,
  sectionHeadingZhHans,
  sectionHeadingEn,
  sectionHeadingJa,
  sectionHeadingKo,
  titleZh,
  titleZhHans,
  titleEn,
  titleJa,
  titleKo,
  placeholder = "搜尋捷運站名、菜色或區域（例：士林、牛肉麵、板橋、永康）",
  placeholderZhHans = "搜索捷运站名、菜色或区域（例：士林、牛肉面、板桥、永康）",
  placeholderEn = "Search MRT station, dish, or area (e.g., Shilin, beef noodles, Banqiao, Yongkang)",
  placeholderJa = "駅名・料理名・エリアで検索（例：士林、牛肉麺、板橋、永康）",
  placeholderKo = "역 이름, 메뉴, 지역 검색 (예: 스린, 우육면, 반차오, 융캉)",
  cityLabel = "台北捷運",
  cityLabelZhHans = "台北捷运",
  cityLabelEn = "Taipei MRT",
  cityLabelJa = "台北MRT",
  cityLabelKo = "타이베이 MRT",
  totalLiveCount,
  children,
}: {
  items: MetroSearchItem[];
  lines: MetroLineMeta[];
  lineSections?: MetroLineSectionGroup[];
  sectionId?: string;
  sectionHeadingZh?: string;
  sectionHeadingZhHans?: string;
  sectionHeadingEn?: string;
  sectionHeadingJa?: string;
  sectionHeadingKo?: string;
  titleZh?: string;
  titleZhHans?: string;
  titleEn?: string;
  titleJa?: string;
  titleKo?: string;
  placeholder?: string;
  placeholderZhHans?: string;
  placeholderEn?: string;
  placeholderJa?: string;
  placeholderKo?: string;
  cityLabel?: string;
  cityLabelZhHans?: string;
  cityLabelEn?: string;
  cityLabelJa?: string;
  cityLabelKo?: string;
  totalLiveCount: number;
  children?: ReactNode;
}) {
  const { lang } = useSiteLang();
  const preferEn = lang === "en" || lang === "ja" || lang === "ko";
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
    document.title = pickLang(
      {
        "zh-Hant": titleZh,
        "zh-Hans": titleZhHans ?? titleZh,
        en: titleEn,
        ja: titleJa ?? titleEn,
        ko: titleKo ?? titleEn,
      },
      lang,
    );
  }, [lang, titleZh, titleZhHans, titleEn, titleJa, titleKo]);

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

  const activeCityLabel = pickLang(
    {
      "zh-Hant": cityLabel,
      "zh-Hans": cityLabelZhHans,
      en: cityLabelEn,
      ja: cityLabelJa,
      ko: cityLabelKo,
    },
    lang,
  );
  const activePlaceholder = pickLang(
    {
      "zh-Hant": placeholder,
      "zh-Hans": placeholderZhHans,
      en: placeholderEn,
      ja: placeholderJa,
      ko: placeholderKo,
    },
    lang,
  );
  const searchPanelAria = pickLang(
    {
      "zh-Hant": `搜尋${activeCityLabel}美食攻略`,
      "zh-Hans": `搜索${activeCityLabel}美食攻略`,
      en: `Search ${activeCityLabel} food guides`,
      ja: `${activeCityLabel}グルメガイドを検索`,
      ko: `${activeCityLabel} 맛집 가이드 검색`,
    },
    lang,
  );

  return (
    <>
      <section className="metro-search-panel" aria-label={searchPanelAria}>
        <form
          className="metro-search-row"
          onSubmit={(event) => {
            event.preventDefault();
            inputRef.current?.blur();
          }}
        >
          <label className="metro-search-label" htmlFor="metro-station-search">
            {pickLang(DIR_COPY.searchLabel, lang)}
          </label>
          <div className="metro-search-input-wrap">
            <input
              ref={inputRef}
              id="metro-station-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={activePlaceholder}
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
                {pickLang(DIR_COPY.clear, lang)}
              </button>
            )}
          </div>
        </form>

        {lines.length > 1 && (
          <div
            className="metro-line-chips"
            role="group"
            aria-label={pickLang(DIR_COPY.filterByLine, lang)}
          >
            <button
              type="button"
              className="metro-line-chip"
              aria-pressed={activeLine === ""}
              onClick={() => setActiveLine("")}
            >
              {formatAllChip(totalLiveCount, lang)}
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
                {preferEn ? line.shortNameEn : line.shortName}
              </button>
            ))}
          </div>
        )}

        {isSearching && (
          <div className="metro-search-results" role="region" aria-live="polite">
            <p className="metro-search-status">
              {coveredMatches.length > 0 && formatFoundCovered(coveredMatches.length, lang)}
              {coveredMatches.length > 0 && uncoveredMatches.length > 0 && " · "}
              {uncoveredMatches.length > 0 && formatFoundUncovered(uncoveredMatches.length, lang)}
              {matches.length === 0 && pickLang(DIR_COPY.noMatch, lang)}
            </p>

            {coveredMatches.length > 0 && (
              <div className="metro-card-grid">
                {coveredMatches.map((station) => (
                  <StationCard
                    key={station.s}
                    station={station}
                    lineByCode={lineByCode}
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
                            {preferEn ? info?.shortNameEn ?? code : info?.shortName ?? code}
                          </span>
                        );
                      })}
                      <span className="metro-soon-tag">
                        {pickLang(DIR_COPY.guideInProgress, lang)}
                      </span>
                    </div>
                    <h3>
                      {lang === "en"
                        ? station.ne
                        : lang === "ja"
                          ? `${station.n}駅 (${station.ne})`
                          : lang === "ko"
                            ? `${station.ne} (${station.n})`
                            : station.n.endsWith("站")
                              ? station.n
                              : `${station.n}站`}
                    </h3>
                    {station.near && station.near.length > 0 ? (
                      <div className="metro-nearest-links">
                        <p>{pickLang(DIR_COPY.nearestLive, lang)}</p>
                        {station.near.map((near) => {
                          const nearLine = lineByCode.get(near.l);
                          return (
                            <a
                              key={`${station.s}-${near.s}`}
                              className="metro-nearest-link"
                              href={hrefWithLang(`/metro/${near.s}`, lang)}
                            >
                              {lang === "en"
                                ? `${near.ne} Food Guide (${nearLine?.shortNameEn ?? near.l} · ${near.st} ${near.st === 1 ? "stop" : "stops"} away) →`
                                : lang === "ja"
                                  ? `${near.n}駅グルメ（${nearLine?.shortNameEn ?? near.l}・${near.st}駅先）→`
                                  : lang === "ko"
                                    ? `${near.ne} 맛집 (${nearLine?.shortNameEn ?? near.l} · ${near.st}정거장) →`
                                    : lang === "zh-Hans"
                                      ? `${near.n.endsWith("站") ? near.n : `${near.n}站`}美食（${nearLine?.shortName ?? near.l} · 隔 ${near.st} 站）→`
                                      : `${near.n.endsWith("站") ? near.n : `${near.n}站`}美食（${nearLine?.shortName ?? near.l}・隔 ${near.st} 站）→`}
                            </a>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="guide-small">{pickLang(DIR_COPY.clearToBrowse, lang)}</p>
                    )}
                    <a className="metro-explore-link" href={hrefWithLang("/explore", lang)}>
                      {pickLang(DIR_COPY.exploreCreatorMap, lang)}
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
                      {lang === "en"
                        ? `${line.nameEn} (${line.shortNameEn}) Food Guide`
                        : lang === "ja"
                          ? `${line.name}（${line.shortNameEn}）グルメガイド`
                          : lang === "ko"
                            ? `${line.nameEn} (${line.shortNameEn}) 맛집 가이드`
                            : `${line.name}（${line.shortName}）美食攻略`}
                    </h2>
                    <span className="metro-line-count">
                      {formatStationCount(stations.length, lang)}
                    </span>
                  </div>

                  <div className="metro-card-grid">
                    {stations.map((station) => (
                      <StationCard
                        key={`${line.code}-${station.s}`}
                        station={station}
                        lineByCode={lineByCode}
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
                {pickLang(
                  {
                    "zh-Hant": sectionHeadingZh ?? `${cityLabel}精選站點一覽`,
                    "zh-Hans": sectionHeadingZhHans ?? sectionHeadingZh ?? `${cityLabelZhHans}精选站点一览`,
                    en: sectionHeadingEn ?? `${cityLabelEn} Stations`,
                    ja: sectionHeadingJa ?? `${cityLabelJa}おすすめ駅一覧`,
                    ko: sectionHeadingKo ?? `${cityLabelKo} 주요 역 목록`,
                  },
                  lang,
                )}
              </h2>
              <span className="metro-line-count">
                {formatStationCount(coveredItems.length, lang)}
              </span>
            </div>

            <div className="metro-card-grid">
              {coveredItems.map((station) => (
                <StationCard
                  key={station.s}
                  station={station}
                  lineByCode={lineByCode}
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
