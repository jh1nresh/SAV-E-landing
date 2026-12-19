import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ORIGIN = "https://savvy.jeezlabs.io";
globalThis.__dirname = repoRoot;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
    }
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

const { NextRequest } = await import("next/server");
const {
  TRAVELPAYOUTS_MARKER,
  TRAVELPAYOUTS_TRS,
  TRIPCOM_ALLIANCE_ID,
  TRIPCOM_SID,
  resolveAffiliateParagraphLink,
} = await import("../../lib/affiliates-core.mjs");
const { auditTravelContentJson } = await import("../../scripts/check-seo-affiliate-guards.mjs");
const proxyMod = await import("../../proxy.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const nextConfigMod = await import("../../next.config.ts");
const postsContentMod = await import("../../app/zh-tw/posts/content.ts");
const placeSeoMod = await import("../../lib/place-seo.mjs");
const socialPlacesMod = await import("../../lib/social-places.ts");

function makeReq(path, { method = "GET", accept = "*/*" } = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method,
    headers: accept ? { Accept: accept } : {},
  });
}

test("Seed 1 & 2: resolveAffiliateParagraphLink heals double-encoded tp.media u= URLs and resists hostname-in-query spoofing", () => {
  const doubleEncodedTarget = encodeURIComponent(
    "https://www.klook.com/zh-TW/activity/3328-leofoo/?coupon=SAVVY&ref=trip.com#tickets",
  );
  const doubleEncodedTp =
    `https://tp.media/r?marker=${TRAVELPAYOUTS_MARKER}&trs=${TRAVELPAYOUTS_TRS}&p=4110&sub_id=threads_leofoo&u=${encodeURIComponent(doubleEncodedTarget)}`;

  const resolved = resolveAffiliateParagraphLink(doubleEncodedTp, {
    slug: "taiwan-theme-parks",
    index: 3,
    locale: "en",
  });
  assert.ok(resolved);
  assert.equal(resolved.merchant, "klook", "must classify by parsed target host, not query substring trip.com");
  assert.equal(resolved.subId, "web_taiwan-theme-parks_p3");

  const parsed = new URL(resolved.href);
  const decodedInner = parsed.searchParams.get("u") ?? "";
  assert.ok(
    decodedInner.startsWith("https://www.klook.com/en-US/activity/3328-leofoo/"),
    `double-encoded u= must be unwrapped & localized, got: ${decodedInner}`,
  );
  assert.ok(decodedInner.includes("coupon=SAVVY"), "existing query params must survive wrapping");
  assert.ok(decodedInner.endsWith("#tickets"), "hash fragment must survive wrapping");
  assert.equal(decodedInner.includes("%3A%2F%2F"), false, "u= must not remain double-encoded");

  // Idempotency property: running resolveAffiliateParagraphLink twice yields identical output
  const secondPass = resolveAffiliateParagraphLink(resolved.href, {
    slug: "taiwan-theme-parks",
    index: 3,
    locale: "en",
  });
  assert.deepEqual(secondPass, resolved, "resolveAffiliateParagraphLink must be strictly idempotent");
});

test("Seed 3: resolveAffiliateParagraphLink recognizes all Travelpayouts *.tpx.lu shorteners", () => {
  const cases = [
    ["https://klook.tpx.lu/jyRTO0sf", "klook"],
    ["https://trip.tpx.lu/abc123", "tripcom"],
    ["https://kkday.tpx.lu/xyz789", "kkday"],
    ["https://airalo.tpx.lu/esim42", "airalo"],
  ];
  for (const [href, expectedMerchant] of cases) {
    const resolved = resolveAffiliateParagraphLink(href, { slug: "test-guide", index: 1 });
    assert.ok(resolved, `expected ${href} to resolve as affiliate`);
    assert.equal(resolved.isAffiliate, true);
    assert.equal(resolved.merchant, expectedMerchant);
  }
});

