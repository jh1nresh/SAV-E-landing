import type { Metadata } from "next";
import entries from "../../../data/guides.json";

import { SITE_ORIGIN } from "../../../lib/site-content";
export { SITE_ORIGIN };
export const GUIDE_ROOT = "/zh-tw/guides";
export const guides = entries;
export const guidePath = (slug: string) => `${GUIDE_ROOT}/${slug}`;

export const GUIDE_EN_SLUGS: Record<string, string> = {
  "food-map-apps-comparison-2026": "best-apps-save-restaurants-from-instagram-reels-to-map",
  "food-creator-consensus-data-report-2026": "food-creator-consensus-data-report-2026",
};

export function guideMetadata(
  title: string,
  description: string,
  path: string,
  enPath?: string,
): Metadata {
  const url = `${SITE_ORIGIN}${path}`;
  const enUrl = enPath ? `${SITE_ORIGIN}${enPath}` : undefined;
  const xDefaultUrl =
    enUrl && (path === GUIDE_ROOT || path.startsWith(`${GUIDE_ROOT}/`)) ? enUrl : url;
  const isArticle = path.startsWith(`${GUIDE_ROOT}/`) || path.startsWith("/metro/");
  return {
    title, description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      ...(enUrl
        ? {
            languages: {
              "zh-Hant": url,
              en: enUrl,
              "x-default": xDefaultUrl,
            },
          }
        : {}),
    },
    openGraph: { title, description, url, locale: "zh_TW", type: isArticle ? "article" : "website", images: [{ url: "/assets/savvy-share-monochrome.png", width: 1200, height: 630, alt: "Savvy" }] },
    twitter: { card: "summary_large_image", title, description },
  };
}
