import type { Metadata } from "next";
import { AppShowcaseView, getAppShowcaseMetadata } from "../../components/AppShowcasePage";

export const metadata: Metadata = getAppShowcaseMetadata("en");

export default function EnAppPage() {
  return <AppShowcaseView locale="en" />;
}