test("Seed 4: resolveAffiliateParagraphLink strips case-insensitive duplicate attribution params and preserves hash + existing query params", () => {
  const dirtyTrip =
    "https://tw.trip.com/hotels/list?city=619&checkin=2026-12-31&allianceid=999&sid=888&TRIP_SUB1=threads_old#rates";
  const resolvedTrip = resolveAffiliateParagraphLink(dirtyTrip, {
    slug: "kaohsiung-mundo-pixar",
    index: 2,
    locale: "en",
  });
  assert.ok(resolvedTrip);
  assert.equal(resolvedTrip.merchant, "tripcom");
  assert.equal(resolvedTrip.subId, "web_kaohsiung-mundo-pixar_p2");
  const tripUrl = new URL(resolvedTrip.href);
  assert.equal(tripUrl.hostname, "www.trip.com");
  assert.equal(tripUrl.hash, "#rates");
  assert.equal(tripUrl.searchParams.get("city"), "619");
  assert.equal(tripUrl.searchParams.get("checkin"), "2026-12-31");
  const lowerKeys = [...tripUrl.searchParams.keys()].map((k) => k.toLowerCase());
  assert.equal(lowerKeys.filter((k) => k === "allianceid").length, 1, "must not duplicate allianceid");
  assert.equal(lowerKeys.filter((k) => k === "sid").length, 1, "must not duplicate sid");
  assert.equal(lowerKeys.filter((k) => k === "trip_sub1").length, 1, "must not duplicate trip_sub1");
  assert.equal(tripUrl.searchParams.get("Allianceid"), TRIPCOM_ALLIANCE_ID);
  assert.equal(tripUrl.searchParams.get("SID"), TRIPCOM_SID);
  assert.equal(tripUrl.searchParams.get("trip_sub1"), "web_kaohsiung-mundo-pixar_p2");

  const dirtyTp =
    "https://tp.media/r?marker=810133&trs=605221&p=9074&SUB_ID=threads_upper&u=https%3A%2F%2Fwww.kkday.com%2Fzh-tw%2Fproduct%2F12345%3Fref%3Dx%23pkg";
  const resolvedTp = resolveAffiliateParagraphLink(dirtyTp, {
    slug: "taiwan-theme-parks",
    index: 4,
    locale: "zh-Hant",
  });
  assert.ok(resolvedTp);
  assert.equal(resolvedTp.merchant, "kkday");
  assert.equal(resolvedTp.subId, "web_taiwan-theme-parks_p4");
  const tpUrl = new URL(resolvedTp.href);
  const tpLowerKeys = [...tpUrl.searchParams.keys()].map((k) => k.toLowerCase());
  assert.equal(tpLowerKeys.filter((k) => k === "sub_id").length, 1, "must not duplicate SUB_ID/sub_id");
  assert.equal(tpUrl.searchParams.get("sub_id"), "web_taiwan-theme-parks_p4");
  assert.equal(tpUrl.searchParams.get("u"), "https://www.kkday.com/zh-tw/product/12345?ref=x#pkg");
});

test("Seed 5: TravelGuideViews.tsx safely guards non-URL ticketHref and filters redirected duplicate travel slug from index/related", () => {
  const src = readFileSync(join(repoRoot, "app/components/TravelGuideViews.tsx"), "utf8");
  assert.equal(
    src.includes("new URL(place.ticketHref)"),
    false,
    "TravelGuideViews must not call unguarded new URL(place.ticketHref) during SSR",
  );
  assert.match(src, /DUPLICATE_TRAVEL_CANONICAL_REDIRECTS/);
});

