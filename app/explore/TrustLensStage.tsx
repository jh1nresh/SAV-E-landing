"use client";

import { useState } from "react";
import { pickLang, type SiteLang } from "../site";
import { getCityAtlasArtwork } from "./city-artwork";

export interface CleanReviewVerdictPublic {
  slug: string;
  name: string;
  name_en: string | null;
  city: string;
  city_label: { zh: string; en: string };
  district: string | null;
  category: string;
  transit_exit: string | null;
  metro_station: {
    name: string;
    name_en: string | null;
    slug: string;
    city: string;
    lines: string[];
    guide_url: string;
  } | null;
  coordinates: { lat: number; lng: number } | null;
  cover_image: string | null;
  verdict: string;
  trust_signals: {
    creator_count: number;
    source_count: number;
    sponsored_filtered: number;
    ad_free_verified: boolean;
    trust_tier_level?: "multi_creator_consensus" | "single_external_verified" | "catalog_directory";
    noise_policy: string;
  };
  must_order: string[];
  highlights: string[];
  watch_outs: string[];
  china_survival: {
    driver_card: string | null;
    address: string | null;
    nearest_metro_exit: string | null;
    amap_url: string | null;
    tips: string[];
  } | null;
  receipts: Array<{
    platform: string;
    creator: string;
    url: string;
    excerpt: string;
  }>;
  savvy_url: string;
  source_catalog:
    | "social_consensus"
    | "metro_guide"
    | "hybrid"
    | "live_upstream"
    | "catalog_directory";
}

interface BuiltinShowcase {
  id: string;
  tabLabel: Record<SiteLang, string>;
  verdictZh: CleanReviewVerdictPublic;
  verdictEn: CleanReviewVerdictPublic;
}

const MCP_CONFIG_JSON = JSON.stringify(
  {
    mcpServers: {
      "savvy-clean-reviews": {
        url: "https://savvy.jeezlabs.io/api/mcp",
      },
    },
  },
  null,
  2,
);

