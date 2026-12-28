import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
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

const engineMod = await import("../../lib/clean-review-engine.ts");
const socialMod = await import("../../lib/social-places.ts");
const publicApiMod = await import("../../lib/public-api.ts");
const siteContentMod = await import("../../lib/site-content.ts");
const markdownMod = await import("../../lib/markdown.ts");
const robotsMod = await import("../../app/robots.ts");
const searchRoute = await import("../../app/api/v1/places/search/route.ts");
const slugRoute = await import("../../app/api/v1/places/[slug]/route.ts");
const directoryRoute = await import("../../app/api/v1/places/directory/route.ts");
const publicContentRoute = await import("../../app/api/public/content/route.ts");
const mcpRoute = await import("../../app/api/mcp/route.ts");
const wellKnownMcpRoute = await import("../../app/.well-known/mcp.json/route.ts");
const wellKnownServerCardRoute = await import("../../app/.well-known/mcp/server-card.json/route.ts");

test("Harness Gate A (live factual drift): openapi.json, /app, /about, ExploreHome, and /api/v1/places/search match live catalog stats", async () => {
  publicApiMod.resetPublicApiRateLimiter();
  const stats = engineMod.getCatalogStats();
  const summary = socialMod.getSocialPlaceSummary();
  const verifiedEngineStr = stats.verified_places.toLocaleString();
  const socialPlacesStr = summary.summary.total_places.toLocaleString();
  const cityStr = String(stats.cities_covered);
  const stationStr = String(stats.metro_stations);
  const spec = JSON.parse(readFileSync(join(repoRoot, "public/openapi.json"), "utf8"));

  assert.ok(
    spec.info.description.includes(`${verifiedEngineStr}+`),
    `openapi.json info.description must cite live verified_places (${verifiedEngineStr}+)`,
  );
  assert.ok(
    spec.info.description.includes(socialPlacesStr),
    `openapi.json info.description must cite live social-consensus places (${socialPlacesStr})`,
  );
  assert.ok(
    spec.paths["/api/v1/places/search"].get.description.includes(`${verifiedEngineStr}+`),
    `openapi.json /api/v1/places/search description must cite live verified_places (${verifiedEngineStr}+)`,
  );
  assert.doesNotMatch(
    JSON.stringify(spec),
    /\b73\s*cities/,
    "openapi.json must never regress to stale 73 cities",
  );

  // Overlong city validation hint must cite live city count, never stale 73 cities
  const badCityRes = await searchRoute.GET(
    new Request(`https://savvy.jeezlabs.io/api/v1/places/search?city=${"x".repeat(70)}`, {
      headers: { "x-forwarded-for": "198.51.100.1" },
    }),
  );
  assert.equal(badCityRes.status, 400);
  const badCityBody = await badCityRes.json();
  assert.ok(
    badCityBody.hint.includes(`${cityStr} cities`),
    `search route invalid_city hint must cite live ${cityStr} cities (got: ${badCityBody.hint})`,
  );
  assert.doesNotMatch(badCityBody.hint, /\b73\s*cities/);

  // Live social place count + city count + metro station count must stay synchronized across /app & /about
  const landingClientSrc = readFileSync(join(repoRoot, "app/landing/LandingClient.tsx"), "utf8");
  const landingDataSrc = readFileSync(join(repoRoot, "app/landing/landing-data.ts"), "utf8");
  const exploreHomeSrc = readFileSync(join(repoRoot, "app/components/ExploreHomeView.tsx"), "utf8");
  assert.ok(landingClientSrc.includes(`value: "${cityStr}"`), `LandingClient PROOF_METRICS must cite ${cityStr} cities`);
  assert.ok(landingClientSrc.includes(`value: "${socialPlacesStr}"`), `LandingClient PROOF_METRICS must cite ${socialPlacesStr} spots`);
  assert.ok(landingClientSrc.includes(`value: "${stationStr}"`), `LandingClient PROOF_METRICS must cite ${stationStr} stations`);
  assert.ok(landingDataSrc.includes(`${cityStr} cities · ${socialPlacesStr} spots`), `landing-data.ts must cite ${cityStr} cities · ${socialPlacesStr} spots`);
  assert.ok(exploreHomeSrc.includes(`${socialPlacesStr}+`), `ExploreHomeView metadata must cite ${socialPlacesStr}+ places`);
  for (const locale of ["en", "zh-Hant", "zh-Hans", "ja", "ko"]) {
    const factsBlob = JSON.stringify(siteContentMod.ABOUT_KEY_FACTS_BY_LOCALE[locale]);
    assert.ok(factsBlob.includes(cityStr), `ABOUT_KEY_FACTS_BY_LOCALE[${locale}] must cite ${cityStr} cities`);
    assert.ok(factsBlob.includes(socialPlacesStr), `ABOUT_KEY_FACTS_BY_LOCALE[${locale}] must cite ${socialPlacesStr} places`);
    assert.ok(factsBlob.includes(stationStr), `ABOUT_KEY_FACTS_BY_LOCALE[${locale}] must cite ${stationStr} stations`);
  }
});

