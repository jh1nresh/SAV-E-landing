import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SHARE_OG_IMAGE_URL,
  SMART_APP_BANNER_CONTENT,
  buildAppleMapsUrl,
  buildSavvyDeepLink,
  decodeEmbeddedPlaceToken,
  detectInAppBrowser,
  escapeHtml,
  prefersEnglish,
  renderSharedPlaceHtml,
  resolveSharedPlace,
  safeHttpUrl,
  safePublicOgImageUrl,
  sanitizeSharedPlacePayload,
  sanitizeSharedPlaceSender,
} from "../../lib/shared-place.ts";

const SAMPLE_RECEIPT = {
  code: "Z4iipfdr",
  url: "https://savvy.jeezlabs.io/p/Z4iipfdr",
  payload: {
    id: "",
    name: "COFFEE XOVER 咖啡手搖概念店",
    address: "10449台灣臺北市中山區錦西街31號1樓",
    lat: 25.0604519,
    lng: 121.5207306,
    category: "Cafe",
    rating: null,
    reviewCount: null,
    priceRange: null,
    hours: null,
    sourceLabel: "Instagram",
    sourceURL: "https://www.instagram.com/reel/DSmfEzZEriG/",
    photoURLs: [],
    note: null,
  },
  sender: {
    displayName: "JhiNResH",
    publicLabel: "JhiNResH",
  },
};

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

test("renders instant-paint zero-JS SSR HTML with full Savvy OG/Twitter/SmartBanner metadata", () => {
  const { status, html } = renderSharedPlaceHtml({
    code: "Z4iipfdr",
    resolution: { kind: "ok", receipt: SAMPLE_RECEIPT },
    userAgent: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    acceptLanguage: "zh-TW,zh;q=0.9",
  });

  assert.equal(status, 200);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.doesNotMatch(html, /<script\b/i);
  assert.doesNotMatch(html, /\bSAV-E\b/);
  assert.doesNotMatch(html, /\/favicon\.ico/);
  assert.match(html, /<link rel="icon" href="\/icon\.png" \/>/);

  assert.match(html, /<title>COFFEE XOVER 咖啡手搖概念店｜Savvy<\/title>/);
  assert.match(html, /<meta property="og:site_name" content="Savvy" \/>/);
  assert.match(html, /<meta property="og:title" content="COFFEE XOVER 咖啡手搖概念店" \/>/);
  assert.match(
    html,
    /<meta property="og:description" content="JhiNResH 分享給你 · 10449台灣臺北市中山區錦西街31號1樓 · Cafe" \/>/,
  );
  assert.match(html, /<meta property="og:url" content="https:\/\/savvy\.jeezlabs\.io\/p\/Z4iipfdr" \/>/);
  assert.match(
    html,
    new RegExp(`<meta property="og:image" content="${DEFAULT_SHARE_OG_IMAGE_URL.replaceAll(".", "\\.")}" />`),
  );
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/);
  assert.match(
    html,
    new RegExp(`<meta name="apple-itunes-app" content="${SMART_APP_BANNER_CONTENT.replaceAll(".", "\\.")}" />`),
  );
  assert.match(html, /app-clip-display=card/);

  assert.match(html, /<h1>COFFEE XOVER 咖啡手搖概念店<\/h1>/);
  assert.match(html, /10449台灣臺北市中山區錦西街31號1樓/);
  assert.match(html, /JhiNResH 分享/);
  assert.match(html, /href="savvy:\/\/p\/Z4iipfdr"/);
  assert.match(html, /href="https:\/\/maps\.apple\.com\/\?ll=25\.0604519,121\.5207306&amp;q=COFFEE%20XOVER/);
  assert.match(html, /href="https:\/\/www\.instagram\.com\/reel\/DSmfEzZEriG\/"/);
  assert.doesNotMatch(html, /maps\.google|googleapis|gstatic/i);
});

