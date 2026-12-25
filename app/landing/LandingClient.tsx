"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  APP_RELEASE_STATE,
  APP_STORE_URL,
  TESTFLIGHT_STATE,
  TESTFLIGHT_URL,
  contentHref,
  discoveryHref,
  getAppCtaCopy,
  hrefWithLang,
  pickLang,
  type SiteLang,
} from "../site";
import {
  BilingualText,
  DocumentTitleSync,
  useSiteLang,
} from "../SiteChrome";
import { SavvyAppQrSvg } from "./QrCodeSvg";
import { LinksToPinsConveyor } from "./LinksToPinsConveyor";
import {
  ARIA_TEXT,
  DEMO_CLUES,
  EDITORIAL_DESTINATIONS,
  FEEDBACK,
} from "./landing-data";
import "./landing.css";

/* ============================================================================
   Original Hero Brand & Platform Icons (Preserved Verbatim from origin/main)
   ============================================================================ */

function SavvyInlineBadge() {
  return (
    <span className="sk-inline-badge sk-inline-badge--accent" aria-hidden="true">
      <svg viewBox="0 0 1024 1024" width="20" height="20" fill="currentColor" focusable="false">
        <path d="M 403.25 219.5 L 790.75 219.5 L 790.75 389.5 L 493.25 389.5 L 493.25 597 L 403.25 597 A 170 170 0 0 1 233.25 427 L 233.25 389.5 A 170 170 0 0 1 403.25 219.5 Z" />
        <path d="M 620.75 804.5 L 233.25 804.5 L 233.25 634.5 L 530.75 634.5 L 530.75 427 L 620.75 427 A 170 170 0 0 1 790.75 597 L 790.75 634.5 A 170 170 0 0 1 620.75 804.5 Z" />
      </svg>
    </span>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3.5 8h9" />
      <path d="m8.75 4.25 3.75 3.75-3.75 3.75" />
    </svg>
  );
}

const SOCIAL_ICON_PATHS = {
  instagram:
    "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
  threads:
    "M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z",
  xiaohongshu:
    "M22.405 9.879c.002.016.01.02.07.019h.725a.797.797 0 0 0 .78-.972.794.794 0 0 0-.884-.618.795.795 0 0 0-.692.794c0 .101-.002.666.001.777zm-11.509 4.808c-.203.001-1.353.004-1.685.003a2.528 2.528 0 0 1-.766-.126.025.025 0 0 0-.03.014L7.7 16.127a.025.025 0 0 0 .01.032c.111.06.336.124.495.124.66.01 1.32.002 1.981 0 .01 0 .02-.006.023-.015l.712-1.545a.025.025 0 0 0-.024-.036zM.477 9.91c-.071 0-.076.002-.076.01a.834.834 0 0 0-.01.08c-.027.397-.038.495-.234 3.06-.012.24-.034.389-.135.607-.026.057-.033.042.003.112.046.092.681 1.523.787 1.74.008.015.011.02.017.02.008 0 .033-.026.047-.044.147-.187.268-.391.371-.606.306-.635.44-1.325.486-1.706.014-.11.021-.22.03-.33l.204-2.616.022-.293c.003-.029 0-.033-.03-.034zm7.203 3.757a1.427 1.427 0 0 1-.135-.607c-.004-.084-.031-.39-.235-3.06a.443.443 0 0 0-.01-.082c-.004-.011-.052-.008-.076-.008h-1.48c-.03.001-.034.005-.03.034l.021.293c.076.982.153 1.964.233 2.946.05.4.186 1.085.487 1.706.103.215.223.419.37.606.015.018.037.051.048.049.02-.003.742-1.642.804-1.765.036-.07.03-.055.003-.112zm3.861-.913h-.872a.126.126 0 0 1-.116-.178l1.178-2.625a.025.025 0 0 0-.023-.035l-1.318-.003a.148.148 0 0 1-.135-.21l.876-1.954a.025.025 0 0 0-.023-.035h-1.56c-.01 0-.02.006-.024.015l-.926 2.068c-.085.169-.314.634-.399.938a.534.534 0 0 0-.02.191.46.46 0 0 0 .23.378.981.981 0 0 0 .46.119h.59c.041 0-.688 1.482-.834 1.972a.53.53 0 0 0-.023.172.465.465 0 0 0 .23.398c.15.092.342.12.475.12l1.66-.001c.01 0 .02-.006.023-.015l.575-1.28a.025.025 0 0 0-.024-.035zm-6.93-4.937H3.1a.032.032 0 0 0-.034.033c0 1.048-.01 2.795-.01 6.829 0 .288-.269.262-.28.262h-.74c-.04.001-.044.004-.04.047.001.037.465 1.064.555 1.263.01.02.03.033.051.033.157.003.767.009.938-.014.153-.02.3-.06.438-.132.3-.156.49-.419.595-.765.052-.172.075-.353.075-.533.002-2.33 0-4.66-.007-6.991a.032.032 0 0 0-.032-.032zm11.784 6.896c0-.014-.01-.021-.024-.022h-1.465c-.048-.001-.049-.002-.05-.049v-4.66c0-.072-.005-.07.07-.07h.863c.08 0 .075.004.075-.074V8.393c0-.082.006-.076-.08-.076h-3.5c-.064 0-.075-.006-.075.073v1.445c0 .083-.006.077.08.077h.854c.075 0 .07-.004.07.07v4.624c0 .095.008.084-.085.084-.37 0-1.11-.002-1.304 0-.048.001-.06.03-.06.03l-.697 1.519s-.014.025-.008.036c.006.01.013.008.058.008 1.748.003 3.495.002 5.243.002.03-.001.034-.006.035-.033v-1.539zm4.177-3.43c0 .013-.007.023-.02.024-.346.006-.692.004-1.037.004-.014-.002-.022-.01-.022-.024-.005-.434-.007-.869-.01-1.303 0-.072-.006-.071.07-.07l.733-.003c.041 0 .081.002.12.015.093.025.16.107.165.204.006.431.002 1.153.001 1.153zm2.67.244a1.953 1.953 0 0 0-.883-.222h-.18c-.04-.001-.04-.003-.042-.04V10.21c0-.132-.007-.263-.025-.394a1.823 1.823 0 0 0-.153-.53 1.533 1.533 0 0 0-.677-.71 2.167 2.167 0 0 0-1-.258c-.153-.003-.567 0-.72 0-.07 0-.068.004-.068-.065V7.76c0-.031-.01-.041-.046-.039H17.93s-.016 0-.023.007c-.006.006-.008.012-.008.023v.546c-.008.036-.057.015-.082.022h-.95c-.022.002-.028.008-.03.032v1.481c0 .09-.004.082.082.082h.913c.082 0 .072.128.072.128V11.19s.003.117-.06.117h-1.482c-.068 0-.06.082-.06.082v1.445s-.01.068.064.068h1.457c.082 0 .076-.006.076.079v3.225c0 .088-.007.081.082.081h1.43c.09 0 .082.007.082-.08v-3.27c0-.029.006-.035.033-.035l2.323-.003c.098 0 .191.02.28.061a.46.46 0 0 1 .274.407c.008.395.003.79.003 1.185 0 .259-.107.367-.33.367h-1.218c-.023.002-.029.008-.028.033.184.437.374.871.57 1.303a.045.045 0 0 0 .04.026c.17.005.34.002.51.003.15-.002.517.004.666-.01a2.03 2.03 0 0 0 .408-.075c.59-.18.975-.698.976-1.313v-1.981c0-.128-.01-.254-.034-.38 0 .078-.029-.641-.724-.998z",
  tiktok:
    "M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z",
} as const;

function PlatformMark({ kind }: { kind: "instagram" | "rednote" | "threads" | "tiktok" | "web" }) {
  const xhsMaskId = `${useId().replace(/:/g, "")}-xhs`;

  if (kind === "instagram") {
    return (
      <svg
        className="sk-plat-icon"
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
      >
        <path d={SOCIAL_ICON_PATHS.instagram} />
      </svg>
    );
  }
  if (kind === "rednote") {
    return (
      <svg
        className="sk-plat-icon sk-plat-icon--badge"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <mask id={xhsMaskId}>
            <rect x="0" y="0" width="24" height="24" fill="#ffffff" />
            <g transform="translate(2.4 2.4) scale(0.8)">
              <path d={SOCIAL_ICON_PATHS.xiaohongshu} fill="#000000" />
            </g>
          </mask>
        </defs>
        <rect
          x="1"
          y="1"
          width="22"
          height="22"
          rx="5.5"
          fill="currentColor"
          mask={`url(#${xhsMaskId})`}
        />
      </svg>
    );
  }
  if (kind === "threads") {
    return (
      <svg
        className="sk-plat-icon"
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
      >
        <path d={SOCIAL_ICON_PATHS.threads} />
      </svg>
    );
  }
  if (kind === "tiktok") {
    return (
      <svg
        className="sk-plat-icon"
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
      >
        <path d={SOCIAL_ICON_PATHS.tiktok} />
      </svg>
    );
  }
  return (
    <svg
      className="sk-plat-icon"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3.6 9h16.8M3.6 15h16.8" />
      <path d="M12 3a13 13 0 0 0 0 18 13 13 0 0 0 0-18z" />
    </svg>
  );
}

