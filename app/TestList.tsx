"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { TESTFLIGHT_URL } from "./site";
import "./test-list.css";

const feedback: Record<string, [string, string]> = {
  submitting: ["正在寄出邀請連結…", "Sending your invite…"],
  confirmed: [
    "已寄出 iOS TestFlight 試用邀請信，你也可以直接點下方連結下載。",
    "Your iOS TestFlight invite email is on the way. You can also download directly below.",
  ],
  confirmation_pending: [
    "已收到報名。暫時無法確認寄信結果，你可以稍後重試。",
    "We received your signup. We couldn’t confirm the email status. You can try again later.",
  ],
  confirmation_unknown: [
    "已收到報名。如果沒收到邀請信，請聯絡 Savvy。",
    "We received your signup. Contact Savvy if you didn’t receive an invite email.",
  ],
  preview: [
    "已完成本機測試，沒有寄出 Email。",
    "Local test complete. No email was sent.",
  ],
  invalid: ["請確認 Email 格式後再送出。", "Check your email address and try again."],
  slow_down: ["提交次數過多，請稍候一分鐘再試。", "Too many attempts. Please try again in a minute."],
  unavailable: ["暫時無法完成報名，請稍後再試。", "We couldn’t complete the signup. Please try again later."],
};

export type TestListProps = {
  city?: string;
  guideSlug?: string;
  lang?: "zh-Hant" | "en";
  inline?: boolean;
};

function Copy({
  zh,
  en,
  locale,
}: {
  zh: string;
  en: string;
  locale?: "zh-Hant" | "en";
}) {
  if (locale === "en") return <span lang="en">{en}</span>;
  return (
    <>
      <span className="zh" lang="zh-Hant">{zh}</span>
      <span className="en" lang="en">{en}</span>
    </>
  );
}

export default function TestList({ city, guideSlug, lang, inline = false }: TestListProps = {}) {
  const id = useId();
  const titleId = `${id}-test-list-title`;
  const aboutId = `${id}-test-list-about`;
  const emailId = `${id}-test-list-email`;
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState("");
  const busy = state === "submitting";
  const message = feedback[state];
  const showDirectDownload = state === "confirmed" || state === "preview";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "");
    const payload: Record<string, string> = { email };
    if (city) payload.city = city;
    if (guideSlug) payload.guideSlug = guideSlug;
    const resolvedLang =
      lang ??
      (typeof document !== "undefined" && document.documentElement.lang === "en"
        ? "en"
        : undefined);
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
      const status = typeof result.state === "string" && Object.hasOwn(feedback, result.state) ? result.state : "unavailable";
      setState(status);
      if (["confirmed", "preview"].includes(status)) form.reset();
    } catch {
      setState("unavailable");
    }
  }

  const cardContent = (
    <>
      <div className="test-list-brand">
        <img src="/assets/icon.png" width={36} height={36} alt="" className="test-list-icon" />
        <span className="test-list-brand-name">Savvy</span>
        <span className="test-list-badge">iOS BETA 1.0</span>
      </div>
      {inline ? (
        <h1 id={titleId}><Copy zh="加入 Savvy 測試" en="Get Savvy iOS Beta" locale={lang} /></h1>
      ) : (
        <h2 id={titleId}><Copy zh="加入 Savvy 測試" en="Get Savvy iOS Beta" locale={lang} /></h2>
      )}
      <p id={aboutId} className="test-list-subcopy">
        <Copy
          zh="留下 Email，立即取得 iOS TestFlight 試用邀請連結（免費 100 個地點・每日 10 次 AI）。"
          en="Enter your email to get the iOS TestFlight invite link right away (100 free places · 10 AI trips/day)."
          locale={lang}
        />{" "}
        <a href="/privacy"><Copy zh="隱私權政策" en="Privacy policy" locale={lang} /></a>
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
          onInput={() => { if (!busy && state) setState(""); }}
        />
        <div className="test-list-actions">
          {!inline && (
            <button type="button" className="test-list-close" onClick={() => dialog.current?.close()}>
              <Copy zh="關閉" en="Close" locale={lang} />
            </button>
          )}
          <button
            className="test-list-launch test-list-submit"
            type="submit"
            disabled={busy || ["confirmed", "confirmation_unknown"].includes(state)}
          >
            <Copy zh="加入 Savvy 測試" en="Get Savvy iOS Beta" locale={lang} />
          </button>
        </div>
      </form>
      <div className="test-list-feedback" role="status">
        {message && <p className="test-list-status-text"><Copy zh={message[0]} en={message[1]} locale={lang} /></p>}
        {showDirectDownload && (
          <a
            className="test-list-download"
            href={TESTFLIGHT_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Copy zh="立即開啟 TestFlight 下載 →" en="Open TestFlight Download →" locale={lang} />
          </a>
        )}
        {state === "preview" && (
          <a className="test-list-aux-link" href="/api/test-list?preview=email">
            <Copy zh="查看確認信" en="Preview the confirmation email" locale={lang} />
          </a>
        )}
        {state === "confirmation_unknown" && (
          <a className="test-list-aux-link" href="/contact">
            <Copy zh="聯絡 Savvy" en="Contact Savvy" locale={lang} />
          </a>
        )}
      </div>
    </>
  );

  if (inline) {
    return (
      <section className="test-list-card" aria-labelledby={titleId}>
        {cardContent}
      </section>
    );
  }

  return <>
    <button className="test-list-launch" type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      <Copy zh="加入 Savvy 測試" en="Get Savvy iOS Beta" locale={lang} />
    </button>
    <dialog ref={dialog} className="test-list-dialog" aria-labelledby={titleId}>
      {cardContent}
    </dialog>
  </>;
}
