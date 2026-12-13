import type { Metadata } from "next";
import {
  APPLE_MANAGE_SUBSCRIPTIONS_URL,
  APPLE_STANDARD_EULA_URL,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_LINK_LABELS,
  LEGAL_OPERATOR_NAME,
  PRIVACY_DOC_BY_LANG,
  SUPPORT_EMAIL,
} from "../../lib/legal-content";
import { SITE_ORIGIN } from "../../lib/site-content";
import { LegalDocumentView } from "../components/LegalDocumentView";

export const metadata: Metadata = {
  title: "Savvy Privacy Policy",
  description:
    "Savvy 隱私權政策：涵蓋 Savvy iOS App 與 savvy.jeezlabs.io。免費方案含 15 個收藏地點與每日 10 次 AI 查詢（零廣告），詳列裝置權限、SHA-256 隱私遙測、第三方處理者、App 內帳號刪除與 PDPA/GDPR/CCPA 權利。",
  alternates: { canonical: `${SITE_ORIGIN}/privacy` },
};

export default function PrivacyPage() {
  return (
    <LegalDocumentView
      kind="privacy"
      docsByLang={PRIVACY_DOC_BY_LANG}
      effectiveDate={LEGAL_EFFECTIVE_DATE}
      operatorName={LEGAL_OPERATOR_NAME}
      contactEmail={SUPPORT_EMAIL}
      manageSubscriptionsUrl={APPLE_MANAGE_SUBSCRIPTIONS_URL}
      appleStandardEulaUrl={APPLE_STANDARD_EULA_URL}
      linkLabels={LEGAL_LINK_LABELS}
    />
  );
}
