export type ShanghaiFunnelLocale = "zh-Hant" | "zh-Hans" | "en" | "ja" | "ko";

export type ShanghaiFunnelCard = {
  id: string;
  pillar: "stay" | "disney-transfer" | "food-walk" | "esim-survival";
  slug: string;
  href: string;
  tag: string;
  title: string;
  summary: string;
  shortLabel: string;
};

export type ShanghaiFunnelQuickLink = {
  id: string;
  href: string;
  label: string;
};

export function isShanghaiTravelGuide(
  guideOrSlug?: string | { slug?: string | null; city?: string | null } | null,
): boolean;

export function isShanghaiPost(
  postOrSlug?: string | { slug?: string | null; city?: string | null } | null,
): boolean;

export function getShanghaiFunnelLinks(options?: {
  currentPath?: string;
  currentSlug?: string;
  locale?: ShanghaiFunnelLocale;
}): {
  primaryCards: ShanghaiFunnelCard[];
  quickLinks: ShanghaiFunnelQuickLink[];
};