test("Seed 6: proxy.ts returns 301 for explicit .md mirrors of canonical redirected station posts and duplicate travel guide", () => {
  const stationMdRes = proxyMod.proxy(makeReq("/zh-tw/posts/taipei-shuanglian-food-guide.md"));
  assert.equal(stationMdRes.status, 301, `expected 301 for redirected station post .md, got ${stationMdRes.status}`);
  assert.equal(stationMdRes.headers.get("location"), `${ORIGIN}/metro/shuanglian.md`);

  const dupTravelMdRes = proxyMod.proxy(makeReq("/zh-tw/travel/taipei-mrt-zhongxiao-xinsheng.md"));
  assert.equal(dupTravelMdRes.status, 301, `expected 301 for duplicate travel guide .md, got ${dupTravelMdRes.status}`);
  assert.equal(dupTravelMdRes.headers.get("location"), `${ORIGIN}/zh-tw/travel/taipei-zhongxiao-xinsheng-food.md`);

  // Protected thematic post .md still serves 200 with noindex + canonical Link header
  const livePostMdRes = proxyMod.proxy(makeReq("/zh-tw/posts/taipei-lamb-hot-pot-top-6.md"));
  assert.equal(livePostMdRes.status, 200);
  assert.equal(livePostMdRes.headers.get("x-robots-tag"), "noindex, follow");
  assert.ok(
    (livePostMdRes.headers.get("link") ?? "").includes(
      `<${ORIGIN}/zh-tw/posts/taipei-lamb-hot-pot-top-6>; rel="canonical"`,
    ),
  );
});

test("Seed 7: check-seo-affiliate-guards catches uppercase & multi-valued threads_ sub-IDs", () => {
  const hostileDoc = {
    sections: [
      {
        paragraphs: [
          {
            links: [
              {
                label: "Upper SUB_ID",
                href: "https://tp.media/r?marker=810133&trs=605221&p=4110&SUB_ID=threads_upper&u=https%3A%2F%2Fwww.klook.com%2F",
              },
              {
                label: "Multi sub_id",
                href: "https://tp.media/r?marker=810133&trs=605221&p=4110&sub_id=web_ok&sub_id=threads_sneaky&u=https%3A%2F%2Fwww.klook.com%2F",
              },
            ],
          },
        ],
      },
    ],
  };
  const errors = auditTravelContentJson(hostileDoc, "hostile.json");
  assert.equal(errors.length, 2, `expected 2 violations for uppercase & multi-valued threads_ sub-IDs, got ${errors.length}: ${errors.join("; ")}`);
});

test("Seed 8: Single-source-of-truth redirect/sitemap parity & adversarial /place/* slug rejection", async () => {
  const redirects = await nextConfigMod.default.redirects();
  const sitemapSet = new Set(sitemapMod.default().map((e) => new URL(e.url).pathname));

  assert.equal(sitemapMod.EXCLUDED_STATION_MIRROR_POST_SLUGS.size, 25);
  assert.deepEqual(
    [...sitemapMod.EXCLUDED_STATION_MIRROR_POST_SLUGS].sort(),
    Object.keys(postsContentMod.STATION_POST_REDIRECTS).sort(),
  );

  for (const [slug, dest] of Object.entries(postsContentMod.STATION_POST_REDIRECTS)) {
    assert.equal(sitemapSet.has(`/zh-tw/posts/${slug}`), false);
    assert.ok(sitemapSet.has(dest), `redirect destination ${dest} must be in sitemap`);
    assert.ok(redirects.some((r) => r.source === `/zh-tw/posts/${slug}` && r.destination === dest && r.statusCode === 301));
  }

  // Adversarial malformed /place/* slugs never resolve or crash
  const hostileSlugs = [
    "",
    " ",
    "../etc/passwd",
    "svp_taipei_poi_fa2448b6?lang=en",
    "svp_taipei_poi_fa2448b6#frag",
    "<script>alert(1)</script>",
    "__proto__",
    "constructor",
    "toString",
    "a".repeat(200),
    "svp_does_not_exist_999999",
  ];
  for (const bad of hostileSlugs) {
    assert.equal(socialPlacesMod.getVerifiedSocialPlaceBySlug(bad), null, `hostile slug ${bad} must return null`);
    const mdRes = proxyMod.proxy(makeReq(`/place/${encodeURIComponent(bad)}.md`));
    assert.equal(mdRes.status, 404, `hostile /place/${bad}.md must return 404`);
  }

  // Thin 1-creator non-whitelisted place resolves cleanly but is strictly non-indexable
  const indexableIds = new Set(socialPlacesMod.getIndexableVerifiedSocialPlaces().map((p) => p.savvy_place_id));
  const thinPlace = socialPlacesMod.getVerifiedEligibleSocialPlaces().find((p) => !indexableIds.has(p.savvy_place_id));
  assert.ok(thinPlace);
  assert.equal(placeSeoMod.isVerifiedPlaceEligible(thinPlace), true);
  assert.equal(placeSeoMod.isVerifiedPlaceIndexable(thinPlace), false);
});

