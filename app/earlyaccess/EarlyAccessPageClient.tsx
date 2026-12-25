"use client";

import { useEffect, useRef, useState } from "react";
import { BilingualText, DocumentTitleSync, LanguageSelector, useSiteLang } from "../SiteChrome";
import { APP_STORE_URL, TESTFLIGHT_URL, getAppCtaCopy, hrefWithLang, pickLang, type SiteLang } from "../site";
import { useTestListSignup } from "../landing/useTestListSignup";
import { WAITLIST } from "./copy";

function Postmark() {
  return (
    <svg className="ea-stamp" viewBox="0 0 132 100" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="50" cy="50" r="46" />
      <circle cx="50" cy="50" r="42" strokeWidth="1" />
      <circle cx="50" cy="50" r="28" />
      <path id="ea-ring" d="M16 50a34 34 0 1 1 68 0a34 34 0 1 1-68 0" stroke="none" />
      <text stroke="none" fill="currentColor" dy="4" fontSize="11" fontWeight="800" letterSpacing="2">
        <textPath href="#ea-ring" textLength="213">EARLY ACCESS · EARLY ACCESS · </textPath>
      </text>
      <path d="M50 68S37 55 37 45a13 13 0 1 1 26 0c0 10-13 23-13 23Z" fill="currentColor" />
      <circle cx="50" cy="45" r="5" fill="var(--paper)" stroke="none" />
      {[40, 48, 56, 64].map(y => <path key={y} d={`M88 ${y}q10 -6 20 0t20 0`} />)}
    </svg>
  );
}

export function EarlyAccessPageClient({ initialLang }: { initialLang: SiteLang }) {
  const { lang: selected, hydrated } = useSiteLang();
  const lang = hydrated ? selected : initialLang;
  const copy = WAITLIST[lang];
  const cta = getAppCtaCopy(lang);
  const { state, busy, message, showDirectDownload, handleSubmit, clearFeedbackOnInput } =
    useTestListSignup(lang, "earlyaccess");
  const [scene, setScene] = useState(0);
  const story = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const last = copy.scenes.length - 1;

  // Keep the form mounted throughout the five posters, including while editing.
  useEffect(() => {
    const root = story.current!;
    const frame = stage.current!;
    function sync() {
      const distance = Math.max(1, root.offsetHeight - frame.offsetHeight);
      const progress = Math.min(1, Math.max(0, -root.getBoundingClientRect().top / distance));
      const index = Math.round(progress * last);
      setScene(index);
      frame.style.setProperty("--pan", String(Math.sin(progress * last * Math.PI) / 2));
    }
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(frame);
    observer.observe(root);
    return () => {
      window.removeEventListener("scroll", sync);
      observer.disconnect();
    };
  }, [last]);

  function jump(index: number) {
    const root = story.current!;
    const distance = root.offsetHeight - stage.current!.offsetHeight;
    window.scrollTo({ top: root.offsetTop + distance * index / last, behavior: "instant" });
  }

  return (
    <main className="sl-ea-page" id="main-content" ref={story} lang={lang}>
      <DocumentTitleSync zh={WAITLIST["zh-Hant"].title} zhHans={WAITLIST["zh-Hans"].title}
        en={WAITLIST.en.title} ja={WAITLIST.ja.title} ko={WAITLIST.ko.title} />
      <div className="ea-stage" ref={stage} data-scene={scene + 1}>
        <div className="ea-art" aria-hidden="true">
          {copy.scenes.map((_, index) => (
            <div key={index} className={`ea-view ea-view-${index + 1}`} data-active={scene === index}>
              {Math.abs(index - scene) <= 1 && ["scene", "mid", "near"].map(layer => (
                <img key={layer} className={`ea-${layer}`} alt="" decoding="async"
                  fetchPriority={index === scene ? "high" : "low"}
                  src={`/landing/assets/layers/s${index + 1}-${layer}-3840.webp`} />
              ))}
            </div>
          ))}
        </div>
        <div className="ea-tools"><LanguageSelector /></div>
        <section id="early-access" className="ea-content" aria-labelledby="sl-ea-title">
          <div className="ea-brand">
            <img src="/assets/savvy-wordmark.webp" width="356" height="120" alt="Savvy" />
            <Postmark />
          </div>
          <h1 className="sl-ea-title" id="sl-ea-title">{copy.scenes[scene]}</h1>
          <p className="ea-lead" id="ea-lead">{copy.lead}</p>
          {!showDirectDownload && (
            <form method="post" action="/api/test-list" onSubmit={handleSubmit}
              className="ea-form" aria-label={copy.join}>
              <label className="ea-field">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="3" /><path d="m3 6 9 7 9-7"/>
                </svg>
                <input type="email" name="email" aria-label="Email" placeholder="you@example.com"
                  inputMode="email" enterKeyHint="send" autoComplete="email" autoCapitalize="none"
                  autoCorrect="off" spellCheck={false} maxLength={254} required readOnly={busy}
                  aria-describedby="ea-lead ea-status" aria-invalid={state === "invalid" || undefined}
                  onInput={clearFeedbackOnInput} />
              </label>
              <button type="submit" disabled={!hydrated || busy || state === "confirmation_unknown"}>
                {busy ? copy.joining : copy.join}
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M2 10h15m-6-6 6 6-6 6" />
                </svg>
              </button>
            </form>
          )}
          <div className="ea-feedback" role="status" id="ea-status">
            {state === "confirmed" ? copy.joined : !busy && message && pickLang(message, lang)}
            {state === "confirmation_unknown" && (
              <div className="ea-links">
                <a href={hrefWithLang("/contact", lang)}>
                  <BilingualText zh="聯絡 Savvy" zhHans="联系 Savvy" en="Contact Savvy"
                    ja="Savvy に問い合わせる" ko="Savvy 문의하기" />
                </a>
              </div>
            )}
            {showDirectDownload && (
              <div className="ea-links">
                {cta.testflightDirectEnabled && (
                  <a href={TESTFLIGHT_URL} data-swap="testflight-url" data-cta-surface="earlyaccess_confirmed"
                    target="_blank" rel="noopener noreferrer">{cta.testflightLabel} ↗</a>
                )}
                <a href={APP_STORE_URL} data-swap="appstore-url" data-cta-surface="earlyaccess_confirmed"
                  target="_blank" rel="noopener noreferrer">{cta.storePrimaryLabel} ↗</a>
              </div>
            )}
          </div>
          <div className="ea-links">
            <a className="sl-ea-back" href={hrefWithLang("/app", lang)}>{copy.about}</a>
            <span aria-hidden="true">·</span>
            <a href={hrefWithLang("/privacy", lang)}>{copy.privacy}</a>
          </div>
        </section>
        <nav className="ea-steps" aria-label={copy.cue}>
          {copy.scenes.map((name, index) => (
            <button key={index} type="button" aria-label={`${index + 1}. ${name}`}
              aria-current={scene === index ? "step" : undefined} onClick={() => jump(index)}>
              {scene === index ? `0${index + 1}` : <span />}
            </button>
          ))}
        </nav>
      </div>
    </main>
  );
}
