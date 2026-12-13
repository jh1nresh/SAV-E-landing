"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AffiliateItem } from "../../lib/affiliates";
import {
  groupCitiesByRegion,
  normalizeExploreCitySlug,
} from "../../lib/explore-cities.mjs";
import { EXPLORE_CATEGORY_LABELS } from "../../lib/explore-seo.mjs";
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
  type PlaceCategory,
  type PlaceSocialLinkPublic,
  type SocialPlacePackPublic,
  type SocialPlaceWithLinks,
  type SocialPlatform,
} from "../../lib/social-places-utils";
import { APP_STORE_URL, hrefWithLang, pickLang, type SiteLang } from "../site";
import { useSiteLang } from "../SiteChrome";
import TestList from "../TestList";
import AffiliateClickTracker from "../components/AffiliateClickTracker";
import ChinaSurvivalKit from "../components/ChinaSurvivalKit";
import UnbiasedConsensus from "../components/UnbiasedConsensus";
import { formatCoordPair, getCityAtlasArtwork } from "./city-artwork";
import TrustLensStage, { type CleanReviewVerdictPublic } from "./TrustLensStage";
import "../components/booking-cta.css";

const CURATED_QUICK_CITY_IDS = [
  "taipei",
  "shanghai",
  "tokyo",
  "seoul",
  "taichung",
  "kaohsiung",
  "tainan",
  "beijing",
] as const;

interface ExampleSearchPreset {
  id: string;
  cityHint: string;
  label: Record<SiteLang, string>;
  query: Record<SiteLang, string>;
}

const EXAMPLE_SEARCH_PRESETS: readonly ExampleSearchPreset[] = [
  {
    id: "yongkang",
    cityHint: "taipei",
    label: {
      "zh-Hant": "永康牛肉麵",
      "zh-Hans": "永康牛肉面",
      en: "Yongkang Beef Noodles",
      ja: "永康牛肉麺",
      ko: "융캉 우육면",
    },
    query: {
      "zh-Hant": "永康牛肉麵",
      "zh-Hans": "永康牛肉面",
      en: "Yongkang Beef Noodles",
      ja: "永康牛肉麵",
      ko: "Yongkang Beef Noodles",
    },
  },
  {
    id: "ningxia",
    cityHint: "taipei",
    label: {
      "zh-Hant": "寧夏夜市",
      "zh-Hans": "宁夏夜市",
      en: "Ningxia Night Market",
      ja: "寧夏夜市",
      ko: "닝샤 야시장",
    },
    query: {
      "zh-Hant": "寧夏夜市",
      "zh-Hans": "宁夏夜市",
      en: "Ningxia Night Market",
      ja: "寧夏夜市",
      ko: "Ningxia Night Market",
    },
  },
  {
    id: "fuhang",
    cityHint: "taipei",
    label: {
      "zh-Hant": "阜杭豆漿",
      "zh-Hans": "阜杭豆浆",
      en: "Fu Hang Soy Milk",
      ja: "阜杭豆漿",
      ko: "푸항 두유",
    },
    query: {
      "zh-Hant": "阜杭豆漿",
      "zh-Hans": "阜杭豆浆",
      en: "Fu Hang Soy Milk",
      ja: "阜杭豆漿",
      ko: "Fu Hang Soy Milk",
    },
  },
  {
    id: "jingan",
    cityHint: "shanghai",
    label: {
      "zh-Hant": "靜安寺",
      "zh-Hans": "静安寺",
      en: "Jing'an Temple",
      ja: "静安寺",
      ko: "징안쓰",
    },
    query: {
      "zh-Hant": "靜安寺",
      "zh-Hans": "静安寺",
      en: "Jing'an Temple",
      ja: "靜安寺",
      ko: "Jing'an Temple",
    },
  },
  {
    id: "wukang",
    cityHint: "shanghai",
    label: {
      "zh-Hant": "武康路",
      "zh-Hans": "武康路",
      en: "Wukang Road",
      ja: "武康路",
      ko: "우캉루",
    },
    query: {
      "zh-Hant": "武康路",
      "zh-Hans": "武康路",
      en: "Wukang",
      ja: "武康路",
      ko: "Wukang",
    },
  },
];

interface LiveSearchApiResponse {
  status: "verified" | "directory_only" | "unverified_query";
  query: string;
  total_matches: number;
  results: CleanReviewVerdictPublic[];
  suggestions: CleanReviewVerdictPublic[];
  can_verify_in_app: boolean;
  verify_hint: string | null;
  verify_app_url: string;
  latency_ms: number;
}

const VALID_PLATFORMS = new Set<SocialPlatform>([
  "threads",
  "instagram",
  "youtube",
  "xiaohongshu",
  "douyin",
  "tiktok",
  "reddit",
  "blog",
  "other",
]);

const VALID_CATEGORIES = new Set<PlaceCategory>([
  "restaurant",
  "cafe",
  "dessert",
  "bar",
  "night_market",
  "attraction",
  "hotel",
  "shopping",
  "street_walk",
  "other",
]);

function verdictToSocialPlace(v: CleanReviewVerdictPublic): SocialPlaceWithLinks {
  const category: PlaceCategory = VALID_CATEGORIES.has(v.category as PlaceCategory)
    ? (v.category as PlaceCategory)
    : "restaurant";
  const isChina = Boolean(v.china_survival);
  const isDirectoryOnly =
    v.source_catalog === "catalog_directory" ||
    (v.trust_signals.source_count === 0 && v.receipts.length === 0);
  const links: PlaceSocialLinkPublic[] = isDirectoryOnly
    ? []
    : (
        v.receipts.length > 0
          ? v.receipts
          : [
              {
                platform: "blog",
                creator: "@savvysave_",
                url: v.metro_station?.guide_url || v.savvy_url,
                excerpt: v.verdict,
              },
            ]
      ).map((r, idx) => {
    const platform: SocialPlatform = VALID_PLATFORMS.has(r.platform as SocialPlatform)
      ? (r.platform as SocialPlatform)
      : "other";
    return {
      link_id: `${v.slug}_r_${idx}`,
      savvy_place_id: v.slug,
      canonical_url: r.url || v.savvy_url,
      platform,
      creator_id: r.creator.replace(/^@+/, "").toLowerCase() || "savvysave_",
      creator_handle: r.creator.startsWith("@") ? r.creator : `@${r.creator || "savvysave_"}`,
      creator_display_name: null,
      ownership: r.creator === "@savvysave_" ? "owned" : "external_public",
      trust_tier: "verified_creator",
      relation: "same_place",
      anti_shill_flags: [],
      virality_signals: {
        likes: null,
        replies: null,
        reposts: null,
        views: null,
        saves: null,
        engagement_score: null,
        is_viral_threshold_met: false,
      },
      evidence_quote: r.excerpt || v.verdict,
      source_title: null,
      published_at: "2026-01-01T00:00:00Z",
      freshness_weight: 1,
      attribution_required: false,
      media_rehosted: false,
    };
  });

  return {
    savvy_place_id: v.slug,
    canonical_name: v.name,
    localized_names: {
      zh_hant: v.name,
      zh_hans: null,
      en: v.name_en,
    },
    aliases: [],
    category,
    amap_type_code: null,
    city: v.city,
    district: v.district,
    address: v.china_survival?.address ?? null,
    nearest_transit: v.transit_exit ?? v.china_survival?.nearest_metro_exit ?? null,
    region_jurisdiction: isChina ? "CN_MAINLAND" : v.city === "hong_kong" || v.city === "macau" ? "HK_MO" : "TW",
    canonical_wgs84: v.coordinates ?? { lat: Number.NaN, lng: Number.NaN },
    display_gcj02: null,
    coord_precision: v.coordinates ? "street" : "city_centroid",
    external_refs: { amap_id: null, apple_muid: null, overture_id: null, osm_id: null },
    inbound_china_kit: v.china_survival
      ? {
          zh_taxi_card: v.china_survival.driver_card ?? "unknown",
          nearest_metro_exit: v.china_survival.nearest_metro_exit ?? v.transit_exit ?? "unknown",
          payment_support: ["unknown"],
          ordering_mode: "unknown",
          booking_friction: "unknown",
          amap_map_url: v.china_survival.amap_url ?? null,
        }
      : null,
    cover_image: v.cover_image
      ? { url: v.cover_image, source: "savvy_owned", license: null, attribution: null }
      : null,
    place_info: v.metro_station?.guide_url
      ? { opening_hours: null, phone: null, website: v.metro_station.guide_url, official_socials: [] }
      : null,
    unbiased_consensus: {
      summary: v.verdict,
      summary_en: v.verdict,
      highlights: v.highlights,
      highlights_en: v.highlights,
      caveats: v.watch_outs,
      caveats_en: v.watch_outs,
      must_order: v.must_order.map((dish) => ({ local: dish, en: dish })),
      anti_ad_badge: {
        zero_paid_ads: isDirectoryOnly ? false : v.trust_signals.ad_free_verified,
        label_zh: isDirectoryOnly ? "地圖收錄 · 尚無實測" : "無業配過濾",
        label_en: isDirectoryOnly ? "Directory · unreviewed" : "Zero paid ads",
        quarantined_count: v.trust_signals.sponsored_filtered,
        verified_source_count: isDirectoryOnly ? 0 : v.trust_signals.source_count,
      },
      source_count: isDirectoryOnly ? 0 : Math.max(1, v.trust_signals.source_count),
      creator_count: isDirectoryOnly ? 0 : Math.max(1, v.trust_signals.creator_count),
      platform_breakdown: {},
      freshness_updated_at: "2026-01-01T00:00:00Z",
      freshness_score: 1,
    },
    pack_version: v.source_catalog === "live_upstream" ? "live-upstream-v1" : "v1-api",
    updated_at: "2026-01-01T00:00:00Z",
    links,
  };
}

function measureVisualEm(text: string): number {
  let units = 0;
  for (const ch of text) {
    units += ch.charCodeAt(0) > 0x2e7f ? 1.02 : 0.56;
  }
  return Math.max(4.5, Math.min(12.5, Number((units + 0.45).toFixed(2))));
}

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function formatOfficialSocialLabel(url: string, lang: SiteLang): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (hostMatches(host, "instagram.com")) {
      return pickLang(
        {
          "zh-Hant": "IG 官方 ↗",
          "zh-Hans": "IG 官方 ↗",
          en: "Instagram ↗",
          ja: "Instagram 公式 ↗",
          ko: "Instagram 공식 ↗",
        },
        lang,
      );
    }
    if (hostMatches(host, "threads.com") || hostMatches(host, "threads.net")) {
      return pickLang(
        {
          "zh-Hant": "Threads 官方 ↗",
          "zh-Hans": "Threads 官方 ↗",
          en: "Threads ↗",
          ja: "Threads 公式 ↗",
          ko: "Threads 공식 ↗",
        },
        lang,
      );
    }
    if (hostMatches(host, "facebook.com") || hostMatches(host, "fb.com")) {
      return pickLang(
        {
          "zh-Hant": "FB 粉專 ↗",
          "zh-Hans": "FB 主页 ↗",
          en: "Facebook ↗",
          ja: "Facebook ↗",
          ko: "Facebook ↗",
        },
        lang,
      );
    }
    if (hostMatches(host, "youtube.com") || hostMatches(host, "youtu.be")) return "YouTube ↗";
    if (hostMatches(host, "line.me") || hostMatches(host, "lin.ee")) {
      return pickLang(
        {
          "zh-Hant": "LINE 官方 ↗",
          "zh-Hans": "LINE 官方 ↗",
          en: "LINE ↗",
          ja: "LINE 公式 ↗",
          ko: "LINE 공식 ↗",
        },
        lang,
      );
    }
  } catch {
    /* ignore */
  }
  return pickLang(
    {
      "zh-Hant": "官方社群 ↗",
      "zh-Hans": "官方社媒 ↗",
      en: "Official Social ↗",
      ja: "公式SNS ↗",
      ko: "공식 SNS ↗",
    },
    lang,
  );
}

