import type { Metadata } from "next";
import { AppShowcaseView, getAppShowcaseMetadata } from "../../components/AppShowcasePage";

export const metadata: Metadata = getAppShowcaseMetadata("zh-Hans");

export default function ZhCnAppPage() {
  return <AppShowcaseView locale="zh-Hans" />;
}
