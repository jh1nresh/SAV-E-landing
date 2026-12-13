"use client";

import { privacyGuidanceByLang } from "../../lib/site-content";
import { SUPPORT_EMAIL, hrefWithLang, pickLang } from "../site";
import { useSiteLang } from "../SiteChrome";

const COPY = {
  title: {
    "zh-Hant": "Savvy 隱私權政策",
    "zh-Hans": "Savvy 隐私政策",
    en: "Savvy Privacy Policy",
    ja: "Savvy プライバシーポリシー",
    ko: "Savvy 개인정보처리방침",
  },
  intro: {
    "zh-Hant":
      "Savvy 是你的私人地點記憶。你確認後收藏的地方，預設只屬於你。我們不會把你的地圖當成商品販售。",
    "zh-Hans":
      "Savvy 是你的私人地点记忆。你确认后收藏的地方，默认只属于你。我们不会把你的地图当作商品出售。",
    en: "Savvy is your private place memory. Places you confirm and save stay yours by default. We do not sell your map.",
    ja: "Savvy はあなた専用のプレイス・メモリーです。確認して保存した場所はデフォルトであなただけのものとなり、地図データを販売することはありません。",
    ko: "Savvy는 나만의 장소 기억 공간입니다. 확인 후 저장한 장소는 기본적으로 본인에게만 보관되며, 사용자의 지도 데이터를 판매하지 않습니다.",
  },
  plans: {
    "zh-Hant": "免費方案可收藏 15 個地點與每日 10 次 Savvy AI；Pro 可無限收藏並享年訂 7 天免費試用。",
    "zh-Hans": "免费方案可收藏 15 个地点与每日 10 次 Savvy AI；Pro 可无限收藏并享年订 7 天免费试用。",
    en: "Free keeps 15 saved places and 10 daily Savvy AI requests. Pro unlocks unlimited saved places with a 7-day free trial on Annual.",
    ja: "無料プランでは15件まで保存と1日10回の Savvy AI が利用でき、Pro プランでは無制限保存（年額7日間無料トライアル付き）が利用できます。",
    ko: "무료 요금제는 15곳 저장과 하루 10회 Savvy AI를 제공하며, Pro는 무제한 저장(연간 7일 무료 체험 포함)을 지원합니다.",
  },
  workspace: {
    "zh-Hant":
      "網頁工作區在你的瀏覽器儲存行程、收藏、造訪進度和遊記。目前這些資料不會同步到 iOS App。官網也載入 Travelpayouts Drive，讓它辨識與處理網站上的旅遊連結。",
    "zh-Hans":
      "网页工作区在你的浏览器本地保存行程、收藏、到访进度和游记，目前这些数据不会同步到 iOS App。官网也加载了 Travelpayouts Drive，用于识别和处理站内旅行链接。",
    en: "The web workspace stores trips, collections, visit progress, and journal entries in your browser. They do not sync to the iOS app. The site also loads Travelpayouts Drive to handle travel links.",
    ja: "ウェブ版ワークスペースの旅程・コレクション・訪問記録・旅行記はブラウザ内に保存され、iOS アプリには同期されません。また、旅行リンク処理のため Travelpayouts Drive を読み込んでいます。",
    ko: "웹 워크스페이스의 일정, 컬렉션, 방문 기록, 여행기는 브라우저에 로컬 저장되며 iOS 앱과 동기화되지 않습니다. 또한 여행 링크 처리를 위해 Travelpayouts Drive를 불러옵니다.",
  },
  beta: {
    "zh-Hant":
      "報名 Savvy 測試時，我們使用 Resend 儲存你填寫的 Email、寄出報名確認和試用邀請。你可以聯絡我們移除報名資料。",
    "zh-Hans":
      "报名 Savvy 测试时，我们使用 Resend 保存你填写的 Email 并发送报名确认和试用邀请。你可以联系我们删除报名信息。",
    en: "When you sign up for the Savvy beta, we use Resend to store your email address and send your confirmation and testing invitation. Contact us to have your signup removed.",
    ja: "Savvy ベータ版にお申し込みいただいた際、Resend を使用してメールアドレスを保管し、確認メールおよびテスト招待をお送りします。登録削除をご希望の場合はご連絡ください。",
    ko: "Savvy 베타에 신청하시면 Resend를 통해 이메일 주소를 보관하고 확인 메일 및 테스트 초대장을 발송합니다. 등록 삭제를 원하시면 언제든 문의해 주세요.",
  },
  questionsPrefix: {
    "zh-Hant": "問題請寄 ",
    "zh-Hans": "如有问题请发邮件至 ",
    en: "Questions: ",
    ja: "お問い合わせ：",
    ko: "문의: ",
  },
  questionsSuffix: {
    "zh-Hant": "。",
    "zh-Hans": "。",
    en: ".",
    ja: "",
    ko: "",
  },
} as const;

export function PrivacyClient() {
  const { lang, hydrated } = useSiteLang();
  const guidanceLang = hydrated ? lang : "en";
  const sections = privacyGuidanceByLang[guidanceLang];

  return (
    <main className="legal">
      <a className="guide-back" href={hrefWithLang("/", lang)}>
        {lang === "zh-Hant"
          ? "← 回到 Savvy"
          : lang === "zh-Hans"
            ? "← 返回 Savvy"
            : lang === "ja"
              ? "← Savvy ホームへ"
              : lang === "ko"
                ? "← Savvy 홈으로"
                : "← Back to Savvy"}
      </a>
      <h1 className="h">{pickLang(COPY.title, lang)}</h1>
      <p>{pickLang(COPY.intro, lang)}</p>
      <p>{pickLang(COPY.plans, lang)}</p>
      <p>{pickLang(COPY.workspace, lang)}</p>
      <p>{pickLang(COPY.beta, lang)}</p>
      <p>
        {pickLang(COPY.questionsPrefix, lang)}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        {pickLang(COPY.questionsSuffix, lang)}
      </p>
      <div lang={guidanceLang}>
        {sections.map((section) => (
          <div key={section.heading}>
            <h2>{section.heading}</h2>
            <p>{section.text}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
