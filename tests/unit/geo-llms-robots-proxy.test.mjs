import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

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
const robotsMod = await import("../../app/robots.ts");
const proxyMod = await import("../../proxy.ts");
const markdownMod = await import("../../lib/markdown.ts");
const metroMod = await import("../../lib/metro.ts");
const metroGuideMod = await import("../../lib/metro-guide.mjs");
const metroEditorialMod = await import("../../lib/metro-editorial.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const zhGuideContentMod = await import("../../app/zh-tw/guides/content.ts");
const enGuideContentMod = await import("../../app/en/guides/content.ts");
const travelContentMod = await import("../../app/zh-tw/travel/content.ts");

const EXPECTED_DOC_CACHE = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";

function makeReq(path, { method = "GET", accept = "*/*" } = {}) {
  return new NextRequest(`https://savvy.jeezlabs.io${path}`, {
    method,
    headers: accept ? { Accept: accept } : {},
  });
}

test("robots.ts explicitly allows major AI crawlers, preserves sitemap, and disallows private share/click paths", () => {
  const config = robotsMod.default();
  assert.equal(config.sitemap, "https://savvy.jeezlabs.io/sitemap.xml");
  assert.ok(Array.isArray(config.rules), "robots.ts should return an array of rule objects");

  const byAgent = new Map(config.rules.map((r) => [r.userAgent, r]));
  const requiredAgents = [
    "*",
    "OAI-SearchBot",
    "ChatGPT-User",
    "GPTBot",
    "Claude-SearchBot",
    "Claude-User",
    "ClaudeBot",
    "PerplexityBot",
    "Perplexity-User",
    "Bravebot",
    "Applebot",
  ];
  for (const agent of requiredAgents) {
    const rule = byAgent.get(agent);
    assert.ok(rule, `robots.ts missing explicit rule for ${agent}`);
    assert.equal(rule.allow, "/", `robots.ts must allow "/" for ${agent}`);
    assert.ok(Array.isArray(rule.disallow), `robots.ts must set disallow list for ${agent}`);
    for (const blocked of ["/r/", "/u/", "/my/", "/api/affiliate-click/"]) {
      assert.ok(rule.disallow.includes(blocked), `robots.ts must disallow ${blocked} for ${agent}`);
    }
    for (const publicPath of ["/api/mcp", "/api/v1/", "/api/public/", "/en/", "/metro/", "/llms.txt", "/llms-full.txt"]) {
      assert.equal(
        rule.disallow.includes(publicPath),
        false,
        `robots.ts must NEVER disallow public path ${publicPath} for ${agent}`,
      );
    }
  }
});

test("proxy.ts serves /llms.txt, /llms-full.txt, and valid explicit .md with public CDN caching while keeping 404/406 and negotiated markdown private", async () => {
  // 1. /llms.txt & /llms-full.txt (GET + HEAD)
  for (const path of ["/llms.txt", "/llms-full.txt"]) {
    const getRes = proxyMod.proxy(makeReq(path));
    assert.equal(getRes.status, 200, path);
    assert.equal(getRes.headers.get("Content-Type"), "text/plain; charset=utf-8");
    assert.equal(getRes.headers.get("Cache-Control"), EXPECTED_DOC_CACHE, path);
    assert.equal(getRes.headers.get("Vary"), "Accept", path);
    assert.equal(getRes.headers.get("X-Content-Type-Options"), "nosniff", path);
    assert.equal(getRes.headers.get("Link"), '</llms.txt>; rel="describedby"', path);
    const body = await getRes.text();
    assert.match(body, /^# Savvy/, path);

    const headRes = proxyMod.proxy(makeReq(path, { method: "HEAD" }));
    assert.equal(headRes.status, 200, `HEAD ${path}`);
    assert.equal(headRes.headers.get("Cache-Control"), EXPECTED_DOC_CACHE, `HEAD ${path}`);
    assert.equal(await headRes.text(), "", `HEAD ${path} body must be empty`);
  }

  // 2. Valid explicit .md endpoints -> public CDN cacheable
  for (const path of [
    "/index.md",
    "/about.md",
    "/metro.md",
    "/en/metro.md",
    "/en/metro/shuanglian.md",
    "/en/metro/shanghai-jingan-temple.md",
    "/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map.md",
  ]) {
    const res = proxyMod.proxy(makeReq(path));
    assert.equal(res.status, 200, path);
    assert.equal(res.headers.get("Content-Type"), "text/markdown; charset=utf-8", path);
    assert.equal(res.headers.get("Cache-Control"), EXPECTED_DOC_CACHE, path);
    assert.equal(res.headers.get("Vary"), "Accept", path);
  }

  // 3. Missing explicit .md -> 404 private, no-store
  const missingMd = proxyMod.proxy(makeReq("/does-not-exist.md"));
  assert.equal(missingMd.status, 404);
  assert.equal(missingMd.headers.get("Cache-Control"), "private, no-store");

  // 4. Negotiated Accept: text/markdown on canonical HTML path -> 200 private, no-store + Vary: Accept
  const negotiated = proxyMod.proxy(makeReq("/", { accept: "text/markdown" }));
  assert.equal(negotiated.status, 200);
  assert.equal(negotiated.headers.get("Content-Type"), "text/markdown; charset=utf-8");
  assert.equal(negotiated.headers.get("Vary"), "Accept");
  assert.equal(negotiated.headers.get("Cache-Control"), "private, no-store");

  // 5. Unsupported Accept -> 406 private, no-store
  const notAcceptable = proxyMod.proxy(makeReq("/", { accept: "application/json" }));
  assert.equal(notAcceptable.status, 406);
  assert.equal(notAcceptable.headers.get("Cache-Control"), "private, no-store");
});

test("markdown.ts syncs 12/21 launch pricing (zero stale '50 saved places') across llms.txt, llms-full.txt, and public markdown endpoints", () => {
  const llms = markdownMod.getLlmsText();
  const llmsFull = markdownMod.getLlmsFullText();

  const docsToCheck = [
    ["/llms.txt", llms],
    ["/llms-full.txt", llmsFull],
    ["/", markdownMod.markdownFor("/")],
    ["/about", markdownMod.markdownFor("/about")],
    ["/earlyaccess", markdownMod.markdownFor("/earlyaccess")],
    ["/privacy", markdownMod.markdownFor("/privacy")],
    ["/zh-tw/guides/food-map-apps-comparison-2026", markdownMod.markdownFor("/zh-tw/guides/food-map-apps-comparison-2026")],
    ["/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map", markdownMod.markdownFor("/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map")],
    ["/en/metro", markdownMod.markdownFor("/en/metro")],
    ["/en/metro/shuanglian", markdownMod.markdownFor("/en/metro/shuanglian")],
  ];

  for (const [label, body] of docsToCheck) {
    assert.ok(typeof body === "string" && body.length > 100, `expected non-empty markdown for ${label}`);
    assert.doesNotMatch(body, /50 saved places|Free 50 places|50 個地點|保存 50/i, `stale 50-place pricing leaked in ${label}`);
    assert.equal(hasUnapprovedVendorMention(body), false, `unapproved vendor mention in ${label}`);
  }

  for (const [label, body] of [
    ["/llms.txt", llms],
    ["/llms-full.txt", llmsFull],
    ["/about", markdownMod.markdownFor("/about")],
  ]) {
    assert.match(body, /15 saved places/, `${label} missing 15 saved places`);
    assert.match(body, /10 daily Savvy AI requests/, `${label} missing 10 daily Savvy AI requests`);
    assert.match(body, /\$6\.99\/mo/, `${label} missing $6.99/mo`);
    assert.match(body, /\$39\.99\/yr/, `${label} missing $39.99/yr`);
    assert.match(body, /7-day free trial/, `${label} missing 7-day free trial`);
    assert.match(body, /zero ads/i, `${label} missing zero ads`);
  }

  // Verify shipped /api/mcp and /api/v1/places/* endpoints are advertised and exist as live route handlers
  assert.ok(existsSync(resolve(repoRoot, "app/api/mcp/route.ts")), "app/api/mcp/route.ts must exist");
  assert.ok(existsSync(resolve(repoRoot, "app/api/v1/places/search/route.ts")), "app/api/v1/places/search/route.ts must exist");
  for (const [label, body] of [
    ["/llms.txt", llms],
    ["/docs.md", markdownMod.markdownFor("/docs")],
  ]) {
    assert.ok(body, `${label} should be non-null`);
    assert.match(body, /\/api\/mcp/, `${label} should advertise shipped /api/mcp endpoint`);
    assert.match(body, /\/api\/v1\/places\//, `${label} should advertise shipped /api/v1/places/* endpoints`);
    assert.doesNotMatch(
      body,
      /no supported public account API,\s*MCP server/i,
      `${label} must not contradict the shipped /api/mcp server`,
    );
  }

  // Every markdown link in /llms.txt must target /openapi.json or a live .md route
  for (const [, url] of llms.matchAll(/\]\((https:\/\/savvy\.jeezlabs\.io[^)]+)\)/g)) {
    const pathname = new URL(url).pathname;
    assert.ok(
      pathname === "/openapi.json" || pathname.endsWith(".md"),
      `/llms.txt link ${url} must target /openapi.json or a .md endpoint`,
    );
    if (pathname.endsWith(".md")) {
      const canonical = pathname === "/index.md" ? "/" : pathname.slice(0, -3);
      assert.ok(
        markdownMod.markdownFor(canonical),
        `/llms.txt link ${url} resolved to null markdown for ${canonical}`,
      );
    }
  }
});

test("llms-full.txt and /en/metro markdown cover all Taipei MRT and Shanghai Metro stations cleanly", () => {
  const taipei = metroMod.getFoodStations();
  const shanghai = metroMod.getShanghaiFoodStations();
  const allStations = [...taipei, ...shanghai];
  assert.ok(allStations.length >= 117, `expected >= 117 metro stations, got ${allStations.length}`);

  const llmsFull = markdownMod.getLlmsFullText();
  assert.match(llmsFull, /Best Apps to Save Restaurants from Instagram Reels to a Map \(2026\)/);
  assert.match(llmsFull, /## 3\. Bilingual Travel Guides/);
  assert.match(llmsFull, /## 5\. Taipei MRT & Shanghai Metro Station Food Directory/);
  assert.match(llmsFull, /\/en\/metro\.md/);

  const enMetroIndex = markdownMod.markdownFor("/en/metro");
  assert.ok(enMetroIndex && enMetroIndex.startsWith("# Taipei MRT & Shanghai Metro Food Guides"));
  assert.equal(hasUnapprovedVendorMention(enMetroIndex), false);

  for (const station of allStations) {
    assert.ok(
      llmsFull.includes(`/en/metro/${station.slug}.md`),
      `/llms-full.txt missing station ${station.slug}`,
    );
    assert.ok(
      enMetroIndex.includes(`/en/metro/${station.slug}`),
      `/en/metro markdown missing link for ${station.slug}`,
    );
    const stationMd = markdownMod.markdownFor(`/en/metro/${station.slug}`);
    assert.ok(stationMd && stationMd.startsWith("# ") && stationMd.length > 200, `/en/metro/${station.slug} markdown invalid`);
    assert.ok(
      stationMd.includes(`https://savvy.jeezlabs.io/metro/${station.slug}`),
      `/en/metro/${station.slug} markdown missing reciprocal zh-TW link`,
    );
    assert.equal(
      hasUnapprovedVendorMention(stationMd),
      false,
      `/en/metro/${station.slug} markdown triggered unapproved vendor mention`,
    );
  }

  assert.equal(markdownMod.markdownFor("/en/metro/not-a-station"), null);
});

test("proxy.ts boundary counterexamples: /.md 404s, /index.md 200s, trailing slashes & HEAD/406 headers hold, llms-full memoizes", async () => {
  // /.md and //.md must NOT alias to homepage "/"
  for (const badPath of ["/.md", "//.md", "/en/metro/does-not-exist.md"]) {
    const res = proxyMod.proxy(makeReq(badPath));
    assert.equal(res.status, 404, `${badPath} should return 404`);
    assert.equal(res.headers.get("cache-control"), "private, no-store", `${badPath} must not be edge-cached`);
  }

  // /index.md maps to homepage with PUBLIC_DOC_CACHE; HEAD returns empty body
  const idxGet = proxyMod.proxy(makeReq("/index.md"));
  assert.equal(idxGet.status, 200);
  assert.equal(idxGet.headers.get("cache-control"), EXPECTED_DOC_CACHE);
  assert.match(await idxGet.text(), /# Savvy/);

  const headFull = proxyMod.proxy(makeReq("/llms-full.txt", { method: "HEAD" }));
  assert.equal(headFull.status, 200);
  assert.equal(headFull.headers.get("cache-control"), EXPECTED_DOC_CACHE);
  assert.equal(await headFull.text(), "");

  // Trailing slash on negotiated markdown stays private, no-store
  for (const path of ["/en/metro/", "/en/metro/xingtian-temple/"]) {
    const res = proxyMod.proxy(makeReq(path, { accept: "text/markdown" }));
    assert.equal(res.status, 200, `${path} with Accept: text/markdown should return 200`);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    assert.equal(res.headers.get("vary"), "Accept");
  }

  // Memoization identity & zero serialization glitches in /llms-full.txt
  const fullA = markdownMod.getLlmsFullText();
  const fullB = markdownMod.getLlmsFullText();
  assert.equal(fullA, fullB, "getLlmsFullText() must return memoized reference");
  assert.doesNotMatch(fullA, /\bundefined\b|\bNaN\b|\[object Object\]/);
});

test("formatPriceEn handles boundary currency ranges, tildes, commas, full-width yen, reversed/equal ranges, and leaks zero CJK", () => {
  const cases = [
    ["約80–120元", "NT$80–120"],
    ["約80~120元", "NT$80–120"],
    ["80～120元", "NT$80–120"],
    ["約 1,200 - 1,800 元", "NT$1200–1800"],
    ["約120–80元", "NT$80–120"],
    ["約80–80元", "NT$80"],
    ["約80元起", "From NT$80"],
    ["約1,200元起", "From NT$1200"],
    ["約80元", "NT$80"],
    ["約¥40–198", "¥40–198"],
    ["約￥40~198", "¥40–198"],
    ["約￥198–40", "¥40–198"],
    ["約¥40起", "From ¥40"],
    ["約￥1,200起", "From ¥1200"],
    ["約¥88", "¥88"],
    ["約NT$90–150", "NT$90–150"],
    ["NT$80起", "From NT$80"],
    ["", ""],
    ["   ", ""],
    [null, ""],
    [undefined, ""],
    [123, ""],
  ];
  const CJK_RE = /[\u4e00-\u9fff￥]/;
  for (const [input, expected] of cases) {
    const actual = metroGuideMod.formatPriceEn(input);
    assert.equal(actual, expected, `formatPriceEn(${JSON.stringify(input)})`);
    assert.equal(CJK_RE.test(actual), false, `formatPriceEn(${JSON.stringify(input)}) leaked CJK: ${actual}`);
  }
});

test("stationPrevNextByLine invariants hold across all 117 stations, termini, branches, transfers, and adversarial inputs", () => {
  const taipei = metroMod.getFoodStations();
  const shanghai = metroMod.getShanghaiFoodStations();
  const all = [...taipei, ...shanghai];

  // Global invariants across all 117 stations
  for (const station of all) {
    const groups = metroEditorialMod.stationPrevNextByLine(station, all);
    assert.ok(groups.length >= 1, `${station.slug} should have at least 1 line neighbor group`);
    for (const { prev, next } of groups) {
      assert.ok(prev || next, `${station.slug} line group must have prev or next`);
      if (prev) assert.notEqual(prev.slug, station.slug, `${station.slug} prev self-loop`);
      if (next) assert.notEqual(next.slug, station.slug, `${station.slug} next self-loop`);
    }
  }

  // Branch & terminus checks
  const bySlug = new Map(all.map((s) => [s.slug, s]));
  const xinbeitou = metroEditorialMod.stationPrevNextByLine(bySlug.get("xinbeitou"), all);
  assert.equal(xinbeitou[0].prev?.slug, "beitou");
  assert.equal(xinbeitou[0].next, null);

  const xiaobitan = metroEditorialMod.stationPrevNextByLine(bySlug.get("xiaobitan"), all);
  assert.equal(xiaobitan[0].prev?.slug, "qizhang");
  assert.equal(xiaobitan[0].next, null);

  // Transfer station must produce >= 2 lines
  const zhongxiaoFuxing = metroEditorialMod.stationPrevNextByLine(bySlug.get("zhongxiao-fuxing"), all);
  assert.ok(zhongxiaoFuxing.length >= 2, "zhongxiao-fuxing should appear on both BL and BR lines");

  // Adversarial inputs: empty list, duplicate Shanghai slugs, unknown station
  assert.deepEqual(metroEditorialMod.stationPrevNextByLine(bySlug.get("xingtian-temple"), []), []);
  const dupShanghai = [...shanghai, ...shanghai];
  for (const s of shanghai) {
    const groups = metroEditorialMod.stationPrevNextByLine(s, dupShanghai);
    for (const { line, prev, next } of groups) {
      if (prev) {
        assert.notEqual(prev.slug, s.slug, `duplicate input caused self-loop on ${s.slug}`);
        assert.ok(
          metroEditorialMod.stationLineBadges(prev).some((b) => b.code === line.code),
          `Shanghai ${s.slug} prev ${prev.slug} must share displayed line ${line.code}`,
        );
      }
      if (next) {
        assert.notEqual(next.slug, s.slug, `duplicate input caused self-loop on ${s.slug}`);
        assert.ok(
          metroEditorialMod.stationLineBadges(next).some((b) => b.code === line.code),
          `Shanghai ${s.slug} next ${next.slug} must share displayed line ${line.code}`,
        );
      }
    }
  }
  const jiaotong = metroEditorialMod.stationPrevNextByLine(bySlug.get("shanghai-jiaotong-university"), all);
  for (const { prev, next } of jiaotong) {
    assert.notEqual(prev?.slug, "shanghai-dapuqiao");
    assert.notEqual(next?.slug, "shanghai-dapuqiao");
  }
  const fakeStation = { ...bySlug.get("xingtian-temple"), slug: "unknown-ghost-station", lines: ["R"] };
  assert.deepEqual(metroEditorialMod.stationPrevNextByLine(fakeStation, all), []);
});

test("formatShopHoursEn preserves weekday/weekend qualifiers on split schedules", () => {
  assert.equal(
    metroEditorialMod.formatShopHoursEn("週一至五 11:30–21:30、週日 12:15–20:30（週六休）"),
    "Mon–Fri 11:30–21:30 · Sun 12:15–20:30 · Closed Sat",
  );
  assert.equal(
    metroEditorialMod.formatShopHoursEn("平日 11:00–20:30、週末 10:30–20:30（現以外帶為主）"),
    "Mon–Fri 11:00–20:30 · Sat–Sun 10:30–20:30",
  );
  assert.equal(
    metroEditorialMod.formatShopHoursEn("週一至週五 18:00–00:00、週六日 17:30–00:00"),
    "Mon–Fri 18:00–00:00 · Sat–Sun 17:30–00:00",
  );
  assert.equal(
    metroEditorialMod.formatShopHoursEn("12:00–14:00、17:00–21:00（週日、週一休）"),
    "12:00–14:00, 17:00–21:00 · Closed Sun & Mon",
  );
});

test("formatShopExitEn preserves originating station when directions start at a neighboring station", () => {
  assert.equal(
    metroEditorialMod.formatShopExitEn("嘉善路站5號口，393公尺，步行約5分鐘", "shanghai", "打浦橋站"),
    "From Jiashan Road Station Exit 5 · ~5 min walk",
  );
  assert.equal(
    metroEditorialMod.formatShopExitEn("一大會址・新天地站5號口，步行約330公尺", "shanghai", "黃陂南路站"),
    "From Xintiandi Station Exit 5 · ~330 m walk",
  );
  assert.equal(
    metroEditorialMod.formatShopExitEn("打浦桥站1號口，370公尺，步行約5分鐘", "shanghai", "打浦橋站"),
    "Exit 1 · ~5 min walk",
  );
  assert.equal(
    metroEditorialMod.formatShopExitEn("1號出口步行3分鐘", "taipei", "行天宮站"),
    "Exit 1 · ~3 min walk",
  );
});

test("all 117 English station titles/descriptions/prices/JSON-LD are unique, CJK-free, and zero-Google-URL", () => {
  const all = [...metroMod.getFoodStations(), ...metroMod.getShanghaiFoodStations()];
  const CJK_RE = /[\u4e00-\u9fff]/;
  const titles = new Set();

  for (const station of all) {
    const title = metroEditorialMod.enStationTitle(station);
    const desc = metroEditorialMod.enStationDescription(station);
    assert.ok(!titles.has(title), `duplicate English station title: ${title}`);
    titles.add(title);
    assert.equal(CJK_RE.test(title), false, `CJK leaked in EN title for ${station.slug}: ${title}`);
    assert.equal(CJK_RE.test(desc), false, `CJK leaked in EN description for ${station.slug}: ${desc}`);

    const faqs = metroEditorialMod.stationFaqEn(station);
    const schema = metroEditorialMod.guideStructuredDataEn(station, "https://savvy.jeezlabs.io", faqs);
    const graph = schema["@graph"];
    const article = graph.find((n) => n["@type"] === "Article");
    assert.equal(article.inLanguage, "en");
    assert.equal(article.url, `https://savvy.jeezlabs.io/en/metro/${station.slug}`);
    const serialized = JSON.stringify(schema);
    assert.equal(hasUnapprovedVendorMention(serialized), false, `unapproved vendor in EN JSON-LD for ${station.slug}`);
  }
});

test("sitemap.ts and bilingual hreflang pairs maintain reciprocal symmetry for guides, metro, and new EU/US travel guides", () => {
  const entries = sitemapMod.default();
  const urls = new Set(entries.map((e) => e.url));
  const origin = "https://savvy.jeezlabs.io";

  // Guides index & comparison guide reciprocal hreflang + sitemap presence
  assert.ok(urls.has(`${origin}/zh-tw/guides`) && urls.has(`${origin}/en/guides`));
  const zhGuideIndexMeta = zhGuideContentMod.guideMetadata("t", "d", "/zh-tw/guides", "/en/guides");
  const enGuideIndexMeta = enGuideContentMod.enGuideMetadata("t", "d", "/en/guides", "/zh-tw/guides");
  assert.equal(zhGuideIndexMeta.alternates.languages.en, `${origin}/en/guides`);
  assert.equal(enGuideIndexMeta.alternates.languages["zh-Hant"], `${origin}/zh-tw/guides`);

  for (const [zhSlug, enSlug] of Object.entries(zhGuideContentMod.GUIDE_EN_SLUGS)) {
    assert.ok(urls.has(`${origin}/zh-tw/guides/${zhSlug}`), `sitemap missing zh guide ${zhSlug}`);
    assert.ok(urls.has(`${origin}/en/guides/${enSlug}`), `sitemap missing en guide ${enSlug}`);
    const enEntry = enGuideContentMod.enGuides.find((g) => g.slug === enSlug);
    assert.equal(enEntry?.zhSlug, zhSlug, `non-reciprocal GUIDE_EN_SLUGS <-> guides-en.json for ${zhSlug}`);
  }

  // Metro directory + all 117 stations reciprocal sitemap presence
  assert.ok(urls.has(`${origin}/metro`) && urls.has(`${origin}/en/metro`));
  const allStations = [...metroMod.getFoodStations(), ...metroMod.getShanghaiFoodStations()];
  for (const station of allStations) {
    assert.ok(urls.has(`${origin}/metro/${station.slug}`), `sitemap missing /metro/${station.slug}`);
    assert.ok(urls.has(`${origin}/en/metro/${station.slug}`), `sitemap missing /en/metro/${station.slug}`);
  }

  // All 6 new bilingual travel guides (Taipei + 5 EU/US) present in both locales with Apple Maps only
  const newTravelSlugs = [
    "taipei-raohe-vs-ningxia-night-market",
    "london-borough-vs-maltby-street-market",
    "nyc-flushing-vs-manhattan-chinatown-food-crawl",
    "rome-trastevere-vs-testaccio-food",
    "barcelona-boqueria-vs-santa-caterina-sant-antoni",
    "paris-le-marais-vs-canal-saint-martin-food",
  ];
  for (const slug of newTravelSlugs) {
    assert.ok(urls.has(`${origin}/zh-tw/travel/${slug}`), `sitemap missing /zh-tw/travel/${slug}`);
    assert.ok(urls.has(`${origin}/en/travel/${slug}`), `sitemap missing /en/travel/${slug}`);
    const guide = travelContentMod.enTravelGuides.find((g) => g.slug === slug);
    assert.ok(guide && !guide.enOnly, `travel guide ${slug} should be bilingual`);
    for (const place of guide.places ?? []) {
      assert.match(place.mapHref, /^https:\/\/maps\.apple\.com\//, `${slug} place ${place.nameEn} must use Apple Maps`);
    }
  }
});

test("launch-domino parity: zero stale 50-place claims across web HTML/JS/TSX surfaces and ?lang=en SSR works", async () => {
  const { isEnglishLandingLang, renderLandingHtml } = await import("../../lib/landing-ssr.mjs");
  const stale50Pattern = /50\s*(?:處|处|spots|places|家|個|个|軒|곳|か所|件)|50-place/i;

  const surfaces = [
    "public/landing/index.html",
    "public/landing/app.js",
    "public/trips/index.html",
    "public/trips/savvy-workspace.js",
    "public/trips/savvy-workspace-locale.js",
    "lib/legal-content.ts",
    "app/components/LegalDocumentView.tsx",
    "app/privacy/page.tsx",
    "app/terms/page.tsx",
    "app/TestList.tsx",
    "lib/site-content.ts",
  ];
  for (const relPath of surfaces) {
    const content = readFileSync(resolve(repoRoot, relPath), "utf8");
    assert.doesNotMatch(content, stale50Pattern, `stale 50-place claim found in ${relPath}`);
  }

  const baseHtml = readFileSync(resolve(repoRoot, "public/landing/index.html"), "utf8");
  for (const enParam of ["en", "EN", "en-US", " en-GB "]) {
    assert.equal(isEnglishLandingLang(enParam), true, `expected ${enParam} to resolve as English`);
    const enHtml = renderLandingHtml(baseHtml, enParam);
    assert.match(enHtml, /^<!doctype html>\s*<html lang="en">/i);
    assert.ok(enHtml.includes("<title>Savvy saved-place app: Keep food and travel finds on your map</title>"));
    assert.ok(enHtml.includes('<meta property="og:locale" content="en_US">'));
    assert.ok(enHtml.includes("Turn saved links into places you actually walk."));
    assert.doesNotMatch(enHtml, stale50Pattern);
  }

  for (const nonEnParam of [null, undefined, "", "zh", "zh-Hant", "ja", "ko", "fr"]) {
    assert.equal(isEnglishLandingLang(nonEnParam), false, `expected ${String(nonEnParam)} to stay default zh-Hant`);
    assert.equal(renderLandingHtml(baseHtml, nonEnParam), baseHtml);
  }
});
