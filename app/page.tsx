import type { Metadata } from "next";
import { ExploreHomeView, getExploreHomeMetadata } from "./components/ExploreHomeView";

export async function generateMetadata(): Promise<Metadata> {
  return getExploreHomeMetadata("zh-Hant");
}

export default function HomePage() {
  return <ExploreHomeView locale="zh-Hant" />;
}