test("parameterized UA matrix detects Threads, Instagram, Facebook, XHS, LINE, WeChat, and standard browsers", () => {
  const cases = [
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22C152 Barcelona 361.0.0.29.108",
      "threads",
      /data-browser-hint="threads"/,
    ],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile/22A3354 Instagram 350.0.0.29.93", "instagram", /data-browser-hint="instagram"/],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile/22A3354 [FBAN/FBIOS;FBAV/480.0.0.45.107]", "facebook", /data-browser-hint="facebook"/],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile/22A3354 discover/8.42.0 Resolution/1179x2556", "xhs", /data-browser-hint="xhs"/],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile/22A3354 xhslink/1.0", "xhs", /data-browser-hint="xhs"/],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile/22A3354 Safari Line/14.20.0", "line", /openExternalBrowser=1/],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile/22A3354 MicroMessenger/8.0.50", "wechat", /data-browser-hint="wechat"/],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Version/18.0 Mobile/15E148 Safari/604.1", "none", null],
    ["facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "none", null],
    ["", "none", null],
  ];
  for (const [ua, expectedKind, expectedPattern] of cases) {
    assert.equal(detectInAppBrowser(ua), expectedKind, `UA: ${ua}`);
    const { html } = renderSharedPlaceHtml({
      code: "Z4iipfdr",
      resolution: { kind: "ok", receipt: SAMPLE_RECEIPT },
      userAgent: ua,
    });
    if (expectedPattern) {
      assert.match(html, expectedPattern, `expected hint for UA: ${ua}`);
    } else {
      assert.doesNotMatch(html, /data-browser-hint=/, `unexpected hint for UA: ${ua}`);
    }
  }
});

test("parameterized Accept-Language matrix respects RFC 9110 q-values, underscores, and tie-breaks", () => {
  const cases = [
    ["", false],
    ["zh-TW,zh;q=0.9,en;q=0.8", false],
    ["zh_TW,en_US;q=0.8", false],
    ["en-US,en;q=0.9", true],
    ["en_US,en;q=0.9", true],
    ["en-US;q=0.2, zh-TW;q=0.9", false],
    ["zh-TW;q=0, en;q=0.8", true],
    ["en;q=0, zh-Hant;q=0.5", false],
    ["ja,fr;q=0.8,en-GB;q=0.7", true],
    ["ja,ko;q=0.9", false],
  ];
  for (const [header, expected] of cases) {
    assert.equal(prefersEnglish(header), expected, `Accept-Language: ${header}`);
  }

  const { html } = renderSharedPlaceHtml({
    code: "Z4iipfdr",
    resolution: { kind: "ok", receipt: SAMPLE_RECEIPT },
    acceptLanguage: "zh-TW;q=0, en-US;q=0.9",
  });
  assert.match(html, /<html lang="en">/);
  assert.match(html, /Open in Savvy/);
  assert.match(html, /Open in Maps/);
  assert.match(html, /Shared by JhiNResH/);
});

test("sender fallback matrix mirrors iOS publicLabel (display_name -> @handle -> omitted)", () => {
  assert.deepEqual(sanitizeSharedPlaceSender({ display_name: "JhiNResH", handle: "jhin" }), {
    displayName: "JhiNResH",
    handle: "jhin",
    publicLabel: "JhiNResH",
  });
  assert.deepEqual(sanitizeSharedPlaceSender({ display_name: null, handle: "jhinresh" }), {
    displayName: undefined,
    handle: "jhinresh",
    publicLabel: "@jhinresh",
  });
  assert.deepEqual(sanitizeSharedPlaceSender({ display_name: "   ", handle: "@@jhinresh" }), {
    displayName: undefined,
    handle: "jhinresh",
    publicLabel: "@jhinresh",
  });
  assert.equal(sanitizeSharedPlaceSender({ display_name: null, handle: "  @@ " }), undefined);
  assert.equal(sanitizeSharedPlaceSender(null), undefined);

  const handleOnlyReceipt = {
    ...SAMPLE_RECEIPT,
    sender: sanitizeSharedPlaceSender({ display_name: null, handle: "eric_0418" }),
  };
  const { html } = renderSharedPlaceHtml({
    code: "Z4iipfdr",
    resolution: { kind: "ok", receipt: handleOnlyReceipt },
  });
  assert.match(html, /@eric_0418 分享/);
  assert.match(html, /分享紀錄已由 Savvy 驗證/);
});

