import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  APP_STORE_URL,
  SAVVY_ICON_URL,
  SAVVY_SOCIAL_LINKS,
  TESTFLIGHT_URL,
  confirmationHtml,
  confirmationSubject,
  confirmationText,
  confirmationTextFor,
  normalizeSameOriginPagePath,
} from "../../lib/test-list-email.mjs";
import {
  createSignupRateLimiter,
  normalizeSignupAttribution,
  registerForTesting,
  testListConfig,
} from "../../lib/test-list-resend.mjs";

const config = { apiKey: "test-key", from: "Savvy <onboarding@resend.dev>", segment: "savvy-beta-fixture" };
const email = "test+beta@example.com";

function fakeResend({
  existing = false,
  emailStatus = 200,
  writeStatus = 200,
  expectedTestflightUrl = TESTFLIGHT_URL,
  expectedAppStoreUrl = APP_STORE_URL,
} = {}) {
  let contact = existing, member = false, marker;
  const calls = [];
  const seenEmailPayloadsByKey = new Map();
  const request = async (url, options) => {
    assert.equal(new URL(url).origin, "https://api.resend.com");
    const path = new URL(url).pathname;
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ path, method: options.method, body, key: options.headers["Idempotency-Key"] });
    if (options.method === "GET" && path === `/contacts/${encodeURIComponent(email)}`) {
      return contact ? Response.json({ properties: marker ? { savvy_test_confirmation: { value: marker } } : {} })
        : Response.json({}, { status: 404 });
    }
    if (path === "/contacts" && options.method === "POST") {
      assert.deepEqual(body, { email, segments: [{ id: config.segment }] });
      contact = member = true;
      return Response.json({ id: "test-contact" }, { status: 201 });
    }
    if (path.endsWith(`/segments/${config.segment}`)) {
      assert.ok(contact);
      member = true;
      return Response.json({ id: "test-contact" });
    }
    if (path === "/emails") {
      const idempotencyKey = options.headers["Idempotency-Key"] ?? "";
      if (idempotencyKey.startsWith("savvy-page-link/")) {
        assert.ok(
          member && (marker === config.segment || marker?.startsWith("pending/")),
          "page-link delivery requires pending or confirmed segment membership",
        );
      } else {
        assert.ok(member && marker?.startsWith("pending/"), "save the signup and retry window before requesting confirmation");
      }
      // Enforce Resend's 1-to-1 Idempotency-Key -> immutable payload invariant across every send.
      const fingerprint = JSON.stringify({ subject: body.subject, html: body.html, text: body.text });
      if (seenEmailPayloadsByKey.has(idempotencyKey)) {
        assert.equal(
          seenEmailPayloadsByKey.get(idempotencyKey),
          fingerprint,
          `Idempotency-Key ${idempotencyKey} reused with conflicting email payload`,
        );
      } else {
        seenEmailPayloadsByKey.set(idempotencyKey, fingerprint);
      }
      assert.equal(body.from, config.from);
      assert.deepEqual(body.to, [email]);
      assert.equal(body.subject, confirmationSubject);
      assert.ok(body.text.includes(expectedTestflightUrl));
      assert.ok(body.html.includes(expectedTestflightUrl));
      assert.ok(body.text.includes(expectedAppStoreUrl));
      assert.ok(body.html.includes(expectedAppStoreUrl));
      assert.ok(body.html.includes(SAVVY_ICON_URL));
      for (const social of SAVVY_SOCIAL_LINKS) {
        assert.ok(body.text.includes(social.url), `plain text must include ${social.url}`);
        assert.ok(body.html.includes(social.url), `HTML must include ${social.url}`);
        assert.ok(body.html.includes(social.iconUrl), `HTML must include PNG icon ${social.iconUrl}`);
        const assetPath = join(process.cwd(), "public", new URL(social.iconUrl).pathname);
        assert.ok(existsSync(assetPath), `public PNG asset must exist on disk: ${assetPath}`);
      }
      // Guard Resend / strict email sanitizer invariants:
      // 1) Primary CTA carries inline background-color:#111111 on both <td> and <a> (never bgcolor-only white-on-white).
      assert.match(body.html, /<td[^>]*style="[^"]*background-color:#111111[^"]*"[^>]*>\s*<a[^>]*style="[^"]*background-color:#111111[^"]*color:#FFFFFF[^"]*"/i);
      // 2) Social pills render via inline-table rows so editors never split icon and text onto separate blocks.
      assert.equal(
        (body.html.match(/display:inline-table/g) ?? []).length,
        SAVVY_SOCIAL_LINKS.length,
        "every social pill must use an inline-table wrapper",
      );
      assert.doesNotMatch(body.html, /<svg\b/i, "HTML email must use PNG icons, never raw <svg>");
      assert.doesNotMatch(body.html, /cid:savvy-sakura|#f4f1ff|#5141ba|#211744/i);
      assert.equal(body.attachments, undefined);
      return Response.json({ id: "accepted-message" }, { status: emailStatus });
    }
    assert.equal(options.method, "PATCH");
    const next = body.properties.savvy_test_confirmation;
    assert.ok(next === config.segment || next.startsWith(`pending/${config.segment}/`));
    const status = next === config.segment ? writeStatus : 200;
    if (status === 200) marker = next;
    return Response.json({ id: "test-contact" }, { status });
  };
  return { request, calls, removeFromSegment: () => { member = false; }, isMember: () => member };
}

