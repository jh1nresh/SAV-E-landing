import type { Metadata } from "next";
import { SITE_ORIGIN } from "../../lib/site-content";
import { TermsClient } from "./TermsClient";

export const metadata: Metadata = {
  title: "Savvy Terms of Use",
  description:
    "Savvy 服務條款：涵蓋 Savvy iOS App 與 savvy.jeezlabs.io，包含 Savvy Pro 自動續訂訂閱與 7 天免費試用、Apple App Store 最低 EULA 與第三方受益人條款、AI 與第三方地圖資料免責聲明及帳號刪除說明。",
  alternates: { canonical: `${SITE_ORIGIN}/terms` },
};

export default function TermsPage() {
  return <TermsClient />;
}
