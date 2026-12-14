import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

test("apple-app-site-association matches SAV-E Universal Links and App Clip bundle IDs", () => {
  const raw = readFileSync("public/.well-known/apple-app-site-association", "utf8");
  const aasa = JSON.parse(raw);

  assert.deepEqual(aasa.applinks?.details?.[0]?.appIDs, ["JC6858UYM9.com.wanderly.app"]);
  const patterns = aasa.applinks?.details?.[0]?.components?.map((entry) => entry["/"]);
  assert.deepEqual(patterns, [
    "/p/*",
    "/trip/*",
    "/trip",
    "/list",
    "/r/*",
    "/u/*",
    "/my/*",
  ]);
  assert.deepEqual(aasa.appclips?.apps, ["JC6858UYM9.com.wanderly.app.Clip"]);
});

test("next.config.ts, vercel.json, and proxy.ts serve AASA as application/json and rewrite share paths without shadowing /trips", () => {
  const nextConfigSource = readFileSync("next.config.ts", "utf8");
  const vercelConfig = JSON.parse(readFileSync("vercel.json", "utf8"));
  const proxySource = readFileSync("proxy.ts", "utf8");

  assert.match(nextConfigSource, /source:\s*"\/\.well-known\/apple-app-site-association"/);
  assert.match(nextConfigSource, /key:\s*"Content-Type",\s*value:\s*"application\/json"/);

  const aasaHeaderRule = vercelConfig.headers.find(
    (rule) => rule.source === "/.well-known/apple-app-site-association",
  );
  assert.ok(aasaHeaderRule, "missing vercel.json header rule for /.well-known/apple-app-site-association");
  assert.ok(
    aasaHeaderRule.headers.some(
      (header) => header.key === "Content-Type" && header.value === "application/json",
    ),
  );

  // /p/[code] and /list are served natively via Next.js SSR Route Handlers for instant render + dynamic OG tags.
  assert.ok(existsSync("app/p/[code]/route.ts"), "missing native SSR route handler app/p/[code]/route.ts");
  assert.ok(existsSync("app/list/route.ts"), "missing native SSR route handler app/list/route.ts");

  for (const [source, destSuffix] of [
    ["/_expo/:path*", "/_expo/:path*"],
    ["/trip", "/trip"],
    ["/trip/:path+", "/trip/:path+"],
    ["/r/:path*", "/r/:path*"],
    ["/u/:path*", "/u/:path*"],
    ["/my/:path*", "/my/:path*"],
  ]) {
    const escapedSource = source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const escapedDest = destSuffix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(
      nextConfigSource,
      new RegExp(`source:\\s*"${escapedSource}",\\s*destination:\\s*\`\\$\\{shareOrigin\\}${escapedDest}\``),
    );
  }

  // Ensure no rewrite inside async rewrites() shadows /trips, /trips/*, native /p/[code], or native /list.
  const rewritesBlock = nextConfigSource.match(/async rewrites\(\)\s*\{[\s\S]*?\n  \},/)?.[0] ?? "";
  assert.ok(rewritesBlock.length > 0, "missing async rewrites() block in next.config.ts");
  assert.doesNotMatch(rewritesBlock, /source:\s*"\/trips(?::|\/|")/);
  assert.doesNotMatch(rewritesBlock, /source:\s*"\/p(?::|\/|")/);
  assert.doesNotMatch(rewritesBlock, /source:\s*"\/list(?::|\/|")/);
  assert.match(proxySource, /export function isAppShareRewritePath\(path: string\): boolean/);
  assert.match(proxySource, /if \(!explicit && format !== "markdown" && isAppShareRewritePath\(path\)\) return NextResponse\.next\(\);/);
  assert.match(proxySource, /_next\/\|_expo\//);
});
