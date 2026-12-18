import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  APPLE_MANAGE_SUBSCRIPTIONS_URL,
  APPLE_STANDARD_EULA_URL,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_LINK_LABELS,
  LEGAL_OPERATOR_NAME,
  PRIVACY_DOC_BY_LANG,
  SUPPORT_EMAIL,
  TERMS_DOC_BY_LANG,
  renderLegalMarkdown,
} from "../../lib/legal-content.ts";
import { LANG_BOOT_SCRIPT, SUPPORT_EMAIL as SITE_SUPPORT_EMAIL } from "../../app/site.ts";
import {
  SITE_LANG_ALIASES,
  SITE_LANGS,
  SUPPORT_EMAIL as LANG_SUPPORT_EMAIL,
  hrefWithLang,
  parseSiteLang,
  parseSiteLangStrict,
} from "../../lib/site-lang.mjs";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = process.cwd();

function flattenDocText(doc) {
  const parts = [
    doc.title,
    doc.effectiveLabel,
    LEGAL_EFFECTIVE_DATE,
    doc.operatorLabel,
    LEGAL_OPERATOR_NAME,
    doc.contactLabel,
    doc.lead,
  ];
  for (const section of doc.sections) {
    parts.push(section.heading);
    if (section.paragraphs) parts.push(...section.paragraphs);
    if (section.bullets) parts.push(...section.bullets);
    if (section.processors) {
      parts.push(...section.processors.headers);
      for (const row of section.processors.rows) {
        parts.push(row.provider, row.role, row.dataHandled);
      }
    }
  }
  return parts.join("\n");
}

test("SUPPORT_EMAIL is a single source of truth (savvy@muse.ai) with zero stale sav-e.app support references", () => {
  assert.equal(SUPPORT_EMAIL, "savvy@muse.ai");
  assert.equal(LANG_SUPPORT_EMAIL, SUPPORT_EMAIL);
  assert.equal(SITE_SUPPORT_EMAIL, SUPPORT_EMAIL);

  for (const relPath of [
    "app/site.ts",
    "lib/site-content.ts",
    "lib/legal-content.ts",
    "app/support/page.tsx",
    "app/privacy/page.tsx",
    "app/terms/page.tsx",
    "app/components/LegalDocumentView.tsx",
    "README.md",
  ]) {
    const src = readFileSync(resolve(repoRoot, relPath), "utf8");
    assert.doesNotMatch(src, /support@sav-e\.app/i, `stale support@sav-e.app found in ${relPath}`);
  }
});