test("property: XSS, BiDi overrides, C0 control chars, and emoji truncation never corrupt HTML or create lone surrogates", () => {
  const adversarialStrings = [
    `"><script>alert(1)</script>'&Café`,
    `<img src=x onerror=alert(2)>`,
    `</style><script>alert(3)</script>`,
    `" onmouseover="alert(4)`,
    `<svg onload=alert(5)>`,
    `Cafe \u202Eevil\u202C \u0000\u0007\u001F\u007F`,
    `${"a".repeat(199)}☕️🍜🔥`,
    `${"🍜".repeat(120)}`,
    `${"A".repeat(219)}🔥`,
    `Line 1\nLine 2\r\n<a href="javascript:alert(1)">click</a>`,
  ];

  for (const sample of adversarialStrings) {
    const sanitized = sanitizeSharedPlacePayload({
      name: sample,
      address: sample,
      lat: 25.06,
      lng: 121.52,
      category: sample,
      sourceLabel: sample,
      sourceURL: "https://example.com/post?a=1&b=2",
      photoURLs: [],
      note: sample,
    });
    assert.ok(sanitized, `sanitized payload should succeed for ${JSON.stringify(sample.slice(0, 24))}`);
    const sender = sanitizeSharedPlaceSender({ display_name: sample });
    const { status, html } = renderSharedPlaceHtml({
      code: "AbCd1234",
      resolution: {
        kind: "ok",
        receipt: {
          code: "AbCd1234",
          url: "https://savvy.jeezlabs.io/p/AbCd1234",
          payload: sanitized,
          sender,
        },
      },
    });
    assert.equal(status, 200);
    assert.doesNotMatch(html, /<script\b/i);
    assert.doesNotMatch(html, /<img src=x/i);
    assert.doesNotMatch(html, /<svg onload=/i);
    assert.doesNotMatch(html, /onmouseover="alert/i);
    assert.doesNotMatch(html, /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/);
    assert.equal(hasLoneSurrogate(html), false, "HTML must never contain unpaired UTF-16 surrogates");
    assert.ok(html.includes(escapeHtml(sanitized.name)));
  }
});

test("URL and OG image allowlist matrix blocks unsafe schemes, foreign Supabase buckets, traversal, and photo_reference", () => {
  for (const bad of [
    "javascript:alert(1)",
    "data:text/html,hi",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "https://user:pass@example.com/a",
    `https://example.com/${"a".repeat(2050)}`,
    "",
    "not a url",
  ]) {
    assert.equal(safeHttpUrl(bad), null, `expected null for ${bad.slice(0, 40)}`);
  }
  assert.equal(safeHttpUrl("https://www.instagram.com/reel/abc/"), "https://www.instagram.com/reel/abc/");

  const ownSupabase = "myproj123.supabase.co";
  const ogCases = [
    [["https://example.com/photo?photo_reference=secret"], ownSupabase, DEFAULT_SHARE_OG_IMAGE_URL],
    [["https://cdn.thirdparty.invalid/pic.jpg"], ownSupabase, DEFAULT_SHARE_OG_IMAGE_URL],
    [["http://savvy.jeezlabs.io/assets/food/coffee.webp"], ownSupabase, DEFAULT_SHARE_OG_IMAGE_URL],
    [["https://savvy.jeezlabs.io/assets/../secret.png"], ownSupabase, DEFAULT_SHARE_OG_IMAGE_URL],
    [["https://savvy.jeezlabs.io/assets/%2e%2e/secret.png"], ownSupabase, DEFAULT_SHARE_OG_IMAGE_URL],
    [["https://savvy.jeezlabs.io/assets/.%2e/secret.png"], ownSupabase, DEFAULT_SHARE_OG_IMAGE_URL],
    [["https://savvy.jeezlabs.io/assets/%2e./secret.png"], ownSupabase, DEFAULT_SHARE_OG_IMAGE_URL],
    // Foreign Supabase bucket MUST be rejected even with /storage/v1/object/public/
    [["https://evil-other.supabase.co/storage/v1/object/public/places/p1.jpg"], ownSupabase, DEFAULT_SHARE_OG_IMAGE_URL],
    // When no Supabase host is configured, all supabase.co URLs are rejected
    [["https://myproj123.supabase.co/storage/v1/object/public/places/p1.jpg"], null, DEFAULT_SHARE_OG_IMAGE_URL],
    // Non-public signed/private storage path on configured Supabase host is rejected
    [["https://myproj123.supabase.co/storage/v1/object/sign/places/p1.jpg"], ownSupabase, DEFAULT_SHARE_OG_IMAGE_URL],
    // Valid configured Savvy Supabase public storage URL is accepted
    [
      ["https://myproj123.supabase.co/storage/v1/object/public/places/p1.jpg"],
      ownSupabase,
      "https://myproj123.supabase.co/storage/v1/object/public/places/p1.jpg",
    ],
    // Valid Savvy origin photo URL is accepted
    [
      ["https://savvy.jeezlabs.io/assets/food/coffee.webp"],
      null,
      "https://savvy.jeezlabs.io/assets/food/coffee.webp",
    ],
  ];
  for (const [photos, sbHost, expected] of ogCases) {
    assert.equal(safePublicOgImageUrl(photos, sbHost), expected, `OG photo: ${photos[0]} (sb=${sbHost})`);
  }

  // Explicit `null` override must NOT leak process.env.NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL.
  const prevNextSb = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevSb = process.env.SUPABASE_URL;
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://envproj.supabase.co";
    process.env.SUPABASE_URL = "https://envproj.supabase.co";
    assert.equal(
      safePublicOgImageUrl(["https://envproj.supabase.co/storage/v1/object/public/places/p1.jpg"], null),
      DEFAULT_SHARE_OG_IMAGE_URL,
    );
    assert.equal(
      safePublicOgImageUrl(["https://envproj.supabase.co/storage/v1/object/public/places/p1.jpg"]),
      "https://envproj.supabase.co/storage/v1/object/public/places/p1.jpg",
    );
  } finally {
    if (prevNextSb === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevNextSb;
    if (prevSb === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevSb;
  }

  // End-to-end: sanitizeSharedPlacePayload -> renderSharedPlaceHtml rejects raw dot-segment traversal before URL normalization.
  const traversalPayload = sanitizeSharedPlacePayload({
    name: "Cafe",
    lat: 25.06,
    lng: 121.52,
    photoURLs: [
      "https://savvy.jeezlabs.io/assets/../secret.png",
      "https://savvy.jeezlabs.io/assets/.%2e/secret.png",
      "https://savvy.jeezlabs.io/assets/%2e./secret.png",
    ],
  });
  assert.ok(traversalPayload);
  assert.deepEqual(traversalPayload.photoURLs, []);
  const rendered = renderSharedPlaceHtml({
    code: "Z4iipfdr",
    resolution: {
      kind: "ok",
      receipt: {
        code: "Z4iipfdr",
        url: "https://savvy.jeezlabs.io/p/Z4iipfdr",
        payload: traversalPayload,
      },
    },
  });
  assert.match(
    rendered.html,
    new RegExp(`<meta property="og:image" content="${DEFAULT_SHARE_OG_IMAGE_URL.replaceAll(".", "\\.")}" />`),
  );
});

test("coords & rating boundary matrix drops invalid ratings and avoids Null Island in Apple Maps links", () => {
  assert.equal(
    sanitizeSharedPlacePayload({ name: "Bad Lat", lat: 90.001, lng: 121 }),
    null,
  );
  assert.equal(
    sanitizeSharedPlacePayload({ name: "Bad Lng", lat: 25, lng: -180.5 }),
    null,
  );
  assert.equal(
    sanitizeSharedPlacePayload({ name: "NaN", lat: Number.NaN, lng: 121 }),
    null,
  );

  const badRating = sanitizeSharedPlacePayload({
    name: "Cafe",
    lat: 25.06,
    lng: 121.52,
    rating: -1,
    reviewCount: -5,
  });
  assert.equal(badRating?.rating, null);
  assert.equal(badRating?.reviewCount, null);

  const highRating = sanitizeSharedPlacePayload({
    name: "Cafe",
    lat: 25.06,
    lng: 121.52,
    rating: 5.5,
  });
  assert.equal(highRating?.rating, null);

  const okRating = sanitizeSharedPlacePayload({
    name: "Cafe",
    lat: 25.06,
    lng: 121.52,
    rating: 4.8,
    reviewCount: 120,
  });
  assert.equal(okRating?.rating, 4.8);
  assert.equal(okRating?.reviewCount, 120);

  assert.equal(
    buildAppleMapsUrl({ lat: 25.0604519, lng: 121.5207306, name: "COFFEE XOVER" }),
    "https://maps.apple.com/?ll=25.0604519,121.5207306&q=COFFEE%20XOVER",
  );
  // Null Island (0, 0) omits ll and queries by address/name instead.
  assert.equal(
    buildAppleMapsUrl({ lat: 0, lng: 0, name: "COFFEE XOVER", address: "台北市中山區" }),
    "https://maps.apple.com/?q=%E5%8F%B0%E5%8C%97%E5%B8%82%E4%B8%AD%E5%B1%B1%E5%8D%80",
  );
  assert.equal(buildSavvyDeepLink("Z4iipfdr"), "savvy://p/Z4iipfdr");
});

test("renders clean 404, 410, and 503 cards without reflecting invalid codes and preserves consistent head tags", () => {
  const rawSecret = "private-fixture-<script>alert(1)</script>";
  for (const [kind, expectedStatus, expectedHeading] of [
    ["not_found", 404, /找不到這個地點分享連結/],
    ["invalid", 404, /找不到這個地點分享連結/],
    ["expired", 410, /這個地點分享連結已過期/],
    ["error", 503, /暫時無法載入這個地點/],
  ]) {
    const res = renderSharedPlaceHtml({
      code: rawSecret,
      resolution: { kind },
    });
    assert.equal(res.status, expectedStatus);
    assert.ok(!res.html.includes("private-fixture"));
    assert.doesNotMatch(res.html, /<script\b/i);
    assert.match(res.html, expectedHeading);
    assert.match(res.html, /<link rel="icon" href="\/icon\.png" \/>/);
    assert.match(res.html, /<meta property="og:image" content="https:\/\/savvy\.jeezlabs\.io\/assets\/savvy-share-monochrome\.png" \/>/);
  }
});

test("resolveSharedPlace handles backend responses, spoofed body.code, invalid codes, and embedded base64url fuzz inputs", async () => {
  const mockOkFetch = async () =>
    new Response(
      JSON.stringify({
        code: "../spoofed",
        url: "https://savvy.jeezlabs.io/p/Z4iipfdr",
        payload: {
          id: "",
          name: "COFFEE XOVER 咖啡手搖概念店",
          address: "10449台灣臺北市中山區錦西街31號1樓",
          lat: 25.0604519,
          lng: 121.5207306,
          category: "Cafe",
          sourceLabel: "Instagram",
          sourceURL: "https://www.instagram.com/reel/DSmfEzZEriG/",
          photoURLs: [],
          note: null,
        },
        sender: { display_name: null, handle: "jhinresh" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );

  const ok = await resolveSharedPlace("Z4iipfdr", { fetchImpl: mockOkFetch });
  assert.equal(ok.kind, "ok");
  // Spoofed body.code must fall back to validated request code.
  assert.equal(ok.receipt.code, "Z4iipfdr");
  assert.equal(ok.receipt.url, "https://savvy.jeezlabs.io/p/Z4iipfdr");
  assert.equal(ok.receipt.sender?.publicLabel, "@jhinresh");

  for (const [status, expectedKind] of [
    [404, "not_found"],
    [410, "expired"],
    [500, "error"],
    [502, "error"],
  ]) {
    const r = await resolveSharedPlace("valid123", {
      fetchImpl: async () => new Response("{}", { status }),
    });
    assert.equal(r.kind, expectedKind);
  }

  const malformed = await resolveSharedPlace("badjson1", {
    fetchImpl: async () => new Response(JSON.stringify({ code: "badjson1", payload: { name: "" } }), { status: 200 }),
  });
  assert.equal(malformed.kind, "error");

  const oversizedJson = Buffer.from(
    JSON.stringify({ name: "Big", lat: 25, lng: 121, note: "x".repeat(13000) }),
    "utf8",
  ).toString("base64url");

  assert.equal(decodeEmbeddedPlaceToken(Buffer.from("[1,2,3]", "utf8").toString("base64url")), null);
  assert.equal(decodeEmbeddedPlaceToken(Buffer.from(`"string"`, "utf8").toString("base64url")), null);
  assert.equal(decodeEmbeddedPlaceToken(Buffer.from("null", "utf8").toString("base64url")), null);

  for (const badCode of [
    "",
    "   ",
    "../etc/passwd",
    "abc",
    "a".repeat(20000),
    oversizedJson,
    Buffer.from(JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), "utf8").toString("base64url"),
    Buffer.from(JSON.stringify("a very long non-object json string payload"), "utf8").toString("base64url"),
    "eyJbm90X3ZhbGlkX2Jhc2U2NHVybF9wYXlsb2FkX292ZXJfMzJfY2hhcnM",
  ]) {
    const r = await resolveSharedPlace(badCode, {
      fetchImpl: async () => {
        throw new Error(`should not fetch for invalid token: ${badCode.slice(0, 20)}`);
      },
    });
    assert.equal(r.kind, "invalid", `expected invalid for ${badCode.slice(0, 20)}`);
  }

  const embeddedPayload = {
    id: "quarter-sheets",
    name: "Quarter Sheets Pizza Club",
    address: "1305 Portia St, Los Angeles, CA 90026",
    lat: 34.0779,
    lng: -118.2543,
    category: "Food",
    sourceLabel: "Savvy",
    photoURLs: [],
  };
  const encoded = Buffer.from(JSON.stringify(embeddedPayload), "utf8").toString("base64url");
  assert.equal(decodeEmbeddedPlaceToken(encoded)?.name, "Quarter Sheets Pizza Club");
  const embeddedResult = await resolveSharedPlace(encoded, {
    fetchImpl: async () => {
      throw new Error("embedded token should not call network fetch");
    },
  });
  assert.equal(embeddedResult.kind, "ok");
  assert.equal(embeddedResult.receipt.payload.name, "Quarter Sheets Pizza Club");
});