const EXPLORE_COPY = {
  title: {
    "zh-Hant": "刷到的店，先來查無業配真話。",
    "zh-Hans": "刷到的店，先来查无广真话。",
    en: "Check the real consensus before you go.",
    ja: "見つけたお店、行く前に広告なしの本音をチェック。",
    ko: "SNS에서 본 맛집, 가기 전에 광고 없는 진짜 후기부터.",
  },
  lead: {
    "zh-Hant":
      "跨 Threads、IG、小紅書彙整真實創作者口碑，自動濾掉五星打卡業配；3 秒看必點招牌、捷運出口與進大陸安心條。",
    "zh-Hans":
      "跨小红书、Threads、IG 汇总真实创作者口碑，自动滤掉五星打卡推广；3 秒看必点招牌、地铁出口与内地打车卡。",
    en: "Unbiased creator reviews across Threads, Instagram, and Xiaohongshu with paid promos filtered out. See must-orders, transit exits, and caveats in seconds.",
    ja: "Threads・IG・小紅書の実体験口コミからPR投稿を自動除外。名物メニュー、最寄り出口、正直な注意点をすぐ確認できます。",
    ko: "Threads·IG·샤오홍슈의 실제 크리에이터 후기에서 협찬을 자동 제외합니다. 대표 메뉴, 지하철 출구, 주의사항을 한눈에 확인하세요.",
  },
  clearSearch: {
    "zh-Hant": "清除搜尋",
    "zh-Hans": "清除搜索",
    en: "Clear search",
    ja: "検索をクリア",
    ko: "검색어 지우기",
  },
  filterAria: {
    "zh-Hant": "篩選無業配地點",
    "zh-Hans": "筛选无广地点",
    en: "Filter verified places",
    ja: "スポットを絞り込む",
    ko: "장소 필터링",
  },
  citySelectAria: {
    "zh-Hant": "選擇城市",
    "zh-Hans": "选择城市",
    en: "Select city",
    ja: "都市を選択",
    ko: "도시 선택",
  },
  creatorSelectAria: {
    "zh-Hant": "選擇創作者",
    "zh-Hans": "选择创作者",
    en: "Select creator",
    ja: "クリエイターを選択",
    ko: "크리에이터 선택",
  },
  quickCitiesAria: {
    "zh-Hant": "熱門城市快速切換",
    "zh-Hans": "热门城市快速切换",
    en: "Popular cities",
    ja: "人気都市ショートカット",
    ko: "인기 도시 바로가기",
  },
  allShort: {
    "zh-Hant": "全部",
    "zh-Hans": "全部",
    en: "All",
    ja: "すべて",
    ko: "전체",
  },
  allCities: {
    "zh-Hant": "全部城市",
    "zh-Hans": "全部城市",
    en: "All cities",
    ja: "すべての都市",
    ko: "전체 도시",
  },
  citiesCountUnit: {
    "zh-Hant": "座城市",
    "zh-Hans": "座城市",
    en: "cities",
    ja: "都市",
    ko: "개 도시",
  },
  venueDetails: {
    "zh-Hant": "營業・地址・官方連結",
    "zh-Hans": "营业 · 地址 · 官方链接",
    en: "Hours · Address · Links",
    ja: "営業時間・住所・公式リンク",
    ko: "영업시간 · 주소 · 공식 링크",
  },
  allCreators: {
    "zh-Hant": "全部創作者",
    "zh-Hans": "全部创作者",
    en: "All creators",
    ja: "すべてのクリエイター",
    ko: "전체 크리에이터",
  },
  searchPlaceholder: {
    "zh-Hant": "刷到的店名或料理",
    "zh-Hans": "刷到的店名或料理",
    en: "any spot or dish",
    ja: "お店や料理",
    ko: "가게나 메뉴",
  },
  activeSearchPlaceholder: {
    "zh-Hant": "輸入在 IG / Threads / 小紅書刷到的店名，3 秒濾業配、看必點與避雷…",
    "zh-Hans": "输入在小红书 / IG / Threads 刷到的店名，3 秒滤推广、看必点与避坑…",
    en: "Search place, district, metro stop, or dish...",
    ja: "店名・エリア・駅・名物料理で検索…",
    ko: "매장명, 지역, 지하철역, 대표 메뉴 검색…",
  },
  searchAria: {
    "zh-Hant": "輸入刷到的店名或料理",
    "zh-Hans": "输入刷到的店名或料理",
    en: "Type any spot or dish to check",
    ja: "お店や料理を入力",
    ko: "가게나 메뉴 입력",
  },
  cityPickerPlaceholder: {
    "zh-Hant": "篩選 73 座城市…",
    "zh-Hans": "筛选 73 座城市…",
    en: "Filter 73 cities...",
    ja: "73都市から絞り込む…",
    ko: "73개 도시 검색…",
  },
  lensConsensus: {
    "zh-Hant": "無業配真話與必點",
    "zh-Hans": "无广真话与必点",
    en: "unbiased consensus",
    ja: "PR抜きの本音",
    ko: "광고 없는 진짜 후기",
  },
  lensChinaKit: {
    "zh-Hant": "進大陸安心條",
    "zh-Hans": "内地出行贴士",
    en: "China survival tips",
    ja: "中国本土ガイド",
    ko: "중국 본토 팁",
  },
  lensChinaKitFull: {
    "zh-Hant": "進大陸安心條（給司機看）",
    "zh-Hans": "内地出行贴士（给司机看）",
    en: "China Survival Kit (taxi card)",
    ja: "中国本土ガイド（タクシーカード）",
    ko: "중국 본토 키트 (택시 카드)",
  },
  lensPickerAria: {
    "zh-Hant": "選擇查看模式",
    "zh-Hans": "选择查看模式",
    en: "Choose view mode",
    ja: "表示モードを選択",
    ko: "보기 모드 선택",
  },
  trySearching: {
    "zh-Hant": "熱門查證範例",
    "zh-Hans": "热门查证示例",
    en: "Popular lookups",
    ja: "人気の検索例",
    ko: "인기 검색어",
  },
  ctaCheckSpot: {
    "zh-Hant": "幫我查真話",
    "zh-Hans": "帮我查真话",
    en: "Check real reviews",
    ja: "本音を調べる",
    ko: "진짜 후기 확인",
  },
  ctaChinaKit: {
    "zh-Hant": "查看進大陸安心條",
    "zh-Hans": "查看内地出行贴士",
    en: "View China Survival Kit",
    ja: "中国本土ガイドを見る",
    ko: "중국 본토 키트 보기",
  },
  liveSearching: {
    "zh-Hant": "即時比對 5,127+ 處無業配資料庫中…",
    "zh-Hans": "实时检索 5,127+ 处无广数据库中…",
    en: "Searching 5,127+ ad-free places...",
    ja: "5,127件以上の広告なしデータを検索中…",
    ko: "5,127곳 이상의 광고 없는 DB 검색 중…",
  },
  liveMatchesHeading: {
    "zh-Hant": "全庫即時符合結果",
    "zh-Hans": "全库实时匹配结果",
    en: "Live catalog matches",
    ja: "全カタログ検索結果",
    ko: "전체 카탈로그 실시간 결과",
  },
  unverifiedHeading: {
    "zh-Hant": "尚未收錄於無業配資料庫",
    "zh-Hans": "尚未收录于无广数据库",
    en: "Not in our verified database yet",
    ja: "まだ認証データベースに未収録です",
    ko: "아직 검증 데이터베이스에 없는 장소입니다",
  },
  unverifiedHint: {
    "zh-Hant": "把 Threads、IG 或小紅書的店家貼文分享到 Savvy App，3 秒自動濾除業配並整理必點與避雷。",
    "zh-Hans": "把小红书、Threads 或 IG 帖子分享到 Savvy App，3 秒自动滤除推广并整理必点与避坑。",
    en: "Share any Threads, Instagram, or Xiaohongshu link to Savvy iOS to strip paid promos and extract must-orders in 3 seconds.",
    ja: "Threads・IG・小紅書のリンクを Savvy iOS に共有すると、PR投稿を自動除外して3秒で要点を整理します。",
    ko: "Threads·IG·샤오홍슈 링크를 Savvy iOS에 공유하면 협찬을 자동 제외하고 3초 만에 핵심을 정리합니다.",
  },
  unverifiedCta: {
    "zh-Hant": "用 Savvy App 即時解析連結 ↗",
    "zh-Hans": "用 Savvy App 实时解析链接 ↗",
    en: "Analyze link in Savvy iOS ↗",
    ja: "Savvy App でリンク解析 ↗",
    ko: "Savvy App으로 링크 분석 ↗",
  },
  unverifiedSuggestions: {
    "zh-Hant": "先看看同區已核實的無業配好店",
    "zh-Hans": "先看看同区已核实的无广好店",
    en: "Meanwhile, check these verified ad-free picks nearby",
    ja: "代わりに認証済みの人気スポットを見る",
    ko: "대신 검증된 주변 광고 없는 맛집 보기",
  },
  unverifiedPopoverHint: {
    "zh-Hant": "尚未收錄，按 Enter 看同區核實好店或用 App 即時解析",
    "zh-Hans": "尚未收录，按 Enter 看同区核实好店或用 App 解析",
    en: "Not indexed yet. Press Enter for nearby verified picks.",
    ja: "未収録です。Enterで近くの認証スポットを表示",
    ko: "미등록 장소입니다. Enter를 눌러 추천 맛집을 확인하세요",
  },
  agentStripTitle: {
    "zh-Hant": "給 AI Agent 與開發者：接上 Savvy Clean Reviews MCP",
    "zh-Hans": "给 AI Agent 与开发者：接入 Savvy Clean Reviews MCP",
    en: "For AI Agents & Developers: Connect Savvy Clean Reviews MCP",
    ja: "AIエージェント・開発者向け：Savvy Clean Reviews MCP 連携",
    ko: "AI 에이전트 및 개발자용: Savvy Clean Reviews MCP 연결",
  },
  agentStripBody: {
    "zh-Hant": "透過 Streamable HTTP MCP 與 REST API 查詢 5,127+ 無業配真實口碑，取代灌水五星評論。",
    "zh-Hans": "通过 Streamable HTTP MCP 与 REST API 查询 5,127+ 无广真实口碑，取代注水五星评论。",
    en: "Query 5,127+ ad-free creator verdicts via Streamable HTTP MCP or REST API instead of noisy Yelp or Google Maps stars.",
    ja: "Streamable HTTP MCP・REST API で5,127件以上の広告なし実体験レビューを取得できます。",
    ko: "Streamable HTTP MCP 및 REST API로 5,127곳 이상의 광고 없는 실제 후기를 연동하세요.",
  },
  agentStripCta: {
    "zh-Hant": "查看 API / MCP 文件 →",
    "zh-Hans": "查看 API / MCP 文档 →",
    en: "Read API & MCP docs →",
    ja: "API・MCP仕様を見る →",
    ko: "API / MCP 문서 보기 →",
  },
  featuredCitiesHeading: {
    "zh-Hant": "熱門城市美食圖鑑",
    "zh-Hans": "热门城市美食图鉴",
    en: "Featured city food atlases",
    ja: "人気都市のグルメ図鑑",
    ko: "인기 도시 맛집 도감",
  },
  metroBridgesAria: {
    "zh-Hant": "捷運與地鐵站點攻略",
    "zh-Hans": "捷运与地铁站点攻略",
    en: "Metro station food monographs",
    ja: "駅別グルメガイド",
    ko: "지하철역별 맛집 가이드",
  },
  taipeiBridgeDesc: {
    "zh-Hant": "依紅、藍、綠、橘、棕、黃 6 條路線與出口找步行可達名店",
    "zh-Hans": "按红、蓝、绿、橘、棕、黄 6 条线路与出口找步行可达名店",
    en: "Walkable local favorites mapped across all 6 Taipei MRT lines and exits.",
    ja: "6路線・出口別に徒歩圏内のローカル名店を一覧でチェック。",
    ko: "6개 노선과 출구별로 도보 이동 가능한 로컬 맛집을 확인하세요.",
  },
  shanghaiBridgeDesc: {
    "zh-Hant": "涵蓋豫園、靜安寺、黃陂南路與武康路周邊，含中文打車卡",
    "zh-Hans": "涵盖豫园、静安寺、黄陂南路与武康路周边，含离线打车卡",
    en: "Curated eats around Yuyuan, Jing'an Temple, and Wukang with taxi cards.",
    ja: "豫園・静安寺・武康路エリアの厳選店と中国語タクシーカードを収録。",
    ko: "예원·징안쓰·우캉루 일대 엄선 맛집과 택시 카드를 담았습니다.",
  },
  chinaKitOnly: {
    "zh-Hant": "只看進大陸安心條",
    "zh-Hans": "仅看内地贴士",
    en: "China Kit only",
    ja: "中国本土キットのみ",
    ko: "중국 키트만",
  },
  resetFilters: {
    "zh-Hant": "返回填空總覽",
    "zh-Hans": "返回填空总览",
    en: "Back to sentence search",
    ja: "トップ検索に戻る",
    ko: "초기 화면으로",
  },
  loadingPlaces: {
    "zh-Hant": "載入無業配核實地點中…",
    "zh-Hans": "加载无广核实地点中…",
    en: "Loading verified places...",
    ja: "認証済みスポットを読み込み中…",
    ko: "검증된 장소 불러오는 중…",
  },
  emptyState: {
    "zh-Hant": "目前篩選條件沒有符合的已核實地點，試著切換城市或清除關鍵字。",
    "zh-Hans": "当前筛选条件没有符合的已核实地点，试试切换城市或清除关键词。",
    en: "No verified places match your current filters.",
    ja: "条件に一致するスポットがありません。都市やキーワードを変えてみてください。",
    ko: "현재 조건에 맞는 검증된 장소가 없습니다. 도시나 검색어를 바꿔보세요.",
  },
  cnTag: {
    "zh-Hant": "含進大陸安心條",
    "zh-Hans": "含内地出行贴士",
    en: "CN Survival Kit",
    ja: "中国本土ガイド付き",
    ko: "중국 본토 키트",
  },
  transit: { "zh-Hant": "交通", "zh-Hans": "交通", en: "Transit", ja: "アクセス", ko: "교통" },
  address: { "zh-Hant": "地址", "zh-Hans": "地址", en: "Address", ja: "住所", ko: "주소" },
  hours: { "zh-Hant": "營業", "zh-Hans": "营业", en: "Hours", ja: "営業", ko: "영업" },
  phone: { "zh-Hant": "電話", "zh-Hans": "电话", en: "Phone", ja: "電話", ko: "전화" },
  website: { "zh-Hant": "官網 ↗", "zh-Hans": "官网 ↗", en: "Website ↗", ja: "公式サイト ↗", ko: "공식 웹사이트 ↗" },
  checkingReviews: {
    "zh-Hant": "查詢最新口碑中…",
    "zh-Hans": "查询最新口碑中…",
    en: "Checking reviews...",
    ja: "最新口コミを確認中…",
    ko: "최신 후기 조회 중…",
  },
  fetchReviews: {
    "zh-Hant": "查最新口碑",
    "zh-Hans": "查最新口碑",
    en: "Refresh reviews",
    ja: "最新口コミを確認",
    ko: "최신 후기 조회",
  },
  appleMaps: { "zh-Hant": "Apple 地圖 ↗", "zh-Hans": "Apple 地图 ↗", en: "Apple Maps ↗", ja: "Apple マップ ↗", ko: "Apple 지도 ↗" },
  amap: { "zh-Hant": "高德地圖 ↗", "zh-Hans": "高德地图 ↗", en: "Amap ↗", ja: "高徳地図 ↗", ko: "고덕지도 ↗" },
  placeDetail: {
    "zh-Hant": "完整口碑頁 →",
    "zh-Hans": "完整口碑页 →",
    en: "Place guide →",
    ja: "詳細ガイド →",
    ko: "상세 후기 →",
  },
  openInSavvy: {
    "zh-Hant": "存進 Savvy 地圖 ↗",
    "zh-Hans": "存进 Savvy 地图 ↗",
    en: "Save to Savvy Map ↗",
    ja: "Savvy マップに保存 ↗",
    ko: "Savvy 지도에 저장 ↗",
  },
  appCtaTitle: {
    "zh-Hant": "把 Threads、IG、小紅書看到的好店，全存進 Savvy 自己的地圖",
    "zh-Hans": "把 Threads、IG、小红书看到的好店，全存进 Savvy 自己的地图",
    en: "Keep every saved spot in one ad-free map with Savvy iOS",
    ja: "Threads・IG・小紅書で見つけたお店をすべて Savvy のマイマップに保存",
    ko: "Threads·IG·샤오홍슈에서 본 맛집을 모두 Savvy 나만의 지도에 저장하세요",
  },
  appCtaBody: {
    "zh-Hant":
      "在 iPhone 把貼文連結分享給 Savvy，直接看無業配「別人怎麼說」、離線打車卡，出門一鍵導航。",
    "zh-Hans":
      "在 iPhone 把帖子链接分享给 Savvy，直接看无广「大家怎么说」和离线打车卡，出门一键导航。",
    en: "Share any link to Savvy on iPhone to see unbiased highlights, honest caveats, and a full-screen Simplified Chinese taxi card offline.",
    ja: "iPhone からリンクを Savvy に共有するだけで、広告なしの口コミ要約や中国語タクシーカードをすぐ確認できます。",
    ko: "iPhone에서 링크를 Savvy에 공유하면 광고 없는 후기 요약과 오프라인 택시 카드를 바로 확인할 수 있습니다.",
  },
  openAppStore: {
    "zh-Hant": "App Store 免費預購 ↗",
    "zh-Hans": "App Store 免费预订 ↗",
    en: "Pre-Order on the App Store ↗",
    ja: "App Store で無料予約 ↗",
    ko: "App Store 무료 사전 예약 ↗",
  },
  previewWorkspace: {
    "zh-Hant": "試用網頁版行程工作區 →",
    "zh-Hans": "试用网页版行程工作区 →",
    en: "Preview Web Workspace →",
    ja: "ウェブ版ワークスペースを試す →",
    ko: "웹 워크스페이스 미리보기 →",
  },
  moreGuidesAria: {
    "zh-Hant": "更多 Savvy 攻略",
    "zh-Hans": "更多 Savvy 攻略",
    en: "More Savvy guides",
    ja: "その他の Savvy ガイド",
    ko: "더 많은 Savvy 가이드",
  },
  exploreMore: {
    "zh-Hant": "延伸探索",
    "zh-Hans": "延伸探索",
    en: "Explore more guides",
    ja: "さらに探す",
    ko: "더 둘러보기",
  },
  metroMapsLink: {
    "zh-Hant": "台北・上海捷運美食地圖 →",
    "zh-Hans": "台北·上海地铁美食地图 →",
    en: "Taipei & Shanghai Metro food maps →",
    ja: "台北・上海の駅グルメマップ →",
    ko: "타이베이·상하이 지하철 맛집 지도 →",
  },
  travelGuidesLink: {
    "zh-Hant": "自由行攻略總覽 →",
    "zh-Hans": "自由行攻略总览 →",
    en: "City travel guides →",
    ja: "都市別旅行ガイド →",
    ko: "도시별 여행 가이드 →",
  },
  postsLink: {
    "zh-Hant": "@savvysave_ 城市貼文彙整 →",
    "zh-Hans": "@savvysave_ 城市贴文汇总 →",
    en: "@savvysave_ Threads archive →",
    ja: "@savvysave_ 街ポスト一覧 →",
    ko: "@savvysave_ 도시 포스트 모음 →",
  },
  savingGuidesLink: {
    "zh-Hant": "收藏整理指南 →",
    "zh-Hans": "收藏整理指南 →",
    en: "How to organize saved places →",
    ja: "保存スポットの整理ガイド →",
    ko: "저장한 장소 정리 가이드 →",
  },
} as const;