test("Seed 9: proxy.ts canonicalizes /?lang= and /app?lang= to localized SSR routes, resists grief inputs, preserves UTMs, and is idempotent", () => {
  const cases = [
    ["/?lang=en", "/en"],
    ["/?lang=EN-US&utm_source=x&utm_campaign=launch_d1", "/en?utm_source=x&utm_campaign=launch_d1"],
    ["/?lang=%20en%20&city=tokyo", "/en?city=tokyo"],
    ["/?lang=en&lang=ja&ref=dup", "/en?ref=dup"],
    ["/?lang=zh-Hans&ref=hero", "/zh-cn?ref=hero"],
    ["/?lang=zh_CN", "/zh-cn"],
    ["/?lang=ja", "/ja"],
    ["/?lang=ja_JP", "/ja"],
    ["/?lang=ko&utm_medium=social", "/ko?utm_medium=social"],
    ["/app?lang=en", "/en/app"],
    ["/app?lang=en-US&utm_source=appstore", "/en/app?utm_source=appstore"],
    ["/app?lang=zh-Hans", "/zh-cn/app"],
    ["/app?lang=ja", "/ja/app"],
    ["/app?lang=ko_KR", "/ko/app"],
  ];

  for (const [input, expectedPathAndQuery] of cases) {
    for (const method of ["GET", "HEAD"]) {
      const res = proxyMod.proxy(makeReq(input, { method, accept: "text/html" }));
      assert.equal(res.status, 301, `${method} ${input} must 301 redirect`);
      const location = res.headers.get("location");
      assert.equal(location, `${ORIGIN}${expectedPathAndQuery}`, `${method} ${input} location mismatch`);
      assert.equal(new URL(location).origin, ORIGIN, `${method} ${input} must never redirect off-origin`);
      assert.equal(res.headers.get("vary"), "Accept", `${method} ${input} redirect must carry Vary: Accept`);
    }

    // Idempotency invariant: following the redirect target must never redirect again.
    const follow = proxyMod.proxy(makeReq(expectedPathAndQuery, { accept: "text/html" }));
    assert.equal(follow.status, 200, `redirect target ${expectedPathAndQuery} must not redirect again`);
  }

  // Non-redirect & adversarial grief invariants:
  // default zh-Hant, prototype keys, open-redirect payloads, legacy city=taipei|shanghai, and non-HTML negotiation.
  for (const unchanged of [
    "/",
    "/app",
    "/?lang=zh-Hant",
    "/?lang=zh-TW",
    "/?lang=fr",
    "/?lang=",
    "/?lang=__proto__",
    "/?lang=constructor",
    "/?lang=toString",
    "/?lang=//evil.com",
    "/?lang=en/../../evil",
    `/?lang=${"e".repeat(4096)}`,
    "/?lang=en%00",
    "/?lang=en%E2%80%8B",
    "/app?lang=zh-Hant",
    "/app?lang=invalid",
    "/?city=taipei&lang=en",
    "/?city=shanghai&lang=ja",
    "/explore?lang=en",
  ]) {
    const res = proxyMod.proxy(makeReq(unchanged, { accept: "text/html" }));
    assert.equal(res.status, 200, `${unchanged} must not be redirected by locale query guard`);
  }

  // Content negotiation and HTTP verb boundaries remain intact on /?lang=en.
  assert.equal(proxyMod.proxy(makeReq("/?lang=en", { accept: "text/markdown" })).status, 200);
  assert.equal(proxyMod.proxy(makeReq("/?lang=en", { accept: "application/json" })).status, 406);
  assert.equal(proxyMod.proxy(makeReq("/?lang=en", { method: "POST", accept: "text/html" })).status, 200);
});
