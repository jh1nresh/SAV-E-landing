import editorial from "../../../lib/editorial.public.json";
import type { Metadata } from "next";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { DUPLICATE_TRAVEL_CANONICAL_REDIRECTS } from "../../../lib/canonical-redirects.mjs";
import { toZhHansTravelTranslation } from "../../../lib/zh-convert.mjs";

export type TravelLocale = "zh-Hant" | "zh-Hans" | "en" | "ja" | "ko";

export const TRAVEL_ROOT = "/zh-tw/travel";
export const ZH_CN_TRAVEL_ROOT = "/zh-cn/travel";
export const EN_TRAVEL_ROOT = "/en/travel";
export const JA_TRAVEL_ROOT = "/ja/travel";
export const KO_TRAVEL_ROOT = "/ko/travel";

export const travelPath = (slug: string) => `${TRAVEL_ROOT}/${slug}`;
export const zhCnTravelPath = (slug: string) => `${ZH_CN_TRAVEL_ROOT}/${slug}`;
export const enTravelPath = (slug: string) => `${EN_TRAVEL_ROOT}/${slug}`;
export const jaTravelPath = (slug: string) => `${JA_TRAVEL_ROOT}/${slug}`;
export const koTravelPath = (slug: string) => `${KO_TRAVEL_ROOT}/${slug}`;

export function travelRootForLocale(locale: TravelLocale): string {
  switch (locale) {
    case "zh-Hans":
      return ZH_CN_TRAVEL_ROOT;
    case "en":
      return EN_TRAVEL_ROOT;
    case "ja":
      return JA_TRAVEL_ROOT;
    case "ko":
      return KO_TRAVEL_ROOT;
    default:
      return TRAVEL_ROOT;
  }
}

export function travelPathForLocale(slug: string, locale: TravelLocale): string {
  return `${travelRootForLocale(locale)}/${slug}`;
}

export type Reference = { label: string; href: string };
export type Paragraph = { text: string; links?: Reference[] };
export type Comparison = { caption: string; columns: string[]; rows: string[][] };

export type TravelPlace = {
  name: string;
  nameEn: string;
  localName: string;
  localAddress: string;
  metro?: string;
  metroEn?: string;
  category: string;
  categoryEn: string;
  curation: string;
  curationEn: string;
  mapHref: string;
  mapLabel: string;
  mapLabelEn: string;
  ticketHref?: string;
  ticketLabel?: string;
  ticketLabelEn?: string;
  lat?: number;
  lng?: number;
  placeId?: string;
  photoSrc?: string;
  rating?: number;
  reviewCount?: number;
  hours?: string[];
  formattedAddress?: string;
};

export type TravelGuideSection = {
  heading: string;
  paragraphs: Paragraph[];
  table?: Comparison;
};

export type TravelGuideTranslation = {
  title: string;
  region: string;
  city: string;
  description: string;
  tldr?: string[];
  faqs?: { q: string; a: string }[];
  sections: TravelGuideSection[];
};

export type TravelGuideImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export type TravelGuide = {
  slug: string;
  title: string;
  region: string;
  city: string;
  date: string;
  description: string;
  featured?: boolean;
  featuredPriority?: number;
  images?: TravelGuideImage[];
  tldr?: string[];
  faqs?: { q: string; a: string }[];
  places?: TravelPlace[];
  stationSlug?: string;
  threadsUrl?: string;
  sections: TravelGuideSection[];
  enOnly?: boolean;
  en?: TravelGuideTranslation;
  zhHans?: TravelGuideTranslation;
  ja?: TravelGuideTranslation;
  ko?: TravelGuideTranslation;
};

const allTravelGuides = (editorial.travel as TravelGuide[])
  .slice()
  .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

export const travelGuides = allTravelGuides.filter((guide) => !guide.enOnly);

