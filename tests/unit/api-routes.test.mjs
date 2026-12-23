import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

// Allow Node 22 strip-types to directly import Next.js TypeScript route handlers
// that use extensionless relative / `@/` imports and JSON imports without attributes.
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
  load(url, context, nextLoad) {
    if (url.startsWith("file:") && url.endsWith(".json")) {
      return {
        format: "json",
        source: readFileSync(fileURLToPath(url), "utf8"),
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const affiliateClickRoute = await import("../../app/api/affiliate-click/route.ts");
const testListRoute = await import("../../app/api/test-list/route.ts");
const publicContentRoute = await import("../../app/api/public/content/route.ts");

function makePostRequest(url, body, headers = {}) {
  return new Request(url, {
    method: "POST",
    headers: {
      Host: "savvy.jeezlabs.io",
      Origin: "https://savvy.jeezlabs.io",
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
      ...headers,
    },
    body,
  });
}

const VALID_CLICK_BODY = JSON.stringify({
  sub_id: "metro_shuanglian_klook",
  merchant: "klook",
  surface: "metro",
  slug: "shuanglian",
  variant: "card",
  position: 1,
  label: "Klook Taipei Pass",
  locale: "zh-Hant",
  href: "https://tp.media/r?marker=810133&p=4110&u=https%3A%2F%2Fwww.klook.com",
  page: "/metro/shuanglian",
});

test("/api/affiliate-click: GET returns 405; POST enforces Origin CSRF, Content-Type 415, oversized body, malformed JSON, bot 204, and 429 rate limit", async () => {
  const prevSupabaseUrl = process.env.SUPABASE_URL;
  const prevSavvySupabaseUrl = process.env.SAVVY_SUPABASE_URL;
  const prevServiceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevSavvyServiceRole = process.env.SAVVY_SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SAVVY_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SAVVY_SUPABASE_SERVICE_ROLE_KEY;

  try {
    const getRes = affiliateClickRoute.GET();
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get("Allow"), "POST");
    assert.equal(getRes.headers.get("Cache-Control"), "private, no-store");

    // Missing or mismatched Origin -> 403
    const noOriginRes = await affiliateClickRoute.POST(
      new Request("https://savvy.jeezlabs.io/api/affiliate-click", {
        method: "POST",
        headers: { Host: "savvy.jeezlabs.io", "Content-Type": "application/json" },
        body: VALID_CLICK_BODY,
      }),
    );
    assert.equal(noOriginRes.status, 403);

    const evilOriginRes = await affiliateClickRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", VALID_CLICK_BODY, {
        Origin: "https://evil.example.com",
      }),
    );
    assert.equal(evilOriginRes.status, 403);

    // Unsupported Content-Type -> 415
    const badCtRes = await affiliateClickRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", VALID_CLICK_BODY, {
        "Content-Type": "text/html",
        "x-forwarded-for": "198.51.100.1",
      }),
    );
    assert.equal(badCtRes.status, 415);

    // Case-insensitive RFC 9110 Content-Type (JSON and text/plain) accepted -> 204
    for (const ct of ["Application/JSON ; charset=utf-8", "TEXT/PLAIN; charset=utf-8"]) {
      const okRes = await affiliateClickRoute.POST(
        makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", VALID_CLICK_BODY, {
          "Content-Type": ct,
          "x-forwarded-for": "198.51.100.2",
        }),
      );
      assert.equal(okRes.status, 204, `expected 204 for Content-Type: ${ct}`);
    }

    // Bot User-Agent, missing UA, and prefetch headers short-circuit with 204 without consuming error budget
    for (const extraHeaders of [
      { "User-Agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" },
      { "User-Agent": "GPTBot/1.0" },
      { "User-Agent": "Bytespider" },
      { "User-Agent": "Go-http-client/2.0" },
      { "User-Agent": "" },
      { Purpose: "prefetch" },
      { "Sec-Purpose": "prefetch" },
    ]) {
      const droppedRes = await affiliateClickRoute.POST(
        makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", "{bad json", {
          "x-forwarded-for": "198.51.100.3",
          ...extraHeaders,
        }),
      );
      assert.equal(droppedRes.status, 204, `expected 204 for ${JSON.stringify(extraHeaders)}`);
    }

    // Explicit cross-site Sec-Fetch-Site rejected with 403
    const crossSiteRes = await affiliateClickRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", VALID_CLICK_BODY, {
        "Sec-Fetch-Site": "cross-site",
        "x-forwarded-for": "198.51.100.3",
      }),
    );
    assert.equal(crossSiteRes.status, 403);

    // Malformed JSON -> 400
    const badJsonRes = await affiliateClickRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", "{not valid json", {
        "x-forwarded-for": "198.51.100.4",
      }),
    );
    assert.equal(badJsonRes.status, 400);

    // Oversized body (> 4096 bytes) -> 400
    const oversizedBody = JSON.stringify({
      ...JSON.parse(VALID_CLICK_BODY),
      label: "x".repeat(5000),
    });
    const oversizedRes = await affiliateClickRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", oversizedBody, {
        "x-forwarded-for": "198.51.100.5",
      }),
    );
    assert.equal(oversizedRes.status, 400);

    // Backslash path traversal rejected -> 400 (C11)
    const backslashBody = JSON.stringify({
      ...JSON.parse(VALID_CLICK_BODY),
      page: "/\\evil.com/x",
    });
    const backslashRes = await affiliateClickRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", backslashBody, {
        "x-forwarded-for": "198.51.100.6",
      }),
    );
    assert.equal(backslashRes.status, 400);

    // Burst rate limit (> 30 clicks/min from same IP) -> 429, while a distinct IP still gets 204
    const burstIp = "198.51.100.77";
    for (let i = 0; i < 30; i++) {
      const res = await affiliateClickRoute.POST(
        makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", VALID_CLICK_BODY, {
          "x-forwarded-for": burstIp,
        }),
      );
      assert.equal(res.status, 204, `request #${i + 1} should succeed`);
    }
    const throttled = await affiliateClickRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", VALID_CLICK_BODY, {
        "x-forwarded-for": burstIp,
      }),
    );
    assert.equal(throttled.status, 429);
    const otherIp = await affiliateClickRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/affiliate-click", VALID_CLICK_BODY, {
        "x-forwarded-for": "198.51.100.78",
      }),
    );
    assert.equal(otherIp.status, 204);
  } finally {
    if (prevSupabaseUrl !== undefined) process.env.SUPABASE_URL = prevSupabaseUrl;
    if (prevSavvySupabaseUrl !== undefined) process.env.SAVVY_SUPABASE_URL = prevSavvySupabaseUrl;
    if (prevServiceRole !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevServiceRole;
    if (prevSavvyServiceRole !== undefined) process.env.SAVVY_SUPABASE_SERVICE_ROLE_KEY = prevSavvyServiceRole;
  }
});

