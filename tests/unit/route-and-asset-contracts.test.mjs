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

test("every internal page and Markdown URL in /llms.txt and /llms-full.txt resolves cleanly (zero dead links)", () => {
  const llmsCombined = `${markdownMod.getLlmsText()}\n${markdownMod.getLlmsFullText()}`;
  const STATIC_OR_API_ALLOWLIST = new Set([
    "/openapi.json",
    "/sitemap.xml",
    "/llms.txt",
    "/llms-full.txt",
    "/trips/library.json",
    "/robots.txt",
  ]);
  const rawMatches = [...llmsCombined.matchAll(/https:\/\/savvy\.jeezlabs\.io(\/[^\s)\]`"'>]+)/g)].map((m) =>
    m[1].replace(/[.,;:]+$/, ""),
  );
  const uniquePaths = [...new Set(rawMatches)];
  assert.ok(uniquePaths.length >= 100, `expected >= 100 internal URLs in llms indexes, got ${uniquePaths.length}`);

  const dead = [];
  for (const p of uniquePaths) {
    if (p.startsWith("/api/") || p.includes("<") || p.includes("{") || STATIC_OR_API_ALLOWLIST.has(p)) {
      continue;
    }
    if (/\.(png|jpg|jpeg|webp|svg|css|js|json)$/i.test(p)) {
      const assetPath = join(repoRoot, "public", p);
      if (!existsSync(assetPath)) dead.push(`missing asset ${p}`);
      continue;
    }
    const canonical = p.endsWith(".md") ? (p === "/index.md" ? "/" : p.slice(0, -3)) : p;
    const md = markdownMod.markdownFor(canonical);
    if (typeof md !== "string" || md.trim().length < 50) {
      dead.push(`dead llms link ${p} (canonical ${canonical})`);
    }
  }
  assert.deepEqual(dead, [], `dead internal links found in llms.txt / llms-full.txt:\n${dead.join("\n")}`);
});

test("checkContentInternalLinks catches dangling metro, line-hub, and enOnly zh-tw travel links", async () => {
  const { checkContentInternalLinks } = await import("../../scripts/check-route-contracts.mjs");
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "savvy-content-links-"));
  try {
    mkdirSync(join(dir, "app/metro"), { recursive: true });
    mkdirSync(join(dir, "content/travel"), { recursive: true });
    writeFileSync(
      join(dir, "app/metro/metro.public.json"),
      JSON.stringify({ foodStations: [{ slug: "dongmen" }], shanghaiFoodStations: [] }),
    );
    writeFileSync(
      join(dir, "content/travel/en-only-sample.json"),
      JSON.stringify({ slug: "en-only-sample", enOnly: true, en: { title: "EN only" } }),
    );
    writeFileSync(
      join(dir, "content/travel/broken-sample.json"),
      JSON.stringify({
        slug: "broken-sample",
        en: {
          title: "Broken",
          links: [
            "https://savvy.jeezlabs.io/en/metro/dongmen",
            "https://savvy.jeezlabs.io/en/metro/nonexistent-stop",
            "https://savvy.jeezlabs.io/en/metro/lines/red-line",
            "https://savvy.jeezlabs.io/en/metro/lines/purple-line",
            "https://savvy.jeezlabs.io/zh-tw/travel/en-only-sample",
            "https://savvy.jeezlabs.io/en/travel/missing-guide",
          ],
        },
      }),
    );
    // Without app/en/metro/lines/[line]/page.tsx, even red-line must fail
    const resWithoutRoute = checkContentInternalLinks(dir);
    assert.equal(resWithoutRoute.ok, false);
    assert.equal(resWithoutRoute.errors.length, 5, `expected 5 violations without line route, got:\n${resWithoutRoute.errors.join("\n")}`);
    assert.ok(resWithoutRoute.errors.some((e) => e.includes("/en/metro/lines/red-line")));

    // Once the implemented line-hub route exists, red-line passes while purple-line still fails
    mkdirSync(join(dir, "app/en/metro/lines/[line]"), { recursive: true });
    writeFileSync(join(dir, "app/en/metro/lines/[line]/page.tsx"), "export default function Page() { return null; }\n");
    const res = checkContentInternalLinks(dir);
    assert.equal(res.ok, false);
    assert.equal(res.errors.length, 4, `expected 4 violations with line route, got:\n${res.errors.join("\n")}`);
    assert.ok(res.errors.some((e) => e.includes("nonexistent-stop")));
    assert.ok(res.errors.some((e) => e.includes("purple-line")));
    assert.ok(res.errors.some((e) => e.includes("en-only-sample")));
    assert.ok(res.errors.some((e) => e.includes("missing-guide")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
