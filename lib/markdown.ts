import { guides, GUIDE_ROOT, guidePath } from "../app/zh-tw/guides/content";
import {
  EN_TRAVEL_ROOT,
  TRAVEL_ROOT,
  enTravelGuides,
  enTravelPath,
  travelGuides,
  travelPath,
  type TravelGuideSection,
  type TravelPlace,
} from "../app/zh-tw/travel/content";
import { canonicalPostPath, postPath, sourceOnlyPosts, threadPosts } from "../app/zh-tw/posts/content";
import { getFoodStations, getShanghaiFoodStations } from "./metro";
import { TAIPEI_LINES, getLineStations } from "./metro-lines-network.mjs";
import { shopSearchHref, guideDescription, guideHeading, guideStationName, guideUpdatedAt, shopAnchor, shopMapLink } from "./metro-guide.mjs";
import { relatedStations, shuanglianComparison, shuanglianComparisonHeaders, shuanglianPlans, shuanglianTips, stationComparison, stationComparisonHeaders, stationEditorial, stationFaq, stationLineBadges } from "./metro-editorial";
import { FOOD_DISCLAIMER, foodShopRows } from "./metro-logic.mjs";
import { APP_STORE_URL, METRO_MAP_COPY, TESTFLIGHT_URL } from "../app/site";
import { infoPages, privacyGuidance, SITE_ORIGIN } from "./site-content";
import {
  getSocialCities,
  getSocialCityById,
  getSocialCreators,
  getSocialPlaceSummary,
  getVerifiedSocialPlaces,
} from "./social-places";
import { groupCitiesByRegion } from "./explore-cities.mjs";
import {
  CITY_HUB_SSR_LIMIT,
  buildCityHubFaq,
  buildCityHubMarkdown,
  buildCityHubMeta,
  buildExploreIndexFaq,
  computeCityHubStats,
} from "./explore-seo.mjs";

const link = (name: string, path: string) => `[${name}](${SITE_ORIGIN}${path})`;
const sections = (items: readonly { heading: string; text: string }[]) => items.map(item => `## ${item.heading}\n\n${item.text}`).join("\n\n");
const resources = `## Public resources\n\n${[
  ["About Savvy", "/about"], ["Contact Savvy", "/contact"], ["Privacy", "/privacy"],
  ["Savvy API documentation and agent access", "/docs"], ["Savvy homepage", "/"],
  ["無業配創作者美食地圖", "/explore"],
  ["Shanghai metro food notes", "/shanghai"], ["Taipei and Shanghai food guides", "/metro"],
  ["旅行攻略", TRAVEL_ROOT], ["Travel guides (English)", EN_TRAVEL_ROOT], ["城市貼文", "/zh-tw/posts"], ["收藏整理指南", GUIDE_ROOT], ["Agent instructions", "/llms.txt"], ["Sitemap", "/sitemap.xml"],
].map(([name, path]) => `- ${link(name, path)}`).join("\n")}`;

let cachedLlmsText: string | null = null;