export const zhCnTravelGuides: Array<TravelGuide & { zhHans: TravelGuideTranslation }> =
  allTravelGuides
    .filter((guide) => Boolean(guide.zhHans) || !guide.enOnly)
    .map((guide) => ({
      ...guide,
      zhHans: guide.zhHans ?? (toZhHansTravelTranslation(guide) as TravelGuideTranslation),
    }));

export const enTravelGuides = allTravelGuides.filter(
  (guide): guide is TravelGuide & { en: TravelGuideTranslation } => Boolean(guide.en),
);

export const jaTravelGuides = allTravelGuides.filter(
  (guide): guide is TravelGuide & { ja: TravelGuideTranslation } => Boolean(guide.ja),
);

export const koTravelGuides = allTravelGuides.filter(
  (guide): guide is TravelGuide & { ko: TravelGuideTranslation } => Boolean(guide.ko),
);

export function getFeaturedTravelGuideForStation(
  stationSlug: string,
  guides: readonly TravelGuide[] = allTravelGuides,
): TravelGuide | null {
  const normalized = typeof stationSlug === "string" ? stationSlug.trim() : "";
  if (!normalized) return null;
  const matching = guides
    .filter(
      (guide) =>
        guide.stationSlug === normalized &&
        !Object.hasOwn(DUPLICATE_TRAVEL_CANONICAL_REDIRECTS, guide.slug),
    )
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  if (matching.length === 0) return null;
  return matching.find((guide) => !guide.enOnly) ?? matching[0];
}

export const TRAVEL_INDEX_LANGUAGES: Record<TravelLocale | "x-default", string> = {
  "zh-Hant": `${SITE_ORIGIN}${TRAVEL_ROOT}`,
  "zh-Hans": `${SITE_ORIGIN}${ZH_CN_TRAVEL_ROOT}`,
  en: `${SITE_ORIGIN}${EN_TRAVEL_ROOT}`,
  ja: `${SITE_ORIGIN}${JA_TRAVEL_ROOT}`,
  ko: `${SITE_ORIGIN}${KO_TRAVEL_ROOT}`,
  "x-default": `${SITE_ORIGIN}${TRAVEL_ROOT}`,
};

export function travelGuideHreflang(guide: TravelGuide): Record<string, string> {
  const languages: Record<string, string> = {};
  if (!guide.enOnly) {
    languages["zh-Hant"] = `${SITE_ORIGIN}${travelPath(guide.slug)}`;
  }
  if (guide.zhHans || !guide.enOnly) {
    languages["zh-Hans"] = `${SITE_ORIGIN}${zhCnTravelPath(guide.slug)}`;
  }
  if (guide.en) {
    languages.en = `${SITE_ORIGIN}${enTravelPath(guide.slug)}`;
  }
  if (guide.ja) {
    languages.ja = `${SITE_ORIGIN}${jaTravelPath(guide.slug)}`;
  }
  if (guide.ko) {
    languages.ko = `${SITE_ORIGIN}${koTravelPath(guide.slug)}`;
  }
  languages["x-default"] =
    languages["zh-Hant"] ??
    languages.en ??
    languages["zh-Hans"] ??
    languages.ja ??
    languages.ko;
  return languages;
}

export function travelHreflang(
  zhPath: string,
  enPath: string,
  extra?: Partial<Record<TravelLocale, string>>,
): Record<string, string> {
  const languages: Record<string, string> = {
    "zh-Hant": `${SITE_ORIGIN}${zhPath}`,
    en: `${SITE_ORIGIN}${enPath}`,
  };
  if (extra) {
    for (const [locale, relPath] of Object.entries(extra)) {
      if (relPath) languages[locale] = `${SITE_ORIGIN}${relPath}`;
    }
  }
  languages["x-default"] = `${SITE_ORIGIN}${zhPath}`;
  return languages;
}

const OG_LOCALE_BY_TRAVEL_LOCALE: Record<TravelLocale, string> = {
  "zh-Hant": "zh_TW",
  "zh-Hans": "zh_CN",
  en: "en_US",
  ja: "ja_JP",
  ko: "ko_KR",
};

