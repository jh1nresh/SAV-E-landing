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

test("P0 factual drift gate: openapi.json and /api/v1/places/search match live getCatalogStats() with zero stale counts", async () => {
  const stats = engineMod.getCatalogStats();
  const verifiedStr = stats.verified_places.toLocaleString();
  const cityStr = String(stats.cities_covered);
  const spec = JSON.parse(readFileSync(join(repoRoot, "public/openapi.json"), "utf8"));

  assert.ok(
    spec.info.description.includes(`${verifiedStr}+`),
    `openapi.json info.description must cite live verified_places (${verifiedStr}+)`,
  );
  assert.ok(
    spec.paths["/api/v1/places/search"].get.description.includes(`${verifiedStr}+`),
    `openapi.json /api/v1/places/search description must cite live verified_places (${verifiedStr}+)`,
  );
  assert.doesNotMatch(
    JSON.stringify(spec),
    /\b73\s*cities/,
    "openapi.json must never regress to stale 73 cities",
  );

  // Overlong city validation hint must cite live city count, never stale 73 cities
  const badCityRes = await searchRoute.GET(
    new Request(`https://savvy.jeezlabs.io/api/v1/places/search?city=${"x".repeat(70)}`),
  );
  assert.equal(badCityRes.status, 400);
  const badCityBody = await badCityRes.json();
  assert.ok(
    badCityBody.hint.includes(`${cityStr} cities`),
    `search route invalid_city hint must cite live ${cityStr} cities (got: ${badCityBody.hint})`,
  );
  assert.doesNotMatch(badCityBody.hint, /\b73\s*cities/);
});

test("P0 pricing parity gate: ExploreHomeView, AppShowcasePage FAQs, and /about all align on Free (15 places + 10 daily AI) and Pro ($6.99/mo, $39.99/yr)", () => {
  const appShowcaseSrc = readFileSync(join(repoRoot, "app/components/AppShowcasePage.tsx"), "utf8");
  const exploreHomeSrc = readFileSync(join(repoRoot, "app/components/ExploreHomeView.tsx"), "utf8");

  assert.doesNotMatch(
    appShowcaseSrc,
    /AI 連結解析完全免費不鎖牆|AI 链接解析完全免费不锁墙/,
    "AppShowcasePage FAQ must not contradict 10 daily Savvy AI Free-tier quota",
  );
  assert.match(appShowcaseSrc, /每日 10 次 Savvy AI/);
  assert.match(appShowcaseSrc, /10 daily Savvy AI requests/);
  assert.match(appShowcaseSrc, /\$6\.99/);
  assert.match(appShowcaseSrc, /\$39\.99/);

  // Explore Home raw HTML CTA card exposes Free + Pro pricing across locales
  assert.match(exploreHomeSrc, /\$6\.99/);
  assert.match(exploreHomeSrc, /\$39\.99/);
  assert.match(exploreHomeSrc, /10 daily AI/);
  assert.match(exploreHomeSrc, /每日 10 次 AI/);

  // /app visible landing copy must never drift back to stale 73 cities / 5,127 spots / un-metered AI
  const landingClientSrc = readFileSync(join(repoRoot, "app/landing/LandingClient.tsx"), "utf8");
  const landingDataSrc = readFileSync(join(repoRoot, "app/landing/landing-data.ts"), "utf8");
  for (const [label, src] of [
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
  assert.match(landingClientSrc, /\$6\.99/);
  assert.match(landingClientSrc, /\$39\.99/);
  assert.match(landingClientSrc, /10\/day/);
});

test("P0 Organization schema completeness & /about Key Facts + FAQ parity", () => {
  const org = siteContentMod.buildOrganizationNode();
  assert.equal(org["@type"], "Organization");
  assert.equal(org["@id"], "https://savvy.jeezlabs.io/#organization");
  assert.equal(org.email, "support@sav-e.app");
  assert.equal(org.contactPoint["@type"], "ContactPoint");
  assert.equal(org.contactPoint.email, "support@sav-e.app");
  assert.equal(org.contactPoint.url, "https://savvy.jeezlabs.io/support");
  assert.ok(org.sameAs.includes("https://jeezlabs.io"));
  assert.ok(org.sameAs.includes("https://sav-e.app"));

  const layoutSrc = readFileSync(join(repoRoot, "app/layout.tsx"), "utf8");
  assert.match(layoutSrc, /contactPoint:\s*ORG_CONTACT_POINT/);
  assert.match(layoutSrc, /email:\s*SUPPORT_EMAIL/);

  for (const locale of ["en", "zh-Hant", "zh-Hans", "ja", "ko"]) {
    assert.ok(
      siteContentMod.ABOUT_KEY_FACTS_BY_LOCALE[locale].length >= 8,
      `ABOUT_KEY_FACTS_BY_LOCALE[${locale}] must have >= 8 rows`,
    );
    assert.ok(
      siteContentMod.ABOUT_FAQ_BY_LOCALE[locale].length >= 5,
      `ABOUT_FAQ_BY_LOCALE[${locale}] must have >= 5 FAQs`,
    );
  }

  const aboutMd = markdownMod.markdownFor("/about");
  assert.ok(aboutMd && aboutMd.includes("## Key Facts"));
  assert.ok(aboutMd.includes("| Attribute | Verified Detail |"));
  assert.ok(aboutMd.includes("## Frequently Asked Questions"));
  assert.ok(aboutMd.includes("/.well-known/mcp.json"));
  assert.equal(
    aboutMd.includes("support@sav-e.app"),
    false,
    "/about visible copy and /about.md must link to /support instead of exposing raw support email",
  );
  for (const locale of ["en", "zh-Hant", "zh-Hans", "ja", "ko"]) {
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

test("P0 REST API endpoints emit API-Version, RFC RateLimit headers, and OpenAPI Link discovery header", async () => {
  const responses = [
    await searchRoute.GET(new Request("https://savvy.jeezlabs.io/api/v1/places/search?q=ramen&limit=1")),
    await directoryRoute.GET(new Request("https://savvy.jeezlabs.io/api/v1/places/directory?q=coffee&limit=1")),
    await slugRoute.GET(new Request("https://savvy.jeezlabs.io/api/v1/places/nonexistent-slug-check"), {
      params: Promise.resolve({ slug: "nonexistent-slug-check" }),
    }),
    publicContentRoute.GET(new Request("https://savvy.jeezlabs.io/api/public/content?path=/about")),
    mcpRoute.GET(),
  ];

  for (const res of responses) {
    assert.ok(res.headers.get("API-Version"), `missing API-Version on status ${res.status}`);
    assert.ok(res.headers.get("RateLimit-Policy"), `missing RateLimit-Policy on status ${res.status}`);
    assert.ok(res.headers.get("RateLimit"), `missing RateLimit on status ${res.status}`);
    assert.match(
      res.headers.get("Link") ?? "",
      /openapi\.json>;\s*rel="service-desc"/,
      `missing OpenAPI service-desc Link header on status ${res.status}`,
    );
  }
});
