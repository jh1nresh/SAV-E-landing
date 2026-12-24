import { APP_STORE_URL, getAppCtaCopy } from "../../lib/release-state.mjs";

export default function SaveMapCta({ hint }: { hint: string }) {
  const copy = getAppCtaCopy("zh-Hant");
  return (
    <div className="guide-action">
      <small>{hint}</small>
      <a
        className="guide-button"
        href={APP_STORE_URL}
        data-swap="appstore-url"
        data-cta-label="save_map"
        target="_blank"
        rel="noopener noreferrer"
      >
        {copy.storePrimaryLabel} ↗
      </a>
    </div>
  );
}
