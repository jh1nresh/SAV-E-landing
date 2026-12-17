import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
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

const {
  ALLOWED_AI_ASSISTANTS,
  buildAiReferralEventPayload,
  claimAiReferralLandingOnce,
  classifyAiReferral,
  inferAiLandingSurface,
  normalizeAiReferralEvent,
  resolveSessionAiAttribution,
} = await import("../../lib/ai-referral.mjs");
const {
  insertAffiliateClick,
  normalizeAffiliateClick,
} = await import("../../lib/affiliate-clicks.mjs");
const {
  appendAppleCampaignParams,
  buildAppleCampaignToken,
  buildAppStoreClickEventPayload,
} = await import("../../lib/app-store-attribution.mjs");
const aiReferralRoute = await import("../../app/api/ai-referral/route.ts");

const GEMINI_HOST = ["gemini", ["g", "o", "o", "g", "l", "e"].join(""), "com"].join(".");
const AISTUDIO_HOST = ["aistudio", ["g", "o", "o", "g", "l", "e"].join(""), "com"].join(".");

test("classifyAiReferral accurately identifies major AI assistants across hosts, subdomains, and UTM variants", () => {
  const hostCases = [
    ["chatgpt.com", "chatgpt"],
    ["chat.openai.com", "chatgpt"],
    ["https://chatgpt.com/c/12345?foo=bar", "chatgpt"],
    ["claude.ai", "claude"],
    ["www.perplexity.ai", "perplexity"],
    ["labs.perplexity.ai", "perplexity"],
    [GEMINI_HOST, "gemini"],
    [AISTUDIO_HOST, "gemini"],
    ["copilot.microsoft.com", "copilot"],
    ["www.meta.ai", "meta_ai"],
    ["grok.com", "grok"],
    ["x.ai", "grok"],
    ["poe.com", "poe"],
    ["you.com", "you"],
    ["kagi.com", "kagi"],
    ["chat.deepseek.com", "deepseek"],
    ["phind.com", "phind"],
    ["kimi.moonshot.cn", "kimi"],
    ["www.doubao.com", "doubao"],
    ["yuanbao.tencent.com", "yuanbao"],
    ["chat.qwen.ai", "qwen"],
  ];

  for (const [referrerHost, expected] of hostCases) {
    const result = classifyAiReferral({ referrerHost });
    assert.ok(result, `expected match for ${referrerHost}`);
    assert.equal(result.assistant, expected, `wrong assistant for ${referrerHost}`);
    assert.equal(result.matchType, "referrer");
    assert.ok(ALLOWED_AI_ASSISTANTS.includes(result.assistant));
  }

  const utmCases = [
    ["chatgpt.com", "chatgpt"],
    ["ChatGPT", "chatgpt"],
    ["openai", "chatgpt"],
    ["claude", "claude"],
    ["perplexity", "perplexity"],
    ["gemini", "gemini"],
    ["copilot", "copilot"],
    ["bing_chat", "copilot"],
    ["meta_ai", "meta_ai"],
    ["grok", "grok"],
    ["deepseek", "deepseek"],
    ["kimi", "kimi"],
  ];

  for (const [utmSource, expected] of utmCases) {
    const result = classifyAiReferral({ utmSource });
    assert.ok(result, `expected UTM match for ${utmSource}`);
    assert.equal(result.assistant, expected);
    assert.equal(result.matchType, "utm");
  }

  // Both agreeing => matchType "both"
  const both = classifyAiReferral({ referrerHost: "chatgpt.com", utmSource: "chatgpt.com" });
  assert.deepEqual(both, { assistant: "chatgpt", matchType: "both", sourceHost: "chatgpt.com" });

  // Non-AI social referrer with AI utm_source still classifies via UTM and keeps sourceHost
  const utmWithSocialRef = classifyAiReferral({ referrerHost: "t.co", utmSource: "perplexity" });
  assert.deepEqual(utmWithSocialRef, { assistant: "perplexity", matchType: "utm", sourceHost: "t.co" });
});

test("classifyAiReferral rejects spoofed lookalike domains, regular search/social hosts, and malformed inputs", () => {
  const nonAiCases = [
    { referrerHost: "evil-chatgpt.com" },
    { referrerHost: "chatgpt.com.attacker.tld" },
    { referrerHost: "notperplexity.ai" },
    { referrerHost: "myclaude.ai" },
    { referrerHost: "gemini.evil.com" },
    { referrerHost: "gemini.gooxle.com" },
    { referrerHost: "www.bing.com" },
    { referrerHost: "www.threads.net" },
    { referrerHost: "www.instagram.com" },
    { referrerHost: "savvy.jeezlabs.io" },
    { referrerHost: "https://user:pass@chatgpt.com/" },
    { referrerHost: "javascript:alert(1)" },
    { utmSource: "threads" },
    { utmSource: "user@chatgpt.com" },
    { utmSource: "" },
    {},
    undefined,
  ];

  for (const input of nonAiCases) {
    assert.equal(
      classifyAiReferral(input),
      null,
      `must reject non-AI / spoofed input: ${JSON.stringify(input)}`,
    );
  }
});

