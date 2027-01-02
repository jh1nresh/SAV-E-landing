import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { getFoodStations } from "../../../../lib/metro";
import { TAIPEI_LINES, TAIPEI_LINE_SLUGS, getLineStations, getTaipeiLineBySlug } from "../../../../lib/metro-lines-network.mjs";
import { FOOD_DISCLAIMER } from "../../../../lib/metro-logic.mjs";
import { extractPriceRange, extractStationExits, guideStationName, safeJsonLd, shopPhoto } from "../../../../lib/metro-guide.mjs";
import { getTaipeiLineHubData, topDishesLabel, type LineHubStationEntry } from "../../../../lib/metro-editorial";
import {
  CORE_EGG_YOLK_STATION_SLUGS, getZhLineSpotlightStops, metroLineHubHreflang, relatedZhTravelGuidesForLine,
  zhLineHubDescription, zhLineHubFaq, zhLineHubIntro, zhLineHubSchema, zhLineHubTitle, zhTaipeiLineHubPath,
} from "../../../../lib/metro-lines-zh";
import { SITE_ORIGIN } from "../../../../lib/site-content";
import BookingCta from "../../../components/BookingCta";
import { getAppCtaCopy } from "../../../../lib/release-state.mjs";
import { APP_STORE_URL } from "../../../site";
import { travelPath } from "../../../zh-tw/travel/content";
import "../../../zh-tw/guides/guides.css";
import "../../food.css";

export const dynamicParams = false;