test("missing configuration leaves sending unavailable and optional SAVVY_TEST_LIST_REPLY_TO is wired", async () => {
  assert.equal(testListConfig({ RESEND_API_KEY: "test" }), null);
  assert.deepEqual(
    testListConfig({
      RESEND_API_KEY: "test-key",
      SAVVY_TEST_LIST_FROM: "Savvy <hello@savvy.jeezlabs.io>",
      SAVVY_TEST_LIST_SEGMENT: "seg-1",
    }),
    { apiKey: "test-key", from: "Savvy <hello@savvy.jeezlabs.io>", segment: "seg-1" },
  );
  const customAppStoreUrl = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556?pt=123";
  const customTestflightUrl = "https://testflight.apple.com/join/CustomBeta99";
  const withBothUrls = testListConfig({
    RESEND_API_KEY: "test-key",
    SAVVY_TEST_LIST_FROM: "Savvy <hello@savvy.jeezlabs.io>",
    SAVVY_TEST_LIST_SEGMENT: "seg-1",
    SAVVY_TEST_LIST_REPLY_TO: "  founder@savvy.jeezlabs.io  ",
    NEXT_PUBLIC_APP_STORE_URL: `  ${customAppStoreUrl}  `,
    NEXT_PUBLIC_TESTFLIGHT_URL: `  ${customTestflightUrl}  `,
  });
  assert.deepEqual(withBothUrls, {
    apiKey: "test-key",
    from: "Savvy <hello@savvy.jeezlabs.io>",
    segment: "seg-1",
    replyTo: "founder@savvy.jeezlabs.io",
    appStoreUrl: customAppStoreUrl,
    testflightUrl: customTestflightUrl,
  });

  const { request, calls } = fakeResend({
    expectedTestflightUrl: customTestflightUrl,
    expectedAppStoreUrl: customAppStoreUrl,
  });
  assert.equal(
    await registerForTesting(
      email,
      {
        ...config,
        replyTo: "founder@savvy.jeezlabs.io",
        appStoreUrl: customAppStoreUrl,
        testflightUrl: customTestflightUrl,
      },
      request,
    ),
    "confirmed",
  );
  const emailCall = calls.find((call) => call.path === "/emails");
  assert.equal(emailCall?.body?.reply_to, "founder@savvy.jeezlabs.io");
  assert.ok(emailCall?.body?.html.includes(customTestflightUrl));
  assert.ok(emailCall?.body?.text.includes(customTestflightUrl));
  assert.ok(emailCall?.body?.html.includes(customAppStoreUrl));
  assert.ok(emailCall?.body?.text.includes(customAppStoreUrl));

  // Broadcast HTML option cleanly injects unsubscribe link when provided.
  const broadcastHtml = confirmationHtml(SAVVY_ICON_URL, {
    unsubscribeUrl: "{{{RESEND_UNSUBSCRIBE_URL}}}",
  });
  assert.ok(broadcastHtml.includes("{{{RESEND_UNSUBSCRIBE_URL}}}"));
  assert.ok(confirmationText.includes(TESTFLIGHT_URL));
  assert.ok(confirmationText.includes(APP_STORE_URL));
});