const BUILTIN_SHOWCASES: readonly BuiltinShowcase[] = [
  {
    id: "ningxia",
    tabLabel: {
      "zh-Hant": "寧夏夜市",
      "zh-Hans": "宁夏夜市",
      en: "Ningxia Night Market",
      ja: "寧夏夜市",
      ko: "닝샤 야시장",
    },
    verdictZh: {
      slug: "svp_taipei_poi_509acb14",
      name: "寧夏夜市",
      name_en: "Ningxia Night Market",
      city: "taipei",
      city_label: { zh: "台北", en: "Taipei" },
      district: "大同區",
      category: "night_market",
      transit_exit: "雙連站步行約 7 分鐘",
      metro_station: null,
      coordinates: { lat: 25.0562, lng: 121.5153 },
      cover_image: null,
      verdict:
        "老字號美食密度最高的台北夜市，集中蚵仔煎、藥燉排骨與滷肉飯名攤，避開觀光客動線更好逛。",
      trust_signals: {
        creator_count: 33,
        source_count: 37,
        sponsored_filtered: 17,
        ad_free_verified: true,
        noise_policy: "stripped_pr_and_five_star_incentives",
      },
      must_order: ["蚵仔煎", "藥燉排骨", "滷肉飯"],
      highlights: ["老字號美食密集度高", "經典台灣夜市小吃一次吃齊"],
      watch_outs: ["尖峰時段與假日排隊人潮密集，熱門名攤建議 18:00 前抵達"],
      china_survival: null,
      receipts: [
        {
          platform: "threads",
          creator: "@savvysave_",
          url: "https://savvy.jeezlabs.io/explore?city=taipei",
          excerpt: "藥燉排骨與蚵仔煎必點，避開週五晚間八點尖峰。",
        },
      ],
      savvy_url: "https://savvy.jeezlabs.io/explore?city=taipei&place=svp_taipei_poi_509acb14",
      source_catalog: "social_consensus",
    },
    verdictEn: {
      slug: "svp_taipei_poi_509acb14",
      name: "Ningxia Night Market",
      name_en: "Ningxia Night Market",
      city: "taipei",
      city_label: { zh: "台北", en: "Taipei" },
      district: "Datong",
      category: "night_market",
      transit_exit: "7 min walk from Shuanglian MRT",
      metro_station: null,
      coordinates: { lat: 25.0562, lng: 121.5153 },
      cover_image: null,
      verdict:
        "Compact, food-first Taipei night market packed with long-running oyster omelet, herbal rib soup, and braised pork stalls.",
      trust_signals: {
        creator_count: 33,
        source_count: 37,
        sponsored_filtered: 17,
        ad_free_verified: true,
        noise_policy: "stripped_pr_and_five_star_incentives",
      },
      must_order: ["Oyster Omelet", "Herbal Pork Rib Soup", "Braised Pork Rice"],
      highlights: ["Concentrated strip of classic Taiwanese stalls"],
      watch_outs: [
        "Extremely dense crowds after 7 PM; arrive earlier to skip 30-minute queues.",
      ],
      china_survival: null,
      receipts: [
        {
          platform: "threads",
          creator: "@savvysave_",
          url: "https://savvy.jeezlabs.io/explore?city=taipei",
          excerpt: "Skip tourist gimmicks and go straight for herbal rib soup and oyster omelet.",
        },
      ],
      savvy_url: "https://savvy.jeezlabs.io/explore?city=taipei&place=svp_taipei_poi_509acb14",
      source_catalog: "social_consensus",
    },
  },
  {
    id: "yongkang",
    tabLabel: {
      "zh-Hant": "永康牛肉麵",
      "zh-Hans": "永康牛肉面",
      en: "Yongkang Beef Noodles",
      ja: "永康牛肉麺",
      ko: "융캉 우육면",
    },
    verdictZh: {
      slug: "svp_taipei_poi_05776f90",
      name: "永康牛肉麵",
      name_en: "Yongkang Beef Noodles",
      city: "taipei",
      city_label: { zh: "台北", en: "Taipei" },
      district: "大安區",
      category: "restaurant",
      transit_exit: "東門站 3 號出口步行約 4 分鐘",
      metro_station: null,
      coordinates: { lat: 25.0324, lng: 121.5284 },
      cover_image: null,
      verdict:
        "老牌川味重口紅燒湯頭，半筋半肉燉得軟嫩入味，搭配粉蒸排骨是熟客標準點法。",
      trust_signals: {
        creator_count: 3,
        source_count: 4,
        sponsored_filtered: 2,
        ad_free_verified: true,
        noise_policy: "stripped_pr_and_five_star_incentives",
      },
      must_order: ["紅燒半筋半肉麵", "粉蒸排骨"],
      highlights: ["紅燒牛肉麵小碗 $300 起（2026 實訪）"],
      watch_outs: ["湯頭偏重油重辣、用餐尖峰排隊久，清淡口味者建議選清燉"],
      china_survival: null,
      receipts: [
        {
          platform: "threads",
          creator: "@savvysave_",
          url: "https://www.threads.com/@savvysave_/post/De3_XpdFWGb",
          excerpt: "紅燒牛肉麵小碗 $300 起，午間開門前 15 分鐘免排隊。",
        },
      ],
      savvy_url: "https://savvy.jeezlabs.io/explore?city=taipei&place=svp_taipei_poi_05776f90",
      source_catalog: "social_consensus",
    },
    verdictEn: {
      slug: "svp_taipei_poi_05776f90",
      name: "Yongkang Beef Noodles",
      name_en: "Yongkang Beef Noodles",
      city: "taipei",
      city_label: { zh: "台北", en: "Taipei" },
      district: "Da'an",
      category: "restaurant",
      transit_exit: "4 min walk from Dongmen MRT Exit 3",
      metro_station: null,
      coordinates: { lat: 25.0324, lng: 121.5284 },
      cover_image: null,
      verdict:
        "Rich Sichuan-style braised beef broth with tender tendon cuts; locals pair it with steamed spare ribs.",
      trust_signals: {
        creator_count: 3,
        source_count: 4,
        sponsored_filtered: 2,
        ad_free_verified: true,
        noise_policy: "stripped_pr_and_five_star_incentives",
      },
      must_order: ["Half-Tendon Beef Noodles", "Steamed Pork Ribs"],
      highlights: ["Small bowl NT$300+, verified 2026 visit"],
      watch_outs: ["Heavy savory-spicy broth and long lunch queues; order clear broth if sensitive to richness."],
      china_survival: null,
      receipts: [
        {
          platform: "threads",
          creator: "@savvysave_",
          url: "https://www.threads.com/@savvysave_/post/De3_XpdFWGb",
          excerpt: "Arrive 15 minutes before opening to beat the midday queue.",
        },
      ],
      savvy_url: "https://savvy.jeezlabs.io/explore?city=taipei&place=svp_taipei_poi_05776f90",
      source_catalog: "social_consensus",
    },
  },
  {
    id: "wukang",
    tabLabel: {
      "zh-Hant": "安福路 · 武康路",
      "zh-Hans": "安福路 · 武康路",
      en: "Anfu & Wukang Rd",
      ja: "安福路・武康路",
      ko: "안푸루 · 우캉루",
    },
    verdictZh: {
      slug: "svp_shanghai_poi_b01604da",
      name: "安福路 · 武康路",
      name_en: "Anfu & Wukang Road",
      city: "shanghai",
      city_label: { zh: "上海", en: "Shanghai" },
      district: "徐匯區",
      category: "street_walk",
      transit_exit: "地鐵 1/7 號線常熟路站步行約 8 分鐘",
      metro_station: null,
      coordinates: { lat: 31.2136, lng: 121.4414 },
      cover_image: null,
      verdict:
        "上海法租界梧桐老洋房散步核心區，獨立咖啡與選物店集中，內附中文打車卡免迷路。",
      trust_signals: {
        creator_count: 9,
        source_count: 10,
        sponsored_filtered: 3,
        ad_free_verified: true,
        noise_policy: "stripped_pr_and_five_star_incentives",
      },
      must_order: ["老洋房街區散步", "巷弄獨立咖啡"],
      highlights: ["歷史梧桐建築與咖啡小店密度高"],
      watch_outs: ["週末午後武康大樓轉角極擁擠，建議平日上午或傍晚前造訪"],
      china_survival: {
        driver_card: "师傅，请带我去：安福路（上海市徐汇区武康路口至乌鲁木齐中路）",
        address: "上海市徐汇区安福路",
        nearest_metro_exit: "地铁1/7号线常熟路站步行约8分钟",
        amap_url: null,
        tips: ["Alipay / WeChat Pay 海外卡可用"],
      },
      receipts: [
        {
          platform: "blog",
          creator: "@savvysave_",
          url: "https://savvy.jeezlabs.io/zh-tw/travel/shanghai-wukang-walk",
          excerpt: "從武康路走到安福路最順路，平日早晨光線最好拍。",
        },
      ],
      savvy_url: "https://savvy.jeezlabs.io/explore?city=shanghai&place=svp_shanghai_poi_b01604da",
      source_catalog: "social_consensus",
    },
    verdictEn: {
      slug: "svp_shanghai_poi_b01604da",
      name: "Anfu & Wukang Road",
      name_en: "Anfu & Wukang Road",
      city: "shanghai",
      city_label: { zh: "上海", en: "Shanghai" },
      district: "Xuhui",
      category: "street_walk",
      transit_exit: "8 min walk from Changshu Rd Metro",
      metro_station: null,
      coordinates: { lat: 31.2136, lng: 121.4414 },
      cover_image: null,
      verdict:
        "Sycamore-lined former French Concession walk lined with lane houses and specialty coffee, complete with a Chinese taxi card.",
      trust_signals: {
        creator_count: 9,
        source_count: 10,
        sponsored_filtered: 3,
        ad_free_verified: true,
        noise_policy: "stripped_pr_and_five_star_incentives",
      },
      must_order: ["Lane House Walk", "Indie Coffee Shops"],
      highlights: ["Historic villas and dense boutique coffee culture"],
      watch_outs: ["Wukang Mansion corner gets packed on weekend afternoons; go weekday mornings."],
      china_survival: {
        driver_card: "师傅，请带我去：安福路（上海市徐汇区武康路口至乌鲁木齐中路）",
        address: "Anfu Rd, Xuhui, Shanghai",
        nearest_metro_exit: "Line 1/7 Changshu Rd Station",
        amap_url: null,
        tips: ["Foreign card Alipay / WeChat Pay accepted"],
      },
      receipts: [
        {
          platform: "blog",
          creator: "@savvysave_",
          url: "https://savvy.jeezlabs.io/zh-tw/travel/shanghai-wukang-walk",
          excerpt: "Walk Wukang to Anfu on weekday mornings for calm light and zero queues.",
        },
      ],
      savvy_url: "https://savvy.jeezlabs.io/explore?city=shanghai&place=svp_shanghai_poi_b01604da",
      source_catalog: "social_consensus",
    },
  },
];

