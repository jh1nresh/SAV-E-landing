import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getFoodStations, getShanghaiFoodStations, type FoodStation } from '../../../lib/metro';
import { FOOD_DISCLAIMER, FOOD_DISCLAIMER_BY_LANG, FOOD_DISCLAIMER_EN, foodShopRows } from '../../../lib/metro-logic.mjs';
import {
  relatedStations,
  shuanglianComparison,
  shuanglianComparisonHeaders,
  shuanglianPlans,
  shuanglianTips,
  stationComparison,
  stationComparisonHeaders,
  stationEditorial,
  stationExitGuide,
  stationFaq,
  stationIntroEn,
  stationLineBadges,
  stationPrevNextByLine,
  stationRelatedLabel,
} from '../../../lib/metro-editorial';
import { guideMetadata } from '../../zh-tw/guides/content';
import { STATION_POST_REDIRECTS, postPath, threadPosts, type ThreadPost } from '../../zh-tw/posts/content';
import { getFeaturedTravelGuideForStation, travelPath, type TravelPlace } from '../../zh-tw/travel/content';
import { LangHref } from '../../LangHref';
import { DocumentTitleSync, LocalizedText } from '../../SiteChrome';
import TestList from '../../TestList';
import { getAppCtaCopy } from '../../../lib/release-state.mjs';
import { APP_STORE_URL } from '../../site';
import { SITE_ORIGIN } from '../../../lib/site-content';
import type { ExitGroup } from '../../../lib/metro-guide';
import {
  compactExitWalk,
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  groupShopsByExit,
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
import { toZhHans } from '../../../lib/zh-convert.mjs';
import SaveMapCta from '../../components/SaveMapCta';
import BookingCta from '../../components/BookingCta';
import EmailCaptureBar from '../../components/EmailCaptureBar';
import ShanghaiPlanningHub from '../../components/ShanghaiPlanningHub';
import UnbiasedConsensus from '../../components/UnbiasedConsensus';
import DirectAnswerBlock from '../../components/DirectAnswerBlock';
import { getDirectAnswer } from '../../../lib/seo-direct-answers';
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

function buildMetroSeoTitle(station: FoodStation): string {
  const base = guideTitle(station);
  const { label: exitSummary } = extractStationExits(station, 2);
  if (!exitSummary || base.includes('出口') || base.includes('號口')) return base;
  const stationLabel = guideStationName(station);
  return `${stationLabel}美食推薦｜${exitSummary}步行必吃 ${station.shops.length} 家｜Savvy`;
}

function withEditorialPersonAuthor(schema: Record<string, unknown>, origin: string) {
  const graph = Array.isArray(schema['@graph']) ? schema['@graph'] : [];
  const personAuthor = {
    '@type': 'Person',
    '@id': `${origin}/about#editor-jhin`,
    name: 'Jhin（Savvy 編輯部）',
    url: `${origin}/about#editor-jhin`,
    sameAs: [
      'https://www.threads.com/@savvysave_',
      'https://github.com/jh1nresh/SAV-E-landing',
    ],
  };
  return {
    ...schema,
    '@graph': graph.map((node: Record<string, unknown>) =>
      node && node['@type'] === 'Article'
        ? { ...node, author: personAuthor }
        : node,
    ),
  };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const station = stationBySlug.get(slug);
  if (!station) notFound();
  const title = buildMetroSeoTitle(station);
  const description = guideDescription(station);
  const metadata = guideMetadata(title, description, `/metro/${station.slug}`, `/en/metro/${station.slug}`);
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
  const livePosts = threadPosts.filter(post => !Object.hasOwn(STATION_POST_REDIRECTS, post.slug));
  const code = station.posts?.threads?.match(threadPostCodePattern)?.[1];
  const slugPrefix = station.city === 'shanghai' ? `${station.slug}-` : `taipei-${station.slug}-`;
  const direct = livePosts.filter(post => (code && post.code === code) || post.slug.startsWith(slugPrefix));
  if (direct.length > 0) return direct;
  const cityLabel = guideCityName(station);
  return livePosts
    .filter(post => post.city === cityLabel && !post.slug.endsWith('-food-guide'))
    .slice(0, 2);
}

type Label5 = { zhHans: string; en: string; ja: string; ko: string };

const ROW_LABELS_5: Record<string, Label5> = {
  推薦菜: { zhHans: '推荐菜', en: 'Signature dish', ja: '看板メニュー', ko: '대표 메뉴' },
  價格: { zhHans: '价格', en: 'Price', ja: '目安価格', ko: '가격' },
  '價格（人民幣）': { zhHans: '价格（人民币）', en: 'Price (CNY)', ja: '価格（人民元）', ko: '가격 (위안)' },
  價格出處: { zhHans: '价格出处', en: 'Price source', ja: '価格出典', ko: '가격 출처' },
  地址: { zhHans: '地址', en: 'Address', ja: '住所', ko: '주소' },
  '出口／步行': { zhHans: '出口／步行', en: 'Exit & walk', ja: '最寄り出口・徒歩', ko: '출구 · 도보' },
  營業時間: { zhHans: '营业时间', en: 'Hours', ja: '営業時間', ko: '영업시간' },
  營業速覽: { zhHans: '营业速览', en: 'Hours', ja: '営業時間', ko: '영업시간' },
};

const COMPARISON_HEADERS_5: Record<string, Label5> = {
  店家: { zhHans: '店家', en: 'Spot', ja: '店舗', ko: '매장' },
  招牌必點: { zhHans: '招牌必点', en: 'Signature dish', ja: '看板メニュー', ko: '대표 메뉴' },
  推薦菜: { zhHans: '推荐菜', en: 'Signature dish', ja: '看板メニュー', ko: '대표 메뉴' },
  時段: { zhHans: '时段', en: 'Best time', ja: 'おすすめ時間帯', ko: '추천 시간대' },
  參考價: { zhHans: '参考价', en: 'Price', ja: '目安価格', ko: '참고 가격' },
  週末: { zhHans: '周末', en: 'Weekend', ja: '週末営業', ko: '주말 영업' },
  出口步行: { zhHans: '出口步行', en: 'Exit & walk', ja: '出口・徒歩', ko: '출구 · 도보' },
  '出口／步行': { zhHans: '出口／步行', en: 'Exit & walk', ja: '出口・徒歩', ko: '출구 · 도보' },
  營業速覽: { zhHans: '营业速览', en: 'Hours', ja: '営業時間', ko: '영업시간' },
};

function normalizeShopMatchKey(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u3000\-－—–・·（）()【】「」『』.,、/\\|:：]/g, '');
}

