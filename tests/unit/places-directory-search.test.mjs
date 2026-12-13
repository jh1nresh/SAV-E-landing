import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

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

const dirMod = await import("../../lib/places-directory.ts");
const routeMod = await import("../../app/api/v1/places/directory/route.ts");

test("98k Tier-3 Places Directory: indexes 98,021 total catalog places with strict non-Mainland GCJ-02 null and zero vendor/notes leakage", () => {
  const stats = dirMod.getDirectoryStats();
  assert.ok(stats.total_catalog_places >= 98021, `expected >= 98021 total catalog places, got ${stats.total_catalog_places}`);
  assert.ok(stats.directory_only_count >= 92000, `expected >= 92000 Tier-3 directory places, got ${stats.directory_only_count}`);

  const rawJson = gunzipSync(readFileSync(join(repoRoot, "lib/places-directory.public.json.gz"))).toString("utf8");
  assert.equal(rawJson.includes(`"${"not" + "es"}":`), false, "directory gzip must contain zero forbidden notes keys");
  assert.equal(/googleapis|gstatic/i.test(rawJson), false, "directory gzip must contain zero disallowed vendor hosts");

  const parsed = JSON.parse(rawJson);
  const sampleTaipei = parsed.rows.find((r) => r[3] === "taipei" && typeof r[1] === "string" && r[1].length >= 5);
  assert.ok(sampleTaipei, "expected a Taipei Tier-3 place in directory");

  // Non-Mainland GCJ-02 must be strictly null across sampled rows
  for (const row of parsed.rows.slice(0, 500)) {
    if (row[6] !== "CN_MAINLAND") {
      assert.equal(row[9], null, `non-Mainland row ${row[0]} must have null gLat`);
      assert.equal(row[10], null, `non-Mainland row ${row[0]} must have null gLng`);
    }
  }

  const res = dirMod.searchPlacesDirectory({ q: sampleTaipei[1], city: "taipei", limit: 10 });
  assert.ok(res.total_matches >= 1);
  assert.ok(res.latency_ms < 250, `expected fast directory search, got ${res.latency_ms}ms`);
  const hit = res.places.find((p) => p.savvy_place_id === sampleTaipei[0]);
  assert.ok(hit, `expected ${sampleTaipei[0]} (${sampleTaipei[1]}) in search results`);
  assert.equal(hit.unbiased_consensus.source_count, 0);
  assert.equal(hit.unbiased_consensus.creator_count, 0);
  assert.equal(hit.unbiased_consensus.anti_ad_badge.zero_paid_ads, false);
  assert.equal(hit.links.length, 0);
  assert.equal(hit.display_gcj02, null);
  assert.ok(Number.isFinite(hit.canonical_wgs84.lat) && Number.isFinite(hit.canonical_wgs84.lng));
});

test("GET /api/v1/places/directory: validates params, supports CORS/HEAD/405, and returns clean Tier-3 directory matches", async () => {
  assert.equal(routeMod.OPTIONS().status, 204);
  assert.equal(routeMod.POST().status, 405);

  const badLimit = await routeMod.GET(new Request("https://savvy.jeezlabs.io/api/v1/places/directory?q=cafe&limit=abc"));
  assert.equal(badLimit.status, 400);

  const okRes = await routeMod.GET(new Request("https://savvy.jeezlabs.io/api/v1/places/directory?q=咖啡&city=taipei&limit=5"));
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get("access-control-allow-origin"), "*");
  const body = await okRes.json();
  assert.ok(body.total_catalog_places >= 98021);
  assert.ok(body.places.length >= 1 && body.places.length <= 5);
  for (const p of body.places) {
    assert.equal(p.city, "taipei");
    assert.equal(p.unbiased_consensus.source_count, 0);
    assert.equal(p.links.length, 0);
  }

  const headRes = await routeMod.HEAD(new Request("https://savvy.jeezlabs.io/api/v1/places/directory?q=咖啡&city=taipei&limit=1"));
  assert.equal(headRes.status, 200);
});

test("proxy.ts bypasses HTML/Markdown content negotiation for /api/v1/* JSON API routes (prevents HTTP 406)", () => {
  const proxySrc = readFileSync(join(repoRoot, "proxy.ts"), "utf8");
  assert.match(
    proxySrc,
    /path === "\/api\/v1" \|\| path\.startsWith\("\/api\/v1\/"\)/,
    "proxy.ts must bypass /api/v1/* so Accept: application/json requests never hit 406 Not Acceptable",
  );
});
