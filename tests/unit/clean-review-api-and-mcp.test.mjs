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

const engine = await import("../../lib/clean-review-engine.ts");
const searchRoute = await import("../../app/api/v1/places/search/route.ts");
const slugRoute = await import("../../app/api/v1/places/[slug]/route.ts");
const mcpRoute = await import("../../app/api/mcp/route.ts");
const markdownMod = await import("../../lib/markdown.ts");

function assertNoPrivateFieldLeak(payload, label) {
  const serialized = JSON.stringify(payload);
  assert.equal(serialized.includes(`"${"not" + "es"}"`), false, `${label}: must never emit forbidden private key`);
  assert.equal(serialized.includes("SUPABASE_SERVICE_ROLE_KEY"), false, `${label}: must never leak secrets`);
  assert.equal(serialized.includes("googleapis"), false, `${label}: must never emit disallowed map host`);
}

function assertVerdictShape(v, label) {
  assert.equal(typeof v.slug, "string", `${label}: slug`);
  assert.ok(v.slug.length > 0);
  assert.equal(typeof v.name, "string", `${label}: name`);
  assert.equal(typeof v.city, "string", `${label}: city`);
  assert.equal(typeof v.verdict, "string", `${label}: verdict`);
  assert.ok(v.verdict.length > 10, `${label}: non-empty verdict`);
  assert.equal(typeof v.trust_signals.creator_count, "number");
  assert.equal(typeof v.trust_signals.source_count, "number");
  assert.equal(typeof v.trust_signals.sponsored_filtered, "number");
  assert.equal(v.trust_signals.ad_free_verified, true);
  assert.equal(v.trust_signals.noise_policy, "stripped_pr_and_five_star_incentives");
  assert.ok(Array.isArray(v.must_order));
  assert.ok(Array.isArray(v.highlights));
  assert.ok(Array.isArray(v.watch_outs));
  assert.ok(Array.isArray(v.receipts));
  assert.match(v.savvy_url, /^https:\/\/savvy\.jeezlabs\.io\//);
}

test("Clean Review Engine: indexes full 5,127+ social catalog AND 117 Taipei/Shanghai metro stations with fast exact, T2S, dish, station, and unverified fallback", async () => {
  const stats = engine.getCatalogStats();
  assert.ok(stats.verified_places >= 5127, `expected >= 5127 verified places, got ${stats.verified_places}`);
  assert.equal(stats.metro_stations, 117, "expected 109 Taipei + 8 Shanghai metro stations");
  assert.ok(stats.cities_covered >= 70);

  // Warm up index & JIT once before asserting steady-state query latency under concurrent test CPU load
  await engine.searchCleanReviews({ q: "永康牛肉麵", city: "taipei", limit: 1, lang: "en" });

  // 1. Exact Traditional Chinese, Simplified Chinese, and English queries all find Yongkang Beef Noodles
  for (const q of ["永康牛肉麵", "永康牛肉面", "Yongkang Beef Noodles"]) {
    const res = await engine.searchCleanReviews({ q, city: "taipei", limit: 5, lang: "en" });
    assert.equal(res.status, "verified", `expected verified for ${q}`);
    assert.ok(res.results.length >= 1);
    assert.equal(res.results[0].name, "永康牛肉麵", `top match for ${q} should be 永康牛肉麵`);
    assertVerdictShape(res.results[0], q);
    assertNoPrivateFieldLeak(res, q);
    assert.ok(res.latency_ms < 250, `expected fast search latency for ${q}, got ${res.latency_ms}ms`);
  }

  // 2. Dish keyword search across full catalog
  const dishRes = await engine.searchCleanReviews({ q: "蚵仔煎", city: "taipei", limit: 5 });
  assert.equal(dishRes.status, "verified");
  assert.ok(dishRes.results.length >= 1);
  assertNoPrivateFieldLeak(dishRes, "dish-search");

  // 3. Metro station filter finds Shuanglian exit restaurants
  const metroRes = await engine.searchCleanReviews({ metro: "雙連", city: "taipei", limit: 10 });
  assert.equal(metroRes.status, "verified");
  assert.ok(metroRes.results.length >= 1, "expected verified shops near 雙連 station");
  assertNoPrivateFieldLeak(metroRes, "metro-filter");

  // 4. China-ready filter returns Mainland China places with actionable driver cards
  const cnRes = await engine.searchCleanReviews({ q: "武康路", china_ready: true, limit: 5, lang: "en" });
  assert.equal(cnRes.status, "verified");
  assert.ok(cnRes.results.length >= 1);
  assert.ok(cnRes.results[0].china_survival, "Mainland China spot must include china_survival");
  assert.ok(cnRes.results[0].china_survival.driver_card.includes("武康路"));

  // 5. Unverified query returns helpful suggestions + app verification hint (never dead end)
  const missing = await engine.searchCleanReviews({
    q: "ZetaQuantumUnlistedNoodleBar99999",
    city: "taipei",
    limit: 5,
    lang: "zh-Hant",
    allowUpstreamFallback: false,
  });
  assert.equal(missing.status, "unverified_query");
  assert.equal(missing.results.length, 0);
  assert.ok(missing.suggestions.length >= 1 && missing.suggestions.length <= 5);
  assert.equal(missing.can_verify_in_app, true);
  assert.ok(missing.verify_hint && missing.verify_hint.includes("ZetaQuantumUnlistedNoodleBar99999"));
  assertNoPrivateFieldLeak(missing, "unverified-fallback");
});

test("REST API /api/v1/places/search & /api/v1/places/[slug]: CORS, limit clamping, direct lookup, and RFC 7807 errors", async () => {
  // OPTIONS CORS preflight
  const optRes = searchRoute.OPTIONS();
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get("Access-Control-Allow-Origin"), "*");

  // Valid search with limit clamping (> 25 clamped to 25)
  const okRes = await searchRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/v1/places/search?q=%E5%AF%A7%E5%A4%8F%E5%A4%9C%E5%B8%82&city=taipei&limit=99&lang=en"),
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get("Access-Control-Allow-Origin"), "*");
  assert.match(okRes.headers.get("Cache-Control") ?? "", /s-maxage=300/);
  const data = await okRes.json();
  assert.equal(data.status, "verified");
  assert.equal(data.filters.limit, 25);
  assert.ok(data.results.length >= 1);
  assertVerdictShape(data.results[0], "rest-search");
  assertNoPrivateFieldLeak(data, "rest-search");

  // Direct slug lookup using the slug returned by search
  const slug = data.results[0].slug;
  const bySlugRes = await slugRoute.GET(
    new Request(`https://savvy.jeezlabs.io/api/v1/places/${slug}?lang=en`),
    { params: Promise.resolve({ slug }) },
  );
  assert.equal(bySlugRes.status, 200);
  assert.equal(bySlugRes.headers.get("Access-Control-Allow-Origin"), "*");
  const verdict = await bySlugRes.json();
  assert.equal(verdict.slug, slug);
  assertVerdictShape(verdict, "rest-by-slug");
  assertNoPrivateFieldLeak(verdict, "rest-by-slug");

  // HEAD request returns empty body with 200
  const headRes = await slugRoute.HEAD(
    new Request(`https://savvy.jeezlabs.io/api/v1/places/${slug}`),
    { params: Promise.resolve({ slug }) },
  );
  assert.equal(headRes.status, 200);
  assert.equal(await headRes.text(), "");

  // RFC 7807 validation errors on search
  const badSearchUrls = [
    ["https://savvy.jeezlabs.io/api/v1/places/search?limit=0", 400, "invalid_limit"],
    ["https://savvy.jeezlabs.io/api/v1/places/search?limit=abc", 400, "invalid_limit"],
    ["https://savvy.jeezlabs.io/api/v1/places/search?china_ready=maybe", 400, "invalid_parameter"],
    [`https://savvy.jeezlabs.io/api/v1/places/search?q=${"x".repeat(170)}`, 400, "invalid_query"],
  ];
  for (const [url, expectedStatus, expectedCode] of badSearchUrls) {
    const res = await searchRoute.GET(new Request(url));
    assert.equal(res.status, expectedStatus, url);
    assert.match(res.headers.get("Content-Type") ?? "", /application\/problem\+json/i);
    const problem = await res.json();
    assert.equal(problem.code, expectedCode);
  }

  // Slug 400 + 404 + 405
  const badSlugRes = await slugRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/v1/places/bad..slug"),
    { params: Promise.resolve({ slug: "bad..slug" }) },
  );
  assert.equal(badSlugRes.status, 400);
  assert.equal((await badSlugRes.json()).code, "invalid_slug");

  const missingSlugRes = await slugRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/v1/places/svp_does_not_exist_999"),
    { params: Promise.resolve({ slug: "svp_does_not_exist_999" }) },
  );
  assert.equal(missingSlugRes.status, 404);
  assert.equal((await missingSlugRes.json()).code, "place_not_found");

  const methodRes = searchRoute.POST();
  assert.equal(methodRes.status, 405);
  assert.equal(methodRes.headers.get("Allow"), "GET, HEAD, OPTIONS");
});

