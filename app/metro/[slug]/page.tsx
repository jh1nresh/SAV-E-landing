import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getFoodStations, getShanghaiFoodStations, type FoodStation } from '../../../lib/metro';
import { FOOD_DISCLAIMER, FOOD_DISCLAIMER_EN, foodShopRows } from '../../../lib/metro-logic.mjs';
import {
  isTouristHub,
  relatedStations,
  shuanglianComparison,
  shuanglianComparisonHeaders,
  shuanglianPlans,
  shuanglianTips,
  stationComparison,
  stationComparisonHeaders,
  stationEditorial,
  stationFaq,
  stationIntroEn,
  stationLineBadges,
  stationRelatedLabel,
} from '../../../lib/metro-editorial';
import { guideMetadata } from '../../zh-tw/guides/content';
import { postPath, threadPosts, type ThreadPost } from '../../zh-tw/posts/content';
import { LangHref } from '../../LangHref';
import { DocumentTitleSync, LocalizedText } from '../../SiteChrome';
import TestList from '../../TestList';
import { TESTFLIGHT_URL } from '../../site';
import { SITE_ORIGIN } from '../../../lib/site-content';
import {
  compactExitWalk,
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  guideCityName,
  guideDescription,
  guideHeading,
  guideHeadingEn,
  guideStationName,
  guideStructuredData,
  guideTitle,
  guideUpdatedAt,
  safeJsonLd,
  sanitizeDishForDescription,
  shopAnchor,
  shopMapLink,
  shopPhoto,
  shopSearchHref,
  splitAuditField,
  stationNameEn,
} from '../../../lib/metro-guide.mjs';
import { findSocialPlaceForMetroShop } from '../../../lib/social-places';
import BookingCta from '../../components/BookingCta';
import UnbiasedConsensus from '../../components/UnbiasedConsensus';
import '../../zh-tw/guides/guides.css';
import '../food.css';

export const dynamicParams = false;
const stations = [...getFoodStations(), ...getShanghaiFoodStations()];
const stationBySlug = new Map(stations.map(s => [s.slug, s]));

export function generateStaticParams() {
  return stations.map(s => ({ slug: s.slug }));
}

function absoluteAssetUrl(path: string): string {
  return /^https?:\/\//.test(path) ? path : `${SITE_ORIGIN}${path}`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const station = stationBySlug.get(slug);
  if (!station) notFound();
  const title = guideTitle(station);
  const description = guideDescription(station);
  const metadata = guideMetadata(title, description, `/metro/${station.slug}`);
  const photo = shopPhoto(station, station.shops[0]);
  const ogImageUrl = absoluteAssetUrl(photo ?? '/assets/savvy-share-monochrome.png');
  const ogImageAlt = photo && station.shops[0]?.name
    ? `${guideStationName(station)}美食：${station.shops[0].name}`
    : `${guideHeading(station)}｜Savvy`;

  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: 'article',
      publishedTime: station.date,
      modifiedTime: guideUpdatedAt(station),
      images: [{ url: ogImageUrl, alt: ogImageAlt }],
    },
    twitter: {
      ...metadata.twitter,
      images: [ogImageUrl],
    },
  };
}

const threadPostCodePattern = /^https:\/\/www\.threads\.com\/@savvysave_\/post\/([A-Za-z0-9_-]+)$/;

function relatedStationPosts(station: FoodStation): ThreadPost[] {
  const code = station.posts?.threads?.match(threadPostCodePattern)?.[1];
  const slugPrefix = station.city === 'shanghai' ? `${station.slug}-` : `taipei-${station.slug}-`;
  const direct = threadPosts.filter(post => (code && post.code === code) || post.slug.startsWith(slugPrefix));
  if (direct.length > 0) return direct;
  const cityLabel = guideCityName(station);
  return threadPosts
    .filter(post => post.city === cityLabel && !post.slug.endsWith('-food-guide'))
    .slice(0, 2);
}

const ROW_LABELS_EN: Record<string, string> = {
  推薦菜: 'Signature dish',
  價格: 'Price',
  '價格（人民幣）': 'Price (CNY)',
  價格出處: 'Price source',
  地址: 'Address',
  '出口／步行': 'Exit & walk',
  營業時間: 'Hours',
  營業速覽: 'Hours',
};

