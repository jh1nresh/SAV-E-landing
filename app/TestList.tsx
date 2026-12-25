"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { APP_RELEASE_STATE, getAppCtaCopy } from "../lib/release-state.mjs";
import { APP_STORE_URL, TESTFLIGHT_URL, hrefWithLang, pickLang, type SiteLang } from "./site";
import { useSiteLang } from "./SiteChrome";
import "./test-list.css";

type LangMap = Record<SiteLang, string>;

const feedback: Record<string, LangMap> = {
  submitting: {
    "zh-Hant": "正在寄出邀請連結…",
    "zh-Hans": "正在发送邀请链接…",
    en: "Sending your invite…",
    ja: "招待リンクを送信しています…",
    ko: "초대 링크를 보내는 중…",
  },
  confirmed: {
    "zh-Hant": "已寄出 iOS TestFlight 試用邀請與 App Store 預購信，你也可以直接點下方連結。",
    "zh-Hans": "已发送 iOS TestFlight 试用邀请与 App Store 预订邮件，你也可以直接点击下方链接。",
    en: "Your iOS TestFlight invite email is on the way. You can also open TestFlight or pre-order below.",
    ja: "iOS TestFlight の招待メールを送信しました。下のリンクからも今すぐ試用・予約できます。",
    ko: "iOS TestFlight 초대 이메일을 보냈습니다. 아래 링크에서도 바로 체험하거나 사전 예약할 수 있습니다.",
  },
  confirmedWaitlist: {
    "zh-Hant": "已收到登記！我們會在開放名額或正式上架時第一時間通知你。",
    "zh-Hans": "已收到登记！我们会在开放名额或正式上架时第一时间通知你。",
    en: "You're on the list! We'll email you as soon as spots open or launch updates arrive.",
    ja: "登録を受け付けました。空き枠や公開案内が届き次第メールでお知らせします。",
    ko: "대기 등록이 완료되었습니다. 자리가 열리거나 출시 소식이 있으면 바로 안내해 드릴게요.",
  },
  confirmation_pending: {
    "zh-Hant": "已收到報名。暫時無法確認寄信結果，你可以稍後重試。",
    "zh-Hans": "已收到报名。暂时无法确认发信结果，请稍后重试。",
    en: "We received your signup. We couldn’t confirm the email status. You can try again later.",
    ja: "登録を受け付けました。メール送信状況を確認できませんでしたので、しばらくしてから再度お試しください。",
    ko: "신청이 접수되었습니다. 이메일 발송 상태를 확인하지 못했으니 잠시 후 다시 시도해 주세요.",
  },
  confirmation_unknown: {
    "zh-Hant": "已收到報名。如果沒收到邀請信，請聯絡 Savvy。",
    "zh-Hans": "已收到报名。如果没收到邀请邮件，请联系 Savvy。",
    en: "We received your signup. Contact Savvy if you didn’t receive an invite email.",
    ja: "登録を受け付けました。招待メールが届かない場合は Savvy までご連絡ください。",
    ko: "신청이 접수되었습니다. 초대 이메일을 받지 못하셨다면 Savvy로 문의해 주세요.",
  },
  preview: {
    "zh-Hant": "已完成本機測試，沒有寄出 Email。",
    "zh-Hans": "已完成本地测试，没有发送 Email。",
    en: "Local test complete. No email was sent.",
    ja: "ローカルテストが完了しました。メールは送信されていません。",
    ko: "로컬 테스트가 완료되었습니다. 이메일은 발송되지 않았습니다.",
  },
  invalid: {
    "zh-Hant": "請確認 Email 格式後再送出。",
    "zh-Hans": "请检查 Email 格式后再提交。",
    en: "Check your email address and try again.",
    ja: "メールアドレスの形式を確認してもう一度お試しください。",
    ko: "이메일 주소를 확인한 뒤 다시 시도해 주세요.",
  },
  slow_down: {
    "zh-Hant": "提交次數過多，請稍候一分鐘再試。",
    "zh-Hans": "提交次数过多，请稍候一分钟再试。",
    en: "Too many attempts. Please try again in a minute.",
    ja: "送信回数が多すぎます。1分ほど待ってから再度お試しください。",
    ko: "요청이 너무 많습니다. 1분 후 다시 시도해 주세요.",
  },
  unavailable: {
    "zh-Hant": "暫時無法完成報名，請稍後再試。",
    "zh-Hans": "暂时无法完成报名，请稍后再试。",
    en: "We couldn’t complete the signup. Please try again later.",
    ja: "現在登録を完了できませんでした。しばらくしてから再度お試しください。",
    ko: "지금은 신청을 완료할 수 없습니다. 잠시 후 다시 시도해 주세요.",
  },
};

