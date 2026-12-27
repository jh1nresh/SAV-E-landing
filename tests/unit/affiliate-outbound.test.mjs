import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAffiliateOutboundHref,
  isAllowedMerchantTargetUrl,
  resolveAffiliateOutboundTarget,
  resolveOutboundHrefIfLocal,
} from "../../lib/affiliate-outbound.mjs";
import {
  isBotUserAgent,
  isSuspiciousOutboundHeaders,
  normalizeAffiliateClick,
} from "../../lib/affiliate-clicks.mjs";

const outRoute = await import("../../app/api/out/route.ts");

const REAL_MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const REAL_DESKTOP_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

test("buildAffiliateOutboundHref strips tp.media from rendered SSR HTML while preserving merchant, sub_id, and destination u", () => {
  const tpHref =
    "https://tp.media/r?marker=810133&trs=605221&p=4110&sub_id=web_nths_01&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F125664-rar-spa-in-banqiao%2F";
  const outbound = buildAffiliateOutboundHref({
    href: tpHref,
    merchant: "klook",
    subId: "web_nths_01",
  });
  assert.ok(outbound.startsWith("/api/out?"), `expected /api/out? path, got ${outbound}`);
  assert.equal(outbound.includes("tp.media"), false, "rendered HTML href must not expose tp.media");

  const parsed = new URL(outbound, "https://savvy.jeezlabs.io");
  assert.equal(parsed.pathname, "/api/out");
  assert.equal(parsed.searchParams.get("merchant"), "klook");
  assert.equal(parsed.searchParams.get("sub_id"), "web_nths_01");
  assert.equal(
    parsed.searchParams.get("u"),
    "https://www.klook.com/zh-TW/activity/125664-rar-spa-in-banqiao/",
  );
});

test("resolveAffiliateOutboundTarget reconstructs canonical Travelpayouts link and rejects open-redirect / origin-spoof attempts", () => {
  const klookDest = resolveAffiliateOutboundTarget({
    merchant: "klook",
    subId: "web_banqiao_01",
    rawTarget: "https://www.klook.com/zh-TW/activity/125664-rar-spa-in-banqiao/",
  });
  assert.ok(klookDest);
  const klookUrl = new URL(klookDest);
  assert.equal(klookUrl.origin + klookUrl.pathname, "https://tp.media/r");
  assert.equal(klookUrl.searchParams.get("marker"), "810133");
  assert.equal(klookUrl.searchParams.get("trs"), "605221");
  assert.equal(klookUrl.searchParams.get("p"), "4110");
  assert.equal(klookUrl.searchParams.get("sub_id"), "web_banqiao_01");
  assert.equal(
    klookUrl.searchParams.get("u"),
    "https://www.klook.com/zh-TW/activity/125664-rar-spa-in-banqiao/",
  );

  // Direct Trip.com URLs stay on tw.trip.com without tp.media wrapping.
  const tripDest = resolveAffiliateOutboundTarget({
    merchant: "tripcom",
    subId: "web_stay_01",
    rawTarget:
      "https://tw.trip.com/hotels/detail/?cityId=617&hotelId=1841600&Allianceid=11467744&SID=336761006&trip_sub1=web_stay_01",
  });
  assert.ok(tripDest?.startsWith("https://tw.trip.com/hotels/detail/"));

  // Open-redirect and spoofing rejections
  assert.equal(isAllowedMerchantTargetUrl("https://evil.example/klook.com", "klook"), null);
  assert.equal(isAllowedMerchantTargetUrl("https://klook.com.evil.example/", "klook"), null);
  assert.equal(isAllowedMerchantTargetUrl("http://www.klook.com/zh-TW/", "klook"), null);
  assert.equal(isAllowedMerchantTargetUrl("https://user:pass@www.klook.com/", "klook"), null);
  assert.equal(isAllowedMerchantTargetUrl("javascript:alert(1)", "klook"), null);
  assert.equal(isAllowedMerchantTargetUrl("https://tw.trip.com/hotels/detail/", "klook"), null);
  assert.equal(
    resolveAffiliateOutboundTarget({
      merchant: "klook",
      subId: "bad sub id!",
      rawTarget: "https://www.klook.com/zh-TW/activity/125664/",
    }),
    null,
  );
});

