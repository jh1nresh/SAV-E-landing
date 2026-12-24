import type { Metadata } from "next";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import AskSavvyHome from "../components/AskSavvyHome";
import { buildAskSavvyHomeSchema, getAskSavvyHomeMetadata } from "../lib/ask-savvy-home-seo";

export async function generateMetadata(): Promise<Metadata> {
  return getAskSavvyHomeMetadata("zh-Hans");
}

export default function ZhCnHomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(buildAskSavvyHomeSchema("zh-Hans")) }}
      />
      <AskSavvyHome locale="zh-Hans" />
    </>
  );
}
