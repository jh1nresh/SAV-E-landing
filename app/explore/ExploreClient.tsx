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
import { APP_STORE_URL, hrefWithLang, pickLang, type SiteLang } from "../site";
import { useSiteLang } from "../SiteChrome";
import TestList from "../TestList";
import AffiliateClickTracker from "../components/AffiliateClickTracker";
import ChinaSurvivalKit from "../components/ChinaSurvivalKit";
import UnbiasedConsensus from "../components/UnbiasedConsensus";
import "../components/booking-cta.css";

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function formatOfficialSocialLabel(url: string, lang: SiteLang): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (hostMatches(host, "instagram.com")) {
      return pickLang(
        { "zh-Hant": "IG 官方 ↗", "zh-Hans": "IG 官方 ↗", en: "Instagram ↗", ja: "Instagram 公式 ↗", ko: "Instagram 공식 ↗" },
        lang,
      );
    }
    if (hostMatches(host, "threads.com") || hostMatches(host, "threads.net")) {
      return pickLang(
        { "zh-Hant": "Threads 官方 ↗", "zh-Hans": "Threads 官方 ↗", en: "Threads ↗", ja: "Threads 公式 ↗", ko: "Threads 공식 ↗" },
        lang,
      );
    }
    if (hostMatches(host, "facebook.com") || hostMatches(host, "fb.com")) {
      return pickLang(
        { "zh-Hant": "FB 粉專 ↗", "zh-Hans": "FB 主页 ↗", en: "Facebook ↗", ja: "Facebook ↗", ko: "Facebook ↗" },
        lang,
      );
    }
    if (hostMatches(host, "youtube.com") || hostMatches(host, "youtu.be")) return "YouTube ↗";
    if (hostMatches(host, "line.me") || hostMatches(host, "lin.ee")) {
      return pickLang(
        { "zh-Hant": "LINE 官方 ↗", "zh-Hans": "LINE 官方 ↗", en: "LINE ↗", ja: "LINE 公式 ↗", ko: "LINE 공식 ↗" },
        lang,
      );
    }
  } catch {
    /* ignore */
  }
  return pickLang(
    { "zh-Hant": "官方社群 ↗", "zh-Hans": "官方社媒 ↗", en: "Official Social ↗", ja: "公式SNS ↗", ko: "공식 SNS ↗" },
    lang,
  );
}

