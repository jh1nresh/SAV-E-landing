import type { Metadata } from "next";
import { APP_STORE_URL, SUPPORT_EMAIL, TESTFLIGHT_URL } from "../site";
import { SITE_ORIGIN } from "../../lib/site-content";
import { LangHref } from "../LangHref";
import { BilingualText } from "../SiteChrome";

export const metadata: Metadata = {
  title: "Savvy 地點記憶 App 支援與常見問題",
  description:
    "Savvy 地點記憶 App 官方支援頁面：查詢客服聯絡信箱、回報地點與地圖使用問題，並取得 App Store 預購與公開 iOS TestFlight 測試連結。",
  alternates: { canonical: `${SITE_ORIGIN}/support` },
};

export default function SupportPage() {
  return (
    <main className="legal">
      <LangHref className="guide-back" href="/">
        <BilingualText
          zh="← 回到 Savvy"
          zhHans="← 返回 Savvy"
          en="← Back to Savvy"
          ja="← Savvy ホームへ"
          ko="← Savvy 홈으로"
        />
      </LangHref>
      <h1 className="h">
        <BilingualText
          zh="Savvy 地點記憶 App 支援"
          zhHans="Savvy 地点记忆 App 支持"
          en="Savvy Support"
          ja="Savvy サポート"
          ko="Savvy 고객지원"
        />
      </h1>
      <p>
        <BilingualText
          zh="需要幫忙？請寄信到 "
          zhHans="需要帮助？请发邮件至 "
          en="Need help? Email "
          ja="お困りですか？こちらまでご連絡ください："
          ko="도움이 필요하신가요? 이메일로 문의해 주세요: "
        />
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        <BilingualText zh="。" zhHans="。" en="." ja="" ko="" />
      </p>
      <p>
        <BilingualText
          zh="App Store 預購："
          zhHans="App Store 预订："
          en="Pre-Order on the App Store: "
          ja="App Store 予約注文："
          ko="App Store 사전 예약: "
        />
        <a
          href={APP_STORE_URL}
          data-swap="appstore-url"
          target="_blank"
          rel="noopener noreferrer"
        >
          {APP_STORE_URL}
        </a>
      </p>
      <p>
        <BilingualText
          zh="公開 TestFlight（立即試用）："
          zhHans="公开 TestFlight（立即试用）："
          en="Public TestFlight (Try Now): "
          ja="公開 TestFlight（今すぐお試し）："
          ko="공개 TestFlight (먼저 체험하기): "
        />
        <a
          href={TESTFLIGHT_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          {TESTFLIGHT_URL}
        </a>
      </p>
    </main>
  );
}