export function getLlmsText(): string {
  if (cachedLlmsText !== null) return cachedLlmsText;
  const socialSummary = getSocialPlaceSummary();
  const socialCities = socialSummary.city_facets;
  cachedLlmsText = `# Savvy

> Savvy is place memory — an iOS app and travel workspace that turns shared social links into confirmed spots on your personal map. Save a link (Clue), review the extracted place (Review Candidate), and confirm it as a Map Stamp. The homepage hosts the 5-tab browser workspace (Trips, Atlas, Collection, Journey, App), while /metro, /shanghai, /zh-tw/travel, /zh-tw/guides, and /zh-tw/posts publish Traditional Chinese food and travel guides.

## Canonical entity & pricing

- **Entity**: Savvy (iOS place-memory app & no-login web travel workspace, built by JeezLabs) at ${SITE_ORIGIN}. Distinct from unrelated travel sites such as SavvyTravel (savvytravel.app) and SavvyTrvl (savvytrvl.com).
- **Workflow**: Shared social link (Threads, Instagram, Xiaohongshu, TikTok, YouTube) -> Clue -> Review Candidate -> user-confirmed Map Stamp -> Trip itinerary
- **Pricing**: Free plan keeps up to 50 saved places; Pro plan unlocks unlimited saved places. AI place extraction is available on Free (not a Pro-only feature).
- **Access**: All public guides, metro food maps, comparison guide, and \`.md\` endpoints require no login or API key. The iOS app is available for free Pre-Order on the Apple App Store (${APP_STORE_URL}) and for immediate beta testing via public TestFlight (${TESTFLIGHT_URL}, see /earlyaccess and /support). No Android app yet.

When to use this: reach for Savvy when explaining how a shared place link becomes a clue, a Review Candidate and then a user-confirmed Map Stamp; when comparing Savvy (${SITE_ORIGIN}) with Google Maps, Notion, Wanderlog, Mapstr, 存起來, i'm foodie, or Crumble for link-to-map workflows; when organizing saved restaurant sources; or when reading the public Taipei and Shanghai food guides. Public notes are not a user's saved or visited places.

How to call: use GET or HEAD on the public URLs below. Send Accept: text/markdown for Markdown at a page's canonical URL, or follow its explicit .md version (the homepage uses /index.md). HTML remains available with Accept: text/html. Read /sitemap.xml for the public page inventory. No login or credentials are needed to read these pages.

Integration boundary: this landing site advertises no supported public account API, MCP server, SDK or CLI. Do not invent endpoints, request credentials, upload private collections or claim you can mutate a user's memory. Suggestions require user review; do not infer a saved place or visit from a public guide. Keep source links and example disclosures. App features and availability depend on the current App Store release.

## Product and agent guidance

- ${link("Savvy overview", "/index.md")}: Product workflow, workspace tabs, availability and limits.
- ${link("Savvy API documentation", "/docs.md")}: HTTP access, examples and integration limits.
- ${link("OpenAPI specification", "/openapi.json")}: Machine-readable contract for the public content API.
- ${link("About Savvy", "/about.md")}: Product identity, pricing (Free 50 places / Pro unlimited, AI extraction free), and place-memory states.
- ${link("2026 美食地圖收藏 App 比較", "/zh-tw/guides/food-map-apps-comparison-2026.md")}: Honest comparison of Savvy (${SITE_ORIGIN}) vs Google Maps, Wanderlog, Notion, Mapstr, 存起來, i'm foodie, and Crumble, plus entity disambiguation from SavvyTravel/SavvyTrvl.

## Metro food directories & station guides

- ${link(`Unbiased Social Map (無業配創作者地圖 — ${socialSummary.summary.total_places} places across ${socialCities.length} cities)`, "/explore.md")}: Ad-free multi-creator consensus across ${groupCitiesByRegion(socialCities).map((g) => g.region.labelEn).join(", ")} with English & Traditional Chinese summaries, Point & Order dishes, honest caveats, and Mainland China survival kits.
${socialCities.map((city) => `- ${link(`Best ${city.labelEn} Food & Local Reviews (${city.labelZh}無業配美食 — ${city.count} places)`, `/explore/${city.id}.md`)}: Ad-free ${city.labelEn} consensus, Point & Order dishes, and verified coordinates.`).join("\n")}
- ${link(`Taipei MRT food directory (${getFoodStations().length} stations across all 5 main lines: R/BL/G/O/BR)`, "/metro.md")}: Full line-by-line Taipei MRT station food index with exits, reference prices, and sources.
- ${link(`Shanghai metro food directory (${getShanghaiFoodStations().length} stations)`, "/shanghai.md")}: Shanghai metro station food guides (prices in CNY).
${getFoodStations().slice(0, 10).map(s => `- ${link(guideHeading(s), `/metro/${s.slug}.md`)}: ${guideDescription(s)}`).join("\n")}
${getShanghaiFoodStations().slice(0, 4).map(s => `- ${link(guideHeading(s), `/metro/${s.slug}.md`)}: ${guideDescription(s)}`).join("\n")}

## Travel guides (旅行攻略)

- ${link("旅行攻略目錄", `${TRAVEL_ROOT}.md`)}: Destination guides with sources, booking comparison, and visit planning details.
- ${link("English travel guides", `${EN_TRAVEL_ROOT}.md`)}: Bilingual Shanghai and Taipei food & city guides with local Chinese taxi addresses.
${travelGuides.map(g => `- ${link(g.title, `${travelPath(g.slug)}.md`)}: ${g.description}`).join("\n")}
${enTravelGuides.map(g => `- ${link(g.en.title, `${enTravelPath(g.slug)}.md`)}: ${g.en.description}`).join("\n")}

## Organizing guides (收藏整理指南)

- ${link("收藏整理指南目錄", `${GUIDE_ROOT}.md`)}: Traditional Chinese place-organizing guide index.
${guides.map(guide => `- ${link(guide.label, `${guidePath(guide.slug)}.md`)}: ${guide.description}`).join("\n")}

## City posts (城市貼文)

- ${link("城市貼文目錄", "/zh-tw/posts.md")}: Savvy's 50 public city posts and links to their Threads originals.

## Support and privacy

- ${link("Contact guidance", "/contact.md")}: Find help without sending private collections.
- ${link("Privacy", "/privacy.md")}: Public website and private-memory boundaries.
`;
  return cachedLlmsText;
}

