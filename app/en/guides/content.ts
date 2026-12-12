import type { Metadata } from "next";
import entries from "./guides-en.json";
import { SITE_ORIGIN } from "../../../lib/site-content";
import { guidePath } from "../../zh-tw/guides/content";

export { SITE_ORIGIN };
export const EN_GUIDE_ROOT = "/en/guides";
export const enGuides = entries;
export const enGuidePath = (slug: string) => `${EN_GUIDE_ROOT}/${slug}`;

export function enGuideMetadata(
  title: string,
  description: string,
  path: string,
  zhPath?: string,
): Metadata {
  const url = `${SITE_ORIGIN}${path}`;
  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      ...(zhPath
        ? {
            languages: {
              en: url,
              "zh-Hant": `${SITE_ORIGIN}${zhPath}`,
              "x-default": url,
            },
          }
        : {}),
    },
    openGraph: {
      title,
      description,
      url,
      locale: "en_US",
      type: path === EN_GUIDE_ROOT ? "website" : "article",
      images: [
        {
          url: "/assets/savvy-share-monochrome.png",
          width: 1200,
          height: 630,
          alt: "Savvy",
        },
      ],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export function zhCounterpartPath(zhSlug?: string) {
  return zhSlug ? guidePath(zhSlug) : undefined;
}
