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
  MAX_LIST_TOKEN_CHARS,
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
// Deliverable 1: 15 -> 50 Free-tier FAQ & Copy Parity Invariant
// ─────────────────────────────────────────────────────────────────────────────

test("FAQ & pricing parity: every locale in lib/site-content.ts and README/guides enforces 50 places (zero 15-place regressions)", () => {
  const stale15Re =
    /15\s*(?:saved\s+places|places|spots|個地點|个地点|處|处|件|곳|家|軒|か所)|15-place|Free\s*=\s*15/i;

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
      stale15Re,
      `stale 15-place Free plan wording regressed in lib/site-content.ts (${locale})`,
    );
    const pricingSection = about.sections[2]?.text ?? "";
    assert.match(
      pricingSection,
      /50\s*(?:saved places|個地點|个地点|件|곳)/i,
      `expected Free plan 50-place limit in lib/site-content.ts (${locale})`,
    );
  }

  const guardedFiles = [
    "README.md",
    "lib/site-content.ts",
    "lib/markdown.ts",
    "lib/legal-content.ts",
    "app/components/LegalDocumentView.tsx",
    "app/privacy/page.tsx",
    "app/terms/page.tsx",
    "app/TestList.tsx",
    "app/en/guides/guides-en.json",
    "app/zh-tw/guides/[slug]/page.tsx",
    "app/en/guides/[slug]/page.tsx",
  ];
  for (const relPath of guardedFiles) {
    const content = readFileSync(resolve(repoRoot, relPath), "utf8");
    assert.doesNotMatch(content, stale15Re, `stale 15-place claim found in ${relPath}`);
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

  // Inline CRM email capture form posts to /api/test-list with honeypot and short-code pagePath.
  assert.match(
    html,
    /<form[^>]*action="\/api\/test-list"[^>]*data-source="shared-list"[^>]*data-page-path="\/list\?c=ListCode99"/,
  );
  assert.match(html, /name="website"/);
});

test("buildAttributedListAppStoreUrl resolves NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN with fallback to NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN", () => {
  const savedApple = process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN;
  const savedLegacy = process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN;
  const base = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556";
  const query = parseSharedListQuery(
    new URLSearchParams({ utm_source: "threads", utm_campaign: "taipei_coffee" }),
  );
  const cases = [
    { name: "apple env only", apple: "126789012", legacy: undefined, arg: undefined, expectedPt: "126789012" },
    { name: "apple env beats legacy env", apple: " 126789012 ", legacy: "98765432", arg: undefined, expectedPt: "126789012" },
    { name: "blank apple env falls back to legacy env", apple: "   ", legacy: " 98765432 ", arg: undefined, expectedPt: "98765432" },
    { name: "explicit arg overrides both envs", apple: "126789012", legacy: "98765432", arg: "55443322", expectedPt: "55443322" },
    { name: "invalid token omitted safely", apple: "bad-pt", legacy: undefined, arg: undefined, expectedPt: null },
  ];

  try {
    for (const tc of cases) {
      if (tc.apple === undefined) delete process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN;
      else process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN = tc.apple;
      if (tc.legacy === undefined) delete process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN;
      else process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN = tc.legacy;

      const parsed = new URL(buildAttributedListAppStoreUrl(base, query, "List99", tc.arg));
      assert.equal(parsed.searchParams.get("pt"), tc.expectedPt, tc.name);
      assert.equal(parsed.searchParams.get("ct"), "threads_taipei_coffee", tc.name);
      assert.equal(parsed.searchParams.get("mt"), "8", tc.name);
    }
  } finally {
    if (savedApple === undefined) delete process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN;
    else process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN = savedApple;
    if (savedLegacy === undefined) delete process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN;
    else process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN = savedLegacy;
  }
});

