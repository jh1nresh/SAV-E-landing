import type { Metadata } from "next";
import { safeJsonLd } from "../../lib/metro-guide.mjs";
import AskSavvyHome from "../components/AskSavvyHome";
import { buildAskSavvyHomeSchema, getAskSavvyHomeMetadata } from "../lib/ask-savvy-home-seo";

export async function generateMetadata(): Promise<Metadata> {
  return getAskSavvyHomeMetadata("ko");
}

export default function KoHomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(buildAskSavvyHomeSchema("ko")) }}
      />
      <AskSavvyHome locale="ko" />
    </>
  );
}
