import { DUPLICATE_TRAVEL_CANONICAL_REDIRECTS } from "./canonical-redirects.mjs";
import { getFoodStations } from "./metro";
import { getTaipeiLineHubData, topDishesLabel, type LineHubStationEntry, type TaipeiLineHubData } from "./metro-editorial";
import { extractPriceRange, extractStationExits, guideHeading, guideStationName } from "./metro-guide.mjs";
import {
  TAIPEI_LINES, TAIPEI_LINE_BY_CODE, TAIPEI_LINE_BY_SLUG, getTaipeiLineBySlug, type TaipeiLine, type TaipeiLineCode,
} from "./metro-lines-network.mjs";
import { SITE_ORIGIN } from "./site-content";
import { travelGuides, travelPath, type TravelGuide } from "../app/zh-tw/travel/content";

export const CORE_EGG_YOLK_STATION_SLUGS: ReadonlySet<string> = new Set([
  "taipei-main-station", "ximen", "zhongshan", "dongmen", "daan", "xinyi-anhe",
  "taipei-101-world-trade-center", "taipei-city-hall", "zhongxiao-fuxing", "gongguan",
  "shuanglian", "shilin", "nanjing-fuxing", "songjiang-nanjing", "shandao-temple", "guting",
]);

const ZH_LINE_THEMATIC_TRAVEL_SLUGS: Readonly<Record<TaipeiLineCode, readonly string[]>> = {
  R: ["taipei-raohe-vs-ningxia-night-market", "taipei-beef-noodle-soup-by-mrt", "taipei-lu-rou-fan-by-mrt"],
  BL: ["taipei-beef-noodle-soup-by-mrt", "taipei-lu-rou-fan-by-mrt", "taipei-dan-bing-by-mrt"],
  G: ["taipei-raohe-vs-ningxia-night-market", "taipei-shaved-ice-and-douhua-by-mrt", "taipei-oyster-vermicelli-by-mrt"],
  O: ["taipei-dan-bing-by-mrt", "taipei-lu-rou-fan-by-mrt", "taipei-traditional-breakfast"],
  BR: ["taipei-oyster-vermicelli-by-mrt", "taipei-shaved-ice-and-douhua-by-mrt", "taipei-traditional-breakfast"],
  Y: ["taipei-lu-rou-fan-by-mrt", "taipei-dan-bing-by-mrt", "taipei-beef-noodle-soup-by-mrt"],
};

export function zhTaipeiLineHubPath(codeOrSlug: string): string | null {
  if (typeof codeOrSlug !== "string") return null;
  if (Object.hasOwn(TAIPEI_LINE_BY_CODE, codeOrSlug)) return `/metro/lines/${TAIPEI_LINE_BY_CODE[codeOrSlug as TaipeiLineCode].slug}`;
  if (Object.hasOwn(TAIPEI_LINE_BY_SLUG, codeOrSlug)) return `/metro/lines/${TAIPEI_LINE_BY_SLUG[codeOrSlug as keyof typeof TAIPEI_LINE_BY_SLUG].slug}`;
  return null;
}

export function metroLineHubHreflang(lineSlug: string): Record<string, string> {
  const zhUrl = `${SITE_ORIGIN}/metro/lines/${lineSlug}`;
  return { "zh-Hant": zhUrl, "zh-TW": zhUrl, en: `${SITE_ORIGIN}/en/metro/lines/${lineSlug}`, "x-default": zhUrl };
}

export const zhLineHubTitle = (line: TaipeiLine): string =>
  `2027 ${line.name}美食攻略｜台北捷運${line.shortName}必吃地圖｜Savvy`;

export function getZhLineSpotlightStops(data: TaipeiLineHubData): LineHubStationEntry[] {
  const eggYolk = data.covered.filter((e) => CORE_EGG_YOLK_STATION_SLUGS.has(e.station.slug));
  const seen = new Set(eggYolk.map((e) => e.station.slug));
  const rest = data.topFoodStops.filter((e) => !seen.has(e.station.slug));
  return [...eggYolk, ...rest].slice(0, Math.max(8, eggYolk.length));
}

export function zhLineHubDescription(line: TaipeiLine, data: TaipeiLineHubData): string {
  const names = getZhLineSpotlightStops(data).slice(0, 5).map((e) => e.network.name).join("、");
  const scope = data.uncoveredCount > 0 ? `${data.covered.length} 大核心轉乘站` : `全線 ${data.covered.length} 站`;
  const pricePart = data.priceRangeEn ? `，參考價 ${data.priceRangeEn}` : "";
  return `2027 台北捷運${line.name}（${line.shortName}）美食總整理：依車站順序收錄${scope}、共 ${data.totalShops} 家無業配在地餐廳${names ? `（涵蓋${names}等熱門站）` : ""}${pricePart}，附出口步行與招牌必點。`;
}

