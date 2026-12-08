import "./zh-tw/guides/guides.css";
import { LangHref } from "./LangHref";
import { BilingualText } from "./SiteChrome";

export default function NotFound() {
  return (
    <main className="guide-shell">
      <header className="guide-header">
        <h1 className="guide-title">
          <BilingualText
            zh="找不到這個頁面"
            zhHans="找不到这个页面"
            en="Page not found"
            ja="ページが見つかりません"
            ko="페이지를 찾을 수 없습니다"
          />
        </h1>
        <p className="guide-lead">
          <BilingualText
            zh="這個連結可能已經變更。"
            zhHans="这个链接可能已经变更。"
            en="This link may have moved or changed."
            ja="このリンクは移動または変更された可能性があります。"
            ko="이 링크가 변경되었거나 이동되었을 수 있습니다."
          />
        </p>
      </header>
      <LangHref className="guide-button" href="/">
        <BilingualText
          zh="回到 Savvy 首頁 →"
          zhHans="回到 Savvy 首页 →"
          en="Back to Savvy home →"
          ja="Savvy ホームへ戻る →"
          ko="Savvy 홈으로 돌아가기 →"
        />
      </LangHref>
    </main>
  );
}