test("stores a new signup, sends the dual TestFlight + App Store Pre-Order email, and skips a recorded duplicate", async () => {
  const { request, calls } = fakeResend();
  assert.equal(await registerForTesting(email, config, request), "confirmed");
  assert.equal(await registerForTesting(email, config, request), "confirmed");
  assert.equal(calls.filter(call => call.path === "/emails").length, 1);
  assert.equal(calls.filter(call => call.path === "/contacts").length, 1);
});

test("accepts an existing contact into the test segment without updating global unsubscribe state", async () => {
  const { request, calls } = fakeResend({ existing: true });
  assert.equal(await registerForTesting(email, config, request), "confirmed");
  assert.ok(calls.some(call => call.path.endsWith(`/segments/${config.segment}`)));
  assert.ok(calls.every(call => !call.body || !Object.hasOwn(call.body, "unsubscribed")));
});

test("restores segment membership on a fresh signup without resending the confirmation", async () => {
  const { request, calls, removeFromSegment, isMember } = fakeResend();
  assert.equal(await registerForTesting(email, config, request), "confirmed");
  removeFromSegment();
  assert.equal(await registerForTesting(email, config, request), "confirmed");
  assert.ok(isMember());
  assert.equal(calls.filter(call => call.path === "/emails").length, 1);
});

test("keeps a retryable signup if Resend rejects the confirmation", async () => {
  const rejected = fakeResend({ emailStatus: 429 });
  assert.equal(await registerForTesting(email, config, rejected.request), "confirmation_pending");
  assert.ok(rejected.calls.every(call => call.body?.properties?.savvy_test_confirmation !== config.segment));
});

test("reports known acceptance and never retries an unrecorded send after the idempotency window", async () => {
  const unrecorded = fakeResend({ writeStatus: 503 });
  const initial = Date.UTC(2026, 10, 25);
  const signup = (hours) => registerForTesting(email, config, unrecorded.request, () => initial + hours * 3_600_000);
  assert.equal(await signup(0), "confirmed");
  assert.equal(await signup(1), "confirmed");
  assert.equal(await signup(25), "confirmation_unknown");
  const keys = unrecorded.calls.filter(call => call.path === "/emails").map(call => call.key);
  assert.deepEqual(keys, [keys[0], keys[0]]);
  assert.match(keys[0], /^savvy-test-list\/[a-f0-9]{64}$/);
});

test("normalizes optional guide attribution and falls back cleanly if Resend rejects custom properties", async () => {
  assert.deepEqual(
    normalizeSignupAttribution({
      city: " Shanghai ",
      guideSlug: "Shanghai-Streets-Disney",
      lang: "en",
    }),
    { city: "Shanghai", guideSlug: "shanghai-streets-disney", lang: "en" },
  );
  assert.equal(
    normalizeSignupAttribution({
      city: "<script>alert(1)</script>",
      guideSlug: "../bad",
      lang: "fr",
    }),
    null,
  );

  const recordedProps = [];
  let rejectCustom = true;
  const base = fakeResend();
  const wrappedRequest = async (url, options) => {
    const parsed = options.body ? JSON.parse(options.body) : null;
    if (options.method === "PATCH" && parsed?.properties?.savvy_signup_guide) {
      recordedProps.push(parsed.properties);
      if (rejectCustom) {
        return Response.json({ message: "unknown property" }, { status: 422 });
      }
    }
    return base.request(url, options);
  };

  assert.equal(
    await registerForTesting(email, config, wrappedRequest, Date.now, {
      city: "上海",
      guideSlug: "shanghai-bib-gourmand",
      lang: "zh-Hant",
    }),
    "confirmed",
  );
  assert.ok(recordedProps.length >= 1);
  assert.equal(recordedProps[0].savvy_signup_city, "上海");
  assert.equal(recordedProps[0].savvy_signup_guide, "shanghai-bib-gourmand");
  assert.equal(recordedProps[0].savvy_signup_lang, "zh-Hant");
  rejectCustom = false;
});

