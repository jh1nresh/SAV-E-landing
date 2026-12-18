"use client";

import { useState } from "react";
import { SITE_ORIGIN } from "../../lib/site-content";
import { hrefWithLang, pickLang } from "../site";
import { useSiteLang } from "../SiteChrome";

export interface DocsCatalogStats {
  verified_places: number;
  directory_places?: number;
  total_catalog_places?: number;
  metro_stations: number;
  verified_sources: number;
  sponsored_filtered_total: number;
  cities_covered: number;
}

type ConfigTab = "claude" | "cursor" | "curl";

const MCP_ENDPOINT = `${SITE_ORIGIN}/api/mcp`;

const CONFIG_SNIPPETS: Record<ConfigTab, string> = {
  claude: `{
  "mcpServers": {
    "savvy-clean-reviews": {
      "url": "${MCP_ENDPOINT}"
    }
  }
}`,
  cursor: `{
  "mcpServers": {
    "savvy-clean-reviews": {
      "type": "http",
      "url": "${MCP_ENDPOINT}"
    }
  }
}`,
  curl: `curl -s -X POST "${MCP_ENDPOINT}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "savvy_verify_place",
      "arguments": {
        "query": "永康牛肉麵",
        "city": "taipei",
        "lang": "en"
      }
    }
  }'`,
};

const REST_CURL_SNIPPET = `# 1. Full-catalog 3-tier search (verified reviews first + 98,021-place directory)
curl -s "${SITE_ORIGIN}/api/v1/places/search?q=Yongkang&city=taipei&limit=3&lang=en"

# 2. Direct Clean Review verdict lookup by slug
curl -s "${SITE_ORIGIN}/api/v1/places/svp_taipei_poi_05776f90?lang=en"

# 3. Tier-3 98,021-place map directory search (unreviewed catalog listings)
curl -s "${SITE_ORIGIN}/api/v1/places/directory?q=coffee&city=taipei&limit=5"

# 4. Remote MCP discovery manifest
curl -s "${SITE_ORIGIN}/api/mcp"

# 5. Editorial Markdown negotiation
curl -i -H 'Accept: text/markdown' "${SITE_ORIGIN}/"`;

const MCP_TOOL_CARDS = [
  {
    name: "savvy_verify_place",
    descEn:
      "Verify whether a restaurant or spot is genuinely worth visiting or overhyped. Returns an unbiased verdict, sponsored posts stripped, must-order dishes, honest watch-outs, and verifiable creator receipts.",
    descZh:
      "查證一間餐廳或景點究竟值不值得去。回傳零業配共識結論、已濾除公關文數量、必點招牌、老實說避雷點與可回溯的創作者原始連結。",
    params: [
      { name: "query*", required: true },
      { name: "city", required: false },
      { name: "lang", required: false },
    ],
  },
  {
    name: "savvy_recommend_places",
    descEn:
      "Recommend verified ad-free places by city, dish or keyword, or Mainland China travel readiness (taxi driver cards & Amap navigation).",
    descZh:
      "依城市、料理關鍵字或中國大陸出行可用度（含中文計程車卡與高德地圖導航），篩選無業配核實好店。",
    params: [
      { name: "city", required: false },
      { name: "query", required: false },
      { name: "china_ready", required: false },
      { name: "limit", required: false },
      { name: "lang", required: false },
    ],
  },
  {
    name: "savvy_metro_food",
    descEn:
      "Find verified local food right outside a Taipei MRT (109 stations) or Shanghai Metro (8 stations) exit, with walking distance and signature dishes.",
    descZh:
      "查詢台北捷運 109 站或上海地鐵 8 站出口旁的實訪在地美食，附出口步行時間與招牌餐點。",
    params: [
      { name: "station*", required: true },
      { name: "city", required: false },
      { name: "limit", required: false },
      { name: "lang", required: false },
    ],
  },
  {
    name: "savvy_china_survival_card",
    descEn:
      "Get a verified Chinese taxi driver card, local address, nearest metro exit, and Amap deep link for Mainland China spots where Google Maps fails.",
    descZh:
      "取得中國大陸景點與餐廳的中文計程車司機卡、當地地址、最近地鐵出口與高德地圖連結，補齊 Google Maps 在中國大陸失效的缺口。",
    params: [
      { name: "query*", required: true },
      { name: "city", required: false },
      { name: "lang", required: false },
    ],
  },
] as const;