test("P0 pricing parity gate: ExploreHomeView, AppShowcasePage FAQs, LandingClient, and /about align on Free (50 places + 10 daily AI) and Pro ($6.99/mo, $39.99/yr)", () => {
  const appShowcaseSrc = readFileSync(join(repoRoot, "app/components/AppShowcasePage.tsx"), "utf8");
  const exploreHomeSrc = readFileSync(join(repoRoot, "app/components/ExploreHomeView.tsx"), "utf8");
  const landingClientSrc = readFileSync(join(repoRoot, "app/landing/LandingClient.tsx"), "utf8");
  const landingDataSrc = readFileSync(join(repoRoot, "app/landing/landing-data.ts"), "utf8");

  for (const [label, src] of [
    ["AppShowcasePage.tsx", appShowcaseSrc],
    ["LandingClient.tsx", landingClientSrc],
    ["landing-data.ts", landingDataSrc],
  ]) {
    assert.doesNotMatch(src, /5,127/, `${label} must not hardcode stale 5,127 places`);
    assert.doesNotMatch(
      src,
      /\b73\s*(?:城|cities|都市|개 도시)|value:\s*"73"/,
      `${label} must not hardcode stale 73 cities`,
    );
    assert.doesNotMatch(src, /不鎖牆|不锁墙/, `${label} must not contradict 10 daily Savvy AI Free-tier quota`);
  }

  for (const source of [appShowcaseSrc, exploreHomeSrc, landingClientSrc]) {
    assert.match(source, /50 (?:confirmed saved |free )?places/);
    assert.doesNotMatch(source, /\b15\s*(?:個|个|處|处|か所|곳|(?:confirmed saved |free )?places)/);
  }
  assert.match(appShowcaseSrc, /每日 10 次 Savvy AI/);
  assert.match(appShowcaseSrc, /10 daily Savvy AI requests/);
  assert.match(appShowcaseSrc, /\$6\.99/);
  assert.match(appShowcaseSrc, /\$39\.99/);
  assert.match(exploreHomeSrc, /\$6\.99/);
  assert.match(exploreHomeSrc, /\$39\.99/);
  assert.match(exploreHomeSrc, /10 daily AI/);
  assert.match(exploreHomeSrc, /每日 10 次 AI/);
  assert.match(landingClientSrc, /\$6\.99/);
  assert.match(landingClientSrc, /\$39\.99/);
  assert.match(landingClientSrc, /10\/day/);
});

