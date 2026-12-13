import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  APPLE_MANAGE_SUBSCRIPTIONS_URL,
  APPLE_STANDARD_EULA_URL,
  LEGAL_CONTACT_EMAIL,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_OPERATOR_NAME,
  PRIVACY_DOC_BY_LANG,
  TERMS_DOC_BY_LANG,
  renderLegalMarkdown,
} from "../../lib/legal-content.ts";
import {
  SITE_LANGS,
  hrefWithLang,
  parseSiteLang,
  parseSiteLangStrict,
} from "../../lib/site-lang.mjs";
import { LANG_BOOT_SCRIPT } from "../../app/site.ts";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = process.cwd();

function flattenDocText(doc) {
  const parts = [
    doc.title,
    doc.effectiveLabel,
    doc.effectiveDate,
    doc.operatorLabel,
    doc.operatorValue,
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

test("Privacy Policy covers all 5 locales with accurate 15-place/10-AI limits, processors, permissions, telemetry, rights, and deletion", () => {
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

  const seenTitles = new Set();
  for (const lang of SITE_LANGS) {
    const doc = PRIVACY_DOC_BY_LANG[lang];
    assert.ok(doc, `missing privacy doc for ${lang}`);
    assert.equal(doc.effectiveDate, LEGAL_EFFECTIVE_DATE);
    assert.equal(doc.operatorValue, LEGAL_OPERATOR_NAME);
    seenTitles.add(doc.title);

    const text = flattenDocText(doc);
    assert.doesNotMatch(
      text,
      /50 saved places|50 個地點|50 个地点|50件|50곳/i,
      `stale 50-place cap leaked in privacy (${lang})`,
    );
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
    assert.match(text, /support@sav-e\.app/, `missing support email in privacy (${lang})`);
    assert.match(text, /2026-12-13/, `missing effective date in privacy (${lang})`);
    assert.match(text, /When In Use/, `missing When In Use location permission in privacy (${lang})`);

    for (const processor of requiredProcessors) {
      assert.ok(
        text.includes(processor),
        `missing processor "${processor}" in privacy (${lang})`,
      );
    }

    assert.equal(
      hasUnapprovedVendorMention(text),
      false,
      `unapproved vendor mention in privacy (${lang})`,
    );
  }

  assert.equal(seenTitles.size, 5, "all 5 locales should have distinct localized Privacy titles");
});

test("Terms of Use covers all 5 locales with Savvy Pro subscription rules, Apple EULA third-party beneficiary, and AI/map disclaimers", () => {
  assert.equal(
    APPLE_STANDARD_EULA_URL,
    "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
  );
  assert.equal(
    APPLE_MANAGE_SUBSCRIPTIONS_URL,
    "https://apps.apple.com/account/subscriptions",
  );
  assert.equal(LEGAL_CONTACT_EMAIL, "support@sav-e.app");

  const seenTitles = new Set();
  for (const lang of SITE_LANGS) {
    const doc = TERMS_DOC_BY_LANG[lang];
    assert.ok(doc, `missing terms doc for ${lang}`);
    assert.equal(doc.effectiveDate, LEGAL_EFFECTIVE_DATE);
    assert.equal(doc.operatorValue, LEGAL_OPERATOR_NAME);
    seenTitles.add(doc.title);

    const text = flattenDocText(doc);
    assert.doesNotMatch(
      text,
      /50 saved places|50 個地點|50 个地点|50件|50곳/i,
      `stale 50-place cap leaked in terms (${lang})`,
    );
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
    assert.match(text, /support@sav-e\.app/, `missing support email in terms (${lang})`);
    assert.match(text, /2026-12-13/, `missing effective date in terms (${lang})`);

    assert.equal(
      hasUnapprovedVendorMention(text),
      false,
      `unapproved vendor mention in terms (${lang})`,
    );
  }

  assert.equal(seenTitles.size, 5, "all 5 locales should have distinct localized Terms titles");
});

test("?lang= query normalization supports canonical 5 locales and common regional aliases cleanly", () => {
  const cases = [
    ["zh-Hant", "zh-Hant"],
    ["zh-Hans", "zh-Hans"],
    ["en", "en"],
    ["ja", "ja"],
    ["ko", "ko"],
    ["zh-tw", "zh-Hant"],
    ["zh-TW", "zh-Hant"],
    ["zh-Hant-TW", "zh-Hant"],
    ["zh-hk", "zh-Hant"],
    ["zh-Hant-HK", "zh-Hant"],
    ["zh-cn", "zh-Hans"],
    ["zh-CN", "zh-Hans"],
    ["zh-Hans-CN", "zh-Hans"],
    ["zh_hans", "zh-Hans"],
    ["en-US", "en"],
    ["en-GB", "en"],
    ["ja-JP", "ja"],
    ["ko-KR", "ko"],
  ];

  for (const [input, expected] of cases) {
    assert.equal(parseSiteLang(input), expected, `parseSiteLang(${input})`);
    assert.equal(parseSiteLangStrict(input), expected, `parseSiteLangStrict(${input})`);
  }

  for (const path of ["/privacy", "/terms"]) {
    assert.equal(hrefWithLang(path, "zh-Hant"), path);
    assert.equal(hrefWithLang(path, "zh-Hans"), `${path}?lang=zh-Hans`);
    assert.equal(hrefWithLang(path, "en"), `${path}?lang=en`);
    assert.equal(hrefWithLang(path, "ja"), `${path}?lang=ja`);
    assert.equal(hrefWithLang(path, "ko"), `${path}?lang=ko`);
  }

  assert.match(LANG_BOOT_SCRIPT, /"zh-hant-tw": "zh-Hant"/);
  assert.match(LANG_BOOT_SCRIPT, /"zh-hans-cn": "zh-Hans"/);
});

test("Legal pages avoid SSR mixed-language flash, wire /terms routes, and render valid Markdown", () => {
  const privacyClientSrc = readFileSync(resolve(repoRoot, "app/privacy/PrivacyClient.tsx"), "utf8");
  const termsClientSrc = readFileSync(resolve(repoRoot, "app/terms/TermsClient.tsx"), "utf8");
  const legalViewSrc = readFileSync(resolve(repoRoot, "app/components/LegalDocumentView.tsx"), "utf8");
  const sitemapSrc = readFileSync(resolve(repoRoot, "app/sitemap.ts"), "utf8");
  const proxySrc = readFileSync(resolve(repoRoot, "proxy.ts"), "utf8");
  const siteChromeSrc = readFileSync(resolve(repoRoot, "app/SiteChrome.tsx"), "utf8");

  for (const [label, src] of [
    ["PrivacyClient.tsx", privacyClientSrc],
    ["TermsClient.tsx", termsClientSrc],
    ["LegalDocumentView.tsx", legalViewSrc],
  ]) {
    assert.doesNotMatch(
      src,
      /hydrated\s*\?\s*lang\s*:\s*["']en["']/,
      `${label} must not split SSR language from initial client language`,
    );
  }

  assert.match(legalViewSrc, /<main className="legal" lang=\{lang\}/);
  assert.match(legalViewSrc, /DocumentTitleSync/);
  assert.match(sitemapSrc, /"terms"/);
  assert.match(proxySrc, /"\/terms"/);
  assert.match(siteChromeSrc, /hrefWithLang\("\/terms",\s*lang\)/);

  const privacyMd = renderLegalMarkdown(PRIVACY_DOC_BY_LANG.en);
  const termsMd = renderLegalMarkdown(TERMS_DOC_BY_LANG.en);
  assert.ok(privacyMd.startsWith("# Savvy Privacy Policy\n\n"));
  assert.ok(termsMd.startsWith("# Savvy Terms of Use\n\n"));
  assert.equal(hasUnapprovedVendorMention(privacyMd), false);
  assert.equal(hasUnapprovedVendorMention(termsMd), false);
});