function PlatformItemsList({
  duplicate = false,
  labelledBy,
}: {
  duplicate?: boolean;
  labelledBy?: string;
}) {
  return (
    <ul
      className={duplicate ? "sk-platform-logos sk-platform-logos--dup" : "sk-platform-logos"}
      aria-labelledby={duplicate ? undefined : labelledBy}
      aria-hidden={duplicate ? "true" : undefined}
    >
      <li className="sk-plat-item">
        <PlatformMark kind="instagram" />
        <span translate="no">Instagram</span>
      </li>
      <li className="sk-plat-item">
        <PlatformMark kind="rednote" />
        <span>
          <BilingualText zh="小紅書" zhHans="小红书" en="RedNote" ja="小紅書" ko="샤오홍슈" />
        </span>
      </li>
      <li className="sk-plat-item">
        <PlatformMark kind="threads" />
        <span translate="no">Threads</span>
      </li>
      <li className="sk-plat-item">
        <PlatformMark kind="tiktok" />
        <span translate="no">TikTok</span>
      </li>
      <li className="sk-plat-item">
        <PlatformMark kind="web" />
        <span>
          <BilingualText zh="網頁食記" zhHans="网页食记" en="Web Articles" ja="Web記事" ko="웹 아티클" />
        </span>
      </li>
    </ul>
  );
}

/* ============================================================================
   Quiet Monochrome Icons for Launch Chapters 2-5
   ============================================================================ */

function PlusIcon() {
  return (
    <svg
      className="sl-faq-plus"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M9 3.75v10.5M3.75 9h10.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg
      className="sg-arrow-upright"
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrivalStampSeal({
  code,
  lang,
  variant = "stamp",
}: {
  code: string;
  lang: SiteLang;
  variant?: "stamp" | "launch";
}) {
  const stampWord =
    variant === "launch"
      ? "SAVVY"
      : pickLang(
          {
            "zh-Hant": "我到了",
            "zh-Hans": "我到了",
            en: "ARRIVED",
            ja: "着いた",
            ko: "도착",
          },
          lang,
        );

  return (
    <svg
      className={variant === "launch" ? "sl-launch-seal" : "sl-arrival-seal"}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M50 4 C54 4 56 8 60 9 C64 10 68 7 71 10 C75 12 75 17 78 20 C81 23 86 22 88 26 C90 30 88 34 89 38 C91 42 96 44 96 48 C96 52 92 55 91 59 C90 63 93 67 90 71 C88 75 83 75 80 78 C77 81 78 86 74 88 C70 90 66 88 62 89 C58 91 56 96 52 96 C48 96 45 92 41 91 C37 90 33 93 29 90 C25 88 25 83 22 80 C19 77 14 78 12 74 C10 70 12 66 11 62 C9 58 4 56 4 52 C4 48 8 45 9 41 C10 37 7 33 10 29 C12 25 17 25 20 22 C23 19 22 14 26 12 C30 10 34 12 38 11 C42 9 46 4 50 4 Z"
        className={variant === "launch" ? "sl-launch-seal-bg" : "sl-arrival-seal-bg"}
        stroke="currentColor"
        strokeWidth="2.8"
      />
      <circle
        cx="50"
        cy="50"
        r="34"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="3 2.5"
      />
      <text
        x="50"
        y="46"
        textAnchor="middle"
        fill="currentColor"
        fontSize={variant === "launch" || lang === "en" ? "11.5" : "15"}
        fontWeight="700"
        letterSpacing="0.06em"
      >
        {stampWord}
      </text>
      <text
        x="50"
        y="65"
        textAnchor="middle"
        fill="currentColor"
        fontSize="11.5"
        fontWeight="600"
        letterSpacing="0.14em"
      >
        {code}
      </text>
    </svg>
  );
}

/* ============================================================================
   Shared Resend TestFlight Signup Hook (/api/test-list)
   ============================================================================ */

function useTestListSignup(lang: SiteLang, guideSlug?: string) {
  const [state, setState] = useState("");
  const busy = state === "submitting";
  const message = FEEDBACK[state];
  const showDirectDownload = state === "confirmed" || state === "preview";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "");
    const payload: Record<string, string> = { email };
    if (guideSlug) payload.guideSlug = guideSlug;
    if (lang !== "zh-Hant") payload.lang = lang;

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
        typeof result.state === "string" && Object.hasOwn(FEEDBACK, result.state)
          ? result.state
          : "unavailable";
      setState(status);
      if (status === "confirmed" || status === "preview") {
        form.reset();
      }
    } catch {
      setState("unavailable");
    }
  }

  function clearFeedbackOnInput() {
    if (!busy && state) setState("");
  }

  return { state, busy, message, showDirectDownload, handleSubmit, clearFeedbackOnInput };
}

/* ============================================================================
   Launch Finale Card on /app (Full-bleed Obsidian + App Store + TestFlight + QR)
   ============================================================================ */

function EarlyAccessFormCard({
  guideSlug,
  sectionId,
}: {
  guideSlug?: string;
  sectionId?: string;
}) {
  const { lang } = useSiteLang();
  const uid = useId();
  const headingId = `${uid}-ea-heading`;
  const descId = `${uid}-ea-desc`;
  const emailId = `${uid}-ea-email`;
  const { state, busy, message, showDirectDownload, handleSubmit, clearFeedbackOnInput } =
    useTestListSignup(lang, guideSlug);
  const cta = getAppCtaCopy(lang);
  const isLive = APP_RELEASE_STATE === "live";

  return (
    <div id={sectionId} className="sl-early-surface sl-early-surface--launch">
      <div className="sl-early-main">
        <div className="sl-early-top-row">
          <p className="sg-mono sl-early-meta">
            <BilingualText
              zh="Savvy for iOS · 免費存 50 處 · AI 免費 · 7 天 Pro 試用"
              zhHans="Savvy for iOS · 免费存 50 处 · AI 免费 · 7 天 Pro 试用"
              en="Savvy for iOS · 50 free places · AI free · 7-day Pro trial"
              ja="Savvy for iOS · 50か所無料 · AI解析無料 · Pro 7日間無料体験"
              ko="Savvy for iOS · 50곳 무료 · AI 무료 · Pro 7일 무료 체험"
            />
          </p>
          <ArrivalStampSeal code="iOS" lang={lang} variant="launch" />
        </div>

        <h2 id={headingId}>
          <BilingualText
            zh="把存過的每一間好店，變成你的城市地圖"
            zhHans="把存过的每一家好店，变成你的城市地图"
            en="Turn every saved spot into your city map"
            ja="保存したすべてのお店を、自分の都市マップへ"
            ko="저장한 모든 맛집을 나만의 도시 지도로"
          />
        </h2>

        <p id={descId} className="sl-early-lead">
          {isLive ? (
            <BilingualText
              zh="在 App Store 免費取得 Savvy，或留下 Email 接收每週無業配新店與產品更新。閱讀 "
              zhHans="在 App Store 免费获取 Savvy，或留下 Email 接收每周无广新店与产品更新。阅读 "
              en="Get Savvy free on the App Store, or leave your email for weekly ad-free food spots & updates. Read our "
              ja="App Store で Savvy を無料入手するか、メール登録で毎週のグルメと最新情報を受け取れます。"
              ko="App Store에서 Savvy를 무료로 받거나 이메일 등록으로 주간 맛집과 업데이트를 받아보세요. "
            />
          ) : cta.testflightDirectEnabled ? (
            <BilingualText
              zh="App Store 免費預購（上架自動下載），或留下 Email 接收正式上架通知與每週無業配新店。閱讀 "
              zhHans="App Store 免费预订（上架自动下载），或留下 Email 接收正式上线通知与每周无广新店。阅读 "
              en="Pre-order free on the App Store (auto-installs on launch), or leave your email for launch alerts & weekly ad-free spots. Read our "
              ja="App Store で無料予約するか、メール登録でリリース通知と最新グルメを受け取れます。"
              ko="App Store 무료 사전 예약 또는 이메일 등록으로 출시 알림과 주간 맛집 소식을 받아보세요. "
            />
          ) : (
            <BilingualText
              zh="留 Email 接收正式上架通知、候補名額與每週無業配新店清單。閱讀 "
              zhHans="留 Email 接收正式上线通知、候补名额与每周无广新店清单。閱讀 "
              en="Leave your email for launch alerts, waitlist updates, and weekly ad-free food spots. Read our "
              ja="メール登録でリリース通知・順番待ち案内・最新グルメを受け取れます。"
              ko="이메일을 남기시면 출시 알림과 대기자 안내, 주간 맛집 리스트를 보내드립니다. "
            />
          )}
          <a href={hrefWithLang("/privacy", lang)}>
            <BilingualText
              zh="隱私權政策"
              zhHans="隐私政策"
              en="Privacy policy"
              ja="プライバシーポリシー"
              ko="개인정보처리방침"
            />
          </a>
        </p>

        <div className="sl-early-cta-row">
          <a
            className="sl-btn-launch"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            data-cta-surface="app_finale"
            target="_blank"
            rel="noopener noreferrer"
          >
            {cta.storePrimaryLabel}
          </a>
        </div>

        <form
          method="post"
          action="/api/test-list"
          onSubmit={handleSubmit}
          className="sl-early-form"
          aria-labelledby={headingId}
        >
          <label htmlFor={emailId} className="sl-sr-only">
            Email
          </label>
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
            placeholder={pickLang(ARIA_TEXT.emailPlaceholder, lang)}
            maxLength={254}
            required
            readOnly={busy}
            aria-describedby={descId}
            aria-invalid={state === "invalid" || undefined}
            className="sl-early-input"
            onInput={clearFeedbackOnInput}
          />
          <button
            type="submit"
            className="sl-btn-launch-submit"
            disabled={busy || state === "confirmed" || state === "confirmation_unknown"}
          >
            {isLive ? (
              <BilingualText
                zh="接收每週新店與更新"
                zhHans="接收每周新店与更新"
                en="Email me weekly spots"
                ja="毎週のグルメを受け取る"
                ko="주간 맛집·업데이트 받기"
              />
            ) : cta.testflightDirectEnabled ? (
              <BilingualText
                zh="寄給我通知與連結"
                zhHans="发给我通知与链接"
                en="Email me launch alerts"
                ja="通知とリンクを受け取る"
                ko="출시 알림·링크 받기"
              />
            ) : (
              <BilingualText
                zh="加入候補與上架通知"
                zhHans="加入候补与上线通知"
                en="Join waitlist & alerts"
                ja="順番待ち・通知に登録"
                ko="대기자·출시 알림 신청"
              />
            )}
          </button>
        </form>

        <div className="sl-early-feedback" role="status" aria-live="polite">
          {message && <p className="sl-early-status">{pickLang(message, lang)}</p>}
          {showDirectDownload && cta.testflightDirectEnabled && (
            <a
              className="sl-inline-link"
              href={TESTFLIGHT_URL}
              data-swap="testflight-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {cta.testflightLabel} ↗
            </a>
          )}
          {state === "preview" && (
            <a className="sl-inline-link" href="/api/test-list?preview=email">
              <BilingualText
                zh="查看本機確認信預覽"
                zhHans="查看本地确认邮件预览"
                en="Preview the confirmation email"
                ja="確認メールをプレビュー"
                ko="확인 이메일 미리보기"
              />
            </a>
          )}
          {state === "confirmation_unknown" && (
            <a className="sl-inline-link" href={hrefWithLang("/contact", lang)}>
              <BilingualText
                zh="聯絡 Savvy"
                zhHans="联系 Savvy"
                en="Contact Savvy"
                ja="Savvy に問い合わせる"
                ko="Savvy 문의하기"
              />
            </a>
          )}
        </div>
      </div>

      <aside className="sl-qr-panel" aria-label="iPhone QR Code">
        <div className="sl-qr-frame">
          <SavvyAppQrSvg
            url={APP_STORE_URL}
            label={pickLang(ARIA_TEXT.qrAlt, lang)}
          />
        </div>
        <p className="sl-qr-title">
          <BilingualText
            zh="掃碼在 iPhone 打開"
            zhHans="扫码在 iPhone 打开"
            en="Scan to open on iPhone"
            ja="iPhone でスキャンして開く"
            ko="iPhone으로 스캔해 열기"
          />
        </p>
        <p className="sl-qr-sub">
          {isLive ? (
            <BilingualText
              zh="用相機掃描直達 App Store 商店頁"
              zhHans="用相机扫描直达 App Store 商店页"
              en="Point your iPhone camera to open Savvy"
              ja="カメラで読み取って App Store へ"
              ko="카메라로 스캔해 App Store로 이동"
            />
          ) : (
            <BilingualText
              zh="用相機掃描直達 App Store 預購頁"
              zhHans="用相机扫描直达 App Store 预订页"
              en="Point your iPhone camera to open Savvy"
              ja="カメラで読み取って App Store へ"
              ko="카메라로 스캔해 App Store로 이동"
            />
          )}
        </p>
      </aside>
    </div>
  );
}