test("/list SSR enforces consistent ?d= token budget: <= MAX_LIST_TOKEN_CHARS preserves d everywhere, > limit degrades explicitly without dropping d on a success page", async () => {
  assert.equal(MAX_LIST_TOKEN_CHARS, 7600);

  // Build a valid base64url payload whose encoded token is EXACTLY 7,600 chars (5,700 UTF-8 bytes).
  const baseObj = {
    list: {
      id: "boundary-list",
      title: "台北大安週末咖啡地圖",
      note: "",
      ownerDisplayName: "Savvy",
      viewerRole: "viewer",
      items: [
        {
          id: "spot-1",
          title: "COFFEE XOVER",
          subtitle: "台北市中山區錦西街31號1樓",
          latitude: 25.0604519,
          longitude: 121.5207306,
          category: "Cafe",
          rating: 4.8,
          reviewCount: 128,
          photoURLs: [],
          note: "手沖單品",
        },
      ],
    },
    role: "viewer",
  };
  const targetBytes = (MAX_LIST_TOKEN_CHARS / 4) * 3; // 5700 bytes -> exactly 7600 base64url chars
  // Spread padding across clean items so payload stays valid after item/note caps.
  const exactItems = [];
  let idx = 0;
  while (Buffer.byteLength(JSON.stringify({ ...baseObj, list: { ...baseObj.list, items: exactItems } }), "utf8") < targetBytes - 260) {
    idx += 1;
    exactItems.push({
      id: `spot-${idx}`,
      title: `Place ${String(idx).padStart(2, "0")}`,
      subtitle: "123 Taipei Street, Da'an District",
      latitude: 25.033 + idx * 0.0001,
      longitude: 121.543 + idx * 0.0001,
      category: "Cafe",
      rating: 4.7,
      reviewCount: 50 + idx,
      photoURLs: [],
      note: "A".repeat(80),
    });
  }
  const exactPayload = { ...baseObj, list: { ...baseObj.list, items: exactItems } };
  const remaining = targetBytes - Buffer.byteLength(JSON.stringify(exactPayload), "utf8");
  assert.ok(remaining >= 0 && remaining <= 400, `unexpected padding delta: ${remaining}`);
  exactPayload.list.note = "N".repeat(remaining);
  assert.equal(Buffer.byteLength(JSON.stringify(exactPayload), "utf8"), targetBytes);

  const exactToken = encodeBase64Url(exactPayload);
  assert.equal(exactToken.length, MAX_LIST_TOKEN_CHARS);

  // 1) Exact boundary (=== 7,600 chars): decodes, renders 200, and preserves `d` in savvy://list, canonical, and LINE escape.
  const exactQuery = parseSharedListQuery(new URLSearchParams({ d: exactToken, utm_source: "line" }));
  assert.equal(exactQuery.rawData, exactToken);
  const exactRes = await resolveSharedList(exactQuery);
  assert.equal(exactRes.kind, "ok");

  const { status: exactStatus, html: exactHtml } = renderSharedListHtml({
    query: exactQuery,
    resolution: exactRes,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari Line/14.20.0",
    acceptLanguage: "zh-TW,zh;q=0.9",
  });
  assert.equal(exactStatus, 200);
  const expectedCanonical = buildListCanonicalUrl(exactQuery, { includeValidatedData: true });
  const expectedDeepLink = buildSavvyListDeepLink(exactQuery, { includeValidatedData: true });
  assert.ok(expectedCanonical.includes(`d=${exactToken}`), "canonical must preserve d at exact limit");
  assert.ok(expectedDeepLink.includes(`d=${exactToken}`), "deep link must preserve d at exact limit");
  assert.ok(
    exactHtml.includes(`href="${expectedDeepLink.replaceAll("&", "&amp;")}"`),
    "primary CTA must include full savvy://list?d=... at exact limit",
  );
  assert.ok(
    exactHtml.includes(`<link rel="canonical" href="${expectedCanonical.replaceAll("&", "&amp;")}" />`),
    "canonical link must preserve d at exact limit",
  );
  assert.ok(
    exactHtml.includes(`${expectedCanonical.replaceAll("&", "&amp;")}&amp;openExternalBrowser=1`),
    "LINE escape link must preserve d at exact limit",
  );
  assert.match(exactHtml, /data-page-path="\/explore"/, "embedded ?d= list CRM form uses safe /explore pagePath");

  // 2) Just over boundary (20-place payload exceeding 7,600 chars, reproducing Codex P2 #1):
  const oversizedPayload = {
    list: {
      id: "oversized-20-places",
      title: "台北 20 間口袋名單",
      note: "完整備註與地址",
      ownerDisplayName: "JhiNResH",
      viewerRole: "viewer",
      items: Array.from({ length: 20 }, (_, i) => ({
        id: `place-${i + 1}`,
        title: `台北無業配實拍餐廳第 ${i + 1} 號分店`,
        subtitle: `台北市大安區忠孝東路四段 ${100 + i} 巷 ${10 + i} 號 1 樓（捷運忠孝敦化站步行 4 分鐘）`,
        latitude: 25.041 + i * 0.001,
        longitude: 121.551 + i * 0.001,
        category: "Restaurant",
        rating: 4.7,
        reviewCount: 240 + i,
        photoURLs: [],
        note: `必點招牌餐點與訂位提醒：建議提前兩週預約晚間時段，現金或行動支付皆可（第 ${i + 1} 間）。`,
      })),
    },
    role: "viewer",
  };
  const oversizedToken = encodeBase64Url(oversizedPayload);
  assert.ok(oversizedToken.length > MAX_LIST_TOKEN_CHARS, `expected oversized token > ${MAX_LIST_TOKEN_CHARS}, got ${oversizedToken.length}`);
  assert.equal(decodeEmbeddedListToken(oversizedToken), null, "decodeEmbeddedListToken must reject > limit");

  const overQuery = parseSharedListQuery(new URLSearchParams({ d: oversizedToken, utm_source: "line" }));
  assert.equal(overQuery.hasData, true);
  assert.equal(overQuery.rawData, null, "parseSharedListQuery must drop oversized rawData consistently");

  const overRes = await resolveSharedList(overQuery);
  assert.equal(overRes.kind, "invalid");

  for (const [acceptLanguage, copyRe] of [
    ["zh-TW,zh;q=0.9", /過長|不完整/],
    ["en-US,en;q=0.9", /too long|incomplete/i],
  ]) {
    const { status: overStatus, html: overHtml } = renderSharedListHtml({
      query: overQuery,
      resolution: overRes,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari Line/14.20.0",
      acceptLanguage,
    });
    assert.equal(overStatus, 404, "oversized ?d= must never render a 200 success list page");
    assert.match(overHtml, copyRe, "fallback must explain the list link may be too long or incomplete");
    assert.doesNotMatch(overHtml, /savvy:\/\/list/, "fallback must not emit bare savvy://list CTA without list data");
    assert.equal(overHtml.includes(oversizedToken), false, "oversized token must never be echoed into HTML");
  }

  // 3) Single-char boundary above limit (7,601 chars) is also rejected.
  const plusOneQuery = parseSharedListQuery(`d=${"A".repeat(MAX_LIST_TOKEN_CHARS + 1)}`);
  assert.equal(plusOneQuery.rawData, null);
  assert.equal((await resolveSharedList(plusOneQuery)).kind, "invalid");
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

  // Source attribution & same-origin pagePath normalization
  assert.deepEqual(
    testListResendMod.normalizeSignupAttribution({
      city: "台北",
      guideSlug: "shuanglian",
      source: "metro-footer",
      lang: "zh-Hant",
      pagePath: "/metro/shuanglian",
    }),
    {
      city: "台北",
      guideSlug: "shuanglian",
      source: "metro-footer",
      lang: "zh-Hant",
      pagePath: "/metro/shuanglian",
    },
  );
  for (const validPath of [
    "/zh-tw/posts/taipei-zhongshan-coffee",
    "/zh-tw/travel/taipei-dingxi-food",
    "/zh-cn/travel/taipei-dingxi-food",
    "/en/travel/taipei-dingxi-food",
    "/ja/travel/taipei-dingxi-food",
    "/ko/travel/taipei-dingxi-food",
    "/metro/shuanglian",
    "/list",
    "/list?c=ListCode99",
    "/p/AbCd1234",
    "/explore",
  ]) {
    assert.deepEqual(
      testListResendMod.normalizeSignupAttribution({ pagePath: validPath }),
      { pagePath: validPath },
      `expected valid same-origin pagePath to pass: ${validPath}`,
    );
  }
  for (const hostilePath of [
    "https://evil.com/metro/shuanglian",
    "http://evil.com/list",
    "//evil.com/metro/shuanglian",
    "javascript:alert(1)",
    "/metro/shuanglian/../../etc/passwd",
    "/metro/shuanglian?next=https://evil.com",
    "/list?d=eyJ0aXRsZSI6IkEifQ==",
    "/zh-tw/travel/taipei-dingxi-food?d=evil",
    "/zh-tw/travel/taipei-dingxi-food/extra",
    "/zh-tw/posts/foo\r\nBcc:victim@example.com",
    "/zh-tw/posts/foo%0d%0aX:1",
    "/metro/foo\"><script>alert(1)</script>",
  ]) {
    assert.equal(
      testListResendMod.normalizeSignupAttribution({ pagePath: hostilePath }),
      null,
      `expected hostile pagePath to be rejected: ${hostilePath}`,
    );
  }
  assert.equal(
    testListResendMod.normalizeSignupAttribution({
      source: "<script>bad</script>",
    }),
    null,
  );
});

