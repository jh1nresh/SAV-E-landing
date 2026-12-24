import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { buildTravelpayoutsLink, TRAVELPAYOUTS_PROGRAMS } from "../../lib/affiliates-url.mjs";
import {
  affiliateClickSupabaseConfig,
  classifyDeviceType,
  createClickRateLimiter,
  insertAffiliateClick,
  isBotUserAgent,
  isSuspiciousClickHeaders,
  normalizeAffiliateClick,
  normalizeCountryCode,
} from "../../lib/affiliate-clicks.mjs";

const FIXED_NOW = Date.parse("2026-12-04T02:00:00.000Z");
const now = () => FIXED_NOW;

function validPayload(overrides = {}) {
  return {
    sub_id: "travel_busan-haeundae_tripcom",
    merchant: "tripcom",
    surface: "travel",
    slug: "busan-haeundae",
    variant: "card",
    position: 2,
    label: "海雲台海景飯店即時比價",
    locale: "zh-Hant",
    href: "https://tw.trip.com/hotels/list?city=262&Allianceid=11467744&SID=336761006&trip_sub1=travel_busan-haeundae_tripcom",
    page: "/zh-tw/travel/busan-haeundae",
    ts: FIXED_NOW - 1000,
    referrer_host: "www.threads.net",
    utm_source: "threads",
    utm_medium: "social",
    utm_campaign: "busan_launch",
    utm_content: "bio_link",
    session_id: "a1b2c3d4e5f6g7h8",
    ...overrides,
  };
}

test("normalizeAffiliateClick accepts valid payloads across all merchants and surfaces", () => {
  const merchants = [
    ["klook", "https://tp.media/r?marker=810133&p=4110&u=https%3A%2F%2Fwww.klook.com"],
    ["klook", "https://klook.tpx.lu/jyRTO0sf"],
    ["tripcom", "https://tw.trip.com/hotels/list?city=262&Allianceid=11467744&SID=336761006"],
    ["kkday", "https://tp.media/r?marker=810133&p=9074&u=https%3A%2F%2Fwww.kkday.com"],
    ["airalo", "https://tp.media/r?marker=810133&p=8310&u=https%3A%2F%2Fwww.airalo.com"],
    ["getyourguide", "https://www.getyourguide.com/paris-l16/"],
    ["agoda", "https://www.agoda.com/city/taipei-tw.html"],
  ];
  const surfaces = ["travel", "guide", "post", "metro", "explore"];

  for (const [merchant, href] of merchants) {
    for (const surface of surfaces) {
      const row = normalizeAffiliateClick(
        validPayload({ merchant, surface, href }),
        {
          country: "tw",
          userAgent:
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
        },
        now,
      );
      assert.ok(row, `expected valid row for ${merchant}/${surface}`);
      assert.equal(row.merchant, merchant);
      assert.equal(row.surface, surface);
      assert.equal(row.country, "TW");
      assert.equal(row.device_type, "mobile");
      assert.equal(row.clicked_at, new Date(FIXED_NOW - 1000).toISOString());
      assert.equal(row.referrer_host, "www.threads.net");
      assert.equal(row.session_id, "a1b2c3d4e5f6g7h8");
    }
  }
});

test("Drive rewrites preserve the same placement as the original Travelpayouts link", () => {
  for (const [merchant, program] of Object.entries(TRAVELPAYOUTS_PROGRAMS)) {
    if (!program.active) continue;
    for (const slot of ["top", "place", "body", "table", "bottom"]) {
      const subId = `${slot}_travel_kaohsiung-mundo-pixar_${merchant}`;
      const original = buildTravelpayoutsLink({
        programId: program.id,
        targetUrl: `https://www.${merchant}.com/`,
        subId,
      });
      const drive = original.replace("https://tp.media/r?", "https://tp-em.com/re?");
      assert.notEqual(drive, original);
      const payload = validPayload({
        merchant, sub_id: subId, slug: "kaohsiung-mundo-pixar",
        page: "/zh-tw/travel/kaohsiung-mundo-pixar", variant: slot,
      });
      const before = normalizeAffiliateClick({ ...payload, href: original }, {}, now);
      const after = normalizeAffiliateClick({ ...payload, href: drive }, {}, now);
      assert.ok(before);
      assert.deepEqual(after, { ...before, href: drive });
    }
  }
});

test("only the Drive redirect with matching attribution is accepted", () => {
  const payload = validPayload({ merchant: "klook", sub_id: "web_pixar_ticket" });
  const drive = buildTravelpayoutsLink({
    programId: TRAVELPAYOUTS_PROGRAMS.klook.id,
    targetUrl: "https://www.klook.com/zh-TW/activity/228488-mundo-pixar-experience/",
    subId: payload.sub_id,
  }).replace("https://tp.media/r?", "https://tp-em.com/re?");
  for (const href of [
    drive.replace("https:", "http:"),
    drive.replace("tp-em.com", "tp-em.com.example.org"),
    drive.replace("tp-em.com", "test.tp-em.com"),
    drive.replace("tp-em.com", "user@tp-em.com"),
    drive.replace("tp-em.com", "tp-em.com:8080"),
    drive.replace("/re?", "/other?"),
    drive.replace("sub_id=", "missing="),
    drive.replace("web_pixar_ticket", "other_slot"),
    drive + "&sub_id=other_slot",
    drive.replace("marker=", "marker=0"),
    drive.replace("trs=", "trs=0"),
    drive.replace("p=4110", "p=9074"),
  ]) {
    assert.equal(normalizeAffiliateClick({ ...payload, href }, {}, now), null, href);
  }
});