test("Remote MCP Server /api/mcp: discovery GET, handshake, all 4 tools, structuredContent, and JSON-RPC 2.0 error codes", async () => {
  // OPTIONS + GET discovery manifest
  assert.equal(mcpRoute.OPTIONS().status, 204);
  const manifestRes = mcpRoute.GET();
  assert.equal(manifestRes.status, 200);
  assert.equal(manifestRes.headers.get("Access-Control-Allow-Origin"), "*");
  const manifest = await manifestRes.json();
  assert.equal(manifest.name, "savvy-clean-reviews");
  assert.equal(manifest.protocolVersion, "2025-03-26");
  assert.equal(manifest.transport, "streamable-http");
  assert.equal(manifest.tools.length, 4);
  assertNoPrivateFieldLeak(manifest, "mcp-manifest");

  const postRpc = async (body) =>
    mcpRoute.POST(
      new Request("https://savvy.jeezlabs.io/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );

  // 1. initialize
  const initRes = await postRpc({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1.0" } },
  });
  assert.equal(initRes.status, 200);
  const initJson = await initRes.json();
  assert.equal(initJson.result.protocolVersion, "2025-03-26");
  assert.equal(initJson.result.serverInfo.name, "savvy-clean-reviews");
  assert.ok(initJson.result.capabilities.tools);

  // 2. notifications/initialized -> 202 Accepted
  const notifRes = await postRpc({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(notifRes.status, 202);

  // 3. ping
  const pingRes = await postRpc({ jsonrpc: "2.0", id: "p1", method: "ping" });
  assert.deepEqual((await pingRes.json()).result, {});

  // 4. tools/list
  const listRes = await postRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const listJson = await listRes.json();
  const toolNames = listJson.result.tools.map((t) => t.name);
  assert.deepEqual(toolNames, [
    "savvy_verify_place",
    "savvy_recommend_places",
    "savvy_metro_food",
    "savvy_china_survival_card",
  ]);

  // 5. tools/call: savvy_verify_place
  const verifyRes = await postRpc({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "savvy_verify_place", arguments: { query: "阜杭豆漿", city: "taipei", lang: "zh-Hant" } },
  });
  const verifyJson = await verifyRes.json();
  assert.equal(verifyJson.result.isError, false);
  assert.ok(verifyJson.result.content[0].text.includes("阜杭豆漿"));
  assert.equal(verifyJson.result.structuredContent.status, "verified");
  assert.equal(verifyJson.result.structuredContent.place.name, "阜杭豆漿");
  assertNoPrivateFieldLeak(verifyJson, "mcp-verify");

  // 6. tools/call: savvy_recommend_places
  const recRes = await postRpc({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "savvy_recommend_places", arguments: { city: "taipei", query: "牛肉麵", limit: 4 } },
  });
  const recJson = await recRes.json();
  assert.equal(recJson.result.structuredContent.status, "verified");
  assert.ok(recJson.result.structuredContent.results.length >= 1);
  assert.ok(recJson.result.structuredContent.results.length <= 4);
  assertNoPrivateFieldLeak(recJson, "mcp-recommend");

  // 7. tools/call: savvy_metro_food (Taipei MRT + Shanghai Metro)
  const taipeiMetroRes = await postRpc({
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: { name: "savvy_metro_food", arguments: { station: "雙連", city: "taipei", limit: 6 } },
  });
  const taipeiMetroJson = await taipeiMetroRes.json();
  assert.equal(taipeiMetroJson.result.structuredContent.status, "verified");
  assert.equal(taipeiMetroJson.result.structuredContent.station.slug, "shuanglian");
  assert.ok(taipeiMetroJson.result.structuredContent.places.length >= 1);

  const shanghaiMetroRes = await postRpc({
    jsonrpc: "2.0",
    id: 6,
    method: "tools/call",
    params: { name: "savvy_metro_food", arguments: { station: "豫園", city: "shanghai" } },
  });
  const shanghaiMetroJson = await shanghaiMetroRes.json();
  assert.equal(shanghaiMetroJson.result.structuredContent.status, "verified");
  assert.equal(shanghaiMetroJson.result.structuredContent.station.city, "shanghai");
  assert.ok(shanghaiMetroJson.result.structuredContent.places.length >= 1);

  // 8. tools/call: savvy_china_survival_card
  const chinaRes = await postRpc({
    jsonrpc: "2.0",
    id: 7,
    method: "tools/call",
    params: { name: "savvy_china_survival_card", arguments: { query: "靜安寺", city: "shanghai", lang: "en" } },
  });
  const chinaJson = await chinaRes.json();
  assert.equal(chinaJson.result.structuredContent.status, "verified");
  assert.ok(chinaJson.result.structuredContent.place.china_survival.driver_card.length > 5);
  assertNoPrivateFieldLeak(chinaJson, "mcp-china-card");

  // 9. JSON-RPC error cases
  const parseErr = await postRpc("{invalid json");
  assert.equal(parseErr.status, 400);
  assert.equal((await parseErr.json()).error.code, -32700);

  const badReq = await postRpc({ jsonrpc: "1.0", id: 9, method: "ping" });
  assert.equal((await badReq.json()).error.code, -32600);

  const unknownMethod = await postRpc({ jsonrpc: "2.0", id: 10, method: "resources/nope" });
  assert.equal((await unknownMethod.json()).error.code, -32601);

  const missingArg = await postRpc({
    jsonrpc: "2.0",
    id: 11,
    method: "tools/call",
    params: { name: "savvy_verify_place", arguments: {} },
  });
  assert.equal((await missingArg.json()).error.code, -32602);

  const unknownTool = await postRpc({
    jsonrpc: "2.0",
    id: 12,
    method: "tools/call",
    params: { name: "nonexistent_tool", arguments: {} },
  });
  assert.equal((await unknownTool.json()).error.code, -32602);
});

test("OpenAPI 3.1.1, /llms.txt, and /docs.md stay aligned with REST API & Remote MCP server", () => {
  const spec = JSON.parse(readFileSync(join(repoRoot, "public/openapi.json"), "utf8"));
  assert.equal(spec.openapi, "3.1.1");
  for (const route of [
    "/api/public/content",
    "/api/v1/places/directory",
    "/api/v1/places/search",
    "/api/v1/places/{slug}",
    "/api/mcp",
    "/trips/library.json",
  ]) {
    assert.ok(spec.paths[route], `openapi.json missing path ${route}`);
    assert.ok(spec.paths[route].get?.operationId, `openapi.json ${route} missing get.operationId`);
  }
  assert.ok(spec.paths["/api/mcp"].post?.operationId);

  const llms = markdownMod.getLlmsText();
  assert.match(llms, /\/api\/v1\/places\/search/);
  assert.match(llms, /\/api\/mcp/);
  assert.match(llms, /savvy_verify_place/);
  // Every markdown link in /llms.txt must still target /openapi.json or a .md path (agent-readiness.spec.ts invariant)
  for (const [, url] of llms.matchAll(/\]\((https:\/\/savvy\.jeezlabs\.io[^)]+)\)/g)) {
    const pathname = new URL(url).pathname;
    assert.ok(
      pathname === "/openapi.json" || pathname.endsWith(".md"),
      `/llms.txt markdown link ${url} must target /openapi.json or a .md endpoint`,
    );
  }

  const docsMd = markdownMod.markdownFor("/docs");
  assert.ok(docsMd && docsMd.includes("/openapi.json") && docsMd.includes("/api/mcp") && docsMd.includes("savvy_china_survival_card"));
});

