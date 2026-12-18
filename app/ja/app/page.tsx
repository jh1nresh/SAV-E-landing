import type { Metadata } from "next";
import { AppShowcaseView, getAppShowcaseMetadata } from "../../components/AppShowcasePage";

export const metadata: Metadata = getAppShowcaseMetadata("ja");

export default function JaAppPage() {
  return <AppShowcaseView locale="ja" />;
}
