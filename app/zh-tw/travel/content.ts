import editorial from "../../../lib/editorial.public.json";
import type { Metadata } from "next";
import { SITE_ORIGIN } from "../../../lib/site-content";

export const TRAVEL_ROOT = "/zh-tw/travel";
export const EN_TRAVEL_ROOT = "/en/travel";
export const travelPath = (slug: string) => `${TRAVEL_ROOT}/${slug}`;
export const enTravelPath = (slug: string) => `${EN_TRAVEL_ROOT}/${slug}`;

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
  images?: TravelGuideImage[];
  tldr?: string[];
  faqs?: { q: string; a: string }[];
  places?: TravelPlace[];
  sections: TravelGuideSection[];
  enOnly?: boolean;
  en?: TravelGuideTranslation;
};

const allTravelGuides = (editorial.travel as TravelGuide[])
  .slice()
  .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

export const travelGuides = allTravelGuides.filter((guide) => !guide.enOnly);

export const enTravelGuides = allTravelGuides.filter(
  (guide): guide is TravelGuide & { en: TravelGuideTranslation } => Boolean(guide.en),
);

export function travelHreflang(zhPath: string, enPath: string) {
  return {
    "zh-Hant": `${SITE_ORIGIN}${zhPath}`,
    en: `${SITE_ORIGIN}${enPath}`,
    "x-default": `${SITE_ORIGIN}${zhPath}`,
  };
}

export function travelMetadata(
  title: string,
  description: string,
  path: string,
  options?: { locale?: "zh-Hant" | "en"; zhPath?: string; enPath?: string; cover?: TravelGuideImage },
): Metadata {
  const isEn = options?.locale === "en";
  const url = new URL(path, SITE_ORIGIN).href;
  const isIndex = path === TRAVEL_ROOT || path === EN_TRAVEL_ROOT;
  const coverUrl = options?.cover ? SITE_ORIGIN + options.cover.src : undefined;
  return {
    title: isEn ? `${title} | Savvy` : `${title}｜Savvy`,
    description,
    alternates: {
      canonical: url,
      ...(options?.zhPath && options?.enPath
        ? { languages: travelHreflang(options.zhPath, options.enPath) }
        : {}),
    },
    openGraph: {
      title,
      description,
      url,
      locale: isEn ? "en_US" : "zh_TW",
      type: isIndex ? "website" : "article",
      images: options?.cover && coverUrl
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
