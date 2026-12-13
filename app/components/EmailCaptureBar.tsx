"use client";

import { useId, useState, type FormEvent } from "react";
import { APP_STORE_URL, TESTFLIGHT_URL, pickLang, type SiteLang } from "../site";
import { useSiteLang } from "../SiteChrome";
import "./email-capture-bar.css";

type LangMap = Record<SiteLang, string>;

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

const BAR_COPY = {
  lead: {
    "zh-Hant": "非 iOS 或晚點再裝？留 Email 領這篇實拍地圖＋每週五《台北無業配新店雷達》",
    "zh-Hans": "非 iOS 或稍后再装？留 Email 领这篇实拍地图＋每周五《台北无广新店雷达》",
    en: "Not on iOS or installing later? Drop your email for this photo map + Friday’s ad-free Taipei spots radar.",
    ja: "iOS以外・あとで導入？メール登録でこの記事の実写マップ＋毎週金曜の台北・広告なし新店レーダーをお届け。",
    ko: "iOS가 아니거나 나중에 설치하시나요? 이메일을 남기면 이 글의 실사 지도 + 매주 금요일 타이베이 무광고 신상 맛집 레이더를 보내드려요.",
  },
  submit: {
    "zh-Hant": "免費領取",
    "zh-Hans": "免费领取",
    en: "Send map",
    ja: "無料で受け取る",
    ko: "무료 받기",
  },
  submitting: {
    "zh-Hant": "送出中…",
    "zh-Hans": "发送中…",
    en: "Sending…",
    ja: "送信中…",
    ko: "보내는 중…",
  },
  emailLabel: {
    "zh-Hant": "Email 信箱",
    "zh-Hans": "Email 邮箱",
    en: "Email address",
    ja: "メールアドレス",
    ko: "이메일 주소",
  },
  testflightCta: {
    "zh-Hant": "立即試用 TestFlight →",
    "zh-Hans": "立即试用 TestFlight →",
    en: "Try on TestFlight →",
    ja: "TestFlight で試す →",
    ko: "TestFlight 체험 →",
  },
  appStoreCta: {
    "zh-Hant": "App Store 免費預購 ↗",
    "zh-Hans": "App Store 免费预订 ↗",
    en: "App Store Pre-Order ↗",
    ja: "App Store で予約 ↗",
    ko: "App Store 사전 예약 ↗",
  },
} as const;

const FEEDBACK: Record<string, LangMap> = {
  submitting: {
    "zh-Hant": "正在登記並寄出這頁地圖連結與邀請信…",
    "zh-Hans": "正在登记并发送本页地图链接与邀请邮件…",
    en: "Sending this page’s map link & invite…",
    ja: "このページのマップリンクと招待メールを送信しています…",
    ko: "이 페이지의 지도 링크와 초대 메일을 보내는 중…",
  },
  confirmed: {
    "zh-Hant": "已登記成功！這頁地圖連結與 iOS 試用邀請已寄出，請查看信箱。",
    "zh-Hans": "登记成功！本页地图链接与 iOS 试用邀请已发送，请查收邮箱。",
    en: "You’re in! Check your inbox for this page’s map link and your Savvy iOS invite.",
    ja: "登録完了しました！このページのマップリンクと iOS 招待メールをご確認ください。",
    ko: "등록되었습니다! 이메일함에서 이 페이지의 지도 링크와 iOS 초대장을 확인해 주세요.",
  },
  preview: {
    "zh-Hant": "已完成本機測試（未實際寄信）。",
    "zh-Hans": "已完成本地测试（未实际发信）。",
    en: "Local preview complete (no email sent).",
    ja: "ローカルテスト完了（メールは送信されていません）。",
    ko: "로컬 테스트 완료 (이메일은 발송되지 않았습니다).",
  },
  confirmation_pending: {
    "zh-Hant": "已收到登記，寄信確認中，稍後若未收到可再試一次。",
    "zh-Hans": "已收到登记，发信确认中，如未收到可稍后重试。",
    en: "Received! Email delivery is queued — try again shortly if needed.",
    ja: "登録を受け付けました。送信確認中ですので、届かない場合は少し後に再試行してください。",
    ko: "신청이 접수되었습니다. 발송 확인 중이니 잠시 후 다시 시도해 주세요.",
  },
  confirmation_unknown: {
    "zh-Hant": "已收到登記，若未收到信件歡迎聯繫 Savvy。",
    "zh-Hans": "已收到登记，如未收到邮件欢迎联系 Savvy。",
    en: "Received! Reach out to Savvy if no email arrives.",
    ja: "登録を受け付けました。届かない場合は Savvy までご連絡ください。",
    ko: "신청이 접수되었습니다. 메일이 오지 않으면 Savvy로 문의해 주세요.",
  },
  invalid: {
    "zh-Hant": "請輸入正確的 Email 格式後再送出。",
    "zh-Hans": "请输入正确的 Email 格式后再提交。",
    en: "Please check your email address and try again.",
    ja: "メールアドレスの形式をご確認のうえ再度お試しください。",
    ko: "이메일 형식을 확인한 뒤 다시 시도해 주세요.",
  },
  slow_down: {
    "zh-Hant": "送出次數過多，請稍候一分鐘再試。",
    "zh-Hans": "提交次数过多，请稍候一分钟再试。",
    en: "Too many attempts. Please wait a minute and try again.",
    ja: "送信回数が多すぎます。1分ほど待ってから再度お試しください。",
    ko: "요청이 너무 많습니다. 1분 후 다시 시도해 주세요.",
  },
  unavailable: {
    "zh-Hant": "暫時無法完成登記，請稍後再試。",
    "zh-Hans": "暂时无法完成登记，请稍后再试。",
    en: "Temporarily unavailable. Please try again later.",
    ja: "現在登録を完了できませんでした。しばらくしてから再度お試しください。",
    ko: "지금은 등록을 완료할 수 없습니다. 잠시 후 다시 시도해 주세요.",
  },
};