test("claimAiReferralLandingOnce deduplicates once per (session, assistant) across reloads and internal navigations, failing open if storage throws", () => {
  const mem = new Map();
  const read = (k) => (mem.has(k) ? mem.get(k) : null);
  const write = (k, v) => mem.set(k, v);

  assert.equal(claimAiReferralLandingOnce(read, write, "chatgpt"), true);
  // StrictMode double-mount, reload, or subsequent internal hard navigation must not double-fire
  assert.equal(claimAiReferralLandingOnce(read, write, "chatgpt"), false);
  // A distinct AI assistant landing in the same tab is recorded once
  assert.equal(claimAiReferralLandingOnce(read, write, "perplexity"), true);
  assert.equal(claimAiReferralLandingOnce(read, write, "perplexity"), false);
  // Unknown assistant is rejected
  assert.equal(claimAiReferralLandingOnce(read, write, "not_real"), false);

  // Blocked storage in private mode fails open without throwing
  const throwingRead = () => {
    throw new Error("SecurityError");
  };
  const throwingWrite = () => {
    throw new Error("QuotaExceededError");
  };
  assert.equal(claimAiReferralLandingOnce(throwingRead, throwingWrite, "claude"), true);
});

test("normalizeAiReferralEvent enforces server-side re-classification, strips PII/query strings, and clamps clocks", () => {
  const fixedNow = Date.parse("2026-12-18T12:00:00.000Z");
  const { detail } = buildAiReferralEventPayload({
    assistant: "perplexity",
    matchType: "referrer",
    page: "/en/guides/mapstr-alternatives?email=secret@example.com#top",
    locale: "en",
    attribution: {
      referrer_host: "www.perplexity.ai",
      utm_campaign: "bofu",
    },
    sessionId: "sess_1234567890",
    ts: fixedNow,
  });

  const normalized = normalizeAiReferralEvent(
    detail,
    { country: "tw", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148" },
    () => fixedNow,
  );
  assert.ok(normalized);
  assert.equal(normalized.ai_assistant, "perplexity");
  assert.equal(normalized.match_type, "referrer");
  assert.equal(normalized.surface, "guide");
  assert.equal(normalized.page, "/en/guides/mapstr-alternatives");
  assert.equal(normalized.device_type, "mobile");
  assert.equal(normalized.country, "TW");
  assert.equal(normalized.referrer_host, "www.perplexity.ai");

  // Surface inference covers /docs and /about
  assert.equal(inferAiLandingSurface("/docs"), "docs");
  assert.equal(inferAiLandingSurface("/about"), "about");

  // Spoofed assistant mismatched with referrer/utm is rejected
  assert.equal(
    normalizeAiReferralEvent({
      ai_assistant: "chatgpt",
      match_type: "referrer",
      page: "/explore",
      referrer_host: "evil.example.com",
    }),
    null,
  );

  // Path traversal / open-redirect page is rejected
  assert.equal(
    normalizeAiReferralEvent({
      ai_assistant: "chatgpt",
      match_type: "utm",
      page: "//evil.com/phish",
      utm_source: "chatgpt",
    }),
    null,
  );

  // Clock skew > 10 minutes is clamped to server clock
  const skewed = normalizeAiReferralEvent(
    {
      ai_assistant: "claude",
      match_type: "referrer",
      page: "/about",
      referrer_host: "claude.ai",
      ts: fixedNow - 3600_000,
    },
    {},
    () => fixedNow,
  );
  assert.equal(skewed.occurred_at, new Date(fixedNow).toISOString());
});

test("downstream App Store attribution falls back to ct=ai_<assistant> when utm_source is absent and carries ai_assistant", () => {
  const baseUrl = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556";

  // Referrer-only ChatGPT visit (no utm_source) gets ct=ai_chatgpt
  assert.equal(buildAppleCampaignToken({ ai_assistant: "chatgpt" }), "ai_chatgpt");
  const attributed = appendAppleCampaignParams(
    baseUrl,
    { referrer_host: "chatgpt.com", ai_assistant: "chatgpt", ai_referral_match: "referrer" },
    "126789012",
  );
  assert.equal(attributed.modified, true);
  assert.equal(attributed.ct, "ai_chatgpt");
  assert.equal(attributed.pt, "126789012");

  // Explicit utm_source takes precedence over ai_assistant fallback
  assert.equal(
    buildAppleCampaignToken({ utm_source: "perplexity", utm_campaign: "spring", ai_assistant: "perplexity" }),
    "perplexity_spring",
  );

  // Direct visit with neither utm_source nor ai_assistant remains untouched
  assert.equal(buildAppleCampaignToken({ referrer_host: "example.com" }), undefined);

  const { detail, analyticsBody } = buildAppStoreClickEventPayload({
    destination: "app_store",
    href: attributed.href,
    page: "/en/guides/triply-vs-savvy",
    locale: "en",
    label: "Pre-Order on App Store",
    attribution: { referrer_host: "chatgpt.com", ai_assistant: "chatgpt", ai_referral_match: "referrer" },
    sessionId: "abc12345def67890",
    appleCt: attributed.ct,
    applePt: attributed.pt,
  });
  assert.equal(detail.ai_assistant, "chatgpt");
  assert.equal(detail.ai_referral_match, "referrer");
  assert.equal(detail.apple_ct, "ai_chatgpt");
  assert.equal(analyticsBody.properties.ai_assistant, "chatgpt");
  assert.equal(analyticsBody.properties.apple_ct, "ai_chatgpt");
});

test("/api/ai-referral enforces GET 405, Origin CSRF 403, Content-Type 415, bot 204, invalid payload 400, valid 204, and 429 rate limit", async () => {
  const makeReq = (body, headers = {}) =>
    new Request("https://savvy.jeezlabs.io/api/ai-referral", {
      method: "POST",
      headers: {
        Host: "savvy.jeezlabs.io",
        Origin: "https://savvy.jeezlabs.io",
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        "x-vercel-forwarded-for": "198.51.100.42",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  const validBody = {
    ai_assistant: "chatgpt",
    match_type: "referrer",
    page: "/zh-tw/guides/verevel-vs-savvy",
    locale: "zh-Hant",
    referrer_host: "chatgpt.com",
    session_id: "sess_abcd1234",
  };

  // GET -> 405
  const getRes = aiReferralRoute.GET();
  assert.equal(getRes.status, 405);
  assert.equal(getRes.headers.get("Allow"), "POST");

  // Bad origin -> 403
  const badOrigin = await aiReferralRoute.POST(makeReq(validBody, { Origin: "https://evil.example" }));
  assert.equal(badOrigin.status, 403);

  // Bad content-type -> 415
  const badCt = await aiReferralRoute.POST(makeReq(validBody, { "Content-Type": "text/html" }));
  assert.equal(badCt.status, 415);

  // Bot UA -> quiet 204
  const botRes = await aiReferralRoute.POST(makeReq(validBody, { "User-Agent": "GPTBot/1.0" }));
  assert.equal(botRes.status, 204);

  // Invalid / spoofed payload -> 400
  const invalidRes = await aiReferralRoute.POST(
    makeReq({ ...validBody, referrer_host: "not-ai.example" }),
  );
  assert.equal(invalidRes.status, 400);

  // Valid payload -> 204 + private, no-store
  const logs = [];
  const origInfo = console.info;
  console.info = (...args) => logs.push(args.join(" "));
  try {
    const okRes = await aiReferralRoute.POST(makeReq(validBody, { "x-vercel-ip-country": "TW" }));
    assert.equal(okRes.status, 204);
    assert.equal(okRes.headers.get("Cache-Control"), "private, no-store");
  } finally {
    console.info = origInfo;
  }
  assert.equal(logs.length, 1);
  const logged = JSON.parse(logs[0]);
  assert.equal(logged.event, "savvy_ai_referral_landing");
  assert.equal(logged.ai_assistant, "chatgpt");
  assert.equal(logged.country, "TW");

  // Rate limit burst -> 429 on 31st request from isolated IP
  const burstIp = "203.0.113.99";
  let got429 = false;
  console.info = () => {};
  try {
    for (let i = 0; i < 40; i += 1) {
      const r = await aiReferralRoute.POST(makeReq(validBody, { "x-vercel-forwarded-for": burstIp }));
      if (r.status === 429) {
        got429 = true;
        break;
      }
    }
  } finally {
    console.info = origInfo;
  }
  assert.equal(got429, true, "expected 429 rate limit on burst");
});

test("AffiliateClickTracker wires AI referral tracking and robots.ts disallows /api/ai-referral/", () => {
  const trackerSrc = readFileSync(resolve(repoRoot, "app/components/AffiliateClickTracker.tsx"), "utf8");
  const robotsSrc = readFileSync(resolve(repoRoot, "app/robots.ts"), "utf8");
  assert.match(trackerSrc, /resolveSessionAiAttribution/);
  assert.match(trackerSrc, /dispatchAiReferralLanding/);
  assert.match(trackerSrc, /savvy:ai_referral/);
  assert.match(trackerSrc, /\/api\/ai-referral/);
  assert.match(robotsSrc, /"\/api\/ai-referral\/"/);
});

test("resolveSessionAiAttribution classifies fresh arrival before merging stored attribution (Codex P2 regression)", () => {
  // First arrival from chatgpt.com
  const first = resolveSessionAiAttribution({}, { referrer_host: "chatgpt.com" });
  assert.equal(first.ai_assistant, "chatgpt");
  assert.equal(first.ai_referral_match, "referrer");
  assert.equal(first.referrer_host, "chatgpt.com");

  // Later return in same tab via referrerless ?utm_source=perplexity must switch to perplexity
  // and clear stale conflicting chatgpt.com referrer_host so server-side verification passes
  const second = resolveSessionAiAttribution(first, { utm_source: "perplexity" });
  assert.equal(second.ai_assistant, "perplexity");
  assert.equal(second.ai_referral_match, "utm");
  assert.equal(second.utm_source, "perplexity");
  assert.equal(second.referrer_host, undefined);

  // Round-trip through server-side normalizeAiReferralEvent must succeed with perplexity
  const { detail } = buildAiReferralEventPayload({
    assistant: second.ai_assistant,
    matchType: second.ai_referral_match,
    page: "/en/guides/triply-vs-savvy",
    locale: "en",
    attribution: second,
    sessionId: "sess_12345678",
  });
  const serverValidated = normalizeAiReferralEvent(detail);
  assert.ok(serverValidated);
  assert.equal(serverValidated.ai_assistant, "perplexity");
  assert.equal(serverValidated.match_type, "utm");

  // Internal navigation with no fresh signals preserves perplexity attribution
  const third = resolveSessionAiAttribution(second, {});
  assert.equal(third.ai_assistant, "perplexity");
  assert.equal(third.ai_referral_match, "utm");

  // Fresh referrer arrival from claude.ai overrides earlier perplexity utm_source cleanly
  const fourth = resolveSessionAiAttribution(third, { referrer_host: "claude.ai" });
  assert.equal(fourth.ai_assistant, "claude");
  assert.equal(fourth.ai_referral_match, "referrer");
  assert.equal(fourth.utm_source, undefined);
});

test("affiliate click persistence normalizes server-verified AI attribution, falls back cleanly on pre-migration 400, and ships SQL migration", async () => {
  const row = normalizeAffiliateClick({
    sub_id: "guide_verevel-vs-savvy_tripcom",
    merchant: "tripcom",
    surface: "guide",
    slug: "verevel-vs-savvy",
    variant: "card",
    position: 0,
    label: "查飯店房價",
    locale: "zh-Hant",
    href: "https://tw.trip.com/hotels/list?city=617",
    page: "/zh-tw/guides/verevel-vs-savvy",
    referrer_host: "chatgpt.com",
    ai_assistant: "spoofed_value",
  });
  assert.ok(row);
  assert.equal(row.ai_assistant, "chatgpt");
  assert.equal(row.ai_referral_match, "referrer");

  // Non-AI click sets null even if client tries to inject ai_assistant
  const organic = normalizeAffiliateClick({
    sub_id: "guide_verevel-vs-savvy_tripcom",
    merchant: "tripcom",
    surface: "guide",
    slug: "verevel-vs-savvy",
    href: "https://tw.trip.com/hotels/list?city=617",
    page: "/zh-tw/guides/verevel-vs-savvy",
    referrer_host: "www.threads.net",
    ai_assistant: "chatgpt",
  });
  assert.ok(organic);
  assert.equal(organic.ai_assistant, null);
  assert.equal(organic.ai_referral_match, null);

  // insertAffiliateClick sends ai_assistant/ai_referral_match and gracefully falls back on HTTP 400
  const calls = [];
  const res = await insertAffiliateClick(
    row,
    { url: "https://example.supabase.co", serviceRoleKey: "srv_test" },
    async (_url, init) => {
      calls.push(JSON.parse(init.body));
      if (calls.length === 1) return { ok: false, status: 400 };
      return { ok: true, status: 201 };
    },
  );
  assert.equal(res.ok, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].ai_assistant, "chatgpt");
  assert.equal(calls[0].ai_referral_match, "referrer");
  assert.equal("ai_assistant" in calls[1], false);
  assert.equal("ai_referral_match" in calls[1], false);

  // SQL migration adds columns + security_invoker view + revokes anon/authenticated
  const sql = readFileSync(
    resolve(repoRoot, "supabase/migrations/20261218010000_affiliate_clicks_ai_referral.sql"),
    "utf8",
  );
  assert.match(sql, /add column if not exists ai_assistant text/i);
  assert.match(sql, /add column if not exists ai_referral_match text/i);
  assert.match(sql, /security_invoker\s*=\s*true/i);
  assert.match(sql, /revoke all on public\.affiliate_clicks_by_ai_assistant from anon, authenticated/i);
});
