import { APP_STORE_URL, getAppCtaCopy, APP_RELEASE_STATE } from "../../lib/release-state.mjs";

export default function SaveMapCta({
  hint,
  intent,
  ideaId,
}: {
  hint?: string;
  intent?: string;
  ideaId?: string;
}) {
  const copy = getAppCtaCopy("zh-Hant");
  return (
    <div className="guide-action">
      {hint && <small>{hint}</small>}
      <a
        className="guide-button"
        href={APP_STORE_URL}
        data-swap="appstore-url"
        data-cta-label="save_map"
        data-idea-id={ideaId}
        target="_blank"
        rel="noopener noreferrer"
      >
        <svg aria-hidden="true" width="18" height="20" viewBox="0 0 18 20" fill="none">
          <path d="M3 18V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15l-6-4-6 4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        {intent ? `${APP_RELEASE_STATE === "live" ? "下載" : copy.navbarLabel} Savvy，${intent}` : copy.storePrimaryLabel}
      </a>
    </div>
  );
}