test("Privacy Policy maintains 5-locale structural parity and covers limits, processors, permissions, telemetry, rights, and deletion", () => {
  const requiredProcessors = [
    "Privy",
    "Supabase",
    "Railway",
    "Google Places",
    "Google Gemini",
    "Apple MapKit",
    "AMap",
    "PostHog",
    "Resend",
    "Travelpayouts",
  ];

  const canonicalIds = PRIVACY_DOC_BY_LANG.en.sections.map((s) => s.id);
  assert.equal(new Set(canonicalIds).size, canonicalIds.length, "section IDs must be unique");

  const seenTitles = new Set();
  for (const lang of SITE_LANGS) {
    const doc = PRIVACY_DOC_BY_LANG[lang];
    assert.ok(doc, `missing privacy doc for ${lang}`);
    seenTitles.add(doc.title);

    assert.deepEqual(
      doc.sections.map((s) => s.id),
      canonicalIds,
      `privacy section IDs drifted in ${lang}`,
    );

    const processorSection = doc.sections.find((s) => s.id === "third-party-processors");
    assert.equal(
      processorSection?.processors?.rows.length,
      requiredProcessors.length,
      `processor table row count drifted in ${lang}`,
    );

    for (const section of doc.sections) {
      assert.ok(section.heading.trim().length > 0);
      for (const p of section.paragraphs ?? []) assert.ok(p.trim().length > 0);
      for (const b of section.bullets ?? []) assert.ok(b.trim().length > 0);
    }

    const text = flattenDocText(doc);
    assert.doesNotMatch(
      text,
      /50 saved places|50 個地點|50 个地点|50件|50곳/i,
      `stale 50-place cap leaked in privacy (${lang})`,
    );
    assert.doesNotMatch(text, /support@sav-e\.app/i, `stale email leaked in privacy (${lang})`);
    assert.match(text, /\b15\b/, `missing 15 saved places limit in privacy (${lang})`);
    assert.match(text, /\b10\b/, `missing 10 AI queries/day limit in privacy (${lang})`);
    assert.match(text, /SHA-256/, `missing SHA-256 telemetry disclosure in privacy (${lang})`);
    assert.match(text, /NSPrivacyTracking\s*=\s*false/, `missing NSPrivacyTracking disclosure in privacy (${lang})`);
    assert.match(text, /Profile/, `missing Profile account deletion path in privacy (${lang})`);
    assert.match(text, /Delete Account/, `missing Delete Account path in privacy (${lang})`);
    assert.match(text, /PDPA/, `missing Taiwan PDPA reference in privacy (${lang})`);
    assert.match(text, /GDPR/, `missing GDPR reference in privacy (${lang})`);
    assert.match(text, /CCPA/, `missing CCPA reference in privacy (${lang})`);
    assert.match(text, /\b13\b/, `missing under-13 children's privacy clause in privacy (${lang})`);
    assert.ok(text.includes(SUPPORT_EMAIL), `missing ${SUPPORT_EMAIL} in privacy (${lang})`);
    assert.ok(text.includes(LEGAL_EFFECTIVE_DATE), `missing effective date in privacy (${lang})`);
    assert.match(text, /When In Use/, `missing When In Use location permission in privacy (${lang})`);

    for (const processor of requiredProcessors) {
      assert.ok(text.includes(processor), `missing processor "${processor}" in privacy (${lang})`);
    }

    assert.equal(hasUnapprovedVendorMention(text), false, `unapproved vendor mention in privacy (${lang})`);
  }

  assert.equal(seenTitles.size, 5, "all 5 locales should have distinct localized Privacy titles");
});

test("Terms of Use maintains 5-locale structural parity and covers subscriptions, Apple EULA third-party beneficiary, and AI/map disclaimers", () => {
  assert.equal(
    APPLE_STANDARD_EULA_URL,
    "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
  );
  assert.equal(
    APPLE_MANAGE_SUBSCRIPTIONS_URL,
    "https://apps.apple.com/account/subscriptions",
  );

  const canonicalIds = TERMS_DOC_BY_LANG.en.sections.map((s) => s.id);
  assert.equal(new Set(canonicalIds).size, canonicalIds.length, "section IDs must be unique");

  const seenTitles = new Set();
  for (const lang of SITE_LANGS) {
    const doc = TERMS_DOC_BY_LANG[lang];
    assert.ok(doc, `missing terms doc for ${lang}`);
    seenTitles.add(doc.title);

    assert.deepEqual(
      doc.sections.map((s) => s.id),
      canonicalIds,
      `terms section IDs drifted in ${lang}`,
    );

    for (const section of doc.sections) {
      assert.ok(section.heading.trim().length > 0);
      for (const p of section.paragraphs ?? []) assert.ok(p.trim().length > 0);
      for (const b of section.bullets ?? []) assert.ok(b.trim().length > 0);
    }

    const text = flattenDocText(doc);
    assert.doesNotMatch(
      text,
      /50 saved places|50 個地點|50 个地点|50件|50곳/i,
      `stale 50-place cap leaked in terms (${lang})`,
    );
    assert.doesNotMatch(text, /support@sav-e\.app/i, `stale email leaked in terms (${lang})`);
    assert.match(text, /\b15\b/, `missing 15 saved places limit in terms (${lang})`);
    assert.match(text, /\b10\b/, `missing 10 AI queries/day limit in terms (${lang})`);
    assert.match(text, /\$6\.99/, `missing monthly $6.99 pricing in terms (${lang})`);
    assert.match(text, /\$39\.99/, `missing annual $39.99 pricing in terms (${lang})`);
    assert.match(text, /\b7\b|7-day|7 天|7 日間|7일/, `missing 7-day free trial in terms (${lang})`);
    assert.match(text, /24/, `missing 24-hour renewal cancellation window in terms (${lang})`);
    assert.match(text, /Apple ID/, `missing Apple ID billing disclosure in terms (${lang})`);
    assert.match(text, /Apple Inc\./, `missing Apple Inc. third-party beneficiary clause in terms (${lang})`);
    assert.match(text, /Google Gemini/, `missing Google Gemini AI disclaimer in terms (${lang})`);
    assert.match(text, /Apple MapKit/, `missing Apple MapKit attribution in terms (${lang})`);
    assert.match(text, /Google Places/, `missing Google Places attribution in terms (${lang})`);
    assert.match(text, /AMap/, `missing AMap attribution in terms (${lang})`);
    assert.match(text, /Profile/, `missing in-app account deletion reference in terms (${lang})`);
    assert.match(text, /Delete Account/, `missing Delete Account reference in terms (${lang})`);
    assert.ok(text.includes(SUPPORT_EMAIL), `missing ${SUPPORT_EMAIL} in terms (${lang})`);
    assert.ok(text.includes(LEGAL_EFFECTIVE_DATE), `missing effective date in terms (${lang})`);

    assert.equal(hasUnapprovedVendorMention(text), false, `unapproved vendor mention in terms (${lang})`);
  }

  for (const labelGroup of Object.values(LEGAL_LINK_LABELS)) {
    for (const lang of SITE_LANGS) {
      assert.ok(labelGroup[lang].trim().length > 0);
    }
  }

  assert.equal(seenTitles.size, 5, "all 5 locales should have distinct localized Terms titles");
});