export function zhLineHubIntro(line: TaipeiLine, data: TaipeiLineHubData): string {
  const highlights = getZhLineSpotlightStops(data).slice(0, 5).map((e) => `${guideStationName(e.station)}（${e.station.shops.length} 家）`).join("、");
  if (data.covered.length === 0) return `整理台北捷運${line.name}（${line.shortName}）沿線 ${data.totalNetworkStations} 站出口美食地圖。`;
  if (data.uncoveredCount > 0) {
    return `沿著台北捷運${line.name}（${line.shortName}）整理 ${data.covered.length} 大跨線轉乘樞紐、共 ${data.totalShops} 家實測在地餐廳${highlights ? `，包含${highlights}` : ""}，並可直接串聯松山新店線、中和新蘆線與板南線蛋黃區美食走廊。`;
  }
  return `搭台北捷運${line.name}（${line.shortName}）出站就開吃：依官方站序完整收錄 ${data.covered.length} 站、${data.totalShops} 家無業配好店。${highlights ? `核心一級美食站涵蓋${highlights}${data.priceRangeEn ? `，公開菜單參考價約 ${data.priceRangeEn}` : ""}。` : ""}`;
}

export function zhLineHubFaq(line: TaipeiLine, data: TaipeiLineHubData): { question: string; answer: string }[] {
  if (data.covered.length === 0) return [];
  const topList = getZhLineSpotlightStops(data).slice(0, 5).map((e) => `${guideStationName(e.station)}（${e.station.shops.length} 家）`).join("、");
  const faqs: { question: string; answer: string }[] = [{
    question: `2027 台北捷運${line.name}（${line.shortName}）有哪些必吃美食站？`,
    answer: data.tier1.length >= 3
      ? `${line.name}沿線共有 ${data.tier1.length} 個一級美食大站，最熱門推薦包含${topList}。每站攻略皆整理最近出口、步行分鐘數、招牌菜與參考價位。`
      : `${line.name}目前已收錄 ${data.covered.length} 個重點轉乘美食站（${topList}），每站皆附出口步行路線、招牌必點與在地地址。`,
  }];
  if (data.priceRangeEn) {
    faqs.push({
      question: `${line.name}沿線餐廳與小吃價位大約多少？`,
      answer: `${line.name}收錄的 ${data.totalShops} 家在地小吃、老店與餐廳，公開菜單參考價約落於 ${data.priceRangeEn}（新台幣）。實際售價與營業時間請以店家現場最新公告為準。`,
    });
  }
  if (data.transferConnections.length > 0) {
    const transfers = data.covered.filter((e) => e.transferLines.length > 0).slice(0, 6)
      .map((e) => `${e.network.name}站（轉乘${e.transferLines.map((t) => t.name).join("／")}）`).join("、");
    if (transfers) {
      faqs.push({
        question: `搭${line.name}可以在哪些車站轉乘其他捷運美食路線？`,
        answer: `可於${transfers}無縫轉乘其他主線，把早市、午後咖啡廳與夜市宵夜排進同一趟捷運動線。`,
      });
    }
  }
  return faqs;
}

export function zhLineHubSchema({
  origin, line, title, description, entries, faqs,
}: {
  origin: string; line: TaipeiLine; title: string; description: string;
  entries: readonly LineHubStationEntry[]; faqs: readonly { question: string; answer: string }[];
}): Record<string, unknown> {
  const url = `${origin}/metro/lines/${line.slug}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": `${url}#collection`, name: title, description, url, inLanguage: "zh-Hant", mainEntity: { "@id": `${url}#itemlist` } },
      {
        "@type": "ItemList", "@id": `${url}#itemlist`, name: `台北捷運${line.name}（${line.shortName}）各站美食攻略`, numberOfItems: entries.length,
        itemListElement: entries.map((entry, idx) => ({ "@type": "ListItem", position: idx + 1, name: guideHeading(entry.station), url: `${origin}/metro/${entry.station.slug}` })),
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Savvy", item: `${origin}/` },
          { "@type": "ListItem", position: 2, name: "台北捷運美食攻略", item: `${origin}/metro` },
          { "@type": "ListItem", position: 3, name: `${line.name}美食攻略`, item: url },
        ],
      },
      ...(faqs.length ? [{
        "@type": "FAQPage", "@id": `${url}#faq`, inLanguage: "zh-Hant",
        mainEntity: faqs.map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })),
      }] : []),
    ],
  };
}