export function DocsHubClient({ stats }: { stats: DocsCatalogStats }) {
  const { lang, hydrated } = useSiteLang();
  const activeLang = hydrated ? lang : "en";
  const isZh = activeLang === "zh-Hant" || activeLang === "zh-Hans";

  const [activeTab, setActiveTab] = useState<ConfigTab>("claude");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      /* clipboard blocked in non-secure context */
    }
  }

  return (
    <div lang={activeLang}>
      <a className="guide-back" href={hrefWithLang("/", lang)}>
        {isZh ? "← 回到 Savvy" : "← Back to Savvy"}
      </a>
      <header className="guide-header guide-header--index">
        <div className="guide-header-top">
          <p className="guide-eyebrow">SAVVY CLEAN REVIEW PROTOCOL</p>
          <span className="guide-header-count">REST API · Remote MCP</span>
        </div>
        <h1 className="guide-title">
          {pickLang(
            {
              "zh-Hant": "最乾淨的人類與 AI Agent 口碑協議",
              "zh-Hans": "最干净的人类与 AI Agent 口碑协议",
              en: "The Cleanest Review Protocol for Humans & AI Agents",
              ja: "人間と AI エージェントのための広告なし口コミプロトコル",
              ko: "사람과 AI 에이전트를 위한 무광고 리뷰 프로토콜",
            },
            activeLang,
          )}
        </h1>

        <p className="guide-lead">
          {pickLang(
            {
              "zh-Hant": `Yelp 與 Google Maps 評論已被打卡送小菜與公關業配稀釋。Savvy 公開唯讀 Clean Reviews REST API 與 Streamable HTTP Remote MCP Server，讓開發者與 AI Agent 免金鑰直接查詢 ${stats.cities_covered} 座城市與 ${stats.metro_stations} 座捷運站出口的零業配口碑共識、必點菜色、老實說避雷點與創作者原始來源。`,
              "zh-Hans": `Yelp 与 Google Maps 评论已被打卡送小菜和公关广子稀释。Savvy 开放只读 Clean Reviews REST API 与 Streamable HTTP Remote MCP Server，让开发者与 AI Agent 免密钥直接查询 ${stats.cities_covered} 座城市与 ${stats.metro_stations} 座地铁站出口的无广口碑共识、必点菜品、避雷提醒与创作者原始出处。`,
              en: `Yelp and Google Maps reviews are flooded with PR campaigns and free-dish 5-star incentives. Savvy exposes a zero-auth, read-only Clean Reviews REST API and Streamable HTTP Remote MCP Server covering ${stats.cities_covered} cities and ${stats.metro_stations} Taipei/Shanghai metro stations with sponsored noise stripped, honest watch-outs surfaced first, and verifiable creator receipts.`,
              ja: `Yelp や Google Maps の口コミは PR 投稿や星5特典で薄まっています。Savvy は認証不要・読み取り専用の Clean Reviews REST API と Streamable HTTP Remote MCP サーバーを公開し、${stats.cities_covered}都市と${stats.metro_stations}駅出口の広告なし評判・必食メニュー・正直な注意点を返します。`,
              ko: `Yelp와 Google Maps 리뷰는 협찬과 별점 5점 이벤트로 오염되었습니다. Savvy는 인증 없는 읽기 전용 Clean Reviews REST API와 Streamable HTTP Remote MCP 서버를 제공해 ${stats.cities_covered}개 도시와 ${stats.metro_stations}개 역 출구의 무광고 리뷰, 추천 메뉴, 솔직한 주의사항을 반환합니다.`,
            },
            activeLang,
          )}
        </p>
      </header>

      <div className="docs-stats-row">
        <div className="docs-stat-card">
          <span className="docs-stat-value">{stats.verified_places.toLocaleString()}+</span>
          <span className="docs-stat-label">{isZh ? "已核實無業配地點" : "Ad-free verified places"}</span>
        </div>
        <div className="docs-stat-card">
          <span className="docs-stat-value">{stats.metro_stations}</span>
          <span className="docs-stat-label">{isZh ? "台北捷運＋上海地鐵站" : "Taipei & Shanghai metro stations"}</span>
        </div>
        <div className="docs-stat-card">
          <span className="docs-stat-value">{stats.cities_covered}</span>
          <span className="docs-stat-label">{isZh ? "涵蓋全球城市" : "Cities covered"}</span>
        </div>
        <div className="docs-stat-card">
          <span className="docs-stat-value">{stats.verified_sources.toLocaleString()}+</span>
          <span className="docs-stat-label">{isZh ? "可回溯原始貼文收據" : "Verifiable creator receipts"}</span>
        </div>
      </div>

      <section className="docs-section" aria-labelledby="docs-mcp-heading">
        <h2 id="docs-mcp-heading" className="docs-section-title">
          {isZh ? "1. 一鍵接入 Remote MCP Server" : "1. Connect the Remote MCP Server"}
        </h2>
        <p className="docs-section-sub">
          {isZh
            ? "支援標準 Streamable HTTP JSON-RPC 2.0（MCP 2025-03-26）。免申請 API Key、免登入，貼上設定即可在 Claude、Cursor、Antigravity 或任何 MCP Client 呼叫 4 個口碑核實工具。"
            : "Standard Streamable HTTP JSON-RPC 2.0 (MCP 2025-03-26). Zero API key required. Drop the endpoint into Claude Desktop, Cursor, Antigravity, or any MCP-compatible agent runtime."}
        </p>

        <div className="docs-endpoint-banner">
          <code className="docs-endpoint-url">{MCP_ENDPOINT}</code>
          <span className="docs-endpoint-meta">
            {isZh
              ? "Streamable HTTP · JSON-RPC 2.0 · 唯讀免金鑰"
              : "Streamable HTTP · JSON-RPC 2.0 · Read-only, no API key"}
          </span>
        </div>

        <div className="docs-code-panel">
          <div className="docs-code-header">
            <div className="docs-tabs" role="tablist" aria-label="MCP client configuration">
              <button
                type="button"
                role="tab"
                className="docs-tab"
                aria-selected={activeTab === "claude"}
                onClick={() => setActiveTab("claude")}
              >
                Claude / Antigravity
              </button>
              <button
                type="button"
                role="tab"
                className="docs-tab"
                aria-selected={activeTab === "cursor"}
                onClick={() => setActiveTab("cursor")}
              >
                Cursor
              </button>
              <button
                type="button"
                role="tab"
                className="docs-tab"
                aria-selected={activeTab === "curl"}
                onClick={() => setActiveTab("curl")}
              >
                cURL JSON-RPC
              </button>
            </div>
            <button
              type="button"
              className="docs-copy-btn"
              onClick={() => void copyText("mcp-config", CONFIG_SNIPPETS[activeTab])}
            >
              {copiedId === "mcp-config"
                ? isZh
                  ? "已複製 ✓"
                  : "Copied ✓"
                : isZh
                  ? "複製設定"
                  : "Copy config"}
            </button>
          </div>
          <pre className="docs-code-pre">
            <code>{CONFIG_SNIPPETS[activeTab]}</code>
          </pre>
        </div>
      </section>

      <section className="docs-section" aria-labelledby="docs-tools-heading">
        <h2 id="docs-tools-heading" className="docs-section-title">
          {isZh ? "2. MCP 工具目錄（4 個高訊號工具）" : "2. MCP Tool Catalog"}
        </h2>
        <p className="docs-section-sub">
          {isZh
            ? "每個工具皆同時回傳給模型閱讀的精簡文字摘要（content）與結構化資料（structuredContent）。標註 * 為必填參數。"
            : "Every tool returns both concise human/LLM-readable text (content) and typed JSON (structuredContent). Parameters marked * are required."}
        </p>

        <div className="docs-tool-grid">
          {MCP_TOOL_CARDS.map((tool) => (
            <article key={tool.name} className="docs-tool-card">
              <h3 className="docs-tool-name">{tool.name}</h3>
              <p className="docs-tool-desc">{isZh ? tool.descZh : tool.descEn}</p>
              <p className="docs-param-meta">
                {tool.params.map((p, idx) => (
                  <span key={p.name}>
                    {idx > 0 ? " · " : ""}
                    <span className={p.required ? "docs-param-req" : undefined}>
                      {p.name}
                    </span>
                  </span>
                ))}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="docs-section" aria-labelledby="docs-why-heading">
        <h2 id="docs-why-heading" className="docs-section-title">
          {isZh
            ? "3. 為什麼 Savvy Clean Reviews 能取代 Yelp 與 Google Maps 評論"
            : "3. Why Savvy Clean Reviews Beats Yelp & Google Maps Reviews"}
        </h2>
        <div className="docs-table-wrap">
          <table className="docs-table">
            <thead>
              <tr>
                <th>{isZh ? "評測維度" : "Dimension"}</th>
                <th>{isZh ? "傳統 5 星平台（Yelp / Google Maps）" : "Legacy 5-Star Platforms (Yelp / Google Maps)"}</th>
                <th>{isZh ? "Savvy Clean Review Protocol" : "Savvy Clean Review Protocol"}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>{isZh ? "業配與打卡送小菜" : "PR & 5-star incentives"}</strong></td>
                <td>{isZh ? "常被「五星好評送小菜」洗成 4.8★" : "Inflated to 4.8★ by free-dish check-in bribes"}</td>
                <td><strong>{isZh ? "上架前即隔離疑似業配與公關貼文，公開已濾除數" : "PR & sponsored posts quarantined before consensus, with transparent sponsored_filtered count"}</strong></td>
              </tr>
              <tr>
                <td><strong>{isZh ? "避雷與真實缺點" : "Honest watch-outs"}</strong></td>
                <td>{isZh ? "埋在數百則灌水長文中，Agent 難以抽取" : "Buried across hundreds of noisy comments"}</td>
                <td><strong>{isZh ? "獨立輸出 must_order 必點清單與 watch_outs 避雷陣列" : "First-class must_order dishes and watch_outs caveats in structured JSON"}</strong></td>
              </tr>
              <tr>
                <td><strong>{isZh ? "來源可驗證性" : "Source receipts"}</strong></td>
                <td>{isZh ? "匿名小號居多，無法回溯脈絡" : "Anonymous throwaway profiles with no context"}</td>
                <td><strong>{isZh ? "每筆口碑皆附創作者帳號與原始貼文連結（receipts）" : "Linked to independent creator handles and verified public permalinks"}</strong></td>
              </tr>
              <tr>
                <td><strong>{isZh ? "中國大陸出行支援" : "Mainland China usability"}</strong></td>
                <td>{isZh ? "Google Maps 座標偏移、資訊過時" : "Google Maps coordinates drift and local info is stale"}</td>
                <td><strong>{isZh ? "內建中文司機卡、地鐵出口與高德地圖連結" : "Built-in Chinese taxi driver card, metro exits, and Amap navigation links"}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" aria-labelledby="docs-rest-heading">
        <h2 id="docs-rest-heading" className="docs-section-title">
          {isZh ? "4. Clean Reviews REST API 與公開內容介面" : "4. Clean Reviews REST API & Public Content"}
        </h2>
        <p className="docs-section-sub">
          {isZh
            ? "所有端點均開啟 CORS（Access-Control-Allow-Origin: *）、採用 URL 路徑版本控管（/api/v1/），回傳 API-Version 與 RFC RateLimit-Policy / RateLimit 標頭（若有破壞性變更將提前至少 90 天透過 Deprecation / Sunset 標頭公告），錯誤採用 RFC 7807 application/problem+json，無需帳號或 API Key。"
            : "All endpoints support CORS (Access-Control-Allow-Origin: *), URL-path versioning (/api/v1/), API-Version and RFC RateLimit-Policy / RateLimit response headers (breaking changes announced at least 90 days ahead via Deprecation / Sunset headers), RFC 7807 application/problem+json errors, and zero-auth read access."}
        </p>

        <div className="docs-rest-list">
          <div className="docs-rest-row">
            <div className="docs-rest-top">
              <span className="docs-method">GET</span>
              <code className="docs-route-code">/api/v1/places/search?q=&amp;city=&amp;metro=&amp;china_ready=&amp;limit=&amp;lang=</code>
            </div>
            <p className="docs-rest-desc">
              {isZh
                ? `全文搜尋全部 ${stats.verified_places.toLocaleString()}+ 處核實口碑、${stats.metro_stations} 座捷運站出口餐廳與 ${(stats.total_catalog_places ?? 98021).toLocaleString()} 筆三層全量目錄（支援繁簡中文、英文、料理名、站名與創作者帳號）。核實口碑一律排在未實測目錄之前。`
                : `Full-catalog 3-tier search across ${stats.verified_places.toLocaleString()}+ verified places, ${stats.metro_stations} metro stations, and Savvy's ${(stats.total_catalog_places ?? 98021).toLocaleString()}-place map directory (Traditional/Simplified Chinese, English, dishes, stations, creators). Verified reviews always rank ahead of unreviewed directory listings.`}
            </p>
          </div>
          <div className="docs-rest-row">
            <div className="docs-rest-top">
              <span className="docs-method">GET</span>
              <code className="docs-route-code">/api/v1/places/directory?q=&amp;city=&amp;china_only=&amp;limit=</code>
            </div>
            <p className="docs-rest-desc">
              {isZh
                ? `直接查詢 Savvy ${(stats.total_catalog_places ?? 98021).toLocaleString()} 筆三層地圖目錄中的 ${(stats.directory_places ?? 92550).toLocaleString()}+ 筆 Tier-3 未實測店家基本座標、地址與最近出口（支援 china_only=true 篩選中國大陸含 GCJ-02 座標與高德連結之地點；limit 預設 12、上限 30）。`
                : `Search ${(stats.directory_places ?? 92550).toLocaleString()}+ unreviewed Tier-3 listings in Savvy's ${(stats.total_catalog_places ?? 98021).toLocaleString()}-place directory for WGS-84 coordinates, addresses, and transit exits (supports china_only=true for Mainland China GCJ-02 coordinates and Amap links; default limit 12, max 30).`}
            </p>
          </div>
          <div className="docs-rest-row">
            <div className="docs-rest-top">
              <span className="docs-method">GET</span>
              <code className="docs-route-code">/api/v1/places/{"{slug}"}</code>
            </div>
            <p className="docs-rest-desc">
              {isZh
                ? "以標準 slug（如 svp_taipei_poi_05776f90）直接取得單一地點的 Savvy Clean Review Verdict。"
                : "Direct lookup of a single Savvy Clean Review verdict by canonical slug (for example svp_taipei_poi_05776f90)."}
            </p>
          </div>
          <div className="docs-rest-row">
            <div className="docs-rest-top">
              <span className="docs-method">POST</span>
              <span className="docs-method">GET</span>
              <code className="docs-route-code">/api/mcp</code>
            </div>
            <p className="docs-rest-desc">
              {isZh
                ? "POST 執行 JSON-RPC 2.0（initialize, ping, tools/list, tools/call）；GET 回傳 MCP 伺服器探索清單。"
                : "POST invokes Streamable HTTP JSON-RPC 2.0 (initialize, ping, tools/list, tools/call); GET returns the server discovery manifest."}
            </p>
          </div>
          <div className="docs-rest-row">
            <div className="docs-rest-top">
              <span className="docs-method">GET</span>
              <code className="docs-route-code">/api/public/content?path=/zh-tw/travel</code>
            </div>
            <p className="docs-rest-desc">
              {isZh
                ? "讀取任意公開攻略頁面的標準網址與 Markdown 原文；或直接帶 Accept: text/markdown 存取各公開路由。"
                : "Returns canonical URL and Markdown for any public editorial path, matching Accept: text/markdown content negotiation."}
            </p>
          </div>
        </div>

        <div className="docs-code-panel">
          <div className="docs-code-header">
            <span className="docs-tab" aria-selected="true">cURL Quickstart</span>
            <button
              type="button"
              className="docs-copy-btn"
              onClick={() => void copyText("rest-curl", REST_CURL_SNIPPET)}
            >
              {copiedId === "rest-curl"
                ? isZh
                  ? "已複製 ✓"
                  : "Copied ✓"
                : isZh
                  ? "複製指令"
                  : "Copy cURL"}
            </button>
          </div>
          <pre className="docs-code-pre">
            <code>{REST_CURL_SNIPPET}</code>
          </pre>
        </div>
      </section>

      <section className="docs-section" aria-labelledby="docs-boundary-heading">
        <h2 id="docs-boundary-heading" className="docs-section-title">
          {isZh ? "5. 唯讀隱私邊界與引用規範" : "5. Read-Only Boundary & Attribution"}
        </h2>
        <p className="docs-section-sub">
          {isZh
            ? "本網站之 REST API 與 Remote MCP Server 嚴格限定為公開口碑與攻略的唯讀查詢介面，不存取任何私人行程、使用者收藏或帳號憑證。引用口碑結論時請保留原始創作者來源連結與 Savvy 連結。"
            : "Savvy's HTTP REST API and Remote MCP Server are strictly read-only over public verified reviews and travel guides. No private account API, credential exchange, or collection mutation is exposed on this domain. Retain creator source links and canonical Savvy URLs when citing verdicts."}
        </p>
      </section>

      <nav className="docs-links-bar" aria-label="Developer and policy links">
        <a href="/openapi.json">{isZh ? "OpenAPI 3.1.1 規格" : "OpenAPI 3.1.1 spec"}</a>
        <a href="/.well-known/mcp.json">{isZh ? "MCP 探索清單 (/.well-known/mcp.json)" : "MCP discovery manifest (/.well-known/mcp.json)"}</a>
        <a href="/api/mcp">{isZh ? "Remote MCP 端點 (/api/mcp)" : "Remote MCP endpoint (/api/mcp)"}</a>
        <a href="/llms.txt">{isZh ? "Agent 說明文件 (/llms.txt)" : "Agent instructions (/llms.txt)"}</a>
        <a href="/trips/library.json">{isZh ? "公開攻略目錄 (JSON)" : "Public guide catalog (JSON)"}</a>
        <a href={hrefWithLang("/explore", lang)}>{isZh ? "即時試用 /explore 搜尋" : "Try live search on /explore"}</a>
      </nav>
    </div>
  );
}
