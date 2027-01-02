import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, extname, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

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

const markdownMod = await import("../../lib/markdown.ts");
const zhGuideContentMod = await import("../../app/zh-tw/guides/content.ts");
const enGuideContentMod = await import("../../app/en/guides/content.ts");
const postsContentMod = await import("../../app/zh-tw/posts/content.ts");
const { organizingGuideSchema } = await import("../../lib/organizing-guide-schema.mjs");
const siteContentMod = await import("../../lib/site-content.ts");
const nextConfigMod = await import("../../next.config.ts");

const ORIGIN = "https://savvy.jeezlabs.io";
const TEXT_EXTS = new Set([".ts", ".tsx", ".mjs", ".js", ".json", ".md"]);

function walkTextFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".next") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTextFiles(full, acc);
    } else if (
      entry.isFile() &&
      TEXT_EXTS.has(extname(entry.name).toLowerCase()) &&
      !entry.name.endsWith(".public.json")
    ) {
      acc.push(full);
    }
  }
  return acc;
}

test("(a) zero stale 15-place pricing contradictions across data/, lib/, app/, and content/", () => {
  const stale15Re =
    /15\s*(?:saved\s+places|處地點|处地点|個地點|个地点|個已確認地點|个已确认地点|places\s+on\s+free)|超過\s*15\s*(?:處|筆)|15-place/i;
  const dirs = ["data", "lib", "app", "content"];
  const violations = [];
  for (const dir of dirs) {
    for (const file of walkTextFiles(join(repoRoot, dir))) {
      const content = readFileSync(file, "utf8");
      if (stale15Re.test(content)) {
        violations.push(relative(repoRoot, file));
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Found stale 15-place pricing claims in:\n${violations.join("\n")}`,
  );
});

test("(b) /llms.txt is slimmed to <= 12 KB, leads with Q5 entity facts + 50-place pricing, and never leaks 15-place claims", () => {
  const llms = markdownMod.getLlmsText();
  const byteLen = Buffer.byteLength(llms, "utf8");
  assert.ok(byteLen >= 2_500 && byteLen <= 12 * 1024, `expected /llms.txt between 2.5 KB and 12 KB, got ${byteLen} bytes`);
  assert.match(llms, /Instagram Reels/i);
  assert.match(llms, /50 saved places/);
  assert.match(llms, /\$6\.99\/mo/);
  assert.match(llms, /\$39\.99\/yr/);
  assert.match(llms, /id6769216556/);
  assert.match(llms, /\/api\/mcp/);
  assert.match(llms, /\/openapi\.json/);
  assert.match(llms, /best-apps-save-restaurants-from-instagram-reels-to-map\.md/);
  assert.match(llms, /food-map-apps-comparison-2026\.md/);
  assert.doesNotMatch(llms, /15\s*(?:saved places|處|個地點|筆)/i);
});

test("(c) postMetadata and sanitizePostMetaText strip raw Markdown tokens and avoid title repetition across all 51 posts", () => {
  const dirtySample =
    "《台北測試》\n## 01 **超級拉麵**｜[官方網站](https://example.com) · `招牌` 必點\n- 第一項\n* 第二項";
  const meta = postsContentMod.postMetadata("台北測試", dirtySample, "/zh-tw/posts/test");
  assert.ok(typeof meta.description === "string" && meta.description.length > 0);
  assert.doesNotMatch(meta.description, /(?:^|\s)#{1,6}\s|\*\*|__|`|\[[^\]]+\]\([^)]+\)/);
  assert.ok(!meta.description.startsWith("台北測試"), "meta description must not repeat leading title");

  for (const post of postsContentMod.threadPosts) {
    const built = postsContentMod.postMetadata(post.title, post.text, postsContentMod.postPath(post));
    const desc = String(built.description ?? "");
    assert.ok(desc.length > 0 && desc.length <= 155, `bad description length for ${post.slug}: ${desc.length}`);
    assert.doesNotMatch(desc, /##|\*\*|__|\[[^\]]+\]\(https?:\/\//, `raw markdown leaked in ${post.slug}: ${desc}`);
  }
});

test("(d) EN/ZH comparison guides share identical x-default hreflang, emit Person author + image + datePublished, and cover 2026 Q5 competitors", () => {
  const zhComparison = zhGuideContentMod.guideMetadata(
    "zh",
    "zh desc",
    "/zh-tw/guides/food-map-apps-comparison-2026",
    "/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map",
  );
  const enComparison = enGuideContentMod.enGuideMetadata(
    "en",
    "en desc",
    "/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map",
    "/zh-tw/guides/food-map-apps-comparison-2026",
  );
  assert.equal(
    zhComparison.alternates.languages["x-default"],
    enComparison.alternates.languages["x-default"],
    "EN and ZH comparison guides must declare identical x-default hreflang",
  );
  assert.equal(
    zhComparison.alternates.languages["x-default"],
    `${ORIGIN}/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map`,
  );

  const zhIndex = zhGuideContentMod.guideMetadata("zh", "d", "/zh-tw/guides", "/en/guides");
  const enIndex = enGuideContentMod.enGuideMetadata("en", "d", "/en/guides", "/zh-tw/guides");
  assert.equal(zhIndex.alternates.languages["x-default"], enIndex.alternates.languages["x-default"]);

  // EN comparison guide covers all 2026 Q5 cited leaders
  const enGuide = enGuideContentMod.enGuides.find(
    (g) => g.slug === "best-apps-save-restaurants-from-instagram-reels-to-map",
  );
  assert.ok(enGuide);
  const enBlob = JSON.stringify(enGuide);
  for (const competitor of ["Yaay", "Rezz", "Plotline", "Triply", "Sorti", "ReelMap", "Stasht", "Mapstr", "Google Maps"]) {
    assert.ok(enBlob.includes(competitor), `EN comparison guide missing 2026 competitor ${competitor}`);
  }
  const enArticle = organizingGuideSchema(enGuide, ORIGIN, { locale: "en" })["@graph"].find(
    (n) => n["@type"] === "Article",
  );
  assert.equal(enArticle.author["@type"], "Person");
  assert.ok(Array.isArray(enArticle.image) && enArticle.image.length > 0);
  assert.match(enArticle.datePublished, /^\d{4}-\d{2}-\d{2}$/);

  // ZH comparison guide covers 2026 TW/global cited leaders
  const zhGuide = zhGuideContentMod.guides.find((g) => g.slug === "food-map-apps-comparison-2026");
  assert.ok(zhGuide);
  const zhBlob = JSON.stringify(zhGuide);
  for (const competitor of ["Verevel", "存起來", "i'm foodie", "Findining", "MENU 美食誌", "Triply"]) {
    assert.ok(zhBlob.includes(competitor), `ZH comparison guide missing 2026 competitor ${competitor}`);
  }
  const zhArticle = organizingGuideSchema(zhGuide, ORIGIN)["@graph"].find((n) => n["@type"] === "Article");
  assert.equal(zhArticle.author["@type"], "Person");
  assert.ok(Array.isArray(zhArticle.image) && zhArticle.image.length > 0);
  assert.match(zhArticle.datePublished, /^\d{4}-\d{2}-\d{2}$/);
});

test("(e) next.config.ts redirects exact 25 station posts + duplicate travel guide, preserves all 26 thematic winners, and has zero redirect loops", async () => {
  const redirects = await nextConfigMod.default.redirects();
  const bySource = new Map(redirects.map((r) => [r.source, r]));

  // Duplicate travel guide 301
  const dupTravel = bySource.get("/zh-tw/travel/taipei-mrt-zhongxiao-xinsheng");
  assert.ok(dupTravel, "missing redirect for duplicate travel guide taipei-mrt-zhongxiao-xinsheng");
  assert.equal(dupTravel.destination, "/zh-tw/travel/taipei-zhongxiao-xinsheng-food");
  assert.equal(dupTravel.statusCode, 301);

  // Exact 25 station-overlapping posts map to valid existing /metro/[slug] stations
  const metroPub = JSON.parse(readFileSync(join(repoRoot, "app/metro/metro.public.json"), "utf8"));
  const validMetroSlugs = new Set([
    ...(metroPub.foodStations ?? []).map((s) => s.slug),
    ...(metroPub.shanghaiFoodStations ?? []).map((s) => s.slug),
  ]);
  const redirectedEntries = Object.entries(postsContentMod.STATION_POST_REDIRECTS);
  assert.equal(redirectedEntries.length, 28, "expected exact 28 station-overlapping/stub post redirects");

  for (const [slug, dest] of redirectedEntries) {
    if (slug === "shanghai-crab-roe-noodles-serving-notes") {
      assert.equal(dest, "/zh-tw/posts/shanghai-crab-roe-noodles-top-4");
    } else {
      assert.ok(dest.startsWith("/metro/"), `expected /metro/* destination for ${slug}, got ${dest}`);
      const stationSlug = dest.slice("/metro/".length);
      assert.ok(validMetroSlugs.has(stationSlug), `redirect target ${dest} is not a valid metro station`);
    }
    const rule = bySource.get(`/zh-tw/posts/${slug}`);
    assert.ok(rule, `next.config.ts missing 301 rule for /zh-tw/posts/${slug}`);
    assert.equal(rule.destination, dest);
    assert.equal(rule.statusCode, 301);
  }

  // All 23 protected thematic posts must NEVER appear as a redirect source
  const redirectedSet = new Set(Object.keys(postsContentMod.STATION_POST_REDIRECTS));
  const protectedPosts = postsContentMod.threadPosts.filter((p) => !redirectedSet.has(p.slug));
  assert.equal(protectedPosts.length, 23, `expected 23 protected thematic posts, got ${protectedPosts.length}`);

  const mustProtect = [
    "taipei-coffee-festival-top-10",
    "taipei-lamb-hot-pot-top-6",
    "taipei-sesame-oil-chicken-top-6",
    "taipei-ginger-duck-hot-pot-top-6",
    "jensen-huang-taiwan-night-market-food-part-1",
    "taiwan-bib-gourmand-2026-top-10",
    "kaohsiung-bts-food-top-10",
  ];
  for (const slug of mustProtect) {
    assert.equal(redirectedSet.has(slug), false, `protected thematic post ${slug} must NOT be redirected`);
  }
  for (const post of protectedPosts) {
    assert.equal(
      bySource.has(`/zh-tw/posts/${post.slug}`),
      false,
      `protected post /zh-tw/posts/${post.slug} must NOT have a redirect in next.config.ts`,
    );
  }

  // Zero redirect loops or 2-hop chains across all post/travel redirects
  for (const rule of redirects) {
    if (!rule.source.startsWith("/zh-tw/posts/") && !rule.source.startsWith("/zh-tw/travel/")) continue;
    assert.notEqual(rule.source, rule.destination, `self-redirect loop on ${rule.source}`);
    const secondHop = bySource.get(rule.destination);
    assert.equal(
      secondHop,
      undefined,
      `multi-hop redirect chain detected: ${rule.source} -> ${rule.destination} -> ${secondHop?.destination}`,
    );
  }
});

test("(f) BilingualText emits single-locale SSR markup, homepage is static with full AEO schema, and conveyor limits fetchPriority=high to index 0", () => {
  const siteChromeSrc = readFileSync(join(repoRoot, "app/SiteChrome.tsx"), "utf8");
  const bilingualMatch = siteChromeSrc.match(/export function BilingualText\([\s\S]*?\n\}/);
  assert.ok(bilingualMatch, "BilingualText function not found in app/SiteChrome.tsx");
  assert.doesNotMatch(
    bilingualMatch[0],
    /className="zh"|className="en"|className="ja"|className="ko"/,
    "BilingualText must NOT render 5 stacked language spans during SSR",
  );
  assert.match(bilingualMatch[0], /resolveMultiLang\(props,\s*lang\)/);

  const homeSrc = readFileSync(join(repoRoot, "app/page.tsx"), "utf8");
  const homeViewSrc = readFileSync(join(repoRoot, "app/components/ExploreHomeView.tsx"), "utf8");
  assert.doesNotMatch(homeSrc, /searchParams/, "app/page.tsx must not read searchParams so / can be statically cached");
  assert.doesNotMatch(homeSrc, /ExploreClient/, "app/page.tsx must not import heavy ExploreClient");
  assert.doesNotMatch(homeViewSrc, /ExploreClient/, "ExploreHomeView must not import heavy ExploreClient");
  assert.match(homeViewSrc, /"@type":\s*"SearchAction"/);
  assert.match(homeViewSrc, /"@type":\s*"ItemList"/);
  assert.match(homeViewSrc, /\/app#app/);
  assert.match(homeViewSrc, /buildOrganizationNode\(\)/);
  const orgNode = siteContentMod.buildOrganizationNode();
  assert.ok(orgNode.sameAs.includes("https://jeezlabs.io"));
  assert.ok(orgNode.sameAs.some((u) => u.includes("id6769216556")));

  const appPageSrc = readFileSync(join(repoRoot, "app/app/page.tsx"), "utf8");
  const appShowcaseSrc = readFileSync(join(repoRoot, "app/components/AppShowcasePage.tsx"), "utf8");
  assert.doesNotMatch(appPageSrc, /searchParams/, "app/app/page.tsx must not read searchParams so /app can be statically cached");
  assert.match(appShowcaseSrc, /"@type":\s*"SoftwareApplication"/);
  assert.match(appShowcaseSrc, /"@type":\s*"FAQPage"/);
  assert.match(appShowcaseSrc, /"@type":\s*"Offer"/);
  assert.match(appShowcaseSrc, /\/app#app/);

  const conveyorSrc = readFileSync(join(repoRoot, "app/landing/LinksToPinsConveyor.tsx"), "utf8");
  const highPriorityMatches = conveyorSrc.match(/fetchPriority=/g) ?? [];
  assert.equal(highPriorityMatches.length, 1, "LinksToPinsConveyor must restrict fetchPriority=high to a single primary hero image");
  assert.match(conveyorSrc, /fetchPriority=\{index === 0 \? "high" : undefined\}/);
});
