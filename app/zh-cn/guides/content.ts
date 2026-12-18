import { SITE_ORIGIN } from "../../../lib/site-content";
import { toZhHansOrganizingGuide } from "../../../lib/zh-convert.mjs";
import { GUIDE_ROOT, guidePath, guides } from "../../zh-tw/guides/content";
import { EN_GUIDE_ROOT, enGuidePath } from "../../en/guides/content";

export const ZH_CN_GUIDE_ROOT = "/zh-cn/guides";
export const JA_GUIDE_ROOT = "/ja/guides";
export const KO_GUIDE_ROOT = "/ko/guides";

export const zhCnGuidePath = (slug: string) => `${ZH_CN_GUIDE_ROOT}/${slug}`;

export const zhCnGuides = guides.map((guide) => toZhHansOrganizingGuide(guide));

export const GUIDES_INDEX_LANGUAGES: Record<string, string> = {
  "zh-Hant": `${SITE_ORIGIN}${GUIDE_ROOT}`,
  "zh-Hans": `${SITE_ORIGIN}${ZH_CN_GUIDE_ROOT}`,
  en: `${SITE_ORIGIN}${EN_GUIDE_ROOT}`,
  ja: `${SITE_ORIGIN}${JA_GUIDE_ROOT}`,
  ko: `${SITE_ORIGIN}${KO_GUIDE_ROOT}`,
  "x-default": `${SITE_ORIGIN}${EN_GUIDE_ROOT}`,
};

export function guideArticleHreflang(zhSlug: string, enSlug?: string): Record<string, string> {
  const languages: Record<string, string> = {
    "zh-Hant": `${SITE_ORIGIN}${guidePath(zhSlug)}`,
    "zh-Hans": `${SITE_ORIGIN}${zhCnGuidePath(zhSlug)}`,
  };
  if (enSlug) {
    languages.en = `${SITE_ORIGIN}${enGuidePath(enSlug)}`;
    languages["x-default"] = `${SITE_ORIGIN}${enGuidePath(enSlug)}`;
  } else {
    languages["x-default"] = `${SITE_ORIGIN}${guidePath(zhSlug)}`;
  }
  return languages;
}
