import { expect, test } from "@playwright/test";

const origin = "https://savvy.jeezlabs.io";
const markdown = { Accept: "text/markdown" };

test("homepage negotiates real representations, quality values, HEAD and 406", async ({ request }) => {
  for (const [accept, type, status] of [
    ["text/markdown", "text/markdown", 200],
    ["text/html", "text/html", 200],
    ["text/markdown;q=0.2,text/html;q=0.9", "text/html", 200],
    ["text/html;q=0.1,text/markdown;q=0.9", "text/markdown", 200],
    ["text/markdown;q=0,*/*;q=1", "text/html", 200],
    ["application/json", "text/plain", 406],
    ["text/html;q=0,text/markdown;q=0", "text/plain", 406],
  ] as const) {
    const response = await request.get("/", { headers: { Accept: accept } });
    expect(response.status(), accept).toBe(status);
    expect(response.headers()["content-type"], accept).toContain(type);
    if (type !== "text/html") {
      expect(response.headers().vary.toLowerCase().split(/,\s*/), accept).toContain("accept");
      expect(response.headers()["cache-control"], accept).toContain("no-store");
    } else {
      expect(response.headers()["cache-control"], accept).toContain("public");
      expect(response.headers()["cache-control"], accept).toContain("s-maxage=3600");
    }
    const body = await response.text();
    if (type === "text/markdown") { expect(body).toMatch(/^# Savvy/); expect(body).not.toContain("<!DOCTYPE"); }
    if (type === "text/html") expect(body).toMatch(/<!DOCTYPE html>/i);
  }
  const head = await request.head("/", { headers: markdown });
  expect(head.status()).toBe(200);
  expect(head.headers()["content-type"]).toContain("text/markdown");
  expect(await head.text()).toBe("");
});

test("missing pages preserve 404 and give agents recovery links without reflecting input", async ({ request }) => {
  for (const path of ["/__ora-missing-page", "/__ora-missing.html", "/__ora-missing.json", "/__ora-missing.txt", "/zh-tw/guides/not-a-guide", "/metro/not-a-station", "/p/private-fixture", "/about/extra", "/missing.md"]) {
    const response = await request.get(path, { headers: markdown });
    expect(response.status(), path).toBe(404);
    expect(response.headers()["content-type"]).toContain("text/markdown");
    expect(response.headers().vary).toMatch(/Accept/i);
    const body = await response.text();
    expect(body.length).toBeGreaterThan(20);
    expect(body).toContain(`${origin}/llms.txt`);
    expect(body).toContain(`${origin}/sitemap.xml`);
    expect(body).not.toContain("private-fixture");
  }
  const html = await request.get("/__ora-missing-page", { headers: { Accept: "text/html" } });
  expect(html.status()).toBe(404);
  expect(html.headers()["content-type"]).toContain("text/html");
});

test("every public sitemap page has raw HTML, canonical identity and matching Markdown", async ({ request }) => {
  test.setTimeout(120_000);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toMatch(/xml/);
  const urls = [...(await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  for (const path of ["/", "/about", "/contact", "/privacy", "/terms", "/support", "/docs", "/metro", "/zh-tw/guides"]) expect(urls).toContain(origin + path);
  const placeUrls = urls.filter(url => url.startsWith(`${origin}/place/`));
  const nonPlaceUrls = urls.filter(url => !url.startsWith(`${origin}/place/`));
  // Option A Store-Review Substance gate indexes high-substance store pages (~830) while excluding thin zero-click stubs.
  expect(placeUrls.length).toBeGreaterThanOrEqual(500);
  expect(placeUrls.length).toBeLessThanOrEqual(1400);
  // Core travel & metro hubs appear strictly before /place/* in /sitemap.xml.
  expect(urls.findIndex(url => url.startsWith(`${origin}/place/`))).toBe(nonPlaceUrls.length);
  // Split sitemaps partition /sitemap.xml cleanly into 5 disjoint child sitemaps listed in /sitemap-index.xml.
  const [indexSitemap, coreSitemap, travelSitemap, metroSitemap, postsSitemap, placesSitemap] = await Promise.all([
    request.get("/sitemap-index.xml"),
    request.get("/sitemap-core.xml"),
    request.get("/sitemap-travel.xml"),
    request.get("/sitemap-metro.xml"),
    request.get("/sitemap-posts.xml"),
    request.get("/sitemap-places.xml"),
  ]);
  for (const res of [indexSitemap, coreSitemap, travelSitemap, metroSitemap, postsSitemap, placesSitemap]) {
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(/xml/);
  }
  const indexLocs = [...(await indexSitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  expect(indexLocs).toEqual([
    `${origin}/sitemap-core.xml`,
    `${origin}/sitemap-travel.xml`,
    `${origin}/sitemap-metro.xml`,
    `${origin}/sitemap-posts.xml`,
    `${origin}/sitemap-places.xml`,
  ]);
  const extractLocs = async (res: Awaited<ReturnType<typeof request.get>>) =>
    [...(await res.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  const [coreUrls, travelUrls, metroUrls, postsUrls, splitPlaceUrls] = await Promise.all([
    extractLocs(coreSitemap),
    extractLocs(travelSitemap),
    extractLocs(metroSitemap),
    extractLocs(postsSitemap),
    extractLocs(placesSitemap),
  ]);
  const splitNonPlaceUrls = [...coreUrls, ...travelUrls, ...metroUrls, ...postsUrls];
  expect(splitNonPlaceUrls).toEqual(nonPlaceUrls);
  expect(splitPlaceUrls).toEqual(placeUrls);
  expect(new Set([...splitNonPlaceUrls, ...splitPlaceUrls]).size).toBe(urls.length);
  // Check every non-place URL plus a representative sample of verified /place/ URLs within test timeout.
  const urlsToFetch = [...nonPlaceUrls, ...placeUrls.slice(0, 10)];
  for (const url of urls) {
    expect(url).toMatch(/^https:\/\/savvy\.jeezlabs\.io\//);
  }
  const CONCURRENCY = 4;
  async function getWithKeepAliveRetry(path: string, options?: Parameters<typeof request.get>[1]) {
    try {
      return await request.get(path, options);
    } catch (error) {
      if (error instanceof Error && /ECONNRESET|socket hang up/i.test(error.message)) {
        return await request.get(path, options);
      }
      throw error;
    }
  }
  let cursor = 0;
  async function worker() {
    while (cursor < urlsToFetch.length) {
      const url = urlsToFetch[cursor++];
      const path = new URL(url).pathname;
      const [html, md, explicit] = await Promise.all([
        getWithKeepAliveRetry(path, { headers: { Accept: "text/html" } }),
        getWithKeepAliveRetry(path, { headers: markdown }),
        getWithKeepAliveRetry(path === "/" ? "/index.md" : `${path}.md`),
      ]);
      expect(html.status(), path).toBe(200);
      const body = await html.text();
      const canonical = body.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
      expect(canonical ? new URL(canonical).href : null, path).toBe(new URL(url).href);
      expect(body, path).toMatch(/<h1\b/);
      expect(body, path).not.toContain("sav-e-landing.vercel.app");
      expect(md.status(), path).toBe(200);
      expect(md.headers()["content-type"], path).toContain("text/markdown");
      expect(md.headers().vary, path).toMatch(/Accept/i);
      const text = await md.text();
      expect(text, path).toMatch(/^# .+/);
      expect(text.length, path).toBeGreaterThan(100);
      expect(explicit.status(), path).toBe(200);
      expect(await explicit.text(), path).toBe(text);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain(`Sitemap: ${origin}/sitemap-index.xml`);
  const instructions = await request.get("/llms.txt");
  expect(instructions.status()).toBe(200);
  const text = await instructions.text();
  expect(text).toMatch(/^# Savvy\n\n> /);
  expect(text).toContain("## Canonical entity");
  expect(text).toContain("## Machine interfaces");
  expect(text).toContain(`${origin}/api/mcp`);
  expect(text).not.toContain("savvy@muse.ai");
  expect(text).not.toContain("support@sav-e.app");
  for (const [, url] of text.matchAll(/\]\((https:\/\/savvy\.jeezlabs\.io[^)]+)\)/g)) {
    const response = await request.get(new URL(url).pathname);
    expect(response.status(), url).toBe(200);
    expect(response.headers()["content-type"], url).toContain(new URL(url).pathname === "/openapi.json" ? "application/json" : "text/markdown");
  }
  // Fixed-format files and public images must bypass page negotiation.
  for (const path of ["/og.png", "/icon.png", "/assets/icon.png", "/metro/images/01-xiaojudan/photos/biancheng-photo.webp"]) {
    const asset = await request.get(path, { headers: { Accept: "image/avif,image/webp,*/*;q=0.8" } });
    expect(asset.status()).toBe(200);
    expect(asset.headers()["content-type"]).toContain("image/");
  }
});

test("no-JS metro hub and trust pages expose meaningful content and metadata", async ({ browser }, testInfo) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: testInfo.project.use.baseURL, viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    const response = await page.goto("/metro");
    await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:\d+\/metro$/);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.locator("h1:visible")).not.toBeEmpty();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /^https:\/\/savvy\.jeezlabs\.io\/metro$/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${origin}/assets/savvy-share-monochrome.png`);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "website");
    await expect(page.locator('meta[name="keywords"]')).toHaveAttribute("content", /place memory/);
    await expect(page.locator('meta[name="keywords"]')).toHaveAttribute("content", /地點記憶/);
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("台北捷運美食");
    await expect(page.locator("#taipei .metro-line-section")).toHaveCount(6);
    await expect(page.locator("#taipei a.metro-station-card[href='/metro/shuanglian']").first()).toBeVisible();
    await expect(page.locator("a.metro-city-switch-link[href='/shanghai']")).toBeVisible();
    expect(await response!.text()).not.toContain("foodStations");
    const markdown = await page.request.get("/metro.md");
    expect(markdown.ok()).toBe(true);
    expect(await markdown.text()).toContain("https://savvy.jeezlabs.io/metro/shuanglian");
    // Reusing this no-JS WebKit page for another goto stalled in Linux CI.
    for (const width of [390, 1280]) {
      for (const path of ["/about", "/contact", "/privacy", "/docs"]) {
        const trust = await context.newPage();
        try {
          await trust.setViewportSize({ width, height: 844 });
          await trust.goto(path);
          expect((await trust.locator("main").innerText()).length, path).toBeGreaterThanOrEqual(500);
          expect(await trust.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} at ${width}`).toBe(true);
          if (path !== "/privacy") {
            const inner = await trust.locator("main").innerText();
            expect(inner).not.toContain("savvy@muse.ai");
            expect(inner).not.toContain("support@sav-e.app");
          }
        } finally {
          await trust.close();
        }
      }
    }
  } finally { await context.close(); }
});