const EXPLORE_COPY = {
  backToMetro: {
    "zh-Hant": "← 回到台北・上海捷運美食地圖",
    "zh-Hans": "← 返回台北·上海地铁美食地图",
    en: "← Back to Metro food maps",
    ja: "← 台北・上海の駅グルメマップへ戻る",
    ko: "← 타이베이·상하이 지하철 맛집 지도로 돌아가기",
  },
  eyebrow: {
    "zh-Hant": "SAVVY · 無業配創作者口碑地圖",
    "zh-Hans": "SAVVY · 无广创作者口碑地图",
    en: "SAVVY · UNBIASED SOCIAL MAP",
    ja: "SAVVY · 広告なしクリエイター口コミマップ",
    ko: "SAVVY · 광고 없는 크리에이터 후기 지도",
  },
  title: {
    "zh-Hant": "別人怎麼說：無業配美食與旅遊地圖",
    "zh-Hans": "大家怎么说：无广美食与旅行地图",
    en: "What People Really Say — Zero Paid Ads",
    ja: "みんなのリアルな声：広告なしグルメ＆旅マップ",
    ko: "실제 후기로 보는 광고 없는 맛집·여행 지도",
  },
  lead: {
    "zh-Hant":
      "把 @savvysave_、@zeke_6973 與社群核實口碑整理在同一張地圖：自動攔截業配與公關文，同時看「好評亮點」、「老實說雷點」與進大陸打車／地鐵／海外支付資訊。",
    "zh-Hans":
      "把 @savvysave_、@zeke_6973 与社区核实口碑整理在同一张地图：自动拦截推广与公关文，同时查看「好评亮点」、「老实说避坑」与内地打车／地铁／海外支付信息。",
    en: "Compare honest highlights, real caveats, and Mainland China survival tips across verified creators like @savvysave_ and @zeke_6973 — with paid promotions automatically quarantined.",
    ja: "@savvysave_ や @zeke_6973 などの認証クリエイターの実体験を1枚のマップに集約。PR投稿を自動除外し、好評ポイント・正直な注意点・中国本土の決済＆移動情報までまとめて確認できます。",
    ko: "@savvysave_, @zeke_6973 등 검증된 크리에이터의 실제 후기를 한 지도에 모았습니다. 협찬·광고 게시물을 자동 필터링해 좋은 점, 솔직한 주의사항, 중국 본토 이동·결제 팁까지 한눈에 확인하세요.",
  },
  statsAria: {
    "zh-Hant": "無業配核實統計",
    "zh-Hans": "无广核实统计",
    en: "Verification statistics",
    ja: "認証統計",
    ko: "검증 통계",
  },
  statPlaces: {
    "zh-Hant": "已核實地點",
    "zh-Hans": "已核实地点",
    en: "Verified places",
    ja: "認証済みスポット",
    ko: "검증된 장소",
  },
  statSources: {
    "zh-Hant": "無業配公開來源",
    "zh-Hans": "无广公开来源",
    en: "Ad-free sources",
    ja: "広告なし公開ソース",
    ko: "광고 없는 출처",
  },
  statCreators: {
    "zh-Hant": "收錄創作者",
    "zh-Hans": "收录创作者",
    en: "Creators indexed",
    ja: "収録クリエイター",
    ko: "수록 크리에이터",
  },
  statBlocked: {
    "zh-Hant": "已攔截疑似業配",
    "zh-Hans": "已拦截疑似推广",
    en: "Paid ads blocked",
    ja: "除外したPR疑い",
    ko: "차단된 광고 의심",
  },
  filterAria: {
    "zh-Hant": "篩選地點",
    "zh-Hans": "筛选地点",
    en: "Filter places",
    ja: "スポットを絞り込む",
    ko: "장소 필터링",
  },
  cityLabel: {
    "zh-Hant": "選擇城市",
    "zh-Hans": "选择城市",
    en: "CITY",
    ja: "都市を選択",
    ko: "도시 선택",
  },
  cityGroupAria: {
    "zh-Hant": "依城市篩選",
    "zh-Hans": "按城市筛选",
    en: "Filter by city",
    ja: "都市で絞り込む",
    ko: "도시별 필터",
  },
  allCities: {
    "zh-Hant": "全部城市",
    "zh-Hans": "全部城市",
    en: "All Cities",
    ja: "すべての都市",
    ko: "전체 도시",
  },
  creatorLabel: {
    "zh-Hant": "創作者口袋名單",
    "zh-Hans": "创作者口袋名单",
    en: "CREATOR COLLECTION",
    ja: "クリエイター別リスト",
    ko: "크리에이터 컬렉션",
  },
  creatorGroupAria: {
    "zh-Hant": "依創作者篩選",
    "zh-Hans": "按创作者筛选",
    en: "Filter by creator",
    ja: "クリエイターで絞り込む",
    ko: "크리에이터별 필터",
  },
  allCreators: {
    "zh-Hant": "全部創作者",
    "zh-Hans": "全部创作者",
    en: "All Creators",
    ja: "すべてのクリエイター",
    ko: "전체 크리에이터",
  },
  searchPlaceholder: {
    "zh-Hant": "搜尋店名、地鐵站、招牌菜或注意事項（例如：紅燒肉、雙連、排隊）",
    "zh-Hans": "搜索店名、地铁站、招牌菜或注意事项（例如：红烧肉、双连、排队）",
    en: "Search place, district, signature dish, or caveat...",
    ja: "店名・駅名・名物料理・注意点で検索...",
    ko: "매장명, 지하철역, 대표 메뉴, 주의사항 검색...",
  },
  searchAria: {
    "zh-Hant": "搜尋已核實地點",
    "zh-Hans": "搜索已核实地点",
    en: "Search verified places",
    ja: "認証済みスポットを検索",
    ko: "검증된 장소 검색",
  },
  chinaKitOnly: {
    "zh-Hant": "只看含進大陸安心條",
    "zh-Hans": "仅看含内地出行贴士",
    en: "China Survival Kit only",
    ja: "中国本土キット付きのみ",
    ko: "중국 본토 키트 포함만 보기",
  },
  resetFilters: {
    "zh-Hant": "重設篩選",
    "zh-Hans": "重置筛选",
    en: "Reset filters",
    ja: "フィルターをリセット",
    ko: "필터 초기화",
  },
  loadingPlaces: {
    "zh-Hant": "載入無業配核實地點中…",
    "zh-Hans": "加载无广核实地点中…",
    en: "Loading verified places...",
    ja: "認証済みスポットを読み込み中…",
    ko: "검증된 장소 불러오는 중…",
  },
  emptyState: {
    "zh-Hant": "目前篩選條件沒有符合的已核實地點，試著切換城市或創作者看看。",
    "zh-Hans": "当前筛选条件没有符合的已核实地点，试试切换城市或创作者看看。",
    en: "No verified places match the current filters.",
    ja: "条件に一致するスポットがありません。都市やクリエイターを切り替えてみてください。",
    ko: "현재 조건에 맞는 검증된 장소가 없습니다. 도시나 크리에이터를 바꿔보세요.",
  },
  cnTag: {
    "zh-Hant": "進大陸支援",
    "zh-Hans": "内地出行支持",
    en: "CN Inbound Kit",
    ja: "中国本土ガイド付き",
    ko: "중국 본토 지원",
  },
  transit: { "zh-Hant": "交通：", "zh-Hans": "交通：", en: "Transit: ", ja: "アクセス：", ko: "교통: " },
  address: { "zh-Hant": "地址：", "zh-Hans": "地址：", en: "Address: ", ja: "住所：", ko: "주소: " },
  hours: { "zh-Hant": "營業：", "zh-Hans": "营业：", en: "Hours: ", ja: "営業時間：", ko: "영업시간: " },
  phone: { "zh-Hant": "電話：", "zh-Hans": "电话：", en: "Phone: ", ja: "電話：", ko: "전화: " },
  website: { "zh-Hant": "官網 ↗", "zh-Hans": "官网 ↗", en: "Website ↗", ja: "公式サイト ↗", ko: "공식 웹사이트 ↗" },
  checkingReviews: {
    "zh-Hant": "搜尋近兩年口碑中…",
    "zh-Hans": "正在查询近两年口碑…",
    en: "Checking 2025–2026 reviews...",
    ja: "2025〜2026年の口コミを確認中…",
    ko: "2025–2026 최신 후기 조회 중…",
  },
  fetchReviews: {
    "zh-Hant": "即時查 2025–2026 大家怎麼說",
    "zh-Hans": "实时查 2025–2026 大家怎么说",
    en: "Fetch 2025–2026 reviews",
    ja: "2025〜2026年の最新口コミを取得",
    ko: "2025–2026 최신 후기 불러오기",
  },
  appleMaps: { "zh-Hant": "Apple 地圖 ↗", "zh-Hans": "Apple 地图 ↗", en: "Apple Maps ↗", ja: "Apple マップ ↗", ko: "Apple 지도 ↗" },
  amap: { "zh-Hant": "高德地圖 ↗", "zh-Hans": "高德地图 ↗", en: "Amap ↗", ja: "高徳地図（Amap） ↗", ko: "고덕지도(Amap) ↗" },
  openInSavvy: {
    "zh-Hant": "在 Savvy App 收藏 ↗",
    "zh-Hans": "在 Savvy App 收藏 ↗",
    en: "Open in Savvy App ↗",
    ja: "Savvy アプリで保存 ↗",
    ko: "Savvy 앱에서 저장 ↗",
  },
  appCtaTitle: {
    "zh-Hant": "把 Threads、IG、小紅書看到的好店，全存進 Savvy 自己的地圖",
    "zh-Hans": "把 Threads、IG、小红书看到的好店，全存进 Savvy 自己的地图",
    en: "Keep all your saved spots in one ad-free map with Savvy iOS",
    ja: "Threads・IG・小紅書で見つけたお店をすべて Savvy のマイマップに保存",
    ko: "Threads·IG·샤오홍슈에서 본 맛집을 모두 Savvy 나만의 지도에 저장하세요",
  },
  appCtaBody: {
    "zh-Hant":
      "不用在大眾點評、高德地圖與一堆截圖之間切換。在 iPhone 把貼文連結分享給 Savvy，直接看無業配「別人怎麼說」、進大陸安心打車卡，出門一鍵導航。",
    "zh-Hans":
      "不用在大众点评、高德地图和一堆截图之间反复切换。在 iPhone 把帖子链接分享给 Savvy，直接看无广「大家怎么说」和打车卡，出门一键导航。",
    en: "Stop juggling Dianping, Meituan, Amap, and screenshots. Share any link to Savvy to see unbiased highlights, honest caveats, and a full-screen Simplified Chinese taxi card offline.",
    ja: "スクショや複数アプリの行き来は不要。iPhone からリンクを Savvy に共有するだけで、広告なしの口コミ要約や中国語タクシーカードをすぐ確認できます。",
    ko: "스크린샷과 여러 앱을 오갈 필요 없이 iPhone에서 링크를 Savvy에 공유하면 광고 없는 후기 요약과 오프라인 택시 카드를 바로 확인할 수 있습니다.",
  },
  openAppStore: {
    "zh-Hant": "App Store 免費預購 ↗",
    "zh-Hans": "App Store 免费预订 ↗",
    en: "Pre-Order on the App Store ↗",
    ja: "App Store で無料予約 ↗",
    ko: "App Store 무료 사전 예약 ↗",
  },
  previewWorkspace: {
    "zh-Hant": "先試用網頁版行程工作區 →",
    "zh-Hans": "先试用网页版行程工作区 →",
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

function pickCatOrPrec(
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
  const preferEn = lang === "en" || lang === "ja" || lang === "ko";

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
  const [directoryPlaces, setDirectoryPlaces] = useState<SocialPlaceWithLinks[]>([]);
  const [directoryFilterKey, setDirectoryFilterKey] = useState<string>("");
  const [directoryTotalMatches, setDirectoryTotalMatches] = useState<number>(0);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState<boolean>(false);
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
          [placeId]: pickLang(
            {
              "zh-Hant": "查詢過頻，請稍後再試",
              "zh-Hans": "查询过于频繁，请稍后再试",
              en: "Rate limit reached — retry soon",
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
                    "zh-Hant": "目前無新增 2025–2026 公開貼文",
                    "zh-Hans": "目前无新增 2025–2026 公开帖子",
                    en: "No new 2025-2026 posts found",
                    ja: "2025–2026年の新しい公開投稿は見つかりませんでした",
                    ko: "2025–2026년 신규 공개 게시물이 없습니다",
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

  const currentDirectoryFilterKey = `${query.trim()}|${selectedCity}|${onlyChinaKit ? "1" : "0"}`;

  // Search full 98k Tier-3 map directory whenever a user enters a query (strictly ranked after verified places)
  useEffect(() => {
    const trimmed = query.trim();
    // Always invalidate previous directory matches when filters change so stale city/query rows never linger
    setDirectoryPlaces([]);
    setDirectoryFilterKey("");
    setDirectoryTotalMatches(0);

    if (trimmed.length < 2 || selectedCreator !== "all") {
      setIsLoadingDirectory(false);
      return;
    }

    const requestKey = `${trimmed}|${selectedCity}|${onlyChinaKit ? "1" : "0"}`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsLoadingDirectory(true);
      const params = new URLSearchParams();
      params.set("q", trimmed);
      params.set("limit", "18");
      if (selectedCity !== "all") params.set("city", selectedCity);
      if (onlyChinaKit) params.set("china_only", "true");

      void fetch(`/api/v1/places/directory?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      })
        .then((res) =>
          res.ok
            ? (res.json() as Promise<{ places?: SocialPlaceWithLinks[]; total_matches?: number }>)
            : null,
        )
        .then((payload) => {
          if (controller.signal.aborted) return;
          if (!payload) {
            setDirectoryPlaces([]);
            setDirectoryFilterKey("");
            setDirectoryTotalMatches(0);
            return;
          }
          setDirectoryPlaces(Array.isArray(payload.places) ? payload.places : []);
          setDirectoryFilterKey(requestKey);
          setDirectoryTotalMatches(
            typeof payload.total_matches === "number" ? payload.total_matches : 0,
          );
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setDirectoryPlaces([]);
            setDirectoryFilterKey("");
            setDirectoryTotalMatches(0);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoadingDirectory(false);
          }
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedCity, selectedCreator, onlyChinaKit]);

  const displayPlaces = useMemo(() => {
    if (
      query.trim().length < 2 ||
      selectedCreator !== "all" ||
      directoryPlaces.length === 0 ||
      directoryFilterKey !== currentDirectoryFilterKey
    ) {
      return filteredPlaces;
    }
    const seen = new Set(filteredPlaces.map((p) => p.savvy_place_id));
    const extras = directoryPlaces.filter((p) => !seen.has(p.savvy_place_id));
    if (extras.length === 0) return filteredPlaces;
    return [...filteredPlaces, ...extras];
  }, [filteredPlaces, directoryPlaces, directoryFilterKey, currentDirectoryFilterKey, query, selectedCreator]);

  const mapPins = useMemo(() => {
    if ((selectedCity === "all" && query.trim().length < 2) || displayPlaces.length === 0) return [];
    const validPlaces = displayPlaces.filter(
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
  }, [displayPlaces, selectedCity, query]);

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

  return (
    <main className="guide-shell explore-shell" lang={lang}>
      <a className="guide-back" href={hrefWithLang("/metro", lang)}>
        {pickLang(EXPLORE_COPY.backToMetro, lang)}
      </a>

      <header className="guide-header">
        <p className="guide-eyebrow">{pickLang(EXPLORE_COPY.eyebrow, lang)}</p>
        <h1 className="guide-title">{pickLang(EXPLORE_COPY.title, lang)}</h1>
        <p className="guide-lead">{pickLang(EXPLORE_COPY.lead, lang)}</p>

        <div className="explore-stats" aria-label={pickLang(EXPLORE_COPY.statsAria, lang)}>
          <div className="explore-stat">
            <span className="explore-stat__num">{summary.total_places}</span>
            <span className="explore-stat__label">{pickLang(EXPLORE_COPY.statPlaces, lang)}</span>
          </div>
          <div className="explore-stat">
            <span className="explore-stat__num">{summary.total_verified_links}</span>
            <span className="explore-stat__label">{pickLang(EXPLORE_COPY.statSources, lang)}</span>
          </div>
          <div className="explore-stat">
            <span className="explore-stat__num">{summary.creators_indexed}</span>
            <span className="explore-stat__label">{pickLang(EXPLORE_COPY.statCreators, lang)}</span>
          </div>
          <div className="explore-stat">
            <span className="explore-stat__num">{summary.total_quarantined_links}</span>
            <span className="explore-stat__label">{pickLang(EXPLORE_COPY.statBlocked, lang)}</span>
          </div>
        </div>
      </header>

      <section className="explore-controls" aria-label={pickLang(EXPLORE_COPY.filterAria, lang)}>
        <div className="explore-control-group">
          <span className="explore-control-label">{pickLang(EXPLORE_COPY.cityLabel, lang)}</span>
          <div className="explore-pills" role="group" aria-label={pickLang(EXPLORE_COPY.cityGroupAria, lang)}>
            <button
              type="button"
              className="explore-pill"
              aria-pressed={selectedCity === "all"}
              onClick={() => handleSelectCity("all")}
            >
              <span>{pickLang(EXPLORE_COPY.allCities, lang)}</span>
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
                <span>{preferEn ? city.labelEn : `${city.labelZh} ${city.labelEn}`}</span>
                <span className="explore-pill__count">{city.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="explore-control-group">
          <span className="explore-control-label">{pickLang(EXPLORE_COPY.creatorLabel, lang)}</span>
          <div className="explore-pills" role="group" aria-label={pickLang(EXPLORE_COPY.creatorGroupAria, lang)}>
            <button
              type="button"
              className="explore-pill"
              aria-pressed={selectedCreator === "all"}
              onClick={() => handleSelectCreator("all")}
            >
              <span>{pickLang(EXPLORE_COPY.allCreators, lang)}</span>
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
            placeholder={pickLang(EXPLORE_COPY.searchPlaceholder, lang)}
            aria-label={pickLang(EXPLORE_COPY.searchAria, lang)}
          />
          {(hasMainlandInView || onlyChinaKit) && (
            <button
              type="button"
              className="explore-pill"
              aria-pressed={onlyChinaKit}
              onClick={() => setOnlyChinaKit((prev) => !prev)}
            >
              {pickLang(EXPLORE_COPY.chinaKitOnly, lang)}
            </button>
          )}
        </div>
      </section>

      {mapPins.length > 0 && (() => {
        const verifiedPinCount = mapPins.filter(
          ({ place }) => place.unbiased_consensus.source_count > 0,
        ).length;
        const directoryPinCount = mapPins.length - verifiedPinCount;
        const minimapHeading =
          directoryPinCount === 0
            ? lang === "en"
              ? `${activeCityLabel.en} Verified Pins (${mapPins.length})`
              : lang === "ja"
                ? `${activeCityText} 認証済みピン（${mapPins.length}件）`
                : lang === "ko"
                  ? `${activeCityText} 검증된 장소 핀 (${mapPins.length}곳)`
                  : lang === "zh-Hans"
                    ? `${activeCityText}无广核实点位（显示 ${mapPins.length} 处）`
                    : `${activeCityLabel.zh}無業配核實點位（顯示 ${mapPins.length} 處）`
            : verifiedPinCount === 0
              ? lang === "en"
                ? `${activeCityLabel.en} Directory Pins — Unreviewed (${directoryPinCount})`
                : lang === "ja"
                  ? `${activeCityText} マップ収録ピン・未検証（${directoryPinCount}件）`
                  : lang === "ko"
                    ? `${activeCityText} 지도 디렉토리 핀 · 미검증 (${directoryPinCount}곳)`
                    : lang === "zh-Hans"
                      ? `${activeCityText}全量地图目录点位・尚无实测（显示 ${directoryPinCount} 处）`
                      : `${activeCityLabel.zh}全量地圖目錄點位・尚無實測（顯示 ${directoryPinCount} 處）`
              : lang === "en"
                ? `${activeCityLabel.en} Map Pins (${verifiedPinCount} verified · ${directoryPinCount} directory)`
                : lang === "zh-Hans"
                  ? `${activeCityText}点位总览（${verifiedPinCount} 处核实 · ${directoryPinCount} 处地图目录）`
                  : `${activeCityLabel.zh}點位總覽（${verifiedPinCount} 處核實 · ${directoryPinCount} 處地圖目錄）`;
        const minimapSvgAria =
          directoryPinCount === 0
            ? pickLang(
                {
                  "zh-Hant": `${activeCityLabel.zh} ${mapPins.length} 處核實地點相對位置示意圖`,
                  "zh-Hans": `${activeCityText} ${mapPins.length} 处核实地点相对位置示意图`,
                  en: `Relative map coordinates of ${mapPins.length} verified places in ${activeCityLabel.en}`,
                  ja: `${activeCityText}の認証済みスポット${mapPins.length}件の位置マップ`,
                  ko: `${activeCityText} 검증된 장소 ${mapPins.length}곳의 상대 위치 지도`,
                },
                lang,
              )
            : verifiedPinCount === 0
              ? pickLang(
                  {
                    "zh-Hant": `${activeCityLabel.zh} ${directoryPinCount} 處未實測地圖目錄地點相對位置示意圖`,
                    "zh-Hans": `${activeCityText} ${directoryPinCount} 处未实测地图目录地点相对位置示意图`,
                    en: `Relative map coordinates of ${directoryPinCount} unreviewed map directory places in ${activeCityLabel.en}`,
                    ja: `${activeCityText}の未検証マップ収録スポット${directoryPinCount}件の位置マップ`,
                    ko: `${activeCityText} 미검증 지도 디렉토리 장소 ${directoryPinCount}곳의 상대 위치 지도`,
                  },
                  lang,
                )
              : pickLang(
                  {
                    "zh-Hant": `${activeCityLabel.zh} ${verifiedPinCount} 處核實地點與 ${directoryPinCount} 處未實測目錄地點位置示意圖`,
                    "zh-Hans": `${activeCityText} ${verifiedPinCount} 处核实地点与 ${directoryPinCount} 处未实测目录地点位置示意图`,
                    en: `Relative map coordinates of ${verifiedPinCount} verified and ${directoryPinCount} unreviewed directory places in ${activeCityLabel.en}`,
                    ja: `${activeCityText}の認証済み${verifiedPinCount}件と未検証${directoryPinCount}件の位置マップ`,
                    ko: `${activeCityText} 검증된 ${verifiedPinCount}곳 및 미검증 디렉토리 ${directoryPinCount}곳의 상대 위치 지도`,
                  },
                  lang,
                );
        const unreviewedPinSuffix = pickLang(
          {
            "zh-Hant": "地圖收錄・尚無實測",
            "zh-Hans": "地图收录・尚无实测",
            en: "directory · unreviewed",
            ja: "マップ収録・未検証",
            ko: "지도 수록 · 미검증",
          },
          lang,
        );
        return (
        <section
          className="explore-minimap"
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
            <h2 className="explore-minimap__title">{minimapHeading}</h2>
            <span className="explore-minimap__hint">
              {directoryPinCount > 0
                ? pickLang(
                    {
                      "zh-Hant": "實心點＝核實口碑｜空心虛線點＝全量地圖目錄（尚無實測）",
                      "zh-Hans": "实心点＝核实口碑｜空心虚线点＝全量地图目录（尚无实测）",
                      en: "Solid pin = verified review · Dashed hollow pin = unreviewed directory",
                      ja: "塗りつぶし＝認証済み・破線＝未検証マップ収録",
                      ko: "채워진 핀 = 검증됨 · 점선 빈 핀 = 미검증 디렉토리",
                    },
                    lang,
                  )
                : pickLang(
                    {
                      "zh-Hant": "點擊任一座標點，快速跳到「別人怎麼說」卡片",
                      "zh-Hans": "点击任一坐标点，快速跳到「大家怎么说」卡片",
                      en: "Click any pin to jump to its unbiased consensus",
                      ja: "ピンをタップすると該当スポットの口コミへ移動します",
                      ko: "핀을 누르면 해당 장소의 실제 후기 카드로 이동합니다",
                    },
                    lang,
                  )}
            </span>
          </div>
          <svg
            className="explore-minimap__svg"
            viewBox="0 0 640 220"
            role="img"
            aria-label={minimapSvgAria}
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
              const isDirectoryPin = place.unbiased_consensus.source_count === 0;
              return (
                <g
                  key={place.savvy_place_id}
                  className="explore-minimap__pin"
                  data-tier={isDirectoryPin ? "directory" : "verified"}
                  transform={`translate(${x}, ${y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    isDirectoryPin
                      ? `${place.canonical_name} (${unreviewedPinSuffix})`
                      : place.canonical_name
                  }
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
                    fill={
                      isSelected
                        ? "var(--sakura-focus, #B8481F)"
                        : isDirectoryPin
                          ? "var(--sakura-paper, #FAF9F4)"
                          : "var(--sakura-primary, #1E1D1B)"
                    }
                    stroke={
                      isDirectoryPin
                        ? "var(--sakura-primary, #1E1D1B)"
                        : "var(--sakura-paper, #FAF9F4)"
                    }
                    strokeWidth="2"
                    strokeDasharray={isDirectoryPin ? "2.5 2" : undefined}
                  />
                  <text x="11" y="4">
                    {place.canonical_name.slice(0, 10)}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>
        );
      })()}

      <div className="explore-results-meta" role="status">
        <span>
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
              : directoryTotalMatches > 0 && query.trim().length >= 2
                ? lang === "en"
                  ? `Showing ${filteredPlaces.length} verified + ${displayPlaces.length - filteredPlaces.length} map directory (${directoryTotalMatches} directory matches)`
                  : lang === "zh-Hans"
                    ? `显示 ${filteredPlaces.length} 处核实口碑 + ${displayPlaces.length - filteredPlaces.length} 处全量地图目录`
                    : `顯示 ${filteredPlaces.length} 處核實口碑 + ${displayPlaces.length - filteredPlaces.length} 處全量地圖目錄`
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
            {pickLang(EXPLORE_COPY.resetFilters, lang)}
          </button>
        )}
      </div>

      {displayPlaces.length === 0 ? (
        <div className="explore-empty">
          <p>
            {isLoadingCityShard || isLoadingDirectory || isResolvingCreatorParam || isLoadingCreatorShards
              ? pickLang(EXPLORE_COPY.loadingPlaces, lang)
              : pickLang(EXPLORE_COPY.emptyState, lang)}
          </p>
        </div>
      ) : (
        <>
          <div className="explore-grid">
            {displayPlaces.slice(0, visibleCount).map((place) => {
            const cityLabel = getCityDisplayLabel(place.city);
            const categoryLabel =
              EXPLORE_CATEGORY_LABELS[place.category] ?? EXPLORE_CATEGORY_LABELS.other;
            const precisionLabel =
              EXPLORE_PRECISION_LABELS[place.coord_precision] ??
              EXPLORE_PRECISION_LABELS.city_centroid;
            const trustTierLabel =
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
            const secondaryName = preferEn
              ? place.localized_names.zh_hant ?? place.localized_names.zh_hans
              : place.localized_names.en;
            const displayName = preferEn
              ? place.localized_names.en ?? place.canonical_name
              : lang === "zh-Hans"
                ? place.localized_names.zh_hans ?? place.localized_names.zh_hant ?? place.canonical_name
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
                    {preferEn ? cityLabel.en : cityLabel.zh}
                    {place.district ? ` · ${place.district}` : ""}
                  </span>
                  <span className="explore-tag">
                    {pickCatOrPrec(categoryLabel, lang)}
                  </span>
                  <span className="explore-tag">
                    {trustTierLabel}
                  </span>
                  {place.region_jurisdiction === "CN_MAINLAND" && (
                    <span className="explore-tag explore-tag--cn">
                      {pickLang(EXPLORE_COPY.cnTag, lang)}
                    </span>
                  )}
                  <span className="explore-tag">
                    {pickCatOrPrec(precisionLabel, lang)}
                  </span>
                </div>

                <h2 className="explore-card__title">{displayName}</h2>
                {secondaryName && secondaryName !== displayName && (
                  <p className="explore-card__sub">{secondaryName}</p>
                )}

                <ul className="explore-card__facts">
                  {place.nearest_transit && (
                    <li>
                      <strong>{pickLang(EXPLORE_COPY.transit, lang)}</strong>
                      {place.nearest_transit}
                    </li>
                  )}
                  {place.address && (
                    <li>
                      <strong>{pickLang(EXPLORE_COPY.address, lang)}</strong>
                      {place.address}
                    </li>
                  )}
                  {place.place_info?.opening_hours && (
                    <li>
                      <strong>{pickLang(EXPLORE_COPY.hours, lang)}</strong>
                      {place.place_info.opening_hours}
                    </li>
                  )}
                  {place.place_info?.phone && (
                    <li>
                      <strong>{pickLang(EXPLORE_COPY.phone, lang)}</strong>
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
                        {pickLang(EXPLORE_COPY.website, lang)}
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
                        {formatOfficialSocialLabel(socialUrl, lang)}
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
                        ? pickLang(EXPLORE_COPY.checkingReviews, lang)
                        : refreshStatusById[place.savvy_place_id]
                          ? refreshStatusById[place.savvy_place_id]
                          : pickLang(EXPLORE_COPY.fetchReviews, lang)}
                    </button>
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
              </article>
            );
          })}
          </div>
          {(displayPlaces.length > visibleCount || remoteNextOffset !== null) && (
            <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginTop: "24px", flexWrap: "wrap" }}>
              {displayPlaces.length > visibleCount && (
                <button
                  type="button"
                  className="explore-pill"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  {lang === "en"
                    ? `Load more (${displayPlaces.length - visibleCount} remaining)`
                    : lang === "ja"
                      ? `もっと見る（残り ${displayPlaces.length - visibleCount}件）`
                      : lang === "ko"
                        ? `더 보기 (${displayPlaces.length - visibleCount}곳 남음)`
                        : lang === "zh-Hans"
                          ? `加载更多地点（还有 ${displayPlaces.length - visibleCount} 处）`
                          : `載入更多地點（還有 ${displayPlaces.length - visibleCount} 處）`}
                </button>
              )}
              {remoteNextOffset !== null && displayPlaces.length <= visibleCount + PAGE_SIZE && (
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
                    ? pickLang(
                        {
                          "zh-Hant": "正在載入全台完整店家庫...",
                          "zh-Hans": "正在加载完整商家库...",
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
            className="guide-button"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            target="_blank"
            rel="noopener noreferrer"
          >
            {pickLang(EXPLORE_COPY.openAppStore, lang)}
          </a>
          <TestList />
          <a className="explore-funnel__secondary" href={hrefWithLang("/planner#app", lang)}>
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