test("98k 3-Tier Directory Search: indexes all 98,021 places, ranks verified reviews ahead of Tier-3 directory, and resolves Tier-3 slugs with honest unreviewed signals", async () => {
  const { gunzipSync } = await import("node:zlib");
  const stats = engine.getCatalogStats();
  assert.ok(stats.total_catalog_places >= 98021, `expected >= 98021 total catalog places, got ${stats.total_catalog_places}`);
  assert.ok(stats.directory_places >= 92000, `expected >= 92000 Tier-3 directory places, got ${stats.directory_places}`);
  assert.ok(stats.verified_places < stats.total_catalog_places, "verified_places must never be inflated by unreviewed directory stubs");

  // Pick a real Tier-3 Taipei entry directly from places-directory.public.json.gz
  const dirRaw = JSON.parse(
    gunzipSync(readFileSync(join(repoRoot, "lib/places-directory.public.json.gz"))).toString("utf8"),
  );
  const sampleRow = dirRaw.rows.find(
    (r) => r[3] === "taipei" && typeof r[1] === "string" && r[1].length >= 5,
  );
  assert.ok(sampleRow, "expected a Taipei Tier-3 directory sample row");
  const [sampleId, sampleName] = sampleRow;

  // 1. Direct slug lookup resolves Tier-3 place honestly
  const bySlug = engine.getCleanReviewBySlug(sampleId, "zh-Hant");
  assert.ok(bySlug, `expected getCleanReviewBySlug(${sampleId}) to resolve`);
  assert.equal(bySlug.source_catalog, "catalog_directory");
  assert.equal(bySlug.trust_signals.trust_tier_level, "catalog_directory");
  assert.equal(bySlug.trust_signals.ad_free_verified, false);
  assert.equal(bySlug.trust_signals.source_count, 0);
  assert.equal(bySlug.receipts.length, 0);
  assert.ok(bySlug.coordinates && Number.isFinite(bySlug.coordinates.lat));
  assertNoPrivateFieldLeak(bySlug, "tier3-slug");

  // 2. Search finds the Tier-3 place with fast latency & honest trust_signals
  const searchRes = await engine.searchCleanReviews({
    q: sampleName,
    city: "taipei",
    limit: 10,
    lang: "zh-Hant",
    allowUpstreamFallback: false,
  });
  assert.ok(
    searchRes.status === "directory_only" || searchRes.status === "verified",
    `expected directory_only or verified for ${sampleName}, got ${searchRes.status}`,
  );
  const hit = searchRes.results.find((r) => r.slug === sampleId);
  assert.ok(hit, `expected Tier-3 place ${sampleId} (${sampleName}) in search results`);
  assert.equal(hit.source_catalog, "catalog_directory");
  assert.equal(hit.trust_signals.ad_free_verified, false);
  assert.ok(searchRes.latency_ms < 250, `expected fast 98k search latency, got ${searchRes.latency_ms}ms`);
  assertNoPrivateFieldLeak(searchRes, "tier3-search");

  // 3. Invariant: verified reviews ALWAYS rank strictly before any catalog_directory row
  const mixedRes = await engine.searchCleanReviews({
    q: "咖啡",
    city: "taipei",
    limit: 25,
    lang: "zh-Hant",
    allowUpstreamFallback: false,
  });
  assert.equal(mixedRes.status, "verified");
  let seenDirectory = false;
  for (const r of mixedRes.results) {
    if (r.source_catalog === "catalog_directory") {
      seenDirectory = true;
    } else {
      assert.equal(
        seenDirectory,
        false,
        `verified place ${r.slug} must NEVER rank after a catalog_directory listing`,
      );
    }
  }

  // 4. Invariant: total_matches must be independent of caller limit
  const lim1 = await engine.searchCleanReviews({ q: "永康", city: "taipei", limit: 1, allowUpstreamFallback: false });
  const lim25 = await engine.searchCleanReviews({ q: "永康", city: "taipei", limit: 25, allowUpstreamFallback: false });
  assert.equal(lim1.total_matches, lim25.total_matches, "total_matches must not depend on limit");
});

