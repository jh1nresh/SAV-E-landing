import { guides, GUIDE_ROOT, guidePath } from "../app/zh-tw/guides/content";
import { enGuides, EN_GUIDE_ROOT, enGuidePath } from "../app/en/guides/content";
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
import {
  TAIPEI_LINES,
  getLineStations,
  getTaipeiLineBySlug,
  taipeiLineHubPath,
} from "./metro-lines-network.mjs";
import {
  compactExitWalk,
  compactHours,
  compactPrice,
  extractPriceRange,
  extractStationExits,
  formatExitsEn,
  formatPriceEn,
  guideDescription,
  guideHeading,
  guideHeadingEn,
  guideStationName,
  guideUpdatedAt,
  sanitizeDishForDescription,
  shopMapLink,
  shopSearchHref,
  stationNameEn,
} from "./metro-guide.mjs";
import {
  TAIPEI_LINE_TRAVEL_SLUGS,
  enLineHubFaq,
  enLineHubIntro,
  enLineHubTitle,
  enShopDisplayName,
  enShopMapLabel,
  formatShopExitEn,
  formatShopHoursEn,
  formatShopPriceEn,
  getTaipeiLineHubData,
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
  topDishesEn,
} from "./metro-editorial";
import { FOOD_DISCLAIMER, foodShopRows } from "./metro-logic.mjs";
import { APP_STORE_URL, METRO_MAP_COPY, TESTFLIGHT_URL } from "../app/site";
import { getCatalogStats } from "./clean-review-engine";
import { infoPages, SITE_ORIGIN } from "./site-content";
import {
  APPLE_MANAGE_SUBSCRIPTIONS_URL,
  APPLE_STANDARD_EULA_URL,
  PRIVACY_DOC_BY_LANG,
  TERMS_DOC_BY_LANG,
  renderLegalMarkdown,
} from "./legal-content";
import {
  findSocialPlaceForMetroShop,
  getSocialCities,
  getSocialCityById,
  getSocialCreators,
  getSocialPlaceSummary,
  getVerifiedSocialPlaceBySlug,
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
import {
  buildPlaceFaq,
  buildPlaceMarkdown,
  buildPlaceMeta,
  cleanPlaceCaveats,
  cleanPlaceHighlights,
  resolvePlaceCityFacet,
} from "./place-seo.mjs";

const link = (name: string, path: string) => `[${name}](${SITE_ORIGIN}${path})`;
const sections = (items: readonly { heading: string; text: string }[]) => items.map(item => `## ${item.heading}\n\n${item.text}`).join("\n\n");
const LAUNCH_PRICING_EN =
  "Free includes 15 saved places and 10 daily Savvy AI requests (zero ads); optional Savvy Pro ($6.99/mo or $39.99/yr US base, 7-day free trial) unlocks unlimited saved places and AI requests.";
const LAUNCH_PRICING_ZH =
  "免費版含 15 個收藏地點與每日 10 次 Savvy AI 請求（零廣告）；Pro 版（美區定價 $6.99/月 或 $39.99/年，含 7 天免費試用）解鎖無限收藏地點與 AI 請求。";

const resources = `## Public resources\n\n${[
  ["About Savvy", "/about"], ["Contact Savvy", "/contact"], ["Privacy", "/privacy"], ["Terms of Use", "/terms"],
  ["Savvy API documentation and agent access", "/docs"], ["Savvy iOS App homepage", "/"],
  ["Savvy Web Travel Planner", "/planner"],
  ["無業配創作者美食地圖", "/explore"],
  ["Shanghai metro food notes", "/shanghai"], ["Taipei and Shanghai food guides", "/metro"],
  ["Taipei & Shanghai metro food guides (English)", "/en/metro"],
  ["旅行攻略", TRAVEL_ROOT], ["Travel guides (English)", EN_TRAVEL_ROOT], ["城市貼文", "/zh-tw/posts"], ["收藏整理指南", GUIDE_ROOT], ["Guides (English)", EN_GUIDE_ROOT], ["Agent instructions", "/llms.txt"], ["Full LLM index", "/llms-full.txt"], ["Sitemap", "/sitemap.xml"],
].map(([name, path]) => `- ${link(name, path)}`).join("\n")}`;

let cachedLlmsText: string | null = null;
let cachedLlmsFullText: string | null = null;
let cachedEnMetroMarkdown: string | null = null;
const cachedEnMetroLineMarkdown = new Map<string, string>();
const cachedEnMetroSlugMarkdown = new Map<string, string>();
let cachedAllStations: ReturnType<typeof getFoodStations> | null = null;
let cachedStationsBySlug: Map<string, ReturnType<typeof getFoodStations>[number]> | null = null;

function getAllStationsIndex() {
  if (!cachedAllStations || !cachedStationsBySlug) {
    cachedAllStations = [...getFoodStations(), ...getShanghaiFoodStations()];
    cachedStationsBySlug = new Map(cachedAllStations.map((s) => [s.slug, s]));
  }
  return { stations: cachedAllStations, bySlug: cachedStationsBySlug };
}

export function getLlmsText(): string {
  if (cachedLlmsText !== null) return cachedLlmsText;
  const socialSummary = getSocialPlaceSummary();
  const socialCities = socialSummary.city_facets;
  const catalogStats = getCatalogStats();
  cachedLlmsText = `# Savvy

> Savvy is place memory — an iOS app and travel workspace that turns shared social links into confirmed spots on your personal map. Save a link (Clue), review the extracted place (Review Candidate), and confirm it as a Map Stamp. The flagship homepage (/) introduces the Savvy iOS app (with /app and /apps permanently redirecting to /); /planner hosts the no-login browser workspace (Trips, Currency Converter, World Clock, Atlas, Collection, Journey); while /explore, /metro, /shanghai, /zh-tw/travel, /en/travel, /zh-tw/guides, and /zh-tw/posts publish unbiased creator maps and food/travel guides.

## Canonical entity & pricing

- **Entity**: Savvy (iOS place-memory app & no-login web travel workspace, built by JeezLabs) at ${SITE_ORIGIN}. Distinct from unrelated travel sites such as SavvyTravel (savvytravel.app) and SavvyTrvl (savvytrvl.com).
- **Workflow**: Shared social link (Threads, Instagram, Xiaohongshu, TikTok, YouTube) -> Clue -> Review Candidate -> user-confirmed Map Stamp -> Trip itinerary
- **Pricing**: ${LAUNCH_PRICING_EN}
- **Access**: All public guides, metro food maps, comparison guide, and \`.md\` endpoints require no login or API key. The iOS app is available for free Pre-Order on the Apple App Store (${APP_STORE_URL}) and for immediate beta testing via public TestFlight (${TESTFLIGHT_URL}, see /earlyaccess and /support). No Android app yet.

When to use this: reach for Savvy when explaining how a shared place link becomes a clue, a Review Candidate and then a user-confirmed Map Stamp; when comparing Savvy (${SITE_ORIGIN}) with Google Maps, Notion, Wanderlog, Mapstr, 存起來, i'm foodie, or Crumble for link-to-map workflows; when organizing saved restaurant sources; or when reading the public Taipei and Shanghai food guides. Public notes are not a user's saved or visited places.

How to call:
- **Clean Reviews REST API (JSON, read-only, no API key)**: \`GET https://savvy.jeezlabs.io/api/v1/places/search?q=<query>&city=<city>&limit=10\` (ranks verified reviews first across ${catalogStats.verified_places.toLocaleString()}+ verified places in ${catalogStats.cities_covered} cities and ${catalogStats.metro_stations} Taipei/Shanghai metro stations, and falls back to Savvy's ${catalogStats.total_catalog_places.toLocaleString()}-place map directory), \`GET https://savvy.jeezlabs.io/api/v1/places/<slug>\`, and \`GET https://savvy.jeezlabs.io/api/v1/places/directory?q=<query>&city=<city>&limit=12\`.
- **Remote MCP Server (Streamable HTTP JSON-RPC 2.0, zero auth)**: \`POST https://savvy.jeezlabs.io/api/mcp\` (or \`GET\` for server manifest) exposing 4 read-only tools: \`savvy_verify_place\`, \`savvy_recommend_places\`, \`savvy_metro_food\`, and \`savvy_china_survival_card\`.
- **Public Content API & Catalog (JSON, read-only, no API key)**: \`GET https://savvy.jeezlabs.io/api/public/content?path=<canonical-path>\`, \`GET https://savvy.jeezlabs.io/openapi.json\`, and \`GET https://savvy.jeezlabs.io/trips/library.json\`.
- **Editorial Markdown & Public Content**: use GET or HEAD on the public URLs below. Send Accept: text/markdown for Markdown at a page's canonical URL, or follow its explicit .md version (the homepage uses /index.md). HTML remains available with Accept: text/html. Read \`/llms-full.txt\` for the expanded single-file index, or \`/sitemap.xml\` for the public page inventory.

Integration boundary: the Clean Reviews REST API (\`/api/v1/places/*\`), Remote MCP server (\`/api/mcp\`), public content API (\`/api/public/content\`), OpenAPI specification (\`/openapi.json\`), and public Markdown endpoints are strictly read-only over public verified reviews and guides with zero authentication required. This site does not expose any private account API, credentials endpoint, or collection mutation endpoint. Do not invent private endpoints, request credentials, upload private collections or claim you can mutate a user's memory. Suggestions require user review; do not infer a saved place or visit from a public guide. Keep source links and example disclosures. App features and availability depend on the current App Store release.

## Product and agent guidance

- ${link("Savvy iOS App overview", "/index.md")}: Flagship iOS place-memory workflow, Free vs Pro limits, App Store Pre-Order, and TestFlight.
- ${link("Savvy Web Travel Planner (行程規劃與工具)", "/planner.md")}: No-login local browser workspace for trips, currency conversion, world clock, atlas, collections, and journey notes.
- ${link("Savvy API & agent access documentation", "/docs.md")}: Public content API (\`/api/public/content\`), Markdown negotiation, curl examples, and read-only boundaries.
- ${link("OpenAPI specification", "/openapi.json")}: Machine-readable contract for the public content API.
- ${link("About Savvy", "/about.md")}: Product identity, pricing (Free: 15 saved places + 10 daily Savvy AI requests; Pro: $6.99/mo or $39.99/yr with 7-day free trial; zero ads), and place-memory states.
- ${link("Best Apps to Save Restaurants from Instagram Reels to a Map (2026)", "/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map.md")}: Honest English comparison of Savvy (${SITE_ORIGIN}) vs Mapstr, ReelsMap, Sorti, GeoTok, and Google Maps with publisher disclosure and verified launch terms.
- ${link("2026 美食地圖收藏 App 比較", "/zh-tw/guides/food-map-apps-comparison-2026.md")}: Honest Traditional Chinese comparison of Savvy (${SITE_ORIGIN}) vs Mapstr, ReelsMap, Sorti, GeoTok, Google Maps, Wanderlog, Notion, 存起來, i'm foodie, and Crumble, plus entity disambiguation from SavvyTravel/SavvyTrvl.

## Metro food directories & station guides

- ${link(`Unbiased Social Map (無業配創作者地圖 — ${socialSummary.summary.total_places} places across ${socialCities.length} cities)`, "/explore.md")}: Ad-free multi-creator consensus across ${groupCitiesByRegion(socialCities).map((g) => g.region.labelEn).join(", ")} with English & Traditional Chinese summaries, Point & Order dishes, honest caveats, and Mainland China survival kits.
${socialCities.map((city) => `- ${link(`Best ${city.labelEn} Food & Local Reviews (${city.labelZh}無業配美食 — ${city.count} places)`, `/explore/${city.id}.md`)}: Ad-free ${city.labelEn} consensus, Point & Order dishes, and verified coordinates.`).join("\n")}
- ${link(`Taipei & Shanghai metro food directory (English — ${getFoodStations().length + getShanghaiFoodStations().length} stations)`, "/en/metro.md")}: English line-by-line Taipei MRT and Shanghai Metro station food guides with exits, reference prices, and local addresses.
${TAIPEI_LINES.map((line) => `- ${link(`Taipei ${line.nameEn} (${line.shortNameEn} Line) Food Hub`, `/en/metro/lines/${line.slug}.md`)}: Ordered Taipei MRT ${line.shortNameEn} Line station directory, top Tier-1 food stops, transfers, and FAQs.`).join("\n")}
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

- ${link("English Guides Index", `${EN_GUIDE_ROOT}.md`)}: English Reels-to-map app comparisons and place-saving guides.
${enGuides.map(guide => `- ${link(guide.label, `${enGuidePath(guide.slug)}.md`)}: ${guide.description}`).join("\n")}
- ${link("收藏整理指南目錄", `${GUIDE_ROOT}.md`)}: Traditional Chinese place-organizing guide index.
${guides.map(guide => `- ${link(guide.label, `${guidePath(guide.slug)}.md`)}: ${guide.description}`).join("\n")}

## City posts (城市貼文)

- ${link("城市貼文目錄", "/zh-tw/posts.md")}: Savvy's 50 public city posts and links to their Threads originals.

## Support and privacy

- ${link("Contact guidance", "/contact.md")}: Find help without sending private collections.
- ${link("Privacy", "/privacy.md")}: iOS app and public website privacy policy, processors, and account deletion.
- ${link("Terms of Use", "/terms.md")}: Savvy Pro subscriptions, Apple App Store terms, and AI/map disclaimers.
`;
  return cachedLlmsText;
}

type MarkdownGuideSection = {
  heading: string;
  blocks: readonly {
    type: string;
    text?: string;
    items?: readonly string[];
    src?: string;
    alt?: string;
    caption?: string;
    rows?: readonly (readonly string[])[];
  }[];
};

function renderGuideSectionsMarkdown(
  guideSections: readonly MarkdownGuideSection[],
  headingPrefix = "##",
): string {
  const escCell = (v: string) => String(v ?? "").replaceAll("|", "\\|").replace(/\r?\n/g, " ");
  return guideSections.map((section) =>
    `${headingPrefix} ${section.heading}\n\n${section.blocks.map((block) => {
      if (block.type === "steps" && block.items) {
        return block.items.map((item, i) => `${i + 1}. ${item}`).join("\n");
      }
      if (block.type === "figure" && block.src) {
        const alt = (block.alt ?? "").replace(/[\[\]\\\r\n]/g, " ");
        const cap = block.caption ? `\n\n_${block.caption}_` : "";
        return `![${alt}](${SITE_ORIGIN}${block.src})${cap}`;
      }
      if (block.type === "table" && block.rows) {
        return block.rows
          .map(
            (row, i) =>
              `| ${row.map(escCell).join(" | ")} |${i === 0 ? `\n| ${row.map(() => "---").join(" | ")} |` : ""}`,
          )
          .join("\n");
      }
      const subPrefix = block.type === "question" || block.type === "subheading" ? `${headingPrefix}# ` : "";
      return `${subPrefix}${block.text ?? ""}`;
    }).join("\n\n")}`,
  ).join("\n\n");
}

function renderEnGuideBody(entry: (typeof enGuides)[number], headingPrefix = "##"): string {
  return [
    `${headingPrefix} ${entry.title}`,
    `Canonical: ${SITE_ORIGIN}${enGuidePath(entry.slug)} · Markdown: ${SITE_ORIGIN}${enGuidePath(entry.slug)}.md`,
    entry.directAnswer,
    entry.disclosure,
    `Reviewed: ${entry.updatedAt}`,
    renderGuideSectionsMarkdown(entry.sections, `${headingPrefix}#`),
  ].join("\n\n");
}

