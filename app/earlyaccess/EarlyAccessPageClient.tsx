"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import mountSavvyPoster from "../../public/landing/app.js";
import { DocumentTitleSync, useSiteLang } from "../SiteChrome";
import { hrefWithLang, pickLang, type SiteLang } from "../site";
import { useTestListSignup } from "../landing/useTestListSignup";
import { WAITLIST } from "./copy";

export function EarlyAccessPageClient({ initialLang }: { initialLang: SiteLang }) {
  const { lang: selected, hydrated, setLang } = useSiteLang();
  const lang = hydrated ? selected : initialLang;
  const copy = WAITLIST[lang];
  const dialog = useRef<HTMLDialogElement>(null);
  const { state, busy, message, showDirectDownload: complete, handleSubmit, clearFeedbackOnInput } =
    useTestListSignup(lang, "earlyaccess");

  const onLanguageChange = useEffectEvent((next: string) => setLang(next === "en" ? "en" : "zh-Hant"));
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    mountSavvyPoster({ signal, language: initialLang === "en" ? "en" : "zh", onLanguageChange });
    document.querySelectorAll("[data-waitlist]").forEach(button => {
      button.addEventListener("click", () => {
        dialog.current?.showModal();
        dialog.current?.querySelector("input")?.focus();
      }, { signal });
    });
    return () => controller.abort();
  }, [initialLang]);

  useEffect(() => {
    document.querySelectorAll("[data-waitlist]").forEach(button => { button.textContent = copy.entry; });
  }, [copy.entry]);

  return (
    <>
      <DocumentTitleSync zh={WAITLIST["zh-Hant"].title} zhHans={WAITLIST["zh-Hans"].title}
        en={WAITLIST.en.title} ja={WAITLIST.ja.title} ko={WAITLIST.ko.title} />
      <dialog ref={dialog} id="early-access" className="savvy-dialog" aria-labelledby="ea-title">
        <div className="dialog-head">
          <h2 id="ea-title">{copy.title}</h2>
          <button type="button" className="dialog-close" data-close-modal>{copy.close}</button>
        </div>
        <div className="dialog-body">
          {!complete && (
            <>
              <p className="dialog-lead" id="ea-lead">{copy.lead}</p>
              <form method="post" action="/api/test-list" onSubmit={handleSubmit}
                className="ea-form" aria-label={copy.join}>
                <label htmlFor="ea-email">Email</label>
                <input id="ea-email" type="email" name="email" placeholder="you@example.com"
                  inputMode="email" enterKeyHint="send" autoComplete="email" autoCapitalize="none"
                  autoCorrect="off" spellCheck={false} maxLength={254} required readOnly={busy}
                  aria-describedby="ea-lead ea-status" aria-invalid={state === "invalid" || undefined}
                  onInput={clearFeedbackOnInput} />
                <button className="cover-cta cover-cta--primary" type="submit"
                  disabled={!hydrated || busy || state === "confirmation_unknown"}>
                  {busy ? copy.joining : copy.join}
                </button>
              </form>
            </>
          )}
          <div role="status" id="ea-status">
            {state === "confirmed" ? copy.joined : !busy && message && pickLang(message, lang)}
            {state === "confirmation_unknown" && (
              <> <a href={hrefWithLang("/contact", lang)}>{copy.contact}</a></>
            )}
          </div>
          <div className="dialog-foot-links">
            <a href={hrefWithLang("/privacy", lang)}>{copy.privacy}</a>
          </div>
        </div>
      </dialog>
    </>
  );
}
