"use client";

import {
  ABOUT_EDITORIAL_STEPS_BY_LOCALE,
  ABOUT_FAQ_BY_LOCALE,
  ABOUT_KEY_FACTS_BY_LOCALE,
  infoPagesByLang,
  SITE_ORIGIN,
  type InfoPageKey,
} from "../lib/site-content";
import { hrefWithLang, pickLang } from "./site";
import { DocumentTitleSync, useSiteLang } from "./SiteChrome";

const LINK_LABELS = {
  support: {
    "zh-Hant": "Savvy 支援",
    "zh-Hans": "Savvy 支持",
    en: "Savvy Support",
    ja: "Savvy サポート",
    ko: "Savvy 고객지원",
  },
  privacy: {
    "zh-Hant": "隱私權政策",
    "zh-Hans": "隐私政策",
    en: "Privacy",
    ja: "プライバシー",
    ko: "개인정보처리방침",
  },
  terms: {
    "zh-Hant": "服務條款",
    "zh-Hans": "服务条款",
    en: "Terms",
    ja: "利用規約",
    ko: "이용약관",
  },
  guides: {
    "zh-Hant": "繁體中文指南",
    "zh-Hans": "繁体中文指南",
    en: "Guides (zh-Hant)",
    ja: "整理ガイド（繁体字）",
    ko: "정리 가이드 (번체)",
  },
  agent: {
    "zh-Hant": "Agent 說明文件",
    "zh-Hans": "Agent 说明文档",
    en: "Agent instructions",
    ja: "Agent 向け仕様",
    ko: "Agent 안내",
  },
  openapi: {
    "zh-Hant": "Savvy 公開內容 API OpenAPI 規格",
    "zh-Hans": "Savvy 公开内容 API OpenAPI 规范",
    en: "Savvy Public Content API OpenAPI specification",
    ja: "Savvy 公開コンテンツ API OpenAPI 仕様",
    ko: "Savvy 공개 콘텐츠 API OpenAPI 명세",
  },
  catalog: {
    "zh-Hant": "公開攻略目錄（JSON）",
    "zh-Hans": "公开攻略目录（JSON）",
    en: "Public guide catalog (JSON)",
    ja: "公開ガイド一覧（JSON）",
    ko: "공개 가이드 목록 (JSON)",
  },
  github: {
    "zh-Hant": "GitHub 上的 SAV-E-landing",
    "zh-Hans": "GitHub 上的 SAV-E-landing",
    en: "SAV-E-landing on GitHub",
    ja: "GitHub の SAV-E-landing",
    ko: "GitHub의 SAV-E-landing",
  },
} as const;

