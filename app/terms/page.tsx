import type { Metadata } from "next";
import {
  APPLE_MANAGE_SUBSCRIPTIONS_URL,
  APPLE_STANDARD_EULA_URL,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_LINK_LABELS,
  LEGAL_OPERATOR_NAME,
  SUPPORT_EMAIL,
  TERMS_DOC_BY_LANG,
} from "../../lib/legal-content";
import { SITE_ORIGIN } from "../../lib/site-content";
import { LegalDocumentView } from "../components/LegalDocumentView";

export const metadata: Metadata = {
  title: "Savvy Terms of Use",
  description:
    "Savvy 服務條款：涵蓋 Savvy iOS App 與 savvy.jeezlabs.io，包含 Savvy Pro 自動續訂訂閱與 7 天免費試用、Apple App Store 最低 EULA 與第三方受益人條款、AI 與第三方地圖資料免責聲明及帳號刪除說明。",
  alternates: { canonical: `${SITE_ORIGIN}/terms` },
};

export default function TermsPage() {
  return (
    <LegalDocumentView
      kind="terms"
      docsByLang={TERMS_DOC_BY_LANG}
      effectiveDate={LEGAL_EFFECTIVE_DATE}
      operatorName={LEGAL_OPERATOR_NAME}
      contactEmail={SUPPORT_EMAIL}
      manageSubscriptionsUrl={APPLE_MANAGE_SUBSCRIPTIONS_URL}
      appleStandardEulaUrl={APPLE_STANDARD_EULA_URL}
      linkLabels={LEGAL_LINK_LABELS}
    />
  );
}