const LENS_COPY = {
  aria: {
    "zh-Hant": "Savvy 無業配信任透鏡與 MCP 預覽",
    "zh-Hans": "Savvy 无广信任透镜与 MCP 预览",
    en: "Savvy Trust Lens and live MCP preview",
    ja: "Savvy 広告なしレビュー検証とMCPプレビュー",
    ko: "Savvy 광고 없는 신뢰 렌즈 및 MCP 미리보기",
  },
  noiseStruck: {
    "zh-Hant": "4.8★ 打卡送小菜",
    "zh-Hans": "4.8★ 打卡送小菜",
    en: "4.8★ free-dish promos",
    ja: "★4.8 口コミ特典PR",
    ko: "4.8★ 리뷰 이벤트 광고",
  },
  tabHuman: {
    "zh-Hant": "人類視角",
    "zh-Hans": "人类视角",
    en: "Human",
    ja: "ユーザー表示",
    ko: "사용자 보기",
  },
  tabMcp: {
    "zh-Hant": "MCP / API",
    "zh-Hans": "MCP / API",
    en: "MCP / API",
    ja: "MCP / API",
    ko: "MCP / API",
  },
  mustOrder: {
    "zh-Hant": "必點招牌",
    "zh-Hans": "必点招牌",
    en: "Must-order",
    ja: "名物メニュー",
    ko: "추천 메뉴",
  },
  watchOut: {
    "zh-Hant": "老實說避雷",
    "zh-Hans": "老实说避坑",
    en: "Honest watch-out",
    ja: "正直な注意点",
    ko: "솔직한 주의사항",
  },
  inspectPlace: {
    "zh-Hant": "展開完整口碑 →",
    "zh-Hans": "展开完整口碑 →",
    en: "Open full verdict →",
    ja: "詳細を見る →",
    ko: "전체 후기 보기 →",
  },
  copyMcp: {
    "zh-Hant": "複製 MCP 設定",
    "zh-Hans": "复制 MCP 配置",
    en: "Copy MCP config",
    ja: "MCP設定をコピー",
    ko: "MCP 설정 복사",
  },
  copied: {
    "zh-Hant": "✓ 已複製 JSON",
    "zh-Hans": "✓ 已复制 JSON",
    en: "✓ Copied JSON",
    ja: "✓ コピー済み",
    ko: "✓ 복사 완료",
  },
  docsLink: {
    "zh-Hant": "API / MCP 文件 →",
    "zh-Hans": "API / MCP 文档 →",
    en: "API & MCP docs →",
    ja: "API・MCP仕様 →",
    ko: "API / MCP 문서 →",
  },
  liveMirror: {
    "zh-Hant": "即時比對結果",
    "zh-Hans": "实时匹配结果",
    en: "Live match",
    ja: "リアルタイム一致",
    ko: "실시간 일치",
  },
} as const;