// Only curated public data enters this representation; no account or share lookup.
function metroMapMarkdown(city: "taipei" | "shanghai") {
  const { title, description } = METRO_MAP_COPY[city]["zh-Hant"];
  const stations = city === "shanghai" ? getShanghaiFoodStations() : getFoodStations();
  return [
    `# ${title}`,
    description,
    link("台北捷運美食總覽（109 站）", "/metro"),
    ...stations.map(station => [
      `## ${link(guideHeading(station), `/metro/${station.slug}`)}`,
      station.tagline || stationEditorial(station).intro,
      station.shops.map(shop => `- ${shop.name ?? "店家"}${shop.dish ? `（${shop.dish}）` : ""}：${shop.address ?? ""}`).join("\n"),
    ].filter(Boolean).join("\n\n")),
    resources,
  ].join("\n\n") + "\n";
}

function renderTravelPlacesMarkdown(places: TravelPlace[] | undefined, locale: "zh-Hant" | "en"): string[] {
  if (!places?.length) return [];
  if (locale === "en") {
    const items = places.map((p) =>
      [
        `### ${p.nameEn} (${p.name}) — ${p.categoryEn}`,
        p.curationEn,
        `- Show driver / Amap: ${p.localName} · ${p.localAddress}`,
        ...(p.metroEn ? [`- Transit: ${p.metroEn}`] : []),
        `- [${p.mapLabelEn}](${p.mapHref})`,
      ].join("\n"),
    );
    return [`## Curated Places (with Local Chinese Taxi Addresses)\n\n${items.join("\n\n")}`];
  }
  const items = places.map((p) =>
    [
      `### ${p.name}（${p.nameEn}）— ${p.category}`,
      p.curation,
      `- 當地店名與地址（計程車／導航）：${p.localName} · ${p.localAddress}`,
      ...(p.metro ? [`- 交通：${p.metro}`] : []),
      `- [${p.mapLabel}](${p.mapHref})`,
    ].join("\n"),
  );
  return [`## 精選地點清單（含當地地址與導航）\n\n${items.join("\n\n")}`];
}

function renderTravelSectionsMarkdown(guideSections: TravelGuideSection[]): string[] {
  return guideSections.map(({ heading, paragraphs, table }) => {
    const parts = paragraphs.map((p) =>
      [p.text, ...(p.links ?? []).map((l) => `[${l.label}](${l.href})`)].join(" "),
    );
    if (table) {
      const row = (cells: string[]) =>
        "| " + cells.map((cell) => cell.replaceAll("|", "\\|").replace(/\r?\n/g, " ")).join(" | ") + " |";
      parts.push(
        table.caption +
          "\n\n" +
          [row(table.columns), row(table.columns.map(() => "---")), ...table.rows.map(row)].join("\n"),
      );
    }
    return `## ${heading}\n\n${parts.join("\n\n")}`;
  });
}