test("EmailCaptureBar is mounted on /zh-tw/posts/[slug] and /metro/[slug] with pagePath and honors Emil Design Engineering CSS craft", () => {
  const barTsx = readFileSync(resolve(repoRoot, "app/components/EmailCaptureBar.tsx"), "utf8");
  const barCss = readFileSync(resolve(repoRoot, "app/components/email-capture-bar.css"), "utf8");
  const postPage = readFileSync(resolve(repoRoot, "app/zh-tw/posts/[slug]/page.tsx"), "utf8");
  const metroPage = readFileSync(resolve(repoRoot, "app/metro/[slug]/page.tsx"), "utf8");

  assert.match(barTsx, /^"use client";/);
  assert.ok(barTsx.includes('fetch("/api/test-list"'));
  assert.ok(barTsx.includes("payload.pagePath = resolvedPagePath"), "EmailCaptureBar must forward pagePath");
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

  // Mounted in both target pages with explicit pagePath without touching Home or SiteChrome
  assert.match(postPage, /<EmailCaptureBar\s+source="post-footer"[^>]*pagePath=\{postPath\(post\)\}/);
  assert.match(metroPage, /<EmailCaptureBar\s+source="metro-footer"[^>]*pagePath=\{`\/metro\/\$\{station\.slug\}`\}/);
});