test("normalizeAffiliateClick rejects domain spoofing, non-https URLs, and invalid fields", () => {
  const invalidCases = [
    ["null body", null],
    ["array body", []],
    ["unknown merchant", validPayload({ merchant: "amazon" })],
    ["unknown surface", validPayload({ surface: "admin" })],
    ["empty sub_id", validPayload({ sub_id: "" })],
    ["sub_id with spaces", validPayload({ sub_id: "travel busan" })],
    ["negative position", validPayload({ position: -1 })],
    ["huge position", validPayload({ position: 101 })],
    ["float position", validPayload({ position: 1.5 })],
    ["http href", validPayload({ href: "http://tw.trip.com/hotels/list?city=262" })],
    ["javascript href", validPayload({ href: "javascript:alert(1)" })],
    ["suffix spoof href", validPayload({ href: "https://evil-trip.com/hotels" })],
    ["subdomain spoof href", validPayload({ href: "https://trip.com.evil.com/hotels" })],
    ["credentialed href", validPayload({ href: "https://user:pass@tw.trip.com/hotels" })],
    ["protocol-relative page", validPayload({ page: "//evil.com/phish" })],
    ["absolute URL page", validPayload({ page: "https://savvy.jeezlabs.io/metro" })],
    ["invalid variant chars", validPayload({ variant: "card<script>" })],
  ];

  for (const [label, payload] of invalidCases) {
    assert.equal(
      normalizeAffiliateClick(payload, {}, now),
      null,
      `expected null for counterexample: ${label}`,
    );
  }
});

test("normalizeAffiliateClick strips page query PII, clamps skewed clocks, and sanitizes optional fields", () => {
  const row = normalizeAffiliateClick(
    validPayload({
      page: "/zh-tw/travel/busan-haeundae?email=secret@example.com#section-2",
      ts: Date.parse("2020-01-01T00:00:00.000Z"),
      label: `  飯店\u0000\u0007比價  ${"A".repeat(300)}`,
      referrer_host: "https://not-a-bare-host.com/path",
      utm_source: `threads\u0000_${"x".repeat(100)}`,
      session_id: "bad",
    }),
    { country: "invalid", userAgent: "" },
    now,
  );
  assert.ok(row);
  assert.equal(row.page, "/zh-tw/travel/busan-haeundae");
  assert.equal(row.clicked_at, new Date(FIXED_NOW).toISOString());
  assert.equal(row.label.length, 160);
  assert.equal(row.label.includes("\u0000"), false);
  assert.equal(row.referrer_host, null);
  assert.equal(row.utm_source?.length, 64);
  assert.equal(row.session_id, null);
  assert.equal(row.country, null);
  assert.equal(row.device_type, "unknown");
});