const INDEX_ROOTS = new Set([
  TRAVEL_ROOT,
  ZH_CN_TRAVEL_ROOT,
  EN_TRAVEL_ROOT,
  JA_TRAVEL_ROOT,
  KO_TRAVEL_ROOT,
]);

export const MAX_CJK_TRAVEL_TITLE_CHARS = 32;
export const MAX_CJK_TRAVEL_TITLE_WIDTH = 62;
export const MAX_INTL_TRAVEL_TITLE_WIDTH = 60;

/**
 * Estimates SERP display width in halfwidth units (1 ASCII/Latin char = 1, 1 CJK/Hangul/Kana/fullwidth char = 2).
 */
export function travelTitleDisplayWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    width += cp >= 0x1100 ? 2 : 1;
  }
  return width;
}

function fitsTravelTitleBudget(text: string, isPipeLocale: boolean): boolean {
  const width = travelTitleDisplayWidth(text);
  if (isPipeLocale) {
    return width <= MAX_INTL_TRAVEL_TITLE_WIDTH;
  }
  return Array.from(text).length <= MAX_CJK_TRAVEL_TITLE_CHARS && width <= MAX_CJK_TRAVEL_TITLE_WIDTH;
}

function trimDanglingTitleTail(text: string): string {
  let cur = text.trim();
  let prev = "";
  while (cur !== prev) {
    prev = cur;
    cur = cur
      .replace(/[\s｜|:：,，、・／/+＋&＆\-–—]+$/u, "")
      .replace(/\s+(?:vs\.?|and|or|with|for|in|to|at|by)$/iu, "")
      .trim();
    // Drop unclosed trailing opening bracket fragment
    const lastOpenFull = cur.lastIndexOf("（");
    if (lastOpenFull >= 0 && cur.indexOf("）", lastOpenFull) === -1) {
      const candidate = cur.slice(0, lastOpenFull).trim();
      if (Array.from(candidate).length >= 8) cur = candidate;
    }
    const lastOpenHalf = cur.lastIndexOf("(");
    if (lastOpenHalf >= 0 && cur.indexOf(")", lastOpenHalf) === -1) {
      const candidate = cur.slice(0, lastOpenHalf).trim();
      if (Array.from(candidate).length >= 8) cur = candidate;
    }
  }
  return cur;
}

function sliceToTravelBudget(text: string, isPipeLocale: boolean): string {
  if (isPipeLocale) {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      let acc = "";
      for (const word of words) {
        const next = acc ? `${acc} ${word}` : word;
        if (travelTitleDisplayWidth(next) > MAX_INTL_TRAVEL_TITLE_WIDTH) break;
        acc = next;
      }
      if (travelTitleDisplayWidth(acc) >= 16) {
        return trimDanglingTitleTail(acc);
      }
    }
  }
  let out = "";
  let width = 0;
  let count = 0;
  const maxWidth = isPipeLocale ? MAX_INTL_TRAVEL_TITLE_WIDTH : MAX_CJK_TRAVEL_TITLE_WIDTH;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    const w = cp >= 0x1100 ? 2 : 1;
    if (width + w > maxWidth) break;
    if (!isPipeLocale && count + 1 > MAX_CJK_TRAVEL_TITLE_CHARS) break;
    out += ch;
    width += w;
    count += 1;
  }
  return trimDanglingTitleTail(out);
}

/**
 * Formats a travel `<title>` without >32-char / >62-width SERP truncation bloat:
 * - Appends `｜Savvy` (` | Savvy` for en/ko) only when the full headline + brand fits within budget.
 * - Avoids appending `｜Savvy` when the headline already fills the budget on its own or had to be compressed.
 * - Compresses verbose multi-clause subtitle tails cleanly along natural separators when over budget.
 */
