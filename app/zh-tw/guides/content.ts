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

  let languages: Record<string, string> | undefined;
  if (path === "/metro") {
    languages = {
      "zh-Hant": `${SITE_ORIGIN}/metro`,
      "zh-Hans": `${SITE_ORIGIN}/zh-cn/metro`,
      en: `${SITE_ORIGIN}/en/metro`,
      ja: `${SITE_ORIGIN}/ja/metro`,
      ko: `${SITE_ORIGIN}/ko/metro`,
      "x-default": `${SITE_ORIGIN}/metro`,
    };
  } else if (path.startsWith("/metro/")) {
    const slug = path.slice("/metro/".length);
    languages = {
      "zh-Hant": `${SITE_ORIGIN}/metro/${slug}`,
      "zh-Hans": `${SITE_ORIGIN}/zh-cn/metro/${slug}`,
      en: `${SITE_ORIGIN}/en/metro/${slug}`,
      ja: `${SITE_ORIGIN}/ja/metro/${slug}`,
      ko: `${SITE_ORIGIN}/ko/metro/${slug}`,
      "x-default": `${SITE_ORIGIN}/metro/${slug}`,
    };
  } else if (path === GUIDE_ROOT) {
    languages = {
      "zh-Hant": `${SITE_ORIGIN}${GUIDE_ROOT}`,
      "zh-Hans": `${SITE_ORIGIN}/zh-cn/guides`,
      en: `${SITE_ORIGIN}/en/guides`,
      ja: `${SITE_ORIGIN}/ja/guides`,
      ko: `${SITE_ORIGIN}/ko/guides`,
      "x-default": `${SITE_ORIGIN}/en/guides`,
    };
  } else if (path.startsWith(`${GUIDE_ROOT}/`)) {
    const slug = path.slice(`${GUIDE_ROOT}/`.length);
    languages = {
      "zh-Hant": url,
      "zh-Hans": `${SITE_ORIGIN}/zh-cn/guides/${slug}`,
      ...(enUrl ? { en: enUrl } : {}),
      "x-default": xDefaultUrl,
    };
  } else if (enUrl) {
    languages = {
      "zh-Hant": url,
      en: enUrl,
      "x-default": xDefaultUrl,
    };
  }

  return {
    title, description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
      ...(languages ? { languages } : {}),
    },
    openGraph: { title, description, url, locale: "zh_TW", type: isArticle ? "article" : "website", images: [{ url: "/assets/savvy-share-monochrome.png", width: 1200, height: 630, alt: "Savvy" }] },
    twitter: { card: "summary_large_image", title, description },
  };
}
