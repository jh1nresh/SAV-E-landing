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
  let languages: Record<string, string> | undefined;
  if (path === EN_GUIDE_ROOT) {
    languages = {
      "zh-Hant": `${SITE_ORIGIN}/zh-tw/guides`,
      "zh-Hans": `${SITE_ORIGIN}/zh-cn/guides`,
      en: url,
      ja: `${SITE_ORIGIN}/ja/guides`,
      ko: `${SITE_ORIGIN}/ko/guides`,
      "x-default": url,
    };
  } else if (zhPath) {
    const zhHansPath = zhPath.replace(/^\/zh-tw\//, "/zh-cn/");
    languages = {
      en: url,
      "zh-Hant": `${SITE_ORIGIN}${zhPath}`,
      ...(zhHansPath !== zhPath ? { "zh-Hans": `${SITE_ORIGIN}${zhHansPath}` } : {}),
      "x-default": url,
    };
  }
  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      ...(languages ? { languages } : {}),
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