export type EmailCaptureBarProps = {
  source: string;
  guideSlug?: string;
  city?: string;
  pagePath?: string;
  lang?: SiteLang;
};

export default function EmailCaptureBar({
  source,
  guideSlug,
  city,
  pagePath,
  lang,
}: EmailCaptureBarProps) {
  const { lang: siteLang } = useSiteLang();
  const activeLang: SiteLang = lang ?? siteLang;
  const id = useId();
  const inputId = `${id}-ecb-email`;
  const leadId = `${id}-ecb-lead`;
  const [state, setState] = useState("");
  const busy = state === "submitting";
  const done = state === "confirmed" || state === "preview";
  const feedbackMessage = FEEDBACK[state];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const website = String(formData.get("website") ?? "").trim();

    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      setState("invalid");
      return;
    }

    const payload: Record<string, string> = { email, source };
    if (city) payload.city = city;
    if (guideSlug) payload.guideSlug = guideSlug;
    const resolvedPagePath =
      pagePath ?? (typeof window !== "undefined" ? window.location.pathname : undefined);
    if (resolvedPagePath) payload.pagePath = resolvedPagePath;
    if (website) payload.website = website;
    payload.lang = activeLang;

    setState("submitting");
    try {
      const response = await fetch("/api/test-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30_000),
      });
      const result = (await response.json().catch(() => ({}))) as { state?: unknown };
      const nextState =
        typeof result.state === "string" && Object.hasOwn(FEEDBACK, result.state)
          ? result.state
          : "unavailable";
      setState(nextState);
      if (nextState === "confirmed" || nextState === "preview") {
        form.reset();
      }
    } catch {
      setState("unavailable");
    }
  }

  return (
    <section
      className="ecb-bar"
      aria-labelledby={leadId}
      data-crm-source={source}
    >
      <div className="ecb-row">
        <p className="ecb-lead" id={leadId}>
          {pickLang(BAR_COPY.lead, activeLang)}
        </p>
        <form
          className="ecb-form"
          method="post"
          action="/api/test-list"
          onSubmit={handleSubmit}
          noValidate
          aria-busy={busy || undefined}
        >
          <label className="ecb-sr-only" htmlFor={inputId}>
            {pickLang(BAR_COPY.emailLabel, activeLang)}
          </label>
          <input
            className="ecb-hp"
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
          />
          <input
            className="ecb-input"
            id={inputId}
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
            aria-invalid={state === "invalid" || undefined}
            onInput={() => {
              if (!busy && state) setState("");
            }}
          />
          <button
            className="ecb-submit"
            type="submit"
            disabled={busy || done}
          >
            {busy
              ? pickLang(BAR_COPY.submitting, activeLang)
              : pickLang(BAR_COPY.submit, activeLang)}
          </button>
        </form>
      </div>
      {feedbackMessage && (
        <div
          className={`ecb-status${state === "invalid" || state === "slow_down" || state === "unavailable" ? " ecb-status--error" : ""}`}
          role="status"
          aria-live="polite"
        >
          <p className="ecb-status-text">{pickLang(feedbackMessage, activeLang)}</p>
          {done && (
            <div className="ecb-status-links">
              <a
                className="ecb-link"
                href={TESTFLIGHT_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {pickLang(BAR_COPY.testflightCta, activeLang)}
              </a>
              <a
                className="ecb-link"
                href={APP_STORE_URL}
                data-swap="appstore-url"
                target="_blank"
                rel="noopener noreferrer"
              >
                {pickLang(BAR_COPY.appStoreCta, activeLang)}
              </a>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