/* ============================================================================
   Main Flagship Consumer Homepage (/)
   Preserved Original Hero (origin/main) + 4-Chapter Product Launch Flow
   ============================================================================ */

const LEGACY_WORKSPACE_HASH_RE =
  /^#(?:trips|new-trip|trip\/[^?\s]+|collection|atlas|journey)(?:\?.*)?$/i;

const LAUNCH_ACTS = [
  {
    id: "act-extract",
    num: "01",
    image: "/trips/assets/app/v9-saved-wall.webp",
    imageAlt: {
      "zh-Hant": "Savvy iOS 收藏照片牆實機畫面",
      "zh-Hans": "Savvy iOS 收藏照片墙实机画面",
      en: "Savvy iOS saved places photo wall screen",
      ja: "Savvy iOS 保存スポット写真ウォール画面",
      ko: "Savvy iOS 저장 장소 포토월 화면",
    },
    callout: {
      zh: "IG · Threads · 小紅書 → 正確分店",
      zhHans: "IG · Threads · 小红书 → 正确分店",
      en: "IG · Threads · RedNote → Verified branch",
      ja: "IG · Threads · 小紅書 → 正確な支店",
      ko: "IG · Threads · 샤오홍슈 → 정확한 지점",
    },
    title: {
      zh: "分享連結，自動鎖定正確分店",
      zhHans: "分享链接，自动锁定正确分店",
      en: "Share link → Verified branch",
      ja: "リンク共有で正確な支店を特定",
      ko: "링크 공유 → 정확한 지점 확인",
    },
    desc: {
      zh: "從 IG、小紅書或 Threads 一鍵分享進 Savvy，AI 自動擷取正確分店與原貼文摘要，免費版即可使用。",
      zhHans: "从 IG、小红书或 Threads 一键分享进 Savvy，AI 自动提取正确分店与原帖子摘要，免费版即可使用。",
      en: "Send any Instagram, RedNote, or Threads post via iOS Share Sheet. AI extracts the exact branch and post notes free.",
      ja: "IG・小紅書・Threads の投稿を iOS 共有から送るだけ。AI が正確な支店名と元投稿を無料で整理します。",
      ko: "IG·샤오홍슈·Threads 게시물을 iOS 공유로 보내면 AI가 정확한 지점과 원문 요약을 무료로 정리합니다.",
    },
  },
  {
    id: "act-map",
    num: "02",
    image: "/trips/assets/app/v9-map-pins.webp",
    imageAlt: {
      "zh-Hant": "Savvy iOS 圓形實景照片地圖實機畫面",
      "zh-Hans": "Savvy iOS 圆形实景照片地图实机画面",
      en: "Savvy iOS circular real-photo street map screen",
      ja: "Savvy iOS 丸型実写写真マップ画面",
      ko: "Savvy iOS 원형 실사 사진 지도 화면",
    },
    callout: {
      zh: "實景圓形圖釘 · 轉角一眼認出",
      zhHans: "实景圆形图钉 · 转角一眼认出",
      en: "Real-photo circular pins · Around the corner",
      ja: "丸型実写ピン · 街角でひと目で発見",
      ko: "원형 실사 사진 핀 · 골목에서 바로 발견",
    },
    title: {
      zh: "實景照片街道地圖",
      zhHans: "实景照片街道地图",
      en: "Real-photo street map",
      ja: "実写写真のストリートマップ",
      ko: "실사 사진 거리 지도",
    },
    desc: {
      zh: "不再面對一堆長得一樣的愛心圖釘或滿屏截圖。走在街區打開地圖，直接看實景門面與料理決定下一餐。",
      zhHans: "不再面对一堆长得一样的爱心图钉或满屏截图。走在街区打开地图，直接看实景门面与料理决定下一餐。",
      en: "Leave generic map hearts and screenshot folders behind. Spot your saved places instantly by real storefront and dish photos.",
      ja: "見分けがつかないピンやスクショ探しは終了。街を歩きながら実写写真ピンで次の立ち寄り先が決まります。",
      ko: "똑같은 기본 핀과 스크린샷 검색은 끝. 거리를 걷다 실제 매장과 음식 사진 핀으로 다음 식사를 고르세요.",
    },
  },
  {
    id: "act-routes",
    num: "03",
    image: "/trips/assets/app/v9-trip-planner.webp",
    imageAlt: {
      "zh-Hant": "Savvy iOS 1 到 3 天順路步行行程實機畫面",
      "zh-Hans": "Savvy iOS 1 到 3 天顺路步行行程实机画面",
      en: "Savvy iOS walkable 1 to 3 day route planner screen",
      ja: "Savvy iOS 1〜3日の徒歩順路ルート画面",
      ko: "Savvy iOS 1~3일 도보 순로 코스 화면",
    },
    callout: {
      zh: "台北 9 間收藏 · 順路 8.9 km",
      zhHans: "台北 9 家收藏 · 顺路 8.9 km",
      en: "9 saved stops · 8.9 km walkable loop",
      ja: "保存 9 スポット · 徒歩順路 8.9 km",
      ko: "저장 9곳 · 도보 동선 8.9 km",
    },
    title: {
      zh: "自動排好 1–3 天順路步行行程",
      zhHans: "自动排好 1–3 天顺路步行行程",
      en: "1–3 day walkable routes",
      ja: "1–3 日の歩ける順路ルート",
      ko: "1–3일 도보 순로 코스",
    },
    desc: {
      zh: "出發前自動依生活圈與步行距離排成 1 到 3 天動線，免開試算表，照著街區一路吃到底。",
      zhHans: "出发前自动依生活圈与步行距离排成 1 到 3 天动线，免开表格，照着街区一路吃到底。",
      en: "Automatically clusters nearby saves into walkable 1 to 3 day loops with stop-to-stop distances calculated for you.",
      ja: "出発前にエリアと徒歩距離から 1〜3 日の効率ルートを自動作成。スプレッドシートなしで街歩きが整います。",
      ko: "출발 전 동네와 도보 거리에 맞춰 1~3일 동선을 자동 정리해 엑셀 표 없이 바로 걸어 다닐 수 있습니다.",
    },
  },
] as const;

