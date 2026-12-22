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
  const usePipe = locale === "en" || locale === "ko";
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
    title: usePipe ? `${title} | Savvy` : `${title}｜Savvy`,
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
