import type { Metadata } from "next";
import { AppShowcaseView, getAppShowcaseMetadata } from "../../components/AppShowcasePage";

export const metadata: Metadata = getAppShowcaseMetadata("ko");

export default function KoAppPage() {
  return <AppShowcaseView locale="ko" />;
}