const COMPARISON_HEADERS_EN: Record<string, string> = {
  店家: 'Spot',
  招牌必點: 'Signature dish',
  推薦菜: 'Signature dish',
  時段: 'Best time',
  參考價: 'Price',
  週末: 'Weekend',
  出口步行: 'Exit & walk',
  '出口／步行': 'Exit & walk',
  營業速覽: 'Hours',
};

export default async function StationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const station = stationBySlug.get(slug);
  if (!station) notFound();

  const shanghai = station.city === 'shanghai';
  const shuanglian = station.slug === 'shuanglian';
  const lineBadges = stationLineBadges(station);
  const editorial = stationEditorial(station);
  const moreStations = relatedStations(station, stations, 6);
  const nearbyHubs = (station.nearby_hubs ?? [])
    .map(hubSlug => stationBySlug.get(hubSlug))
    .filter((hub): hub is FoodStation => Boolean(hub && hub.slug !== station.slug));
  const stationPosts = relatedStationPosts(station);
  const faqs = stationFaq(station);
  const { label: exitSummary } = extractStationExits(station, 3);
  const exitSummaryEn = formatExitsEn(exitSummary);
  const { rangeLabel: priceSummary } = extractPriceRange(station);
  const priceSummaryEn = formatPriceEn(priceSummary);
  const comparisonHeaders = shuanglian ? shuanglianComparisonHeaders : stationComparisonHeaders;
  const comparisonRows = shuanglian ? shuanglianComparison(station) : stationComparison(station);
  const tagline = station.tagline?.trim();
  const enStationName = stationNameEn(station.slug, station.name_en);
  const enCityName = shanghai ? 'Shanghai' : 'Taipei';
  const enHeading = guideHeadingEn(station);
  const enPageTitle = `${enHeading} (${station.shops.length} Local Spots) | Savvy`;
  const enIntro =
    stationIntroEn(station) ||
    `Curated local eats near ${enStationName} Station (${station.shops.length} spots)${exitSummaryEn ? ` around ${exitSummaryEn}` : ''}${priceSummaryEn ? `, ${priceSummaryEn}` : ''}.`;

  return <main className="guide-shell metro-food">
    <DocumentTitleSync zh={guideTitle(station)} en={enPageTitle} />
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLd(guideStructuredData(station, SITE_ORIGIN, faqs)) }}
    />
    <LangHref className="guide-back" href={shanghai ? '/shanghai' : '/metro'}>
      <LocalizedText
        zh={shanghai ? '← 回到上海地鐵美食攻略' : '← 全部台北捷運美食攻略'}
        en={shanghai ? '← Shanghai Metro Food Guide' : '← All Taipei MRT Food Guides'}
      />
    </LangHref>
    <nav className="food-breadcrumbs" aria-label="目前位置">
      <LangHref href="/">Savvy</LangHref>
      <span aria-hidden="true">／</span>
      <LangHref href={shanghai ? '/shanghai' : '/metro'}>
        <LocalizedText
          zh={shanghai ? '上海地鐵美食攻略' : '台北捷運美食攻略'}
          en={shanghai ? 'Shanghai Metro Food Guide' : 'Taipei MRT Food Guide'}
        />
      </LangHref>
      <span aria-hidden="true">／</span>
      <span aria-current="page">
        <LocalizedText zh={guideHeading(station)} en={enHeading} />
      </span>
    </nav>

    <header className="guide-header">
      <div className="food-eyebrow-row">
        <span className="guide-eyebrow">
          <LocalizedText zh={guideCityName(station)} en={enCityName} />
        </span>
        {lineBadges.map(badge => (
          <span
            key={badge.code}
            className="metro-line-badge"
            style={{ backgroundColor: badge.color, color: badge.textColor }}
          >
            <LocalizedText zh={badge.shortName} en={badge.shortNameEn} />
          </span>
        ))}
        <span className="guide-eyebrow">
          <LocalizedText
            zh={shanghai ? '價格以人民幣標示' : '價格以新台幣標示'}
            en={shanghai ? 'Prices in CNY' : 'Prices in TWD'}
          />
        </span>
      </div>
      <h1 className="guide-title">
        <LocalizedText zh={guideHeading(station)} en={enHeading} />
      </h1>
      {tagline ? (
        <p className="food-tagline">
          <LocalizedText zh={tagline} en={enIntro} />
        </p>
      ) : null}
      {editorial.intro && editorial.intro !== tagline && (
        <p className="guide-lead food-intro">
          <LocalizedText zh={editorial.intro} en={tagline ? '' : enIntro} />
        </p>
      )}
      <div className="food-meta-chips" aria-label="本站重點速覽">
        <span className="food-meta-chip">
          <LocalizedText
            zh={`收錄 ${station.shops.length} 家店`}
            en={`${station.shops.length} curated ${station.shops.length === 1 ? 'spot' : 'spots'}`}
          />
        </span>
        {exitSummary && (
          <span className="food-meta-chip">
            <LocalizedText zh={`主要出口：${exitSummary}`} en={`Main exits: ${exitSummaryEn}`} />
          </span>
        )}
        {priceSummary && (
          <span className="food-meta-chip">
            <LocalizedText zh={`參考價位：${priceSummary}`} en={`Prices: ${priceSummaryEn}`} />
          </span>
        )}
      </div>
      <p className="guide-small">
        <LocalizedText zh="原始筆記 " en="Original notes " />
        <time dateTime={station.date}>{station.date}</time>
        <LocalizedText zh=" · 頁面更新 " en=" · Updated " />
        <time dateTime={guideUpdatedAt(station)}>{guideUpdatedAt(station)}</time>
      </p>
      <p className="guide-small">
        <LocalizedText zh={FOOD_DISCLAIMER} en={FOOD_DISCLAIMER_EN} />
      </p>
      {station.posts && (station.posts.instagram || station.posts.threads || station.posts.xiaohongshu) && (
        <div className="food-posts">
          {(['instagram', 'threads', 'xiaohongshu'] as const).map(platform => station.posts[platform] && (
            <a key={platform} href={station.posts[platform]!} target="_blank" rel="noopener noreferrer">
              {platform === 'instagram' ? 'Instagram' : platform === 'threads' ? 'Threads' : <LocalizedText zh="小紅書" en="Xiaohongshu" />} ↗
            </a>
          ))}
        </div>
      )}
    </header>
    {comparisonRows.length > 0 && (
      <section className="food-comparison guide-section food-quick-index" aria-labelledby="food-comparison-heading">
        <h2 id="food-comparison-heading">
          <LocalizedText
            zh={`${station.shops.length} 家店怎麼選（快速對照表）`}
            en={`Quick Comparison (${station.shops.length} Spots)`}
          />
        </h2>
        <p className="food-table-hint guide-small" id="food-table-hint">
          <LocalizedText
            zh="左右滑動，快速對照招牌菜、參考價、出口步行與營業速覽。"
            en="Scroll horizontally to compare signature dishes, prices, metro exits, and hours."
          />
        </p>
        <div
          className="guide-table-scroll"
          role="region"
          aria-labelledby="food-comparison-caption"
          aria-describedby="food-table-hint"
          tabIndex={0}
        >
          <table className={shuanglian ? 'food-comparison-table food-comparison-table--wide' : 'food-comparison-table'}>
            <caption id="food-comparison-caption">
              <LocalizedText
                zh={`${guideStationName(station)}精選店家速查`}
                en={`${enStationName} Station Quick Directory`}
              />
            </caption>
            <colgroup>
              {(shuanglian
                ? ['17%', '17%', '13%', '19%', '18%', '16%']
                : ['20%', '22%', '14%', '20%', '24%']
              ).map((width, idx) => (
                <col key={comparisonHeaders[idx]} style={{ width }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {comparisonHeaders.map(label => (
                  <th key={label} scope="col">
                    <LocalizedText zh={label} en={COMPARISON_HEADERS_EN[label] ?? label} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map(({ name, anchor, cells }) => (
                <tr key={anchor}>
                  <th scope="row"><a href={`#${anchor}`}>{name}</a></th>
                  {cells.map((value, idx) => <td key={comparisonHeaders[idx + 1]}>{value}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="guide-small">
          <LocalizedText
            zh="外送與歷史菜單價格僅供參考，店內價格及假日營業時段以店家公告為準。"
            en="Delivery and historical menu prices are for reference only; verify in-store prices and holiday hours on site."
          />
        </p>
      </section>
    )}

    {shuanglian && (
      <section className="food-plan" aria-labelledby="food-plan-heading">
        <h2 id="food-plan-heading">平日和週末怎麼吃</h2>
        <ul>{shuanglianPlans.map(({ when, parts }) => (
          <li key={when}>
            <strong>{when}</strong>{' '}
            {parts.map(part => typeof part === 'string' ? part : <a key={part.anchor} href={`#${part.anchor}`}>{part.name}</a>)}
          </li>
        ))}</ul>
      </section>
    )}

    <div className="guide-grid food-shops">
      {station.shops.map((shop, index) => {
        const photo = shopPhoto(station, shop);
        const map = shopMapLink(station, shop);
        const rows = foodShopRows(shop, station.city);
        const tip = shuanglian && shop.key ? shuanglianTips[shop.key] : undefined;
        const hoursSplit = splitAuditField(shop.hours);
        const exitSplit = splitAuditField(shop.exit_walk);
        const hasHoursRecord = Boolean(hoursSplit.record);
        const hasExitRecord = Boolean(exitSplit.record);
        const records = rows.filter(([label]) =>
          label === '價格出處'
          || (label === '營業時間' && hasHoursRecord)
          || (label === '出口／步行' && hasExitRecord),
        );
        const shopSources = Array.isArray(shop.sources)
          ? shop.sources.filter((u): u is string => typeof u === 'string' && /^https?:\/\//.test(u))
          : [];
        const compactExit = compactExitWalk(shop.exit_walk);
        const cleanDish = sanitizeDishForDescription(shop.dish) || shop.dish?.trim();
        const matchedSocial = findSocialPlaceForMetroShop(station.city, {
          name: shop.name,
          address: shop.address,
        });

        return (
          <article
            className={photo ? 'guide-card' : 'guide-card nophoto'}
            id={shopAnchor(shop, index)}
            tabIndex={-1}
            key={shop.key ?? index}
          >
            {photo ? (
              <figure className="food-shop-photo">
                <img
                  src={photo}
                  alt={`${shop.name}：${shop.dish || guideStationName(station) + '美食'}`}
                  width={800}
                  height={600}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : undefined}
                />
                <figcaption>{shop.name}</figcaption>
              </figure>
            ) : (
              <div className="food-nophoto-header">
                <span className="food-shop-num">{String(index + 1).padStart(2, '0')}</span>
                {compactExit && <span className="food-exit-pill">{compactExit}</span>}
              </div>
            )}

            {shop.name && (
              <h2>
                <LocalizedText
                  zh={shop.name}
                  en={
                    matchedSocial?.localized_names?.en &&
                    matchedSocial.localized_names.en !== shop.name
                      ? `${matchedSocial.localized_names.en} (${shop.name})`
                      : shop.name
                  }
                />
              </h2>
            )}
            {!photo && cleanDish && (
              <p className="food-dish-highlight">
                <LocalizedText zh="招牌必點：" en="Signature: " />
                {matchedSocial?.unbiased_consensus?.must_order?.length ? (
                  <LocalizedText
                    zh={cleanDish}
                    en={matchedSocial.unbiased_consensus.must_order
                      .slice(0, 3)
                      .map(d => d.en)
                      .join(' · ')}
                  />
                ) : (
                  cleanDish
                )}
              </p>
            )}
            {tip && <><span className="food-tag">{tip.tag}</span><p className="food-shop-note">{tip.note}</p></>}

            <dl>
              {rows.filter(([label]) => label !== '價格出處').map(([label, value]) => {
                let displayLabel = label;
                let displayValue = value;
                if (label === '營業時間') {
                  if (hasHoursRecord) displayLabel = '營業速覽';
                  displayValue = hoursSplit.display || value;
                } else if (label === '出口／步行') {
                  displayValue = exitSplit.display || value;
                }
                return (
                  <div className="food-row" key={label}>
                    <dt>
                      <LocalizedText zh={displayLabel} en={ROW_LABELS_EN[displayLabel] ?? displayLabel} />
                    </dt>
                    <dd>{sourceText(displayValue)}</dd>
                  </div>
                );
              })}
            </dl>

            {shop.price && !shop.price.includes('外送') && /外送平台價格|外送表|非店內價/.test(shop.price_source ?? '') && (
              <p className="guide-small">
                <LocalizedText
                  zh="外送參考價，店內價格請以現場為準。"
                  en="Reference delivery price; verify in-store pricing on site."
                />
              </p>
            )}

            <div className="food-map-actions">
              <a
                className="food-search-link"
                href={shopSearchHref(station, shop)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`在 Google Maps 搜尋${shop.name}`}
              >
                Google Maps ↗
              </a>
              <a
                className="food-map-link"
                href={map.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`在${map.label}查看${shop.name}`}
              >
                {map.label} ↗
              </a>
            </div>

            {matchedSocial && (
              <UnbiasedConsensus
                savvyPlaceId={matchedSocial.savvy_place_id}
                regionJurisdiction={matchedSocial.region_jurisdiction}
                consensus={matchedSocial.unbiased_consensus}
                links={matchedSocial.links}
                compact
              />
            )}

            {(records.length > 0 || shopSources.length > 0 || tip?.source) && (
              <details className="food-sources">
                <summary>
                  <LocalizedText zh="資料來源與查核紀錄" en="Sources & verification" />
                </summary>
                {records.length > 0 && (
                  <dl>
                    {records.map(([label, value]) => (
                      <div className="food-row" key={label}>
                        <dt>
                          <LocalizedText zh={label} en={ROW_LABELS_EN[label] ?? label} />
                        </dt>
                        <dd>{sourceText(value)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {shopSources.length > 0 && (
                  <ul className="food-source-list">
                    {shopSources.map((url, srcIdx) => (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          <LocalizedText
                            zh={`公開參考來源 ${srcIdx + 1} ↗`}
                            en={`Public source ${srcIdx + 1} ↗`}
                          />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                {tip?.source && (
                  <p>
                    <a href={tip.source} target="_blank" rel="noopener noreferrer">
                      <LocalizedText zh="店家或商圈公告 ↗" en="Store / district notice ↗" />
                    </a>
                  </p>
                )}
              </details>
            )}
          </article>
        );
      })}
    </div>

    {isTouristHub(station) && (
      <BookingCta
        surface="metro"
        slug={slug}
        variant="pill"
        title={shanghai ? '上海這站周邊住宿、門票與上網' : '台北近期特展票券與順遊優惠'}
      />
    )}

    {faqs.length > 0 && (
      <section className="guide-section food-faq" id="faq" aria-labelledby="food-faq-heading">
        <h2 id="food-faq-heading">{guideStationName(station)}美食常見問題</h2>
        {faqs.map(({ question, answer }) => (
          <div className="food-faq-item" key={question}>
            <h3>{question}</h3>
            <p>{answer}</p>
          </div>
        ))}
      </section>
    )}
    <section className="food-plan" aria-labelledby="food-save-heading">
      <h2 id="food-save-heading">
        <LocalizedText
          zh={`一鍵把這 ${station.shops.length} 家店存進 Savvy 地圖`}
          en={`Save all ${station.shops.length} spots to your Savvy map`}
        />
      </h2>
      <p>
        <LocalizedText
          zh="在地圖確認分店後，從 iPhone 分享店家連結給 Savvy，或複製貼文進 App。核對地點再存成自己的地圖清單，下次搭捷運出站就找得到。"
          en="Share any restaurant post or link from your iPhone to Savvy, confirm the exact branch, and save it to your personal map so it's ready as soon as you step out of the station."
        />
      </p>
      <div className="food-map-actions">
        <a
          className="guide-button"
          href={TESTFLIGHT_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          <LocalizedText zh="免費下載 iOS TestFlight 試用 ↗" en="Try Savvy on iOS TestFlight (Free) ↗" />
        </a>
        <TestList city={station.city} guideSlug={station.slug} />
      </div>
      <div className="food-map-actions food-secondary-links">
        <LangHref className="food-search-link" href="/#app">
          <LocalizedText zh="了解 Savvy App 功能 →" en="Explore Savvy App features →" />
        </LangHref>
        <LangHref className="food-search-link" href="/explore">
          <LocalizedText zh="瀏覽無業配創作者地圖 →" en="Browse Ad-Free Creator Map →" />
        </LangHref>
        <a className="food-search-link" href="/zh-tw/guides/plan-from-saved-places">
          <LocalizedText zh="怎麼整理想去的清單 →" en="How to organize saved places →" />
        </a>
      </div>
    </section>

    {nearbyHubs.length > 0 && (
      <nav className="food-before-going guide-related food-nearby-hubs" aria-label="鄰近熱門美食站">
        <h2>
          <LocalizedText zh="鄰近熱門美食站" en="Nearby Food Hubs" />
        </h2>
        <p className="guide-small">
          <LocalizedText
            zh="想找更多餐廳選擇，這幾個鄰近一站的美食密度更高："
            en="Looking for more dining options? These adjacent hubs have even denser local picks:"
          />
        </p>
        <div className="food-related-links">
          {nearbyHubs.map(hub => (
            <LangHref key={hub.slug} href={`/metro/${hub.slug}`}>
              <LocalizedText
                zh={`${stationRelatedLabel(hub)} →`}
                en={`${stationNameEn(hub.slug, hub.name_en)} Food Guide →`}
              />
            </LangHref>
          ))}
        </div>
      </nav>
    )}

    {moreStations.length > 0 && (
      <nav className="food-before-going guide-related" aria-label="同線與轉乘站延伸推薦">
        <h2>
          <LocalizedText zh="同線與轉乘站還能去哪吃" en="More Stations on This Line" />
        </h2>
        <div className="food-related-links">
          {moreStations.map(other => (
            <LangHref key={other.slug} href={`/metro/${other.slug}`}>
              <LocalizedText
                zh={`${stationRelatedLabel(other)} →`}
                en={`${stationNameEn(other.slug, other.name_en)} Food Guide →`}
              />
            </LangHref>
          ))}
          <LangHref href={shanghai ? '/shanghai' : '/metro'}>
            <LocalizedText
              zh={shanghai ? '查看全部上海地鐵美食 →' : '查看全部台北捷運美食 →'}
              en={shanghai ? 'Browse all Shanghai Metro food guides →' : 'Browse all Taipei MRT food guides →'}
            />
          </LangHref>
        </div>
      </nav>
    )}

    {stationPosts.length > 0 && (
      <nav className="food-before-going guide-related" aria-label="相關城市貼文">
        <h2>
          <LocalizedText zh="相關美食貼文" en="Related City Posts" />
        </h2>
        <div className="food-related-links">
          {stationPosts.map(post => <a key={post.slug} href={postPath(post)}>{post.title} →</a>)}
          <a href="/zh-tw/posts">
            <LocalizedText zh="看全部城市貼文 →" en="View all city posts →" />
          </a>
        </div>
      </nav>
    )}

    <details className="food-before-going food-sources">
      <summary>
        <LocalizedText zh="出發前確認" en="Before you go" />
      </summary>
      <p>
        <LocalizedText
          zh="標示外送價的品項不等於店內價，舊菜單或食記價格也不代表今天售價。「查詢」日期是讀取公開頁的時間，並非店家更新日期；暫停供應、堂食與窗口限制請看各店說明。"
          en="Delivery and archival menu prices may differ from current dine-in pricing. Check each shop's latest hours, holiday closures, and dine-in rules before heading out."
        />
      </p>
      <p>
        <LocalizedText
          zh="地圖連結依店名與地址搜尋；步行時間與距離採來源估計，有些路線從其他鄰近車站起算。選定分店後，再確認當日營業時間、路線與是否需要預約。"
          en="Map links search by store name and address; walking times are estimates from source notes. Confirm same-day hours, routes, and reservation requirements once you pick a branch."
        />
      </p>
    </details>
  </main>;
}

function sourceText(value: string) {
  return value.split(/(https?:\/\/[^\s]+)/).map((part, index) => {
    if (!/^https?:\/\//.test(part)) return part;
    const url = part.replace(/[。，；、）]+$/u, '');
    return <span key={index}><a href={url} target="_blank" rel="noopener noreferrer">查看來源 ↗</a>{part.slice(url.length)}</span>;
  });
}