test("normalizeAffiliateClick accepts same-origin /api/out hrefs and stores canonical tp.media URL", () => {
  const localHref =
    "https://savvy.jeezlabs.io/api/out?merchant=klook&sub_id=web_banqiao_01&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F125664-rar-spa-in-banqiao%2F";
  const resolved = resolveOutboundHrefIfLocal(localHref, "klook", "web_banqiao_01");
  assert.ok(resolved?.startsWith("https://tp.media/r?"));

  const row = normalizeAffiliateClick(
    {
      sub_id: "web_banqiao_01",
      merchant: "klook",
      surface: "travel",
      slug: "taipei-banqiao-foot-spa-massage",
      variant: "card",
      position: 0,
      label: "解壓所 RAR",
      locale: "zh-Hant",
      href: localHref,
      page: "/zh-tw/travel/taipei-banqiao-foot-spa-massage",
      ts: Date.now(),
    },
    { country: "TW", userAgent: REAL_MOBILE_UA },
  );
  assert.ok(row, "normalizeAffiliateClick should accept /api/out href");
  assert.ok(row.href.startsWith("https://tp.media/r?"), `expected canonical tp.media href, got ${row.href}`);
  assert.equal(row.device_type, "mobile");
  assert.equal(row.country, "TW");
});

test("/api/out route blocks crawlers, HEAD probes, prefetchers, cross-site fetches, and non-navigate probes without redirecting", async () => {
  const validQuery =
    "?merchant=klook&sub_id=web_banqiao_01&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F125664-rar-spa-in-banqiao%2F";
  const url = `https://savvy.jeezlabs.io/api/out${validQuery}`;

  const headRes = outRoute.HEAD();
  assert.equal(headRes.status, 405);
  assert.equal(headRes.headers.get("Location"), null);

  for (const botUa of [
    "",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)",
    "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
    "HeadlessChrome/131.0.0.0",
    "curl/8.7.1",
    "python-requests/2.32.3",
  ]) {
    if (botUa) assert.equal(isBotUserAgent(botUa), true, `expected bot UA detection for ${botUa}`);
    const res = outRoute.GET(
      new Request(url, {
        headers: botUa ? { "User-Agent": botUa, "x-forwarded-for": "198.51.100.10" } : { "x-forwarded-for": "198.51.100.10" },
      }),
    );
    assert.equal(res.status, 403, `expected 403 for bot UA "${botUa}"`);
    assert.equal(res.headers.get("Location"), null);
    assert.equal(res.headers.get("X-Robots-Tag"), "noindex, nofollow");
  }

  // Prefetch / cross-site / non-navigate fetch probes
  assert.equal(
    isSuspiciousOutboundHeaders({ userAgent: REAL_DESKTOP_UA, secPurpose: "prefetch" }),
    "prefetch",
  );
  assert.equal(
    isSuspiciousOutboundHeaders({ userAgent: REAL_DESKTOP_UA, xMoz: "prefetch" }),
    "prefetch",
  );
  assert.equal(
    isSuspiciousOutboundHeaders({ userAgent: REAL_DESKTOP_UA, secFetchSite: "cross-site" }),
    "cross_site",
  );
  assert.equal(
    isSuspiciousOutboundHeaders({ userAgent: REAL_DESKTOP_UA, secFetchMode: "cors" }),
    "non_navigate",
  );

  // Real browser click succeeds with 302 redirect
  const okRes = outRoute.GET(
    new Request(url, {
      headers: {
        "User-Agent": REAL_MOBILE_UA,
        "Sec-Fetch-Site": "same-origin",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Dest": "document",
        "x-forwarded-for": "203.0.113.42",
      },
    }),
  );
  assert.equal(okRes.status, 302);
  const loc = okRes.headers.get("Location") ?? "";
  assert.ok(loc.startsWith("https://tp.media/r?"), `expected tp.media 302 Location, got ${loc}`);
  assert.ok(loc.includes("sub_id=web_banqiao_01"));
  assert.equal(okRes.headers.get("Cache-Control"), "private, no-store");
  assert.equal(okRes.headers.get("X-Robots-Tag"), "noindex, nofollow");

  // Open-redirect attempt from real browser returns 400
  const badTargetRes = outRoute.GET(
    new Request(
      "https://savvy.jeezlabs.io/api/out?merchant=klook&sub_id=web_ok&u=https%3A%2F%2Fevil.example%2Fphish",
      {
        headers: {
          "User-Agent": REAL_MOBILE_UA,
          "Sec-Fetch-Site": "same-origin",
          "Sec-Fetch-Mode": "navigate",
          "x-forwarded-for": "203.0.113.43",
        },
      },
    ),
  );
  assert.equal(badTargetRes.status, 400);
  assert.equal(badTargetRes.headers.get("Location"), null);

  // Prototype-pollution merchant names (e.g., __proto__, constructor, toString) return 400 instead of throwing
  for (const protoMerchant of ["__proto__", "constructor", "toString"]) {
    const protoRes = outRoute.GET(
      new Request(
        `https://savvy.jeezlabs.io/api/out?merchant=${protoMerchant}&sub_id=web_ok&u=https%3A%2F%2Fwww.klook.com%2F`,
        {
          headers: {
            "User-Agent": REAL_MOBILE_UA,
            "Sec-Fetch-Site": "same-origin",
            "Sec-Fetch-Mode": "navigate",
            "x-forwarded-for": "203.0.113.44",
          },
        },
      ),
    );
    assert.equal(protoRes.status, 400, `expected 400 for merchant=${protoMerchant}`);
  }

  // NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE=true honors isProgramActive() in resolveAffiliateOutboundTarget
  const prevTripActive = process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE;
  try {
    process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE = "true";
    const resolvedTrip = resolveAffiliateOutboundTarget({
      merchant: "tripcom",
      subId: "web_trip_active_01",
      rawTarget: "https://tw.trip.com/hotels/detail/?hotelId=15231149&locale=zh-TW",
    });
    assert.ok(resolvedTrip?.startsWith("https://tp.media/r?"), `expected tp.media when Trip.com active, got ${resolvedTrip}`);
    assert.ok(resolvedTrip?.includes("p=3778"));
  } finally {
    if (prevTripActive === undefined) delete process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE;
    else process.env.NEXT_PUBLIC_TRAVELPAYOUTS_TRIPCOM_ACTIVE = prevTripActive;
  }

  // Overlord grief replay seeds: non-standard port, backslash confusion, CRLF, zero-width, short script UA, raw Trip.com auto-decoration
  for (const hostile of [
    "https://www.klook.com:8443/zh-TW/activity/125664/",
    "https://www.klook.com\\@evil.com/phish",
    "https://www.klook.com/zh-TW/\r\nX-Inject:1",
    "https://www.klook.com/zh-TW/activity/242\u200b781-monet/",
  ]) {
    assert.equal(
      isAllowedMerchantTargetUrl(hostile, "klook"),
      null,
      `hostile target must be rejected: ${JSON.stringify(hostile)}`,
    );
  }
  assert.equal(
    isSuspiciousOutboundHeaders({ userAgent: "x", secFetchMode: "navigate", secFetchDest: "document" }),
    "bot_ua",
    "trivial 1-char script UA must be blocked on /api/out",
  );
  assert.equal(
    isSuspiciousOutboundHeaders({ userAgent: "CustomScript/1.0", secFetchMode: "navigate" }),
    "bot_ua",
    "non-browser script UA must be blocked on /api/out",
  );
  // Inactive Trip.com target missing Allianceid/SID is automatically decorated with native attribution
  const decoratedTrip = resolveAffiliateOutboundTarget({
    merchant: "tripcom",
    subId: "web_trip_direct_01",
    rawTarget: "https://tw.trip.com/hotels/detail/?hotelId=15231149",
  });
  assert.ok(decoratedTrip, "expected decorated Trip.com direct URL");
  const tripUrl = new URL(decoratedTrip);
  assert.equal(tripUrl.searchParams.get("Allianceid"), "11467744");
  assert.equal(tripUrl.searchParams.get("SID"), "336761006");
  assert.equal(tripUrl.searchParams.get("trip_sub1"), "web_trip_direct_01");

  // Idempotency: wrapping an already-wrapped /api/out href returns it unchanged
  const wrappedOnce = buildAffiliateOutboundHref({
    href: "https://tp.media/r?marker=810133&trs=605221&p=4110&sub_id=web_idem_01&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2F",
    merchant: "klook",
    subId: "web_idem_01",
  });
  assert.equal(
    buildAffiliateOutboundHref({ href: wrappedOnce, merchant: "klook", subId: "web_idem_01" }),
    wrappedOnce,
  );
});
