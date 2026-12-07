import type { Metadata } from "next";
import TestList from "../TestList";
import { SAVVY_SOCIAL_LINKS } from "../../lib/test-list-email.mjs";
import { SITE_ORIGIN } from "../../lib/site-content";
import "./earlyaccess.css";

const PAGE_URL = `${SITE_ORIGIN}/earlyaccess`;
const PAGE_TITLE = "加入 Savvy iOS Beta 測試 · Early Access";
const PAGE_DESCRIPTION =
  "留下 Email 立即取得 Savvy iOS TestFlight 試用邀請連結。免費收藏 100 個口袋地點，並享有每日 10 次 Savvy AI 行程對話。";

const STEPS = [
  {
    num: "01",
    zh: "分享 IG / Threads / Google Maps 連結或截圖，一鍵存點到私人收藏",
    en: "Share any IG, Threads, or Google Maps link or screenshot to save it privately",
  },
  {
    num: "02",
    zh: "在私人 Apple Maps 上一眼查看所有口袋名單與城市分組",
    en: "See every saved spot organized by city on your private Apple Maps",
  },
  {
    num: "03",
    zh: "點右下角 Savvy AI 圓形頭像，直接把收藏排出順路行程",
    en: "Tap the Savvy AI orb in the bottom-right corner to turn saved spots into a route",
  },
] as const;

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: PAGE_URL,
    siteName: "Savvy",
    locale: "zh_Hant_TW",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Savvy iOS Beta Early Access" }],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: ["/og.png"],
  },
};

export default function EarlyAccessPage() {
  return (
    <main className="earlyaccess-page">
      <div className="earlyaccess-shell">
        <div className="earlyaccess-card">
          <TestList inline guideSlug="earlyaccess" />

          <section className="earlyaccess-steps" aria-labelledby="earlyaccess-steps-heading">
            <p id="earlyaccess-steps-heading" className="earlyaccess-section-label">
              <span className="zh" lang="zh-Hant">3 步快速上手</span>
              <span className="en" lang="en">3 STEPS TO START</span>
            </p>
            <ol className="earlyaccess-step-list">
              {STEPS.map((step) => (
                <li key={step.num}>
                  <span className="earlyaccess-step-num">{step.num}</span>
                  <span className="earlyaccess-step-copy">
                    <span className="zh" lang="zh-Hant">{step.zh}</span>
                    <span className="en" lang="en">{step.en}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="earlyaccess-social" aria-labelledby="earlyaccess-social-heading">
            <p id="earlyaccess-social-heading" className="earlyaccess-social-lead">
              <span className="zh" lang="zh-Hant">追蹤最新更新或私訊回饋：</span>
              <span className="en" lang="en">Follow updates or DM us feedback:</span>
            </p>
            <div className="earlyaccess-social-pills">
              {SAVVY_SOCIAL_LINKS.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="earlyaccess-social-pill"
                >
                  <img
                    src={`/assets/social/${item.id}.png`}
                    width={14}
                    height={14}
                    alt=""
                    className="earlyaccess-social-icon"
                  />
                  <span>{item.label}</span>
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
