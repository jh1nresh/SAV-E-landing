import { hrefWithLang, localePathPrefix, SITE_LANGS } from "./site-lang.mjs";

import { terms } from "./topic-search.mjs";
import editorial from "./editorial.public.json" with { type: "json" };
import { resolveAffiliateParagraphLink } from "./affiliates-url.mjs";
import { STATION_POST_CANONICAL_REDIRECTS, DUPLICATE_TRAVEL_CANONICAL_REDIRECTS } from "./canonical-redirects.mjs";
import { toZhHans } from "./zh-convert.mjs";

// Editorial picks, not a ranking. Event windows use the calendar date in Taiwan.
export function seasonalTopics(locale, now = new Date()) {
  const date = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
  const winter = ["12", "01", "02"].includes(date.slice(5, 7));
  const prefix = localePathPrefix(locale);
  const guide = (label, slug) => ({ label, href: prefix + "/travel/" + slug });
  const search = label => ({ label, href: hrefWithLang("/explore?q=" + encodeURIComponent(label), locale) });
  const topics = [];
  const zh = locale === "zh-Hant" || locale === "zh-Hans";
  const index = { "zh-Hant": 0, "zh-Hans": 1, en: 2, ja: 3, ko: 4 }[locale];
  const text = (...labels) => labels[index];
  if (zh && date.startsWith("2026-12")) {
    if (date >= "2026-12-15" && date <= "2026-12-22")
      topics.push(guide(text("冬至吃湯圓", "冬至吃汤圆"), "taipei-winter-sweet-soup"));
    if (date <= "2026-12-25")
      topics.push(guide(text("上海聖誕市集", "上海圣诞市集"), "shanghai-christmas-markets"));
    topics.push(guide(text("全台跨年煙火", "台湾跨年烟火"), "taiwan-nye-2027-guide"));
  }
  if (winter && zh) {
    topics.push(
      guide(text("台北草莓季", "台北草莓季"), "taipei-strawberry-desserts"),
      guide(text("天冷吃鍋", "天冷吃锅"), "winter-hotpot-dipping"),
      guide(text("濃郁系拉麵", "浓郁系拉面"), "taipei-winter-ramen"),
    );
  }
  if (winter && !zh) {
    topics.push(
      { label: text("雙連燒麻糬", "双连烧麻糬", "Warm mochi", "双連の熱々もち", "솽롄 찹쌀떡"), href: prefix + "/metro/shuanglian" },
      search(terms.火鍋[index]),
      search(terms.拉麵[index]),
    );
  }
  if (winter) {
    topics.push(guide(text("東京近郊泡湯", "东京周边温泉", "Onsen near Tokyo", "東京近郊の温泉", "도쿄 근교 온천"), "tokyo-nearby-onsen-hotels-hakone-kawaguchiko"));
    if (date <= "2027-02-28")
      topics.push(guide(text("京都冬遊", "京都冬游", "Winter in Kyoto", "冬の京都", "겨울 교토"), "osaka-kyoto-winter-day-tours"));
  }
  const evergreen = [terms.夜市, terms.咖啡, terms.甜點, terms.燒肉, terms.拉麵];
  return {
    title: text("話題精選", "话题精选", "Spotlight", "注目の話題", "추천 테마"),
    winter,
    topics: topics.concat(evergreen.map(names => search(names[index]))).slice(0, 5),
  };
}

