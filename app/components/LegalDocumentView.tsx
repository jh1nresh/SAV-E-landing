"use client";

import {
  APPLE_MANAGE_SUBSCRIPTIONS_URL,
  APPLE_STANDARD_EULA_URL,
  LEGAL_CONTACT_EMAIL,
  LEGAL_LINK_LABELS,
  PRIVACY_DOC_BY_LANG,
  TERMS_DOC_BY_LANG,
} from "../../lib/legal-content";
import { hrefWithLang, pickLang } from "../site";
import { DocumentTitleSync, useSiteLang } from "../SiteChrome";

export type LegalDocKind = "privacy" | "terms";

export function LegalDocumentView({ kind }: { kind: LegalDocKind }) {
  const { lang } = useSiteLang();
  const byLang = kind === "privacy" ? PRIVACY_DOC_BY_LANG : TERMS_DOC_BY_LANG;
  const doc = byLang[lang];

  return (
    <main className="legal" lang={lang} data-legal-doc={kind}>
      <DocumentTitleSync
        zh={byLang["zh-Hant"].title}
        zhHans={byLang["zh-Hans"].title}
        en={byLang.en.title}
        ja={byLang.ja.title}
        ko={byLang.ko.title}
      />

      <h1 className="h">{doc.title}</h1>

      <dl className="legal-meta">
        <div>
          <dt>{doc.effectiveLabel}</dt>
          <dd>
            <time dateTime={doc.effectiveDate}>{doc.effectiveDate}</time>
          </dd>
        </div>
        <div>
          <dt>{doc.operatorLabel}</dt>
          <dd>{doc.operatorValue}</dd>
        </div>
        <div>
          <dt>{doc.contactLabel}</dt>
          <dd>
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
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
            {pickLang(LEGAL_LINK_LABELS.terms, lang)}
          </a>
        ) : (
          <a href={hrefWithLang("/privacy", lang)}>
            {pickLang(LEGAL_LINK_LABELS.privacy, lang)}
          </a>
        )}
        <a href={hrefWithLang("/support", lang)}>
          {pickLang(LEGAL_LINK_LABELS.support, lang)}
        </a>
        <a
          href={APPLE_MANAGE_SUBSCRIPTIONS_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          {pickLang(LEGAL_LINK_LABELS.manageSubscriptions, lang)}
        </a>
        {kind === "terms" && (
          <a
            href={APPLE_STANDARD_EULA_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {pickLang(LEGAL_LINK_LABELS.appleEula, lang)}
          </a>
        )}
        <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
      </nav>
    </main>
  );
}
