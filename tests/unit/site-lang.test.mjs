import assert from "node:assert/strict";
import test from "node:test";
import {
  SITE_LANGS,
  SITE_LANG_OPTIONS,
  hrefWithLang,
  isSiteLang,
  parseSiteLang,
  parseSiteLangStrict,
  pickLang,
  resolveDistinctNavigationUrl,
} from "../../lib/site-lang.mjs";
import { LANG_BOOT_SCRIPT, METRO_MAP_COPY } from "../../app/site.ts";
import {
  getAffiliatesForPage,
  localizeAffiliateTargetUrl,
} from "../../lib/affiliates-core.mjs";
import {
  FOOD_DISCLAIMER_BY_LANG,
  countLabel,
  countShort,
  stampNote,
} from "../../lib/metro-logic.mjs";
import { normalizeSignupAttribution } from "../../lib/test-list-resend.mjs";
import { infoPagesByLang, privacyGuidanceByLang } from "../../lib/site-content.ts";

test("parseSiteLang and parseSiteLangStrict support all 5 languages and normalize common aliases", () => {
  assert.deepEqual(SITE_LANGS, ["zh-Hant", "zh-Hans", "en", "ja", "ko"]);
  assert.equal(SITE_LANG_OPTIONS.length, 5);
  assert.deepEqual(
    SITE_LANG_OPTIONS.map((o) => o.label),
    ["繁體中文", "简体中文", "English", "日本語", "한국어"],
  );

  for (const lang of SITE_LANGS) {
    assert.equal(isSiteLang(lang), true);
    assert.equal(parseSiteLang(lang), lang);
    assert.equal(parseSiteLangStrict(lang), lang);
  }

  assert.equal(parseSiteLang("zh-CN"), "zh-Hans");
  assert.equal(parseSiteLang("zh_hans"), "zh-Hans");
  assert.equal(parseSiteLang("zh-TW"), "zh-Hant");
  assert.equal(parseSiteLang("ja-JP"), "ja");
  assert.equal(parseSiteLang("jp"), "ja");
  assert.equal(parseSiteLang("ko-KR"), "ko");
  assert.equal(parseSiteLang("kr"), "ko");
  assert.equal(parseSiteLang("en-US"), "en");

  assert.equal(parseSiteLang("fr"), "zh-Hant");
  assert.equal(parseSiteLang(""), "zh-Hant");
  assert.equal(parseSiteLang(null), "zh-Hant");
  assert.equal(parseSiteLang(undefined), "zh-Hant");
  assert.equal(parseSiteLangStrict("fr"), null);
  assert.equal(parseSiteLangStrict(null), null);
  assert.equal(isSiteLang("fr"), false);

  for (const protoKey of [
    "constructor",
    "__proto__",
    "toString",
    "valueOf",
    "hasOwnProperty",
    "prototype",
    "__defineGetter__",
  ]) {
    assert.equal(parseSiteLang(protoKey), "zh-Hant", `parseSiteLang(${protoKey})`);
    assert.equal(parseSiteLangStrict(protoKey), null, `parseSiteLangStrict(${protoKey})`);
    assert.equal(isSiteLang(protoKey), false, `isSiteLang(${protoKey})`);
  }
  assert.match(LANG_BOOT_SCRIPT, /Object\.create\(null\)/);
  assert.match(LANG_BOOT_SCRIPT, /Object\.hasOwn\(aliases/);
});

test("hrefWithLang supports all 5 languages, strips lang on zh-Hant, and preserves security invariants", () => {
  assert.equal(hrefWithLang("/metro", "zh-Hant"), "/metro");
  assert.equal(hrefWithLang("/metro", "en"), "/metro?lang=en");
  assert.equal(hrefWithLang("/metro", "zh-Hans"), "/metro?lang=zh-Hans");
  assert.equal(hrefWithLang("/metro", "ja"), "/metro?lang=ja");
  assert.equal(hrefWithLang("/metro", "ko"), "/metro?lang=ko");

  assert.equal(hrefWithLang("/metro?lang=ja&city=taipei#top", "ko"), "/metro?lang=ko&city=taipei#top");
  assert.equal(hrefWithLang("/metro?lang=ja&city=taipei#top", "zh-Hant"), "/metro?city=taipei#top");
  assert.equal(hrefWithLang("/#app", "ja"), "/?lang=ja#app");
  assert.equal(hrefWithLang("#app", "ja"), "#app");

  for (const lang of SITE_LANGS) {
    for (const url of ["/metro", "/explore?city=taipei", "/metro/shuanglian#faq"]) {
      const once = hrefWithLang(url, lang);
      assert.equal(hrefWithLang(once, lang), once, `idempotency failed for ${url} (${lang})`);
    }
    for (const unsafe of [
      "https://example.com",
      "mailto:hi@sav-e.app",
      "tel:+886123",
      "//evil.com/path",
      "/\\evil.com/path",
      " /metro",
      "",
    ]) {
      assert.equal(hrefWithLang(unsafe, lang), unsafe);
    }
  }
});

test("resolveDistinctNavigationUrl skips same-URL reloads and enforces same-origin safety", () => {
  const origin = "https://savvy.jeezlabs.io";
  // Selecting the active language on any route must not trigger a reload.
  for (const path of [
    "/zh-tw/posts",
    "/zh-tw/posts?lang=en",
    "/metro",
    "/metro#shanghai",
    "/?view=food",
    "/en/metro",
    "/en/travel",
  ]) {
    assert.equal(resolveDistinctNavigationUrl(`${origin}${path}`, path), null, `same URL: ${path}`);
  }

  // Switching to a different locale URL returns the resolved same-origin href.
  for (const [fromPath, toPath] of [
    ["/zh-tw/posts", "/zh-tw/posts?lang=zh-Hans"],
    ["/zh-tw/posts?lang=ko", "/zh-tw/posts"],
    ["/metro", "/en/metro"],
    ["/metro?lang=en", "/metro"],
    ["/?view=food", "/ja?view=food"],
    ["/en/travel?lang=en", "/en/travel"],
  ]) {
    assert.equal(
      resolveDistinctNavigationUrl(`${origin}${fromPath}`, toPath),
      `${origin}${toPath}`,
      `${fromPath} -> ${toPath}`,
    );
  }

  // Cross-origin, protocol-relative, empty, and malformed inputs fail closed.
  for (const unsafe of [
    "",
    "https://evil.example/zh-tw/posts",
    "//evil.example/zh-tw/posts",
    "javascript:alert(1)",
  ]) {
    assert.equal(resolveDistinctNavigationUrl(`${origin}/zh-tw/posts`, unsafe), null, `unsafe: ${unsafe}`);
  }
  assert.equal(resolveDistinctNavigationUrl("not-a-url", "/metro"), null);
});

test("METRO_MAP_COPY, LANG_BOOT_SCRIPT, site-content, and metro-logic cover all 5 languages", () => {
  for (const lang of SITE_LANGS) {
    assert.ok(METRO_MAP_COPY.taipei[lang].title.includes("Savvy"));
    assert.ok(METRO_MAP_COPY.taipei[lang].description.length > 20);
    assert.ok(METRO_MAP_COPY.shanghai[lang].title.includes("Savvy"));
    assert.ok(METRO_MAP_COPY.shanghai[lang].description.length > 20);
    assert.ok(FOOD_DISCLAIMER_BY_LANG[lang].length > 10);
    assert.ok(stampNote([{ kind: "example" }], lang).length > 0);
    assert.ok(stampNote([{ kind: "example" }, { kind: "post" }], lang).length > 0);
    assert.ok(countShort(3, lang).includes("3"));
    assert.ok(countLabel([{ kind: "example" }, { kind: "post" }], lang).includes("2"));

    for (const key of ["about", "contact", "docs"]) {
      assert.ok(infoPagesByLang[lang][key].title.includes("Savvy"));
      assert.ok(infoPagesByLang[lang][key].sections.length >= 3);
    }
    assert.ok(privacyGuidanceByLang[lang].length === 3);
  }

  assert.match(LANG_BOOT_SCRIPT, /zh-Hans/);
  assert.match(LANG_BOOT_SCRIPT, /"ja"/);
  assert.match(LANG_BOOT_SCRIPT, /"ko"/);
  assert.equal(pickLang({ "zh-Hant": "繁", en: "EN", ja: "日" }, "ja"), "日");
  assert.equal(pickLang({ "zh-Hant": "繁", en: "EN" }, "ko"), "EN");
  assert.equal(pickLang({ "zh-Hant": "繁", en: "EN" }, "zh-Hans"), "繁");
});

test("affiliate target URL localization and signup attribution accept all 5 languages", () => {
  assert.equal(
    localizeAffiliateTargetUrl("https://www.klook.com/zh-TW/city/19-taipei-things-to-do/", "zh-Hans"),
    "https://www.klook.com/zh-CN/city/19-taipei-things-to-do/",
  );
  assert.equal(
    localizeAffiliateTargetUrl("https://www.klook.com/zh-TW/city/19-taipei-things-to-do/", "ja"),
    "https://www.klook.com/ja-JP/city/19-taipei-things-to-do/",
  );
  assert.equal(
    localizeAffiliateTargetUrl("https://www.klook.com/zh-TW/city/19-taipei-things-to-do/", "ko"),
    "https://www.klook.com/ko-KR/city/19-taipei-things-to-do/",
  );
  assert.equal(
    localizeAffiliateTargetUrl("https://tw.trip.com/hotels/list?city=2", "zh-Hans"),
    "https://cn.trip.com/hotels/list?city=2",
  );
  assert.equal(
    localizeAffiliateTargetUrl("https://tw.trip.com/hotels/list?city=2", "ja"),
    "https://jp.trip.com/hotels/list?city=2",
  );
  assert.equal(
    localizeAffiliateTargetUrl("https://tw.trip.com/hotels/list?city=2", "ko"),
    "https://kr.trip.com/hotels/list?city=2",
  );
  assert.equal(
    localizeAffiliateTargetUrl("https://www.kkday.com/zh-tw/city/taipei", "ja"),
    "https://www.kkday.com/ja/city/taipei",
  );
  assert.equal(
    localizeAffiliateTargetUrl("https://www.kkday.com/zh-tw/city/taipei", "ko"),
    "https://www.kkday.com/ko/city/taipei",
  );
  assert.equal(
    localizeAffiliateTargetUrl("https://www.kkday.com/zh-tw/city/taipei", "zh-Hans"),
    "https://www.kkday.com/zh-cn/city/taipei",
  );

  for (const [locale, klookPrefix, tripHost] of [
    ["zh-Hans", "https://www.klook.com/zh-CN/", "cn.trip.com"],
    ["ja", "https://www.klook.com/ja-JP/", "jp.trip.com"],
    ["ko", "https://www.klook.com/ko-KR/", "kr.trip.com"],
  ]) {
    const items = getAffiliatesForPage("travel", "shanghai-bib-gourmand", { locale });
    const klook = items.find((i) => i.merchant === "klook");
    const trip = items.find((i) => i.merchant === "tripcom");
    assert.ok(klook && trip, `missing offers for ${locale}`);
    assert.ok(new URL(klook.href).searchParams.get("u")?.startsWith(klookPrefix), `${locale}: ${klook.href}`);
    assert.equal(new URL(trip.href).hostname, tripHost, `${locale}: ${trip.href}`);
    assert.deepEqual(normalizeSignupAttribution({ lang: locale, guideSlug: "earlyaccess" }), {
      guideSlug: "earlyaccess",
      lang: locale,
    });
  }
});