function isVerifiedPlacePageEligible(place: SocialPlaceWithLinks): boolean {
  return (
    place.savvy_place_id.startsWith("svp_") &&
    place.pack_version !== "directory-98k-v1" &&
    place.pack_version !== "live-upstream-v1" &&
    place.unbiased_consensus.source_count > 0 &&
    place.links.length > 0
  );
}

function pickCatLabel(
  entry: { zh: string; zhHans?: string; en: string; ja?: string; ko?: string },
  lang: SiteLang,
): string {
  switch (lang) {
    case "zh-Hant":
      return entry.zh;
    case "zh-Hans":
      return entry.zhHans ?? entry.zh;
    case "en":
      return entry.en;
    case "ja":
      return entry.ja ?? entry.en;
    case "ko":
      return entry.ko ?? entry.en;
  }
}

function formatMastheadMeta(
  summary: SocialPlacePackPublic["summary"],
  cityCount: number,
  lang: SiteLang,
): string {
  const places = summary.total_places.toLocaleString("en-US");
  const creators = summary.creators_indexed.toLocaleString("en-US");
  const blocked = summary.total_quarantined_links.toLocaleString("en-US");
  switch (lang) {
    case "en":
      return `${places} verified places · ${cityCount} cities · ${creators} creators · ${blocked} ads blocked`;
    case "zh-Hans":
      return `${places} 处核实地点 · ${cityCount} 城市 · ${creators} 位创作者 · 已拦截 ${blocked} 条推广`;
    case "ja":
      return `認証済み ${places}件 · ${cityCount}都市 · クリエイター ${creators}名 · PR除外 ${blocked}件`;
    case "ko":
      return `검증된 장소 ${places}곳 · ${cityCount}개 도시 · 크리에이터 ${creators}명 · 광고 차단 ${blocked}건`;
    default:
      return `${places} 處核實地點 · ${cityCount} 城市 · ${creators} 位創作者 · 已攔截 ${blocked} 則業配`;
  }
}

function formatWhisperMeta(
  summary: SocialPlacePackPublic["summary"],
  cityCount: number,
  lang: SiteLang,
): string {
  const places = summary.total_places.toLocaleString("en-US");
  switch (lang) {
    case "en":
      return `Paid promos filtered across Threads, IG & Xiaohongshu · ${places} verified places · ${cityCount} cities`;
    case "zh-Hans":
      return `跨小红书、Threads、IG 滤掉五星打卡推广 · ${places} 处核实地点 · ${cityCount} 城市`;
    case "ja":
      return `Threads・IG・小紅書からPR投稿を除外 · 認証済み ${places}件 · ${cityCount}都市`;
    case "ko":
      return `Threads·IG·샤오홍슈 협찬 자동 제외 · 검증된 ${places}곳 · ${cityCount}개 도시`;
    default:
      return `跨 Threads、IG、小紅書濾掉五星打卡業配 · ${places} 處核實地點 · ${cityCount} 城市`;
  }
}

function formatSentenceCityCta(
  cityName: string,
  count: number,
  isAll: boolean,
  cityCount: number,
  lang: SiteLang,
): string {
  if (isAll) {
    switch (lang) {
      case "en":
        return `Explore all ${cityCount} cities`;
      case "zh-Hans":
        return `探索全部 ${cityCount} 城市`;
      case "ja":
        return `全${cityCount}都市を見る`;
      case "ko":
        return `전체 ${cityCount}개 도시 보기`;
      default:
        return `探索全部 ${cityCount} 城市`;
    }
  }
  const n = count.toLocaleString("en-US");
  switch (lang) {
    case "en":
      return `Explore ${n} spots in ${cityName}`;
    case "zh-Hans":
      return `查看${cityName} ${n} 处`;
    case "ja":
      return `${cityName}の${n}件を見る`;
    case "ko":
      return `${cityName} ${n}곳 보기`;
    default:
      return `查看${cityName} ${n} 處`;
  }
}

function formatAllCitiesInline(cityCount: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `all ${cityCount} cities`;
    case "zh-Hans":
      return `全部 ${cityCount} 城市`;
    case "ja":
      return `全${cityCount}都市`;
    case "ko":
      return `전체 ${cityCount}개 도시`;
    default:
      return `全部 ${cityCount} 城市`;
  }
}

function formatTaipeiLensOption(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `Taipei MRT exits (${count} stations)`;
    case "zh-Hans":
      return `台北捷运出口美食（${count} 站）`;
    case "ja":
      return `台北MRT駅グルメ（${count}駅）`;
    case "ko":
      return `타이베이 MRT 출구 맛집 (${count}개 역)`;
    default:
      return `台北捷運出口美食（${count} 站）`;
  }
}

function formatShanghaiLensOption(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `Shanghai Metro exits (${count} stations)`;
    case "zh-Hans":
      return `上海地铁出口美食（${count} 站）`;
    case "ja":
      return `上海地下鉄駅グルメ（${count}駅）`;
    case "ko":
      return `상하이 지하철 출구 맛집 (${count}개 역)`;
    default:
      return `上海地鐵出口美食（${count} 站）`;
  }
}

function formatCitySpotsCount(count: number, lang: SiteLang): string {
  const formatted = count.toLocaleString("en-US");
  switch (lang) {
    case "en":
      return `${formatted} spots`;
    case "zh-Hans":
      return `${formatted} 处地点`;
    case "ja":
      return `${formatted}件`;
    case "ko":
      return `${formatted}곳`;
    default:
      return `${formatted} 處地點`;
  }
}

function formatBrowseAllCitiesLink(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `Explore all ${count} cities ↓`;
    case "zh-Hans":
      return `探索全部 ${count} 座城市 ↓`;
    case "ja":
      return `全${count}都市を見る ↓`;
    case "ko":
      return `전체 ${count}개 도시 보기 ↓`;
    default:
      return `探索全部 ${count} 座城市 ↓`;
  }
}

function formatTaipeiQuickLink(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `Taipei MRT ${count} stations →`;
    case "zh-Hans":
      return `台北捷运 ${count} 站 →`;
    case "ja":
      return `台北MRT ${count}駅 →`;
    case "ko":
      return `타이베이 MRT ${count}개 역 →`;
    default:
      return `台北捷運 ${count} 站 →`;
  }
}

function formatShanghaiQuickLink(count: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `Shanghai Metro ${count} stations →`;
    case "zh-Hans":
      return `上海地铁 ${count} 站 →`;
    case "ja":
      return `上海地下鉄 ${count}駅 →`;
    case "ko":
      return `상하이 지하철 ${count}개 역 →`;
    default:
      return `上海地鐵 ${count} 站 →`;
  }
}

export interface ExploreClientProps {
  initialPlaces: SocialPlaceWithLinks[];
  creators: CreatorProfilePublic[];
  cities: CityFacet[];
  summary: SocialPlacePackPublic["summary"];
  affiliatesByCity: Record<string, AffiliateItem[]>;
  taipeiMetroCount?: number;
  shanghaiMetroCount?: number;
  travelGuideCount?: number;
  children?: ReactNode;
}

const PAGE_SIZE = 24;