test("P0 Organization schema completeness & /about Key Facts + FAQ parity (zero visible raw support email)", () => {
  const org = siteContentMod.buildOrganizationNode();
  assert.equal(org["@type"], "Organization");
  assert.equal(org["@id"], "https://savvy.jeezlabs.io/#organization");
  assert.equal(org.email, "savvy@muse.ai");
  assert.equal(org.contactPoint["@type"], "ContactPoint");
  assert.equal(org.contactPoint.email, "savvy@muse.ai");
  assert.equal(org.contactPoint.url, "https://savvy.jeezlabs.io/support");
  assert.ok(org.sameAs.includes("https://jeezlabs.io"));
  assert.ok(org.sameAs.includes("https://sav-e.app"));

  const layoutSrc = readFileSync(join(repoRoot, "app/layout.tsx"), "utf8");
  assert.match(layoutSrc, /contactPoint:\s*ORG_CONTACT_POINT/);
  assert.match(layoutSrc, /email:\s*SUPPORT_EMAIL/);

  const aboutMd = markdownMod.markdownFor("/about");
  assert.ok(aboutMd && aboutMd.includes("## Key Facts"));
  assert.ok(aboutMd.includes("| Attribute | Verified Detail |"));
  assert.ok(aboutMd.includes("## Frequently Asked Questions"));
  assert.ok(aboutMd.includes("/.well-known/mcp.json"));
  assert.equal(aboutMd.includes("support@sav-e.app"), false);

  for (const locale of ["en", "zh-Hant", "zh-Hans", "ja", "ko"]) {
    assert.ok(siteContentMod.ABOUT_KEY_FACTS_BY_LOCALE[locale].length >= 8);
    assert.ok(siteContentMod.ABOUT_FAQ_BY_LOCALE[locale].length >= 5);
    assert.equal(
      JSON.stringify(siteContentMod.ABOUT_KEY_FACTS_BY_LOCALE[locale]).includes("support@sav-e.app"),
      false,
      `ABOUT_KEY_FACTS_BY_LOCALE[${locale}] must link to /support without exposing raw support email`,
    );
  }
});

test("P0 robots.ts explicitly allows major search and AI retrieval crawlers", () => {
  const requiredBots = [
    "Bingbot",
    "OAI-SearchBot",
    "Claude-SearchBot",
    "Claude-User",
    "PerplexityBot",
    "Meta-ExternalAgent",
    "meta-webindexer",
    "meta-externalfetcher",
  ];
  for (const bot of requiredBots) {
    assert.ok(
      robotsMod.EXPLICIT_AI_CRAWLERS.includes(bot),
      `app/robots.ts EXPLICIT_AI_CRAWLERS must include ${bot}`,
    );
  }
  const robotsConfig = robotsMod.default();
  const wildcard = Array.isArray(robotsConfig.rules)
    ? robotsConfig.rules.find((r) => r.userAgent === "*")
    : robotsConfig.rules;
  assert.equal(wildcard?.allow, "/", "User-agent: * must allow / for unlisted search crawlers");
});

test("P0 standard MCP discovery manifests (/.well-known/mcp.json & /.well-known/mcp/server-card.json) mirror /api/mcp", async () => {
  publicApiMod.resetPublicApiRateLimiter();
  const apiRes = mcpRoute.GET();
  const wkRes = wellKnownMcpRoute.GET();
  const cardRes = wellKnownServerCardRoute.GET();

  const [apiJson, wkJson, cardJson] = await Promise.all([
    apiRes.json(),
    wkRes.json(),
    cardRes.json(),
  ]);

  assert.equal(wkRes.status, 200);
  assert.equal(cardRes.status, 200);
  assert.deepEqual(wkJson, apiJson);
  assert.deepEqual(cardJson, apiJson);
  assert.equal(wkJson.endpoint, "https://savvy.jeezlabs.io/api/mcp");
  assert.equal(wkJson.manifest_url, "https://savvy.jeezlabs.io/.well-known/mcp.json");
  assert.equal(wkJson.server_card_url, "https://savvy.jeezlabs.io/.well-known/mcp/server-card.json");
  assert.equal(wkJson.tools.length, 4);

  const headRes = wellKnownMcpRoute.HEAD();
  assert.equal(headRes.status, 200);
  assert.equal(headRes.headers.get("Access-Control-Allow-Origin"), "*");
});