test("bot detection and device classification separate crawlers from real mobile/desktop browsers", () => {
  const realBrowsers = [
    ["mobile", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 355.0"],
    ["mobile", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Barcelona 360.0"],
    ["mobile", "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36"],
    ["tablet", "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1"],
    ["desktop", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"],
    ["desktop", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"],
  ];
  for (const [expectedDevice, ua] of realBrowsers) {
    assert.equal(isBotUserAgent(ua), false, `real UA flagged as bot: ${ua}`);
    assert.equal(isSuspiciousClickHeaders({ userAgent: ua, secFetchSite: "same-origin" }), null);
    assert.equal(classifyDeviceType(ua), expectedDevice);
  }

  const bots = [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Googlebot/2.1",
    "Mozilla/5.0 (compatible; Bingbot/2.0)",
    "GPTBot/1.0",
    "ClaudeBot/1.0",
    "PerplexityBot",
    "Bytespider",
    "AhrefsBot/7.0",
    "SemrushBot/7~bl",
    "PetalBot",
    "facebookexternalhit/1.1",
    "BingPreview/1.0b",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/130.0.0.0 Safari/537.36",
    "Playwright/1.56.1",
    "curl/8.7.1",
    "python-requests/2.32.3",
    "Go-http-client/2.0",
    "axios/1.7.0",
    "undici",
  ];
  for (const ua of bots) {
    assert.equal(isBotUserAgent(ua), true, `bot UA missed: ${ua}`);
    assert.equal(isSuspiciousClickHeaders({ userAgent: ua }), "bot_ua");
  }

  assert.equal(isSuspiciousClickHeaders({ userAgent: "" }), "bot_ua");
  assert.equal(
    isSuspiciousClickHeaders({
      userAgent: realBrowsers[4][1],
      purpose: "prefetch",
    }),
    "prefetch",
  );
  assert.equal(
    isSuspiciousClickHeaders({
      userAgent: realBrowsers[4][1],
      secPurpose: "prefetch;anonymous-client-ip",
    }),
    "prefetch",
  );
  assert.equal(
    isSuspiciousClickHeaders({
      userAgent: realBrowsers[4][1],
      secFetchSite: "cross-site",
    }),
    "cross_site",
  );

  assert.equal(normalizeCountryCode("jp"), "JP");
  assert.equal(normalizeCountryCode("TAIWAN"), null);
});

test("createClickRateLimiter enforces per-IP burst limits, expiry, and bounded memory", () => {
  const allow = createClickRateLimiter({ maxPerWindow: 2, windowMs: 1000, maxEntries: 2 });
  assert.equal(allow("1.1.1.1", 100), true);
  assert.equal(allow("1.1.1.1", 200), true);
  assert.equal(allow("1.1.1.1", 300), false);
  // After window expires, IP is allowed again.
  assert.equal(allow("1.1.1.1", 1200), true);
  // Bounded eviction works when distinct IPs exceed maxEntries.
  assert.equal(allow("2.2.2.2", 1250), true);
  assert.equal(allow("3.3.3.3", 1300), true);
  assert.equal(allow("1.1.1.1", 1350), true);
});

test("affiliateClickSupabaseConfig validates HTTPS URL and supports fallback env names", () => {
  assert.equal(affiliateClickSupabaseConfig({}), null);
  assert.equal(
    affiliateClickSupabaseConfig({
      SUPABASE_URL: "http://insecure.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "secret",
    }),
    null,
  );
  assert.deepEqual(
    affiliateClickSupabaseConfig({
      SAVVY_SUPABASE_URL: "https://bloiwsuwyhxjlwuplmay.supabase.co/",
      SAVVY_SUPABASE_SERVICE_ROLE_KEY: "service_key_123",
    }),
    {
      url: "https://bloiwsuwyhxjlwuplmay.supabase.co",
      serviceRoleKey: "service_key_123",
    },
  );
});

test("insertAffiliateClick posts to Supabase PostgREST with service role headers", async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(null, { status: 201 });
  };
  const row = normalizeAffiliateClick(validPayload(), { country: "TW" }, now);
  const res = await insertAffiliateClick(
    row,
    {
      url: "https://bloiwsuwyhxjlwuplmay.supabase.co",
      serviceRoleKey: "srv_test_token",
    },
    fakeFetch,
  );
  assert.deepEqual(res, { ok: true, status: 201 });
  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].url,
    "https://bloiwsuwyhxjlwuplmay.supabase.co/rest/v1/affiliate_clicks",
  );
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.apikey, "srv_test_token");
  assert.equal(calls[0].init.headers.Authorization, "Bearer srv_test_token");
  assert.equal(calls[0].init.headers.Prefer, "return=minimal");
  assert.deepEqual(JSON.parse(calls[0].init.body), row);
});

test("merchant CHECK covers exactly the programs supported by click ingestion", () => {
  const sql = readFileSync("supabase/migrations/20261224110000_affiliate_click_merchants.sql", "utf8");
  const check = sql.match(/add constraint affiliate_clicks_merchant_check\s+check\s*\(merchant in\s*\(([^)]+)\)\)/i);
  assert.ok(check);
  const merchants = [...check[1].matchAll(/'([a-z]+)'/g)].map(m => m[1]);
  assert.deepEqual(merchants.sort(), Object.keys(TRAVELPAYOUTS_PROGRAMS).sort());
  for (const merchant of merchants) {
    const payload = validPayload({ merchant, href: "https://tp.media/r?sub_id=merchant_test" });
    assert.equal(normalizeAffiliateClick(payload, {}, now)?.merchant, merchant);
  }
  assert.equal(normalizeAffiliateClick(validPayload({ merchant: "unknown" }), {}, now), null);
});

test("Supabase migration enables RLS, revokes anon/authenticated access, and uses security_invoker views", () => {
  const sql = readFileSync(
    resolve("supabase/migrations/20261204020000_affiliate_clicks.sql"),
    "utf8",
  );
  assert.match(sql, /alter table public\.affiliate_clicks enable row level security;/i);
  assert.match(sql, /revoke all on table public\.affiliate_clicks from anon, authenticated;/i);
  assert.match(sql, /security_invoker = true/i);
  assert.match(sql, /revoke all on public\.affiliate_clicks_daily_summary from anon, authenticated;/i);
  assert.match(sql, /revoke all on public\.affiliate_clicks_by_source from anon, authenticated;/i);
});

test("global RootLayout tracker captures UTM and external referrer attribution into savvy_aff_attr_v1", () => {
  const layout = readFileSync(resolve("app/layout.tsx"), "utf8");
  const tracker = readFileSync(resolve("app/components/AffiliateClickTracker.tsx"), "utf8");
  assert.match(layout, /<AffiliateClickTracker\s*\/>/);
  assert.match(tracker, /savvy_aff_attr_v1/);
  assert.match(tracker, /utm_source/);
  assert.match(tracker, /referrer_host/);
});