function formatFilteredSignal(count: number, lang: SiteLang): string {
  if (count <= 0) {
    switch (lang) {
      case "en":
        return "0 paid ads";
      case "zh-Hans":
        return "0 推广核实";
      case "ja":
        return "PR除外済み";
      case "ko":
        return "광고 0건 검증";
      default:
        return "0 業配核實";
    }
  }
  switch (lang) {
    case "en":
      return `Stripped ${count} promo posts`;
    case "zh-Hans":
      return `已滤除 ${count} 条公关推广`;
    case "ja":
      return `PR ${count}件を自動除外`;
    case "ko":
      return `협찬 ${count}건 자동 제외`;
    default:
      return `已濾除 ${count} 則公關業配`;
  }
}

function formatReceiptSummary(creators: number, sources: number, lang: SiteLang): string {
  switch (lang) {
    case "en":
      return `${creators} verified creators · ${sources} sources · 0 paid ads`;
    case "zh-Hans":
      return `${creators} 位真实创作者 · ${sources} 条来源 · 0 条推广`;
    case "ja":
      return `認証クリエイター ${creators}名 · 出典 ${sources}件 · PR 0件`;
    case "ko":
      return `실제 크리에이터 ${creators}명 · 출처 ${sources}건 · 광고 0건`;
    default:
      return `${creators} 位真實創作者 · ${sources} 則來源 · 0 則業配`;
  }
}

