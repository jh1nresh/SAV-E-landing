import type { Metadata } from "next";
import editorial from "../../../lib/editorial.public.json";
import { getFoodStations, getShanghaiFoodStations } from "../../../lib/metro";
import { guideHeading } from "../../../lib/metro-guide.mjs";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { STATION_POST_CANONICAL_REDIRECTS } from "../../../lib/canonical-redirects.mjs";

export const POSTS_ROOT = "/zh-tw/posts";
export const postPath = (post: Pick<ThreadPost, "slug">) => `${POSTS_ROOT}/${post.slug}`;

/**
 * Station-overlapping Threads mirrors consolidated via 301 to canonical /metro/[slug] hubs.
 * Protected thematic non-station listicles (26 posts) are NEVER included here.
 */
export const STATION_POST_REDIRECTS: Readonly<Record<string, string>> = STATION_POST_CANONICAL_REDIRECTS;

export const POST_SEO_OVERRIDES: Readonly<
  Record<string, { title: string; description: string; tldr?: string; metroLinks?: readonly { href: string; label: string }[] }>
> = {
  "taipei-lamb-hot-pot-top-6": {
    title: "台北羊肉爐推薦 6 家｜吉林路下港吔、林家怎麼選？",
    description:
      "台北吉林路羊肉爐怎麼選？下港吔（286號）主打紅燒，林家（327號）主打蔬菜湯底。另整理車庫、莫宰羊、阿財與萬華義村的地址和鄰近捷運站。",
    tldr: "在台北吉林路吃羊肉爐，想喝濃郁紅燒湯頭，去 286 號的下港吔。想吃蔬菜羊肉爐，走到 327 號的林家。若打算去合江街巷內的車庫羊肉爐，記得先預約。",
    metroLinks: [
      { href: "/metro/xingtian-temple", label: "行天宮站美食攻略（近下港吔・林家）" },
      { href: "/metro/nanjing-fuxing", label: "南京復興站美食攻略（近莫宰羊・車庫）" },
      { href: "/metro/longshan-temple", label: "龍山寺站美食攻略（近萬華義村）" },
    ],
  },
  "taipei-sesame-oil-chicken-top-6": {
    title: "台北麻油雞推薦 6 家｜阿男雞腿湯、環記、阿圖麵線價格比較",
    description:
      "台北麻油雞一碗多少錢？南機場阿男雞塊湯 150 元、雞腿湯 180 元，寧夏環記麻油雞 230 元，林森北路阿圖雞湯加麵線 180 元。另附麗姐、阿柱與全記地址。",
    tldr: "預算 180 元，想喝雞腿湯可選南機場夜市的阿男，想配麵線可選林森北路的阿圖。阿男週一休息。逛寧夏夜市可到寧夏路 44 號吃環記，一碗 230 元。以下為食記參考價，阿柱的雞腿湯價格來自舊菜單。",
    metroLinks: [
      { href: "/metro/shuanglian", label: "雙連站美食攻略（步行可達寧夏環記）" },
      { href: "/metro/xingtian-temple", label: "行天宮站美食攻略（近林森北・民生東）" },
      { href: "/metro/nanjing-fuxing", label: "南京復興站美食攻略（近遼寧街阿柱）" },
    ],
  },
  "taipei-ginger-duck-hot-pot-top-6": {
    title: "2026 台北薑母鴨必吃 6 家｜老主顧炭燒紅蟳・鴨味仔炭火地址清單",
    description:
      "2026 台北薑母鴨推薦 6 家：老主顧炭燒紅蟳薑母鴨、萬華鴨味仔炭火、南港阿和師、帝王食補世貿店、松山五吉火鍋城與士林侯薑母鴨完整地址。",
    tldr: "台北約吃薑母鴨先收這 6 家：想吃澎湃紅蟳薑母鴨選中山老主顧與松山五吉；偏愛傳統炭火濃香選萬華鴨味仔；東區南港選阿和師與帝王食補；士林在地推侯薑母鴨。",
    metroLinks: [
      { href: "/metro/xingtian-temple", label: "行天宮站美食攻略（近民權東路老主顧）" },
      { href: "/metro/longshan-temple", label: "龍山寺站美食攻略（近萬華鴨味仔）" },
      { href: "/metro/shilin", label: "士林站美食攻略（近士林侯薑母鴨）" },
    ],
  },
  "taipei-coffee-festival-top-10": {
    title: "2026 台北咖啡節必喝 10 家｜日本冠軍烘焙・圓山花博票價與攻略",
    description:
      "2026 台北咖啡節圓山花博 10 家必喝清單：日本兵庫 PCRC 冠軍 CINEMA COFFEE、名古屋 SHRUB、亞太百大 ULT 與台灣 Coffee Sind，含票價與捷運出口。",
    tldr: "2026 台北咖啡節於圓山花博集結 60+ 精品品牌與 13 家海外首度來台烘焙名店。本篇精選 10 家必喝（含日本 PCRC／JCRC 冠軍與亞太百大 Coffee Sind），附單日票 250 元、啜飲券與捷運圓山站 1 號出口動線。",
    metroLinks: [
      { href: "/metro/yuanshan", label: "圓山站美食攻略（花博園區步行 3 分鐘）" },
      { href: "/metro/zhongshan", label: "中山站咖啡與美食攻略" },
    ],
  },
};