const PROOF_METRICS = [
  {
    value: "81",
    label: {
      zh: "涵蓋城市",
      zhHans: "覆盖城市",
      en: "Cities covered",
      ja: "対応都市",
      ko: "지원 도시",
    },
  },
  {
    value: "7,166",
    label: {
      zh: "實拍核對店家",
      zhHans: "实拍核对店铺",
      en: "Real-photo spots",
      ja: "実地確認スポット",
      ko: "실사 검증 맛집",
    },
  },
  {
    value: "117",
    label: {
      zh: "捷運出口站點",
      zhHans: "地铁出口站点",
      en: "Metro stations",
      ja: "駅グルメ収録数",
      ko: "지하철역 맛집 지도",
    },
  },
  {
    value: "200m",
    label: {
      zh: "附近收藏提醒",
      zhHans: "附近收藏提醒",
      en: "Nearby spot alerts",
      ja: "付近スポット通知",
      ko: "근처 저장 장소 알림",
    },
  },
] as const;

const LAUNCH_SPECS = [
  {
    value: "50",
    label: {
      zh: "免費收藏地點",
      zhHans: "免费收藏地点",
      en: "Free saved places",
      ja: "無料保存スポット",
      ko: "무료 저장 장소",
    },
    sub: {
      zh: "收藏與印章永久保留",
      zhHans: "收藏与印章永久保留",
      en: "Pins & stamps stay forever",
      ja: "保存データも印章も永続保持",
      ko: "저장 기록·스탬프 영구 보관",
    },
  },
  {
    value: "10/day",
    label: {
      zh: "每日免費 Savvy AI",
      zhHans: "每日免费 Savvy AI",
      en: "Daily free Savvy AI",
      ja: "毎日無料の Savvy AI",
      ko: "일 10회 무료 Savvy AI",
    },
    sub: {
      zh: "IG · Threads · 小紅書連結解析",
      zhHans: "IG · Threads · 小红书链接解析",
      en: "IG · Threads · RedNote extraction",
      ja: "IG・Threads・小紅書リンク解析",
      ko: "IG · Threads · 샤오홍슈 링크 분석",
    },
  },
  {
    value: "7-Day",
    label: {
      zh: "免費 Pro 試用",
      zhHans: "免费 Pro 试用",
      en: "Free Pro trial",
      ja: "Pro 7日間無料体験",
      ko: "7일 무료 Pro 체험",
    },
    sub: {
      zh: "無限收藏與 AI · $6.99/月或 $39.99/年",
      zhHans: "无限收藏与 AI · $6.99/月或 $39.99/年",
      en: "Unlimited places & AI · $6.99/mo or $39.99/yr",
      ja: "無制限保存＆AI · $6.99/月・$39.99/年",
      ko: "무제한 저장·AI · $6.99/월·$39.99/년",
    },
  },
  {
    value: "200m",
    label: {
      zh: "附近收藏提醒",
      zhHans: "附近收藏提醒",
      en: "Nearby spot alerts",
      ja: "付近スポット通知",
      ko: "근처 저장 장소 알림",
    },
    sub: {
      zh: "選配本機圍欄・背景座標絕不上傳",
      zhHans: "选配本机围栏 · 后台坐标绝不上传",
      en: "Opt-in on-device · 0 GPS uploads",
      ja: "任意オンデバイス・座標送信なし",
      ko: "선택형 기기 내 처리 · 좌표 미전송",
    },
  },
] as const;

