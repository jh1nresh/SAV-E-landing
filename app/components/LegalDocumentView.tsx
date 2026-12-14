"use client";

import type { LegalDocument } from "../../lib/legal-content";
import { hrefWithLang, pickLang, type SiteLang } from "../site";
import { DocumentTitleSync, useSiteLang } from "../SiteChrome";

export type LegalDocKind = "privacy" | "terms";

export interface LegalDocumentViewProps {
  kind: LegalDocKind;
  docsByLang: Record<SiteLang, LegalDocument>;
  effectiveDate: string;
  operatorName: string;
  contactEmail: string;
  manageSubscriptionsUrl: string;
  appleStandardEulaUrl: string;
  linkLabels: {
    readonly privacy: Readonly<Record<SiteLang, string>>;
    readonly terms: Readonly<Record<SiteLang, string>>;
    readonly support: Readonly<Record<SiteLang, string>>;
    readonly manageSubscriptions: Readonly<Record<SiteLang, string>>;
    readonly appleEula: Readonly<Record<SiteLang, string>>;
  };
}

export function LegalDocumentView({
  kind,
  docsByLang,
  effectiveDate,
  operatorName,
  contactEmail,
  manageSubscriptionsUrl,
  appleStandardEulaUrl,
  linkLabels,
}: LegalDocumentViewProps) {
  const { lang } = useSiteLang();
  const doc = docsByLang[lang];

  return (
    <main className="legal" lang={lang} data-legal-doc={kind}>
      <DocumentTitleSync
        zh={docsByLang["zh-Hant"].title}
        zhHans={docsByLang["zh-Hans"].title}
        en={docsByLang.en.title}
        ja={docsByLang.ja.title}
        ko={docsByLang.ko.title}
      />

      <a className="guide-back" href={hrefWithLang("/", lang)}>
        {pickLang(
          {
            "zh-Hant": "← 回到 Savvy",
            "zh-Hans": "← 返回 Savvy",
            en: "← Back to Savvy",
            ja: "← Savvy ホームへ",
            ko: "← Savvy 홈으로",
          },
          lang,
        )}
      </a>

      <h1 className="h">{doc.title}</h1>

      <dl className="legal-meta">
        <div>
          <dt>{doc.effectiveLabel}</dt>
          <dd>
            <time dateTime={effectiveDate}>{effectiveDate}</time>
          </dd>
        </div>
        <div>
          <dt>{doc.operatorLabel}</dt>
          <dd>{operatorName}</dd>
        </div>
        <div>
          <dt>{doc.contactLabel}</dt>
          <dd>
            <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
          </dd>
        </div>
      </dl>

      <p className="legal-lead">{doc.lead}</p>

      {doc.sections.map((section) => (
        <section key={section.id} id={section.id} className="legal-section">
          <h2>{section.heading}</h2>
          {section.paragraphs?.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
          {section.bullets && (
            <ul className="legal-list">
              {section.bullets.map((bullet, idx) => (
                <li key={idx}>{bullet}</li>
              ))}
            </ul>
          )}
          {section.processors && (
            <div className="legal-table-scroll" tabIndex={0}>
              <table className="legal-table">
                <thead>
                  <tr>
                    {section.processors.headers.map((header) => (
                      <th key={header} scope="col">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.processors.rows.map((row) => (
                    <tr key={row.provider}>
                      <th scope="row">{row.provider}</th>
                      <td>{row.role}</td>
                      <td>{row.dataHandled}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}

      <nav className="legal-links" aria-label={doc.relatedLinksLabel}>
        {kind === "privacy" ? (
          <a href={hrefWithLang("/terms", lang)}>
            {pickLang(linkLabels.terms, lang)}
          </a>
        ) : (
          <a href={hrefWithLang("/privacy", lang)}>
            {pickLang(linkLabels.privacy, lang)}
          </a>
        )}
        <a href={hrefWithLang("/support", lang)}>
          {pickLang(linkLabels.support, lang)}
        </a>
        <a
          href={manageSubscriptionsUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {pickLang(linkLabels.manageSubscriptions, lang)}
        </a>
        {kind === "terms" && (
          <a
            href={appleStandardEulaUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {pickLang(linkLabels.appleEula, lang)}
          </a>
        )}
        <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
      </nav>
    </main>
  );
}
