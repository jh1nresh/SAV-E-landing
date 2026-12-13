import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    let base = null;
    if (specifier.startsWith("@/")) {
      base = resolve(repoRoot, specifier.slice(2));
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (base && !existsSync(base)) {
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        if (existsSync(base + ext)) {
          return { url: pathToFileURL(base + ext).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const siteContentMod = await import("../../lib/site-content.ts");
const sharedListMod = await import("../../lib/shared-list.ts");
const listRouteMod = await import("../../app/list/route.ts");
const testListRouteMod = await import("../../app/api/test-list/route.ts");
const testListResendMod = await import("../../lib/test-list-resend.mjs");

const {
  LIST_SMART_APP_BANNER_CONTENT,
  buildAttributedListAppStoreUrl,
  buildListCanonicalUrl,
  buildSavvyListDeepLink,
  decodeEmbeddedListToken,
  parseSharedListQuery,
  renderSharedListHtml,
  resolveSharedList,
  sanitizeSharedListPayload,
} = sharedListMod;

function hasLoneSurrogate(text) {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function encodeBase64(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

function encodeBase64Url(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8")
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

const SAMPLE_LIST_PAYLOAD = {
  list: {
    id: "11111111-2222-3333-4444-555555555555",
    title: "台北中山週末咖啡清單",
    note: "全部都是無業配實訪，建議下午兩點前到。",
    ownerDisplayName: "JhiNResH",
    viewerRole: "viewer",
    items: [
      {
        id: "item-1",
        title: "COFFEE XOVER 咖啡手搖概念店",
        subtitle: "台北市中山區錦西街31號1樓",
        latitude: 25.0604519,
        longitude: 121.5207306,
        category: "Cafe",
        rating: 4.8,
        reviewCount: 128,
        photoURLs: [],
        note: "推薦手沖單品",
      },
      {
        id: "item-2",
        title: "雙連圓仔湯",
        subtitle: "台北市大同區民生西路136號",
        latitude: 25.0574,
        longitude: 121.5196,
        category: "Dessert",
        rating: 4.5,
        reviewCount: 920,
        photoURLs: [],
        note: null,
      },
    ],
  },
  role: "viewer",
};

// ─────────────────────────────────────────────────────────────────────────────
// Deliverable 1: 50 -> 15 Free-tier FAQ & Copy Parity Invariant
// ─────────────────────────────────────────────────────────────────────────────

test("FAQ & pricing parity: every locale in lib/site-content.ts and README/guides enforces 15 places (zero 50-place regressions)", () => {
  const stale50Re =
    /50\s*(?:saved\s+places|places|spots|個地點|个地点|處|处|件|곳|家|軒|か所)|50-place|Free\s*=\s*50/i;

  const locales = ["en", "zh-Hant", "zh-Hans", "ja", "ko"];
  for (const locale of locales) {
    const about = siteContentMod.infoPagesByLang[locale]?.about;
    assert.ok(about, `missing infoPagesByLang[${locale}].about`);
    const combined = [
      about.title,
      about.description,
      ...about.sections.map((s) => `${s.heading} ${s.text}`),
    ].join("\n");
    assert.doesNotMatch(
      combined,
      stale50Re,
      `stale 50-place Free plan wording regressed in lib/site-content.ts (${locale})`,
    );
    const pricingSection = about.sections[2]?.text ?? "";
    assert.match(
      pricingSection,
      /15\s*(?:saved places|個地點|个地点|件|곳)/i,
      `expected Free plan 15-place limit in lib/site-content.ts (${locale})`,
    );
  }

  const guardedFiles = [
    "README.md",
    "lib/site-content.ts",
    "lib/markdown.ts",
    "app/privacy/PrivacyClient.tsx",
    "app/TestList.tsx",
    "app/en/guides/guides-en.json",
    "app/zh-tw/guides/[slug]/page.tsx",
    "app/en/guides/[slug]/page.tsx",
  ];
  for (const relPath of guardedFiles) {
    const content = readFileSync(resolve(repoRoot, relPath), "utf8");
    assert.doesNotMatch(content, stale50Re, `stale 50-place claim found in ${relPath}`);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Deliverable 2: Native SSR /list Share Landing Page
// ─────────────────────────────────────────────────────────────────────────────

test("/list SSR resolves short-code (?c=), renders OG + app-clip-display=card + pt/ct/mt=8 + Apple Maps + inline CRM", async () => {
  const fetchedUrls = [];
  const query = parseSharedListQuery(
    "c=ListCode99&utm_source=threads&utm_campaign=taipei_coffee&utm_content=reel01&ref=bio",
  );
  const resolution = await resolveSharedList(query, {
    apiBaseUrl: "https://api.example.test",
    fetchImpl: async (url) => {
      fetchedUrls.push(String(url));
      return Response.json(SAMPLE_LIST_PAYLOAD, { status: 200 });
    },
  });

  assert.equal(resolution.kind, "ok");
  assert.deepEqual(fetchedUrls, ["https://api.example.test/v0/shared-list-links/ListCode99"]);

  const { status, html } = renderSharedListHtml({
    query,
    resolution,
    acceptLanguage: "zh-TW,zh;q=0.9",
    providerToken: "126789012",
  });

  assert.equal(status, 200);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.equal(
    LIST_SMART_APP_BANNER_CONTENT,
    "app-id=6769216556, app-clip-bundle-id=com.wanderly.app.Clip, app-clip-display=card",
  );
  assert.ok(
    html.includes(
      '<meta name="apple-itunes-app" content="app-id=6769216556, app-clip-bundle-id=com.wanderly.app.Clip, app-clip-display=card" />',
    ),
    "must emit exact App Clip card Smart App Banner meta tag",
  );
  assert.match(html, /<title>台北中山週末咖啡清單｜Savvy<\/title>/);
  assert.match(html, /<meta property="og:title" content="台北中山週末咖啡清單" \/>/);
  assert.match(html, /JhiNResH 分享/);
  assert.match(html, /2 個地點/);
  assert.match(html, /COFFEE XOVER 咖啡手搖概念店/);
  assert.match(html, /雙連圓仔湯/);
  assert.match(html, /href="https:\/\/maps\.apple\.com\/\?ll=25\.0604519,121\.5207306/);
  assert.doesNotMatch(html, /maps\.google|googleapis|gstatic/i);

  // Preserves query params in Universal Link & deep link.
  const canonical = buildListCanonicalUrl(query, { resolvedCode: "ListCode99" });
  const deepLink = buildSavvyListDeepLink(query, { resolvedCode: "ListCode99" });
  assert.equal(
    canonical,
    "https://savvy.jeezlabs.io/list?c=ListCode99&utm_source=threads&utm_campaign=taipei_coffee&utm_content=reel01&ref=bio",
  );
  assert.equal(
    deepLink,
    "savvy://list?c=ListCode99&utm_source=threads&utm_campaign=taipei_coffee&utm_content=reel01&ref=bio",
  );
  assert.ok(html.includes(`href="${deepLink.replaceAll("&", "&amp;")}"`));

  // App Store CTA carries pt, ct, and mt=8 via lib/app-store-attribution.mjs.
  const storeUrl = new URL(
    buildAttributedListAppStoreUrl(
      "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
      query,
      "ListCode99",
      "126789012",
    ),
  );
  assert.equal(storeUrl.searchParams.get("pt"), "126789012");
  assert.equal(storeUrl.searchParams.get("ct"), "threads_taipei_coffee_reel01");
  assert.equal(storeUrl.searchParams.get("mt"), "8");
  assert.ok(html.includes("pt=126789012"));
  assert.ok(html.includes("ct=threads_taipei_coffee_reel01"));
  assert.ok(html.includes("mt=8"));

  // Inline CRM email capture form posts to /api/test-list with honeypot.
  assert.match(html, /<form[^>]*action="\/api\/test-list"[^>]*data-source="shared-list"/);
  assert.match(html, /name="website"/);
});

test("/list SSR decodes both standard base64 (including space-for-plus) and base64url ?d= payloads with ?r= override", async () => {
  const b64Standard = encodeBase64(SAMPLE_LIST_PAYLOAD);
  const b64Url = encodeBase64Url(SAMPLE_LIST_PAYLOAD);
  const b64WithSpaces = b64Standard.replaceAll("+", " ");

  for (const [label, token] of [
    ["standard base64", b64Standard],
    ["base64url", b64Url],
    ["base64 with space-for-plus", b64WithSpaces],
  ]) {
    const decoded = decodeEmbeddedListToken(token, "editor");
    assert.ok(decoded, `expected ${label} to decode`);
    assert.equal(decoded.title, "台北中山週末咖啡清單");
    assert.equal(decoded.viewerRole, "editor");
    assert.equal(decoded.items.length, 2);

    const query = parseSharedListQuery(new URLSearchParams({ d: token, r: "editor", ref: "line_dm" }));
    const res = await resolveSharedList(query);
    assert.equal(res.kind, "ok", `expected ok resolution for ${label}`);

    const { status, html } = renderSharedListHtml({
      query,
      resolution: res,
      acceptLanguage: "en-US,en;q=0.9",
      providerToken: "126789012",
    });
    assert.equal(status, 200);
    assert.match(html, /<html lang="en">/);
    assert.match(html, /Open List in Savvy/);
    assert.ok(html.includes("ct=line_dm_list_share"));
    assert.ok(html.includes("pt=126789012"));
    assert.ok(html.includes("mt=8"));
  }
});

test("/list SSR handles empty, malformed, expired, not_found, and upstream-error payloads gracefully with zero crashes", async () => {
  const cases = [
    ["empty query", "", 200, /把朋友分享的清單直接存進地圖/],
    ["blank d", "d=", 200, /把朋友分享的清單直接存進地圖/],
    ["garbage base64 d", "d=!!!not_base64!!!", 404, /找不到這個分享清單連結/],
    ["empty json object d", `d=${encodeBase64({})}`, 404, /找不到這個分享清單連結/],
    ["array json d", `d=${encodeBase64(["a", "b"])}`, 404, /找不到這個分享清單連結/],
    ["oversized d (>96KB)", `d=${"A".repeat(100_000)}`, 404, /找不到這個分享清單連結/],
    ["too-short c", "c=abc", 404, /找不到這個分享清單連結/],
    ["path traversal c", "c=../etc/passwd", 404, /找不到這個分享清單連結/],
    ["xss c", "c=<script>alert(1)</script>", 404, /找不到這個分享清單連結/],
  ];

  for (const [label, qs, expectedStatus, expectedHeading] of cases) {
    const query = parseSharedListQuery(qs);
    const resolution = await resolveSharedList(query);
    const { status, html } = renderSharedListHtml({
      query,
      resolution,
      providerToken: "126789012",
    });
    assert.equal(status, expectedStatus, `status mismatch for ${label}`);
    assert.match(html, expectedHeading, `heading mismatch for ${label}`);
    assert.ok(
      html.includes(`content="${LIST_SMART_APP_BANNER_CONTENT}"`),
      `missing App Clip banner on ${label}`,
    );
    assert.doesNotMatch(html, /<script>alert\(/i, `XSS leaked on ${label}`);
    assert.doesNotMatch(html, /etc\/passwd/, `traversal echoed into HTML on ${label}`);
  }

  for (const [httpStatus, expectedKind, expectedOutStatus] of [
    [404, "not_found", 404],
    [410, "expired", 410],
    [500, "error", 503],
  ]) {
    const query = parseSharedListQuery("c=ValidCode123");
    const resolution = await resolveSharedList(query, {
      apiBaseUrl: "https://api.example.test",
      fetchImpl: async () => new Response("{}", { status: httpStatus }),
    });
    assert.equal(resolution.kind, expectedKind);
    const { status, html } = renderSharedListHtml({ query, resolution });
    assert.equal(status, expectedOutStatus);
    assert.ok(html.includes(`content="${LIST_SMART_APP_BANNER_CONTENT}"`));
  }
});

test("/list SSR strictly escapes XSS, strips bidi/control chars, rejects javascript: URLs, and never splits UTF-16 surrogates", () => {
  const xssPayload = {
    list: {
      id: 'id" onclick="alert(1)',
      title: `</title><script>alert("xss")</script>\u202E${"🍜".repeat(80)}`,
      note: `"><img src=x onerror=alert(1)>`,
      ownerDisplayName: `<b>Evil</b>`,
      items: [
        {
          id: "1",
          title: `<svg/onload=alert(1)>店名`,
          subtitle: `" autofocus onfocus=alert(1) x="`,
          latitude: 25.05,
          longitude: 121.52,
          category: `<script>bad</script>`,
          rating: 99,
          reviewCount: -5,
          sourceURL: "javascript:alert(1)",
          photoURLs: [
            "javascript:alert(2)",
            "https://maps.googleapis.com/maps/api/place/photo?photo_reference=leak",
          ],
          note: `</style><script>alert(3)</script>`,
        },
      ],
    },
  };

  const sanitized = sanitizeSharedListPayload(xssPayload);
  assert.ok(sanitized);
  assert.equal(sanitized.items[0].rating, null);
  assert.equal(sanitized.items[0].reviewCount, null);
  assert.equal(sanitized.items[0].sourceURL, null);

  const query = parseSharedListQuery(
    new URLSearchParams({
      c: "SafeCode1234",
      utm_source: `threads"><script>alert(9)</script>`,
      ref: `x' onmouseover='alert(8)`,
    }),
  );

  const { status, html } = renderSharedListHtml({
    query,
    resolution: { kind: "ok", code: "SafeCode1234", list: sanitized },
  });

  assert.equal(status, 200);
  assert.equal(hasLoneSurrogate(html), false, "HTML must never contain lone UTF-16 surrogates");
  assert.doesNotMatch(html, /<script>alert\(/i);
  assert.doesNotMatch(html, /<img[^>]*onerror=/i);
  assert.doesNotMatch(html, /<svg\/onload=/i);
  assert.doesNotMatch(html, /javascript:/i);
  assert.doesNotMatch(html, /onmouseover=/i);
  assert.doesNotMatch(html, /\u202E/);
  assert.doesNotMatch(html, /photo_reference|googleapis/i);

  // Ensure the single inline progressive-enhancement script contains zero user payload data.
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  assert.doesNotMatch(scripts[0][1], /alert\(|Evil|SafeCode1234|🍜/);
});

test("/list SSR renders LINE, Instagram, and WeChat in-app browser escape notices preserving query params", () => {
  const query = parseSharedListQuery("c=ListCode99&utm_source=line&ref=chat");
  const list = sanitizeSharedListPayload(SAMPLE_LIST_PAYLOAD);
  const cases = [
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari Line/14.20.0", /data-browser-hint="line"/, /openExternalBrowser=1/],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Instagram 350.0", /data-browser-hint="instagram"/, null],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) MicroMessenger/8.0.50", /data-browser-hint="wechat"/, null],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Version/18.0 Mobile Safari/604.1", null, null],
  ];

  for (const [ua, hintRe, extraRe] of cases) {
    const { html } = renderSharedListHtml({
      query,
      resolution: { kind: "ok", code: "ListCode99", list },
      userAgent: ua,
    });
    if (hintRe) {
      assert.match(html, hintRe, `expected hint for UA: ${ua}`);
    } else {
      assert.doesNotMatch(html, /data-browser-hint=/, `unexpected hint for UA: ${ua}`);
    }
    if (extraRe) {
      assert.match(html, extraRe);
      assert.ok(html.includes("c=ListCode99&amp;utm_source=line&amp;ref=chat&amp;openExternalBrowser=1"));
    }
  }
});

test("app/list/route.ts GET and HEAD return hardened SSR headers and empty HEAD body", async () => {
  const token = encodeBase64Url(SAMPLE_LIST_PAYLOAD);
  const url = new URL(`https://savvy.jeezlabs.io/list?d=${token}&utm_source=ig`);
  const fakeReq = {
    nextUrl: url,
    headers: new Headers({
      "user-agent": "Mozilla/5.0 (iPhone) Safari/604.1",
      "accept-language": "zh-TW,zh;q=0.9",
    }),
  };

  const getRes = await listRouteMod.GET(fakeReq);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.headers.get("content-type"), "text/html; charset=utf-8");
  assert.equal(getRes.headers.get("cache-control"), "private, no-store");
  assert.equal(getRes.headers.get("vary"), "Accept, User-Agent, Accept-Language");
  assert.equal(getRes.headers.get("referrer-policy"), "no-referrer");
  assert.equal(getRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(getRes.headers.get("x-robots-tag"), "noindex, nofollow");
  const body = await getRes.text();
  assert.match(body, /台北中山週末咖啡清單/);

  const headRes = await listRouteMod.HEAD(fakeReq);
  assert.equal(headRes.status, 200);
  assert.equal(await headRes.text(), "");
});

// ─────────────────────────────────────────────────────────────────────────────
// Deliverable 3: First-Party CRM Email Capture Bar + /api/test-list Contract
// ─────────────────────────────────────────────────────────────────────────────

test("POST /api/test-list validates emails, enforces Content-Type/Origin, supports source tag, and absorbs honeypot silently", async () => {
  const makeRequest = (body, { origin = "https://savvy.jeezlabs.io", contentType = "application/json" } = {}) =>
    new Request("https://savvy.jeezlabs.io/api/test-list", {
      method: "POST",
      headers: {
        Host: "savvy.jeezlabs.io",
        Origin: origin,
        "Content-Type": contentType,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  // Invalid email matrix -> HTTP 400 { state: "invalid" }
  for (const badEmail of ["", "not-an-email", "a@b", "user@@example.com", "<script>@x.com", `${"a".repeat(250)}@x.com`]) {
    const res = await testListRouteMod.POST(makeRequest({ email: badEmail, source: "post-footer" }));
    assert.equal(res.status, 400, `expected 400 for email=${badEmail}`);
    assert.deepEqual(await res.json(), { state: "invalid" });
  }

  // Non-JSON content type -> HTTP 415
  const formRes = await testListRouteMod.POST(
    makeRequest("email=a@example.com", { contentType: "application/x-www-form-urlencoded" }),
  );
  assert.equal(formRes.status, 415);

  // Cross-origin request -> HTTP 403
  const corsRes = await testListRouteMod.POST(
    makeRequest({ email: "valid@example.com" }, { origin: "https://evil.example" }),
  );
  assert.equal(corsRes.status, 403);

  // Honeypot filled -> benign 200 { state: "confirmed" } without touching Resend
  const hpRes = await testListRouteMod.POST(
    makeRequest({ email: "bot@example.com", website: "https://spam.invalid", source: "post-footer" }),
  );
  assert.equal(hpRes.status, 200);
  assert.deepEqual(await hpRes.json(), { state: "confirmed" });

  // Source attribution normalization
  assert.deepEqual(
    testListResendMod.normalizeSignupAttribution({
      city: "台北",
      guideSlug: "shuanglian",
      source: "metro-footer",
      lang: "zh-Hant",
    }),
    { city: "台北", guideSlug: "shuanglian", source: "metro-footer", lang: "zh-Hant" },
  );
  assert.equal(
    testListResendMod.normalizeSignupAttribution({
      source: "<script>bad</script>",
    }),
    null,
  );
});

test("EmailCaptureBar is mounted on /zh-tw/posts/[slug] and /metro/[slug] and honors Emil Design Engineering CSS craft", () => {
  const barTsx = readFileSync(resolve(repoRoot, "app/components/EmailCaptureBar.tsx"), "utf8");
  const barCss = readFileSync(resolve(repoRoot, "app/components/email-capture-bar.css"), "utf8");
  const postPage = readFileSync(resolve(repoRoot, "app/zh-tw/posts/[slug]/page.tsx"), "utf8");
  const metroPage = readFileSync(resolve(repoRoot, "app/metro/[slug]/page.tsx"), "utf8");

  assert.match(barTsx, /^"use client";/);
  assert.ok(barTsx.includes('fetch("/api/test-list"'));
  assert.ok(barTsx.includes("非 iOS 或晚點再裝？留 Email 領這篇實拍地圖＋每週五《台北無業配新店雷達》"));
  assert.ok(barTsx.includes('name="website"'), "honeypot input required");
  assert.ok(barTsx.includes('role="status"'), "accessible status region required");

  // Emil Design Engineering invariants on CSS
  assert.doesNotMatch(barCss, /transition\s*:\s*all/i);
  assert.doesNotMatch(barCss, /scale\(\s*0\s*\)/);
  assert.match(barCss, /cubic-bezier\(0\.23,\s*1,\s*0\.32,\s*1\)/);
  assert.match(barCss, /transform:\s*scale\(0\.97\)/);
  assert.match(barCss, /@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)/);
  assert.match(barCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);

  // Mounted in both target pages without touching Home or SiteChrome
  assert.match(postPage, /<EmailCaptureBar\s+source="post-footer"/);
  assert.match(metroPage, /<EmailCaptureBar\s+source="metro-footer"/);
});