const UI_COPY = {
  launch: {
    "zh-Hant": "TestFlight 搶先試用",
    "zh-Hans": "TestFlight 抢先试用",
    en: "Try on TestFlight",
    ja: "TestFlight で試す",
    ko: "TestFlight 먼저 써보기",
  },
  subcopy: {
    "zh-Hant": "留下 Email，立即取得 iOS TestFlight 搶先試用連結與 App Store 預購通知（免費版可收藏 50 個地點，Pro 年訂享 7 天免費試用）。",
    "zh-Hans": "留下 Email，立即获取 iOS TestFlight 抢先试用链接与 App Store 预订通知（免费版可收藏 50 个地点，Pro 年订享 7 天免费试用）。",
    en: "Enter your email to get the iOS TestFlight invite right away plus App Store pre-order & launch updates.",
    ja: "メールアドレスを入力すると、iOS TestFlight 招待リンクと App Store 予約・公開案内をお届けします。",
    ko: "이메일을 입력하면 iOS TestFlight 초대 링크와 App Store 사전 예약·출시 소식을 바로 보내드립니다.",
  },
  subcopyWaitlist: {
    "zh-Hant": "留下 Email，第一時間收到名額開放與上架通知（免費版可收藏 50 個地點，Pro 年訂享 7 天免費試用）。",
    "zh-Hans": "留下 Email，第一时间收到名额开放与上架通知（免费版可收藏 50 个地点，Pro 年订享 7 天免费试用）。",
    en: "Enter your email to join the waitlist and get iOS launch updates (Free includes 50 saved places; Pro includes a 7-day trial).",
    ja: "メールアドレスを登録すると、空き枠や iOS 公開案内をお届けします（無料版50スポット、Proは7日間無料体験）。",
    ko: "이메일을 남기시면 자리 오픈 및 iOS 출시 소식을 안내해 드립니다 (무료 50곳, Pro 7일 무료 체험).",
  },
  privacy: {
    "zh-Hant": "隱私權政策",
    "zh-Hans": "隐私政策",
    en: "Privacy policy",
    ja: "プライバシーポリシー",
    ko: "개인정보처리방침",
  },
  close: {
    "zh-Hant": "關閉",
    "zh-Hans": "关闭",
    en: "Close",
    ja: "閉じる",
    ko: "닫기",
  },
  download: {
    "zh-Hant": "立即開啟 TestFlight 試用 →",
    "zh-Hans": "立即打开 TestFlight 试用 →",
    en: "Open TestFlight Download →",
    ja: "TestFlight を開いて試す →",
    ko: "TestFlight에서 바로 체험 →",
  },
  preOrder: {
    "zh-Hant": "同時前往 App Store 預購 ↗",
    "zh-Hans": "同时前往 App Store 预订 ↗",
    en: "Pre-Order on the App Store ↗",
    ja: "App Store で予約注文する ↗",
    ko: "App Store에서 사전 예약 ↗",
  },
  previewEmail: {
    "zh-Hant": "查看確認信",
    "zh-Hans": "查看确认邮件",
    en: "Preview the confirmation email",
    ja: "確認メールをプレビュー",
    ko: "확인 이메일 미리보기",
  },
  contact: {
    "zh-Hant": "聯絡 Savvy",
    "zh-Hans": "联系 Savvy",
    en: "Contact Savvy",
    ja: "Savvy に問い合わせる",
    ko: "Savvy 문의하기",
  },
} as const;

export type TestListProps = {
  city?: string;
  guideSlug?: string;
  lang?: SiteLang;
};