// A campaign marks the peak day and last useful day, not the article publication date.
// The two-week lead automatically opens and closes in Asia/Taipei.
const campaigns = [
  {
    slug: "taipei-dec-2026-exhibitions", peak: "2026-12-24", until: "2026-12-31",
    title: ["台北 6 大特展，從莫內到幾米", "台北 6 大特展，从莫奈到几米", "6 Taipei exhibitions, from Monet to Jimmy Liao"],
    image: "taipei-dec-exhibitions-hero", action: "tickets",
  },
  {
    slug: "taiwan-theme-parks", peak: "2026-12-25", until: "2026-12-31",
    title: ["年末玩遍台灣 5 大樂園", "年末畅游台湾 5 大乐园"],
    tag:["全台","全台"], image: "/posts/taiwan-theme-parks/03.webp", action: "tickets",
  },
  {
    slug: "taipei-nye-101-hotels", peak: "2026-12-31", until: "2026-12-31",
    title: ["躺著看 101 煙火的 5 間飯店", "躺着看 101 烟火的 5 家酒店"],
    image: "discovery-live-taipei", action: "hotels",
  },
  {
    slug: "shanghai-nye-hotels", peak: "2026-12-31", until: "2026-12-31",
    title: ["上海跨年，住進外灘夜景", "上海跨年，住进外滩夜景"],
    image: "discovery-motion-shanghai", action: "hotels",
  },
  {
    slug: "tokyo-seoul-nye-cny-2027-hotels", peak: "2026-12-31", until: "2026-12-31",
    title: ["東京、首爾跨年住哪裡？","东京、首尔跨年住哪里？","New Year’s stays in Tokyo & Seoul"],
    image: "discovery-live-tokyo", action: "hotels",
  },
  {
    slug: "okinawa-winter-whale-watching-tours", peak: "2027-01-01", until: "2027-01-14",
    image: "/trips/news-assets/okinawa-whale.svg", tag:["沖繩","冲绳","Okinawa","沖縄","오키나와"],
    title: ["沖繩賞鯨季，從那霸出發","冲绳赏鲸季，从那霸出发","Whale watching from Naha","那覇発のホエールウォッチング","나하에서 떠나는 고래 투어"],
  },
  {
    slug: "tokyo-nearby-onsen-hotels-hakone-kawaguchiko", peak: "2027-01-03", until: "2027-01-10",
    title: ["東京近郊，住一晚溫泉旅館","东京周边温泉酒店","Hot spring stays near Tokyo","東京から行く温泉宿 6 選","도쿄 근교 온천 숙소 6곳"],
    image: "discovery-live-tokyo", action: "hotels",
  },
  {
    slug: "osaka-kyoto-winter-day-tours", peak: "2027-01-03", until: "2027-01-10",
    image: "/trips/news-assets/kyoto-winter.svg",
    title: ["大阪、京都冬季一日遊","大阪、京都冬季一日游","Winter day trips from Osaka & Kyoto","大阪・京都から冬の日帰り旅","오사카·교토 겨울 당일 여행"],
  },
];
const day = 86400000;
const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone:"Asia/Taipei" });
const taipeiDate = now => calendar.format(now);
const actions = {
  tickets: ["看票券","看门票","Tickets","チケット","입장권"],
  hotels: ["查房價","查房价","Check rates","宿泊料金","객실 요금"],
  book: ["看預訂選項","查看预订选项","Booking options","予約先","예약 정보"],
};
const labels = [
  ["近期話題","暫停輪播","播放輪播","上一個話題","下一個話題","新攻略"],
  ["近期话题","暂停轮播","播放轮播","上一个话题","下一个话题","新攻略"],
  ["Spotlight","Pause slideshow","Play slideshow","Previous topic","Next topic","New guide"],
  ["注目の話題","一時停止","再生","前の話題","次の話題","新着ガイド"],
  ["요즘 화제","일시 정지","재생","이전 주제","다음 주제","새 가이드"],
];