test("/api/test-list: GET returns 405; POST enforces Origin CSRF, RFC 9110 Content-Type (C13), oversized body, malformed JSON, and 429 rate limit", async () => {
  const prevKey = process.env.RESEND_API_KEY;
  const prevFrom = process.env.SAVVY_TEST_LIST_FROM;
  const prevSeg = process.env.SAVVY_TEST_LIST_SEGMENT;
  const prevPreview = process.env.SAVVY_TEST_LIST_PREVIEW;
  const prevFetch = globalThis.fetch;

  delete process.env.SAVVY_TEST_LIST_PREVIEW;

  try {
    // GET without dev preview -> 405
    const getRes = testListRoute.GET(new Request("https://savvy.jeezlabs.io/api/test-list"));
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get("Allow"), "POST");

    // Mismatched Origin -> 403
    const badOrigin = await testListRoute.POST(
      makePostRequest(
        "https://savvy.jeezlabs.io/api/test-list",
        JSON.stringify({ email: "user@example.com" }),
        { Origin: "https://attacker.example.com" },
      ),
    );
    assert.equal(badOrigin.status, 403);

    // Unsupported Content-Type -> 415
    const badCt = await testListRoute.POST(
      makePostRequest(
        "https://savvy.jeezlabs.io/api/test-list",
        JSON.stringify({ email: "user@example.com" }),
        { "Content-Type": "text/plain" },
      ),
    );
    assert.equal(badCt.status, 415);

    // Malformed JSON -> 400 (with case-insensitive RFC 9110 Content-Type!)
    const badJson = await testListRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/test-list", "{invalid", {
        "Content-Type": "Application/JSON ; charset=utf-8",
      }),
    );
    assert.equal(badJson.status, 400);

    // Oversized body (> 1024 bytes) -> 400
    const bigBody = JSON.stringify({ email: "user@example.com", pad: "a".repeat(1200) });
    const oversized = await testListRoute.POST(
      makePostRequest("https://savvy.jeezlabs.io/api/test-list", bigBody, {
        "Content-Type": "Application/JSON ; charset=utf-8",
      }),
    );
    assert.equal(oversized.status, 400);

    // Invalid email -> 400
    const badEmail = await testListRoute.POST(
      makePostRequest(
        "https://savvy.jeezlabs.io/api/test-list",
        JSON.stringify({ email: "not-an-email" }),
      ),
    );
    assert.equal(badEmail.status, 400);

    // Missing Resend env config -> 503 unavailable (and RFC 9110 Content-Type passes 415!)
    delete process.env.RESEND_API_KEY;
    delete process.env.SAVVY_TEST_LIST_FROM;
    delete process.env.SAVVY_TEST_LIST_SEGMENT;
    const unconfigured = await testListRoute.POST(
      makePostRequest(
        "https://savvy.jeezlabs.io/api/test-list",
        JSON.stringify({ email: "beta@example.com" }),
        { "Content-Type": "Application/JSON ; charset=utf-8" },
      ),
    );
    assert.equal(unconfigured.status, 503);

    // With Resend config + mocked fetch, 6 requests succeed and 7th from same IP returns 429
    process.env.RESEND_API_KEY = "test-key";
    process.env.SAVVY_TEST_LIST_FROM = "Savvy <hello@savvy.jeezlabs.io>";
    process.env.SAVVY_TEST_LIST_SEGMENT = "seg-beta";
    globalThis.fetch = async (url, init) => {
      const path = new URL(String(url)).pathname;
      if (init?.method === "GET" && path.startsWith("/contacts/")) {
        return Response.json({
          properties: { savvy_test_confirmation: { value: "seg-beta" } },
        });
      }
      return Response.json({ id: "ok" });
    };

    const rateIp = "203.0.113.42";
    for (let i = 0; i < 6; i++) {
      const res = await testListRoute.POST(
        makePostRequest(
          "https://savvy.jeezlabs.io/api/test-list",
          JSON.stringify({ email: `beta${i}@example.com` }),
          {
            "Content-Type": "Application/JSON ; charset=utf-8",
            "x-forwarded-for": rateIp,
          },
        ),
      );
      assert.equal(res.status, 200, `signup #${i + 1} should succeed`);
      assert.equal((await res.json()).state, "confirmed");
    }
    const throttled = await testListRoute.POST(
      makePostRequest(
        "https://savvy.jeezlabs.io/api/test-list",
        JSON.stringify({ email: "beta6@example.com" }),
        { "x-forwarded-for": rateIp },
      ),
    );
    assert.equal(throttled.status, 429);
    assert.equal((await throttled.json()).state, "slow_down");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevKey;
    if (prevFrom === undefined) delete process.env.SAVVY_TEST_LIST_FROM;
    else process.env.SAVVY_TEST_LIST_FROM = prevFrom;
    if (prevSeg === undefined) delete process.env.SAVVY_TEST_LIST_SEGMENT;
    else process.env.SAVVY_TEST_LIST_SEGMENT = prevSeg;
    if (prevPreview === undefined) delete process.env.SAVVY_TEST_LIST_PREVIEW;
    else process.env.SAVVY_TEST_LIST_PREVIEW = prevPreview;
  }
});