export default function ExploreClient({
  initialPlaces,
  creators,
  cities,
  summary,
  affiliatesByCity,
  taipeiMetroCount = 109,
  shanghaiMetroCount = 8,
  children,
}: ExploreClientProps) {
  const { lang } = useSiteLang();
  const preferEn = lang === "en" || lang === "ja" || lang === "ko";

  const [places, setPlaces] = useState<SocialPlaceWithLinks[]>(initialPlaces);
  const [creatorDirectory, setCreatorDirectory] = useState<CreatorProfilePublic[]>(creators);
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedCreator, setSelectedCreator] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [onlyChinaKit, setOnlyChinaKit] = useState<boolean>(false);
  const [deepLinkPlaceId, setDeepLinkPlaceId] = useState<string | null>(null);
  const [draftCity, setDraftCity] = useState<string>("taipei");
  const [draftCityTouched, setDraftCityTouched] = useState<boolean>(false);
  const [draftQuery, setDraftQuery] = useState<string>("");
  const [draftLens, setDraftLens] = useState<"consensus" | "china_kit">("consensus");
  const [openPopover, setOpenPopover] = useState<"city" | "query" | "lens" | null>(null);
  const [cityPickerQuery, setCityPickerQuery] = useState<string>("");
  const [typeaheadResponse, setTypeaheadResponse] = useState<LiveSearchApiResponse | null>(null);
  const [isLoadingTypeahead, setIsLoadingTypeahead] = useState<boolean>(false);
  const [liveLensVerdict, setLiveLensVerdict] = useState<CleanReviewVerdictPublic | null>(null);
  const [liveSearchResponse, setLiveSearchResponse] = useState<LiveSearchApiResponse | null>(null);
  const [liveSearchFilterKey, setLiveSearchFilterKey] = useState<string>("");
  const [isLoadingLiveSearch, setIsLoadingLiveSearch] = useState<boolean>(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [minimapOpen, setMinimapOpen] = useState<boolean>(false);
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
  const exampleShardAbortRef = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const sentenceFormRef = useRef<HTMLFormElement | null>(null);
  const cityShardCacheRef = useRef<Map<string, SocialPlaceWithLinks[]>>(new Map());
  const creatorCitiesIndexRef = useRef<CreatorCitiesIndex | null>(null);
  const creatorCitiesPromiseRef = useRef<Promise<CreatorCitiesIndex | null> | null>(null);
  const userChangedCreatorRef = useRef<boolean>(false);

  const apiBase = useMemo(() => {
    const raw =
      process.env.NEXT_PUBLIC_SAVVY_API_URL?.trim() ||
      "https://save-backend-production.up.railway.app";
    if (!raw) return null;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
      return parsed.origin + parsed.pathname.replace(/\/+$/, "");
    } catch {
      return null;
    }
  }, []);

  const cityMetaById = useMemo(
    () => new Map(cities.map((c) => [c.id, c])),
    [cities],
  );

  const regionGroups = useMemo(() => groupCitiesByRegion(cities), [cities]);

  const quickCities = useMemo(() => {
    const picked: CityFacet[] = [];
    const seen = new Set<string>();
    for (const slug of CURATED_QUICK_CITY_IDS) {
      const match = cityMetaById.get(slug);
      if (match && !seen.has(match.id)) {
        picked.push(match);
        seen.add(match.id);
      }
    }
    if (picked.length < 8) {
      for (const city of cities) {
        if (picked.length >= 8) break;
        if (!seen.has(city.id)) {
          picked.push(city);
          seen.add(city.id);
        }
      }
    }
    return picked.slice(0, 8);
  }, [cities, cityMetaById]);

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
          [placeId]: pickLang(
            {
              "zh-Hant": "查詢過頻，請稍後再試",
              "zh-Hans": "查询过于频繁，请稍后再试",
              en: "Rate limit reached, retry soon",
              ja: "リクエストが集中しています。しばらくしてからお試しください",
              ko: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요",
            },
            lang,
          ),
        }));
        return;
      }
      if (!res.ok) {
        setRefreshStatusById((prev) => ({
          ...prev,
          [placeId]: pickLang(
            {
              "zh-Hant": "暫時無法連線查詢",
              "zh-Hans": "暂时无法连接查询",
              en: "Could not fetch right now",
              ja: "現在取得できませんでした",
              ko: "지금은 불러올 수 없습니다",
            },
            lang,
          ),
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
            ? pickLang(
                {
                  "zh-Hant": `已補入 ${added} 則近兩年口碑`,
                  "zh-Hans": `已补入 ${added} 条近两年口碑`,
                  en: `Updated (+${added} recent reviews)`,
                  ja: `最新の口コミを${added}件追加しました`,
                  ko: `최근 후기 ${added}건을 추가했습니다`,
                },
                lang,
              )
            : payload.cached
              ? pickLang(
                  {
                    "zh-Hant": "近 24 小時內已查過最新口碑",
                    "zh-Hans": "近 24 小时内已查询过最新口碑",
                    en: "Recently checked (24h cache)",
                    ja: "過去24時間以内に確認済みです",
                    ko: "최근 24시간 내 최신 후기를 확인했습니다",
                  },
                  lang,
                )
              : pickLang(
                  {
                    "zh-Hant": "目前無新增 2025-2026 公開貼文",
                    "zh-Hans": "目前无新增 2025-2026 公开帖子",
                    en: "No new 2025-2026 posts found",
                    ja: "2025-2026年の新しい公開投稿は見つかりませんでした",
                    ko: "2025-2026년 신규 공개 게시물이 없습니다",
                  },
                  lang,
                ),
      }));
    } catch {
      setRefreshStatusById((prev) => ({
        ...prev,
        [placeId]: pickLang(
          {
            "zh-Hant": "暫時無法連線查詢",
            "zh-Hans": "暂时无法连接查询",
            en: "Could not fetch right now",
            ja: "現在取得できませんでした",
            ko: "지금은 불러올 수 없습니다",
          },
          lang,
        ),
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
      setRemoteNextOffset(
        payload.has_more && typeof payload.next_offset === "number" ? payload.next_offset : null,
      );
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

    const rawQueryParam = params.get("q");
    if (rawQueryParam && rawQueryParam.trim()) {
      setQuery(rawQueryParam.trim());
    }

    const rawPlaceParam = params.get("place")?.trim() ?? "";
    if (rawPlaceParam) {
      setDeepLinkPlaceId(rawPlaceParam);
      setHighlightedId(rawPlaceParam);
      const cityGuess = rawPlaceParam.match(/^svp_([a-z0-9_]+?)_(?:poi|osm|place|spot)_/)?.[1];
      if (cityGuess && effectiveCity === "all" && cities.some((c) => c.id === cityGuess)) {
        const controller = new AbortController();
        void fetchAndMergeCityShard(cityGuess, controller.signal).catch(() => {
          /* ignore */
        });
      }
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

  function syncUrl(nextCity: string, nextCreator: string, nextQuery?: string, clearPlace = false) {
    try {
      const url = new URL(window.location.href);
      if (nextCity === "all") url.searchParams.delete("city");
      else url.searchParams.set("city", nextCity);
      if (nextCreator === "all") url.searchParams.delete("creator");
      else url.searchParams.set("creator", nextCreator.replace(/^@/, ""));
      if (nextQuery !== undefined) {
        const trimmed = nextQuery.trim();
        if (trimmed) url.searchParams.set("q", trimmed);
        else url.searchParams.delete("q");
      }
      if (clearPlace) {
        url.searchParams.delete("place");
      }
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      /* ignore history issues */
    }
  }

  function handleResetToAtlas() {
    userChangedCreatorRef.current = true;
    exampleShardAbortRef.current?.abort();
    setSelectedCity("all");
    setSelectedCreator("all");
    setQuery("");
    setDraftQuery("");
    setDraftCityTouched(false);
    setDraftLens("consensus");
    setOpenPopover(null);
    setTypeaheadResponse(null);
    setLiveLensVerdict(null);
    setLiveSearchResponse(null);
    setOnlyChinaKit(false);
    setDeepLinkPlaceId(null);
    setHighlightedId(null);
    setVisibleCount(PAGE_SIZE);
    syncUrl("all", "all", "", true);
  }

  function handleInspectLiveVerdict(verdict: CleanReviewVerdictPublic) {
    setOpenPopover(null);
    setLiveLensVerdict(verdict);
    setDraftCity(verdict.city);
    setDraftCityTouched(true);
    setDraftQuery(verdict.name);
    setSelectedCity(verdict.city);
    setQuery(verdict.name);
    setDeepLinkPlaceId(verdict.slug);
    setHighlightedId(verdict.slug);
    const isDirectoryVerdict =
      verdict.source_catalog === "catalog_directory" ||
      verdict.trust_signals.source_count === 0;
    const isMainlandVerdict =
      Boolean(cityMetaById.get(verdict.city)?.isMainland) || Boolean(verdict.china_survival);
    const nextOnlyChina = isMainlandVerdict ? onlyChinaKit : false;
    if (!isMainlandVerdict) {
      setOnlyChinaKit(false);
    }
    setLiveSearchFilterKey(`${verdict.name}|${verdict.city}|${nextOnlyChina ? "1" : "0"}`);
    setLiveSearchResponse({
      status: isDirectoryVerdict ? "directory_only" : "verified",
      query: verdict.name,
      total_matches: 1,
      results: [verdict],
      suggestions: [],
      can_verify_in_app: false,
      verify_hint: null,
      verify_app_url: APP_STORE_URL,
      latency_ms: 1,
    });
    setVisibleCount(PAGE_SIZE);
    syncUrl(verdict.city, selectedCreator, verdict.name);
  }

  function handleApplyExampleSearch(preset: ExampleSearchPreset) {
    const nextQuery = pickLang(preset.query, lang);
    const nextCity = preset.cityHint || selectedCity;
    setOpenPopover(null);
    setDraftCity(nextCity);
    setDraftCityTouched(true);
    setDraftQuery(nextQuery);
    setSelectedCity(nextCity);
    setQuery(nextQuery);
    setVisibleCount(PAGE_SIZE);
    syncUrl(nextCity, selectedCreator, nextQuery);
    if (preset.cityHint && !cityShardCacheRef.current.has(preset.cityHint)) {
      exampleShardAbortRef.current?.abort();
      const controller = new AbortController();
      exampleShardAbortRef.current = controller;
      setIsLoadingCityShard(true);
      void fetchAndMergeCityShard(preset.cityHint, controller.signal)
        .catch(() => {
          /* keep initial places / remote search results */
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoadingCityShard(false);
          }
        });
    }
  }

  function handleSubmitSentence(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOpenPopover(null);
    const trimmed = draftQuery.trim();
    const wantsChina = draftLens === "china_kit";
    setOnlyChinaKit(wantsChina);

    if (trimmed.length > 0) {
      const targetCity = draftCity;
      setSelectedCity(targetCity);
      setQuery(trimmed);
      setVisibleCount(PAGE_SIZE);
      syncUrl(targetCity, selectedCreator, trimmed);
      // Warm the selected city's shard if it isn't cached yet so local queries hit immediately
      if (targetCity !== "all" && !cityShardCacheRef.current.has(targetCity)) {
        exampleShardAbortRef.current?.abort();
        const controller = new AbortController();
        exampleShardAbortRef.current = controller;
        setIsLoadingCityShard(true);
        void fetchAndMergeCityShard(targetCity, controller.signal)
          .catch(() => {
            /* ignore */
          })
          .finally(() => {
            if (!controller.signal.aborted) setIsLoadingCityShard(false);
          });
      }
      return;
    }

    setLiveSearchResponse(null);
    setLiveSearchFilterKey("");
    setDeepLinkPlaceId(null);

    if (wantsChina) {
      const targetCity = draftCityTouched && cityMetaById.get(draftCity)?.isMainland ? draftCity : "shanghai";
      setDraftCity(targetCity);
      handleSelectCity(targetCity, "");
      setOnlyChinaKit(true);
      return;
    }

    if (draftCity !== "all") {
      handleSelectCity(draftCity, "");
      return;
    }

    setQuery("");
    syncUrl("all", selectedCreator, "");

    // "All 73 cities" submitted with no query -> jump smoothly to the full city directory
    const dir = document.getElementById("explore-all-cities");
    if (dir) {
      dir.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // Debounced live typeahead search via GET /api/v1/places/search as user types in Blank 2
  useEffect(() => {
    const trimmed = draftQuery.trim();
    if (!trimmed) {
      setTypeaheadResponse(null);
      setIsLoadingTypeahead(false);
      setLiveLensVerdict(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsLoadingTypeahead(true);
      const params = new URLSearchParams();
      params.set("q", trimmed);
      if (draftCity !== "all") params.set("city", draftCity);
      if (draftLens === "china_kit") params.set("china_ready", "true");
      params.set("limit", "6");
      params.set("lang", lang);

      void fetch(`/api/v1/places/search?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      })
        .then((res) => (res.ok ? (res.json() as Promise<LiveSearchApiResponse>) : null))
        .then((payload) => {
          if (controller.signal.aborted || !payload) return;
          setTypeaheadResponse(payload);
          const lead = payload.results[0] ?? payload.suggestions[0] ?? null;
          setLiveLensVerdict(lead);
        })
        .catch(() => {
          /* keep graceful fallback when API unavailable */
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoadingTypeahead(false);
          }
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [draftQuery, draftCity, draftCityTouched, draftLens, lang]);

  const currentLiveSearchKey = `${query.trim()}|${selectedCity}|${onlyChinaKit ? "1" : "0"}|${lang}`;

  // Full live catalog search via GET /api/v1/places/search whenever an active query is entered
  useEffect(() => {
    const trimmed = query.trim();
    // Always invalidate previous live search results when filters change so stale results never linger
    setLiveSearchResponse(null);
    setLiveSearchFilterKey("");
    if (!trimmed || selectedCreator !== "all") {
      setIsLoadingLiveSearch(false);
      return;
    }

    const requestKey = `${trimmed}|${selectedCity}|${onlyChinaKit ? "1" : "0"}|${lang}`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsLoadingLiveSearch(true);
      const params = new URLSearchParams();
      params.set("q", trimmed);
      if (selectedCity !== "all") params.set("city", selectedCity);
      if (onlyChinaKit) params.set("china_ready", "true");
      params.set("limit", "24");
      params.set("lang", lang);

      void fetch(`/api/v1/places/search?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      })
        .then((res) => (res.ok ? (res.json() as Promise<LiveSearchApiResponse>) : null))
        .then((payload) => {
          if (controller.signal.aborted) return;
          if (!payload) {
            setLiveSearchResponse(null);
            setLiveSearchFilterKey("");
            return;
          }
          setLiveSearchResponse(payload);
          setLiveSearchFilterKey(requestKey);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setLiveSearchResponse(null);
            setLiveSearchFilterKey("");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoadingLiveSearch(false);
          }
        });
    }, 140);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedCity, selectedCreator, onlyChinaKit, lang]);

  // Close open fill-in-the-blank popovers on outside pointerdown or Escape
  useEffect(() => {
    if (!openPopover) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        sentenceFormRef.current &&
        !sentenceFormRef.current.contains(event.target as Node)
      ) {
        setOpenPopover(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenPopover(null);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openPopover]);

  function handleSelectCity(city: string, nextQuery?: string) {
    setSelectedCity(city);
    if (nextQuery !== undefined) {
      setQuery(nextQuery);
    }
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
    syncUrl(city, selectedCreator, nextQuery);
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

  const activeCreatorObj = useMemo(
    () =>
      selectedCreator === "all"
        ? null
        : (visibleCreators.find((c) => c.creator_handle === selectedCreator) ?? null),
    [visibleCreators, selectedCreator],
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
      ? {
          zh: "全球熱門城市",
          zhHans: "全球热门城市",
          en: "Global Cities",
          ja: "世界の人気都市",
          ko: "전 세계 인기 도시",
        }
      : { ...getCityDisplayLabel(selectedCity) };

  const activeCityText =
    lang === "zh-Hant"
      ? activeCityLabel.zh
      : lang === "zh-Hans"
        ? ("zhHans" in activeCityLabel && activeCityLabel.zhHans) || activeCityLabel.zh
        : lang === "ja"
          ? ("ja" in activeCityLabel && activeCityLabel.ja) || activeCityLabel.en
          : lang === "ko"
            ? ("ko" in activeCityLabel && activeCityLabel.ko) || activeCityLabel.en
            : activeCityLabel.en;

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

  const hasActiveFilters =
    selectedCity !== "all" ||
    selectedCreator !== "all" ||
    query.trim().length > 0 ||
    onlyChinaKit ||
    Boolean(deepLinkPlaceId);

  const isExploringResults = hasActiveFilters;

  const displayPlaces = useMemo(() => {
    let baseList = filteredPlaces;
    if (
      query.trim().length > 0 &&
      selectedCreator === "all" &&
      liveSearchResponse &&
      liveSearchFilterKey === currentLiveSearchKey &&
      (liveSearchResponse.status === "verified" || liveSearchResponse.status === "directory_only") &&
      liveSearchResponse.results.length > 0
    ) {
      const localById = new Map(places.map((p) => [p.savvy_place_id, p]));
      const merged: SocialPlaceWithLinks[] = [];
      const seen = new Set<string>();
      for (const verdict of liveSearchResponse.results) {
        if (seen.has(verdict.slug)) continue;
        seen.add(verdict.slug);
        merged.push(localById.get(verdict.slug) ?? verdictToSocialPlace(verdict));
      }
      for (const localPlace of filteredPlaces) {
        if (!seen.has(localPlace.savvy_place_id)) {
          seen.add(localPlace.savvy_place_id);
          merged.push(localPlace);
        }
      }
      baseList = merged;
    }

    if (!deepLinkPlaceId) return baseList;
    const exact = baseList.find((p) => p.savvy_place_id === deepLinkPlaceId);
    if (!exact) return baseList;
    return [exact, ...baseList.filter((p) => p.savvy_place_id !== deepLinkPlaceId)];
  }, [filteredPlaces, places, query, selectedCreator, liveSearchResponse, liveSearchFilterKey, currentLiveSearchKey, deepLinkPlaceId]);

  const unverifiedSuggestionPlaces = useMemo(() => {
    if (
      !liveSearchResponse ||
      liveSearchResponse.status !== "unverified_query" ||
      liveSearchResponse.suggestions.length === 0
    ) {
      return [];
    }
    const localById = new Map(places.map((p) => [p.savvy_place_id, p]));
    return liveSearchResponse.suggestions.map(
      (v) => localById.get(v.slug) ?? verdictToSocialPlace(v),
    );
  }, [liveSearchResponse, places]);

  const draftCityMeta = draftCity === "all" ? null : (cityMetaById.get(draftCity) ?? null);
  const draftCityLabel = draftCityMeta
    ? preferEn
      ? draftCityMeta.labelEn
      : draftCityMeta.labelZh
    : formatAllCitiesInline(cities.length, lang);
  const draftCityArtwork = draftCity === "all" ? null : getCityAtlasArtwork(draftCity);
  const blankPlaceholder = pickLang(EXPLORE_COPY.searchPlaceholder, lang);
  const blankWidthEm = measureVisualEm(draftQuery || blankPlaceholder);

  const filteredPickerCities = useMemo(() => {
    const needle = cityPickerQuery.trim().toLowerCase();
    const quickIds = new Set(quickCities.map((c) => c.id));
    const ordered = [...quickCities, ...cities.filter((c) => !quickIds.has(c.id))];
    if (!needle) return ordered.slice(0, 24);
    return ordered
      .filter(
        (c) =>
          c.labelZh.toLowerCase().includes(needle) ||
          c.labelEn.toLowerCase().includes(needle) ||
          c.id.toLowerCase().includes(needle),
      )
      .slice(0, 24);
  }, [cityPickerQuery, quickCities, cities]);

  const sentenceCtaLabel =
    draftQuery.trim().length > 0
      ? pickLang(EXPLORE_COPY.ctaCheckSpot, lang)
      : draftLens === "china_kit"
        ? pickLang(EXPLORE_COPY.ctaChinaKit, lang)
        : formatSentenceCityCta(
            draftCityLabel,
            draftCityMeta?.count ?? summary.total_places,
            draftCity === "all",
            cities.length,
            lang,
          );

  const cityBlankNode = (
    <span className="explore-blank-anchor">
      <button
        type="button"
        className="explore-blank explore-blank--city"
        aria-haspopup="listbox"
        aria-expanded={openPopover === "city"}
        aria-controls="explore-city-popover"
        onClick={() => {
          setCityPickerQuery("");
          setOpenPopover((prev) => (prev === "city" ? null : "city"));
        }}
      >
        {draftCityArtwork ? (
          <img
            className="explore-blank__avatar"
            src={draftCityArtwork.src}
            alt=""
            width={28}
            height={28}
          />
        ) : (
          <span className="explore-blank__dot" aria-hidden="true" />
        )}
        <span>{draftCityLabel}</span>
      </button>

      {openPopover === "city" && (
        <div
          id="explore-city-popover"
          className="explore-popover explore-popover--city"
          role="dialog"
          aria-label={pickLang(EXPLORE_COPY.citySelectAria, lang)}
        >
          <div className="explore-popover__search">
            <svg
              viewBox="0 0 20 20"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="9" cy="9" r="6" />
              <line x1="13.5" y1="13.5" x2="17" y2="17" />
            </svg>
            <input
              type="search"
              value={cityPickerQuery}
              onChange={(e) => setCityPickerQuery(e.target.value)}
              placeholder={pickLang(EXPLORE_COPY.cityPickerPlaceholder, lang)}
              aria-label={pickLang(EXPLORE_COPY.cityPickerPlaceholder, lang)}
              autoFocus
            />
          </div>
          <div className="explore-popover__list" role="listbox">
            <button
              type="button"
              role="option"
              aria-selected={draftCity === "all"}
              className={`explore-popover__option${draftCity === "all" ? " is-selected" : ""}`}
              onClick={() => {
                setDraftCity("all");
                setDraftCityTouched(true);
                setOpenPopover(null);
              }}
            >
              <span className="explore-popover__option-main">
                <span className="explore-popover__globe-dot" aria-hidden="true" />
                <span>{formatAllCitiesInline(cities.length, lang)}</span>
              </span>
              <span className="explore-popover__option-meta">
                {summary.total_places.toLocaleString("en-US")}
              </span>
            </button>
            {filteredPickerCities.map((city) => {
              const art = getCityAtlasArtwork(city.id);
              const selected = draftCity === city.id;
              return (
                <button
                  key={city.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`explore-popover__option${selected ? " is-selected" : ""}`}
                  onClick={() => {
                    setDraftCity(city.id);
                    setDraftCityTouched(true);
                    setOpenPopover(null);
                  }}
                >
                  <span className="explore-popover__option-main">
                    {art ? (
                      <img
                        className="explore-popover__thumb"
                        src={art.src}
                        alt=""
                        width={24}
                        height={24}
                      />
                    ) : (
                      <span className="explore-popover__globe-dot" aria-hidden="true" />
                    )}
                    <span>{preferEn ? city.labelEn : city.labelZh}</span>
                  </span>
                  <span className="explore-popover__option-meta">{city.count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </span>
  );

  const queryBlankNode = (
    <span className="explore-blank-anchor explore-blank-anchor--input">
      <input
        ref={searchInputRef}
        type="search"
        className={`explore-blank-input${draftQuery.length === 0 ? " is-placeholder" : ""}`}
        value={draftQuery}
        style={{ width: `${blankWidthEm}em` }}
        onFocus={() => setOpenPopover("query")}
        onClick={() => setOpenPopover("query")}
        onChange={(event) => {
          setDraftQuery(event.target.value);
        }}
        placeholder={blankPlaceholder}
        aria-label={pickLang(EXPLORE_COPY.searchAria, lang)}
        aria-expanded={openPopover === "query"}
        aria-controls="explore-query-popover"
        autoComplete="off"
      />

      {openPopover === "query" && (
        <div
          id="explore-query-popover"
          className="explore-popover explore-popover--query"
          role="dialog"
          aria-label={pickLang(EXPLORE_COPY.trySearching, lang)}
        >
          {draftQuery.trim().length > 0 ? (
            <>
              <p className="explore-popover__heading">
                {isLoadingTypeahead
                  ? pickLang(EXPLORE_COPY.liveSearching, lang)
                  : (typeaheadResponse?.status === "verified" ||
                        typeaheadResponse?.status === "directory_only") &&
                      typeaheadResponse.results.length > 0
                    ? `${pickLang(EXPLORE_COPY.liveMatchesHeading, lang)} (${typeaheadResponse.total_matches})`
                    : pickLang(EXPLORE_COPY.unverifiedPopoverHint, lang)}
              </p>
              <div className="explore-popover__list" role="listbox">
                {((typeaheadResponse?.status === "verified" ||
                  typeaheadResponse?.status === "directory_only") &&
                typeaheadResponse.results.length > 0
                  ? typeaheadResponse.results
                  : typeaheadResponse?.suggestions ?? []
                ).map((item) => {
                  const cityLabelText = preferEn ? item.city_label.en : item.city_label.zh;
                  const dishHint = item.must_order[0] || item.transit_exit || null;
                  const isDirectoryItem =
                    item.source_catalog === "catalog_directory" ||
                    item.trust_signals.source_count === 0;
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      role="option"
                      aria-selected={liveLensVerdict?.slug === item.slug}
                      className="explore-popover__option explore-popover__option--live"
                      onMouseEnter={() => setLiveLensVerdict(item)}
                      onFocus={() => setLiveLensVerdict(item)}
                      onClick={() => handleInspectLiveVerdict(item)}
                    >
                      <span className="explore-popover__live-main">
                        <span className="explore-popover__live-name">{item.name}</span>
                        <span className="explore-popover__live-sub">
                          {cityLabelText}
                          {dishHint ? ` · ${dishHint}` : ""}
                        </span>
                      </span>
                      <span className="explore-popover__option-meta">
                        {isDirectoryItem
                          ? pickLang(
                              {
                                "zh-Hant": "地圖目錄",
                                "zh-Hans": "地图目录",
                                en: "Directory",
                                ja: "未検証",
                                ko: "디렉토리",
                              },
                              lang,
                            )
                          : item.trust_signals.sponsored_filtered > 0
                            ? `-${item.trust_signals.sponsored_filtered} PR`
                            : `${item.trust_signals.creator_count}✓`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <p className="explore-popover__heading">
                {pickLang(EXPLORE_COPY.trySearching, lang)}
              </p>
              <div className="explore-popover__list" role="listbox">
                {EXAMPLE_SEARCH_PRESETS.map((preset) => {
                  const hintCity = cityMetaById.get(preset.cityHint);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      className="explore-popover__option explore-example-btn"
                      onClick={() => handleApplyExampleSearch(preset)}
                    >
                      <span className="explore-popover__option-main">
                        <span>{pickLang(preset.label, lang)}</span>
                      </span>
                      {hintCity && (
                        <span className="explore-popover__option-meta">
                          {preferEn ? hintCity.labelEn : hintCity.labelZh}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </span>
  );

  const lensBlankLabel =
    draftLens === "china_kit"
      ? pickLang(EXPLORE_COPY.lensChinaKit, lang)
      : pickLang(EXPLORE_COPY.lensConsensus, lang);

  const lensBlankNode = (
    <span className="explore-blank-anchor">
      <button
        type="button"
        className="explore-blank explore-blank--lens"
        aria-haspopup="listbox"
        aria-expanded={openPopover === "lens"}
        aria-controls="explore-lens-popover"
        onClick={() => setOpenPopover((prev) => (prev === "lens" ? null : "lens"))}
      >
        {lensBlankLabel}
      </button>

      {openPopover === "lens" && (
        <div
          id="explore-lens-popover"
          className="explore-popover explore-popover--lens"
          role="dialog"
          aria-label={pickLang(EXPLORE_COPY.lensPickerAria, lang)}
        >
          <div className="explore-popover__list" role="listbox">
            <button
              type="button"
              role="option"
              aria-selected={draftLens === "consensus"}
              className={`explore-popover__option${draftLens === "consensus" ? " is-selected" : ""}`}
              onClick={() => {
                setDraftLens("consensus");
                setOpenPopover(null);
              }}
            >
              <span className="explore-popover__option-main">
                <span>{pickLang(EXPLORE_COPY.lensConsensus, lang)}</span>
              </span>
            </button>
            <button
              type="button"
              role="option"
              aria-selected={draftLens === "china_kit"}
              className={`explore-popover__option${draftLens === "china_kit" ? " is-selected" : ""}`}
              onClick={() => {
                setDraftLens("china_kit");
                if (draftCity === "all" || !cityMetaById.get(draftCity)?.isMainland) {
                  setDraftCity("shanghai");
                  setDraftCityTouched(true);
                }
                setOpenPopover(null);
              }}
            >
              <span className="explore-popover__option-main">
                <span>{pickLang(EXPLORE_COPY.lensChinaKitFull, lang)}</span>
              </span>
            </button>
            <div className="explore-popover__divider" role="separator" />
            <a className="explore-popover__option" href={hrefWithLang("/metro", lang)}>
              <span className="explore-popover__option-main">
                <span
                  className="explore-metro-bridge__dot explore-metro-bridge__dot--taipei"
                  aria-hidden="true"
                />
                <span>{formatTaipeiLensOption(taipeiMetroCount, lang)}</span>
              </span>
              <span className="explore-popover__option-meta" aria-hidden="true">
                →
              </span>
            </a>
            <a className="explore-popover__option" href={hrefWithLang("/shanghai", lang)}>
              <span className="explore-popover__option-main">
                <span
                  className="explore-metro-bridge__dot explore-metro-bridge__dot--shanghai"
                  aria-hidden="true"
                />
                <span>{formatShanghaiLensOption(shanghaiMetroCount, lang)}</span>
              </span>
              <span className="explore-popover__option-meta" aria-hidden="true">
                →
              </span>
            </a>
          </div>
        </div>
      )}
    </span>
  );

  return (
    <main className="guide-shell explore-shell" lang={lang}>
      {!isExploringResults ? (
        <section className="explore-hero-stage" aria-label={pickLang(EXPLORE_COPY.filterAria, lang)}>
          <form
            ref={sentenceFormRef}
            className="explore-hero-stage__copy explore-sentence-form"
            onSubmit={handleSubmitSentence}
          >
            <h1 className="explore-sentence">
              {lang === "en" ? (
                <>
                  Check {queryBlankNode}
                  <br />
                  in {cityBlankNode}
                  <br />
                  for {lensBlankNode}.
                </>
              ) : lang === "ja" ? (
                <>
                  {cityBlankNode} で見つけた
                  <br />
                  {queryBlankNode} の
                  <br />
                  {lensBlankNode} を調べる。
                </>
              ) : lang === "ko" ? (
                <>
                  {cityBlankNode}에서 본
                  <br />
                  {queryBlankNode}의
                  <br />
                  {lensBlankNode} 확인하기.
                </>
              ) : (
                <>
                  我想在 {cityBlankNode}
                  <br />
                  查 {queryBlankNode}，
                  <br />
                  看 {lensBlankNode}。
                </>
              )}
            </h1>

            <p className="explore-sentence-whisper">
              {formatWhisperMeta(summary, cities.length, lang)}
            </p>

            <div className="explore-sentence-actions">
              <button type="submit" className="explore-sentence-cta">
                <span>{sentenceCtaLabel}</span>
                <span aria-hidden="true">↗</span>
              </button>
            </div>
          </form>

          <div className="explore-hero-stage__lens">
            <TrustLensStage
              lang={lang}
              liveVerdict={liveLensVerdict}
              liveLatencyMs={typeaheadResponse?.latency_ms ?? null}
              onInspectPlace={(verdict) => handleInspectLiveVerdict(verdict)}
            />
          </div>
        </section>
      ) : (
        <>
          <header className="explore-masthead">
            <h1 className="explore-masthead__title">{pickLang(EXPLORE_COPY.title, lang)}</h1>
            <p className="explore-masthead__lead">{pickLang(EXPLORE_COPY.lead, lang)}</p>
            <div className="explore-masthead__subrow">
              <p className="explore-masthead__meta">
                {formatMastheadMeta(summary, cities.length, lang)}
              </p>
              <div className="explore-masthead__shortcuts">
                <a className="explore-metro-bridge" href={hrefWithLang("/metro", lang)}>
                  <span className="explore-metro-bridge__dot explore-metro-bridge__dot--taipei" aria-hidden="true" />
                  <span>{formatTaipeiQuickLink(taipeiMetroCount, lang)}</span>
                </a>
                <a className="explore-metro-bridge" href={hrefWithLang("/shanghai", lang)}>
                  <span className="explore-metro-bridge__dot explore-metro-bridge__dot--shanghai" aria-hidden="true" />
                  <span>{formatShanghaiQuickLink(shanghaiMetroCount, lang)}</span>
                </a>
              </div>
            </div>
          </header>

          <section
            className="explore-atlas-rail"
            role="group"
            aria-label={pickLang(EXPLORE_COPY.quickCitiesAria, lang)}
          >
            <button
              type="button"
              className="explore-city-tile explore-city-tile--all"
              aria-pressed={selectedCity === "all"}
              onClick={() => handleSelectCity("all")}
            >
              <svg
                className="explore-city-tile__grid"
                viewBox="0 0 160 156"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M32 0v156M80 0v156M128 0v156M0 39h160M0 78h160M0 117h160"
                  stroke="currentColor"
                  strokeOpacity="0.1"
                  strokeWidth="1"
                />
                <rect
                  x="104"
                  y="16"
                  width="38"
                  height="38"
                  rx="10"
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
                <circle cx="123" cy="35" r="4" fill="currentColor" fillOpacity="0.32" />
              </svg>
              <span className="explore-city-tile__all-body">
                <span className="explore-city-tile__all-sub">
                  {cities.length} {pickLang(EXPLORE_COPY.citiesCountUnit, lang)}
                </span>
                <span className="explore-city-tile__name">{pickLang(EXPLORE_COPY.allShort, lang)}</span>
                <span className="explore-city-tile__count">
                  {summary.total_places.toLocaleString("en-US")}
                </span>
              </span>
            </button>

            {quickCities.map((city, idx) => {
              const artwork = getCityAtlasArtwork(city.id);
              const isSelected = selectedCity === city.id;
              return (
                <button
                  key={city.id}
                  type="button"
                  className="explore-city-tile explore-city-tile--photo"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectCity(city.id)}
                >
                  {artwork && (
                    <img
                      className="explore-city-tile__img"
                      src={artwork.src}
                      alt={preferEn ? artwork.altEn : artwork.altZh}
                      width={440}
                      height={248}
                      loading={idx < 4 ? "eager" : "lazy"}
                      decoding="async"
                    />
                  )}
                  <span className="explore-city-tile__scrim" aria-hidden="true" />
                  <span className="explore-city-tile__caption">
                    <span className="explore-city-tile__name">
                      {preferEn ? city.labelEn : city.labelZh}
                    </span>
                    <span className="explore-city-tile__count">{city.count}</span>
                  </span>
                </button>
              );
            })}
          </section>

          <section
            id="explore-workbench"
            className="explore-workbench"
            aria-label={pickLang(EXPLORE_COPY.filterAria, lang)}
          >
            <div className="explore-workbench__row">
              <div className="explore-search-bar">
                <svg
                  className="explore-search-icon"
                  viewBox="0 0 20 20"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="9" r="6" />
                  <line x1="13.5" y1="13.5" x2="17" y2="17" />
                </svg>
                <input
                  ref={searchInputRef}
                  type="search"
                  className="explore-search"
                  value={query}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setQuery(nextValue);
                    setVisibleCount(PAGE_SIZE);
                    syncUrl(selectedCity, selectedCreator, nextValue);
                  }}
                  placeholder={pickLang(EXPLORE_COPY.activeSearchPlaceholder, lang)}
                  aria-label={pickLang(EXPLORE_COPY.searchAria, lang)}
                />
                {query.length > 0 && (
                  <button
                    type="button"
                    className="explore-search-clear"
                    aria-label={pickLang(EXPLORE_COPY.clearSearch, lang)}
                    onClick={() => {
                      setQuery("");
                      setVisibleCount(PAGE_SIZE);
                      syncUrl(selectedCity, selectedCreator, "");
                    }}
                  >
                    ×
                  </button>
                )}
              </div>

              <select
                className="explore-select"
                value={selectedCity}
                onChange={(event) => handleSelectCity(event.target.value)}
                aria-label={pickLang(EXPLORE_COPY.citySelectAria, lang)}
              >
                <option value="all">
                  {pickLang(EXPLORE_COPY.allCities, lang)} ({summary.total_places})
                </option>
                {regionGroups.map(({ region, cities: groupCities }) => (
                  <optgroup
                    key={region.id}
                    label={preferEn ? region.labelEn : `${region.labelZh} (${region.labelEn})`}
                  >
                    {groupCities.map((city) => (
                      <option key={city.id} value={city.id}>
                        {preferEn ? city.labelEn : `${city.labelZh} ${city.labelEn}`} ({city.count})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              <select
                className="explore-select"
                value={selectedCreator}
                onChange={(event) => handleSelectCreator(event.target.value)}
                aria-label={pickLang(EXPLORE_COPY.creatorSelectAria, lang)}
              >
                <option value="all">{pickLang(EXPLORE_COPY.allCreators, lang)}</option>
                {visibleCreators.map((creator) => {
                  const count = creatorCounts.get(creator.creator_handle) ?? 0;
                  const nameSuffix =
                    creator.display_name && creator.display_name !== creator.creator_handle
                      ? ` · ${creator.display_name}`
                      : "";
                  return (
                    <option key={creator.creator_handle} value={creator.creator_handle}>
                      {creator.creator_handle}
                      {nameSuffix} ({count})
                    </option>
                  );
                })}
              </select>

              {(hasMainlandInView || onlyChinaKit) && (
                <button
                  type="button"
                  className="explore-kit-toggle"
                  aria-pressed={onlyChinaKit}
                  onClick={() => setOnlyChinaKit((prev) => !prev)}
                >
                  {pickLang(EXPLORE_COPY.chinaKitOnly, lang)}
                </button>
              )}
            </div>
          </section>
        </>
      )}

      {!isExploringResults ? (
        <>
          <section
            className="explore-atlas-section"
            aria-labelledby="explore-featured-cities-heading"
          >
            <div className="explore-atlas-section__head">
              <h2
                id="explore-featured-cities-heading"
                className="explore-atlas-section__title"
              >
                {pickLang(EXPLORE_COPY.featuredCitiesHeading, lang)}
              </h2>
              <a className="explore-atlas-section__more" href="#explore-all-cities">
                {formatBrowseAllCitiesLink(cities.length, lang)}
              </a>
            </div>

            <div
              className="explore-atlas-gallery"
              role="group"
              aria-label={pickLang(EXPLORE_COPY.quickCitiesAria, lang)}
            >
              {quickCities.map((city, idx) => {
                const artwork = getCityAtlasArtwork(city.id);
                return (
                  <button
                    key={city.id}
                    type="button"
                    className="explore-atlas-card"
                    onClick={() => handleSelectCity(city.id)}
                  >
                    {artwork && (
                      <img
                        className="explore-atlas-card__img"
                        src={artwork.src}
                        alt={preferEn ? artwork.altEn : artwork.altZh}
                        width={672}
                        height={420}
                        loading={idx < 4 ? "eager" : "lazy"}
                        decoding="async"
                      />
                    )}
                    <span className="explore-atlas-card__scrim" aria-hidden="true" />
                    <span className="explore-atlas-card__caption">
                      <span className="explore-atlas-card__name">
                        {preferEn ? city.labelEn : city.labelZh}
                      </span>
                      <span className="explore-atlas-card__count">
                        {formatCitySpotsCount(city.count, lang)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section
            className="explore-metro-cards"
            aria-label={pickLang(EXPLORE_COPY.metroBridgesAria, lang)}
          >
            <a className="explore-metro-card" href={hrefWithLang("/metro", lang)}>
              <div className="explore-metro-card__copy">
                <span className="explore-metro-card__title">
                  <span
                    className="explore-metro-bridge__dot explore-metro-bridge__dot--taipei"
                    aria-hidden="true"
                  />
                  <span>{formatTaipeiQuickLink(taipeiMetroCount, lang)}</span>
                </span>
                <p className="explore-metro-card__desc">
                  {pickLang(EXPLORE_COPY.taipeiBridgeDesc, lang)}
                </p>
              </div>
              <div className="explore-metro-card__media" aria-hidden="true">
                <img
                  src="/assets/editorial/metro-taipei-banner.webp"
                  alt=""
                  width={336}
                  height={189}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </a>

            <a className="explore-metro-card" href={hrefWithLang("/shanghai", lang)}>
              <div className="explore-metro-card__copy">
                <span className="explore-metro-card__title">
                  <span
                    className="explore-metro-bridge__dot explore-metro-bridge__dot--shanghai"
                    aria-hidden="true"
                  />
                  <span>{formatShanghaiQuickLink(shanghaiMetroCount, lang)}</span>
                </span>
                <p className="explore-metro-card__desc">
                  {pickLang(EXPLORE_COPY.shanghaiBridgeDesc, lang)}
                </p>
              </div>
              <div className="explore-metro-card__media" aria-hidden="true">
                <img
                  src="/assets/editorial/metro-shanghai-banner.webp"
                  alt=""
                  width={336}
                  height={189}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </a>
          </section>

          <section
            className="explore-agent-strip"
            aria-label={pickLang(EXPLORE_COPY.agentStripTitle, lang)}
          >
            <div className="explore-agent-strip__copy">
              <p className="explore-agent-strip__title">
                <svg
                  className="explore-agent-strip__spark"
                  viewBox="0 0 16 16"
                  width="14"
                  height="14"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M8 1.25c.45 2.9 1.85 4.3 4.75 4.75-2.9.45-4.3 1.85-4.75 4.75-.45-2.9-1.85-4.3-4.75-4.75 2.9-.45 4.3-1.85 4.75-4.75Z" />
                </svg>
                <span>{pickLang(EXPLORE_COPY.agentStripTitle, lang)}</span>
              </p>
              <p className="explore-agent-strip__desc">
                {pickLang(EXPLORE_COPY.agentStripBody, lang)}
              </p>
            </div>
            <a className="explore-agent-strip__cta" href="/docs">
              {pickLang(EXPLORE_COPY.agentStripCta, lang)}
            </a>
          </section>
        </>
      ) : (
        <>
          {mapPins.length > 0 && (
            <section
              className={`explore-minimap${minimapOpen ? " is-open" : ""}`}
              aria-label={pickLang(
                {
                  "zh-Hant": "城市座標總覽",
                  "zh-Hans": "城市坐标总览",
                  en: "City pin overview",
                  ja: "都市ピン一覧",
                  ko: "도시 핀 개요",
                },
                lang,
              )}
            >
              <div className="explore-minimap__head">
                <h2 className="explore-minimap__title">
                  {lang === "en"
                    ? `${activeCityLabel.en} verified pins (${mapPins.length})`
                    : lang === "ja"
                      ? `${activeCityText} 認証済みピン（${mapPins.length}件）`
                      : lang === "ko"
                        ? `${activeCityText} 검증된 장소 핀 (${mapPins.length}곳)`
                        : lang === "zh-Hans"
                          ? `${activeCityText}无广核实点位（${mapPins.length} 处）`
                          : `${activeCityLabel.zh}無業配核實點位（${mapPins.length} 處）`}
                </h2>
                <button
                  type="button"
                  className="explore-minimap__toggle"
                  aria-expanded={minimapOpen}
                  aria-controls="explore-minimap-canvas"
                  onClick={() => setMinimapOpen((prev) => !prev)}
                >
                  {minimapOpen
                    ? pickLang(
                        {
                          "zh-Hant": "收合座標圖",
                          "zh-Hans": "收起坐标图",
                          en: "Hide pin map",
                          ja: "マップを閉じる",
                          ko: "지도 접기",
                        },
                        lang,
                      )
                    : pickLang(
                        {
                          "zh-Hant": "展開座標圖",
                          "zh-Hans": "展开坐标图",
                          en: "Show pin map",
                          ja: "マップを開く",
                          ko: "지도 펼치기",
                        },
                        lang,
                      )}
                </button>
              </div>
              {minimapOpen && (
                <svg
                  id="explore-minimap-canvas"
                  className="explore-minimap__svg"
                  viewBox="0 0 640 220"
                  role="img"
                  aria-label={pickLang(
                    {
                      "zh-Hant": `${activeCityLabel.zh} ${mapPins.length} 處核實地點相對位置示意圖`,
                      "zh-Hans": `${activeCityText} ${mapPins.length} 处核实地点相对位置示意图`,
                      en: `Relative map coordinates of ${mapPins.length} verified places in ${activeCityLabel.en}`,
                      ja: `${activeCityText}の認証済みスポット${mapPins.length}件の位置マップ`,
                      ko: `${activeCityText} 검증된 장소 ${mapPins.length}곳의 상대 위치 지도`,
                    },
                    lang,
                  )}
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
                          r={isSelected ? 8.5 : 6}
                          fill={
                            isSelected
                              ? "var(--savvy-focus, #c93b1e)"
                              : "var(--savvy-primary, #111111)"
                          }
                          stroke="var(--savvy-canvas, #ffffff)"
                          strokeWidth="2"
                        />
                        <text x="11" y="4">
                          {place.canonical_name.slice(0, 10)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
            </section>
          )}

          <div className="explore-results-meta" role="status">
            <span className="explore-results-meta__count">
              {isLoadingCityShard
                ? lang === "en"
                  ? `Loading ${activeCityLabel.en} verified spots...`
                  : lang === "ja"
                    ? `${activeCityText}の認証済みスポットを読み込み中…`
                    : lang === "ko"
                      ? `${activeCityText} 검증된 장소 불러오는 중…`
                      : lang === "zh-Hans"
                        ? `加载 ${activeCityText} 无广核实地点中…`
                        : `載入 ${activeCityLabel.zh} 無業配核實地點中…`
                : isResolvingCreatorParam || isLoadingCreatorShards
                  ? lang === "en"
                    ? `Loading ${selectedCreator !== "all" ? selectedCreator : "creator"} verified spots...`
                    : lang === "ja"
                      ? `${selectedCreator !== "all" ? selectedCreator : "クリエイター"}のスポットを読み込み中…`
                      : lang === "ko"
                        ? `${selectedCreator !== "all" ? selectedCreator : "크리에이터"} 장소 불러오는 중…`
                        : lang === "zh-Hans"
                          ? `加载 ${selectedCreator !== "all" ? selectedCreator : "创作者"} 无广核实地点中…`
                          : `載入 ${selectedCreator !== "all" ? selectedCreator : "創作者"} 無業配核實地點中…`
                  : lang === "en"
                    ? `Showing ${displayPlaces.length} verified ${displayPlaces.length === 1 ? "place" : "places"}`
                    : lang === "ja"
                      ? `認証済みスポット ${displayPlaces.length}件を表示中`
                      : lang === "ko"
                        ? `검증된 장소 ${displayPlaces.length}곳 표시 중`
                        : lang === "zh-Hans"
                          ? `当前显示 ${displayPlaces.length} 处无广核实地点`
                          : `目前顯示 ${displayPlaces.length} 處無業配核實地點`}
            </span>

            <div className="explore-active-filters">
              {selectedCreator !== "all" && (
                <button
                  type="button"
                  className="explore-pill explore-active-chip"
                  aria-pressed="true"
                  onClick={() => handleSelectCreator("all")}
                >
                  <span>
                    {activeCreatorObj ? activeCreatorObj.creator_handle : selectedCreator}
                    {activeCreatorObj?.display_name &&
                    activeCreatorObj.display_name !== activeCreatorObj.creator_handle
                      ? ` (${activeCreatorObj.display_name})`
                      : ""}
                  </span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
              <button
                type="button"
                className="explore-reset-btn"
                onClick={handleResetToAtlas}
              >
                {pickLang(EXPLORE_COPY.resetFilters, lang)}
              </button>
            </div>
          </div>

          {displayPlaces.length === 0 ? (
            !(
              liveSearchResponse?.status === "unverified_query" &&
              !isLoadingLiveSearch &&
              query.trim().length > 0
            ) &&
            (isLoadingCityShard ||
              isResolvingCreatorParam ||
              isLoadingCreatorShards ||
              isLoadingLiveSearch ||
              (isLoadingRemote && !liveSearchResponse)) ? (
              <div className="explore-empty">
                <p>{pickLang(EXPLORE_COPY.loadingPlaces, lang)}</p>
              </div>
            ) : query.trim().length > 0 ? (
              <section className="explore-unverified" aria-live="polite">
                <div className="explore-unverified__card">
                  <h2 className="explore-unverified__title">
                    「{query.trim()}」{pickLang(EXPLORE_COPY.unverifiedHeading, lang)}
                  </h2>
                  <p className="explore-unverified__body">
                    {liveSearchResponse?.verify_hint || pickLang(EXPLORE_COPY.unverifiedHint, lang)}
                  </p>
                  <div className="explore-unverified__actions">
                    <a
                      className="explore-card__save-btn"
                      href={liveSearchResponse?.verify_app_url || APP_STORE_URL}
                      data-swap="appstore-url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {pickLang(EXPLORE_COPY.unverifiedCta, lang)}
                    </a>
                    <button
                      type="button"
                      className="explore-reset-btn"
                      onClick={handleResetToAtlas}
                    >
                      {pickLang(EXPLORE_COPY.resetFilters, lang)}
                    </button>
                  </div>
                </div>

                {unverifiedSuggestionPlaces.length > 0 && (
                  <div className="explore-unverified__suggestions">
                    <p className="explore-unverified__sub">
                      {pickLang(EXPLORE_COPY.unverifiedSuggestions, lang)}
                    </p>
                    <div className="explore-grid">
                      {unverifiedSuggestionPlaces.slice(0, 4).map((place) => {
                        const cityLabel = getCityDisplayLabel(place.city);
                        const cityArtwork = getCityAtlasArtwork(place.city);
                        const locationLine = place.nearest_transit || place.address || null;
                        const hasPlacePage = isVerifiedPlacePageEligible(place);
                        return (
                          <article key={place.savvy_place_id} className="explore-card">
                            <header className="explore-plate">
                              <div className="explore-plate__info">
                                <p className="explore-card__meta">
                                  {preferEn ? cityLabel.en : cityLabel.zh}
                                  {place.district ? ` · ${place.district}` : ""}
                                </p>
                                <h3 className="explore-card__title">
                                  {hasPlacePage ? (
                                    <a
                                      className="explore-card__title-link"
                                      href={`/place/${place.savvy_place_id}`}
                                    >
                                      {place.canonical_name}
                                    </a>
                                  ) : (
                                    place.canonical_name
                                  )}
                                </h3>
                                {locationLine && (
                                  <p className="explore-plate__transit">
                                    <span>{locationLine}</span>
                                  </p>
                                )}
                              </div>
                              {cityArtwork && (
                                <div className="explore-plate__stamp" aria-hidden="true">
                                  <span className="explore-plate__pin-medallion">
                                    <img
                                      src={cityArtwork.src}
                                      alt=""
                                      width={112}
                                      height={112}
                                      loading="lazy"
                                      decoding="async"
                                    />
                                  </span>
                                </div>
                              )}
                            </header>
                            <div className="explore-card__body">
                              <UnbiasedConsensus
                                savvyPlaceId={place.savvy_place_id}
                                regionJurisdiction={place.region_jurisdiction}
                                consensus={place.unbiased_consensus}
                                links={place.links}
                                lang={lang}
                              />
                              <div className="explore-card__actions">
                                <div className="explore-card__action-links">
                                  {hasPlacePage && (
                                    <a
                                      className="explore-card__action-link"
                                      href={`/place/${place.savvy_place_id}`}
                                    >
                                      {pickLang(EXPLORE_COPY.placeDetail, lang)}
                                    </a>
                                  )}
                                  <a
                                    className="explore-card__action-link"
                                    href={buildAppleMapsLink(place)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {pickLang(EXPLORE_COPY.appleMaps, lang)}
                                  </a>
                                </div>
                                <a
                                  className="explore-card__save-btn"
                                  href={APP_STORE_URL}
                                  data-swap="appstore-url"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {pickLang(EXPLORE_COPY.openInSavvy, lang)}
                                </a>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            ) : (
              <div className="explore-empty">
                <p>{pickLang(EXPLORE_COPY.emptyState, lang)}</p>
              </div>
            )
          ) : (
            <>
              <div className="explore-grid">
                {displayPlaces.slice(0, visibleCount).map((place, index) => {
              const cityLabel = getCityDisplayLabel(place.city);
              const categoryLabel =
                EXPLORE_CATEGORY_LABELS[place.category] ?? EXPLORE_CATEGORY_LABELS.other;
              const secondaryName = preferEn
                ? place.localized_names.zh_hant ?? place.localized_names.zh_hans
                : place.localized_names.en;
              const displayName = preferEn
                ? place.localized_names.en ?? place.canonical_name
                : lang === "zh-Hans"
                  ? place.localized_names.zh_hans ??
                    place.localized_names.zh_hant ??
                    place.canonical_name
                  : place.localized_names.zh_hant ?? place.canonical_name;

              const trustTierBadge =
                place.unbiased_consensus.source_count === 0
                  ? pickLang(
                      {
                        "zh-Hant": "地圖收錄 · 尚無實測",
                        "zh-Hans": "地图收录 · 尚无实测",
                        en: "Directory · unreviewed",
                        ja: "マップ収録・未検証",
                        ko: "지도 수록 · 미검증",
                      },
                      lang,
                    )
                  : place.unbiased_consensus.creator_count >= 2
                    ? pickLang(
                        {
                          "zh-Hant": "多來源共識",
                          "zh-Hans": "多来源共识",
                          en: "Multi-source",
                          ja: "複数ソース一致",
                          ko: "다중 출처 일치",
                        },
                        lang,
                      )
                    : pickLang(
                        {
                          "zh-Hant": "單一來源參考",
                          "zh-Hans": "单一来源参考",
                          en: "1 external ref",
                          ja: "外部参考1件",
                          ko: "외부 참고 1건",
                        },
                        lang,
                      );

              const metaParts = [
                preferEn ? cityLabel.en : cityLabel.zh,
                place.district || null,
                pickCatLabel(categoryLabel, lang),
                trustTierBadge,
                place.region_jurisdiction === "CN_MAINLAND"
                  ? pickLang(EXPLORE_COPY.cnTag, lang)
                  : null,
              ].filter(Boolean);

              const hasPlacePage = isVerifiedPlacePageEligible(place);
              const cityArtwork = getCityAtlasArtwork(place.city);
              const coordLabel = formatCoordPair(place.canonical_wgs84);
              const locationLine = place.nearest_transit || place.address || null;
              const hasSecondaryFacts = Boolean(
                (place.nearest_transit && place.address) ||
                  place.place_info?.opening_hours ||
                  place.place_info?.phone ||
                  place.place_info?.website ||
                  (place.place_info?.official_socials?.length ?? 0) > 0,
              );
              const venuePreview =
                place.place_info?.opening_hours ||
                (place.nearest_transit && place.address ? place.address : null) ||
                place.place_info?.phone ||
                null;

              return (
                <article
                  key={place.savvy_place_id}
                  id={place.savvy_place_id}
                  className={`explore-card${highlightedId === place.savvy_place_id ? " explore-card--active" : ""}`}
                >
                  {place.cover_image?.url ? (
                    <>
                      <figure className="explore-card__media">
                        <img
                          src={place.cover_image.url}
                          alt={displayName}
                          loading={index < 4 ? "eager" : "lazy"}
                          decoding="async"
                          width={800}
                          height={500}
                        />
                        <span className="explore-card__media-scrim" aria-hidden="true" />
                        <span className="explore-card__media-pin">
                          <span className="explore-card__pin-dot" aria-hidden="true" />
                          <span>
                            {preferEn ? cityLabel.en : cityLabel.zh}
                            {place.district ? ` · ${place.district}` : ""}
                          </span>
                        </span>
                        {place.cover_image.source === "wikimedia_commons" &&
                          place.cover_image.attribution && (
                            <figcaption className="explore-card__credit">
                              {place.cover_image.attribution}
                            </figcaption>
                          )}
                      </figure>

                      <div className="explore-card__head explore-card__head--photo">
                        <p className="explore-card__meta">{metaParts.join(" · ")}</p>
                        <h2 className="explore-card__title">
                          {hasPlacePage ? (
                            <a
                              className="explore-card__title-link"
                              href={`/place/${place.savvy_place_id}`}
                            >
                              {displayName}
                            </a>
                          ) : (
                            displayName
                          )}
                        </h2>
                        {secondaryName && secondaryName !== displayName && (
                          <p className="explore-card__sub">{secondaryName}</p>
                        )}
                        {locationLine && (
                          <p className="explore-plate__transit">
                            <svg
                              viewBox="0 0 16 16"
                              width="14"
                              height="14"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M8 14s4.5-4.1 4.5-7.6a4.5 4.5 0 1 0-9 0C3.5 9.9 8 14 8 14Z" />
                              <circle cx="8" cy="6.4" r="1.5" />
                            </svg>
                            <span>{locationLine}</span>
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <header className="explore-plate">
                      <svg
                        className="explore-plate__grid"
                        viewBox="0 0 420 128"
                        fill="none"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M70 0v128M140 0v128M210 0v128M280 0v128M350 0v128M0 42h420M0 84h420"
                          stroke="currentColor"
                          strokeOpacity="0.06"
                          strokeWidth="1"
                        />
                      </svg>
                      <div className="explore-plate__info">
                        <p className="explore-card__meta">{metaParts.join(" · ")}</p>
                        <h2 className="explore-card__title">
                          {hasPlacePage ? (
                            <a
                              className="explore-card__title-link"
                              href={`/place/${place.savvy_place_id}`}
                            >
                              {displayName}
                            </a>
                          ) : (
                            displayName
                          )}
                        </h2>
                        {secondaryName && secondaryName !== displayName && (
                          <p className="explore-card__sub">{secondaryName}</p>
                        )}
                        {locationLine && (
                          <p className="explore-plate__transit">
                            <svg
                              viewBox="0 0 16 16"
                              width="14"
                              height="14"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M8 14s4.5-4.1 4.5-7.6a4.5 4.5 0 1 0-9 0C3.5 9.9 8 14 8 14Z" />
                              <circle cx="8" cy="6.4" r="1.5" />
                            </svg>
                            <span>{locationLine}</span>
                          </p>
                        )}
                      </div>

                      <div className="explore-plate__stamp" aria-hidden="true">
                        {cityArtwork ? (
                          <span className="explore-plate__pin-medallion">
                            <img
                              src={cityArtwork.src}
                              alt=""
                              width={112}
                              height={112}
                              loading={index < 4 ? "eager" : "lazy"}
                              decoding="async"
                            />
                          </span>
                        ) : (
                          <span className="explore-plate__scallop">
                            <svg viewBox="0 0 56 56" width="52" height="52" fill="none">
                              <path
                                d="M10 4.5h6a3.5 3.5 0 0 0 7 0h10a3.5 3.5 0 0 0 7 0h6A5.5 5.5 0 0 1 51.5 10v6a3.5 3.5 0 0 0 0 7v10a3.5 3.5 0 0 0 0 7v6A5.5 5.5 0 0 1 46 51.5h-6a3.5 3.5 0 0 0-7 0H23a3.5 3.5 0 0 0-7 0h-6A5.5 5.5 0 0 1 4.5 46v-6a3.5 3.5 0 0 0 0-7V23a3.5 3.5 0 0 0 0-7v-6A5.5 5.5 0 0 1 10 4.5Z"
                                stroke="currentColor"
                                strokeOpacity="0.28"
                                strokeWidth="1.5"
                              />
                              <path
                                d="M28 36s5.5-5 5.5-9.2a5.5 5.5 0 1 0-11 0C22.5 31 28 36 28 36Z"
                                stroke="currentColor"
                                strokeOpacity="0.65"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <circle cx="28" cy="26.8" r="1.8" fill="currentColor" fillOpacity="0.65" />
                            </svg>
                          </span>
                        )}
                        {coordLabel && (
                          <span className="explore-plate__coords">{coordLabel}</span>
                        )}
                      </div>
                    </header>
                  )}

                  <div className="explore-card__body">
                    <UnbiasedConsensus
                      savvyPlaceId={place.savvy_place_id}
                      regionJurisdiction={place.region_jurisdiction}
                      consensus={place.unbiased_consensus}
                      links={place.links}
                      lang={lang}
                      onSelectCreator={(handle) => handleSelectCreator(handle)}
                    />

                    {place.region_jurisdiction === "CN_MAINLAND" &&
                      place.inbound_china_kit && (
                        <ChinaSurvivalKit
                          kit={place.inbound_china_kit}
                          placeName={displayName}
                          lang={lang}
                        />
                      )}

                    {hasSecondaryFacts && (
                      <details className="explore-card__venue">
                        <summary className="explore-card__venue-summary">
                          <span className="explore-card__venue-main">
                            <span className="explore-card__venue-label">
                              {pickLang(EXPLORE_COPY.venueDetails, lang)}
                            </span>
                            {venuePreview && (
                              <span className="explore-card__venue-preview">{venuePreview}</span>
                            )}
                          </span>
                        </summary>
                        <div className="explore-card__venue-body">
                          {(place.address ||
                            place.place_info?.opening_hours ||
                            place.place_info?.phone) && (
                            <ul className="explore-card__facts">
                              {place.address && (
                                <li>
                                  <span className="explore-card__fact-label">
                                    {pickLang(EXPLORE_COPY.address, lang)}
                                  </span>
                                  <span>{place.address}</span>
                                </li>
                              )}
                              {place.place_info?.opening_hours && (
                                <li>
                                  <span className="explore-card__fact-label">
                                    {pickLang(EXPLORE_COPY.hours, lang)}
                                  </span>
                                  <span>{place.place_info.opening_hours}</span>
                                </li>
                              )}
                              {place.place_info?.phone && (
                                <li>
                                  <span className="explore-card__fact-label">
                                    {pickLang(EXPLORE_COPY.phone, lang)}
                                  </span>
                                  <span>{place.place_info.phone}</span>
                                </li>
                              )}
                            </ul>
                          )}

                          {(place.place_info?.website ||
                            (place.place_info?.official_socials?.length ?? 0) > 0) && (
                            <div className="explore-card__official-links">
                              {place.place_info?.website && (
                                <a
                                  className="explore-card__official-link"
                                  href={place.place_info.website}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {pickLang(EXPLORE_COPY.website, lang)}
                                </a>
                              )}
                              {(place.place_info?.official_socials ?? [])
                                .slice(0, 3)
                                .map((socialUrl) => (
                                  <a
                                    key={socialUrl}
                                    className="explore-card__official-link"
                                    href={socialUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {formatOfficialSocialLabel(socialUrl, lang)}
                                  </a>
                                ))}
                            </div>
                          )}
                        </div>
                      </details>
                    )}

                    <div className="explore-card__actions">
                      <div className="explore-card__action-links">
                        {hasPlacePage && (
                          <a
                            className="explore-card__action-link"
                            href={`/place/${place.savvy_place_id}`}
                          >
                            {pickLang(EXPLORE_COPY.placeDetail, lang)}
                          </a>
                        )}
                        <a
                          className="explore-card__action-link"
                          href={buildAppleMapsLink(place)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {pickLang(EXPLORE_COPY.appleMaps, lang)}
                        </a>
                        {place.region_jurisdiction === "CN_MAINLAND" &&
                          place.inbound_china_kit?.amap_map_url && (
                            <a
                              className="explore-card__action-link"
                              href={place.inbound_china_kit.amap_map_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {pickLang(EXPLORE_COPY.amap, lang)}
                            </a>
                          )}
                        {apiBase && (
                          <button
                            type="button"
                            className="explore-card__action-link explore-card__action-btn"
                            disabled={Boolean(refreshingIds[place.savvy_place_id])}
                            onClick={() => void handleRefreshPlaceReviews(place.savvy_place_id)}
                          >
                            {refreshingIds[place.savvy_place_id]
                              ? pickLang(EXPLORE_COPY.checkingReviews, lang)
                              : refreshStatusById[place.savvy_place_id]
                                ? refreshStatusById[place.savvy_place_id]
                                : pickLang(EXPLORE_COPY.fetchReviews, lang)}
                          </button>
                        )}
                      </div>
                      <a
                        className="explore-card__save-btn"
                        href={APP_STORE_URL}
                        data-swap="appstore-url"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {pickLang(EXPLORE_COPY.openInSavvy, lang)}
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {(displayPlaces.length > visibleCount || remoteNextOffset !== null) && (
            <div className="explore-load-more">
              {displayPlaces.length > visibleCount && (
                <button
                  type="button"
                  className="explore-load-btn"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  {lang === "en"
                    ? `Load more (${displayPlaces.length - visibleCount} remaining)`
                    : lang === "ja"
                      ? `もっと見る（残り ${displayPlaces.length - visibleCount}件）`
                      : lang === "ko"
                        ? `더 보기 (${displayPlaces.length - visibleCount}곳 남음)`
                        : lang === "zh-Hans"
                          ? `加载更多无广地点（还有 ${displayPlaces.length - visibleCount} 处）`
                          : `載入更多無業配地點（還有 ${displayPlaces.length - visibleCount} 處）`}
                </button>
              )}
              {remoteNextOffset !== null && displayPlaces.length <= visibleCount + PAGE_SIZE && (
                <button
                  type="button"
                  className="explore-load-btn"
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
                    ? pickLang(
                        {
                          "zh-Hant": "載入完整店家庫中…",
                          "zh-Hans": "加载完整商家库中…",
                          en: "Loading full catalog...",
                          ja: "全カタログを読み込み中…",
                          ko: "전체 목록 불러오는 중…",
                        },
                        lang,
                      )
                    : lang === "en"
                      ? `Load more from full catalog (${remoteTotal ?? ""} total)`
                      : lang === "ja"
                        ? `全カタログからさらに読み込む（全${remoteTotal ?? ""}件）`
                        : lang === "ko"
                          ? `전체 카탈로그에서 더 불러오기 (총 ${remoteTotal ?? ""}곳)`
                          : lang === "zh-Hans"
                            ? `从完整商家库加载更多（共 ${remoteTotal ?? ""} 处）`
                            : `從完整店家庫載入更多（共 ${remoteTotal ?? ""} 處）`}
                </button>
              )}
            </div>
          )}
            </>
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
              {lang === "en"
                ? `${activeCityLabel.en} Travel Essentials & No-VPN eSIM`
                : lang === "ja"
                  ? `${activeCityText} 旅行チケット・VPN不要のeSIM`
                  : lang === "ko"
                    ? `${activeCityText} 여행 필수 티켓 및 eSIM`
                    : lang === "zh-Hans"
                      ? `${activeCityText}行前必备：票券、交通与免翻墙 eSIM`
                      : `${activeCityLabel.zh}行前必備：票券、交通與免翻牆 eSIM`}
            </h2>
            <span className="booking-cta__tag">
              {pickLang(
                {
                  "zh-Hant": "合作預訂｜Active Partners",
                  "zh-Hans": "合作预订｜Active Partners",
                  en: "Active Partners",
                  ja: "公式パートナー予約",
                  ko: "공식 파트너 예약",
                },
                lang,
              )}
            </span>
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
            {pickLang(
              {
                "zh-Hant":
                  "含合作夥伴連結（僅顯示啟用中之合作平台），透過連結預訂我們可能獲得分潤，不影響您的購買價格。",
                "zh-Hans":
                  "含合作伙伴链接（仅显示启用中的合作平台），通过链接预订我们可能获得分润，不影响您的购买价格。",
                en: "Affiliate links: we may earn a commission at no extra cost to you.",
                ja: "提携パートナーのアフィリエイトリンクを含みます。ご予約による追加料金は一切かかりません。",
                ko: "제휴 파트너 링크가 포함되어 있으며 링크를 통해 예약해도 추가 비용은 발생하지 않습니다.",
              },
              lang,
            )}
          </p>
        </section>
      )}

      <section className="explore-funnel" aria-labelledby="explore-app-cta">
        <h2 id="explore-app-cta">{pickLang(EXPLORE_COPY.appCtaTitle, lang)}</h2>
        <p>{pickLang(EXPLORE_COPY.appCtaBody, lang)}</p>
        <div className="explore-funnel__actions">
          <a
            className="guide-button explore-funnel__primary"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            target="_blank"
            rel="noopener noreferrer"
          >
            {pickLang(EXPLORE_COPY.openAppStore, lang)}
          </a>
          <TestList />
          <a className="explore-funnel__link" href={hrefWithLang("/planner", lang)}>
            {pickLang(EXPLORE_COPY.previewWorkspace, lang)}
          </a>
        </div>
      </section>

      {children}

      <nav className="guide-related" aria-label={pickLang(EXPLORE_COPY.moreGuidesAria, lang)}>
        <h2>{pickLang(EXPLORE_COPY.exploreMore, lang)}</h2>
        <a href={hrefWithLang("/metro", lang)}>{pickLang(EXPLORE_COPY.metroMapsLink, lang)}</a>
        <a
          href={
            lang === "en"
              ? "/en/travel"
              : lang === "ja" || lang === "ko"
                ? hrefWithLang("/en/travel", lang)
                : hrefWithLang("/zh-tw/travel", lang)
          }
        >
          {pickLang(EXPLORE_COPY.travelGuidesLink, lang)}
        </a>
        <a href={hrefWithLang("/zh-tw/posts", lang)}>{pickLang(EXPLORE_COPY.postsLink, lang)}</a>
        <a href={hrefWithLang("/zh-tw/guides", lang)}>{pickLang(EXPLORE_COPY.savingGuidesLink, lang)}</a>
      </nav>
    </main>
  );
}