test("Harness Gate B + Overlord Grief Seeds: rate limiter enforces real per-IP quota, bounds memory, survives hostile headers, and never leaks caller state onto CDN-cached 200 responses", async () => {
  // 1. Unit property test: deterministic clock, quota conservation, rollover, cross-IP isolation
  let clock = 1_700_000_000_000;
  const limiter = publicApiMod.createPublicApiRateLimiter({
    maxPerWindow: 3,
    windowMs: 60_000,
    maxEntries: 8,
    now: () => clock,
  });

  const d1 = limiter.consume("ip-a");
  const d2 = limiter.consume("ip-a");
  const d3 = limiter.consume("ip-a");
  const d4 = limiter.consume("ip-a");
  assert.deepEqual([d1.allowed, d1.remaining], [true, 2]);
  assert.deepEqual([d2.allowed, d2.remaining], [true, 1]);
  assert.deepEqual([d3.allowed, d3.remaining], [true, 0]);
  assert.deepEqual([d4.allowed, d4.remaining], [false, 0]);
  assert.ok(d4.resetSeconds >= 1 && d4.resetSeconds <= 60);

  // Cross-IP isolation: throttled ip-a must never block ip-b
  const other = limiter.consume("ip-b");
  assert.equal(other.allowed, true);
  assert.equal(other.remaining, 2);

  // Clock rollover resets window cleanly
  clock += 60_000;
  const afterReset = limiter.consume("ip-a");
  assert.equal(afterReset.allowed, true);
  assert.equal(afterReset.remaining, 2);

  // 2. Bounded memory grief seed: 5,000 forged IPs must never exceed maxEntries
  for (let i = 0; i < 5_000; i += 1) {
    limiter.consume(`192.0.2.${i}`);
  }
  assert.ok(limiter.size() <= 8, `limiter map exceeded maxEntries bound (got ${limiter.size()})`);

  // 3. Hostile X-Forwarded-For extraction grief seeds
  const hostileSeeds = [
    ["", "unknown"],
    ["   ,  ,  ", "unknown"],
    ["203.0.113.7, 10.0.0.1, 172.16.0.1", "203.0.113.7"],
    ["  [::1]:8080 , 10.0.0.2 ", "[::1]:8080"],
    ["203.0.113.9\r\nX-Injected: evil", "203.0.113.9X-Injected: evil"],
    ["a".repeat(20_000), "a".repeat(64)],
  ];
  for (const [raw, expected] of hostileSeeds) {
    const reqStub = {
      headers: {
        get: (name) => (name.toLowerCase() === "x-forwarded-for" ? raw : null),
      },
    };
    const key = publicApiMod.extractRateLimitClientKey(reqStub);
    assert.equal(key, expected);
    assert.ok(key.length <= 64);
    assert.doesNotMatch(key, /[\r\n\0]/);
  }

  // Anti-bypass regression seed (Codex P2): spoofed cf-connecting-ip must never override x-vercel-forwarded-for
  const spoofReq = new Request("https://savvy.jeezlabs.io/api/public/content?path=/about", {
    headers: {
      "x-vercel-forwarded-for": "198.51.100.55, 10.0.0.1",
      "x-forwarded-for": "203.0.113.99",
      "cf-connecting-ip": "192.0.2.250",
    },
  });
  assert.equal(publicApiMod.extractRateLimitClientKey(spoofReq), "198.51.100.55");
  const cfOnlyReq = new Request("https://savvy.jeezlabs.io/api/public/content?path=/about", {
    headers: {
      "x-forwarded-for": "203.0.113.99",
      "cf-connecting-ip": "192.0.2.251",
    },
  });
  assert.equal(publicApiMod.extractRateLimitClientKey(cfOnlyReq), "203.0.113.99");

  // 4. CDN honesty invariant across live route handlers
  publicApiMod.resetPublicApiRateLimiter();
  const cachedResponses = [
    await searchRoute.GET(new Request("https://savvy.jeezlabs.io/api/v1/places/search?q=ramen&limit=1", {
      headers: { "x-forwarded-for": "198.51.100.10" },
    })),
    await directoryRoute.GET(new Request("https://savvy.jeezlabs.io/api/v1/places/directory?q=coffee&limit=1", {
      headers: { "x-forwarded-for": "198.51.100.11" },
    })),
    mcpRoute.GET(new Request("https://savvy.jeezlabs.io/api/mcp", {
      headers: { "x-forwarded-for": "198.51.100.12" },
    })),
  ];
  for (const res of cachedResponses) {
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("API-Version"), publicApiMod.PUBLIC_API_VERSION);
    assert.equal(res.headers.get("RateLimit-Policy"), publicApiMod.PUBLIC_API_RATE_LIMIT_POLICY);
    assert.equal(
      res.headers.get("RateLimit"),
      null,
      "CDN-cached (public, s-maxage=300) 200 response must NOT carry caller-specific mutable RateLimit header",
    );
    assert.match(res.headers.get("Link") ?? "", /openapi\.json>;\s*rel="service-desc"/);
  }

  // 5. Uncached (no-store) endpoints emit real decrementing RateLimit counters & enforce HTTP 429 on burst
  publicApiMod.resetPublicApiRateLimiter();
  const burstIp = "198.51.100.77";
  let prevRemaining = publicApiMod.PUBLIC_API_RATE_LIMIT_MAX;
  for (let i = 1; i <= publicApiMod.PUBLIC_API_RATE_LIMIT_MAX; i += 1) {
    const res = publicContentRoute.GET(
      new Request("https://savvy.jeezlabs.io/api/public/content?path=/about", {
        headers: { "x-forwarded-for": burstIp },
      }),
    );
    assert.equal(res.status, 200, `request #${i} should succeed`);
    const rl = res.headers.get("RateLimit") ?? "";
    const match = rl.match(/^limit=(\d+), remaining=(\d+), reset=(\d+)$/);
    assert.ok(match, `expected valid RateLimit header, got ${rl}`);
    const rem = Number(match[2]);
    assert.equal(rem, prevRemaining - 1, `remaining must decrement strictly on call #${i}`);
    prevRemaining = rem;
  }
  assert.equal(prevRemaining, 0);

  // Request #121 from burstIp MUST return 429 with Retry-After + application/problem+json + no-store
  const throttled = await searchRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/v1/places/search?q=ramen&limit=1", {
      headers: { "x-forwarded-for": burstIp },
    }),
  );
  assert.equal(throttled.status, 429);
  assert.match(throttled.headers.get("Content-Type") ?? "", /application\/problem\+json/i);
  assert.equal(throttled.headers.get("Cache-Control"), "no-store");
  assert.ok(Number(throttled.headers.get("Retry-After")) >= 1);
  assert.match(throttled.headers.get("RateLimit") ?? "", /^limit=120, remaining=0, reset=\d+$/);
  const problem = await throttled.json();
  assert.equal(problem.code, "rate_limit_exceeded");
  assert.equal(problem.status, 429);

  // Clean up limiter state for downstream tests
  publicApiMod.resetPublicApiRateLimiter();

  // Verify [slug] 404 still emits policy + OpenAPI discovery headers
  const missingSlug = await slugRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/v1/places/nonexistent-slug-check", {
      headers: { "x-forwarded-for": "198.51.100.88" },
    }),
    { params: Promise.resolve({ slug: "nonexistent-slug-check" }) },
  );
  assert.equal(missingSlug.status, 404);
  assert.equal(missingSlug.headers.get("API-Version"), publicApiMod.PUBLIC_API_VERSION);
  assert.equal(missingSlug.headers.get("RateLimit-Policy"), publicApiMod.PUBLIC_API_RATE_LIMIT_POLICY);
});