test("/api/public/content: GET validates path syntax, canonicalizes /discover -> /metro, and returns RFC 9457 problems on 400/404", async () => {
  // Valid canonical path -> 200 JSON with Cache-Control: no-store
  const okRes = publicContentRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/public/content?path=/about"),
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get("Cache-Control"), "no-store");
  const okData = await okRes.json();
  assert.equal(okData.url, "https://savvy.jeezlabs.io/about");
  assert.equal(typeof okData.markdown, "string");
  assert.ok(okData.markdown.length > 20);

  // Legacy /discover alias canonicalizes to /metro
  const discoverRes = publicContentRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/public/content?path=/discover"),
  );
  assert.equal(discoverRes.status, 200);
  assert.equal((await discoverRes.json()).url, "https://savvy.jeezlabs.io/metro");

  // Missing, duplicate, traversal, query-injected, or overlong paths -> 400
  const invalidUrls = [
    "https://savvy.jeezlabs.io/api/public/content",
    "https://savvy.jeezlabs.io/api/public/content?path=/about&path=/docs",
    "https://savvy.jeezlabs.io/api/public/content?path=../etc/passwd",
    "https://savvy.jeezlabs.io/api/public/content?path=/about?foo=1",
    `https://savvy.jeezlabs.io/api/public/content?path=/${"a".repeat(310)}`,
  ];
  for (const url of invalidUrls) {
    const res = publicContentRoute.GET(new Request(url));
    assert.equal(res.status, 400, `expected 400 for ${url}`);
    assert.match(res.headers.get("Content-Type") ?? "", /application\/problem\+json/i);
  }

  // Syntactically valid but unknown path -> 404
  const notFoundRes = publicContentRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/public/content?path=/does-not-exist-anywhere"),
  );
  assert.equal(notFoundRes.status, 404);
  assert.match(notFoundRes.headers.get("Content-Type") ?? "", /application\/problem\+json/i);
});
