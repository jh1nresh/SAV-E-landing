import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  checkPublicAssetRefs,
  checkRouteHeaderParity,
  runRouteContractChecks,
} from "../../scripts/check-route-contracts.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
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

const sitemapMod = await import("../../app/sitemap.ts");
const robotsMod = await import("../../app/robots.ts");
const proxyMod = await import("../../proxy.ts");
const markdownMod = await import("../../lib/markdown.ts");
const nextConfigMod = await import("../../next.config.ts");
const plannerRouteMod = await import("../../app/planner/route.ts");

function matchesNextHeader(headersList, pathname) {
  for (const rule of headersList) {
    const src = rule.source;
    if (src === pathname) return true;
    if (src.endsWith("/:path*")) {
      const prefix = src.slice(0, -"/:path*".length);
      if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return true;
    }
  }
  return false;
}

test("check-route-contracts passes cleanly on the live repository", () => {
  const result = runRouteContractChecks(repoRoot);
  assert.equal(result.ok, true, `unexpected route/asset contract violations:\n${result.errors.join("\n")}`);
  assert.ok(result.refsChecked >= 100, `expected >= 100 public asset refs, got ${result.refsChecked}`);
  assert.ok(result.checkedRoutes >= 12, `expected >= 12 cacheable route contracts, got ${result.checkedRoutes}`);
});

test("check-route-contracts fails deterministically on broken asset refs, header parity drift, and malformed AASA", () => {
  const dir = mkdtempSync(join(tmpdir(), "savvy-route-contracts-"));
  try {
    mkdirSync(join(dir, "app/demo"), { recursive: true });
    mkdirSync(join(dir, "public/.well-known"), { recursive: true });

    writeFileSync(
      join(dir, "app/demo/page.tsx"),
      'export default function Page() { return <img src="/assets/editorial/does-not-exist.webp" />; }\n',
    );
    writeFileSync(
      join(dir, "proxy.ts"),
      `export function isPublicCacheableHtmlPath(path: string): boolean {
  return path === "/" || ["/about", "/unmapped"].includes(path);
}
`,
    );
    writeFileSync(
      join(dir, "next.config.ts"),
      `const nextConfig = {
  async headers() {
    const publicHtmlHeaders = [];
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      { source: "/about", headers: publicHtmlHeaders },
    ];
  },
};
export default nextConfig;
`,
    );
    writeFileSync(
      join(dir, "vercel.json"),
      JSON.stringify({
        headers: [
          { source: "/(about)(/.*)?", headers: [{ key: "Vary", value: "Accept" }] },
          {
            source: "/.well-known/apple-app-site-association",
            headers: [
              { key: "Content-Type", value: "application/json" },
              { key: "X-Content-Type-Options", value: "nosniff" },
            ],
          },
        ],
      }),
    );
    writeFileSync(
      join(dir, "public/.well-known/apple-app-site-association"),
      JSON.stringify({ applinks: { details: [{ appIDs: ["BAD_ID"], components: [] }] }, appclips: { apps: [] } }),
    );

    const assets = checkPublicAssetRefs(dir);
    assert.equal(assets.ok, false);
    assert.ok(assets.errors.some((e) => e.includes("/assets/editorial/does-not-exist.webp")));

    const parity = checkRouteHeaderParity(dir);
    assert.equal(parity.ok, false);
    assert.ok(parity.errors.some((e) => e.includes("/unmapped") && e.includes("next.config.ts")));
    assert.ok(parity.errors.some((e) => e.includes("/unmapped") && e.includes("vercel.json")));
    assert.ok(parity.errors.some((e) => e.includes("malformed appID")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("every sitemap.ts URL is unique, allowed by robots.ts, non-redirected, cacheable across proxy/next/vercel, and backed by markdownFor()", async () => {
  const entries = sitemapMod.default();
  const robots = robotsMod.default();
  const disallow = robots.rules[0]?.disallow ?? [];
  const redirects = await nextConfigMod.default.redirects();
  const nextHeaders = await nextConfigMod.default.headers();
  const vercelConfig = JSON.parse(readFileSync(join(repoRoot, "vercel.json"), "utf8"));
  const vercelVaryRules = vercelConfig.headers
    .filter((rule) => rule.headers.some((h) => h.key === "Vary" && /\bAccept\b/.test(h.value)))
    .map((rule) => new RegExp(`^${rule.source}$`));

  assert.ok(entries.length >= 400, `expected >= 400 sitemap entries, got ${entries.length}`);

  const seen = new Set();
  for (const entry of entries) {
    assert.equal(seen.has(entry.url), false, `duplicate sitemap URL: ${entry.url}`);
    seen.add(entry.url);

    const parsed = new URL(entry.url);
    assert.equal(parsed.origin, "https://savvy.jeezlabs.io", `unexpected origin in sitemap: ${entry.url}`);
    const pathname = parsed.pathname;

    assert.equal(
      disallow.some((prefix) => pathname.startsWith(prefix)),
      false,
      `sitemap URL ${pathname} is disallowed by robots.ts`,
    );
    assert.equal(
      redirects.some((rule) => !rule.has && rule.source === pathname),
      false,
      `sitemap URL ${pathname} is shadowed by an unconditional redirect in next.config.ts`,
    );
    assert.equal(
      proxyMod.isPublicCacheableHtmlPath(pathname),
      true,
      `sitemap URL ${pathname} is not marked cacheable in proxy.ts`,
    );
    if (pathname !== "/") {
      assert.equal(
        matchesNextHeader(nextHeaders, pathname),
        true,
        `sitemap URL ${pathname} is missing publicHtmlHeaders in next.config.ts`,
      );
      assert.equal(
        vercelVaryRules.some((re) => re.test(pathname)),
        true,
        `sitemap URL ${pathname} is missing Vary: Accept rule in vercel.json`,
      );
    }

    const md = markdownMod.markdownFor(pathname);
    assert.ok(
      typeof md === "string" && md.trim().length > 50,
      `sitemap URL ${pathname} returned empty/null markdown from markdownFor()`,
    );
  }
});

test("/planner route handler emits rewritten canonical URL rather than silently keeping homepage canonical", async () => {
  const res = plannerRouteMod.GET();
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(
    html.includes('<link rel="canonical" href="https://savvy.jeezlabs.io/planner">'),
    "app/planner/route.ts failed to rewrite canonical URL to /planner",
  );
  assert.equal(
    html.includes('<link rel="canonical" href="https://savvy.jeezlabs.io/">'),
    false,
    "app/planner/route.ts leaked homepage canonical URL",
  );
});
