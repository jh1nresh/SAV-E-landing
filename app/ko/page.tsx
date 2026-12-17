import type { Metadata } from "next";
import { ExploreHomeView, getExploreHomeMetadata } from "../components/ExploreHomeView";

export const metadata: Metadata = getExploreHomeMetadata("ko");

export default function KoHomePage() {
  return <ExploreHomeView locale="ko" />;
}
