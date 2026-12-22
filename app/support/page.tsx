import type { Metadata } from "next";
import { TESTFLIGHT_STATE, getAppCtaCopy } from "../../lib/release-state.mjs";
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
  const ctaZh = getAppCtaCopy("zh-Hant");
  const ctaZhHans = getAppCtaCopy("zh-Hans");
  const ctaEn = getAppCtaCopy("en");
  const ctaJa = getAppCtaCopy("ja");
  const ctaKo = getAppCtaCopy("ko");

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
          zh={`${ctaZh.storePrimaryLabel}：`}
          zhHans={`${ctaZhHans.storePrimaryLabel}：`}
          en={`${ctaEn.storePrimaryLabel}: `}
          ja={`${ctaJa.storePrimaryLabel}：`}
          ko={`${ctaKo.storePrimaryLabel}: `}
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
          zh={ctaZh.storeSubnote}
          zhHans={ctaZhHans.storeSubnote}
          en={ctaEn.storeSubnote}
          ja={ctaJa.storeSubnote}
          ko={ctaKo.storeSubnote}
        />
      </p>
      {ctaZh.testflightDirectEnabled ? (
        <p>
          <BilingualText
            zh={`${ctaZh.testflightLabel}：`}
            zhHans={`${ctaZhHans.testflightLabel}：`}
            en={`${ctaEn.testflightLabel}: `}
            ja={`${ctaJa.testflightLabel}：`}
            ko={`${ctaKo.testflightLabel}: `}
          />
          <a
            href={TESTFLIGHT_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {TESTFLIGHT_URL}
          </a>
        </p>
      ) : TESTFLIGHT_STATE === "full" ? (
        <p>
          <LangHref href="/earlyaccess">
            <BilingualText
              zh={ctaZh.testflightLabel}
              zhHans={ctaZhHans.testflightLabel}
              en={ctaEn.testflightLabel}
              ja={ctaJa.testflightLabel}
              ko={ctaKo.testflightLabel}
            />
          </LangHref>
        </p>
      ) : null}
    </main>
  );
}