test("?lang= normalization, boot script alias parity, and hrefWithLang satisfy boundary and security invariants", () => {
  const validCases = [
    ["zh-Hant", "zh-Hant"],
    ["zh-Hans", "zh-Hans"],
    ["en", "en"],
    ["ja", "ja"],
    ["ko", "ko"],
    ["zh-tw", "zh-Hant"],
    ["  ZH_Hant_TW \t", "zh-Hant"],
    ["zh-Hant-HK", "zh-Hant"],
    ["zh-cn", "zh-Hans"],
    ["zh-Hans-CN", "zh-Hans"],
    ["  zh_HANS_sg ", "zh-Hans"],
    ["  EN_us ", "en"],
    ["en-GB", "en"],
    ["JA-jp", "ja"],
    ["  ko_KR\n", "ko"],
  ];

  for (const [input, expected] of validCases) {
    assert.equal(parseSiteLang(input), expected, `parseSiteLang(${JSON.stringify(input)})`);
    assert.equal(parseSiteLangStrict(input), expected, `parseSiteLangStrict(${JSON.stringify(input)})`);
  }

  const invalidAndAdversarial = [
    "",
    "   ",
    null,
    undefined,
    "fr",
    "zh",
    "../zh-Hant",
    "<script>alert(1)</script>",
    'en" onload="x',
    "__proto__",
    "constructor",
    "toString",
    "hasOwnProperty",
  ];

  for (const bad of invalidAndAdversarial) {
    assert.equal(parseSiteLangStrict(bad), null, `parseSiteLangStrict(${JSON.stringify(bad)})`);
    assert.equal(parseSiteLang(bad), "zh-Hant", `parseSiteLang(${JSON.stringify(bad)})`);
  }

  // Exact single-source parity between SITE_LANG_ALIASES and LANG_BOOT_SCRIPT
  for (const [alias, canonical] of Object.entries(SITE_LANG_ALIASES)) {
    assert.ok(
      LANG_BOOT_SCRIPT.includes(`"${alias}":"${canonical}"`),
      `LANG_BOOT_SCRIPT missing alias ${alias} -> ${canonical}`,
    );
    assert.equal(parseSiteLangStrict(alias), canonical);
  }

  for (const path of ["/privacy", "/terms"]) {
    assert.equal(hrefWithLang(path, "zh-Hant"), path);
    assert.equal(hrefWithLang(path, "zh-Hans"), `${path}?lang=zh-Hans`);
    assert.equal(hrefWithLang(path, "en"), `${path}?lang=en`);
    assert.equal(hrefWithLang(path, "ja"), `${path}?lang=ja`);
    assert.equal(hrefWithLang(path, "ko"), `${path}?lang=ko`);

    // Collapses duplicate lang params while preserving unrelated query params and fragments
    assert.equal(
      hrefWithLang(`${path}?lang=ja&src=ios&lang=ko#sec`, "en"),
      `${path}?lang=en&src=ios#sec`,
    );
    assert.equal(
      hrefWithLang(`${path}?lang=ja&src=ios&lang=ko#sec`, "zh-Hant"),
      `${path}?src=ios#sec`,
    );

    // Idempotency across all 5 locales
    for (const lang of SITE_LANGS) {
      const once = hrefWithLang(`${path}?src=ios#top`, lang);
      assert.equal(hrefWithLang(once, lang), once);
    }
  }
});