export function formatTravelSeoTitle(rawTitle: string, locale: TravelLocale = "zh-Hant"): string {
  const isPipeLocale = locale === "en" || locale === "ko";
  const suffix = isPipeLocale ? " | Savvy" : "｜Savvy";
  const finalize = (candidate: string): string =>
    fitsTravelTitleBudget(`${candidate}${suffix}`, isPipeLocale) ? `${candidate}${suffix}` : candidate;

  const base = String(rawTitle ?? "")
    .replace(/\s*(?:｜|\|)\s*Savvy\s*$/iu, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!base || /^savvy$/i.test(base)) return "Savvy";

  if (fitsTravelTitleBudget(base, isPipeLocale)) {
    return finalize(base);
  }

  // Strip trailing parenthetical aside first if doing so leaves a substantial headline.
  let working = base;
  const strippedParen = working.replace(/\s*(?:（[^）]+）|\([^)]+\))\s*$/u, "").trim();
  if (strippedParen && travelTitleDisplayWidth(strippedParen) >= 24) {
    working = strippedParen;
    if (fitsTravelTitleBudget(working, isPipeLocale)) {
      return finalize(working);
    }
  }

  // Progressively accumulate natural semantic segments up to the display budget.
  // Question marks stay attached to their preceding question clause via lookbehind.
  const clauseTokens = working.split(
    /(\s+vs\.?\s+|\s+[—–-]\s+|：\s*|｜|(?<=[？?])\s*|\+\s*|＋|・|／|、|，\s*|,\s*|:\s*|\s+\|\s+)/iu,
  );
  if (clauseTokens.length > 1) {
    let acc = clauseTokens[0] ?? "";
    if (fitsTravelTitleBudget(acc, isPipeLocale) && travelTitleDisplayWidth(acc) >= 16) {
      for (let i = 1; i + 1 < clauseTokens.length; i += 2) {
        const sep = clauseTokens[i] ?? "";
        const seg = clauseTokens[i + 1] ?? "";
        const candidate = `${acc}${sep}${seg}`;
        if (!fitsTravelTitleBudget(candidate, isPipeLocale)) break;
        acc = candidate;
      }
      const cleaned = trimDanglingTitleTail(acc);
      if (cleaned && travelTitleDisplayWidth(cleaned) >= 16 && fitsTravelTitleBudget(cleaned, isPipeLocale)) {
        return finalize(cleaned);
      }
    }
  }

  const sliced = sliceToTravelBudget(working, isPipeLocale);
  return sliced ? finalize(sliced) : "Savvy";
}

export function travelMetadata(
  title: string,
  description: string,
  path: string,
  options?: {
    locale?: TravelLocale;
    zhPath?: string;
    enPath?: string;
    languages?: Record<string, string>;
    cover?: TravelGuideImage;
  },
): Metadata {
  const locale: TravelLocale = options?.locale ?? "zh-Hant";
  const seoTitle = formatTravelSeoTitle(title, locale);
  const url = new URL(path, SITE_ORIGIN).href;
  const isIndex = INDEX_ROOTS.has(path);
  const coverUrl = options?.cover ? SITE_ORIGIN + options.cover.src : undefined;
  const resolvedLanguages =
    options?.languages && Object.keys(options.languages).length > 1
      ? options.languages
      : options?.zhPath && options?.enPath
        ? travelHreflang(options.zhPath, options.enPath)
        : undefined;

  return {
    title: seoTitle,
    description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      ...(resolvedLanguages ? { languages: resolvedLanguages } : {}),
    },
    openGraph: {
      title,
      description,
      url,
      locale: OG_LOCALE_BY_TRAVEL_LOCALE[locale],
      type: isIndex ? "website" : "article",
      images:
        options?.cover && coverUrl
          ? [{ ...options.cover, url: coverUrl }]
          : ["/assets/savvy-share-monochrome.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [coverUrl ?? "/assets/savvy-share-monochrome.png"],
    },
  };
}
