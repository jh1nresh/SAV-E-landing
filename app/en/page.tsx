import type { Metadata } from "next";
import { AppShowcaseView, getAppShowcaseMetadata } from "../components/AppShowcasePage";

export async function generateMetadata(): Promise<Metadata> {
  return getAppShowcaseMetadata("en", true);
}

export default function HomePage() {
  return <AppShowcaseView home locale="en" />;
}
