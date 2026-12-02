import type { Metadata } from "next";
import { SUPPORT_EMAIL, TESTFLIGHT_URL } from "../site";
import { SITE_ORIGIN } from "../../lib/site-content";

export const metadata: Metadata = {
  title: "Savvy 地點記憶 App 支援與常見問題",
  description:
    "Savvy 地點記憶 App 官方支援頁面：查詢客服聯絡信箱、回報地點與地圖使用問題，並取得公開 iOS TestFlight 測試版加入連結。",
  alternates: { canonical: `${SITE_ORIGIN}/support` },
};

export default function SupportPage() {
  return (
    <main className="legal">
      <h1 className="h">
        <span className="zh">Savvy 地點記憶 App 支援</span>
        <span className="en">Savvy Support</span>
      </h1>
      <p className="zh">
        需要幫忙？請寄信到{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>。
      </p>
      <p className="en">
        Need help? Email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
      <p className="zh">
        公開 TestFlight：{" "}
        <a
          href={TESTFLIGHT_URL}
          data-swap="appstore-url"
          target="_blank"
          rel="noopener noreferrer"
        >
          {TESTFLIGHT_URL}
        </a>
      </p>
      <p className="en">
        Public TestFlight:{" "}
        <a
          href={TESTFLIGHT_URL}
          data-swap="appstore-url"
          target="_blank"
          rel="noopener noreferrer"
        >
          {TESTFLIGHT_URL}
        </a>
      </p>
    </main>
  );
}