test("PR3: ?d= editorial list extracts validated same-origin /travel/<slug> pagePath, shows Threads Safari copy, and renders travel guide link in email", async () => {
  const emailMod = await import("../../lib/test-list-email.mjs");
  const payload = {
    role: "viewer",
    list: {
      id: "list-dingxi",
      title: "頂溪站｜永和巷弄在地吃這 6 家",
      ownerDisplayName: "Savvy",
      viewerRole: "viewer",
      items: [
        {
          id: "item-1",
          title: "竹林雞肉-永和總店",
          subtitle: "新北市永和區竹林路39巷13號",
          latitude: 25.0146663,
          longitude: 121.5184932,
          sourceURL: "https://savvy.jeezlabs.io/zh-tw/travel/taipei-dingxi-food",
          photoURLs: ["https://savvy.jeezlabs.io/posts/taipei-dingxi-food/pin-01.webp"],
        },
      ],
    },
  };
  const token = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
  const query = parseSharedListQuery(`d=${encodeURIComponent(token)}&r=viewer`);
  const resolution = await resolveSharedList(query);
  assert.equal(resolution.kind, "ok");

  const { status, html } = renderSharedListHtml({
    query,
    resolution,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22C152 Barcelona 361.0.0.29.108",
  });
  assert.equal(status, 200);
  assert.match(html, /data-browser-hint="threads"/);
  assert.match(html, /在 Safari 開啟/);
  assert.match(html, /data-page-path="\/zh-tw\/travel\/taipei-dingxi-food"/);
  assert.doesNotMatch(html, /iOS 專屬[^<]*iOS 專屬/, "verified caption must not duplicate iOS 專屬");

  // Confirmation email renders crisp guide link when pagePath is /zh-tw/travel/<slug>
  const emailText = emailMod.confirmationTextFor(
    undefined,
    undefined,
    "/zh-tw/travel/taipei-dingxi-food",
  );
  const emailHtml = emailMod.confirmationHtml(undefined, {
    pagePath: "/zh-tw/travel/taipei-dingxi-food",
  });
  assert.match(emailText, /重開這份實拍地圖指南/);
  assert.match(emailText, /https:\/\/savvy\.jeezlabs\.io\/zh-tw\/travel\/taipei-dingxi-food/);
  assert.match(emailHtml, /重開這份實拍地圖指南/);
  assert.match(emailHtml, /https:\/\/savvy\.jeezlabs\.io\/zh-tw\/travel\/taipei-dingxi-food/);
});