test("registerForTesting embeds validated same-origin pagePath in email HTML/text and rejects hostile URLs", async () => {
  // 1) Valid same-origin pagePath -> clickable https://savvy.jeezlabs.io<pagePath> in HTML and text
  for (const pagePath of ["/metro/shuanglian", "/zh-tw/posts/taipei-coffee", "/list?c=ListCode99"]) {
    const { request, calls } = fakeResend();
    assert.equal(
      await registerForTesting(email, config, request, Date.now, {
        source: "metro-footer",
        guideSlug: "shuanglian",
        pagePath,
      }),
      "confirmed",
    );
    const emailCall = calls.find((call) => call.path === "/emails");
    const expectedUrl = `https://savvy.jeezlabs.io${pagePath}`;
    assert.ok(emailCall?.body?.html.includes(`href="${expectedUrl}"`), `HTML must include ${expectedUrl}`);
    assert.ok(emailCall?.body?.text.includes(expectedUrl), `text must include ${expectedUrl}`);
  }

  // 2) Hostile / external / XSS pagePath values -> rejected everywhere, never leak into HTML or text
  for (const hostile of [
    "https://evil.com/metro/shuanglian",
    "//evil.com/metro/shuanglian",
    "javascript:alert(1)",
    "/metro/shuanglian/../../secret",
    "/metro/shuanglian?redirect=https://evil.com",
    "/zh-tw/posts/bad\r\nX-Injected:1",
  ]) {
    assert.equal(normalizeSameOriginPagePath(hostile), null);
    const html = confirmationHtml(SAVVY_ICON_URL, { pagePath: hostile });
    const text = confirmationTextFor(TESTFLIGHT_URL, APP_STORE_URL, hostile);
    assert.equal(html.includes(hostile), false, `hostile pagePath leaked in HTML: ${hostile}`);
    assert.equal(text.includes(hostile), false, `hostile pagePath leaked in text: ${hostile}`);
    assert.equal(html.includes("你剛才瀏覽的實拍地圖"), false);
    assert.equal(text.includes("開啟你剛才瀏覽的 Savvy 實拍地圖"), false);

    const { request, calls } = fakeResend();
    assert.equal(
      await registerForTesting(email, config, request, Date.now, { pagePath: hostile }),
      "confirmed",
    );
    const emailCall = calls.find((call) => call.path === "/emails");
    assert.equal(emailCall?.body?.html.includes(hostile), false);
    assert.equal(emailCall?.body?.text.includes(hostile), false);
    assert.equal(emailCall?.body?.html.includes("你剛才瀏覽的實拍地圖"), false);
  }

  // 3) Omitted pagePath preserves default email output without map-link block
  const defaultHtml = confirmationHtml(SAVVY_ICON_URL);
  assert.equal(defaultHtml.includes("你剛才瀏覽的實拍地圖"), false);
  assert.equal(confirmationText.includes("開啟你剛才瀏覽的 Savvy 實拍地圖"), false);
});

