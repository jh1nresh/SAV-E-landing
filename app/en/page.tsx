import type { Metadata } from "next";
import { ExploreHomeView, getExploreHomeMetadata } from "../components/ExploreHomeView";

export const metadata: Metadata = getExploreHomeMetadata("en");

export default function EnHomePage() {
  return <ExploreHomeView locale="en" />;
}
