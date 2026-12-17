import type { Metadata } from "next";
import { AppShowcaseView, getAppShowcaseMetadata } from "../components/AppShowcasePage";

export async function generateMetadata(): Promise<Metadata> {
  return getAppShowcaseMetadata("zh-Hant");
}

export default function AppPage() {
  return <AppShowcaseView locale="zh-Hant" />;
}