test("returning confirmed subscriber skips duplicate signup confirmation without pagePath, but receives new pagePath map links with per-page idempotency keys", async () => {
  const { request, calls } = fakeResend();

  // 1) Initial signup (no pagePath) sends one-time confirmation email.
  assert.equal(await registerForTesting(email, config, request), "confirmed");
  assert.equal(calls.filter((c) => c.path === "/emails").length, 1);
  assert.match(calls.find((c) => c.path === "/emails").key, /^savvy-test-list\/[a-f0-9]{64}$/);

  // 2) Returning confirmed subscriber WITHOUT pagePath does NOT re-send signup confirmation.
  assert.equal(await registerForTesting(email, config, request), "confirmed");
  assert.equal(calls.filter((c) => c.path === "/emails").length, 1);

  // 3) Returning confirmed subscriber WITH a new pagePath DOES receive that page's clickable map link.
  assert.equal(
    await registerForTesting(email, config, request, Date.now, { pagePath: "/metro/shuanglian" }),
    "confirmed",
  );
  const afterFirstPage = calls.filter((c) => c.path === "/emails");
  assert.equal(afterFirstPage.length, 2);
  const shuanglianEmail = afterFirstPage[1];
  assert.match(shuanglianEmail.key, /^savvy-page-link\/[a-f0-9]{64}$/);
  assert.ok(shuanglianEmail.body.html.includes('href="https://savvy.jeezlabs.io/metro/shuanglian"'));
  assert.ok(shuanglianEmail.body.text.includes("https://savvy.jeezlabs.io/metro/shuanglian"));

  // 4) Re-requesting the SAME pagePath uses the exact same deterministic per-page idempotency key (Resend deduplicates).
  assert.equal(
    await registerForTesting(email, config, request, Date.now, { pagePath: "/metro/shuanglian" }),
    "confirmed",
  );
  const afterRepeatPage = calls.filter((c) => c.path === "/emails");
  assert.equal(afterRepeatPage.length, 3);
  assert.equal(afterRepeatPage[2].key, shuanglianEmail.key);

  // 5) Requesting a DIFFERENT pagePath uses a DISTINCT per-page idempotency key and delivers the new page link.
  assert.equal(
    await registerForTesting(email, config, request, Date.now, { pagePath: "/list?c=ListCode99" }),
    "confirmed",
  );
  const afterSecondPage = calls.filter((c) => c.path === "/emails");
  assert.equal(afterSecondPage.length, 4);
  const listEmail = afterSecondPage[3];
  assert.match(listEmail.key, /^savvy-page-link\/[a-f0-9]{64}$/);
  assert.notEqual(listEmail.key, shuanglianEmail.key);
  assert.ok(listEmail.body.html.includes('href="https://savvy.jeezlabs.io/list?c=ListCode99"'));
  assert.ok(listEmail.body.text.includes("https://savvy.jeezlabs.io/list?c=ListCode99"));

  // 6) Hostile pagePath on a returning confirmed subscriber is rejected and does NOT trigger an email send.
  assert.equal(
    await registerForTesting(email, config, request, Date.now, { pagePath: "https://evil.com/phish" }),
    "confirmed",
  );
  assert.equal(calls.filter((c) => c.path === "/emails").length, 4);

  // 7) If Resend rejects the returning subscriber's page-link email (429), report confirmation_pending honestly.
  let failEmail = false;
  const wrappedRequest = async (url, options) => {
    if (failEmail && new URL(url).pathname === "/emails") {
      return Response.json({ message: "rate limited" }, { status: 429 });
    }
    return request(url, options);
  };
  failEmail = true;
  assert.equal(
    await registerForTesting(email, config, wrappedRequest, Date.now, { pagePath: "/zh-tw/posts/taipei-coffee" }),
    "confirmation_pending",
  );
});

test("pending signup retries stay bound 1-to-1 to their pagePath idempotency key and never conflict across guides", async () => {
  const { request, calls } = fakeResend({ writeStatus: 503 });
  const initial = Date.UTC(2026, 10, 25);
  const atHour = (hours) => () => initial + hours * 3_600_000;

  // 1) First signup on Guide A succeeds POST /emails, then final marker PATCH fails (503 -> stays pending).
  assert.equal(
    await registerForTesting(email, config, request, atHour(0), { pagePath: "/metro/shuanglian" }),
    "confirmed",
  );

  // 2) Submitting Guide B while contact is still pending uses Guide B's own distinct page-link key (zero payload conflict).
  assert.equal(
    await registerForTesting(email, config, request, atHour(1), { pagePath: "/zh-tw/posts/taipei-coffee" }),
    "confirmed",
  );

  // 3) Retrying Guide A reuses Guide A's exact idempotency key and identical payload.
  assert.equal(
    await registerForTesting(email, config, request, atHour(2), { pagePath: "/metro/shuanglian" }),
    "confirmed",
  );

  const emailCalls = calls.filter((c) => c.path === "/emails");
  assert.equal(emailCalls.length, 3);
  assert.match(emailCalls[0].key, /^savvy-page-link\/[a-f0-9]{64}$/);
  assert.match(emailCalls[1].key, /^savvy-page-link\/[a-f0-9]{64}$/);
  assert.notEqual(emailCalls[0].key, emailCalls[1].key, "Guide A and Guide B must never share an Idempotency-Key");
  assert.equal(emailCalls[2].key, emailCalls[0].key, "Retrying Guide A must reuse Guide A's exact Idempotency-Key");
  assert.ok(emailCalls[0].body.html.includes("https://savvy.jeezlabs.io/metro/shuanglian"));
  assert.ok(emailCalls[1].body.html.includes("https://savvy.jeezlabs.io/zh-tw/posts/taipei-coffee"));
});

