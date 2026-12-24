import type { Metadata } from "next";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import AskSavvyHome from "../components/AskSavvyHome";
import { buildAskSavvyHomeSchema, getAskSavvyHomeMetadata } from "../lib/ask-savvy-home-seo";

export async function generateMetadata(): Promise<Metadata> {
  return getAskSavvyHomeMetadata("ja");
}

export default function JaHomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(buildAskSavvyHomeSchema("ja")) }}
      />
      <AskSavvyHome locale="ja" />
    </>
  );
}