test("PR1 Editorial Travel Indexing & Honest Fallback: Dingxi 6 shops (Trad/Simp/Branch), Songchao ranking, and zero Xiamen/'同區' leak", async () => {
  // Warm up global Tier-3 directory pool once before asserting steady-state latency under concurrent CPU load
  await engine.searchCleanReviews({ q: "頂溪", limit: 1, lang: "zh-Hant", allowUpstreamFallback: false });

  // 1. Both Traditional 頂溪 and Simplified 顶溪 hit the 6 Dingxi editorial shops
  for (const q of ["頂溪", "顶溪"]) {
    const res = await engine.searchCleanReviews({ q, limit: 24, lang: "zh-Hant", allowUpstreamFallback: false });
    assert.equal(res.status, "verified", `expected verified for ${q}`);
    assert.ok(res.latency_ms < 250, `expected fast search for ${q}, got ${res.latency_ms}ms`);
    const names = res.results.map((r) => r.name);
    for (const expectedSub of ["竹林雞肉", "麒麟閣", "宋朝", "雲南婆婆", "鐘點棧", "窩活"]) {
      assert.ok(
        names.some((n) => n.includes(expectedSub)),
        `expected ${q} search results to include ${expectedSub}, got: ${names.join(", ")}`,
      );
    }
    const edHit = res.results.find((r) => r.source_catalog === "editorial_guide");
    assert.ok(edHit, `expected editorial_guide verdict for ${q}`);
    assert.equal(edHit.slug.startsWith("svp_"), false, "editorial_guide slug must not start with svp_");
    assert.ok(edHit.slug.startsWith("ed_"), `expected ed_ prefix, got ${edHit.slug}`);
    assert.match(edHit.savvy_url, /^https:\/\/savvy\.jeezlabs\.io\/zh-tw\/travel\//);
    assert.ok(edHit.cover_image, "editorial_guide entry should preserve cover_image");
    assertVerdictShape(edHit, `editorial-${q}`);
    assertNoPrivateFieldLeak(res, `editorial-${q}`);
  }

  // 2. Branch punctuation variants all hit verified editorial shops without duplicates
  for (const [q, expectedNameSub] of [
    ["竹林雞肉", "竹林雞肉"],
    ["竹林雞肉-永和總店", "竹林雞肉"],
    ["鐘點棧當歸鴨 永和樂華店", "鐘點棧"],
  ]) {
    const res = await engine.searchCleanReviews({ q, limit: 10, lang: "zh-Hant", allowUpstreamFallback: false });
    assert.equal(res.status, "verified", `expected verified for ${q}`);
    assert.ok(res.results.length >= 1);
    assert.ok(res.results[0].name.includes(expectedNameSub), `expected top hit for ${q} to include ${expectedNameSub}, got ${res.results[0].name}`);
    const uniqueSlugs = new Set(res.results.map((r) => r.slug));
    assert.equal(uniqueSlugs.size, res.results.length, `duplicate slugs for ${q}`);
  }

  // 3. Exact verified 宋朝 ranks strictly above Tier-3 catalog_directory 宋朝餡餅粥
  const songRes = await engine.searchCleanReviews({ q: "宋朝", limit: 10, lang: "zh-Hant", allowUpstreamFallback: false });
  assert.equal(songRes.status, "verified");
  assert.equal(songRes.results[0].name, "宋朝");
  assert.equal(songRes.results[0].source_catalog, "editorial_guide");
  assert.equal(songRes.results[0].trust_signals.ad_free_verified, true);

  // 4. Zero-match zh-Hant query with city=null NEVER returns Xiamen or bare '同區'
  const zeroRes = await engine.searchCleanReviews({
    q: "不存在隨機神秘麵店XYZ9876",
    lang: "zh-Hant",
    china_ready: false,
    limit: 6,
    allowUpstreamFallback: false,
  });
  assert.equal(zeroRes.status, "unverified_query");
  assert.equal(zeroRes.results.length, 0);
  assert.notEqual(zeroRes.fallback_scope, "city");
  assert.equal(zeroRes.fallback_scope, "region_tw");
  assert.ok(zeroRes.suggestions.length >= 1);
  for (const s of zeroRes.suggestions) {
    assert.notEqual(s.city, "xiamen", "zh-Hant unverified fallback must never recommend Xiamen");
    assert.equal(s.china_survival, null, `zh-Hant region_tw fallback must exclude CN_MAINLAND (${s.city})`);
  }
  assert.ok(zeroRes.verify_hint && !zeroRes.verify_hint.includes("同區"), `verify_hint must never emit bare 同區: ${zeroRes.verify_hint}`);
});