export function LandingClient() {
  const { lang } = useSiteLang();
  const [activeActIdx, setActiveActIdx] = useState(0);
  const [activeClueIdx, setActiveClueIdx] = useState(0);
  const [stampedMap, setStampedMap] = useState<Record<string, boolean>>({});
  const [stampAnimKey, setStampAnimKey] = useState(0);
  const [showSpotCard, setShowSpotCard] = useState(false);

  const actTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const demoTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeAct = LAUNCH_ACTS[activeActIdx] ?? LAUNCH_ACTS[0];
  const activeClue = DEMO_CLUES[activeClueIdx];
  const isStamped = Boolean(stampedMap[activeClue.id]);
  const cta = getAppCtaCopy(lang);

  useEffect(() => {
    const redirectIfLegacyWorkspaceHash = () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get("screenshot") === "1") return;
      if (LEGACY_WORKSPACE_HASH_RE.test(window.location.hash)) {
        params.set("tab", "planner");
        window.location.replace(`/explore?${params.toString()}${window.location.hash}`);
      }
    };
    redirectIfLegacyWorkspaceHash();
    window.addEventListener("hashchange", redirectIfLegacyWorkspaceHash);
    return () => window.removeEventListener("hashchange", redirectIfLegacyWorkspaceHash);
  }, []);

  useEffect(() => {
    setShowSpotCard(false);
  }, [activeClueIdx]);

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
    length: number,
    onSelect: (next: number) => void,
    refs: React.RefObject<Array<HTMLButtonElement | null>>,
  ) {
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + length) % length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = length - 1;
    else return;

    event.preventDefault();
    onSelect(next);
    refs.current?.[next]?.focus();
  }

  function handleToggleStamp() {
    const id = activeClue.id;
    const next = !stampedMap[id];
    setStampedMap((prev) => ({ ...prev, [id]: next }));
    if (next) setStampAnimKey((k) => k + 1);
  }

  return (
    <main className="sl-page" id="main-content">
      <DocumentTitleSync
        zh="Savvy · 存了就忘的好店，直接釘上地圖"
        zhHans="Savvy · 存了就忘的好店，直接钉上地图"
        en="Savvy · Turn Forgotten Saves Into Your Food Map"
        ja="Savvy · 保存して忘れたお店を、すぐ地図ピンへ"
        ko="Savvy · 저장만 해둔 맛집을 바로 지도 핀으로"
      />

      {/* =====================================================================
          1. ORIGINAL HERO (Preserved Verbatim from origin/main):
             Turn Forgotten Saves Into [S] Your Food Map + Hourglass Conveyor
          ===================================================================== */}
      <section className="sk-hero" aria-labelledby="sk-hero-heading">
        <div className="sl-container sk-hero-head">
          <h1 id="sk-hero-heading" className="sk-hero-title">
            <span className="sk-hero-line">
              <BilingualText
                zh="存了就忘的好店"
                zhHans="存了就忘的好店"
                en="Turn Forgotten Saves"
                ja="保存して忘れたお店を"
                ko="저장만 해둔 맛집을"
              />
            </span>
            <span className="sk-hero-line sk-hero-line--accent">
              {lang !== "ja" && lang !== "ko" ? (
                <BilingualText zh="直接" zhHans="直接" en="Into" ja="" ko="" />
              ) : null}
              <SavvyInlineBadge />
              <span className="sk-hero-accent">
                <BilingualText
                  zh="釘上地圖"
                  zhHans="钉上地图"
                  en="Your Food Map"
                  ja="すぐ地図ピンへ"
                  ko="바로 지도 핀으로"
                />
              </span>
            </span>
          </h1>

          <p className="sk-hero-sub">
            <BilingualText
              zh="貼上 IG、小紅書連結，出門打開就能順路吃。"
              zhHans="粘贴 IG、小红书链接，出门打开就能顺路吃。"
              en="Paste IG, RedNote, or Threads links and walk straight to every spot."
              ja="IGや小紅書のリンクを貼るだけ。街歩き中にすぐ見つかります。"
              ko="IG·샤오홍슈 링크만 붙여넣고 외출할 때 바로 찾아가세요."
            />
          </p>

          <div className="sl-hero-actions">
            <a
              className="sk-btn-accent"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              data-cta-surface="app_hero"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{cta.storePrimaryLabel}</span>
              <span className="sk-btn-arrow" aria-hidden="true">
                <ArrowRightIcon />
              </span>
            </a>
            {cta.testflightDirectEnabled ? (
              <a
                className="sk-btn-earlyaccess"
                href={TESTFLIGHT_URL}
                data-swap="testflight-url"
                data-cta-surface="app_hero_testflight"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{cta.testflightLabel}</span>
                <span className="sk-btn-earlyaccess-arrow" aria-hidden="true">
                  <ArrowRightIcon />
                </span>
              </a>
            ) : TESTFLIGHT_STATE === "full" ? (
              <a
                className="sk-btn-earlyaccess"
                href={hrefWithLang("/earlyaccess", lang)}
                data-cta-surface="app_hero_testflight"
              >
                <span>{cta.testflightLabel}</span>
                <span className="sk-btn-earlyaccess-arrow" aria-hidden="true">
                  <ArrowRightIcon />
                </span>
              </a>
            ) : null}
            <a className="savvy-browse" href={discoveryHref(lang)}>
              <BilingualText zh="先逛美食地圖" zhHans="探索美食地图" en="Explore the map" ja="地図を見る" ko="지도 둘러보기" />
              <ArrowRightIcon />
            </a>
          </div>
          <p className="sg-mono sl-spec-sub" style={{ marginTop: "0.75rem" }}>
            {cta.storeSubnote}
          </p>
        </div>

        {/* Full-bleed Hourglass Links -> Map Pins Transformation Conveyor */}
        <div className="sk-conveyor-shell">
          <LinksToPinsConveyor lang={lang} />
        </div>

        {/* Clean Monochrome Platform Recognition Marquee */}
        <div className="sl-container sk-platform-strip">
          <p id="sk-platform-caption" className="sk-platform-caption">
            <BilingualText
              zh="支援你平常滑的平台"
              zhHans="支持你平常刷的平台"
              en="Works with the apps you already scroll"
              ja="普段使っているアプリに対応"
              ko="평소 쓰는 앱과 바로 연동"
            />
          </p>
          <div className="sk-platform-marquee">
            <div className="sk-platform-track">
              <div className="sk-platform-group">
                <PlatformItemsList labelledBy="sk-platform-caption" />
                <PlatformItemsList duplicate />
              </div>
              <div className="sk-platform-group sk-platform-group--clone" aria-hidden="true">
                <PlatformItemsList duplicate />
                <PlatformItemsList duplicate />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. FULL-BLEED OBSIDIAN #0A0A0A LAUNCH CINEMA STAGE
             Asymmetric 2-Col: 3 Interactive Launch Acts + Heroic Full-Scale iPhone
          ===================================================================== */}
      <section className="sl-cinema" aria-labelledby="sl-cinema-heading">
        <div className="sl-container sl-cinema-grid">
          <div className="sl-cinema-left">
            <header className="sl-cinema-head">
              <h2 id="sl-cinema-heading" className="sl-cinema-title">
                <BilingualText
                  zh="為真正走進店裡而設計"
                  zhHans="为真正走进店里而设计"
                  en="Built to get you through the door"
                  ja="保存で終わらせず、お店へ行くために"
                  ko="저장에서 끝나지 않고, 진짜 찾아가도록"
                />
              </h2>
              <p className="sl-cinema-lead">
                <BilingualText
                  zh="從分享連結、街頭實景照片地圖，到自動排好的 1–3 天散步路線。"
                  zhHans="从分享链接、街头实景照片地图，到自动排好的 1–3 天漫步路线。"
                  en="From Share Sheet extraction to real-photo street pins and walkable multi-day loops."
                  ja="リンク共有から実写ピン地図、1〜3日の歩ける順路まで、ひとつの体験に。"
                  ko="링크 공유부터 실사 사진 지도, 1~3일 도보 동선까지 한 흐름으로 완성됩니다."
                />
              </p>
            </header>

            <div
              className="sl-acts-list"
              role="tablist"
              aria-label={pickLang(ARIA_TEXT.craftTabs, lang)}
            >
              {LAUNCH_ACTS.map((act, index) => {
                const selected = index === activeActIdx;
                return (
                  <button
                    key={act.id}
                    ref={(el) => {
                      actTabRefs.current[index] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`launch-act-${act.id}`}
                    aria-selected={selected}
                    aria-controls="sl-cinema-screen"
                    tabIndex={selected ? 0 : -1}
                    className={selected ? "sl-act-item is-active" : "sl-act-item"}
                    onClick={() => setActiveActIdx(index)}
                    onKeyDown={(e) =>
                      handleTabKeyDown(e, index, LAUNCH_ACTS.length, setActiveActIdx, actTabRefs)
                    }
                  >
                    <span className="sl-act-head">
                      <span className="sg-mono sl-act-num">{act.num}</span>
                      <span className="sl-act-dot" aria-hidden="true" />
                      <span className="sl-act-title">
                        <BilingualText {...act.title} />
                      </span>
                    </span>
                    <span className="sl-act-desc">
                      <BilingualText {...act.desc} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sl-cinema-right" id="sl-cinema-screen" role="tabpanel" aria-labelledby={`launch-act-${activeAct.id}`}>
            <div className="sl-cinema-pedestal">
              <span className="sg-mono sl-cinema-callout">
                <span className="sl-cinema-callout-dot" aria-hidden="true" />
                <BilingualText {...activeAct.callout} />
              </span>
              <figure className="sl-cinema-phone">
                <img
                  key={activeAct.id}
                  src={activeAct.image}
                  width={640}
                  height={1391}
                  loading="lazy"
                  decoding="async"
                  alt={pickLang(activeAct.imageAlt, lang)}
                />
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. EDITORIAL POSTER: "SAVE THE SOURCE · STAMP ON ARRIVAL" SIGNATURE
          ===================================================================== */}
      <section className="sg-band sg-band--canvas" aria-labelledby="sg-stage-heading">
        <div className="sl-container">
          <header className="sg-section-head sg-section-head--split">
            <div>
              <h2 id="sg-stage-heading" className="sg-section-title">
                <BilingualText
                  zh="留住原貼文出處，抵達再蓋下郵票"
                  zhHans="留住原帖子出处，抵达再盖下邮票"
                  en="Save the source. Stamp on arrival."
                  ja="元投稿を残して保存、着いたら切手スタンプ"
                  ko="원문 출처는 그대로, 도착하면 스탬프로 기록"
                />
              </h2>
              <p className="sg-section-lead">
                <BilingualText
                  zh="切換實景範例：查看保留的原貼文與必點分店筆記，或按下「我到了」感受灰階收藏變成彩色郵票。"
                  zhHans="切换实景范例：查看保留的原帖子与必点分店笔记，或点击「我到了」感受灰阶收藏变成彩色邮票。"
                  en="Switch real-world spots to toggle the saved spot card, or tap Arrived to stamp a grayscale save into full color."
                  ja="実写サンプルを切り替えて保存カードを見比べたり、「着いた」スタンプを体験してみてください。"
                  ko="실사 예시를 전환해 저장된 장소 카드를 확인하거나 ‘도착했어요’ 스탬프를 직접 체험해 보세요."
                />
              </p>
            </div>

            <div
              className="sg-clue-tabs"
              role="tablist"
              aria-label={pickLang(ARIA_TEXT.demoTabs, lang)}
            >
              {DEMO_CLUES.map((clue, index) => {
                const selected = index === activeClueIdx;
                return (
                  <button
                    key={clue.id}
                    ref={(el) => {
                      demoTabRefs.current[index] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`demo-tab-${clue.id}`}
                    aria-selected={selected}
                    aria-controls="demo-poster-panel"
                    tabIndex={selected ? 0 : -1}
                    className={selected ? "sg-clue-tab is-active" : "sg-clue-tab"}
                    onClick={() => setActiveClueIdx(index)}
                    onKeyDown={(e) =>
                      handleTabKeyDown(e, index, DEMO_CLUES.length, setActiveClueIdx, demoTabRefs)
                    }
                  >
                    {pickLang(clue.tabLabel, lang)}
                  </button>
                );
              })}
            </div>
          </header>

          <div
            id="demo-poster-panel"
            className="sg-poster-grid"
            role="tabpanel"
            aria-labelledby={`demo-tab-${activeClue.id}`}
          >
            {/* Left column: Sharp Original Post <-> Saved Spot Card */}
            <div className="sg-ticket-card">
              <div className="sg-ticket-head">
                <span className="sg-ticket-platform">
                  {activeClue.platform} · {activeClue.handle}
                </span>
                <code className="sg-mono sg-ticket-url">{activeClue.urlPreview}</code>
              </div>

              <div className="sg-ticket-body">
                {showSpotCard ? (
                  <div className="sg-spot-face">
                    <span className="sg-mono sg-spot-label">
                      <BilingualText
                        zh="已整理地點卡 · 核對分店與必點筆記"
                        zhHans="已整理地点卡 · 核对分店与必点笔记"
                        en="Saved spot card · Verified branch & dish notes"
                        ja="保存済みスポットカード · 支店＆おすすめメモ"
                        ko="저장된 장소 카드 · 지점 확인 및 추천 메모"
                      />
                    </span>
                    <strong className="sg-spot-shop">
                      <BilingualText {...activeClue.shopName} />
                    </strong>
                    <p className="sg-mono sg-spot-transit">
                      <BilingualText {...activeClue.transitLine} />
                    </p>
                    <p className="sg-spot-address">{activeClue.address}</p>
                    <p className="sg-spot-note">
                      <BilingualText {...activeClue.dishNote} />
                    </p>
                  </div>
                ) : (
                  <div className="sg-place-face">
                    <div className="sg-place-row">
                      <img
                        src={activeClue.photo}
                        width={72}
                        height={72}
                        alt={pickLang(activeClue.photoAlt, lang)}
                        loading="lazy"
                        decoding="async"
                      />
                      <div>
                        <strong className="sg-place-name">
                          <BilingualText {...activeClue.shopName} />
                        </strong>
                        <span className="sg-mono sg-place-transit">
                          <BilingualText {...activeClue.transitLine} />
                        </span>
                      </div>
                    </div>
                    <p className="sg-place-quote">
                      <BilingualText {...activeClue.quote} />
                    </p>
                  </div>
                )}
              </div>

              <div className="sg-ticket-perforation" aria-hidden="true" />

              <div className="sg-ticket-foot">
                <span className="sg-mono sg-ticket-code">
                  {activeClue.stampCode} ·{" "}
                  <BilingualText
                    zh="原文永久綁定"
                    zhHans="原文永久绑定"
                    en="Source attached"
                    ja="元投稿リンク保持"
                    ko="원문 링크 보관"
                  />
                </span>
                <button
                  type="button"
                  className="sg-flip-btn"
                  aria-pressed={showSpotCard}
                  onClick={() => setShowSpotCard((prev) => !prev)}
                >
                  {showSpotCard ? (
                    <BilingualText
                      zh="切回原始貼文"
                      zhHans="切回原始帖子"
                      en="Back to original post"
                      ja="元投稿へ戻る"
                      ko="원문 게시물로"
                    />
                  ) : (
                    <BilingualText
                      zh="查看已整理地點卡"
                      zhHans="查看已整理地点卡"
                      en="View saved spot card"
                      ja="保存カードを見る"
                      ko="저장된 장소 카드"
                    />
                  )}
                </button>
              </div>
            </div>

            {/* Right column: Editorial Poster Stamp (no nested gray outer cage) */}
            <div className="sg-poster-stage">
              <div className={isStamped ? "sg-stamp-card is-stamped" : "sg-stamp-card"}>
                <div className="sg-stamp-photo-wrap">
                  <img
                    src={activeClue.photo}
                    width={activeClue.photoWidth}
                    height={activeClue.photoHeight}
                    alt={pickLang(activeClue.photoAlt, lang)}
                    loading="lazy"
                    decoding="async"
                  />
                  {isStamped && (
                    <ArrivalStampSeal
                      key={`${activeClue.id}-${stampAnimKey}`}
                      code={activeClue.stampCode}
                      lang={lang}
                    />
                  )}
                </div>

                <div className="sg-stamp-caption">
                  <div>
                    <strong>
                      <BilingualText {...activeClue.shopName} />
                    </strong>
                    <span className="sg-mono sg-stamp-gps">
                      <BilingualText
                        zh="200m 附近營業提醒 · 背景座標絕不上傳"
                        zhHans="200m 附近营业提醒 · 后台坐标绝不上传"
                        en="200m open-now alerts · 0 GPS uploads"
                        ja="200m 営業中通知 · 座標送信なし"
                        ko="200m 영업 중 알림 · 좌표 미전송"
                      />
                    </span>
                  </div>
                  <span className={isStamped ? "sg-stamp-state is-stamped" : "sg-stamp-state"}>
                    {isStamped ? (
                      <BilingualText zh="去過" zhHans="去过" en="Visited" ja="訪問済み" ko="다녀옴" />
                    ) : (
                      <BilingualText zh="想去" zhHans="想去" en="Want to go" ja="行きたい" ko="가고 싶음" />
                    )}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className={isStamped ? "sl-btn-stamp is-stamped" : "sl-btn-stamp"}
                aria-pressed={isStamped}
                onClick={handleToggleStamp}
              >
                {isStamped ? (
                  <BilingualText
                    zh="已蓋下「我到了」郵票 · 重試"
                    zhHans="已盖下「我到了」邮票 · 重试"
                    en="Stamped Arrived · Reset"
                    ja="到着スタンプ済み · リセット"
                    ko="도착 스탬프 완료 · 다시 하기"
                  />
                ) : (
                  <BilingualText
                    zh="按一下「我到了」蓋章"
                    zhHans="点一下「我到了」盖章"
                    en="Tap Arrived to stamp"
                    ja="「着いた」でスタンプを押す"
                    ko="‘도착했어요’ 눌러 스탬프 찍기"
                  />
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. LAUNCH SCALE PROOF + COMPACT 4-COLUMN REAL-PHOTO CITY FILMSTRIP
          ===================================================================== */}
      <section className="sg-band sg-band--surface" aria-labelledby="sg-proof-heading">
        <div className="sl-container">
          <h2 id="sg-proof-heading" className="sl-sr-only">
            <BilingualText
              zh="Savvy 公開城市實景資料庫"
              zhHans="Savvy 公开城市实景数据库"
              en="Savvy live city food directories"
              ja="Savvy 公開都市フードマップ"
              ko="Savvy 공개 도시 맛집 데이터베이스"
            />
          </h2>

          <div className="sl-metrics-strip">
            {PROOF_METRICS.map((metric) => (
              <div className="sl-metric-cell" key={metric.value}>
                <strong className="sl-metric-value">{metric.value}</strong>
                <span className="sg-mono sl-metric-label">
                  <BilingualText {...metric.label} />
                </span>
              </div>
            ))}
          </div>

          <div className="sl-filmstrip-head">
            <p className="sl-filmstrip-title">
              <BilingualText
                zh="現在就能在瀏覽器先逛的實拍城市地圖"
                zhHans="现在就能在浏览器先逛的实拍城市地图"
                en="Preview real-photo city directories in your browser"
                ja="ブラウザで今すぐ開ける実写都市マップ"
                ko="브라우저에서 먼저 둘러보는 실사 도시 지도"
              />
            </p>
            <a className="sl-inline-link" href={hrefWithLang("/explore", lang)}>
              <BilingualText
                zh="前往全部 81 城"
                zhHans="前往全部 81 城"
                en="Explore all 81 cities"
                ja="81都市すべてを見る"
                ko="81개 도시 모두 보기"
              />
              <ArrowUpRightIcon />
            </a>
          </div>

          <div className="sl-filmstrip-grid">
            {EDITORIAL_DESTINATIONS.map((dest) => {
              const targetHref = contentHref(dest.href, lang);

              return (
                <a className="sg-directory-card" href={targetHref} key={dest.id}>
                  <div className="sg-directory-media">
                    <img
                      src={dest.photo}
                      width={dest.width}
                      height={dest.height}
                      alt={pickLang(dest.alt, lang)}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="sg-directory-meta">
                    <div className="sg-directory-row">
                      <span className="sg-directory-title">
                        <BilingualText {...dest.title} />
                        <ArrowUpRightIcon />
                      </span>
                      <span className="sg-mono sg-directory-count">
                        <BilingualText {...dest.count} />
                      </span>
                    </div>
                    <p className="sg-mono sg-directory-route">
                      <BilingualText {...dest.route} />
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. HARDWARE-STYLE LAUNCH SPEC BAR + FULL-BLEED OBSIDIAN LAUNCH FINALE
             + QUIET COMPACT 4-ITEM FAQ
          ===================================================================== */}
      <section className="sl-spec-band" aria-label="Launch specifications">
        <div className="sl-container">
          <div className="sl-spec-grid">
            {LAUNCH_SPECS.map((spec) => (
              <div className="sl-spec-cell" key={spec.label.en}>
                <strong className="sl-spec-value">{spec.value}</strong>
                <span className="sl-spec-label">
                  <BilingualText {...spec.label} />
                </span>
                <span className="sg-mono sl-spec-sub">
                  <BilingualText {...spec.sub} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sl-launch-finale" aria-label="Download Savvy for iOS">
        <div className="sl-container">
          <EarlyAccessFormCard sectionId="early-access" />
        </div>
      </section>

      <section className="sl-faq-band" aria-labelledby="sg-faq-heading">
        <div className="sl-container">
          <div className="sg-faq-wrap">
            <header className="sl-faq-head">
              <h2 id="sg-faq-heading" className="sl-faq-title">
                <BilingualText
                  zh="常見問題"
                  zhHans="常见问题"
                  en="Questions"
                  ja="よくある質問"
                  ko="자주 묻는 질문"
                />
              </h2>
            </header>

            <div className="sl-faq-list">
              <details className="sl-faq-item">
                <summary className="sl-faq-summary">
                  <span>
                    <BilingualText
                      zh="Savvy 跟一般地圖收藏夾有什麼不同？"
                      zhHans="Savvy 跟普通地图收藏夹有什么不同？"
                      en="How is Savvy different from standard map bookmarks?"
                      ja="一般的な地図の保存リストと何が違いますか？"
                      ko="일반 지도 즐겨찾기와 무엇이 다른가요?"
                    />
                  </span>
                  <PlusIcon />
                </summary>
                <div className="sl-faq-answer">
                  <p>
                    <BilingualText
                      zh="一般地圖存滿愛心後，往往忘記是誰推薦、必點哪道菜。Savvy 永久保留原始社群貼文與創作者出處，用圓形實景照片圖釘呈現，並把「想去」與「去過」的散步郵票清楚分開。"
                      zhHans="普通地图存满爱心后，往往忘记是谁推荐、必点哪道菜。Savvy 永久保留原始社交帖子与创作者出处，用圆形实景照片图钉呈现，并把「想去」与「去过」的漫步邮票清楚分开。"
                      en="Standard map pins quickly turn into anonymous hearts where you forget who recommended the place or what to order. Savvy keeps the original social post attached, renders real food photo pins, and separates saved spots from stamped visits."
                      ja="通常のピンは増えると誰のおすすめか忘れがちです。Savvy は元投稿とおすすめメモを店舗に紐づけ、料理写真ピンと「行きたい・行った」の切手記録を分かりやすく整理します。"
                      ko="일반 지도 핀은 쌓일수록 누가 추천했는지 잊기 쉽습니다. Savvy는 원문 게시물과 추천 메모를 그대로 보관하고 실제 사진 핀과 방문 스탬프를 깔끔하게 구분합니다."
                    />
                  </p>
                </div>
              </details>

              <details className="sl-faq-item">
                <summary className="sl-faq-summary">
                  <span>
                    <BilingualText
                      zh="免費版可以用到哪些功能？Pro 方案怎麼算？"
                      zhHans="免费版可以用到哪些功能？Pro 方案怎么算？"
                      en="What is included for free, and how does Pro work?"
                      ja="無料プランの範囲と Pro プランの仕組みは？"
                      ko="무료 플랜과 Pro 플랜은 어떻게 다른가요?"
                    />
                  </span>
                  <PlusIcon />
                </summary>
                <div className="sl-faq-answer">
                  <p>
                    <BilingualText
                      zh="免費版即可收藏 50 個已確認地點與每日 10 次 Savvy AI（AI 連結解析免費開放、零廣告），所有收藏與印章永久保留。需要無限收藏與無限 Savvy AI 時，可升級 Pro（美國基準 $6.99/月或 $39.99/年，年訂享 7 天免費試用）。"
                      zhHans="免费版即可收藏 50 个已确认地点与每日 10 次 Savvy AI（AI 链接解析免费开放、零广告），所有收藏与印章永久保留。需要无限收藏与无限 Savvy AI 时，可升级 Pro（美国基准 $6.99/月或 $39.99/年，年订享 7 天免费试用）。"
                      en="Free includes 50 confirmed saved places and 10 daily Savvy AI requests (AI link extraction included on Free, zero ads), and your saved spots never disappear. Savvy Pro ($6.99/mo or $39.99/yr US base, with a 7-day free trial on Annual) unlocks unlimited saved places and Savvy AI."
                      ja="無料プランで50か所まで保存と1日10回の Savvy AI（AIリンク解析を含む・広告ゼロ）が利用できます。無制限の保存と Savvy AI は Pro プラン（米国基準 $6.99/月または $39.99/年、年額7日間無料体験）で解放されます。"
                      ko="무료 플랜은 50곳 저장과 하루 10회 Savvy AI(AI 링크 분석 포함·무광고)를 제공합니다. 무제한 저장과 Savvy AI는 Pro 플랜(미국 기준 월 $6.99 / 연 $39.99, 연간 7일 무료 체험)으로 업그레이드해 이용할 수 있습니다."
                    />
                  </p>
                </div>
              </details>

              <details className="sl-faq-item">
                <summary className="sl-faq-summary">
                  <span>
                    <BilingualText
                      zh="附近收藏提醒或「我到了」會把背景定位上傳嗎？"
                      zhHans="附近收藏提醒或「我到了」会把后台定位上传吗？"
                      en="Do nearby reminders or Arrived upload my background location?"
                      ja="付近リマインドや「着いた」で位置情報が送信されますか？"
                      ko="근처 알림이나 ‘도착했어요’가 백그라운드 위치를 전송하나요?"
                    />
                  </span>
                  <PlusIcon />
                </summary>
                <div className="sl-faq-answer">
                  <p>
                    <BilingualText
                      zh="不會。預設不啟用背景定位；按下「我到了」只在當下做單次距離確認。若你主動開啟選配的「200m 附近收藏提醒」，系統只在手機本機比對營業中的收藏店（每日上限 2 則、搭車不打擾），背景座標絕不上傳伺服器。"
                      zhHans="不会。默认不启用后台定位；点击「我到了」仅在当下做单次距离确认。若你主动开启选配的「200m 附近收藏提醒」，系统仅在手机本机比对营业中的收藏店（每日上限 2 条、乘车不打扰），后台坐标绝不上传服务器。"
                      en="No. Background location is off by default; tapping Arrived checks distance once on demand. If you opt in to 200m nearby reminders, Savvy checks open saved places strictly on-device (max 2/day, skipped while in transit) and never uploads background coordinates to servers."
                      ja="いいえ。バックグラウンド位置情報は初期設定オフで、「着いた」は押した瞬間のみ確認します。任意で「200m 付近リマインド」を有効にした場合も、営業中の保存スポット判定は端末内で完結し（1日最大2回・移動中スキップ）、座標がサーバーに送信されることはありません。"
                      ko="아니요. 백그라운드 위치는 기본 꺼짐이며, ‘도착했어요’는 탭한 순간 1회만 확인합니다. 선택형 ‘200m 근처 알림’을 켜더라도 영업 중인 저장 장소 확인은 기기 내에서만 처리되며(하루 최대 2회·이동 중 제외), 백그라운드 좌표는 서버로 절대 전송되지 않습니다."
                    />
                  </p>
                </div>
              </details>

              <details className="sl-faq-item">
                <summary className="sl-faq-summary">
                  <span>
                    {APP_RELEASE_STATE === "live" ? (
                      <BilingualText
                        zh="如何取得 Savvy 或加入 TestFlight 測試？"
                        zhHans="如何获取 Savvy 或加入 TestFlight 测试？"
                        en="How do I get Savvy or try TestFlight?"
                        ja="Savvy の入手方法や TestFlight 参加方法は？"
                        ko="Savvy 이용 및 TestFlight 체험 방법은?"
                      />
                    ) : (
                      <BilingualText
                        zh="如何預購或用 TestFlight 搶先試用 Savvy？"
                        zhHans="如何预订或用 TestFlight 抢先试用 Savvy？"
                        en="How do I pre-order or try Savvy on TestFlight?"
                        ja="App Store 予約や TestFlight 先行テストの参加方法は？"
                        ko="App Store 사전 예약 및 TestFlight 체험은 어떻게 하나요?"
                      />
                    )}
                  </span>
                  <PlusIcon />
                </summary>
                <div className="sl-faq-answer">
                  <p>
                    <a
                      href={APP_STORE_URL}
                      data-swap="appstore-url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {cta.storePrimaryLabel}
                    </a>
                    {" · "}
                    {cta.storeSubnote}
                    {cta.testflightDirectEnabled ? (
                      <>
                        {" · "}
                        <a
                          href={TESTFLIGHT_URL}
                          data-swap="testflight-url"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {cta.testflightLabel}
                        </a>
                      </>
                    ) : null}
                    {" · "}
                    <a href={hrefWithLang("/earlyaccess", lang)}>/earlyaccess</a>
                  </p>
                </div>
              </details>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

/* ============================================================================
   Dedicated /earlyaccess Page Client — Focused Direct Email Signup Box (Resend)
   ============================================================================ */

export function EarlyAccessPageClient() {
  const { lang } = useSiteLang();
  const uid = useId();
  const descId = `${uid}-ea-desc`;
  const emailId = `${uid}-ea-email`;
  const { state, busy, message, showDirectDownload, handleSubmit, clearFeedbackOnInput } =
    useTestListSignup(lang, "earlyaccess");
  const cta = getAppCtaCopy(lang);
  const isLive = APP_RELEASE_STATE === "live";
  const badgeText = isLive
    ? cta.testflightDirectEnabled
      ? "iOS App · TestFlight"
      : "iOS App"
    : cta.testflightDirectEnabled
      ? "TestFlight · Pre-Order"
      : "Pre-Order · Waitlist";

  return (
    <main className="sl-ea-page" id="main-content">
      {isLive ? (
        <DocumentTitleSync
          zh="Savvy for iOS · App Store 免費取得與最新測試版"
          zhHans="Savvy for iOS · App Store 免费获取与最新测试版"
          en="Savvy for iOS: Get on the App Store & Optional TestFlight Beta"
          ja="Savvy for iOS · App Store 入手と最新ベータ"
          ko="Savvy for iOS · App Store 및 TestFlight 베타"
        />
      ) : (
        <DocumentTitleSync
          zh="加入 Savvy TestFlight 搶先測試 · App Store 免費預購"
          zhHans="加入 Savvy TestFlight 抢先测试 · App Store 免费预订"
          en="Savvy Early Access: Try on TestFlight & Pre-Order on App Store"
          ja="Savvy 先行テスト参加 · TestFlight & App Store 予約"
          ko="Savvy 얼리 액세스 · TestFlight 체험 및 App Store 사전 예약"
        />
      )}

      <div className="sl-ea-shell">
        <a className="sl-ea-back" href={hrefWithLang("/app", lang)}>
          <BilingualText
            zh="← 回到 Savvy iOS App 介紹"
            zhHans="← 返回 Savvy iOS App 介绍"
            en="← Back to Savvy iOS App"
            ja="← Savvy iOS アプリ紹介へ戻る"
            ko="← Savvy iOS 앱 소개로 돌아가기"
          />
        </a>

        <section
          id="early-access"
          className="sl-ea-modal"
          aria-labelledby="sl-ea-title"
        >
          <div className="sl-ea-brand">
            <img
              src="/assets/icon.png"
              width={36}
              height={36}
              alt=""
              className="sl-ea-icon"
            />
            <span className="sl-ea-brand-name">Savvy</span>
            <span className="sg-mono sl-ea-badge">{badgeText}</span>
          </div>

          <h1 id="sl-ea-title" className="sl-ea-title">
            {isLive ? (
              <BilingualText
                zh="取得 Savvy for iOS"
                zhHans="获取 Savvy for iOS"
                en="Get Savvy for iOS"
                ja="Savvy for iOS を入手"
                ko="Savvy for iOS 받기"
              />
            ) : (
              <BilingualText
                zh="搶先試用 Savvy"
                zhHans="抢先试用 Savvy"
                en="Try Savvy early"
                ja="Savvy を先行体験"
                ko="Savvy 먼저 체험하기"
              />
            )}
          </h1>

          <p className="sl-ea-lead">
            {isLive ? (
              cta.testflightDirectEnabled ? (
                <BilingualText
                  zh="Savvy 已在 App Store 正式上架，免費取得立即使用；也可選擇加入 TestFlight 搶先體驗新版功能。"
                  zhHans="Savvy 已在 App Store 正式上线，免费获取立即使用；也可选择加入 TestFlight 抢先体验新版功能。"
                  en="Savvy is live on the App Store — get it free on iOS today, or optionally try upcoming builds on TestFlight."
                  ja="Savvy は App Store で配信中です。今すぐ無料で入手でき、希望者は TestFlight で最新ベータも試せます。"
                  ko="Savvy가 App Store에 정식 출시되었습니다. 지금 iOS에서 무료로 받고, 원하시면 TestFlight로 최신 베타도 체험해 보세요."
                />
              ) : (
                <BilingualText
                  zh="Savvy 已在 App Store 正式上架，現在即可免費取得並開始建立你的城市美食地圖。"
                  zhHans="Savvy 已在 App Store 正式上线，现在即可免费获取并开始建立你的城市美食地图。"
                  en="Savvy is live on the App Store — get it free on iOS today and start building your city food map."
                  ja="Savvy は App Store で配信中です。今すぐ無料で入手して、あなただけのグルメマップを作りましょう。"
                  ko="Savvy가 App Store에 정식 출시되었습니다. 지금 iOS에서 무료로 받고 나만의 맛집 지도를 만들어 보세요."
                />
              )
            ) : cta.testflightDirectEnabled ? (
              <BilingualText
                zh="今日即可用 iOS TestFlight 立即安裝試用，並同步在 App Store 免費預購（上架自動下載）。"
                zhHans="今天即可用 iOS TestFlight 立即安装试用，并同步在 App Store 免费预订（上架自动下载）。"
                en="Install today via public iOS TestFlight and pre-order free on the App Store (auto-installs on launch)."
                ja="公開 iOS TestFlight で今すぐ試用し、App Store で無料予約（配信日に自動インストール）できます。"
                ko="오늘 바로 iOS TestFlight로 체험하고 App Store에서 무료 사전 예약(출시일 자동 설치)하세요."
              />
            ) : (
              cta.testflightLabel
            )}
          </p>

          <div className="sl-ea-download-links" style={{ marginTop: "16px" }}>
            {cta.testflightDirectEnabled ? (
              <>
                <a
                  className={isLive ? "sl-btn-ghost sl-ea-download-btn" : "sl-btn-primary sl-ea-download-btn"}
                  href={TESTFLIGHT_URL}
                  data-swap="testflight-url"
                  data-cta-surface="earlyaccess_direct_testflight"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {cta.testflightLabel} ↗
                </a>
                <a
                  className={isLive ? "sl-btn-primary sl-ea-download-btn" : "sl-btn-ghost sl-ea-download-btn"}
                  href={APP_STORE_URL}
                  data-swap="appstore-url"
                  data-cta-surface="earlyaccess_appstore"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {cta.storePrimaryLabel} ↗
                </a>
              </>
            ) : (
              <a
                className="sl-btn-primary sl-ea-download-btn"
                href={APP_STORE_URL}
                data-swap="appstore-url"
                data-cta-surface="earlyaccess_appstore"
                target="_blank"
                rel="noopener noreferrer"
              >
                {cta.storePrimaryLabel} ↗
              </a>
            )}
          </div>

          <p className="sg-mono sl-spec-sub" style={{ marginTop: "10px" }}>
            {cta.storeSubnote} · {cta.iosOnlyBadge}
          </p>

          <p id={descId} className="sl-ea-lead" style={{ marginTop: "16px" }}>
            {isLive ? (
              <BilingualText
                zh="選填 Email：接收每週無業配新店清單與功能更新通知。閱讀 "
                zhHans="选填 Email：接收每周无广新店清单与功能更新通知。阅读 "
                en="Optional email: get weekly ad-free food picks and product updates. Read our "
                ja="任意メール登録：毎週のPRなしグルメとアップデート情報をお届けします。"
                ko="선택 이메일: 주간 광고 없는 맛집 리스트와 업데이트 소식을 받아보세요. "
              />
            ) : cta.testflightDirectEnabled ? (
              <BilingualText
                zh="選填 Email：接收正式上架提醒與每週無業配新店清單。閱讀 "
                zhHans="选填 Email：接收正式上线提醒与每周无广新店清单。阅读 "
                en="Optional email: get launch-day reminders and weekly ad-free food picks. Read our "
                ja="任意メール登録：リリース通知と毎週のPRなしグルメをお届けします。"
                ko="선택 이메일: 출시 알림과 주간 광고 없는 맛집 리스트를 받아보세요. "
              />
            ) : (
              <BilingualText
                zh="留 Email 加入候補名單，有新名額或正式上架時第一時間通知你。閱讀 "
                zhHans="留 Email 加入候补名单，有新名额或正式上线时第一时间通知你。阅读 "
                en="Leave your email for the waitlist — we’ll notify you as soon as seats open or on launch day. Read our "
                ja="メールアドレスを登録すると、空き枠やリリース時にすぐお知らせします。"
                ko="이메일을 남기시면 추가 자리 오픈 및 출시 시 가장 먼저 알려드립니다. "
              />
            )}
            <a href={hrefWithLang("/privacy", lang)}>
              <BilingualText
                zh="隱私權政策"
                zhHans="隐私政策"
                en="Privacy policy"
                ja="プライバシーポリシー"
                ko="개인정보처리방침"
              />
            </a>
          </p>

          <form
            method="post"
            action="/api/test-list"
            onSubmit={handleSubmit}
            className="sl-ea-form"
            style={{ marginTop: "14px" }}
            aria-labelledby="sl-ea-title"
          >
            <label htmlFor={emailId} className="sl-ea-label">
              Email
            </label>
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
              placeholder={pickLang(ARIA_TEXT.emailPlaceholder, lang)}
              maxLength={254}
              required
              readOnly={busy}
              aria-describedby={descId}
              aria-invalid={state === "invalid" || undefined}
              className="sl-ea-input"
              onInput={clearFeedbackOnInput}
            />
            <button
              type="submit"
              className="sl-btn-primary sl-ea-submit"
              disabled={busy || state === "confirmed" || state === "confirmation_unknown"}
            >
              {isLive ? (
                <BilingualText
                  zh="訂閱每週新店與更新"
                  zhHans="订阅每周新店与更新"
                  en="Send weekly picks & updates"
                  ja="毎週のグルメを受け取る"
                  ko="주간 맛집·업데이트 받기"
                />
              ) : cta.testflightDirectEnabled ? (
                <BilingualText
                  zh="接收上架通知與連結"
                  zhHans="接收上线通知与链接"
                  en="Send launch alerts & link"
                  ja="リリース通知とリンクを受け取る"
                  ko="출시 알림 및 링크 받기"
                />
              ) : (
                <BilingualText
                  zh="加入候補名單"
                  zhHans="加入候补名单"
                  en="Join waitlist"
                  ja="順番待ちに登録"
                  ko="대기자 명단 등록"
                />
              )}
            </button>
          </form>

          <div className="sl-ea-feedback" role="status" aria-live="polite">
            {message && <p className="sl-ea-status">{pickLang(message, lang)}</p>}
            {showDirectDownload && (
              <div className="sl-ea-download-links">
                {cta.testflightDirectEnabled && (
                  <a
                    className="sl-inline-link"
                    href={TESTFLIGHT_URL}
                    data-swap="testflight-url"
                    data-cta-surface="earlyaccess_confirmed"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {cta.testflightLabel} ↗
                  </a>
                )}
                <a
                  className="sl-inline-link"
                  href={APP_STORE_URL}
                  data-swap="appstore-url"
                  data-cta-surface="earlyaccess_confirmed"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {cta.storePrimaryLabel} ↗
                </a>
              </div>
            )}
            {state === "preview" && (
              <a className="sl-inline-link" href="/api/test-list?preview=email">
                <BilingualText
                  zh="查看本機確認信預覽"
                  zhHans="查看本地确认邮件预览"
                  en="Preview the confirmation email"
                  ja="確認メールをプレビュー"
                  ko="확인 이메일 미리보기"
                />
              </a>
            )}
            {state === "confirmation_unknown" && (
              <a className="sl-inline-link" href={hrefWithLang("/contact", lang)}>
                <BilingualText
                  zh="聯絡 Savvy"
                  zhHans="联系 Savvy"
                  en="Contact Savvy"
                  ja="Savvy に問い合わせる"
                  ko="Savvy 문의하기"
                />
              </a>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