test("expired (>23h) pending marker blocks generic confirmation replay but still delivers a new pagePath map link", async () => {
  const { request, calls } = fakeResend({ writeStatus: 503 });
  const initial = Date.UTC(2026, 10, 25);
  const atHour = (hours) => () => initial + hours * 3_600_000;

  // 1) Initial generic signup succeeds POST /emails, then final marker PATCH fails (503 -> pending at t=0).
  assert.equal(await registerForTesting(email, config, request, atHour(0)), "confirmed");
  assert.equal(calls.filter((c) => c.path === "/emails").length, 1);

  // 2) >23h later without pagePath: still blocked as confirmation_unknown (zero replay).
  assert.equal(await registerForTesting(email, config, request, atHour(25)), "confirmation_unknown");
  assert.equal(calls.filter((c) => c.path === "/emails").length, 1);

  // 3) >23h later WITH a new pagePath: delivers the requested map link under its own savvy-page-link key.
  assert.equal(
    await registerForTesting(email, config, request, atHour(25), { pagePath: "/zh-tw/posts/taipei-coffee" }),
    "confirmed",
  );
  const emailCalls = calls.filter((c) => c.path === "/emails");
  assert.equal(emailCalls.length, 2);
  assert.match(emailCalls[0].key, /^savvy-test-list\/[a-f0-9]{64}$/);
  assert.match(emailCalls[1].key, /^savvy-page-link\/[a-f0-9]{64}$/);
  assert.ok(emailCalls[1].body.html.includes('href="https://savvy.jeezlabs.io/zh-tw/posts/taipei-coffee"'));
  assert.ok(emailCalls[1].body.text.includes("https://savvy.jeezlabs.io/zh-tw/posts/taipei-coffee"));
});

test("signup rate limiter evicts oldest IP when full instead of locking out all new visitors", () => {
  const allow = createSignupRateLimiter({ maxPerWindow: 2, windowMs: 60_000, maxEntries: 3 });
  const t0 = 1_000_000;
  assert.equal(allow("1.1.1.1", t0), true);
  assert.equal(allow("1.1.1.1", t0), true);
  assert.equal(allow("1.1.1.1", t0), false);
  assert.equal(allow("2.2.2.2", t0), true);
  assert.equal(allow("3.3.3.3", t0), true);
  // 4th unique IP evicts 1.1.1.1 instead of returning false globally.
  assert.equal(allow("4.4.4.4", t0), true);
});

test("/earlyaccess App Router page wires TestFlight signup, canonical metadata, CDN caching, and sitemap", () => {
  const pagePath = join(process.cwd(), "app", "earlyaccess", "page.tsx");
  const legacyRoutePath = join(process.cwd(), "app", "earlyaccess", "route.ts");
  assert.ok(existsSync(pagePath), "app/earlyaccess/page.tsx must exist");
  assert.equal(existsSync(legacyRoutePath), false, "legacy app/earlyaccess/route.ts must be removed");
  const pageSource = readFileSync(pagePath, "utf8");
  assert.ok(pageSource.includes("`${SITE_ORIGIN}/earlyaccess`"));
  assert.ok(pageSource.includes("`${SITE_ORIGIN}/earlyaccess.md`"));
  assert.ok(pageSource.includes("EarlyAccessPageClient"));
  const clientSource = readFileSync(join(process.cwd(), "app", "landing", "LandingClient.tsx"), "utf8");
  assert.ok(clientSource.includes('action="/api/test-list"'));
  assert.ok(clientSource.includes('useTestListSignup(lang, "earlyaccess")'));
  assert.ok(clientSource.includes('className="sl-ea-modal"'));
  assert.equal(clientSource.includes("sl-ea-hero"), false, "old /earlyaccess hero layout should be removed");
  assert.equal(clientSource.includes("sl-craft-device"), false, "old /earlyaccess phone mockup should be removed");
  assert.ok(readFileSync(join(process.cwd(), "proxy.ts"), "utf8").includes('"/earlyaccess"'));
  assert.ok(readFileSync(join(process.cwd(), "vercel.json"), "utf8").includes("earlyaccess"));
  assert.ok(readFileSync(join(process.cwd(), "next.config.ts"), "utf8").includes('"/earlyaccess"'));
  assert.ok(readFileSync(join(process.cwd(), "app", "sitemap.ts"), "utf8").includes('"earlyaccess"'));
});

