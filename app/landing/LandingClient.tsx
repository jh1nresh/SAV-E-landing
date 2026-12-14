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
  APP_STORE_URL,
  TESTFLIGHT_URL,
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
  CRAFT_SCREENS,
  DEMO_CLUES,
  FEEDBACK,
} from "./landing-data";
import "./landing.css";

/* ============================================================================
   Clean Inline Brand & UI Icons
   ============================================================================ */

function SavvyInlineBadge({ variant = "accent" }: { variant?: "accent" | "dark" | "light" }) {
  return (
    <span className={`sk-inline-badge sk-inline-badge--${variant}`} aria-hidden="true">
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

function CheckIcon() {
  return (
    <svg
      className="sl-check-icon"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3.25 8.5 6.5 11.75 12.75 4.75"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg
      className="sk-cross-icon"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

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
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ArrivalStampSeal({ code, lang }: { code: string; lang: SiteLang }) {
  const stampWord = pickLang(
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
      className="sl-arrival-seal"
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M50 4 C54 4 56 8 60 9 C64 10 68 7 71 10 C75 12 75 17 78 20 C81 23 86 22 88 26 C90 30 88 34 89 38 C91 42 96 44 96 48 C96 52 92 55 91 59 C90 63 93 67 90 71 C88 75 83 75 80 78 C77 81 78 86 74 88 C70 90 66 88 62 89 C58 91 56 96 52 96 C48 96 45 92 41 91 C37 90 33 93 29 90 C25 88 25 83 22 80 C19 77 14 78 12 74 C10 70 12 66 11 62 C9 58 4 56 4 52 C4 48 8 45 9 41 C10 37 7 33 10 29 C12 25 17 25 20 22 C23 19 22 14 26 12 C30 10 34 12 38 11 C42 9 46 4 50 4 Z"
        className="sl-arrival-seal-bg"
        stroke="currentColor"
        strokeWidth="3"
      />
      <circle
        cx="50"
        cy="50"
        r="34"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="3 2.5"
      />
      <text
        x="50"
        y="46"
        textAnchor="middle"
        fill="currentColor"
        fontSize={lang === "en" ? "11.5" : "15"}
        fontWeight="800"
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
        fontWeight="700"
        letterSpacing="0.14em"
      >
        {code}
      </text>
    </svg>
  );
}

const COMPARE_ROWS = [
  {
    id: "parse",
    zh: "IG、小紅書、Threads 一鍵解析正確分店",
    zhHans: "IG、小红书、Threads 一键解析正确分店",
    en: "One-tap IG, RedNote & Threads branch parsing",
    ja: "IG・小紅書・Threads のリンクから支店を自動特定",
    ko: "IG·샤오홍슈·Threads 링크에서 정확한 지점 자동 인식",
    others: false,
  },
  {
    id: "source",
    zh: "永久保留原創作者貼文與必點推薦筆記",
    zhHans: "永久保留原创作者帖子与必点推荐笔记",
    en: "Original creator post & dish notes kept forever",
    ja: "元投稿とおすすめメニューの記録をずっと保持",
    ko: "원래 크리에이터 게시물과 추천 메뉴 영구 보관",
    others: false,
  },
  {
    id: "photo-pins",
    zh: "圓形料理實景圖釘直接釘在街道上",
    zhHans: "圆形料理实景图钉直接钉在街道上",
    en: "Circular real-food photo pins right on the map",
    ja: "実写料理の丸型写真ピンを地図上に直接表示",
    ko: "실제 음식 사진 원형 핀을 지도 위에 바로 표시",
    others: false,
  },
  {
    id: "split",
    zh: "「想去」與「去過」郵票視覺明確分開",
    zhHans: "「想去」与「去过」邮票视觉明确分开",
    en: "Clear visual split between Want-to-go & Visited stamps",
    ja: "「行きたい」と「行った」スタンプを明確に分離",
    ko: "‘가고 싶음’과 ‘다녀옴’ 스탬프의 명확한 구분",
    others: false,
  },
  {
    id: "taxi",
    zh: "出國一鍵放大「給司機看」當地地址大字卡",
    zhHans: "出国一键放大「给司机看」当地地址大字卡",
    en: "One-tap large local-language Taxi Card abroad",
    ja: "海外タクシーでそのまま見せられる拡大住所カード",
    ko: "해외 택시에서 바로 보여주는 현지어 확대 주소 카드",
    others: false,
  },
  {
    id: "noads",
    zh: "零付費買榜業配、零陌生人灌水星等",
    zhHans: "零付费买榜业配、零陌生人灌水星等",
    en: "Zero sponsored rankings or noisy star-rating spam",
    ja: "広告・ステマ・不自然な星評価ゼロ",
    ko: "광고성 상위 노출 및 별점 조작 제로",
    others: false,
  },
  {
    id: "privacy",
    zh: "零背景 GPS 追蹤，只在按「我到了」確認一次",
    zhHans: "零后台 GPS 追踪，只在点「我到了」确认一次",
    en: "Zero background GPS, with a single check only when you tap Arrived",
    ja: "バックグラウンドGPS追跡ゼロ、到着タップ時のみ確認",
    ko: "백그라운드 GPS 추적 없음, 도착 탭 시 1회만 확인",
    others: false,
  },
] as const;

/* ============================================================================
   Reusable TestFlight Early Access & Desktop QR Handoff Card
   ============================================================================ */

export function EarlyAccessFormCard({
  guideSlug,
  sectionId,
  inputRef,
}: {
  guideSlug?: string;
  sectionId?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const { lang } = useSiteLang();
  const uid = useId();
  const headingId = `${uid}-ea-heading`;
  const descId = `${uid}-ea-desc`;
  const emailId = `${uid}-ea-email`;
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

  return (
    <div id={sectionId} className="sl-early-surface">
      <div className="sl-early-main">
        <h2 id={headingId}>
          <BilingualText
            zh="今天就能用 TestFlight 搶先試用"
            zhHans="今天就能用 TestFlight 抢先试用"
            en="Try Savvy on TestFlight today"
            ja="今すぐ TestFlight で先行体験"
            ko="오늘 바로 TestFlight로 먼저 써보세요"
          />
        </h2>

        <p id={descId} className="sl-early-lead">
          <BilingualText
            zh="留下 Email，立即收到 iOS TestFlight 公開測試邀請與正式上架通知（免費版可收藏 15 個地點，AI 解析免費）。閱讀 "
            zhHans="留下 Email，立即收到 iOS TestFlight 公开测试邀请与正式上线通知（免费版可收藏 15 个地点，AI 解析免费）。阅读 "
            en="Leave your email for an instant iOS TestFlight invite and launch updates (15 free saved places, AI extraction included). Read our "
            ja="メールアドレスを入力すると、iOS TestFlight 招待リンクと公開案内をお届けします（15か所まで無料・AI解析無料）。"
            ko="이메일을 남기시면 iOS TestFlight 초대 링크와 출시 소식을 바로 보내드립니다(15곳 무료 저장, AI 분석 무료). "
          />
          <a href={hrefWithLang("/privacy", lang)}>
            <BilingualText
              zh="隱私權政策"
              zhHans="隐私政策"
              en="Privacy policy"
              ja="プライバシーポリシー"
              ko="개인정보처리방침"
            />
          </a>
          <BilingualText zh="。" zhHans="。" en="." ja="" ko="" />
        </p>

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
            ref={inputRef}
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
            onInput={() => {
              if (!busy && state) setState("");
            }}
          />
          <button
            type="submit"
            className="sl-btn-primary"
            disabled={busy || state === "confirmed" || state === "confirmation_unknown"}
          >
            <BilingualText
              zh="寄出 TestFlight 邀請"
              zhHans="发送 TestFlight 邀请"
              en="Send TestFlight invite"
              ja="TestFlight 招待を受け取る"
              ko="TestFlight 초대 받기"
            />
          </button>
        </form>

        <div className="sl-early-feedback" role="status" aria-live="polite">
          {message && <p className="sl-early-status">{pickLang(message, lang)}</p>}
          {showDirectDownload && (
            <a
              className="sl-inline-link"
              href={TESTFLIGHT_URL}
              data-swap="testflight-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              <BilingualText
                zh="立即開啟 TestFlight 試用 ↗"
                zhHans="立即打开 TestFlight 试用 ↗"
                en="Open TestFlight download ↗"
                ja="TestFlight を開いて試す ↗"
                ko="TestFlight에서 바로 체험 ↗"
              />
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

        <div className="sl-early-links">
          <a
            className="sl-inline-link"
            href={APP_STORE_URL}
            data-swap="appstore-url"
            target="_blank"
            rel="noopener noreferrer"
          >
            <BilingualText
              zh="App Store 免費預購 ↗"
              zhHans="App Store 免费预订 ↗"
              en="Pre-order on App Store ↗"
              ja="App Store で無料予約 ↗"
              ko="App Store 무료 사전 예약 ↗"
            />
          </a>
          <a
            className="sl-inline-link"
            href={TESTFLIGHT_URL}
            data-swap="testflight-url"
            target="_blank"
            rel="noopener noreferrer"
          >
            <BilingualText
              zh="直接開啟 TestFlight ↗"
              zhHans="直接打开 TestFlight ↗"
              en="Open TestFlight directly ↗"
              ja="TestFlight を直接開く ↗"
              ko="TestFlight 바로 열기 ↗"
            />
          </a>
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
          <BilingualText
            zh="用相機掃描直達 App Store 免費預購頁。"
            zhHans="用相机扫描直达 App Store 免费预订页。"
            en="Point your iPhone camera to open Savvy on the App Store."
            ja="カメラで読み取って App Store 予約ページへ直接移動。"
            ko="카메라로 스캔해 App Store 사전 예약 페이지로 바로 이동."
          />
        </p>
      </aside>
    </div>
  );
}

/* ============================================================================
   Main Flagship Consumer Homepage (/)
   Crisp Pure-White Kree8-Inspired Conversion Architecture
   ============================================================================ */

const LEGACY_WORKSPACE_HASH_RE =
  /^#(?:trips|new-trip|trip\/[^?\s]+|collection|atlas|journey)(?:\?.*)?$/i;

export function LandingClient() {
  const { lang } = useSiteLang();
  const [activeClueIdx, setActiveClueIdx] = useState(0);
  const [stampedMap, setStampedMap] = useState<Record<string, boolean>>({});
  const [stampAnimKey, setStampAnimKey] = useState(0);
  const [showDriverCard, setShowDriverCard] = useState(false);
  const [featureDriverPreview, setFeatureDriverPreview] = useState(false);
  const [activeCraftIdx, setActiveCraftIdx] = useState(1);

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const demoTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const craftTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeClue = DEMO_CLUES[activeClueIdx];
  const isStamped = Boolean(stampedMap[activeClue.id]);
  const activeCraft = CRAFT_SCREENS[activeCraftIdx] ?? CRAFT_SCREENS[0];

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
    setShowDriverCard(false);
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
    setStampedMap((prev) => {
      const next = !prev[id];
      if (next) setStampAnimKey((k) => k + 1);
      return { ...prev, [id]: next };
    });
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
          1. HERO: Turn Forgotten Saves Into [S] Your Food Map + Hourglass Conveyor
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
              <SavvyInlineBadge variant="accent" />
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
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>
                <BilingualText
                  zh="免費預購下載"
                  zhHans="免费预订下载"
                  en="Pre-order Free"
                  ja="無料で予約"
                  ko="무료 사전 예약"
                />
              </span>
              <span className="sk-btn-arrow" aria-hidden="true">
                <ArrowRightIcon />
              </span>
            </a>
          </div>
        </div>

        {/* Full-bleed Hourglass Links -> Map Pins Transformation Conveyor */}
        <div className="sk-conveyor-shell">
          <LinksToPinsConveyor lang={lang} />
        </div>

        {/* Clean Monochrome Platform Recognition Marquee (exact 00:05 cadence) */}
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
          2. 3-COLUMN CORE FEATURE CARDS (exact 00:08 cadence)
          ===================================================================== */}
      <section className="sk-section" aria-labelledby="sk-features-heading">
        <div className="sl-container">
          <header className="sk-section-head">
            <span className="sk-pill-tag">
              <BilingualText zh="核心功能" zhHans="核心功能" en="Features" ja="主な機能" ko="핵심 기능" />
            </span>
            <h2 id="sk-features-heading" className="sk-section-title">
              <BilingualText zh="把散落的口袋名單，變成 " zhHans="把散落的口袋清单，变成 " en="Turn scattered saves into a walkable " ja="バラバラな保存リストを " ko="흩어진 저장 목록을 " />
              <SavvyInlineBadge variant="accent" />
              <span className="sk-title-accent">
                <BilingualText zh="口袋美食地圖" zhHans="口袋美食地图" en="Pocket Map" ja="ポケット地図へ" ko="포켓 맛집 지도로" />
              </span>
            </h2>
          </header>

          <div className="sk-cards-3">
            {/* Card 1: Stacked live feed rows (Apptics card 1 equivalent) */}
            <article className="sk-feature-card">
              <div className="sk-card-copy">
                <h3>
                  <BilingualText
                    zh="自動解析連結變圖釘"
                    zhHans="自动解析链接变图钉"
                    en="Auto-Pin Any Link"
                    ja="リンクを自動で地図ピン化"
                    ko="링크 자동 분석 및 핀 저장"
                  />
                </h3>
                <p>
                  <BilingualText
                    zh="不用手動複製地址。分享貼文進 Savvy，自動辨識店名、正確分店與實拍菜色。"
                    zhHans="不用手动复制地址。分享帖子进 Savvy，自动辨识店名、正确分店与实拍菜色。"
                    en="Skip copying addresses by hand. Share a post and Savvy pins the exact branch and real dish photo."
                    ja="住所の手入力は不要。投稿を共有するだけで正確な支店と料理写真を地図にピン留め。"
                    ko="주소를 복사할 필요 없이 게시물만 공유하면 정확한 지점과 음식 사진 핀으로 정리됩니다."
                  />
                </p>
              </div>
              <div className="sk-mini-feed" aria-hidden="true">
                <div className="sk-feed-row">
                  <img src="/metro/images/04-dongmen/photos/beefnoodle.webp" alt="" width={36} height={36} loading="lazy" />
                  <div className="sk-feed-meta">
                    <strong>永康牛肉麵</strong>
                    <span>Threads · 東門站 4m</span>
                  </div>
                  <span className="sk-feed-tag">TPE</span>
                </div>
                <div className="sk-feed-row">
                  <img src="/metro/images/06-shilin/photos/danbing.webp" alt="" width={36} height={36} loading="lazy" />
                  <div className="sk-feed-meta">
                    <strong>阜杭豆漿</strong>
                    <span>Instagram · 善導寺 1m</span>
                  </div>
                  <span className="sk-feed-tag">TPE</span>
                </div>
                <div className="sk-feed-row">
                  <img src="/trips/news-assets/wukang-wide.webp" alt="" width={36} height={36} loading="lazy" />
                  <div className="sk-feed-meta">
                    <strong>武康路安福路</strong>
                    <span>小紅書 · 徐匯區 5m</span>
                  </div>
                  <span className="sk-feed-tag">SHA</span>
                </div>
              </div>
            </article>

            {/* Card 2: Mini interactive Taxi Card widget (Apptics card 2 equivalent) */}
            <article className="sk-feature-card">
              <div className="sk-card-copy">
                <h3>
                  <BilingualText
                    zh="保留出處與「給司機看」"
                    zhHans="保留出处与「给司机看」"
                    en="Source Post & Taxi Card"
                    ja="元投稿保持＆運転手カード"
                    ko="출처 보관 및 택시 주소 카드"
                  />
                </h3>
                <p>
                  <BilingualText
                    zh="永遠記得誰推薦、必點什麼；出國搭計程車按一下就放大當地語言地址卡。"
                    zhHans="永远记得谁推荐、必点什么；出国搭出租车点一下就放大当地语言地址卡。"
                    en="Always remember who recommended it and what to order. Flip into a large driver address card in one tap."
                    ja="誰のおすすめか忘れず、海外のタクシーではワンタップで現地語の拡大住所を提示できます。"
                    ko="누가 추천했는지 잊지 않고 해외 택시에서도 원탭으로 현지어 큰 주소 카드를 보여주세요."
                  />
                </p>
              </div>
              <div className="sk-mini-widget">
                <div className="sk-mini-card">
                  {featureDriverPreview ? (
                    <div className="sk-mini-driver">
                      <span>請問載我到這裡</span>
                      <strong>永康牛肉麵</strong>
                      <p>台北市大安區金山南路二段 31 巷 17 號</p>
                    </div>
                  ) : (
                    <div className="sk-mini-place">
                      <img src="/metro/images/04-dongmen/photos/beefnoodle.webp" alt="" width={48} height={48} loading="lazy" />
                      <div>
                        <strong>永康牛肉麵</strong>
                        <span>Threads · @taipei.noodle</span>
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    className="sk-mini-btn"
                    onClick={() => setFeatureDriverPreview((prev) => !prev)}
                  >
                    {featureDriverPreview ? (
                      <BilingualText zh="切回店家資訊" zhHans="切回店铺信息" en="Back to place" ja="店舗情報へ戻る" ko="가게 정보로" />
                    ) : (
                      <BilingualText zh="切換「給司機看」大字卡" zhHans="切换「给司机看」大字卡" en="Preview Taxi Card" ja="運転手カードをプレビュー" ko="택시 카드 미리보기" />
                    )}
                  </button>
                </div>
              </div>
            </article>

            {/* Card 3: Stepped walkable route progression (Apptics card 3 equivalent) */}
            <article className="sk-feature-card">
              <div className="sk-card-copy">
                <h3>
                  <BilingualText
                    zh="順路 1–3 天散步排程"
                    zhHans="顺路 1–3 天漫步排程"
                    en="Walkable 1–3 Day Routes"
                    ja="徒歩で巡れる 1–3 日ルート"
                    ko="도보 1–3일 순로 코스"
                  />
                </h3>
                <p>
                  <BilingualText
                    zh="依生活圈與步行距離自動排好順路動線，不用再自己開表單整理行程。"
                    zhHans="依生活圈与步行距离自动排好顺路动线，不用再自己开表格整理行程。"
                    en="Group nearby saves into walkable neighborhood loops automatically, with zero spreadsheet planning."
                    ja="エリアと徒歩距離で自然に巡れる順路を自動整理。旅前のスプレッドシート作業は不要です。"
                    ko="가까운 저장 장소를 도보 동선대로 자동 묶어줘 여행 전 표를 만들 필요가 없습니다."
                  />
                </p>
              </div>
              <div className="sk-mini-route" aria-hidden="true">
                <div className="sk-route-metric">
                  <strong>1.8 km</strong>
                  <span>
                    <BilingualText zh="台北午後順路 4 站" zhHans="台北午后顺路 4 站" en="4 walkable stops" ja="徒歩4スポット" ko="도보 4곳 코스" />
                  </span>
                </div>
                <div className="sk-route-bars">
                  <div className="sk-bar-col">
                    <span className="sk-bar sk-bar--1" />
                    <em>美觀園</em>
                  </div>
                  <div className="sk-bar-col">
                    <span className="sk-bar sk-bar--2" />
                    <em>阿宗麵線</em>
                  </div>
                  <div className="sk-bar-col">
                    <span className="sk-bar sk-bar--3" />
                    <em>東門站</em>
                  </div>
                  <div className="sk-bar-col">
                    <span className="sk-bar sk-bar--4 sk-bar--peak" />
                    <em>永康街</em>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. 3×2 BENTO GRID BENEFITS (exact 00:14 cadence)
          ===================================================================== */}
      <section className="sk-section" aria-labelledby="sk-benefits-heading">
        <div className="sl-container">
          <header className="sk-section-head">
            <span className="sk-pill-tag">
              <BilingualText zh="為什麼好用" zhHans="为什么好用" en="Benefits" ja="選ばれる理由" ko="장점" />
            </span>
            <h2 id="sk-benefits-heading" className="sk-section-title">
              <BilingualText zh="讓你存完真的 " zhHans="让你存完真的 " en="Built To Help You " ja="保存したお店へ " ko="저장한 곳에 진짜 " />
              <SavvyInlineBadge variant="accent" />
              <span className="sk-title-accent">
                <BilingualText zh="推開那家門" zhHans="推开那家门" en="Actually Go" ja="ちゃんと行ける" ko="가보게 만드는 설계" />
              </span>
            </h2>
          </header>

          <div className="sk-bento-grid">
            {/* Bento 1: Central Savvy hub with orbiting circular real food pins */}
            <article className="sk-bento-card">
              <div className="sk-bento-visual sk-bento-orbit" aria-hidden="true">
                <img className="sk-orbit-img sk-orbit-img--1" src="/metro/images/04-dongmen/photos/beefnoodle.webp" alt="" width={40} height={40} loading="lazy" />
                <img className="sk-orbit-img sk-orbit-img--2" src="/metro/images/06-shilin/photos/danbing.webp" alt="" width={40} height={40} loading="lazy" />
                <img className="sk-orbit-img sk-orbit-img--3" src="/metro/images/shanghai/03-shanghai-jingan-temple/photos/jiajia.webp" alt="" width={40} height={40} loading="lazy" />
                <div className="sk-orbit-center">
                  <SavvyInlineBadge variant="accent" />
                </div>
              </div>
              <h3>
                <BilingualText zh="實景圓形美食圖釘" zhHans="实景圆形美食图钉" en="Real-Photo Map Pins" ja="実写料理の地図ピン" ko="실사 음식 지도 핀" />
              </h3>
              <p>
                <BilingualText
                  zh="不再是一堆分不清誰是誰的愛心紅點，滑開地圖一眼看到想吃的那碗麵。"
                  zhHans="不再是一堆分不清谁是谁的爱心红点，滑开地图一眼看到想吃的那碗面。"
                  en="Replace generic hearts with actual dish photos so every pin reminds you why you saved it."
                  ja="見分けがつかないピンではなく、料理写真で直感的に選べます。"
                  ko="구분 안 되는 하트 핀 대신 실제 음식 사진으로 먹고 싶은 곳을 한눈에 찾으세요."
                />
              </p>
            </article>

            {/* Bento 2: Free 15 places + AI free waveform */}
            <article className="sk-bento-card">
              <div className="sk-bento-visual sk-bento-bars" aria-hidden="true">
                <span style={{ height: "34%" }} />
                <span style={{ height: "62%" }} />
                <span style={{ height: "48%" }} />
                <span style={{ height: "86%" }} />
                <span style={{ height: "72%" }} />
                <span style={{ height: "94%" }} />
                <span style={{ height: "58%" }} />
                <span style={{ height: "78%" }} />
                <span style={{ height: "44%" }} />
              </div>
              <h3>
                <BilingualText zh="免費 15 處 · AI 解析不鎖牆" zhHans="免费 15 处 · AI 解析不锁墙" en="15 Free Places · Free AI" ja="15か所無料・AI解析も無料" ko="15곳 무료 · AI 분석 무료" />
              </h3>
              <p>
                <BilingualText
                  zh="AI 連結擷取直接開放給免費版，存滿 15 處後所有收藏與印章依然永久保留，Pro 提供 7 天免費試用。"
                  zhHans="AI 链接提取直接开放给免费版，存满 15 处后所有收藏与印章依然永久保留，Pro 提供 7 天免费试用。"
                  en="AI link extraction is included free and never locked behind a paywall. Saved pins stay forever, with a 7-day free Pro trial."
                  ja="AIリンク解析は無料版から利用可能。15か所に達しても既存データは消えず、Pro は7日間無料体験できます。"
                  ko="AI 링크 추출이 무료 플랜에 포함되며 15곳을 채워도 모든 기록이 유지됩니다. Pro는 7일 무료 체험을 제공합니다."
                />
              </p>
            </article>

            {/* Bento 3: Ribbon verifying exact branch */}
            <article className="sk-bento-card">
              <div className="sk-bento-visual sk-bento-ribbon" aria-hidden="true">
                <span className="sk-ribbon-pill">threads.net/…</span>
                <span className="sk-ribbon-band">Savvy AI</span>
                <span className="sk-ribbon-pill sk-ribbon-pill--done">✓ 信義本店</span>
              </div>
              <h3>
                <BilingualText zh="精準鎖定正確分店" zhHans="精准锁定正确分店" en="Exact Branch Matching" ja="正確な支店を自動特定" ko="정확한 지점 자동 매칭" />
              </h3>
              <p>
                <BilingualText
                  zh="同名連鎖店不再跑錯間，自動從內文線索辨識創作者真正去的那一家分店。"
                  zhHans="同名连锁店不再跑错间，自动从内文线索辨识创作者真正去的那一家分店。"
                  en="Reads post clues to pinpoint the exact neighborhood branch instead of dropping the wrong chain."
                  ja="投稿文のヒントから、チェーン店でも本当に紹介された支店を特定します。"
                  ko="게시물 단서를 읽어 프랜차이즈도 크리에이터가 간 정확한 지점으로 저장합니다."
                />
              </p>
            </article>

            {/* Bento 4: Real Build 253 iOS App Screen Switcher */}
            <article className="sk-bento-card sk-bento-card--device">
              <div className="sk-bento-device-head">
                <h3>
                  <BilingualText zh="真實 iOS App 畫面" zhHans="真实 iOS App 画面" en="Real iOS App Screens" ja="実際の iOS アプリ画面" ko="실제 iOS 앱 화면" />
                </h3>
                <div className="sk-mini-tabs" role="tablist" aria-label={pickLang(ARIA_TEXT.craftTabs, lang)}>
                  {CRAFT_SCREENS.map((screen, idx) => {
                    const selected = idx === activeCraftIdx;
                    return (
                      <button
                        key={screen.id}
                        ref={(el) => {
                          craftTabRefs.current[idx] = el;
                        }}
                        type="button"
                        role="tab"
                        id={`craft-tab-${screen.id}`}
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        className={selected ? "sk-mini-tab is-active" : "sk-mini-tab"}
                        onClick={() => setActiveCraftIdx(idx)}
                        onKeyDown={(e) =>
                          handleTabKeyDown(e, idx, CRAFT_SCREENS.length, setActiveCraftIdx, craftTabRefs)
                        }
                      >
                        {pickLang(screen.tabLabel, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="sk-bento-phone-wrap">
                <img
                  key={activeCraft.id}
                  src={activeCraft.src}
                  width={640}
                  height={1391}
                  alt={pickLang(activeCraft.alt, lang)}
                  loading="lazy"
                />
              </div>
            </article>

            {/* Bento 5: Zero Ads & Zero Background GPS */}
            <article className="sk-bento-card">
              <div className="sk-bento-visual sk-bento-privacy" aria-hidden="true">
                <div className="sk-privacy-ring sk-privacy-ring--outer">
                  <div className="sk-privacy-ring sk-privacy-ring--inner">
                    <span>0 GPS</span>
                  </div>
                </div>
              </div>
              <h3>
                <BilingualText zh="零業配 · 零背景定位" zhHans="零业配 · 零后台定位" en="Zero Ads · Zero Tracking" ja="広告ゼロ・常時追跡ゼロ" ko="광고 제로 · 백그라운드 추적 제로" />
              </h3>
              <p>
                <BilingualText
                  zh="不收店家買榜、不在背景偷偷讀取位置；只在你按「我到了」那一秒確認一次距離。"
                  zhHans="不收店铺买榜、不在后台偷偷读取位置；只在你点「我到了」那一秒确认一次距离。"
                  en="No paid placements, no passive GPS logging. Distance is checked once only when you tap Arrived."
                  ja="ステマなし、バックグラウンド位置取得なし。「着いた」を押した瞬間だけ距離を確認します。"
                  ko="광고 노출도, 백그라운드 위치 추적도 없습니다. 도착을 누른 순간에만 1회 확인합니다."
                />
              </p>
            </article>

            {/* Bento 6: Highlighted Accent CTA Card (exact 00:14 bottom-right card) */}
            <article className="sk-bento-card sk-bento-card--cta">
              <div className="sk-bento-cta-icon">
                <SavvyInlineBadge variant="light" />
              </div>
              <h3>
                <BilingualText
                  zh="從今天起，把刷到的好店真的吃過"
                  zhHans="从今天起，把刷到的好店真的吃过"
                  en="Turn your saved list into real city walks"
                  ja="今日から、見つけたお店を本当に巡ろう"
                  ko="오늘부터 저장한 맛집을 진짜 걸어보세요"
                />
              </h3>
              <p>
                <BilingualText
                  zh="繁簡英日韓 5 語支援，現在免費預購或搶先下載 TestFlight。"
                  zhHans="繁简英日韩 5 语支持，现在免费预订或抢先下载 TestFlight。"
                  en="Supports 5 languages on iOS. Pre-order free or try TestFlight today."
                  ja="5言語対応の iOS アプリ。無料予約または TestFlight ですぐ体験できます。"
                  ko="5개 언어 지원 iOS 앱. 지금 무료 사전 예약하거나 TestFlight로 체험하세요."
                />
              </p>
              <a
                className="sk-btn-dark"
                href={APP_STORE_URL}
                data-swap="appstore-url"
                target="_blank"
                rel="noopener noreferrer"
              >
                <BilingualText
                  zh="App Store 免費預購 →"
                  zhHans="App Store 免费预订 →"
                  en="Pre-order Free →"
                  ja="無料で予約する →"
                  ko="무료 사전 예약 →"
                />
              </a>
            </article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. COMPARISON TABLE: Savvy vs Traditional Saving (exact 00:16 cadence)
          ===================================================================== */}
      <section className="sk-section" aria-labelledby="sk-compare-heading">
        <div className="sl-container">
          <header className="sk-section-head">
            <span className="sk-pill-tag">
              <BilingualText zh="Savvy vs 傳統做法" zhHans="Savvy vs 传统做法" en="Savvy vs Others" ja="Savvy と従来の方法" ko="Savvy vs 기존 방식" />
            </span>
            <h2 id="sk-compare-heading" className="sk-section-title">
              <BilingualText zh="為什麼比截圖和一般地圖 " zhHans="为什么比截图和普通地图 " en="Why Savvy Beats " ja="スクショや通常マップより " ko="스크린샷과 일반 지도보다 " />
              <SavvyInlineBadge variant="accent" />
              <span className="sk-title-accent">
                <BilingualText zh="更好用" zhHans="更好用" en="Old Map Lists" ja="使いやすい理由" ko="훨씬 편한 이유" />
              </span>
            </h2>
          </header>

          <div className="sk-compare-wrap">
            <div className="sk-compare-table" role="table" aria-label="Savvy comparison">
              <div className="sk-compare-row sk-compare-row--head" role="row">
                <div className="sk-compare-cell sk-compare-cell--feat" role="columnheader">
                  <BilingualText zh="日常探店需求" zhHans="日常探店需求" en="Features" ja="機能" ko="기능" />
                </div>
                <div className="sk-compare-cell sk-compare-cell--others" role="columnheader">
                  <BilingualText zh="截圖／一般地圖" zhHans="截图／普通地图" en="Others" ja="従来の保存" ko="기존 방식" />
                </div>
                <div className="sk-compare-cell sk-compare-cell--savvy sk-compare-cell--savvy-top" role="columnheader">
                  <span className="sk-savvy-col-wordmark" translate="no">Savvy</span>
                </div>
              </div>

              {COMPARE_ROWS.map((row, idx) => {
                const isLast = idx === COMPARE_ROWS.length - 1;
                return (
                  <div className="sk-compare-row" role="row" key={row.id}>
                    <div className="sk-compare-cell sk-compare-cell--feat" role="cell">
                      <BilingualText
                        zh={row.zh}
                        zhHans={row.zhHans}
                        en={row.en}
                        ja={row.ja}
                        ko={row.ko}
                      />
                    </div>
                    <div className="sk-compare-cell sk-compare-cell--others" role="cell">
                      <span className="sk-mark-muted" aria-label="No">
                        <CrossIcon />
                      </span>
                    </div>
                    <div
                      className={`sk-compare-cell sk-compare-cell--savvy${isLast ? " sk-compare-cell--savvy-bottom" : ""}`}
                      role="cell"
                    >
                      <span className="sk-mark-savvy" aria-label="Yes">
                        <CheckIcon />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. 3-STEP EFFORTLESS FLOW STACK (exact 00:18 cadence + live interactive demo)
          ===================================================================== */}
      <section className="sk-section" aria-labelledby="sk-steps-heading">
        <div className="sl-container">
          <header className="sk-section-head">
            <span className="sk-pill-tag">
              <BilingualText zh="三步上手" zhHans="三步上手" en="How It Works" ja="使い方" ko="사용 방법" />
            </span>
            <h2 id="sk-steps-heading" className="sk-section-title">
              <BilingualText zh="從滑到貼文到推門，只要 " zhHans="从刷到帖子到推门，只要 " en="From Scroll To Table In " ja="投稿から入店まで " ko="게시물 발견부터 방문까지 " />
              <SavvyInlineBadge variant="accent" />
              <span className="sk-title-accent">
                <BilingualText zh="3 個步驟" zhHans="3 个步骤" en="3 Simple Steps" ja="3 ステップ" ko="3단계" />
              </span>
            </h2>
          </header>

          <div className="sk-steps-stack">
            {/* Step 01: Radial Platform Share */}
            <article className="sk-step-card">
              <div className="sk-step-copy">
                <span className="sk-step-num" aria-hidden="true">01</span>
                <span className="sk-step-badge">STEP 1</span>
                <h3>
                  <BilingualText
                    zh="在滑社群時，按一下分享給 Savvy"
                    zhHans="在刷社交平台时，点一下分享给 Savvy"
                    en="Share any post straight to Savvy"
                    ja="SNS の共有メニューから Savvy へ送る"
                    ko="SNS 공유 시트에서 Savvy로 바로 보내기"
                  />
                </h3>
                <p>
                  <BilingualText
                    zh="滑到想吃的 IG Reels、小紅書攻略或 Threads 推薦，直接從 iOS 分享選單點 Savvy，不用跳出 App 也不用複製貼上。"
                    zhHans="刷到想吃的 IG Reels、小红书攻略或 Threads 推荐，直接从 iOS 分享菜单点 Savvy，不用跳出 App 也不用复制粘贴。"
                    en="Spot a great restaurant on Instagram, RedNote, or Threads? Send it straight from the iOS Share Sheet without leaving your feed."
                    ja="気になる投稿を見つけたら iOS 共有シートからワンタップで送信。アプリを行き来する手間はありません。"
                    ko="인스타그램, 샤오홍슈, Threads에서 마음에 드는 가게를 보면 앱을 나가지 않고 iOS 공유 메뉴로 바로 저장하세요."
                  />
                </p>
              </div>
              <div className="sk-step-visual sk-step-radial" aria-hidden="true">
                <span className="sk-radial-chip sk-radial-chip--1">IG</span>
                <span className="sk-radial-chip sk-radial-chip--2">小紅書</span>
                <span className="sk-radial-chip sk-radial-chip--3">Threads</span>
                <span className="sk-radial-chip sk-radial-chip--4">TikTok</span>
                <span className="sk-radial-chip sk-radial-chip--5">Web</span>
                <div className="sk-radial-hub">
                  <SavvyInlineBadge variant="accent" />
                </div>
              </div>
            </article>

            {/* Step 02: Interactive Live Post -> Pin + Taxi Card Demo */}
            <article className="sk-step-card">
              <div className="sk-step-copy">
                <span className="sk-step-num" aria-hidden="true">02</span>
                <span className="sk-step-badge">STEP 2</span>
                <h3>
                  <BilingualText
                    zh="自動辨識分店，釘上實景圖釘與地址卡"
                    zhHans="自动辨识分店，钉上实景图钉与地址卡"
                    en="Auto-pin exact branch & taxi card"
                    ja="支店を自動特定して地図ピン＆住所カード化"
                    ko="정확한 지점 자동 인식 및 택시 주소 카드"
                  />
                </h3>
                <p>
                  <BilingualText
                    zh="點右邊的範例貼文試試看：保留原出處、標好鄰近捷運站，還能一鍵切換「給司機看」大字卡。"
                    zhHans="点右边的范例帖子试试看：保留原出处、标好邻近地铁站，还能一键切换「给司机看」大字卡。"
                    en="Try the live posts on the right: keeps the creator link, maps nearby transit, and flips into a driver card."
                    ja="右のサンプル投稿を選んで体験：元投稿と最寄り駅を保持し、運転手向け住所カードもすぐ表示できます。"
                    ko="오른쪽 예시 게시물을 눌러보세요. 원문 출처와 가까운 역을 정리하고 기사님 주소 카드로 바로 전환됩니다."
                  />
                </p>
                <div className="sk-demo-pills" role="tablist" aria-label={pickLang(ARIA_TEXT.demoTabs, lang)}>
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
                        tabIndex={selected ? 0 : -1}
                        className={selected ? "sk-demo-pill is-active" : "sk-demo-pill"}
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
              </div>

              <div className="sk-step-visual sk-step-interactive">
                <div className="sk-live-place-card">
                  <div className="sk-live-source">
                    <span>{activeClue.platform} · {activeClue.handle}</span>
                    <code>{activeClue.urlPreview}</code>
                  </div>
                  <p className="sk-live-quote">
                    <BilingualText {...activeClue.quote} />
                  </p>
                  <div className="sk-live-parsed">
                    <img
                      src={activeClue.photo}
                      width={64}
                      height={64}
                      alt={pickLang(activeClue.photoAlt, lang)}
                      loading="lazy"
                    />
                    <div>
                      <strong><BilingualText {...activeClue.shopName} /></strong>
                      <span><BilingualText {...activeClue.transitLine} /></span>
                    </div>
                  </div>
                  <div className="sk-live-switch-row">
                    <span id="sl-driver-switch-label">
                      <BilingualText
                        zh="預覽「給司機看」放大地址卡"
                        zhHans="预览「给司机看」放大地址卡"
                        en="Preview full-width driver card"
                        ja="「運転手に見せる」カードをプレビュー"
                        ko="「기사님께 보여주기」 카드 미리보기"
                      />
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showDriverCard}
                      aria-labelledby="sl-driver-switch-label"
                      className="sl-switch"
                      onClick={() => setShowDriverCard((prev) => !prev)}
                    >
                      <span className="sl-switch-thumb" aria-hidden="true" />
                    </button>
                  </div>
                  {showDriverCard && (
                    <div className="sl-driver-card">
                      <p className="sl-driver-card-address">{activeClue.driverAddress}</p>
                      <p className="sl-driver-card-note">
                        <BilingualText {...activeClue.driverInstruction} />
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </article>

            {/* Step 03: Interactive One-Tap "I'm Here" Arrival Stamp */}
            <article className="sk-step-card">
              <div className="sk-step-copy">
                <span className="sk-step-num" aria-hidden="true">03</span>
                <span className="sk-step-badge">STEP 3</span>
                <h3>
                  <BilingualText
                    zh="走到門口按「我到了」，蓋下彩色郵票"
                    zhHans="走到门口点「我到了」，盖下彩色邮票"
                    en="Tap Arrived on site to stamp your visit"
                    ja="お店に着いたら「着いた」で切手スタンプ"
                    ko="도착해서 ‘도착했어요’ 탭 한 번으로 스탬프 완성"
                  />
                </h3>
                <p>
                  <BilingualText
                    zh="灰階虛線收藏瞬間變成彩色齒孔郵票，收進你的城市散步護照。不開背景定位，只在按下那一秒單次確認。"
                    zhHans="灰阶虚线收藏瞬间变成彩色齿孔邮票，收进你的城市漫步护照。不开后台定位，只在按下那一秒单次确认。"
                    en="Your dashed grayscale save snaps into a full-color scalloped stamp inside your walk passport, with zero background GPS."
                    ja="モノクロの点線カードがカラーの切手記録へ。バックグラウンド追跡なしで、押した瞬間だけ距離確認します。"
                    ko="흑백 점선 카드가 컬러 우표 기록으로 바뀝니다. 백그라운드 추적 없이 탭한 순간에만 1회 확인합니다."
                  />
                </p>
                <button
                  type="button"
                  className={isStamped ? "sl-btn-stamp is-stamped" : "sl-btn-stamp"}
                  aria-pressed={isStamped}
                  onClick={handleToggleStamp}
                >
                  {isStamped ? (
                    <BilingualText
                      zh="✓ 已蓋下「我到了」印章 · 再試一次"
                      zhHans="✓ 已盖下「我到了」印章 · 再试一次"
                      en="✓ Stamped arrived · Reset demo"
                      ja="✓ スタンプ済み · もう一度試す"
                      ko="✓ 스탬프 완료 · 다시 체험"
                    />
                  ) : (
                    <BilingualText
                      zh="按一下「我到了」蓋章試玩"
                      zhHans="点一下「我到了」盖章试玩"
                      en="Try tapping I’m here"
                      ja="「着いた」を押して体験"
                      ko="‘도착했어요’ 눌러 체험하기"
                    />
                  )}
                </button>
              </div>

              <div className="sk-step-visual sk-step-stamp-visual">
                <div className={isStamped ? "sk-stamp-card is-stamped" : "sk-stamp-card"}>
                  <div className="sk-stamp-photo-box">
                    <img
                      src={activeClue.photo}
                      width={activeClue.photoWidth}
                      height={activeClue.photoHeight}
                      alt={pickLang(activeClue.photoAlt, lang)}
                      loading="lazy"
                    />
                    {isStamped && (
                      <ArrivalStampSeal
                        key={`${activeClue.id}-${stampAnimKey}`}
                        code={activeClue.stampCode}
                        lang={lang}
                      />
                    )}
                  </div>
                  <div className="sk-stamp-foot">
                    <strong><BilingualText {...activeClue.shopName} /></strong>
                    <span className={isStamped ? "sk-stamp-status is-stamped" : "sk-stamp-status"}>
                      {isStamped ? (
                        <BilingualText zh="✓ 去過" zhHans="✓ 去过" en="✓ Visited" ja="✓ 訪問済み" ko="✓ 다녀옴" />
                      ) : (
                        <BilingualText zh="○ 想去" zhHans="○ 想去" en="○ Want to go" ja="○ 行きたい" ko="○ 가고 싶음" />
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. CURATED FAQS ACCORDION (exact 00:30 cadence)
          ===================================================================== */}
      <section className="sk-section" aria-labelledby="sk-faq-heading">
        <div className="sl-container sk-faq-container">
          <header className="sk-section-head">
            <span className="sk-pill-tag">
              <BilingualText zh="常見問題" zhHans="常见问题" en="FAQs" ja="よくある質問" ko="자주 묻는 질문" />
            </span>
            <h2 id="sk-faq-heading" className="sk-section-title">
              <BilingualText zh="常見 " zhHans="常见 " en="Curated " ja="よくある " ko="자주 묻는 " />
              <SavvyInlineBadge variant="accent" />
              <span className="sk-title-accent">
                <BilingualText zh="問題" zhHans="问题" en="Questions" ja="ご質問" ko="질문" />
              </span>
            </h2>
          </header>

          <div className="sl-faq-list">
            <details className="sl-faq-item" open>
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
                    zh="一般地圖存滿 200 個愛心後，往往忘記是誰推薦、必點哪道菜。Savvy 永久保留原始社群貼文與創作者出處，用圓形食物實景圖釘呈現，並把「想去」跟「去過」的散步郵票清楚分開。"
                    zhHans="普通地图存满 200 个爱心后，往往忘记是谁推荐、必点哪道菜。Savvy 永久保留原始社交帖子与创作者出处，用圆形食物实景图钉呈现，并把「想去」跟「去过」的漫步邮票清楚分开。"
                    en="Standard map pins quickly turn into hundreds of anonymous hearts where you forget who recommended the spot or what to order. Savvy keeps the original social post attached, renders real food photo pins, and separates saved clues from stamped visits."
                    ja="通常のピンは増えると誰のおすすめか忘れがちです。Savvy は元投稿を保持したまま料理写真ピンで表示し、「行きたい」と「行った」切手記録をきれいに分けます。"
                    ko="일반 지도는 저장이 쌓이면 누가 추천했는지 잊기 쉽습니다. Savvy는 원문 게시물을 함께 보관하고 음식 사진 핀과 방문 스탬프를 깔끔하게 구분합니다."
                  />
                </p>
              </div>
            </details>

            <details className="sl-faq-item">
              <summary className="sl-faq-summary">
                <span>
                  <BilingualText
                    zh="支援哪些社群平台的連結？"
                    zhHans="支持哪些社交平台的链接？"
                    en="Which social platforms and links are supported?"
                    ja="どのSNSリンクに対応していますか？"
                    ko="어떤 SNS 링크를 지원하나요?"
                  />
                </span>
                <PlusIcon />
              </summary>
              <div className="sl-faq-answer">
                <p>
                  <BilingualText
                    zh="支援 Instagram、小紅書、Threads、抖音與一般網頁文章連結；透過 iOS 分享選單即可直接傳進 Savvy，也可以手動貼上連結。"
                    zhHans="支持 Instagram、小红书、Threads、抖音与普通网页文章链接；通过 iOS 分享菜单即可直接传进 Savvy，也可以手动粘贴链接。"
                    en="Instagram, RedNote (Xiaohongshu), Threads, TikTok, and standard web links. Send links straight from the iOS Share Sheet or paste them directly inside Savvy."
                    ja="Instagram、RED（小紅書）、Threads、TikTok、一般的なウェブ記事のリンクに対応。iOSの共有シートから直接送ることも、手動貼り付けも可能です。"
                    ko="Instagram, 샤오홍슈, Threads, TikTok 및 일반 웹 링크를 지원합니다. iOS 공유 시트에서 바로 보내거나 앱 안에 직접 붙여넣을 수 있습니다."
                  />
                </p>
              </div>
            </details>

            <details className="sl-faq-item">
              <summary className="sl-faq-summary">
                <span>
                  <BilingualText
                    zh="免費版 15 個地點存滿後會怎樣？AI 功能需要升級 Pro 嗎？"
                    zhHans="免费版 15 个地点存满后会怎样？AI 功能需要升级 Pro 吗？"
                    en="What happens at 15 free places, and is AI a Pro feature?"
                    ja="無料版の15か所上限に達するとどうなりますか？AIはPro限定ですか？"
                    ko="무료 15곳 한도에 도달하면 어떻게 되나요? AI는 Pro 전용인가요?"
                  />
                </span>
                <PlusIcon />
              </summary>
              <div className="sl-faq-answer">
                <p>
                  <BilingualText
                    zh="AI 社群連結與地點擷取在免費版就能用，不是 Pro 付費牆功能。存滿 15 個地點後所有收藏、心得與去過印章都會完整保留，你隨時可以檢視或透過 7 天免費試用升級 Pro 解除上限。"
                    zhHans="AI 社交链接与地点提取在免费版就能用，不是 Pro 付费墙功能。存满 15 个地点后所有收藏、心得与去过印章都会完整保留，你随时可以查看或通过 7 天免费试用升级 Pro 解除上限。"
                    en="AI link and place extraction is included in Free and is not a Pro-only feature. When you reach 15 saved places, every place, entry, and stamp stays intact. Upgrade to Pro with a 7-day free trial whenever you want unlimited places."
                    ja="AI によるリンク・店舗抽出は無料版から利用でき、Pro 限定ではありません。15か所に達しても既存データはすべて保持され、無制限保存が必要なときだけ7日間無料体験付き Pro にアップグレードできます。"
                    ko="AI 링크 및 장소 추출은 무료 플랜에 포함되며 Pro 전용 기능이 아닙니다. 15곳을 채워도 모든 저장 장소와 스탬프가 그대로 유지되며, 무제한 저장이 필요할 때 7일 무료 체험으로 Pro에 업그레이드하시면 됩니다."
                  />
                </p>
              </div>
            </details>

            <details className="sl-faq-item">
              <summary className="sl-faq-summary">
                <span>
                  <BilingualText
                    zh="按「我到了」會在背景一直開著 GPS 嗎？"
                    zhHans="点「我到了」会在后台一直开着 GPS 吗？"
                    en="Does tapping I’m here run background GPS tracking?"
                    ja="「着いた」機能はバックグラウンドでGPSを追跡しますか？"
                    ko="‘도착했어요’ 기능은 백그라운드에서 GPS를 추적하나요?"
                  />
                </span>
                <PlusIcon />
              </summary>
              <div className="sl-faq-answer">
                <p>
                  <BilingualText
                    zh="不會。Savvy 完全沒有背景定位追蹤，只在你主動按下「我到了」的那一秒做單次距離確認，也不會把你的 GPS 座標寫入紀錄。"
                    zhHans="不会。Savvy 完全没有后台定位追踪，只在你主动点击「我到了」的那一秒做单次距离确认，也不会把你的 GPS 坐标写入记录。"
                    en="No. Savvy has zero background GPS tracking. It checks proximity once only at the moment you tap Arrived, and never logs GPS coordinates."
                    ja="いいえ。バックグラウンド追跡は一切行わず、「着いた」を押した瞬間だけ一度距離を確認します。GPS座標も保存しません。"
                    ko="아니요. Savvy는 백그라운드 위치 추적을 하지 않으며, ‘도착했어요’를 누른 순간에만 한 번 거리를 확인하고 좌표를 저장하지 않습니다."
                  />
                </p>
              </div>
            </details>

            <details className="sl-faq-item">
              <summary className="sl-faq-summary">
                <span>
                  <BilingualText
                    zh="如何預購或用 TestFlight 搶先試用 Savvy？"
                    zhHans="如何预订或用 TestFlight 抢先试用 Savvy？"
                    en="How do I pre-order or try Savvy on TestFlight?"
                    ja="App Store 予約や TestFlight 先行テストの参加方法は？"
                    ko="App Store 사전 예약 및 TestFlight 체험은 어떻게 하나요?"
                  />
                </span>
                <PlusIcon />
              </summary>
              <div className="sl-faq-answer">
                <p>
                  <BilingualText zh="你可以前往 " zhHans="你可以前往 " en="Pre-order for free on the " ja="" ko="" />
                  <a
                    href={APP_STORE_URL}
                    data-swap="appstore-url"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <BilingualText
                      zh="Apple App Store 免費預購 Savvy"
                      zhHans="Apple App Store 免费预订 Savvy"
                      en="Apple App Store"
                      ja="Apple App Store で無料予約"
                      ko="Apple App Store 무료 사전 예약"
                    />
                  </a>
                  <BilingualText
                    zh="（正式上架日自動下載）；如果想今天先安裝體驗，可直接加入 "
                    zhHans="（正式上线日自动下载）；如果想今天先安装体验，可直接加入 "
                    en=" (downloads automatically on launch day), or install today via "
                    ja="（公開日に自動ダウンロード）できるほか、今すぐ試したい方は "
                    ko=" (출시일 자동 다운로드) 또는 지금 바로 "
                  />
                  <a
                    href={TESTFLIGHT_URL}
                    data-swap="testflight-url"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <BilingualText
                      zh="iOS TestFlight 公開測試"
                      zhHans="iOS TestFlight 公开测试"
                      en="iOS TestFlight"
                      ja="iOS TestFlight"
                      ko="iOS TestFlight"
                    />
                  </a>
                  <BilingualText zh=" 或在 " zhHans=" 或在 " en=" or " ja="、または " ko=" 및 " />
                  <a href={hrefWithLang("/earlyaccess", lang)}>/earlyaccess</a>
                  <BilingualText zh=" 領取邀請連結。" zhHans=" 获取邀请链接。" en=" to get your invite link." ja=" からご参加いただけます。" ko="에서 초대 링크를 받으세요." />
                </p>
              </div>
            </details>
          </div>
        </div>
      </section>

      {/* =====================================================================
          7. CLOSING FULL-WIDTH ACCENT CTA BANNER + TESTFLIGHT / QR HANDOFF
          ===================================================================== */}
      <section className="sk-section sk-section--finale" aria-label="Download Savvy">
        <div className="sl-container">
          <div className="sk-cta-banner">
            <span className="sk-cta-orb sk-cta-orb--tl" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </span>
            <span className="sk-cta-orb sk-cta-orb--tr" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </span>
            <span className="sk-cta-orb sk-cta-orb--bl" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
              </svg>
            </span>
            <span className="sk-cta-orb sk-cta-orb--br" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </span>

            <span className="sk-cta-pill">
              <BilingualText
                zh="iOS · 免費存 15 處 · 7 天 Pro 試用"
                zhHans="iOS · 免费存 15 处 · 7 天 Pro 试用"
                en="iOS · 15 Free Spots · 7-Day Pro Trial"
                ja="iOS · 15か所無料・Pro 7日間無料体験"
                ko="iOS · 15곳 무료 · Pro 7일 무료 체험"
              />
            </span>
            <h2>
              <BilingualText zh="把刷到的好店，收進 " zhHans="把刷到的好店，收进 " en="Unlock Your Pocket Map With " ja="見つけたお店を " ko="저장한 맛집을 " />
              <SavvyInlineBadge variant="light" />
              <span translate="no"> Savvy</span>
            </h2>
            <p>
              <BilingualText
                zh="免費預購正式版，或直接在下方掃碼／留下 Email 今天就開始用 TestFlight。"
                zhHans="免费预订正式版，或直接在下方扫码／留下 Email 今天就开始用 TestFlight。"
                en="Pre-order free on the App Store, or scan below to try TestFlight on your iPhone today."
                ja="App Store で無料予約するか、下の QR・メールから今すぐ TestFlight でお試しください。"
                ko="App Store에서 무료 사전 예약하거나 아래 QR·이메일로 오늘 바로 TestFlight를 시작하세요."
              />
            </p>
            <a
              className="sk-btn-dark sk-btn-dark--lg"
              href={APP_STORE_URL}
              data-swap="appstore-url"
              target="_blank"
              rel="noopener noreferrer"
            >
              <BilingualText
                zh="App Store 免費預購 →"
                zhHans="App Store 免费预订 →"
                en="Pre-order on App Store →"
                ja="App Store で無料予約 →"
                ko="App Store 무료 사전 예약 →"
              />
            </a>
          </div>

          <div className="sk-early-wrap">
            <EarlyAccessFormCard sectionId="early-access" inputRef={emailInputRef} />
          </div>
        </div>
      </section>
    </main>
  );
}

/* ============================================================================
   Dedicated /earlyaccess Page Client
   ============================================================================ */

export function EarlyAccessPageClient() {
  const { lang } = useSiteLang();

  return (
    <main className="sl-ea-page" id="main-content">
      <DocumentTitleSync
        zh="加入 Savvy TestFlight 搶先測試 · App Store 免費預購"
        zhHans="加入 Savvy TestFlight 抢先测试 · App Store 免费预订"
        en="Savvy Early Access: Try on TestFlight & Pre-Order on App Store"
        ja="Savvy 先行テスト参加 · TestFlight & App Store 予約"
        ko="Savvy 얼리 액세스 · TestFlight 체험 및 App Store 사전 예약"
      />

      <a className="sl-ea-back" href={hrefWithLang("/", lang)}>
        <BilingualText
          zh="← 回到 Savvy iOS App 介紹"
          zhHans="← 返回 Savvy iOS App 介绍"
          en="← Back to Savvy iOS App"
          ja="← Savvy iOS アプリ紹介へ戻る"
          ko="← Savvy iOS 앱 소개로 돌아가기"
        />
      </a>

      <section className="sl-ea-hero" aria-labelledby="sl-ea-title">
        <div>
          <h1 id="sl-ea-title">
            <BilingualText
              zh="搶先試用 Savvy，把連結存成你的地圖。"
              zhHans="抢先试用 Savvy，把链接存成你的地图。"
              en="Try Savvy early and turn links into your map."
              ja="Savvy をいち早く体験し、リンクを自分の地図へ。"
              ko="Savvy를 먼저 써보고 링크를 나만의 지도로 만드세요."
            />
          </h1>

          <ul className="sl-ea-points">
            <li>
              <CheckIcon />
              <span>
                <BilingualText
                  zh="免費版保存 15 個已確認地點，AI 連結解析完全免費"
                  zhHans="免费版保存 15 个已确认地点，AI 链接解析完全免费"
                  en="15 free confirmed saved places with AI extraction included free"
                  ja="確認済みスポット 15 か所まで無料・AI リンク解析も無料"
                  ko="확인된 장소 15곳 무료 저장 · AI 링크 분석 무료 포함"
                />
              </span>
            </li>
            <li>
              <CheckIcon />
              <span>
                <BilingualText
                  zh="「我到了」單次確認蓋章，零背景定位追蹤"
                  zhHans="「我到了」单次确认盖章，零后台定位追踪"
                  en="One-tap arrival stamp with zero background GPS tracking"
                  ja="ワンタップ到着スタンプ・バックグラウンド追跡ゼロ"
                  ko="원탭 도착 스탬프 · 백그라운드 위치 추적 없음"
                />
              </span>
            </li>
            <li>
              <CheckIcon />
              <span>
                <BilingualText
                  zh="支援 IG、小紅書、Threads 連結與 5 國介面語言"
                  zhHans="支持 IG、小红书、Threads 链接与 5 国界面语言"
                  en="Supports IG, RedNote, and Threads links in 5 languages"
                  ja="IG・小紅書・Threads リンクと 5 言語インターフェースに対応"
                  ko="IG, 샤오홍슈, Threads 링크 및 5개 언어 지원"
                />
              </span>
            </li>
          </ul>
        </div>

        <div className="sl-ea-preview">
          <figure className="sl-craft-device">
            <img
              src="/trips/assets/app/v9-saved-wall.webp"
              width={640}
              height={1391}
              fetchPriority="high"
              alt={pickLang(
                {
                  "zh-Hant": "Savvy iOS 收藏照片牆實機預覽",
                  "zh-Hans": "Savvy iOS 收藏照片墙实机预览",
                  en: "Savvy iOS saved places photo wall preview",
                  ja: "Savvy iOS 保存スポット写真ウォールプレビュー",
                  ko: "Savvy iOS 저장 장소 포토월 미리보기",
                },
                lang,
              )}
            />
          </figure>
        </div>
      </section>

      <section aria-label="TestFlight Early Access">
        <EarlyAccessFormCard guideSlug="earlyaccess" sectionId="early-access" />
      </section>
    </main>
  );
}
