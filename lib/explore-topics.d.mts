import type { SiteLang } from "./site-lang.mjs";
export interface Topic {
  kind?: "guide" | "event";
  label: string;
  href: string;
  tag?: string;
  action?: string;
  image?: string;
}
export function exploreTopics(locale: SiteLang, now?: Date): {
  title: string;
  pause: string;
  play: string;
  previous: string;
  next: string;
  winter: boolean;
  topics: Topic[];
};
export function seasonalTopics(locale: SiteLang, now?: Date): { title:string; winter:boolean; topics:Topic[] };