const taipeiStations = getFoodStations();
const taipeiStationBySlug = new Map(taipeiStations.map((s) => [s.slug, s]));
const taipeiStationSlugs = new Set(taipeiStationBySlug.keys());
const LINE_STATION_COUNTS = new Map(TAIPEI_LINES.map((l) => [l.code, getLineStations(l.code).filter((n) => taipeiStationSlugs.has(n.slug)).length]));
const CIRCULAR_EGG_YOLK_CONNECTORS = ["ximen", "taipei-main-station", "gongguan", "guting", "dongmen", "songjiang-nanjing"] as const;
const absoluteAssetUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_ORIGIN}${path}`);

export function generateStaticParams() { return TAIPEI_LINE_SLUGS.map((line) => ({ line })); }

function ZhSpotlightCard({ entry, lineColor, eager = false }: { entry: LineHubStationEntry; lineColor: string; eager?: boolean }) {
  const { station, stationCode, tier } = entry;
  const zhName = guideStationName(station);
  const { label: exitsZh } = extractStationExits(station, 2);
  const { floorLabel } = extractPriceRange(station);
  const dishes = topDishesLabel(station);
  const photo = shopPhoto(station, station.shops[0]);
  return (
    <a className={photo ? "metro-station-card metro-station-card--photo" : "metro-station-card metro-station-card--compact"} href={`/metro/${station.slug}`} style={!photo ? ({ "--metro-accent": lineColor } as CSSProperties) : undefined}>
      {photo && <div className="metro-card-thumb"><img src={photo} alt={`${zhName}捷運出口美食推薦`} width={640} height={400} loading={eager ? "eager" : "lazy"} decoding="async" /></div>}
      <div className="metro-card-body">
        <div className="metro-card-top">
          <div className="metro-card-badges">
            <span className="metro-line-badge"><span className="metro-line-badge-dot" style={{ backgroundColor: lineColor }} aria-hidden="true" />{stationCode}</span>
            {(CORE_EGG_YOLK_STATION_SLUGS.has(station.slug) || tier === 1) && <span className="metro-tier-pill">一級美食站</span>}
          </div>
          {floorLabel && <span className="metro-price-tag">{floorLabel}</span>}
        </div>
        <h3><span>{zhName}</span><small>{station.shops.length} 家店</small></h3>
        {exitsZh && <p className="metro-exit-tag">{exitsZh}</p>}
        {dishes && <p className="metro-card-dishes">{dishes}</p>}
        <span className="metro-card-cta">看{zhName}出口美食攻略 →</span>
      </div>
    </a>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ line: string }> }): Promise<Metadata> {
  const line = getTaipeiLineBySlug((await params).line);
  if (!line) notFound();
  const data = getTaipeiLineHubData(line, taipeiStations);
  const title = zhLineHubTitle(line);
  const description = zhLineHubDescription(line, data);
  const url = `${SITE_ORIGIN}/metro/lines/${line.slug}`;
  const leadPhoto = getZhLineSpotlightStops(data).map((e) => shopPhoto(e.station, e.station.shops[0])).find(Boolean);
  const ogImageUrl = absoluteAssetUrl(leadPhoto ?? "/assets/savvy-share-monochrome.png");
  return {
    title, description,
    alternates: { canonical: url, types: { "text/markdown": `${url}.md` }, languages: metroLineHubHreflang(line.slug) },
    openGraph: { title, description, url, locale: "zh_TW", type: "website", images: [{ url: ogImageUrl, alt: `2027 台北捷運${line.name}（${line.shortName}）美食攻略 — Savvy` }] },
    twitter: { card: "summary_large_image", title, description, images: [ogImageUrl] },
  };
}

export default async function ZhTaipeiMetroLineHubPage({ params }: { params: Promise<{ line: string }> }) {
  const line = getTaipeiLineBySlug((await params).line);
  if (!line) notFound();
  const data = getTaipeiLineHubData(line, taipeiStations);
  const title = zhLineHubTitle(line);
  const description = zhLineHubDescription(line, data);
  const intro = zhLineHubIntro(line, data);
  const faqs = zhLineHubFaq(line, data);
  const spotlight = getZhLineSpotlightStops(data);
  const travelGuides = relatedZhTravelGuidesForLine(line.code, data.covered);
  const schema = zhLineHubSchema({ origin: SITE_ORIGIN, line, title, description, entries: data.covered, faqs });
  const cta = getAppCtaCopy("zh-Hant");

  return (
    <main className="guide-shell metro-food metro-detail metro-line-hub" lang="zh-Hant">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <div className="metro-detail-topbar">
        <a className="guide-back" href="/metro">← 全部台北捷運美食（{taipeiStations.length} 站）</a>
        <nav className="food-breadcrumbs" aria-label="麵包屑導覽">
          <a href="/">Savvy</a><span aria-hidden="true">/</span><a href="/metro">台北捷運美食</a><span aria-hidden="true">/</span>
          <span aria-current="page">{line.name}（{line.shortName}）</span>
          <span>{" · "}<a href={`/en/metro/lines/${line.slug}`} hrefLang="en" lang="en">English</a></span>
        </nav>
      </div>

      <header className="guide-header metro-detail-header" style={{ "--metro-track": line.color } as CSSProperties}>
        <div className="metro-detail-track" aria-hidden="true" />
        <div className="food-eyebrow-row">
          <span className="metro-line-badge metro-line-badge-lg" style={{ backgroundColor: line.color, color: line.textColor }}>{line.code} · {line.shortName}</span>
          <p className="guide-eyebrow">2027 台北捷運路線美食總攻略</p>
        </div>
        <h1 className="guide-title">2027 {line.name}美食攻略（捷運{line.shortName}各站出口必吃清單）</h1>
        <p className="guide-lead food-intro">{intro}</p>
        <div className="food-meta-chips" aria-label="路線美食統計">
          <span className="food-meta-chip">{data.uncoveredCount > 0 ? `已收錄 ${data.covered.length}／${data.totalNetworkStations} 站` : `全線收錄 ${data.covered.length} 站`}</span>
          <span className="food-meta-chip">{data.totalShops} 家實測好店</span>
          {data.tier1.length > 0 && <span className="food-meta-chip">{data.tier1.length} 個一級美食大站</span>}
          {data.priceRangeEn && <span className="food-meta-chip">參考價：{data.priceRangeEn}</span>}
        </div>
        <div className="metro-detail-meta-bar">
          <p className="guide-small">更新於 <time dateTime={data.updatedAt}>{data.updatedAt}</time> · <a href={`/metro/lines/${line.slug}.md`}>Markdown 純文字版</a></p>
          <p className="guide-small">{FOOD_DISCLAIMER}</p>
        </div>
      </header>

      {spotlight.length > 0 && (
        <section className="metro-line-section" aria-labelledby="zh-line-top-stops-heading">
          <div className="metro-line-section-header">
            <span className="metro-line-swatch" style={{ backgroundColor: line.color }} aria-hidden="true" />
            <h2 id="zh-line-top-stops-heading">{line.name}核心必吃美食大站</h2>
            <span className="metro-line-count">精選 {spotlight.length} 大核心站</span>
          </div>
          <div className="metro-card-grid">
            {spotlight.map((entry, idx) => <ZhSpotlightCard key={entry.station.slug} entry={entry} lineColor={line.color} eager={idx < 3} />)}
          </div>
        </section>
      )}

      <BookingCta surface="metro" slug={`line-zh-${line.slug}`} locale="zh-Hant" variant="pill" title={`台北${line.name}順遊住宿、一日遊與台灣 5G eSIM`} />

      <section className="metro-line-section metro-line-directory-section" aria-labelledby="zh-line-directory-heading">
        <div className="metro-line-section-header">
          <span className="metro-line-swatch" style={{ backgroundColor: line.color }} aria-hidden="true" />
          <h2 id="zh-line-directory-heading">{line.name}各站美食完整目錄（依站序排列）</h2>
          <span className="metro-line-count">{data.covered.length} 站 · {data.totalShops} 家店</span>
        </div>
        <ol className="metro-line-hub-list">
          {data.covered.map(({ station, stationCode, tier, transferLines }) => {
            const zhName = guideStationName(station);
            const meta = [extractStationExits(station, 2).label, extractPriceRange(station).floorLabel, topDishesLabel(station)].filter(Boolean).join(" · ");
            return (
              <li key={station.slug} className="metro-line-hub-row">
                <div className="metro-line-hub-row-main">
                  <div className="metro-line-hub-row-title">
                    <span className="metro-station-code" style={{ borderColor: line.color }}>{stationCode}</span>
                    <a className="metro-line-hub-station-link" href={`/metro/${station.slug}`}>{zhName}美食</a>
                    <span className="metro-price-tag">{station.shops.length} 家</span>
                    {tier === 1 && <span className="metro-tier-pill">一級大站</span>}
                  </div>
                  {meta && <p className="metro-line-hub-row-meta">{meta}</p>}
                </div>
                <div className="metro-line-hub-row-actions">
                  {transferLines.length > 0 && (
                    <div className="metro-line-hub-transfers" aria-label={`${zhName}轉乘路線`}>
                      {transferLines.map((other) => {
                        const hubHref = zhTaipeiLineHubPath(other.code);
                        return hubHref ? (
                          <a key={other.code} href={hubHref} className="metro-line-badge metro-line-badge--link">
                            <span className="metro-line-badge-dot" style={{ backgroundColor: other.color }} aria-hidden="true" />轉{other.shortName}
                          </a>
                        ) : null;
                      })}
                    </div>
                  )}
                  <a className="metro-line-hub-cta" href={`/metro/${station.slug}`}>出口美食攻略 →</a>
                </div>
              </li>
            );
          })}
        </ol>
        {line.code === "Y" && (
          <div className="food-related-links">
            {CIRCULAR_EGG_YOLK_CONNECTORS.map((slug) => {
              const st = taipeiStationBySlug.get(slug);
              return st ? <a key={slug} href={`/metro/${slug}`}>轉乘直達：{guideStationName(st)}美食攻略 →</a> : null;
            })}
          </div>
        )}
      </section>

      {travelGuides.length > 0 && (
        <nav className="food-before-going guide-related" aria-label={`${line.name}延伸美食專題`}>
          <h2>{line.name}沿線深度實拍美食專題</h2>
          <div className="food-related-links">
            {travelGuides.map((g) => <a key={g.slug} href={travelPath(g.slug)}>{g.title} →</a>)}
            <a href="/zh-tw/travel">瀏覽全部台灣美食旅遊專題 →</a>
          </div>
        </nav>
      )}

      <nav className="food-before-going guide-related" aria-label="台北捷運六大路線美食總攻略">
        <h2>瀏覽台北捷運 6 大路線美食攻略</h2>
        <div className="metro-line-chips metro-line-hub-strip">
          {TAIPEI_LINES.map((sibling) => (
            <a key={sibling.code} className="metro-line-chip" href={`/metro/lines/${sibling.slug}`} aria-current={sibling.code === line.code ? "page" : undefined}>
              <span className="metro-line-dot" style={{ backgroundColor: sibling.color }} aria-hidden="true" />
              {sibling.shortName} · {sibling.name}美食（{LINE_STATION_COUNTS.get(sibling.code) ?? 0} 站）
            </a>
          ))}
          <a className="metro-line-chip" href="/metro">全部台北捷運 {taipeiStations.length} 站總覽 →</a>
        </div>
      </nav>

      {faqs.length > 0 && (
        <section className="guide-section food-faq" id="faq" aria-labelledby="zh-line-faq-heading">
          <h2 id="zh-line-faq-heading">台北捷運{line.name}（{line.shortName}）美食常見問題</h2>
          {faqs.map(({ question, answer }) => <div className="food-faq-item" key={question}><h3>{question}</h3><p>{answer}</p></div>)}
        </section>
      )}

      <section className="food-plan metro-hub-crosslink" aria-labelledby="zh-line-save-heading">
        <h2 id="zh-line-save-heading">把{line.name}想吃的好店存進你的私人 Savvy 地圖</h2>
        <p>在 iPhone 把 IG Reels、Threads 或餐廳連結分享給 Savvy，先核對正確分店再釘上私人地圖，免費版即可確認收藏 50 個地點且全程零廣告。</p>
        <div className="food-map-actions">
          <a className="guide-button" href={APP_STORE_URL} data-swap="appstore-url" target="_blank" rel="noopener noreferrer">{cta.storePrimaryLabel} ↗</a>
          <a className="food-search-link" href="/metro">台北捷運美食總覽 →</a>
          <a className="food-search-link" href="/explore/taipei">台北無業配口碑地圖 →</a>
        </div>
        <p className="guide-small">{cta.storeSubnote}</p>
      </section>
    </main>
  );
}