export function relatedZhTravelGuidesForLine(lineCode: TaipeiLineCode, entries: readonly LineHubStationEntry[]): TravelGuide[] {
  const liveGuides = travelGuides.filter((g) => !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, g.slug));
  const lineStationSlugs = new Set(entries.map((e) => e.station.slug));
  const stationMatched = liveGuides.filter((g) => g.stationSlug && lineStationSlugs.has(g.stationSlug));
  const bySlug = new Map(liveGuides.map((g) => [g.slug, g]));
  const thematic = (ZH_LINE_THEMATIC_TRAVEL_SLUGS[lineCode] ?? []).map((s) => bySlug.get(s)).filter((g): g is TravelGuide => Boolean(g));
  const seen = new Set<string>();
  const out: TravelGuide[] = [];
  for (const g of [...stationMatched.slice(0, 4), ...thematic]) {
    if (!seen.has(g.slug)) { seen.add(g.slug); out.push(g); }
  }
  return out.slice(0, 6);
}

const cachedZhMetroLineMarkdown = new Map<string, string>();

export function renderZhMetroLineMarkdown(lineSlug: string, resourcesBlock: string): string | null {
  const cached = cachedZhMetroLineMarkdown.get(lineSlug);
  if (cached !== undefined) return cached;
  const line = getTaipeiLineBySlug(lineSlug);
  if (!line) return null;

  const mdLink = (label: string, p: string) => `[${label}](${SITE_ORIGIN}${p})`;
  const data = getTaipeiLineHubData(line, getFoodStations());
  const title = zhLineHubTitle(line);
  const intro = zhLineHubIntro(line, data);
  const faqs = zhLineHubFaq(line, data);
  const spotlight = getZhLineSpotlightStops(data);
  const relatedTravel = relatedZhTravelGuidesForLine(line.code, data.covered);

  const spotlightBlock = spotlight.map((e) => {
    const details = [e.stationCode, `${e.station.shops.length} 家店`, extractPriceRange(e.station).floorLabel, topDishesLabel(e.station)].filter(Boolean).join(" · ");
    return `- ${mdLink(guideStationName(e.station), `/metro/${e.station.slug}`)}：${details}`;
  }).join("\n");
  const orderedBlock = data.covered.map((e) => {
    const transfers = e.transferLines.map((o) => { const h = zhTaipeiLineHubPath(o.code); return h ? mdLink(o.name, h) : o.name; }).join("、");
    const details = [`${e.station.shops.length} 家店`, e.tier === 1 ? "一級美食站" : null, extractStationExits(e.station, 2).label, extractPriceRange(e.station).floorLabel, topDishesLabel(e.station), transfers ? `轉乘：${transfers}` : null].filter(Boolean).join(" · ");
    return `- **${e.stationCode}** ${mdLink(guideStationName(e.station), `/metro/${e.station.slug}`)}：${details}`;
  }).join("\n");
  const siblingBlock = TAIPEI_LINES.map((s) => `- ${mdLink(`2027 ${s.name}美食攻略（${s.shortName}）`, `/metro/lines/${s.slug}`)}`).join("\n");

  const rendered = [
    `# ${title}`, intro,
    [`路線：${line.name}（${line.shortName} · ${line.code}）`, `收錄：${data.covered.length} 站（共 ${data.totalShops} 家店）`, data.priceRangeEn ? `參考價：${data.priceRangeEn}` : null, `更新：${data.updatedAt}`, mdLink("Read English Edition", `/en/metro/lines/${line.slug}`)].filter(Boolean).join(" · "),
    `## 核心一級美食站精選\n\n${spotlightBlock}`,
    `## ${line.name}全線各站美食目錄（依站序排列）\n\n${orderedBlock}`,
    ...(relatedTravel.length ? [`## 沿線深度實拍美食攻略\n\n${relatedTravel.map((g) => `- ${mdLink(g.title, travelPath(g.slug))}：${g.description}`).join("\n")}`] : []),
    ...(faqs.length ? [`## 常見問題\n\n${faqs.map((f) => `### ${f.question}\n\n${f.answer}`).join("\n\n")}`] : []),
    `## 台北捷運 6 大路線美食總攻略\n\n${siblingBlock}\n- ${mdLink("全部台北捷運美食（109 站總覽）", "/metro")}`,
    resourcesBlock,
  ].filter(Boolean).join("\n\n") + "\n";

  cachedZhMetroLineMarkdown.set(lineSlug, rendered);
  return rendered;
}