export function sanitizePostMetaText(raw: string, title = ""): string {
  const normalizedTitle = title.replace(/^[《【]|[】》]$/g, "").trim();
  let cleaned = raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*+•]\s+/gm, "")
    .replace(/[《》【】]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (normalizedTitle && cleaned.startsWith(normalizedTitle)) {
    cleaned = cleaned.slice(normalizedTitle.length).replace(/^[\s｜|：:，,。·-]+/, "").trim();
  }
  return cleaned.slice(0, 148).trim();
}

export type ThreadPost = {
  code: string;
  slug: string;
  url: string;
  date: string;
  text: string;
  region: string;
  city: string;
  title: string;
  publishedExcerpt?: boolean;
  images?: { src: string; alt: string; width: number; height: number }[];
};

export const threadPosts = [...(editorial.threads as ThreadPost[])].sort(
  (a, b) => b.date.localeCompare(a.date) || a.code.localeCompare(b.code),
);

export function canonicalPostPath(path: string): string {
  const legacy = threadPosts.find(post => `${POSTS_ROOT}/${post.code}` === path);
  return legacy ? postPath(legacy) : path;
}

// Reuse the source already published on the station guide. This also keeps
// links discoverable when there is no separate transcription of the post.
const sourcePattern = /^https:\/\/www\.threads\.com\/@savvysave_\/post\/([A-Za-z0-9_-]+)$/;

export const stationThreads = [...getFoodStations(), ...getShanghaiFoodStations()].flatMap(station => {
  const url = station.posts.threads;
  const match = url?.match(sourcePattern);
  return match && url ? [{
    code: match[1], url, title: guideHeading(station), href: `/metro/${station.slug}`, date: station.date,
    region: station.city === "shanghai" ? "中國" : "台灣",
    city: station.city === "shanghai" ? "上海" : "台北",
  }] : [];
});

const transcribed = new Set(threadPosts.map(({ code }) => code));
export const sourceOnlyPosts = [...new Map(stationThreads
  .filter(({ code }) => !transcribed.has(code))
  .map(item => [item.code, item])).values()];

const dateFormatter = new Intl.DateTimeFormat("zh-TW", {
  year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Taipei",
});

export function postDate(date: string) {
  return dateFormatter.format(new Date(date));
}

export function postMetadata(title: string, description: string, path: string): Metadata {
  const url = new URL(path, SITE_ORIGIN).href;
  const cleanDescription = sanitizePostMetaText(description, title);
  return {
    title: title + "｜Savvy",
    description: cleanDescription,
    alternates: { canonical: url, types: { "text/markdown": `${url}.md` } },
    openGraph: {
      title,
      description: cleanDescription,
      url,
      type: path === POSTS_ROOT ? "website" : "article",
      locale: "zh_TW",
      images: ["/assets/savvy-share-monochrome.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: cleanDescription,
      images: ["/assets/savvy-share-monochrome.png"],
    },
  };
}