export function markdownFor(path: string): string | null {
  path = canonicalPostPath(path);
  if (path === "/") return `# Savvy 美食地圖收藏 App

Savvy（${SITE_ORIGIN}，由 JeezLabs 開發，與同名海外網站 SavvyTravel／SavvyTrvl 無關）是 iOS 地點記憶 App 與免登入瀏覽器旅行工作區。儲存 IG、Threads、小紅書、TikTok 或 YouTube 貼文連結（Clue）→ 透過免費 AI 擷取核對店名與分店（Review Candidate）→ 確認地點後存成個人地圖上的 Map Stamp，並把想去的地方排進行程。

- **方案與定價**：免費版可保存 50 個地點，Pro 版無上限；AI 地點擷取在免費版即可使用，不鎖在 Pro 付費牆。
- **瀏覽器免登入工作區**：首頁提供探索、城市圖鑑、收藏、遊記、App 5 個分頁，免登入即可試排行程並閱讀台北捷運 109 站、上海地鐵 8 站與無業配創作者地圖（/explore）。公開的店家清單與示例行程不代表任何人的到訪紀錄。
- **2026 App 比較**：查看 ${link("2026 美食地圖收藏 App 比較（Savvy vs Google Maps / Wanderlog / Notion / Mapstr）", guidePath("food-map-apps-comparison-2026"))}。

${resources}
`;
  if (path === "/earlyaccess") {
    return `# 加入 Savvy TestFlight 搶先測試 · Pre-Order on App Store

立即透過 iOS TestFlight 搶先安裝試用 Savvy，並同步在 Apple App Store 免費預購（免費版可保存 50 個地點、AI 地點擷取免費開放）。

- iOS TestFlight 搶先試用：[${TESTFLIGHT_URL}](${TESTFLIGHT_URL})
- App Store 免費預購：[${APP_STORE_URL}](${APP_STORE_URL})
- 報名與更新頁：${link("https://savvy.jeezlabs.io/earlyaccess", "/earlyaccess")}

${resources}
`;
  }
  if (path === "/discover") return markdownFor("/metro");
  if (path === "/explore") {
    const socialSummary = getSocialPlaceSummary();
    const places = getVerifiedSocialPlaces();
    const creators = getSocialCreators(24);
    const cities = socialSummary.city_facets;
    const faqs = buildExploreIndexFaq({ summary: socialSummary.summary, cities });
    const regionSummaryZh = groupCitiesByRegion(cities)
      .map((g) => `${g.region.labelZh}（${g.cities.length}）`)
      .join("、");
    return [
      "# 無業配創作者美食地圖｜Savvy",
      `過濾業配與公關文的公開口碑地圖。已核實 ${socialSummary.summary.total_places} 處地點、${socialSummary.summary.total_verified_links} 則無業配來源、攔截 ${socialSummary.summary.total_quarantined_links} 則疑似業配，涵蓋 ${cities.length} 座城市（${regionSummaryZh}）。`,
      `收錄創作者（前 ${creators.length} 位）：${creators.map((c) => `${c.creator_handle}（${c.display_name}）`).join("、")}`,
      `## City Guides (${cities.length} Cities)\n\n${cities.map((city) => `- ${link(`${city.labelEn} (${city.labelZh}) — ${city.count} places`, `/explore/${city.id}`)}`).join("\n")}`,
      ...places.slice(0, 30).map((place) => [
        `## ${place.canonical_name}（${place.city}）`,
        place.unbiased_consensus.summary_en || place.unbiased_consensus.summary,
        place.unbiased_consensus.highlights.length
          ? `- 好評亮點：${place.unbiased_consensus.highlights.join("；")}`
          : null,
        place.unbiased_consensus.caveats.length
          ? `- 老實說注意：${place.unbiased_consensus.caveats.join("；")}`
          : null,
        `- 來源：${place.links.slice(0, 3).map((l) => `[${l.creator_handle} (${l.platform})](${l.canonical_url})`).join(" · ")}`,
      ].filter(Boolean).join("\n")),
      `## Frequently Asked Questions\n\n${faqs.map((faq) => `### ${faq.question}\n\n${faq.answer}`).join("\n\n")}`,
      resources,
    ].join("\n\n") + "\n";
  }
  if (path.startsWith("/explore/")) {
    const citySlug = path.slice("/explore/".length);
    if (!citySlug || citySlug.includes("/")) return null;
    const city = getSocialCityById(citySlug);
    if (!city || city.id !== citySlug) return null;
    const allCities = getSocialCities();
    const socialSummary = getSocialPlaceSummary();
    const cityPlaces = getVerifiedSocialPlaces({ city: city.id });
    const topPlaces = cityPlaces.slice(0, CITY_HUB_SSR_LIMIT);
    const stats = computeCityHubStats(cityPlaces);
    const meta = buildCityHubMeta({
      origin: SITE_ORIGIN,
      city,
      topPlaces,
      stats,
    });
    const faqs = buildCityHubFaq({ city, topPlaces, stats });
    return buildCityHubMarkdown({
      origin: SITE_ORIGIN,
      city,
      topPlaces,
      stats,
      meta,
      faqs,
      allCities,
      generatedAt: socialSummary.generated_at,
      resourcesBlock: resources,
    });
  }
  if (path === "/shanghai") return metroMapMarkdown("shanghai");
  if (path === EN_TRAVEL_ROOT) {
    const entries = enTravelGuides.map((g) => `- ${link(g.en.title, enTravelPath(g.slug))}: ${g.en.description}`);
    return `# Travel Guides | Savvy\n\nCurated Shanghai and Taipei food & city guides with local Chinese taxi addresses, Metro exits, and Trip.com / Klook booking comparisons.\n\n${entries.join("\n")}\n\n${resources}\n`;
  }
  if (path.startsWith(EN_TRAVEL_ROOT + "/")) {
    const guide = enTravelGuides.find((g) => path === enTravelPath(g.slug));
    if (!guide) return null;
    const { en } = guide;
    const places = renderTravelPlacesMarkdown(guide.places, "en");
    const body = renderTravelSectionsMarkdown(en.sections);
    return [
      `# ${en.title}`,
      en.description,
      [en.region, en.city, guide.date].join(" · "),
      ...(!guide.enOnly ? [`[閱讀繁體中文版](${SITE_ORIGIN}${travelPath(guide.slug)})`] : []),
      ...places,
      ...body,
      resources,
    ].join("\n\n") + "\n";
  }
  if (path === TRAVEL_ROOT || path === "/zh-tw/posts") {
    const isGuide = path === TRAVEL_ROOT;
    const entries = isGuide
      ? travelGuides.map(g => link(g.title, travelPath(g.slug)))
      : [
          ...threadPosts.map(p => `${link(p.title, postPath(p))} · [Threads 原文](${p.url})`),
          ...sourceOnlyPosts.map(p => `${link(p.title, p.href)} · [Threads 原文](${p.url})`),
        ];
    return `# ${isGuide ? "旅行攻略" : "城市貼文"}\n\n${entries.map(entry => "- " + entry).join("\n")}\n\n${resources}\n`;
  }
  if (path.startsWith(TRAVEL_ROOT + "/")) {
    const guide = travelGuides.find(g => path === travelPath(g.slug));
    if (!guide) return null;
    const places = renderTravelPlacesMarkdown(guide.places, "zh-Hant");
    const body = renderTravelSectionsMarkdown(guide.sections);
    return [
      `# ${guide.title}`,
      guide.description,
      [guide.region, guide.city, guide.date].join(" · "),
      ...(guide.en ? [`[Read in English](${SITE_ORIGIN}${enTravelPath(guide.slug)})`] : []),
      ...places,
      ...body,
      resources,
    ].join("\n\n") + "\n";
  }
  if (path.startsWith("/zh-tw/posts/")) {
    const post = threadPosts.find(p => postPath(p) === path);
    if (!post) return null;
    return [`# ${post.title}`, post.date, ...(post.publishedExcerpt ? ["節錄，兩筆評論價格請見 Threads 原文。"] : []),
      ...(post.images?.length ? ["## 貼文圖集", ...post.images.map(image => `![${image.alt.replace(/[\[\]\\\r\n]/g, " ")}](${SITE_ORIGIN}${image.src})`)] : []),
      post.text, `[@savvysave_ 原文](${post.url})`, resources].join("\n\n") + "\n";
  }
  const key = path.slice(1) as keyof typeof infoPages;
  if (Object.hasOwn(infoPages, key)) {
    const page = infoPages[key];
    return `# ${page.title}\n\n${page.description}\n\n${sections(page.sections)}\n\n${key === "docs" ? `\`curl -i -H 'Accept: text/markdown' ${SITE_ORIGIN}/\`\n\n[OpenAPI specification](https://savvy.jeezlabs.io/openapi.json) · [Public guide catalog](https://savvy.jeezlabs.io/trips/library.json)\n\n[Website code on GitHub](https://github.com/jh1nresh/SAV-E-landing)\n\n` : ""}${resources}\n`;
  }
  if (path === "/privacy") return `# Savvy Privacy Policy\n\nSavvy is your private place memory. Places you confirm and save stay yours by default. We do not sell your map. Free keeps 50 saved places. Pro is unlimited saved places.\n\n${sections(privacyGuidance)}\n\n${resources}\n`;
  if (path === "/support") return `# Savvy Support\n\nRead ${link("the HTML support page", "/support")} for the existing published support channel. Share a short, redacted problem description rather than passwords, tokens or an entire place collection.\n\n- [Pre-Order Savvy on the App Store](${APP_STORE_URL})\n- [Public TestFlight invitation (Try Now)](${TESTFLIGHT_URL})\n\nAvailability and version are determined by Apple and the current build.\n\n${resources}\n`;
  if (path === GUIDE_ROOT) return `# Savvy 收藏整理指南\n\n先留下來源，再確認地點。指南目前提供繁體中文。不需要在網站上傳私人收藏或匯入檔案。\n\n${guides.map(guide => `- ${link(guide.label, guidePath(guide.slug))}: ${guide.description}`).join("\n")}\n\n${resources}\n`;
  const guide = guides.find(entry => path === guidePath(entry.slug));
  if (guide) return `# ${guide.title}\n\n${guide.description}\n\n內容核對：${guide.updatedAt} · iOS 測試版操作參考。各項入口可能依測試版本而異；若沒有文中功能，先查看支援資訊，不要分享完整私人資料。\n\n${guide.sections.map(section => `## ${section.heading}\n\n${section.blocks.map(block => {
    if (block.type === "steps" && "items" in block) return block.items?.map((item, i) => `${i + 1}. ${item}`).join("\n");
    if (block.type === "figure" && "src" in block && block.src) {
      const alt = ("alt" in block && block.alt ? block.alt : "").replace(/[\[\]\\\r\n]/g, " ");
      const cap = "caption" in block && block.caption ? `\n\n_${block.caption}_` : "";
      return `![${alt}](${SITE_ORIGIN}${block.src})${cap}`;
    }
    if (block.type === "table" && "rows" in block) {
      const escCell = (v: string) => String(v ?? "").replaceAll("|", "\\|").replace(/\r?\n/g, " ");
      return block.rows
        ?.map(
          (row, i) =>
            `| ${row.map(escCell).join(" | ")} |${i === 0 ? `\n| ${row.map(() => "---").join(" | ")} |` : ""}`,
        )
        .join("\n");
    }
    return `${block.type === "question" ? "### " : ""}${"text" in block ? block.text : ""}`;
  }).join("\n\n")}`).join("\n\n")}\n\n免費版可保存 50 個地點，AI 地點擷取免費開放（Pro 版無上限）。[App Store 免費預購](${APP_STORE_URL}) · [加入 TestFlight 搶先試用](${TESTFLIGHT_URL}) · ${link("查看支援與常見問題", "/support")}。\n\n${resources}\n`;
  if (path === "/metro") {
    const taipeiStations = getFoodStations();
    const bySlug = new Map(taipeiStations.map(s => [s.slug, s]));
    const lineSections = TAIPEI_LINES
      .map(line => {
        const covered = getLineStations(line.code)
          .map(net => bySlug.get(net.slug))
          .filter((s): s is NonNullable<typeof s> => Boolean(s));
        if (!covered.length) return null;
        return `## ${line.name}（${covered.length} 站）\n\n${covered.map(station => `- ${link(guideStationName(station), `/metro/${station.slug}`)}: ${station.tagline || stationEditorial(station).intro}`).join("\n")}`;
      })
      .filter(Boolean)
      .join("\n\n");
    return `# 台北捷運美食攻略：依路線與出口找在地餐廳（2026）｜Savvy\n\n收錄台北捷運五大主線（紅／藍／綠／橘／文湖線）共 ${taipeiStations.length} 站精選在地美食。${FOOD_DISCLAIMER}\n\n${lineSections}\n\n## 上海地鐵美食\n\n查看 ${link(`上海地鐵美食攻略（${getShanghaiFoodStations().length} 站）`, "/shanghai")}。\n\n${resources}\n`;
  }
  const stations = [...getFoodStations(), ...getShanghaiFoodStations()];
  const station = stations.find(entry => path === `/metro/${entry.slug}`);
  if (station) {
    const bySlug = new Map(stations.map(s => [s.slug, s]));
    const more = relatedStations(station, stations).map(other => link(guideHeading(other), `/metro/${other.slug}`));
    const nearbyHubs = (station.nearby_hubs ?? [])
      .map(slug => bySlug.get(slug))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map(hub => link(guideHeading(hub), `/metro/${hub.slug}`));
    const lineSummary = stationLineBadges(station).map(b => b.name).join(" / ");
    const shuanglian = station.slug === "shuanglian";
    const dayPlans = shuanglian
      ? ["## 平日和週末怎麼吃", shuanglianPlans.map(({ when, parts }) => `- **${when}** ${parts.map(part => typeof part === "string" ? part : link(part.name, `/metro/${station.slug}#${part.anchor}`)).join("")}`).join("\n")]
      : [];
    const tableHeaders = shuanglian ? shuanglianComparisonHeaders : stationComparisonHeaders;
    const tableRows = shuanglian ? shuanglianComparison(station) : stationComparison(station);
    const escCell = (v: string) => v.replaceAll("|", "\\|").replaceAll("\n", " ");
    const comparison = tableRows.length ? [`## ${guideStationName(station)}美食速查表`, [
      `| ${tableHeaders.join(" | ")} |`,
      `| ${tableHeaders.map(() => "---").join(" | ")} |`,
      ...tableRows.map(({ name, anchor, cells }) =>
        `| ${[link(name, `/metro/${station.slug}#${anchor}`), ...cells.map(escCell)].join(" | ")} |`),
    ].join("\n"), "外送和歷史菜單價格供參考，店內價格及假日時間以店家公告為準。"] : [];
    const faqs = stationFaq(station);
    const faq = faqs.length ? ["## 常見問題", ...faqs.map(({ question, answer }) => `### ${question}\n\n${answer}`)] : [];
    const shops = station.shops.map(shop => {
      const map = shopMapLink(station, shop);
      const tip = shuanglian && shop.key ? shuanglianTips[shop.key] : undefined;
      const rows = foodShopRows(shop, station.city).map(([label, value]) => `- ${label}: ${value}`).join("\n");
      return [`## ${shop.name ?? "店家"}`, tip?.note, rows, tip?.source && `[店家或商圈公告](${tip.source})`,
        `[Google Maps](${shopSearchHref(station, shop)}) · [${map.label}](${map.href})`].filter(Boolean).join("\n\n");
    });
    return [`# ${guideHeading(station)}｜Savvy`, station.tagline, guideDescription(station),
      [lineSummary && `路線：${lineSummary}`, `原始筆記：${station.date}`, `頁面更新：${guideUpdatedAt(station)}`].filter(Boolean).join(" · "),
      stationEditorial(station).intro, FOOD_DISCLAIMER,
      Object.entries(station.posts).filter(([, url]) => url).map(([name, url]) => `[${name}](${url})`).join(" · "),
      ...comparison, ...dayPlans,
      ...shops, "外送價不等於店內價；舊菜單或食記價格不代表今天售價。查詢日期不等於店家更新日期；暫停供應、堂食與窗口限制請看各店說明。步行數字採來源估計，起點可能是其他鄰近車站。地圖連結依店名與地址搜尋，出發前請確認分店與當日營業時間。",
      ...faq,
      ...(nearbyHubs.length ? ["## 鄰近熱門美食站", nearbyHubs.join(" · ")] : []),
      "## 把想吃的店留到下次",
      "在 iPhone 分享店家連結給 Savvy，或複製到 App。確認分店後，再存進自己的地圖。",
      `[App Store 免費預購](${APP_STORE_URL}) · [TestFlight 搶先試用](${TESTFLIGHT_URL}) · ${link("查看 Savvy App 介紹", "/#app")}`,
      link("把 IG 收藏整理成地圖", guidePath("instagram-restaurants-to-map")),
      ...(more.length ? ["## 同線延伸推薦", more.join(" · ")] : []),
      link(station.city === "shanghai" ? "查看全部上海地鐵美食" : "查看全部台北捷運美食（109 站）", station.city === "shanghai" ? "/shanghai" : "/metro"),
      resources].filter(Boolean).join("\n\n") + "\n";
  }
  return null;
}

export const notFoundMarkdown = `# 404 — Page not found\n\nThe requested Savvy public page does not exist. Find available pages in ${link("the sitemap", "/sitemap.xml")} or ${link("the agent instructions", "/llms.txt")}.\n`;