export function exploreTopics(locale, now = new Date(), source = editorial) {
  const fallback = seasonalTopics(locale, now);
  const today = Date.parse(taipeiDate(now));
  const index = SITE_LANGS.indexOf(locale);
  const [title, pause, play, previous, next, recent] = labels[index];
  const localized = value => locale === "zh-Hans" ? toZhHans(value) : value;
  const events = [];
  const articles = [];
  const posts = [];
  const scheduled = new Map(campaigns.map(c => [c.slug, c]));
  for (const guide of source.travel) {
    const {slug, date, places = []} = guide;
    if (Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS,slug)) continue;
    const translation = index < 2 ? (!guide.enOnly && guide) : guide[locale];
    if (!translation) continue;
    const campaign = scheduled.get(slug);
    // Date-only editorial records go live at Taipei midnight.
    const published = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(date) ? date+"T00:00:00+08:00" : date);
    if (!Number.isFinite(published) || published > now.getTime()) continue;
    const age = (today - Date.parse(taipeiDate(new Date(published)))) / day;
    const ahead = campaign ? (Date.parse(campaign.peak) - today) / day : null;
    if (campaign ? ahead > 14 || today > Date.parse(campaign.until) : age >= 14) continue;
    const links = new Set();
    places.forEach((p,i) => {
      if (!p.ticketHref || !(index < 2 ? p.ticketLabel : p.ticketLabelEn)) return;
      const link = resolveAffiliateParagraphLink(p.ticketHref, {slug, index:i+1, locale});
      if (link?.isAffiliate && link.merchant) links.add(p.ticketHref);
    });
    if (!campaign && !links.size) continue;
    const transfer = slug === "asia-luggage-storage-airport-transfers-guide";
    const pass = slug === "europe-city-pass-comparison-2027";
    const image = campaign?.image ?? (transfer ? "/trips/news-assets/airport-transfer.svg"
      : pass ? "/trips/news-assets/europe-city-pass.svg" : guide.images?.[0]?.src);
    const shortTitle = transfer
      ? ["台北、東京、首爾機場接送","台北、东京、首尔机场接送","Taipei, Tokyo & Seoul airport transfers","台北・東京・ソウルの空港送迎","타이베이·도쿄·서울 공항 이동"][index]
      : pass ? ["巴黎、倫敦、羅馬城市通票怎麼選？","巴黎、伦敦、罗马城市通票怎么选？","Paris, London & Rome city passes","パリ・ロンドン・ローマの周遊パス比較","파리·런던·로마 시티패스 비교"][index]
      : localized(translation.title);
    const topic = {
      kind: campaign ? "event" : "guide",
      label: campaign?.title[index] ?? shortTitle,
      href: localePathPrefix(locale)+"/travel/"+slug,
      image: image && (image.startsWith("/") ? image : "/trips/news-assets/"+image+".webp"),
      tag: campaign?.tag?.[index] ?? (campaign ? localized(translation.city) : recent),
      action: links.size ? actions[campaign?.action ?? "book"][index] : undefined,
    };
    if (campaign) {
      events.push({topic, distance:Math.abs(ahead), priority:campaigns.indexOf(campaign)});
    } else {
      articles.push({topic, published, linkCount:links.size});
    }
  }
  if (index < 2) {
    for (const post of source.threads) {
      const published = new Date(post.date);
      if (!Number.isFinite(published.getTime())) continue;
      const age = (today - Date.parse(taipeiDate(published))) / day;
      if (published > now || !(age >= 0 && age < 14) || Object.hasOwn(STATION_POST_CANONICAL_REDIRECTS,post.slug)) continue;
      posts.push({published, topic:{kind:"event", label:localized(post.title), tag:"Threads",
        href:hrefWithLang("/zh-tw/posts/"+post.slug,locale), image:post.images?.[0]?.src}});
    }
  }
  events.sort((a,b) => a.distance - b.distance || a.priority - b.priority);
  posts.sort((a,b) => b.published - a.published);
  articles.sort((a,b) => b.published - a.published || b.linkCount - a.linkCount
    || a.topic.href.localeCompare(b.topic.href));

  // Keep the latest local Threads post near the front of the three event slots.
  const highlights = events.map(e => e.topic);
  if (posts.length) highlights.splice(1, 0, posts[0].topic);
  highlights.push(...posts.slice(1).map(p => p.topic));
  const latest = articles.map(a => a.topic);
  const order = highlights[1]?.tag === "Threads"
    ? [highlights[0], highlights[1], latest[0], highlights[2], latest[1]]
    : [highlights[0], latest[0], highlights[1], latest[1], highlights[2]];

  // Fill unused positions with other eligible stories, then seasonal suggestions.
  const unique = new Map();
  for (const item of [...order, ...highlights, ...latest, ...fallback.topics]) {
    if (item && !unique.has(item.href)) unique.set(item.href,item);
    if (unique.size === 5) break;
  }
  return {title, pause, play, previous, next, winter:fallback.winter, topics:[...unique.values()]};
}
