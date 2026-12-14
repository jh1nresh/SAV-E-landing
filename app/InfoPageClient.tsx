"use client";

import { infoPagesByLang, SITE_ORIGIN, type InfoPageKey } from "../lib/site-content";
import { hrefWithLang, pickLang } from "./site";
import { useSiteLang } from "./SiteChrome";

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
  const { lang, hydrated } = useSiteLang();
  // Keep canonical English SSR output for crawlers & no-JS checks, then switch reactively on hydration.
  const activeLang = hydrated ? lang : "en";
  const page = infoPagesByLang[activeLang][name];

  return (
    <div lang={activeLang}>
      <a className="guide-back" href={hrefWithLang("/", lang)}>
        {activeLang === "zh-Hant"
          ? "← 回到 Savvy"
          : activeLang === "zh-Hans"
            ? "← 返回 Savvy"
            : activeLang === "ja"
              ? "← Savvy ホームへ"
              : activeLang === "ko"
                ? "← Savvy 홈으로"
                : "← Back to Savvy"}
      </a>
      <h1 className="h">{page.title}</h1>
      {page.sections.map((section) => (
        <div key={section.heading}>
          <h2>{section.heading}</h2>
          <p>{section.text}</p>
        </div>
      ))}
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
