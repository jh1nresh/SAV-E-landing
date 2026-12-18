import type { Metadata } from "next";
import { ExploreHomeView, getExploreHomeMetadata } from "../components/ExploreHomeView";

export const metadata: Metadata = getExploreHomeMetadata("ja");

export default function JaHomePage() {
  return <ExploreHomeView locale="ja" />;
}