function extractShopBaseKey(name: string): string {
  const stripped = name
    .normalize('NFKC')
    .trim()
    .replace(/[（(][^）)]*[）)]\s*$/, '')
    .replace(/\s*[-－—–]\s*[^\s]+(?:總店|本店|創始店|旗艦店|分店|門市|店)\s*$/, '')
    .replace(/\s+[^\s]+(?:總店|本店|創始店|旗艦店|分店|門市|店)\s*$/, '');
  return normalizeShopMatchKey(stripped || name);
}

function buildFeaturedShopKeySet(places: readonly TravelPlace[]): Set<string> {
  const keys = new Set<string>();
  for (const place of places) {
    for (const candidate of [place.name, place.localName]) {
      if (!candidate) continue;
      const full = normalizeShopMatchKey(candidate);
      const base = extractShopBaseKey(candidate);
      if (full) keys.add(full);
      if (base.length >= 2) keys.add(base);
    }
  }
  return keys;
}

function isClassicShopInFeatured(shopName: string | null | undefined, featuredKeys: Set<string>): boolean {
  if (!shopName || featuredKeys.size === 0) return false;
  const full = normalizeShopMatchKey(shopName);
  if (full && featuredKeys.has(full)) return true;
  const base = extractShopBaseKey(shopName);
  return base.length >= 2 && featuredKeys.has(base);
}

function formatFeaturedAddressSnippet(place: TravelPlace): string {
  const raw = (place.formattedAddress ?? place.localAddress ?? '').trim();
  if (!raw) return '';
  return raw.replace(/^\d{3,6}\s*(?:台灣|臺灣)\s*/, '').trim();
}