export function InfoPageClient({ name }: { name: InfoPageKey }) {
  const { lang } = useSiteLang();
  const activeLang = lang;
  const page = infoPagesByLang[activeLang][name];

  return (
    <div lang={activeLang}>
      <DocumentTitleSync
        zh={infoPagesByLang["zh-Hant"][name].title} zhHans={infoPagesByLang["zh-Hans"][name].title}
        en={infoPagesByLang.en[name].title} ja={infoPagesByLang.ja[name].title} ko={infoPagesByLang.ko[name].title}
      />
      <a className="guide-back" href={hrefWithLang("/", lang)}>
        {activeLang === "zh-Hant" ? "← 回到 Savvy" : activeLang === "zh-Hans" ? "← 返回 Savvy" : activeLang === "ja" ? "← Savvy ホームへ" : activeLang === "ko" ? "← Savvy 홈으로" : "← Back to Savvy"}
      </a>
      <h1 className="h">{page.title}</h1>
      {page.sections.map((section) =>
        section.id ? (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`}>
            <h2 id={`${section.id}-heading`}>{section.heading}</h2>
            <p>{section.text}</p>
            {section.id === "editor-jhin" && (
              <ul>{ABOUT_EDITORIAL_STEPS_BY_LOCALE[activeLang].map((step) => <li key={step}>{step}</li>)}</ul>
            )}
          </section>
        ) : (
          <div key={section.heading}><h2>{section.heading}</h2><p>{section.text}</p></div>
        ),
      )}
      {name === "about" && (
        <>
          <section aria-labelledby="about-key-facts-heading">
            <h2 id="about-key-facts-heading">
              {pickLang(
                {
                  "zh-Hant": "重點事實速查表",
                  "zh-Hans": "重点事实速查表",
                  en: "Key Facts",
                  ja: "基本情報（Key Facts）",
                  ko: "핵심 정보 (Key Facts)",
                },
                activeLang,
              )}
            </h2>
            <div style={{ overflowX: "auto", margin: "12px 0 20px" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "0.95rem",
                  textAlign: "left",
                }}
              >
                <thead>
                  <tr>
                    <th style={{ padding: "8px 12px 8px 0", borderBottom: "1px solid currentColor" }}>
                      {pickLang(
                        { "zh-Hant": "項目", "zh-Hans": "项目", en: "Attribute", ja: "項目", ko: "항목" },
                        activeLang,
                      )}
                    </th>
                    <th style={{ padding: "8px 0", borderBottom: "1px solid currentColor" }}>
                      {pickLang(
                        { "zh-Hant": "說明", "zh-Hans": "说明", en: "Verified Detail", ja: "詳細", ko: "내용" },
                        activeLang,
                      )}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ABOUT_KEY_FACTS_BY_LOCALE[activeLang].map((row) => (
                    <tr key={row.label}>
                      <th
                        scope="row"
                        style={{
                          padding: "8px 12px 8px 0",
                          borderBottom: "1px solid rgba(128,128,128,0.22)",
                          minWidth: "7rem",
                          verticalAlign: "top",
                          fontWeight: 600,
                        }}
                      >
                        {row.label}
                      </th>
                      <td
                        style={{
                          padding: "8px 0",
                          borderBottom: "1px solid rgba(128,128,128,0.22)",
                          verticalAlign: "top",
                        }}
                      >
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section aria-labelledby="about-faq-heading">
            <h2 id="about-faq-heading">
              {pickLang(
                {
                  "zh-Hant": "常見問題",
                  "zh-Hans": "常见问题",
                  en: "Frequently Asked Questions",
                  ja: "よくある質問",
                  ko: "자주 묻는 질문",
                },
                activeLang,
              )}
            </h2>
            {ABOUT_FAQ_BY_LOCALE[activeLang].map((faq) => (
              <div key={faq.question}>
                <h3>{faq.question}</h3>
                <p>{faq.answer}</p>
              </div>
            ))}
          </section>
        </>
      )}
      <p>
        <a href={hrefWithLang("/support", lang)}>{pickLang(LINK_LABELS.support, activeLang)}</a>
        {" · "}
        <a href={hrefWithLang("/privacy", lang)}>{pickLang(LINK_LABELS.privacy, activeLang)}</a>
        {" · "}
        <a href={hrefWithLang("/terms", lang)}>{pickLang(LINK_LABELS.terms, activeLang)}</a>
        {" · "}
        <a href={hrefWithLang("/zh-tw/guides", lang)}>{pickLang(LINK_LABELS.guides, activeLang)}</a>
        {" · "}
        <a href="/llms.txt">{pickLang(LINK_LABELS.agent, activeLang)}</a>
      </p>
      {name === "docs" && (
        <>
          <p>
            <a href="/openapi.json">{pickLang(LINK_LABELS.openapi, activeLang)}</a>
            {" · "}
            <a href="/trips/library.json">{pickLang(LINK_LABELS.catalog, activeLang)}</a>
          </p>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            <code>{`curl -i -H 'Accept: text/markdown' ${SITE_ORIGIN}/`}</code>
          </pre>
          <p>
            <a href="https://github.com/jh1nresh/SAV-E-landing">
              {pickLang(LINK_LABELS.github, activeLang)}
            </a>
          </p>
        </>
      )}
    </div>
  );
}
