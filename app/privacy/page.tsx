import type { Metadata } from "next";
import { SITE_ORIGIN } from "../../lib/site-content";
import { PrivacyClient } from "./PrivacyClient";

export const metadata: Metadata = {
  title: "Savvy Privacy Policy",
  description:
    "Savvy 隱私權政策：涵蓋 Savvy iOS App 與 savvy.jeezlabs.io。免費方案含 15 個收藏地點與每日 10 次 AI 查詢（零廣告），詳列裝置權限、SHA-256 隱私遙測、第三方處理者、App 內帳號刪除與 PDPA/GDPR/CCPA 權利。",
  alternates: { canonical: `${SITE_ORIGIN}/privacy` },
};

export default function PrivacyPage() {
  return <PrivacyClient />;
}