test("navbar CTA uses release-state copy and /app + /earlyaccess implement Gate 2A dual-track gated by testflightDirectEnabled", () => {
  const chromeSource = readFileSync(join(process.cwd(), "app", "SiteChrome.tsx"), "utf8");
  assert.match(
    chromeSource,
    /className="header-cta app-download"[\s\S]*?href=\{APP_STORE_URL\}[\s\S]*?data-swap="appstore-url"[\s\S]*?data-cta-surface="header_nav"[\s\S]*?target="_blank"/,
  );
  assert.ok(chromeSource.includes("getAppCtaCopy(lang).navbarLabel"));

  const clientSource = readFileSync(join(process.cwd(), "app", "landing", "LandingClient.tsx"), "utf8");
  assert.match(
    clientSource,
    /cta\.testflightDirectEnabled\s*\?[\s\S]*?className="sk-btn-earlyaccess"[\s\S]*?href=\{TESTFLIGHT_URL\}/,
  );
  assert.equal(
    clientSource.includes('className="sl-btn-launch-ghost"'),
    false,
    "Launch Finale must not render redundant sl-btn-launch-ghost button above the email form",
  );
  // Gate 2A: /earlyaccess exposes direct TESTFLIGHT_URL only when cta.testflightDirectEnabled is true,
  // and keeps the optional /api/test-list email signup form + App Store pre-order track.
  const eaBlock = clientSource.slice(clientSource.indexOf("export function EarlyAccessPageClient()"));
  assert.ok(eaBlock.includes("cta.testflightDirectEnabled"));
  assert.ok(eaBlock.includes("href={TESTFLIGHT_URL}"));
  assert.ok(eaBlock.includes("href={APP_STORE_URL}"));
  assert.ok(eaBlock.includes('action="/api/test-list"'));
  // Every TESTFLIGHT_URL occurrence in EarlyAccessPageClient must sit behind a testflightDirectEnabled check.
  const firstDirectGuard = eaBlock.indexOf("cta.testflightDirectEnabled ?");
  const firstTfLink = eaBlock.indexOf("href={TESTFLIGHT_URL}");
  assert.ok(firstDirectGuard !== -1 && firstTfLink > firstDirectGuard);
  const confirmedSection = eaBlock.slice(eaBlock.indexOf("showDirectDownload"));
  const confirmedGuard = confirmedSection.indexOf("cta.testflightDirectEnabled");
  const confirmedTfLink = confirmedSection.indexOf("href={TESTFLIGHT_URL}");
  assert.ok(confirmedGuard !== -1 && confirmedTfLink > confirmedGuard);

  // Both EarlyAccessFormCard and EarlyAccessPageClient must gate pre-order explanatory copy on APP_RELEASE_STATE === "live".
  const formCardBlock = clientSource.slice(
    clientSource.indexOf("function EarlyAccessFormCard("),
    clientSource.indexOf("export function LandingClient("),
  );
  assert.ok(
    formCardBlock.includes('const isLive = APP_RELEASE_STATE === "live"'),
    "EarlyAccessFormCard must branch explanatory copy on APP_RELEASE_STATE",
  );
  assert.match(
    formCardBlock,
    /\{isLive\s*\?[\s\S]*?Pre-order free on the App Store/,
    "EarlyAccessFormCard pre-order lead copy must be gated behind !isLive",
  );
  assert.ok(
    eaBlock.includes('const isLive = APP_RELEASE_STATE === "live"'),
    "EarlyAccessPageClient must branch explanatory copy on APP_RELEASE_STATE",
  );
  assert.match(
    eaBlock,
    /\{isLive\s*\?[\s\S]*?pre-order free on the App Store/,
    "EarlyAccessPageClient pre-order lead copy must be gated behind !isLive",
  );
});