function extractCompactDishCue(rawDish: string | null | undefined, shopName: string): string {
  const token = rawDish?.split(/[、,，／/·・|｜;；\n（(]+/)[0]?.replace(/^(?:必點|招牌|推薦)[:：\s]*/, '').trim();
  if (!token || token.length < 2 || token.length > 8 || shopName.includes(token) || token.includes(shopName)) return '';
  return token;
}

function buildMetroPlaceAnchorCopy(
  shopName: string | null | undefined,
  matchedSocial: NonNullable<ReturnType<typeof findSocialPlaceForMetroShop>>,
  rawDish?: string | null,
  includeDishCue = false,
) {
  const zhName = (shopName?.trim() || matchedSocial.canonical_name).trim();
  const enName = (matchedSocial.localized_names?.en?.trim() || zhName).trim();
  const dishCue = includeDishCue && zhName.length <= 10
    ? extractCompactDishCue(rawDish || matchedSocial.unbiased_consensus?.must_order?.[0]?.local, zhName)
    : '';
  const zhPrefix = dishCue ? `${zhName}（${dishCue}）` : zhName;
  return {
    zh: `${zhPrefix}菜單與必點評價 →`, zhHans: `${toZhHans(zhPrefix)}菜单与必点评价 →`,
    en: `${enName} menu & reviews →`, ja: `${zhName}のメニュー・口コミ評判 →`, ko: `${enName} 메뉴 및 후기 →`,
  };
}

const METRO_HERO_CTA: Readonly<Record<string, { ideaId: string; hint: string; intent: string }>> = {
  ximen: {
    ideaId: 'gsc2612_ximen',
    hint: '6 號出口步行 2–5 分鐘，存進地圖現場照著走。',
    intent: '收藏西門站這 5 家',
  },
  xiangshan: {
    ideaId: 'gsc2612_xiangshan',
    hint: '出 2 號出口或走完象山步道，直接開地圖看公休與路線。',
    intent: '收藏象山站這 5 家',
  },
};

export default async function StationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const station = stationBySlug.get(slug);
  if (!station) notFound();

  const featuredGuide = getFeaturedTravelGuideForStation(station.slug);
  const featuredPlaces = featuredGuide?.places ?? [];
  const featuredShopKeys = buildFeaturedShopKeySet(featuredPlaces);

  const shanghai = station.city === 'shanghai';
  const shuanglian = station.slug === 'shuanglian';
  const lineBadges = stationLineBadges(station);
  const editorial = stationEditorial(station);
  const exitGuide = stationExitGuide(station);
  const exitGroups: ExitGroup[] = groupShopsByExit(station);
  const moreStations = relatedStations(station, stations, 6);
  const lineNeighbors = stationPrevNextByLine(station, stations);
  const nearbyHubs = (station.nearby_hubs ?? [])
    .map(hubSlug => stationBySlug.get(hubSlug))
    .filter((hub): hub is FoodStation => Boolean(hub && hub.slug !== station.slug));
  const stationPosts = relatedStationPosts(station);
  const faqs = stationFaq(station);
  const directAnswer = getDirectAnswer('metro', station.slug, 'zh-Hant');
  const schemaFaqs =
    directAnswer && faqs.length > 0 && !faqs.some(item => item.question === directAnswer.heading)
      ? [{ question: directAnswer.heading, answer: directAnswer.answer }, ...faqs]
      : faqs;
  const { label: exitSummary } = extractStationExits(station, 3);
  const exitSummaryEn = formatExitsEn(exitSummary);
  const { rangeLabel: priceSummary } = extractPriceRange(station);
  const priceSummaryEn = formatPriceEn(priceSummary);
  const comparisonHeaders = shuanglian ? shuanglianComparisonHeaders : stationComparisonHeaders;
  const comparisonRows = shuanglian ? shuanglianComparison(station) : stationComparison(station);
  const tagline = station.tagline?.trim();
  const zhStationName = guideStationName(station);
  const enStationName = stationNameEn(station.slug, station.name_en);
  const enCityName = shanghai ? 'Shanghai' : 'Taipei';
  const jaCityName = shanghai ? '上海' : '台北';
  const koCityName = shanghai ? '상하이' : '타이베이';
  const enHeading = guideHeadingEn(station);
  const jaHeading = `${zhStationName.replace(/站$/, '')}駅グルメガイド`;
  const koHeading = `${enStationName}역 맛집 가이드`;
  const enPageTitle = `${enHeading} (${station.shops.length} Local Spots) | Savvy`;
  const jaPageTitle = `${jaHeading}（${station.shops.length}選）｜Savvy`;
  const koPageTitle = `${koHeading} (${station.shops.length}곳) | Savvy`;
  const enIntro =
    stationIntroEn(station) ||
    `Curated local eats near ${enStationName} Station (${station.shops.length} spots)${exitSummaryEn ? ` around ${exitSummaryEn}` : ''}${priceSummaryEn ? `, ${priceSummaryEn}` : ''}.`;

  const renderShopCard = (shop: FoodStation['shops'][number], index: number) => {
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
    const inFeaturedThreads = isClassicShopInFeatured(shop.name, featuredShopKeys);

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
        {inFeaturedThreads && (
          <p className="metro-threads-overlap-badge">
            <LocalizedText
              zh="同步收錄於最新 Threads 實拍"
              zhHans="同步收录于最新 Threads 实拍"
              en="Also in latest Threads photo picks"
              ja="最新 Threads 実写ピックアップ掲載"
              ko="최신 Threads 실사 픽에도 수록"
            />
          </p>
        )}
        {!photo && cleanDish && (
          <p className="food-dish-highlight">
            <LocalizedText zh="招牌必點：" zhHans="招牌必点：" en="Signature: " ja="看板メニュー：" ko="대표 메뉴: " />
            {matchedSocial?.unbiased_consensus?.must_order?.length ? (
              <LocalizedText
                zh={cleanDish}
                zhHans={cleanDish}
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
            const mapped = ROW_LABELS_5[displayLabel];
            return (
              <div className="food-row" key={label}>
                <dt>
                  <LocalizedText
                    zh={displayLabel}
                    zhHans={mapped?.zhHans ?? displayLabel}
                    en={mapped?.en ?? displayLabel}
                    ja={mapped?.ja ?? mapped?.en ?? displayLabel}
                    ko={mapped?.ko ?? mapped?.en ?? displayLabel}
                  />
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
              zhHans="外卖参考价，店内价格请以现场为准。"
              en="Reference delivery price; verify in-store pricing on site."
              ja="デリバリー参考価格です。店内価格は現地でご確認ください。"
              ko="배달 참고 가격이며 매장 가격은 현장에서 확인해 주세요."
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
          {matchedSocial?.savvy_place_id && (
            <a
              className="food-search-link"
              href={`/place/${matchedSocial.savvy_place_id}`}
            >
              <LocalizedText
                {...buildMetroPlaceAnchorCopy(shop.name, matchedSocial, cleanDish, true)}
              />
            </a>
          )}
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
              <LocalizedText
                zh="資料來源與查核紀錄"
                zhHans="资料来源与核查记录"
                en="Sources & verification"
                ja="出典・確認記録"
                ko="출처 및 확인 기록"
              />
            </summary>
            {records.length > 0 && (
              <dl>
                {records.map(([label, value]) => {
                  const mapped = ROW_LABELS_5[label];
                  return (
                    <div className="food-row" key={label}>
                      <dt>
                        <LocalizedText
                          zh={label}
                          zhHans={mapped?.zhHans ?? label}
                          en={mapped?.en ?? label}
                          ja={mapped?.ja ?? mapped?.en ?? label}
                          ko={mapped?.ko ?? mapped?.en ?? label}
                        />
                      </dt>
                      <dd>{sourceText(value)}</dd>
                    </div>
                  );
                })}
              </dl>
            )}
            {shopSources.length > 0 && (
              <ul className="food-source-list">
                {shopSources.map((url, srcIdx) => (
                  <li key={url}>
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      <LocalizedText
                        zh={`公開參考來源 ${srcIdx + 1} ↗`}
                        zhHans={`公开参考来源 ${srcIdx + 1} ↗`}
                        en={`Public source ${srcIdx + 1} ↗`}
                        ja={`公開参考ソース ${srcIdx + 1} ↗`}
                        ko={`공개 참고 출처 ${srcIdx + 1} ↗`}
                      />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {tip?.source && (
              <p>
                <a href={tip.source} target="_blank" rel="noopener noreferrer">
                  <LocalizedText
                    zh="店家或商圈公告 ↗"
                    zhHans="店家或商圈公告 ↗"
                    en="Store / district notice ↗"
                    ja="店舗・エリア公式案内 ↗"
                    ko="매장·상권 공지 ↗"
                  />
                </a>
              </p>
            )}
          </details>
        )}
      </article>
    );
  };

  const featured = station.shops.find(shop => shopPhoto(station, shop));
  const featuredPhoto = featured && shopPhoto(station, featured);
  return <main className="guide-shell metro-food detail-station">
    <DocumentTitleSync
      zh={guideTitle(station)}
      zhHans={guideTitle(station)}
      en={enPageTitle}
      ja={jaPageTitle}
      ko={koPageTitle}
    />
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: safeJsonLd(
          withEditorialPersonAuthor(
            guideStructuredData(station, SITE_ORIGIN, schemaFaqs) as Record<string, unknown>,
            SITE_ORIGIN,
          ),
        ),
      }}
    />
    <nav className="food-breadcrumbs" aria-label="目前位置">
      <LangHref href="/">Savvy</LangHref>
      <span aria-hidden="true">／</span>
      <LangHref href={shanghai ? '/shanghai' : '/metro'}>
        <LocalizedText
          zh={shanghai ? '上海地鐵美食攻略' : '台北捷運美食攻略'}
          zhHans={shanghai ? '上海地铁美食攻略' : '台北捷运美食攻略'}
          en={shanghai ? 'Shanghai Metro Food Guide' : 'Taipei MRT Food Guide'}
          ja={shanghai ? '上海地下鉄グルメガイド' : '台北MRTグルメガイド'}
          ko={shanghai ? '상하이 지하철 맛집 가이드' : '타이베이 MRT 맛집 가이드'}
        />
      </LangHref>
      <span aria-hidden="true">／</span>
      <span aria-current="page">
        <LocalizedText zh={guideHeading(station)} zhHans={guideHeading(station)} en={enHeading} ja={jaHeading} ko={koHeading} />
      </span>
      <span aria-hidden="true">·</span>
      <a href={`/en/metro/${station.slug}`} hrefLang="en" lang="en">English</a>
    </nav>

    <header className="guide-header">
      <div className="detail-intro">
      <div className="food-eyebrow-row">
        <span className="guide-eyebrow">
          <LocalizedText zh={guideCityName(station)} zhHans={guideCityName(station)} en={enCityName} ja={jaCityName} ko={koCityName} />
        </span>
        {lineBadges.map(badge => (
          <span
            key={badge.code}
            className="metro-line-badge"
            style={{ backgroundColor: badge.color, color: badge.textColor }}
          >
            <LocalizedText zh={badge.shortName} zhHans={badge.shortName} en={badge.shortNameEn} ja={badge.shortNameEn} ko={badge.shortNameEn} />
          </span>
        ))}
        <span className="guide-eyebrow">
          <LocalizedText
            zh={shanghai ? '價格以人民幣標示' : '價格以新台幣標示'}
            zhHans={shanghai ? '价格以人民币标示' : '价格以新台币标示'}
            en={shanghai ? 'Prices in CNY' : 'Prices in TWD'}
            ja={shanghai ? '価格は人民元表示' : '価格は台湾ドル表示'}
            ko={shanghai ? '가격 단위: 위안(CNY)' : '가격 단위: 대만달러(TWD)'}
          />
        </span>
      </div>
      <h1 className="guide-title">
        <LocalizedText headline zh={guideHeading(station)} zhHans={guideHeading(station)} en={enHeading} ja={jaHeading} ko={koHeading} />
      </h1>
      {tagline ? (
        <p className="food-tagline">
          <LocalizedText zh={tagline} zhHans={tagline} en={enIntro} ja={enIntro} ko={enIntro} />
        </p>
      ) : null}
      {editorial.intro && !tagline && (
        <p className="guide-lead food-intro">
          <LocalizedText zh={editorial.intro} zhHans={editorial.intro} en={enIntro} />
        </p>
      )}
      {Object.hasOwn(METRO_HERO_CTA, slug) && (
        <SaveMapCta
          hint={METRO_HERO_CTA[slug].hint}
          intent={METRO_HERO_CTA[slug].intent}
          ideaId={METRO_HERO_CTA[slug].ideaId}
        />
      )}
      </div>
      {slug === "ximen" ? (
        <figure className="detail-cover station-scene">
          <img src="/assets/venues/ay-chung-ximen.webp" alt="西門町阿宗麵線店面" width="960" height="720" />
          <figcaption>阿宗麵線 · 峨眉街<span>6 號出口步行 2–3 分鐘</span></figcaption>
        </figure>
      ) : featuredPhoto && <figure className="detail-cover">
        <img src={featuredPhoto} alt={featured?.dish || featured?.name || ""} width="800" height="600" />
        <figcaption>{featured?.name} · <LocalizedText zh="料理示意圖" zhHans="料理示意图" en="Illustration" ja="イメージ" ko="예시 이미지" /></figcaption>
      </figure>}
    </header>
    {directAnswer && <DirectAnswerBlock entry={directAnswer} />}
    {comparisonRows.length > 0 && (
      <section className={`food-comparison guide-section food-quick-index${shuanglian ? "" : " station-directory"}`} aria-labelledby="food-comparison-heading">
        <h2 id="food-comparison-heading">
          <LocalizedText
            zh={`${station.shops.length} 家店怎麼選（快速對照表）`}
            zhHans={`${station.shops.length} 家店怎么选（快速对照表）`}
            en={`Quick Comparison (${station.shops.length} Spots)`}
            ja={`クイック比較（${station.shops.length}軒）`}
            ko={`한눈에 비교 (${station.shops.length}곳)`}
          />
        </h2>
        <p className="food-table-hint guide-small" id="food-table-hint">
          <LocalizedText
            zh="左右滑動，快速對照招牌菜、參考價、出口步行與營業速覽。"
            zhHans="左右滑动，快速对照招牌菜、参考价、出口步行与营业速览。"
            en="Scroll horizontally to compare signature dishes, prices, metro exits, and hours."
            ja="横にスクロールして看板メニュー・価格・出口からの徒歩・営業時間を比較できます。"
            ko="가로로 스크롤해 대표 메뉴, 가격, 출구 도보 거리, 영업시간을 비교하세요."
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
                zhHans={`${guideStationName(station)}精选店家速查`}
                en={`${enStationName} Station Quick Directory`}
                ja={`${zhStationName.replace(/站$/, '')}駅 クイック一覧`}
                ko={`${enStationName}역 추천 매장 목록`}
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
                {comparisonHeaders.map(label => {
                  const mapped = COMPARISON_HEADERS_5[label];
                  return (
                    <th key={label} scope="col">
                      <LocalizedText
                        zh={label}
                        zhHans={mapped?.zhHans ?? label}
                        en={mapped?.en ?? label}
                        ja={mapped?.ja ?? mapped?.en ?? label}
                        ko={mapped?.ko ?? mapped?.en ?? label}
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map(({ name, anchor, cells }, index) => {
                const photo = !shuanglian && shopPhoto(station, station.shops[index]);
                return (
                  <tr key={anchor}>
                    <th scope="row">
                      <a href={`#${anchor}`}>
                        {photo && <img src={photo} width="54" height="54" loading="lazy" alt="" />}
                        {name}
                      </a>
                    </th>
                    {cells.map((value, idx) => <td key={comparisonHeaders[idx + 1]}>{value}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="guide-small">
          <LocalizedText
            zh="外送與歷史菜單價格僅供參考，店內價格及假日營業時段以店家公告為準。"
            zhHans="外卖与历史菜单价格仅供参考，店内价格及节假日营业时段以店家公告为准。"
            en="Delivery and historical menu prices are for reference only; verify in-store prices and holiday hours on site."
            ja="デリバリー価格や過去メニューの価格は目安です。店内価格や祝日の営業時間は現地でご確認ください。"
            ko="배달 및 과거 메뉴 가격은 참고용입니다. 매장 가격과 공휴일 영업시간은 현장에서 확인해 주세요."
          />
        </p>
      </section>
    )}
    {featuredGuide && featuredPlaces.length > 0 && (
      <section className="metro-threads-featured" aria-labelledby="metro-threads-featured-heading">
        <div className="metro-threads-featured-header">
          <div className="metro-threads-featured-copy">
            <span className="metro-threads-featured-eyebrow">
              <LocalizedText
                zh={`最新 Threads 實拍精選 · ${featuredGuide.date}`}
                zhHans={`最新 Threads 实拍精选 · ${featuredGuide.date}`}
                en={`Latest Threads Real-Photo Picks · ${featuredGuide.date}`}
                ja={`最新 Threads 実写ピックアップ · ${featuredGuide.date}`}
                ko={`최신 Threads 실사 픽 · ${featuredGuide.date}`}
              />
            </span>
            <h2 id="metro-threads-featured-heading">{featuredGuide.title}</h2>
            <p className="guide-small metro-threads-featured-sub">
              <LocalizedText
                zh={`最新實拍名單共 ${featuredPlaces.length} 家，與上方本站經典總覽分開整理，點進完整攻略看全部實拍圖卡與避坑提醒。`}
                zhHans={`最新实拍名单共 ${featuredPlaces.length} 家，与上方本站经典总览分开整理，点进完整攻略看全部实拍图卡与避坑提醒。`}
                en={`${featuredPlaces.length} fresh real-photo picks curated on Threads, separate from the classic station directory above.`}
                ja={`Threads で紹介した最新の実写 ${featuredPlaces.length} 軒です。上の定番駅ガイドとは別にまとめています。`}
                ko={`Threads 최신 실사 추천 ${featuredPlaces.length}곳입니다. 위 기본 역 가이드와 구분해 정리했습니다.`}
              />
            </p>
          </div>
          <a className="metro-threads-featured-cta" href={travelPath(featuredGuide.slug)}>
            <LocalizedText
              zh="看完整實拍攻略 →"
              zhHans="看完整实拍攻略 →"
              en="View full photo guide →"
              ja="実写ガイド全文を見る →"
              ko="실사 가이드 전체 보기 →"
            />
          </a>
        </div>
        <div className="metro-threads-featured-grid">
          {featuredPlaces.map((place, idx) => {
            const thumb =
              place.photoSrc ??
              featuredGuide.images?.[idx + 1]?.src ??
              featuredGuide.images?.[0]?.src;
            const addrSnippet = formatFeaturedAddressSnippet(place);
            return (
              <a
                key={`${place.name}-${idx}`}
                className="metro-threads-featured-card"
                href={`${travelPath(featuredGuide.slug)}#places`}
              >
                {thumb && (
                  <div className="metro-threads-featured-thumb">
                    <img
                      src={thumb}
                      alt={place.name}
                      width={108}
                      height={135}
                      loading={idx < 6 ? 'eager' : 'lazy'}
                      decoding="async"
                    />
                  </div>
                )}
                <div className="metro-threads-featured-body">
                  <span className="metro-threads-featured-num">{String(idx + 1).padStart(2, '0')}</span>
                  <strong className="metro-threads-featured-name">{place.name}</strong>
                  {addrSnippet && <span className="metro-threads-featured-addr">{addrSnippet}</span>}
                </div>
              </a>
            );
          })}
        </div>
      </section>
    )}

    <aside className="station-notes">
      {tagline && editorial.intro && editorial.intro !== tagline && (
        <p className="guide-lead food-intro">
          <LocalizedText zh={editorial.intro} zhHans={editorial.intro} en="" />
        </p>
      )}
      <div className="food-meta-chips" aria-label="本站重點速覽">
        <span className="food-meta-chip">
          <LocalizedText
            zh={`收錄 ${station.shops.length} 家店`}
            zhHans={`收录 ${station.shops.length} 家店`}
            en={`${station.shops.length} curated ${station.shops.length === 1 ? 'spot' : 'spots'}`}
            ja={`厳選 ${station.shops.length}軒`}
            ko={`엄선 ${station.shops.length}곳`}
          />
        </span>
        {exitSummary && (
          <span className="food-meta-chip">
            <LocalizedText
              zh={`主要出口：${exitSummary}`}
              zhHans={`主要出口：${exitSummary}`}
              en={`Main exits: ${exitSummaryEn}`}
              ja={`主な出口：${exitSummaryEn}`}
              ko={`주요 출구: ${exitSummaryEn}`}
            />
          </span>
        )}
        {priceSummary && (
          <span className="food-meta-chip">
            <LocalizedText
              zh={`參考價位：${priceSummary}`}
              zhHans={`参考价位：${priceSummary}`}
              en={`Prices: ${priceSummaryEn}`}
              ja={`目安価格：${priceSummaryEn}`}
              ko={`참고 가격: ${priceSummaryEn}`}
            />
          </span>
        )}
      </div>
      <p className="guide-small">
        <LocalizedText zh="實測整理：" zhHans="实测整理：" en="Curated by " ja="編集：" ko="검수: " />
        <a href="/about#editor-jhin">Jhin（Savvy 編輯部）</a>
        <LocalizedText zh=" · 原始筆記 " zhHans=" · 原始笔记 " en=" · Original notes " ja=" · 元ノート " ko=" · 원본 기록 " />
        <time dateTime={station.date}>{station.date}</time>
        <LocalizedText zh=" · 頁面更新 " zhHans=" · 页面更新 " en=" · Updated " ja=" · 更新 " ko=" · 업데이트 " />
        <time dateTime={guideUpdatedAt(station)}>{guideUpdatedAt(station)}</time>
      </p>
      <p className="guide-small">
        <LocalizedText
          zh={FOOD_DISCLAIMER}
          zhHans={FOOD_DISCLAIMER_BY_LANG['zh-Hans']}
          en={FOOD_DISCLAIMER_EN}
          ja={FOOD_DISCLAIMER_BY_LANG.ja}
          ko={FOOD_DISCLAIMER_BY_LANG.ko}
        />
      </p>
      {station.posts && (station.posts.instagram || station.posts.threads || station.posts.xiaohongshu) && (
        <div className="food-posts">
          {(['instagram', 'threads', 'xiaohongshu'] as const).map(platform => station.posts[platform] && (
            <a key={platform} href={station.posts[platform]!} target="_blank" rel="noopener noreferrer">
              {platform === 'instagram' ? 'Instagram' : platform === 'threads' ? 'Threads' : <LocalizedText zh="小紅書" zhHans="小红书" en="Xiaohongshu" ja="小紅書" ko="샤오홍슈" />} ↗
            </a>
          ))}
        </div>
      )}
    </aside>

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

    {(exitSummary || exitGroups.length > 0) && (
      <section className="food-plan food-exit-guide" aria-labelledby="food-exit-walk-heading">
        <h2 id="food-exit-walk-heading">
          <LocalizedText
            zh={exitGuide?.headingZh ?? `${zhStationName}出口步行速覽（${exitSummary || '站周邊'}）`}
            zhHans={exitGuide?.headingZh ?? `${zhStationName}出口步行速览（${exitSummary || '站周边'}）`}
            en={exitGuide?.headingEn ?? `${enStationName} Exit-Walk Quick Guide${exitSummaryEn ? ` (${exitSummaryEn})` : ''}`}
            ja={`${zhStationName.replace(/站$/, '')}駅 出口・徒歩ガイド${exitSummaryEn ? `（${exitSummaryEn}）` : ''}`}
            ko={`${enStationName}역 출구별 도보 안내${exitSummaryEn ? ` (${exitSummaryEn})` : ''}`}
          />
        </h2>
        {exitGuide?.leadZh && <p className="food-exit-lead">{exitGuide.leadZh}</p>}
        <div className={exitGuide ? 'food-exit-groups' : 'food-exit-groups food-exit-groups--compact'}>
          {exitGroups.map(group => {
            const exitNote = exitGuide?.exitNotes?.[group.id];
            return (
              <div className="food-exit-group" id={group.id} key={group.id}>
                <div className="food-exit-group-head">
                  <h3 className="food-exit-group-title">
                    <LocalizedText
                      zh={group.label}
                      zhHans={group.label}
                      en={group.labelEn}
                      ja={group.labelEn}
                      ko={group.labelEn}
                    />
                  </h3>
                  <div className="food-exit-group-meta">
                    {group.walkSummary && <span className="food-exit-badge">{group.walkSummary}</span>}
                    <span className="food-exit-badge">
                      <LocalizedText
                        zh={`${group.shops.length} 家`}
                        zhHans={`${group.shops.length} 家`}
                        en={`${group.shops.length} ${group.shops.length === 1 ? 'spot' : 'spots'}`}
                        ja={`${group.shops.length}軒`}
                        ko={`${group.shops.length}곳`}
                      />
                    </span>
                  </div>
                </div>
                {exitNote && <p className="food-exit-group-note">{exitNote}</p>}
                <ul className="food-exit-shop-list">
                  {group.shops.map(item => {
                    const matchedSocial = findSocialPlaceForMetroShop(station.city, {
                      name: item.shop.name,
                      address: item.shop.address,
                    });
                    return (
                      <li key={item.anchor}>
                        <div className="food-exit-shop-main">
                          <a href={`#${item.anchor}`}><strong>{item.name}</strong></a>
                          {item.exitWalk && <span className="food-exit-shop-walk">{item.exitWalk}</span>}
                          {exitGuide && item.dish && <span className="food-exit-shop-dish">必點：{item.dish}</span>}
                          {item.price && <span className="food-exit-shop-price">{item.price}</span>}
                          {matchedSocial?.savvy_place_id && (
                            <a
                              className="food-exit-place-link"
                              href={`/place/${matchedSocial.savvy_place_id}`}
                            >
                              <LocalizedText
                                {...buildMetroPlaceAnchorCopy(item.name, matchedSocial, item.dish, false)}
                              />
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    )}

    <div className="guide-grid food-shops">
      {station.shops.slice(0, 2).map((shop, index) => renderShopCard(shop, index))}
    </div>

    <BookingCta
      surface="metro"
      slug={slug}
      variant="pill"
      showReassurance={slug !== 'ximen'}
      title={
        slug === 'ximen'
          ? '逛西門町前，先找行李寄放點'
          : slug === 'fuzhong'
            ? '板橋黃石市場吃完逛完，走到腳痠可以去哪？'
            : slug === 'banqiao' || slug === 'xinpu'
              ? '板橋吃完美食順路鬆一下：周邊高評價足湯按摩'
              : slug === 'beitou' || slug === 'xinbeitou'
                ? '吃完北投市場，順路去泡白磺泉雙人湯屋'
                : shanghai
                  ? '上海這站周邊住宿、門票與上網'
                  : '台北溫泉、樂園、近郊一日遊與住宿優惠'
      }
    />

    {station.shops.length > 2 && (
      <div className="guide-grid food-shops">
        {station.shops.slice(2).map((shop, offset) => renderShopCard(shop, offset + 2))}
      </div>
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

    {shanghai && (
      <ShanghaiPlanningHub
        currentPath={`/metro/${station.slug}`}
        currentSlug={station.slug}
        locale="zh-Hant"
        compact
      />
    )}
    <section className="food-plan" aria-labelledby="food-save-heading">
      <h2 id="food-save-heading">
        <LocalizedText
          zh={`一鍵把這 ${station.shops.length} 家店存進 Savvy 地圖`}
          zhHans={`一键把这 ${station.shops.length} 家店存进 Savvy 地图`}
          en={`Save all ${station.shops.length} spots to your Savvy map`}
          ja={`この ${station.shops.length}軒を Savvy マップにまとめて保存`}
          ko={`이 ${station.shops.length}곳을 Savvy 지도에 한 번에 저장`}
        />
      </h2>
      <p>
        <LocalizedText
          zh="在地圖確認分店後，從 iPhone 分享店家連結給 Savvy，或複製貼文進 App。核對地點再存成自己的地圖清單，下次搭捷運出站就找得到。"
          zhHans="在地图确认门店后，从 iPhone 分享店家链接给 Savvy，或复制贴文进 App。核对地点再存成自己的地图清单，下次搭地铁出站就找得到。"
          en="Share any restaurant post or link from your iPhone to Savvy, confirm the exact branch, and save it to your personal map so it's ready as soon as you step out of the station."
          ja="iPhone からお店の投稿やリンクを Savvy に共有し、店舗を確認して自分のマップに保存。次に駅を出たときすぐ見つかります。"
          ko="iPhone에서 맛집 게시물이나 링크를 Savvy로 공유하고 지점을 확인해 내 지도에 저장하세요. 다음에 역을 나올 때 바로 찾을 수 있습니다."
        />
      </p>
      <div className="food-map-actions">
        <a
          className="guide-button"
          href={APP_STORE_URL}
          data-swap="appstore-url"
          target="_blank"
          rel="noopener noreferrer"
        >
          <LocalizedText
            zh={`${getAppCtaCopy("zh-Hant").storePrimaryLabel} ↗`}
            zhHans={`${getAppCtaCopy("zh-Hans").storePrimaryLabel} ↗`}
            en={`${getAppCtaCopy("en").storePrimaryLabel} ↗`}
            ja={`${getAppCtaCopy("ja").storePrimaryLabel} ↗`}
            ko={`${getAppCtaCopy("ko").storePrimaryLabel} ↗`}
          />
        </a>
        <TestList city={station.city} guideSlug={station.slug} />
      </div>
      <p className="guide-small">
        <LocalizedText
          zh={getAppCtaCopy("zh-Hant").storeSubnote}
          zhHans={getAppCtaCopy("zh-Hans").storeSubnote}
          en={getAppCtaCopy("en").storeSubnote}
          ja={getAppCtaCopy("ja").storeSubnote}
          ko={getAppCtaCopy("ko").storeSubnote}
        />
      </p>
      <div className="food-map-actions food-secondary-links">
        <LangHref className="food-search-link" href="/app">
          <LocalizedText
            zh="了解 Savvy App 功能 →"
            zhHans="了解 Savvy App 功能 →"
            en="Explore Savvy App features →"
            ja="Savvy アプリの機能を見る →"
            ko="Savvy 앱 기능 보기 →"
          />
        </LangHref>
        <LangHref className="food-search-link" href="/explore">
          <LocalizedText
            zh="瀏覽無業配創作者地圖 →"
            zhHans="浏览无广创作者地图 →"
            en="Browse Ad-Free Creator Map →"
            ja="広告なしクリエイターマップを見る →"
            ko="광고 없는 크리에이터 지도 보기 →"
          />
        </LangHref>
        <LangHref className="food-search-link" href="/zh-tw/guides/plan-from-saved-places">
          <LocalizedText
            zh="怎麼整理想去的清單 →"
            zhHans="怎么整理想去的清单 →"
            en="How to organize saved places →"
            ja="保存スポットの整理方法 →"
            ko="저장한 장소 정리하는 법 →"
          />
        </LangHref>
      </div>
    </section>

    <EmailCaptureBar source="metro-footer" guideSlug={station.slug} city={station.city} pagePath={`/metro/${station.slug}`} />

    {lineNeighbors.length > 0 && (
      <nav className="food-before-going guide-related" aria-label="同線前後站美食導覽">
        <h2>
          <LocalizedText
            zh="同線前後站美食導覽"
            zhHans="同线前后站美食导览"
            en="Previous & Next Stops on This Line"
            ja="同じ路線の前後の駅"
            ko="같은 노선 이전·다음 역"
          />
        </h2>
        {lineNeighbors.map(({ line, prev, next }) => (
          <div key={line.code} className="food-related-links">
            <span className="metro-line-badge">
              <LocalizedText
                zh={`${line.name}：`}
                zhHans={`${line.name}：`}
                en={`${line.nameEn}:`}
                ja={`${line.name}：`}
                ko={`${line.nameEn}:`}
              />
            </span>
            {prev && (
              <LangHref href={`/metro/${prev.slug}`} enHref={`/en/metro/${prev.slug}`}>
                <LocalizedText
                  zh={`← ${guideStationName(prev)}`}
                  zhHans={`← ${guideStationName(prev)}`}
                  en={`← ${stationNameEn(prev.slug, prev.name_en)}`}
                  ja={`← ${guideStationName(prev).replace(/站$/, '')}駅`}
                  ko={`← ${stationNameEn(prev.slug, prev.name_en)}역`}
                />
              </LangHref>
            )}
            <span className="food-meta-chip" aria-current="page">
              <LocalizedText
                zh={zhStationName}
                zhHans={zhStationName}
                en={enStationName}
                ja={`${zhStationName.replace(/站$/, '')}駅`}
                ko={`${enStationName}역`}
              />
            </span>
            {next && (
              <LangHref href={`/metro/${next.slug}`} enHref={`/en/metro/${next.slug}`}>
                <LocalizedText
                  zh={`${guideStationName(next)} →`}
                  zhHans={`${guideStationName(next)} →`}
                  en={`${stationNameEn(next.slug, next.name_en)} →`}
                  ja={`${guideStationName(next).replace(/站$/, '')}駅 →`}
                  ko={`${stationNameEn(next.slug, next.name_en)}역 →`}
                />
              </LangHref>
            )}
          </div>
        ))}
      </nav>
    )}

    {nearbyHubs.length > 0 && (
      <nav className="food-before-going guide-related food-nearby-hubs" aria-label="鄰近熱門美食站">
        <h2>
          <LocalizedText
            zh="鄰近熱門美食站"
            zhHans="邻近热门美食站"
            en="Nearby Food Hubs"
            ja="近くの人気グルメ駅"
            ko="인근 인기 맛집 역"
          />
        </h2>
        <p className="guide-small">
          <LocalizedText
            zh="想找更多餐廳選擇，這幾個鄰近一站的美食密度更高："
            zhHans="想找更多餐厅选择，这几个邻近一站的美食密度更高："
            en="Looking for more dining options? These adjacent hubs have even denser local picks:"
            ja="さらに選択肢を広げたいなら、すぐ隣のこちらの駅もおすすめです："
            ko="더 많은 맛집을 찾고 계신가요? 바로 옆의 이 역들도 추천합니다:"
          />
        </p>
        <div className="food-related-links">
          {nearbyHubs.map(hub => (
            <LangHref key={hub.slug} href={`/metro/${hub.slug}`}>
              <LocalizedText
                zh={`${stationRelatedLabel(hub)} →`}
                zhHans={`${stationRelatedLabel(hub)} →`}
                en={`${stationNameEn(hub.slug, hub.name_en)} Food Guide →`}
                ja={`${guideStationName(hub).replace(/站$/, '')}駅グルメ →`}
                ko={`${stationNameEn(hub.slug, hub.name_en)}역 맛집 →`}
              />
            </LangHref>
          ))}
        </div>
      </nav>
    )}

    {moreStations.length > 0 && (
      <nav className="food-before-going guide-related" aria-label="同線與轉乘站延伸推薦">
        <h2>
          <LocalizedText
            zh="同線與轉乘站還能去哪吃"
            zhHans="同线与换乘站还能去哪吃"
            en="More Stations on This Line"
            ja="同じ路線・乗換駅のグルメ"
            ko="같은 노선·환승역 맛집 더 보기"
          />
        </h2>
        <div className="food-related-links">
          {moreStations.map(other => (
            <LangHref key={other.slug} href={`/metro/${other.slug}`}>
              <LocalizedText
                zh={`${stationRelatedLabel(other)} →`}
                zhHans={`${stationRelatedLabel(other)} →`}
                en={`${stationNameEn(other.slug, other.name_en)} Food Guide →`}
                ja={`${guideStationName(other).replace(/站$/, '')}駅グルメ →`}
                ko={`${stationNameEn(other.slug, other.name_en)}역 맛집 →`}
              />
            </LangHref>
          ))}
          <LangHref href={shanghai ? '/shanghai' : '/metro'}>
            <LocalizedText
              zh={shanghai ? '查看全部上海地鐵美食 →' : '查看全部台北捷運美食 →'}
              zhHans={shanghai ? '查看全部上海地铁美食 →' : '查看全部台北捷运美食 →'}
              en={shanghai ? 'Browse all Shanghai Metro food guides →' : 'Browse all Taipei MRT food guides →'}
              ja={shanghai ? '上海地下鉄グルメ一覧を見る →' : '台北MRTグルメ一覧を見る →'}
              ko={shanghai ? '상하이 지하철 맛집 전체 보기 →' : '타이베이 MRT 맛집 전체 보기 →'}
            />
          </LangHref>
        </div>
      </nav>
    )}

    {stationPosts.length > 0 && (
      <nav className="food-before-going guide-related" aria-label="相關城市貼文">
        <h2>
          <LocalizedText
            zh="相關美食貼文"
            zhHans="相关美食贴文"
            en="Related City Posts"
            ja="関連する街ポスト"
            ko="관련 도시 포스트"
          />
        </h2>
        <div className="food-related-links">
          {stationPosts.map(post => <LangHref key={post.slug} href={postPath(post)}>{post.title} →</LangHref>)}
          <LangHref href="/zh-tw/posts">
            <LocalizedText
              zh="看全部城市貼文 →"
              zhHans="看全部城市贴文 →"
              en="View all city posts →"
              ja="すべての街ポストを見る →"
              ko="모든 도시 포스트 보기 →"
            />
          </LangHref>
        </div>
      </nav>
    )}

    <details className="food-before-going food-sources">
      <summary>
        <LocalizedText
          zh="出發前確認"
          zhHans="出发前确认"
          en="Before you go"
          ja="お出かけ前に確認"
          ko="방문 전 확인사항"
        />
      </summary>
      <p>
        <LocalizedText
          zh="標示外送價的品項不等於店內價，舊菜單或食記價格也不代表今天售價。「查詢」日期是讀取公開頁的時間，並非店家更新日期；暫停供應、堂食與窗口限制請看各店說明。"
          zhHans="标示外卖价的品项不等于店内价，旧菜单或食记价格也不代表今日售价。出发前请留意各店的最新营业与堂食说明。"
          en="Delivery and archival menu prices may differ from current dine-in pricing. Check each shop's latest hours, holiday closures, and dine-in rules before heading out."
          ja="デリバリー価格や過去の記事の価格は現在の店内価格と異なる場合があります。訪問前に最新の営業時間・休業日・店内ルールをご確認ください。"
          ko="배달 가격이나 과거 후기 가격은 현재 매장 가격과 다를 수 있습니다. 방문 전 최신 영업시간, 휴무일, 이용 안내를 확인해 주세요."
        />
      </p>
      <p>
        <LocalizedText
          zh="地圖連結依店名與地址搜尋；步行時間與距離採來源估計，有些路線從其他鄰近車站起算。選定分店後，再確認當日營業時間、路線與是否需要預約。"
          zhHans="地图链接依店名与地址搜索；步行时间与距离为来源估计，部分路线从其他邻近车站起算。选定门店后，请再次确认当日营业时间、路线与是否需要预约。"
          en="Map links search by store name and address; walking times are estimates from source notes. Confirm same-day hours, routes, and reservation requirements once you pick a branch."
          ja="地図リンクは店名と住所で検索しています。徒歩時間は目安のため、訪問前に当日の営業時間やルート、予約要否をご確認ください。"
          ko="지도 링크는 매장명과 주소로 검색되며 도보 시간은 참고용 추정치입니다. 지점을 선택한 뒤 당일 영업시간과 경로, 예약 여부를 확인해 주세요."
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