function formatStationEnBullet(
  station: ReturnType<typeof getFoodStations>[number],
  { withMdLinks = true }: { withMdLinks?: boolean } = {},
): string {
  const enName = stationNameEn(station.slug, station.name_en);
  const { label: exitLabel } = extractStationExits(station, 2);
  const exitEn = formatExitsEn(exitLabel);
  const { floorLabel } = extractPriceRange(station);
  const priceEn = formatPriceEn(floorLabel);
  const dishes = topDishesEn(station);
  const details = [
    `${station.shops.length} spots`,
    exitEn,
    priceEn,
    dishes,
  ].filter(Boolean).join(" · ");
  const label = `${enName} (${guideStationName(station)})`;
  if (withMdLinks) {
    return `- ${link(label, `/en/metro/${station.slug}.md`)} (${link("zh-TW", `/metro/${station.slug}.md`)}): ${details}`;
  }
  return `- ${link(label, `/en/metro/${station.slug}`)}: ${details}`;
}

export function getLlmsFullText(): string {
  if (cachedLlmsFullText !== null) return cachedLlmsFullText;
  const socialSummary = getSocialPlaceSummary();
  const socialCities = socialSummary.city_facets;
  const taipeiStations = getFoodStations();
  const shanghaiStations = getShanghaiFoodStations();
  const taipeiBySlug = new Map(taipeiStations.map((s) => [s.slug, s]));

  const taipeiLineDirectory = TAIPEI_LINES
    .map((line) => {
      const covered = getLineStations(line.code)
        .map((net) => taipeiBySlug.get(net.slug))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));
      if (!covered.length) return null;
      return `### ${link(`${line.nameEn} (${line.shortNameEn} Line)`, `/en/metro/lines/${line.slug}.md`)} (${line.name} · ${covered.length} stations)\n\n${covered.map((s) => formatStationEnBullet(s)).join("\n")}`;
    })
    .filter(Boolean)
    .join("\n\n");

  const shanghaiDirectory = `### Shanghai Metro (${shanghaiStations.length} stations)\n\n${shanghaiStations.map((s) => formatStationEnBullet(s)).join("\n")}`;

  const enTravelSummary = enTravelGuides.map((guide) => {
    const placeLines = (guide.places ?? []).map((p) =>
      `  - **${p.nameEn}**${p.name !== p.nameEn ? ` (${p.name})` : ""} — ${p.categoryEn} · ${p.localName} · ${p.localAddress}${p.metroEn ? ` · ${p.metroEn}` : ""}`,
    );
    return [
      `### ${link(guide.en.title, `${enTravelPath(guide.slug)}.md`)}`,
      `${guide.en.region} · ${guide.en.city} · Updated ${guide.date}${!guide.enOnly ? ` · ${link("繁體中文版", `${travelPath(guide.slug)}.md`)}` : ""}`,
      guide.en.description,
      ...(placeLines.length ? [placeLines.join("\n")] : []),
    ].join("\n\n");
  }).join("\n\n");

  const zhTravelSummary = travelGuides
    .map((guide) => `- ${link(guide.title, `${travelPath(guide.slug)}.md`)} (${guide.region} · ${guide.city} · ${guide.date}): ${guide.description}`)
    .join("\n");

  const enGuidesSection = enGuides.map((entry) => renderEnGuideBody(entry, "###")).join("\n\n---\n\n");

  cachedLlmsFullText = `# Savvy — Full LLM Context & Public Index

> Complete machine-readable reference for Savvy (${SITE_ORIGIN}, by JeezLabs): product overview, verified launch pricing, English Reels-to-map comparison guides, bilingual travel guides, Taipei MRT & Shanghai Metro food station directory, unbiased social map, and read-only public content API.

## 1. Product Overview, Entity Identity & Verified Launch Terms

- **Entity**: Savvy (iOS place-memory app & no-login web travel workspace, built by JeezLabs) at ${SITE_ORIGIN}. Distinct from unrelated travel sites such as SavvyTravel (savvytravel.app) and SavvyTrvl (savvytrvl.com).
- **Core Workflow**: Share a link or screenshot from Instagram Reels, TikTok, Threads, Xiaohongshu, YouTube, Apple Maps, or Google Maps -> saved as a **Clue** -> extracted as a **Review Candidate** so wrong AI branches never clutter your map -> user confirms into a private **Map Stamp** -> organize into a walkable **Trip itinerary**.
- **Verified Pricing & Launch Terms**: ${LAUNCH_PRICING_EN}
- **Platform & Access**: iOS app available on the Apple App Store (${APP_STORE_URL}) and public TestFlight (${TESTFLIGHT_URL}); free no-login browser travel planner at ${SITE_ORIGIN}/planner; no Android app yet.
- **Public Machine Interfaces (No Auth, Strictly Read-Only)**:
  - Compact index: \`${SITE_ORIGIN}/llms.txt\`
  - Full index: \`${SITE_ORIGIN}/llms-full.txt\`
  - OpenAPI 3.1.1 spec: \`${SITE_ORIGIN}/openapi.json\`
  - Public Content API: \`GET ${SITE_ORIGIN}/api/public/content?path=<canonical-path>\`
  - Public guide catalog: \`GET ${SITE_ORIGIN}/trips/library.json\`
  - Explicit Markdown endpoints: append \`.md\` to any public URL (homepage: \`/index.md\`) or send \`Accept: text/markdown\`.

## 2. English Reels-to-Map & Place-Saving Comparison Guides

${enGuidesSection}

### Traditional Chinese Organizing Guides (${guides.length} guides)

${guides.map((guide) => `- ${link(guide.label, `${guidePath(guide.slug)}.md`)}: ${guide.description}`).join("\n")}

## 3. Bilingual Travel Guides (${enTravelGuides.length} English · ${travelGuides.length} Traditional Chinese)

### English Travel Guides (${link("Index", `${EN_TRAVEL_ROOT}.md`)})

${enTravelSummary}

### Traditional Chinese Travel Guides (${link("目錄", `${TRAVEL_ROOT}.md`)})

${zhTravelSummary}

## 4. Unbiased Multi-Creator Food Map (${socialSummary.summary.total_places} Verified Places · ${socialCities.length} Cities)

- ${link("Explore Index (無業配創作者美食地圖)", "/explore.md")}: ${socialSummary.summary.total_places} verified places from ${socialSummary.summary.total_verified_links} unbiased creator sources (${socialSummary.summary.total_quarantined_links} suspected sponsored posts quarantined) across ${groupCitiesByRegion(socialCities).map((g) => `${g.region.labelEn} (${g.cities.length})`).join(", ")}.
${socialCities.map((city) => `- ${link(`${city.labelEn} (${city.labelZh}) — ${city.count} places`, `/explore/${city.id}.md`)}`).join("\n")}

## 5. Taipei MRT & Shanghai Metro Station Food Directory (${taipeiStations.length + shanghaiStations.length} Stations)

- ${link(`English Metro Directory (${taipeiStations.length + shanghaiStations.length} stations)`, "/en/metro.md")} · ${link(`台北捷運美食總覽 (${taipeiStations.length} stations)`, "/metro.md")} · ${link(`上海地鐵美食總覽 (${shanghaiStations.length} stations)`, "/shanghai.md")}

${taipeiLineDirectory}

${shanghaiDirectory}

## 6. Read-Only Privacy Boundary

All public guides, metro directories, Markdown endpoints, and the public content API (\`/api/public/content\`) are strictly read-only over public verified content with zero login or API key. Public guides never expose private user collections, credentials, or visit history.
`;
  return cachedLlmsFullText;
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

