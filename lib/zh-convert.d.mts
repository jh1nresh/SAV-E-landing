export function toZhHans(text: string): string;
export function foldCjkForSearch(text: string): string;
export function splitShopNameAndBranch(name: string): { base: string; branch: string };
export function toZhHansTravelTranslation<T extends Record<string, unknown>>(
  guide: T | null | undefined,
): {
  title: string;
  region: string;
  city: string;
  description: string;
  tldr?: string[];
  faqs?: { q: string; a: string }[];
  sections: {
    heading: string;
    paragraphs: { text: string; links?: { label: string; href: string }[] }[];
    table?: { caption: string; columns: string[]; rows: string[][] };
  }[];
} | null;
export function toZhHansOrganizingGuide<T extends Record<string, unknown>>(guide: T): T;
