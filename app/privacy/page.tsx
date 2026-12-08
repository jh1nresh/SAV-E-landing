import type { Metadata } from "next";
import { SITE_ORIGIN } from "../../lib/site-content";
import { PrivacyClient } from "./PrivacyClient";

export const metadata: Metadata = {
  title: "Savvy Privacy Policy",
  description:
    "Savvy 隱私權政策：你的收藏地點預設只屬於你，我們不會販售你的地圖資料。說明免費與 Pro 方案、瀏覽器本機儲存、測試報名與資料移除方式。",
  alternates: { canonical: `${SITE_ORIGIN}/privacy` },
};

export default function PrivacyPage() {
  return <PrivacyClient />;
}