test("Legal pages eliminate SSR mixed-language flash, thin wrappers, and client bundle bloat, and escape Markdown tables safely", () => {
  assert.equal(existsSync(resolve(repoRoot, "app/privacy/PrivacyClient.tsx")), false, "thin wrapper PrivacyClient.tsx should stay removed");
  assert.equal(existsSync(resolve(repoRoot, "app/terms/TermsClient.tsx")), false, "thin wrapper TermsClient.tsx should stay removed");

  const legalViewSrc = readFileSync(resolve(repoRoot, "app/components/LegalDocumentView.tsx"), "utf8");
  const privacyPageSrc = readFileSync(resolve(repoRoot, "app/privacy/page.tsx"), "utf8");
  const termsPageSrc = readFileSync(resolve(repoRoot, "app/terms/page.tsx"), "utf8");
  const sitemapSrc = readFileSync(resolve(repoRoot, "app/sitemap.ts"), "utf8");
  const proxySrc = readFileSync(resolve(repoRoot, "proxy.ts"), "utf8");
  const siteChromeSrc = readFileSync(resolve(repoRoot, "app/SiteChrome.tsx"), "utf8");

  assert.doesNotMatch(
    legalViewSrc,
    /hydrated\s*\?\s*lang\s*:\s*["']en["']/,
    "LegalDocumentView must not split SSR language from initial client language",
  );
  assert.doesNotMatch(
    legalViewSrc,
    /import\s+(?!type\b)[\s\S]*?from\s+["'][^"']*legal-content["']/,
    "LegalDocumentView must only type-import lib/legal-content so 5-locale documents stay out of shared client JS chunks",
  );
  assert.match(legalViewSrc, /<main className="legal" lang=\{lang\}/);
  assert.match(legalViewSrc, /DocumentTitleSync/);
  assert.match(privacyPageSrc, /PRIVACY_DOC_BY_LANG/);
  assert.match(termsPageSrc, /TERMS_DOC_BY_LANG/);
  assert.match(sitemapSrc, /"terms"/);
  assert.match(proxySrc, /"\/terms"/);
  assert.match(siteChromeSrc, /hrefWithLang\("\/terms",\s*lang\)/);

  const privacyMd = renderLegalMarkdown(PRIVACY_DOC_BY_LANG.en);
  const termsMd = renderLegalMarkdown(TERMS_DOC_BY_LANG.en);
  assert.ok(privacyMd.startsWith("# Savvy Privacy Policy\n\n"));
  assert.ok(termsMd.startsWith("# Savvy Terms of Use\n\n"));
  assert.ok(privacyMd.includes(SUPPORT_EMAIL));
  assert.ok(termsMd.includes(SUPPORT_EMAIL));
  assert.equal(hasUnapprovedVendorMention(privacyMd), false);
  assert.equal(hasUnapprovedVendorMention(termsMd), false);

  // Table escaping invariant: pipes and newlines in cells never break GFM table rows
  const syntheticMd = renderLegalMarkdown({
    title: "Test",
    effectiveLabel: "Effective",
    operatorLabel: "Operator",
    contactLabel: "Contact",
    lead: "Lead",
    relatedLinksLabel: "Links",
    sections: [
      {
        id: "t",
        heading: "Table",
        processors: {
          headers: ["A|B", "C\nD", "E"],
          rows: [{ provider: "P|1", role: "line1\nline2", dataHandled: "ok" }],
        },
      },
    ],
  });
  assert.match(syntheticMd, /\| A\\\|B \| C D \| E \|/);
  assert.match(syntheticMd, /\| P\\\|1 \| line1 line2 \| ok \|/);
});