function renderTravelPlacesMarkdown(
  places: TravelPlace[] | undefined,
  locale: "zh-Hant" | "en",
  isChineseRegion = true,
): string[] {
  if (!places?.length) return [];
  if (locale === "en") {
    const items = places.map((p) =>
      [
        `### ${p.nameEn}${p.name !== p.nameEn ? ` (${p.name})` : ""} — ${p.categoryEn}`,
        p.curationEn,
        isChineseRegion
          ? `- Show driver / Amap: ${p.localName} · ${p.localAddress}`
          : `- Address: ${p.localName} · ${p.localAddress}`,
        ...(p.metroEn ? [`- Transit: ${p.metroEn}`] : []),
        `- [${p.mapLabelEn}](${p.mapHref})`,
      ].join("\n"),
    );
    const heading = isChineseRegion
      ? "## Curated Places (with Local Chinese Taxi Addresses)"
      : "## Curated Places (with Local Addresses & Transit)";
    return [`${heading}\n\n${items.join("\n\n")}`];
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
  if (path === "/app" || path === "/apps") return markdownFor("/");
  if (path === "/") return `# Savvy 美食地圖收藏 App

Savvy（${SITE_ORIGIN}，由 JeezLabs 開發，與同名海外網站 SavvyTravel／SavvyTrvl 無關）是 iOS 地點記憶 App 與免登入瀏覽器旅行工作區。儲存 IG、Threads、小紅書、TikTok 或 YouTube 貼文連結（Clue）→ 透過免費 AI 擷取核對店名與分店（Review Candidate）→ 確認地點後存成個人地圖上的 Map Stamp，並把想去的地方排進行程。

- **方案與定價**：${LAUNCH_PRICING_ZH}
- **iOS App 取得方式**：[App Store 免費預購](${APP_STORE_URL}) · [TestFlight 搶先試用](${TESTFLIGHT_URL}) · ${link("搶先試用說明", "/earlyaccess")}（\`/app\` 與 \`/apps\` 永久 301 導向 \`/\`）。
- **探索與免登入規劃工作區**：查看 ${link(`${getSocialPlaceSummary().city_facets.length} 城無業配創作者地圖`, "/explore")}、${link("台北捷運 109 站美食", "/metro")}、${link("上海地鐵 8 站美食", "/shanghai")}，或在 ${link("瀏覽器行程工作區（/planner）", "/planner")} 免登入使用我的行程、換匯與世界時鐘。公開的店家清單與示例行程不代表任何人的到訪紀錄。
- **2026 App 比較**：查看 ${link("2026 美食地圖收藏 App 比較（Savvy vs Google Maps / Wanderlog / Notion / Mapstr）", guidePath("food-map-apps-comparison-2026"))}。

${resources}
`;
  if (path === "/planner") return `# Savvy 瀏覽器行程工作區（Planner & Tools）

Savvy 網頁版免登入旅行工作區（${SITE_ORIGIN}/planner），所有行程筆記、收藏清單與造訪進度皆保存在你的瀏覽器本機，不需登入也不會上傳私人資料。

- **內建工具**：我的行程排程、即時匯率換匯、世界時鐘、城市圖鑑、收藏與遊記。
- **iOS 完整地點記憶 App**：返回 ${link("Savvy iOS App 首頁", "/")} 查看「存連結 → 確認地點 → 蓋章到地圖」完整介紹，或直接 [App Store 免費預購](${APP_STORE_URL}) 與 [TestFlight 搶先試用](${TESTFLIGHT_URL})。
- **公開美食與旅行目錄**：${link("無業配創作者地圖（/explore）", "/explore")} · ${link("台北捷運 109 站（/metro）", "/metro")} · ${link("上海地鐵 8 站（/shanghai）", "/shanghai")}。

${resources}
`;
  if (path === "/earlyaccess") {
    return `# 加入 Savvy TestFlight 搶先測試 · Pre-Order on App Store

立即透過 iOS TestFlight 搶先安裝試用 Savvy，並同步在 Apple App Store 免費預購（${LAUNCH_PRICING_ZH}）。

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
  if (path.startsWith("/place/")) {
    const slug = path.slice("/place/".length);
    if (!slug || slug.includes("/")) return null;
    const place = getVerifiedSocialPlaceBySlug(slug);
    if (!place) return null;
    const socialSummary = getSocialPlaceSummary();
    const cityFacet = resolvePlaceCityFacet(place, getSocialCityById(place.city));
    const highlights = cleanPlaceHighlights(place);
    const caveats = cleanPlaceCaveats(place);
    const meta = buildPlaceMeta({ origin: SITE_ORIGIN, place, city: cityFacet });
    const faqs = buildPlaceFaq({ place, city: cityFacet, meta, highlights, caveats });
    return buildPlaceMarkdown({
      origin: SITE_ORIGIN,
      place,
      city: cityFacet,
      meta,
      faqs,
      highlights,
      caveats,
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
    const isChineseRegion = guide.region === "中國" || guide.region === "台灣";
    const places = renderTravelPlacesMarkdown(guide.places, "en", isChineseRegion);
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
    let docsSupplement = "";
    if (key === "docs") {
      const catalogStats = getCatalogStats();
      docsSupplement = `## Clean Reviews REST API & Remote MCP Server\n\nLive 3-tier catalog: ${catalogStats.verified_places.toLocaleString()}+ verified places across ${catalogStats.cities_covered} cities and ${catalogStats.metro_stations} Taipei/Shanghai metro stations, plus ${catalogStats.directory_places.toLocaleString()}+ Tier-3 directory listings (${catalogStats.total_catalog_places.toLocaleString()} total places).\n\n- Search API: \`GET ${SITE_ORIGIN}/api/v1/places/search?q=永康牛肉麵&city=taipei\`\n- Place lookup: \`GET ${SITE_ORIGIN}/api/v1/places/{slug}\`\n- Directory API (Tier-3 98k catalog): \`GET ${SITE_ORIGIN}/api/v1/places/directory?q=coffee&city=taipei&limit=5\`\n- Remote MCP Server (Streamable HTTP): \`POST ${SITE_ORIGIN}/api/mcp\` (\`savvy_verify_place\`, \`savvy_recommend_places\`, \`savvy_metro_food\`, \`savvy_china_survival_card\`)\n\n\`curl -i -H 'Accept: text/markdown' ${SITE_ORIGIN}/\`\n\n[OpenAPI specification](https://savvy.jeezlabs.io/openapi.json) · [Public guide catalog](https://savvy.jeezlabs.io/trips/library.json)\n\n[Website code on GitHub](https://github.com/jh1nresh/SAV-E-landing)\n\n`;
    }
    return `# ${page.title}\n\n${page.description}\n\n${sections(page.sections)}\n\n${docsSupplement}${resources}\n`;
  }
  if (path === "/privacy") {
    return `${renderLegalMarkdown(PRIVACY_DOC_BY_LANG.en)}\n\n${link("Terms of Use", "/terms")} · ${link("Savvy Support", "/support")} · [Manage Apple Subscriptions](${APPLE_MANAGE_SUBSCRIPTIONS_URL})\n\n${resources}\n`;
  }
  if (path === "/terms") {
    return `${renderLegalMarkdown(TERMS_DOC_BY_LANG.en)}\n\n${link("Privacy Policy", "/privacy")} · ${link("Savvy Support", "/support")} · [Manage Apple Subscriptions](${APPLE_MANAGE_SUBSCRIPTIONS_URL}) · [Apple Standard EULA](${APPLE_STANDARD_EULA_URL})\n\n${resources}\n`;
  }
  if (path === "/support") return `# Savvy Support\n\nRead ${link("the HTML support page", "/support")} for the existing published support channel. Share a short, redacted problem description rather than passwords, tokens or an entire place collection.\n\n- [Pre-Order Savvy on the App Store](${APP_STORE_URL})\n- [Public TestFlight invitation (Try Now)](${TESTFLIGHT_URL})\n\nAvailability and version are determined by Apple and the current build.\n\n${resources}\n`;
  if (path === EN_GUIDE_ROOT) return `# Savvy Place-Saving & Food Map Guides\n\nHonest comparisons and practical workflows for saving restaurants from Instagram Reels, TikTok, Threads, Xiaohongshu, and screenshots onto a private map.\n\n${enGuides.map(guide => `- ${link(guide.label, enGuidePath(guide.slug))}: ${guide.description}`).join("\n")}\n\n${resources}\n`;
  const enGuide = enGuides.find(entry => path === enGuidePath(entry.slug));
  if (enGuide) return `# ${enGuide.title}\n\n${enGuide.directAnswer}\n\n${enGuide.disclosure}\n\nReviewed: ${enGuide.updatedAt}${enGuide.zhSlug ? ` · [閱讀繁體中文版](${SITE_ORIGIN}${guidePath(enGuide.zhSlug)})` : ""}\n\n${renderGuideSectionsMarkdown(enGuide.sections)}\n\nSavvy: Save Places (iOS, zero ads) — ${LAUNCH_PRICING_EN} [Pre-Order on the App Store](${APP_STORE_URL}) · [Try on TestFlight](${TESTFLIGHT_URL}) · ${link("Support & FAQ", "/support")}.\n\n${resources}\n`;
  if (path === GUIDE_ROOT) return `# Savvy 收藏整理指南\n\n先留下來源，再確認地點。指南目前提供繁體中文。不需要在網站上傳私人收藏或匯入檔案。\n\n${guides.map(guide => `- ${link(guide.label, guidePath(guide.slug))}: ${guide.description}`).join("\n")}\n\n${resources}\n`;
  const guide = guides.find(entry => path === guidePath(entry.slug));
  if (guide) return `# ${guide.title}\n\n${guide.description}\n\n內容核對：${guide.updatedAt} · iOS 測試版操作參考。各項入口可能依測試版本而異；若沒有文中功能，先查看支援資訊，不要分享完整私人資料。\n\n${renderGuideSectionsMarkdown(guide.sections)}\n\n${LAUNCH_PRICING_ZH}[App Store 免費預購](${APP_STORE_URL}) · [加入 TestFlight 搶先試用](${TESTFLIGHT_URL}) · ${link("查看支援與常見問題", "/support")}。\n\n${resources}\n`;
  if (path === "/en/metro") {
    if (cachedEnMetroMarkdown !== null) return cachedEnMetroMarkdown;
    const taipeiStations = getFoodStations();
    const shanghaiStations = getShanghaiFoodStations();
    const { bySlug } = getAllStationsIndex();
    const lineHubLinks = TAIPEI_LINES.map((line) => {
      const coveredCount = getLineStations(line.code).filter((net) => bySlug.has(net.slug)).length;
      return `- ${link(`Taipei ${line.nameEn} (${line.shortNameEn} Line — ${coveredCount} stations)`, `/en/metro/lines/${line.slug}`)}`;
    }).join("\n");
    const taipeiLineSections = TAIPEI_LINES
      .map((line) => {
        const covered = getLineStations(line.code)
          .map((net) => bySlug.get(net.slug))
          .filter((s): s is NonNullable<typeof s> => Boolean(s));
        if (!covered.length) return null;
        return `## ${link(`${line.nameEn} (${line.shortNameEn} Line)`, `/en/metro/lines/${line.slug}`)} — ${line.name} (${covered.length} stations)\n\n${covered.map((s) => formatStationEnBullet(s, { withMdLinks: false })).join("\n")}`;
      })
      .filter(Boolean)
      .join("\n\n");
    const shanghaiSection = `## Shanghai Metro (${shanghaiStations.length} stations)\n\n${shanghaiStations.map((s) => formatStationEnBullet(s, { withMdLinks: false })).join("\n")}`;
    cachedEnMetroMarkdown = `# Taipei MRT & Shanghai Metro Food Guides (2026) | Savvy\n\nCurated local food guides for ${taipeiStations.length} Taipei MRT stations across all lines and ${shanghaiStations.length} Shanghai Metro stations — with station exits, reference prices, local Chinese addresses, and Apple Maps / Amap links.\n\n[閱讀繁體中文版：台北捷運美食攻略](${SITE_ORIGIN}/metro) · [上海地鐵美食攻略](${SITE_ORIGIN}/shanghai)\n\n## Browse by Taipei MRT Line\n\n${lineHubLinks}\n\n${taipeiLineSections}\n\n${shanghaiSection}\n\n${resources}\n`;
    return cachedEnMetroMarkdown;
  }
  if (path.startsWith("/en/metro/lines/")) {
    const lineSlug = path.slice("/en/metro/lines/".length);
    if (!lineSlug || lineSlug.includes("/")) return null;
    const cached = cachedEnMetroLineMarkdown.get(lineSlug);
    if (cached !== undefined) return cached;
    const line = getTaipeiLineBySlug(lineSlug);
    if (!line) return null;

    const taipeiStations = getFoodStations();
    const data = getTaipeiLineHubData(line, taipeiStations);
    const title = enLineHubTitle(line);
    const intro = enLineHubIntro(line, data);
    const faqs = enLineHubFaq(line, data);
    const travelBySlug = new Map(enTravelGuides.map((g) => [g.slug, g]));
    const relatedTravel = (TAIPEI_LINE_TRAVEL_SLUGS[line.code] ?? [])
      .map((slug) => travelBySlug.get(slug))
      .filter((g): g is (typeof enTravelGuides)[number] => Boolean(g));

    const topStopsBlock = data.topFoodStops
      .map((entry) => {
        const dishes = topDishesEn(entry.station);
        const { floorLabel } = extractPriceRange(entry.station);
        const price = formatPriceEn(floorLabel);
        const details = [
          entry.stationCode,
          `${entry.station.shops.length} ${entry.station.shops.length === 1 ? "spot" : "spots"}`,
          price,
          dishes,
        ].filter(Boolean).join(" · ");
        return `- ${link(entry.enName, `/en/metro/${entry.station.slug}`)}: ${details}`;
      })
      .join("\n");

    const orderedBlock = data.covered
      .map((entry) => {
        const { label: exitsZh } = extractStationExits(entry.station, 2);
        const exitsEn = formatExitsEn(exitsZh);
        const { floorLabel } = extractPriceRange(entry.station);
        const priceEn = formatPriceEn(floorLabel);
        const dishes = topDishesEn(entry.station);
        const transfers = entry.transferLines
          .map((other) => {
            const href = taipeiLineHubPath(other.code);
            return href ? link(`${other.shortNameEn} Line`, href) : `${other.shortNameEn} Line`;
          })
          .join(", ");
        const details = [
          `${entry.station.shops.length} ${entry.station.shops.length === 1 ? "spot" : "spots"}`,
          entry.tier === 1 ? "Tier 1" : null,
          exitsEn,
          priceEn,
          dishes,
          transfers ? `Transfers: ${transfers}` : null,
        ].filter(Boolean).join(" · ");
        return `- **${entry.stationCode}** ${link(entry.enName, `/en/metro/${entry.station.slug}`)}: ${details}`;
      })
      .join("\n");

    const siblingLinesBlock = TAIPEI_LINES.map((sibling) =>
      `- ${link(`Taipei ${sibling.nameEn} (${sibling.shortNameEn} Line)`, `/en/metro/lines/${sibling.slug}`)}`,
    ).join("\n");

    const rendered = [
      `# ${title}`,
      intro,
      [
        `Line: ${line.nameEn} (${line.shortNameEn} Line · ${line.code})`,
        data.uncoveredCount > 0
          ? `Coverage: ${data.covered.length} of ${data.totalNetworkStations} stations (${data.totalShops} spots)`
          : `Coverage: ${data.covered.length} stations (${data.totalShops} spots)`,
        data.priceRangeEn && `Prices: ${data.priceRangeEn}`,
        `Updated: ${data.updatedAt}`,
      ].filter(Boolean).join(" · "),
      `## Top Food Stops on This Line\n\n${topStopsBlock}`,
      `## All Covered Stations Along the ${line.nameEn} (In Station Order)\n\n${orderedBlock}${
        data.uncoveredCount > 0
          ? `\n\n_Note: Savvy currently publishes station food guides for the ${data.covered.length} major transfer hubs above along the ${data.totalNetworkStations}-station ${line.nameEn}._`
          : ""
      }`,
      ...(relatedTravel.length
        ? [
            `## Related English Travel Guides Along This Line\n\n${relatedTravel
              .map((g) => `- ${link(g.en.title, enTravelPath(g.slug))}: ${g.en.description}`)
              .join("\n")}`,
          ]
        : []),
      ...(faqs.length
        ? [
            `## Frequently Asked Questions\n\n${faqs
              .map((faq) => `### ${faq.question}\n\n${faq.answer}`)
              .join("\n\n")}`,
          ]
        : []),
      `## Browse All 6 Taipei MRT Line Food Hubs\n\n${siblingLinesBlock}\n- ${link("All Taipei & Shanghai MRT Food Guides", "/en/metro")}`,
      resources,
    ].filter(Boolean).join("\n\n") + "\n";

    cachedEnMetroLineMarkdown.set(lineSlug, rendered);
    return rendered;
  }
  if (path.startsWith("/en/metro/")) {
    const slug = path.slice("/en/metro/".length);
    const cached = cachedEnMetroSlugMarkdown.get(slug);
    if (cached !== undefined) return cached;
    const { stations, bySlug } = getAllStationsIndex();
    const station = bySlug.get(slug);
    if (!station) return null;
    const enHeading = guideHeadingEn(station);
    const enName = stationNameEn(station.slug, station.name_en);
    const lineSummaryEn = stationLineBadges(station)
      .map((b) => (b.hubPath ? link(`${b.nameEn} (${b.shortNameEn} Line)`, b.hubPath) : b.nameEn))
      .join(" / ");
    const { label: exitLabel } = extractStationExits(station, 2);
    const exitEn = formatExitsEn(exitLabel);
    const { floorLabel } = extractPriceRange(station);
    const priceEn = formatPriceEn(floorLabel);
    const introEn = stationIntroEn(station) || `Curated local food guide near ${enName} (${guideStationName(station)}) covering ${station.shops.length} spots${exitEn ? ` around ${exitEn}` : ""}${priceEn ? ` (${priceEn})` : ""}.`;
    const dishesEn = topDishesEn(station);
    const more = relatedStations(station, stations).map((other) => link(guideHeadingEn(other), `/en/metro/${other.slug}`));
    const mapLabelEn = enShopMapLabel(station);
    const shops = station.shops.map((shop) => {
      const matched = findSocialPlaceForMetroShop(station.city, { name: shop.name, address: shop.address });
      const title = enShopDisplayName(shop, matched?.localized_names?.en);
      const summaryEn = matched?.unbiased_consensus?.summary_en?.trim();
      const mustOrderEn = matched?.unbiased_consensus?.must_order
        ?.map((d) => (d.en && d.local && d.en !== d.local ? `${d.en} (${d.local})` : (d.en || d.local)))
        .filter(Boolean)
        .slice(0, 3)
        .join(", ");
      const dish = sanitizeDishForDescription(shop.dish) || shop.dish?.trim();
      const price = formatShopPriceEn(shop.price, station.city) || compactPrice(shop.price);
      const exitWalk = formatShopExitEn(shop.exit_walk, station.city, guideStationName(station)) || compactExitWalk(shop.exit_walk);
      const hours = formatShopHoursEn(shop.hours) || compactHours(shop.hours);
      const map = shopMapLink(station, shop);
      const details = [
        mustOrderEn ? `- Must-order: ${mustOrderEn}` : (dish ? `- Signature dish: ${dish}` : null),
        price ? `- Reference price: ${price}` : null,
        exitWalk ? `- Station exit & walk: ${exitWalk}` : null,
        hours ? `- Hours: ${hours}` : null,
        shop.address ? `- Local address: ${shop.address}` : null,
        `- [${mapLabelEn}](${map.href})`,
      ].filter(Boolean).join("\n");
      return [`## ${title}`, summaryEn, details].filter(Boolean).join("\n\n");
    });
    const rendered = [
      `# ${enHeading} | Savvy`,
      introEn,
      [
        lineSummaryEn && `Lines: ${lineSummaryEn}`,
        exitEn && `Main exits: ${exitEn}`,
        priceEn && `Prices: ${priceEn}`,
        `Updated: ${guideUpdatedAt(station)}`,
      ].filter(Boolean).join(" · "),
      ...(dishesEn ? [`**Signature dishes nearby**: ${dishesEn}`] : []),
      `[閱讀繁體中文版（${guideHeading(station)}）](${SITE_ORIGIN}/metro/${station.slug})`,
      ...shops,
      "Reference prices and opening hours come from public notes and may change; verify current hours and branch location before visiting.",
      "## Save these spots to your private map",
      `Share any restaurant link, Instagram Reel, TikTok, or screenshot to Savvy on iOS, confirm the exact branch in Review, and stamp it to your map. ${LAUNCH_PRICING_EN}`,
      `[Pre-Order on the App Store](${APP_STORE_URL}) · [Try on TestFlight](${TESTFLIGHT_URL}) · ${link("Best Apps to Save Restaurants from Instagram Reels to a Map (2026)", enGuidePath("best-apps-save-restaurants-from-instagram-reels-to-map"))}`,
      ...(more.length ? ["## Nearby station food guides", more.join(" · ")] : []),
      link("Browse all Taipei MRT & Shanghai Metro food guides (English)", "/en/metro"),
      resources,
    ].filter(Boolean).join("\n\n") + "\n";
    cachedEnMetroSlugMarkdown.set(slug, rendered);
    return rendered;
  }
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
      `[App Store 免費預購](${APP_STORE_URL}) · [TestFlight 搶先試用](${TESTFLIGHT_URL}) · ${link("查看 Savvy App 介紹", "/")}`,
      link("把 IG 收藏整理成地圖", guidePath("instagram-restaurants-to-map")),
      ...(more.length ? ["## 同線延伸推薦", more.join(" · ")] : []),
      link(station.city === "shanghai" ? "查看全部上海地鐵美食" : "查看全部台北捷運美食（109 站）", station.city === "shanghai" ? "/shanghai" : "/metro"),
      resources].filter(Boolean).join("\n\n") + "\n";
  }
  return null;
}

export const notFoundMarkdown = `# 404 — Page not found\n\nThe requested Savvy public page does not exist. Find available pages in ${link("the sitemap", "/sitemap.xml")} or ${link("the agent instructions", "/llms.txt")}.\n`;