export default function TestList({ city, guideSlug, lang }: TestListProps = {}) {
  const { lang: siteLang } = useSiteLang();
  const activeLang: SiteLang = lang ?? siteLang;
  const appCta = getAppCtaCopy(activeLang);
  const tfOpen = appCta.testflightDirectEnabled;
  const id = useId();
  const titleId = `${id}-test-list-title`;
  const aboutId = `${id}-test-list-about`;
  const emailId = `${id}-test-list-email`;
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState("");
  const busy = state === "submitting";
  const message =
    state === "confirmed" && !tfOpen ? feedback.confirmedWaitlist : feedback[state];
  const showDirectDownload = state === "confirmed" || state === "preview";
  const launchLabel = tfOpen ? pickLang(UI_COPY.launch, activeLang) : appCta.testflightLabel;
  const storeLinkLabel =
    APP_RELEASE_STATE === "prelaunch"
      ? pickLang(UI_COPY.preOrder, activeLang)
      : `${appCta.storePrimaryLabel} ↗`;
  const badgeLabel =
    APP_RELEASE_STATE === "live"
      ? "Savvy · iOS"
      : tfOpen
        ? "TestFlight · Pre-Order"
        : "iOS · Pre-Order";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "");
    const payload: Record<string, string> = { email };
    if (city) payload.city = city;
    if (guideSlug) payload.guideSlug = guideSlug;
    const resolvedLang = lang ?? (siteLang !== "zh-Hant" ? siteLang : undefined);
    if (resolvedLang) payload.lang = resolvedLang;
    setState("submitting");
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30_000),
      });
      const result = await response.json();
      const status =
        typeof result.state === "string" && Object.hasOwn(feedback, result.state)
          ? result.state
          : "unavailable";
      setState(status);
      if (["confirmed", "preview"].includes(status)) form.reset();
    } catch {
      setState("unavailable");
    }
  }

  return (
    <>
      <button
        className="test-list-launch"
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {launchLabel}
      </button>
      <dialog ref={dialog} className="test-list-dialog" aria-labelledby={titleId}>
        <div className="test-list-brand">
          <img src="/assets/icon.png" width={36} height={36} alt="" className="test-list-icon" />
          <span className="test-list-brand-name">Savvy</span>
          <span className="test-list-badge">{badgeLabel}</span>
        </div>
        <h2 id={titleId}>{launchLabel}</h2>
        <p id={aboutId} className="test-list-subcopy">
          {pickLang(tfOpen ? UI_COPY.subcopy : UI_COPY.subcopyWaitlist, activeLang)}{" "}
          {appCta.storeSubnote}{" "}
          <a href={hrefWithLang("/privacy", activeLang)}>{pickLang(UI_COPY.privacy, activeLang)}</a>
        </p>
        <form method="post" action="/api/test-list" onSubmit={submit} aria-labelledby={titleId}>
          <label htmlFor={emailId}>Email</label>
          <input
            id={emailId}
            name="email"
            type="email"
            inputMode="email"
            enterKeyHint="send"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="you@example.com"
            maxLength={254}
            required
            readOnly={busy}
            aria-describedby={aboutId}
            aria-invalid={state === "invalid" || undefined}
            onInput={() => {
              if (!busy && state) setState("");
            }}
          />
          <div className="test-list-actions">
            <button type="button" className="test-list-close" onClick={() => dialog.current?.close()}>
              {pickLang(UI_COPY.close, activeLang)}
            </button>
            <button
              className="test-list-launch test-list-submit"
              type="submit"
              disabled={busy || ["confirmed", "confirmation_unknown"].includes(state)}
            >
              {launchLabel}
            </button>
          </div>
        </form>
        <div className="test-list-feedback" role="status">
          {message && (
            <p className="test-list-status-text">{pickLang(message, activeLang)}</p>
          )}
          {showDirectDownload && (
            <>
              {tfOpen && (
                <a
                  className="test-list-download"
                  href={TESTFLIGHT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {pickLang(UI_COPY.download, activeLang)}
                </a>
              )}
              <a
                className="test-list-aux-link"
                href={APP_STORE_URL}
                data-swap="appstore-url"
                target="_blank"
                rel="noopener noreferrer"
              >
                {storeLinkLabel}
              </a>
            </>
          )}
          {state === "preview" && (
            <a className="test-list-aux-link" href="/api/test-list?preview=email">
              {pickLang(UI_COPY.previewEmail, activeLang)}
            </a>
          )}
          {state === "confirmation_unknown" && (
            <a className="test-list-aux-link" href={hrefWithLang("/contact", activeLang)}>
              {pickLang(UI_COPY.contact, activeLang)}
            </a>
          )}
        </div>
      </dialog>
    </>
  );
}
