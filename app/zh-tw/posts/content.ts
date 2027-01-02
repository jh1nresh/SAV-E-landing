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

export type PostCoverImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export const POST_SEO_OVERRIDES: Readonly<
  Record<
    string,
    {
      title: string;
      description: string;
      tldr?: string;
      updatedAt?: string;
      ideaId?: string;
      ctaHint?: string;
      ctaIntent?: string;
      coverImage?: PostCoverImage;
      metroLinks?: readonly { href: string; label: string }[];
    }
  >
> = {
  "taipei-lamb-hot-pot-top-6": {
    title: "2027 台北羊肉爐推薦 6 家｜下港吔紅燒 vs 林家蔬菜・車庫預約",
    description:
      "2027 台北羊肉爐必吃 6 家比較：吉林路下港吔（286號）紅燒湯頭 vs 林家（327號）清燉蔬菜湯底，附合江街車庫羊肉爐預約提醒，與莫宰羊、阿財、萬華義村完整地址及捷運站。",
    tldr: "台北吉林路吃羊肉爐先分湯頭：濃郁紅燒選 286 號下港吔，清爽蔬菜湯底走去 327 號林家；要去合江街巷內車庫羊肉爐記得先預約。下面 6 家都附完整地址與鄰近捷運站。",
    updatedAt: "2026-12-28",
    ideaId: "gsc2612_lamb_pot",
    ctaHint: "聚餐前先把這 6 家羊肉爐存進 Savvy 地圖，到現場直接看預約提醒與地址。",
    ctaIntent: "收藏台北羊肉爐 6 家",
    coverImage: {
      src: "/posts/taipei-minquan-west-road-food/pin-09.webp",
      alt: "台北吉林路下港吔羊肉爐實拍",
      width: 320,
      height: 427,
    },
    metroLinks: [
      { href: "/metro/xingtian-temple", label: "行天宮站美食攻略（近下港吔・林家）" },
      { href: "/metro/nanjing-fuxing", label: "南京復興站美食攻略（近莫宰羊・車庫）" },
      { href: "/metro/longshan-temple", label: "龍山寺站美食攻略（近萬華義村）" },
    ],
  },
  "taipei-sesame-oil-chicken-top-6": {
    title: "2027 台北麻油雞推薦 6 家｜阿男雞腿180元・環記・阿圖價格比較",
    description:
      "2027 台北麻油雞一碗多少錢？南機場阿男雞塊湯 150 元、雞腿湯 180 元（週一休），寧夏環記麻油雞 230 元，林森北路阿圖雞湯加麵線 180 元。另附麗姐、阿柱與全記完整地址。",
    tldr: "預算 180 元，想喝雞腿湯選南機場阿男（週一公休），想配麵線選林森北路阿圖；逛寧夏夜市可到寧夏路 44 號吃環記（230 元）。下列為公開食記參考價（阿柱雞腿湯為舊菜單價），出發前可先核對現場。",
    updatedAt: "2026-12-28",
    ideaId: "gsc2612_sesame_chk",
    ctaHint: "把這 6 家麻油雞與公休日存進 Savvy 地圖，天冷想喝熱湯直接挑最近一家。",
    ctaIntent: "收藏台北麻油雞 6 家",
    metroLinks: [
      { href: "/metro/shuanglian", label: "雙連站美食攻略（步行可達寧夏環記）" },
      { href: "/metro/xingtian-temple", label: "行天宮站美食攻略（近林森北・民生東）" },
      { href: "/metro/nanjing-fuxing", label: "南京復興站美食攻略（近遼寧街阿柱）" },
    ],
  },
  "taipei-ginger-duck-hot-pot-top-6": {
    title: "2027 台北薑母鴨推薦 6 家｜老主顧炭燒紅蟳・鴨味仔炭火地址比較",
    description:
      "2027 台北薑母鴨吃哪家？想點紅蟳薑母鴨看中山老主顧、松山五吉，偏好炭火濃香看萬華鴨味仔；另整理南港阿和師、帝王食補世貿店與士林侯薑母鴨完整地址與鄰近捷運站。",
    tldr: "台北吃薑母鴨先分湯頭與配料：想點紅蟳薑母鴨選中山民權東路老主顧或松山五吉；偏愛傳統炭火濃香選萬華鴨味仔；東區南港選阿和師與帝王食補世貿店，士林區可選侯薑母鴨。",
    updatedAt: "2026-12-28",
    ideaId: "gsc2612_ginger_duck",
    ctaHint: "把這 6 家薑母鴨存進 Savvy 地圖，天冷約聚餐直接找最近的一家。",
    ctaIntent: "收藏台北薑母鴨 6 家",
    metroLinks: [
      { href: "/metro/xingtian-temple", label: "行天宮站美食攻略（近民權東路老主顧）" },
      { href: "/metro/longshan-temple", label: "龍山寺站美食攻略（近萬華鴨味仔）" },
      { href: "/metro/shilin", label: "士林站美食攻略（近士林侯薑母鴨）" },
    ],
  },
  "taipei-coffee-festival-top-10": {
    title: "2027 台北咖啡節必喝 10 家｜日本冠軍烘焙・圓山花博名店與攻略",
    description:
      "2027 台北咖啡節圓山花博 10 家必喝烘焙清單：日本兵庫 PCRC 冠軍 CINEMA COFFEE、名古屋 SHRUB、亞太百大 ULT 與台灣 Coffee Sind，含票價參考與捷運圓山站出口動線。",
    tldr: "台北咖啡節於圓山花博集結 60+ 精品品牌與 13 家海外首度來台烘焙名店。本篇精選 2027 持續必追的 10 家必喝清單（含日本 PCRC／JCRC 冠軍與亞太百大 Coffee Sind），附單日票 250 元參考與捷運圓山站 1 號出口動線。",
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

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function postUpdatedAt(post: Pick<ThreadPost, "slug" | "date">): string {
  const updated = POST_SEO_OVERRIDES[post.slug]?.updatedAt;
  if (updated && ISO_DATE_RE.test(updated) && (!ISO_DATE_RE.test(post.date) || updated >= post.date)) {
    return updated;
  }
  return post.date;
}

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
