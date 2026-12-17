import type { Metadata } from "next";
import { ExploreHomeView, getExploreHomeMetadata } from "../components/ExploreHomeView";

export const metadata: Metadata = getExploreHomeMetadata("zh-Hans");

export default function ZhCnHomePage() {
  return <ExploreHomeView locale="zh-Hans" />;
}