export interface TrustLensStageProps {
  lang: SiteLang;
  liveVerdict: CleanReviewVerdictPublic | null;
  liveLatencyMs?: number | null;
  onInspectPlace: (verdict: CleanReviewVerdictPublic) => void;
}

export default function TrustLensStage({
  lang,
  liveVerdict,
  liveLatencyMs,
  onInspectPlace,
}: TrustLensStageProps) {
  const [mode, setMode] = useState<"human" | "mcp">("human");
  const [showcaseIdx, setShowcaseIdx] = useState<number>(0);
  const [copiedMcp, setCopiedMcp] = useState<boolean>(false);

  const preferEn = lang === "en" || lang === "ja" || lang === "ko";
  const selectedShowcase = BUILTIN_SHOWCASES[showcaseIdx] ?? BUILTIN_SHOWCASES[0];
  const activeVerdict =
    liveVerdict ?? (preferEn ? selectedShowcase.verdictEn : selectedShowcase.verdictZh);

  const cityArt = getCityAtlasArtwork(activeVerdict.city);
  const thumbSrc = activeVerdict.cover_image || cityArt?.src || "/assets/editorial/city-taipei.webp";
  const cityText = preferEn ? activeVerdict.city_label.en : activeVerdict.city_label.zh;
  const watchOutText =
    activeVerdict.watch_outs[0] ??
    pickLang(
      {
        "zh-Hant": "尖峰時段建議提早到場，實際公休與售價以現場為準。",
        "zh-Hans": "高峰时段建议提前到场，实际公休与售价以现场为准。",
        en: "Arrive ahead of peak hours and verify daily hours on-site.",
        ja: "ピーク時は早めの訪問がおすすめです。",
        ko: "피크 타임에는 일찍 방문하는 것을 권장합니다.",
      },
      lang,
    );

  const mcpSnippet = JSON.stringify(
    {
      tool: "savvy_verify_place",
      place: activeVerdict.name,
      verdict: activeVerdict.verdict,
      trust_signals: {
        creators: activeVerdict.trust_signals.creator_count,
        sponsored_filtered: activeVerdict.trust_signals.sponsored_filtered,
        ad_free_verified: activeVerdict.trust_signals.ad_free_verified,
      },
      must_order: activeVerdict.must_order.slice(0, 3),
      watch_outs: activeVerdict.watch_outs.slice(0, 1),
      receipts: activeVerdict.receipts.slice(0, 1).map((r) => `${r.creator} (${r.platform})`),
    },
    null,
    2,
  );

  async function handleCopyMcpConfig() {
    try {
      await navigator.clipboard.writeText(MCP_CONFIG_JSON);
      setCopiedMcp(true);
      window.setTimeout(() => setCopiedMcp(false), 2000);
    } catch {
      /* clipboard blocked in insecure context */
    }
  }

  return (
    <div className="trust-lens-wrap" aria-label={pickLang(LENS_COPY.aria, lang)}>
      <div className={`trust-lens-card${mode === "mcp" ? " trust-lens-card--mcp" : ""}`}>
        <div className="trust-lens__top">
          <div className="trust-lens__noise">
            <span className="trust-lens__struck" aria-hidden="true">
              {pickLang(LENS_COPY.noiseStruck, lang)}
            </span>
            <span className="trust-lens__signal">
              {formatFilteredSignal(activeVerdict.trust_signals.sponsored_filtered, lang)}
            </span>
          </div>

          <div
            className="trust-lens__switch"
            role="tablist"
            aria-label={pickLang(LENS_COPY.aria, lang)}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "human"}
              className="trust-lens__tab"
              onClick={() => setMode("human")}
            >
              {pickLang(LENS_COPY.tabHuman, lang)}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "mcp"}
              className="trust-lens__tab"
              onClick={() => setMode("mcp")}
            >
              {pickLang(LENS_COPY.tabMcp, lang)}
            </button>
          </div>
        </div>

        <div className="trust-lens__energy-bar" aria-hidden="true" />

        {mode === "human" ? (
          <div className="trust-lens__body" role="tabpanel">
            <div className="trust-lens__place">
              <img
                className="trust-lens__thumb"
                src={thumbSrc}
                alt={activeVerdict.name}
                width={112}
                height={112}
                loading="eager"
                decoding="async"
              />
              <div className="trust-lens__place-meta">
                <p className="trust-lens__place-city">
                  {cityText}
                  {activeVerdict.district ? ` · ${activeVerdict.district}` : ""}
                  {liveVerdict ? ` · ${pickLang(LENS_COPY.liveMirror, lang)}` : ""}
                </p>
                <p className="trust-lens__place-name">{activeVerdict.name}</p>
                {activeVerdict.transit_exit && (
                  <p className="trust-lens__place-exit">{activeVerdict.transit_exit}</p>
                )}
              </div>
            </div>

            <p className="trust-lens__verdict">{activeVerdict.verdict}</p>

            {activeVerdict.must_order.length > 0 && (
              <div className="trust-lens__row">
                <span className="trust-lens__label">
                  {pickLang(LENS_COPY.mustOrder, lang)}
                </span>
                <span className="trust-lens__dishes">
                  {activeVerdict.must_order.slice(0, 3).join(" · ")}
                </span>
              </div>
            )}

            <div className="trust-lens__watchout">
              <span className="trust-lens__watchout-label">
                {pickLang(LENS_COPY.watchOut, lang)}
              </span>
              <p className="trust-lens__watchout-text">{watchOutText}</p>
            </div>

            <div className="trust-lens__foot">
              <span className="trust-lens__receipts">
                ✓{" "}
                {formatReceiptSummary(
                  activeVerdict.trust_signals.creator_count,
                  activeVerdict.trust_signals.source_count,
                  lang,
                )}
              </span>
              <button
                type="button"
                className="trust-lens__open-btn"
                onClick={() => onInspectPlace(activeVerdict)}
              >
                {pickLang(LENS_COPY.inspectPlace, lang)}
              </button>
            </div>
          </div>
        ) : (
          <div className="trust-lens__mcp-panel" role="tabpanel">
            <div className="trust-lens__mcp-head">
              <span className="trust-lens__mcp-route">
                POST /api/mcp · savvy_verify_place
              </span>
              <span className="trust-lens__mcp-latency">
                {liveLatencyMs != null ? `${liveLatencyMs}ms` : "4ms"}
              </span>
            </div>
            <pre className="trust-lens__code">
              <code>{mcpSnippet}</code>
            </pre>
            <div className="trust-lens__mcp-foot">
              <button
                type="button"
                className="trust-lens__copy-btn"
                onClick={() => void handleCopyMcpConfig()}
              >
                {copiedMcp
                  ? pickLang(LENS_COPY.copied, lang)
                  : pickLang(LENS_COPY.copyMcp, lang)}
              </button>
              <a className="trust-lens__docs-link" href="/docs">
                {pickLang(LENS_COPY.docsLink, lang)}
              </a>
            </div>
          </div>
        )}
      </div>

      {!liveVerdict && (
        <div className="trust-lens__switcher" role="group" aria-label="Sample verified places">
          {BUILTIN_SHOWCASES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className="trust-lens__sample-btn"
              aria-pressed={showcaseIdx === idx}
              onClick={() => setShowcaseIdx(idx)}
            >
              {pickLang(item.tabLabel, lang)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
