import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

const ORIGIN = "https://savvy.jeezlabs.io";

// Verified places from lib/social-places.public.json
const VERIFIED_TAIPEI_SLUG = "svp_taipei_poi_509acb14"; // 寧夏夜市 (pre-built top 180)
const VERIFIED_CN_SLUG = "svp_shanghai_poi_544381ae"; // 小楊生煎 (pre-built top 180, CN_MAINLAND + China Survival Kit)
const VERIFIED_ISR_SLUG = "svp_shenzhen_poi_4367a304"; // 平安金融中心 (on-demand ISR outside top 180)

function getSampleTier3DirectorySlug(): string {
  const gzPath = join(process.cwd(), "lib", "places-directory.public.json.gz");
  const parsed = JSON.parse(gunzipSync(readFileSync(gzPath)).toString("utf8")) as {
    rows?: Array<[string, ...unknown[]]>;
  };
  const firstRow = parsed.rows?.[0];
  if (!firstRow || typeof firstRow[0] !== "string") {
    throw new Error("Could not read a sample Tier-3 directory slug");
  }
  return firstRow[0];
}

test("verified /place/[slug] renders SEO/GEO/AEO JSON-LD, 1:1 FAQ, .md endpoint, and Sakura 320px layout", async ({
  browser,
  request,
}, testInfo) => {
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: 320, height: 780 },
  });

  try {
    for (const [slug, expectChinaKit] of [
      [VERIFIED_TAIPEI_SLUG, false],
      [VERIFIED_CN_SLUG, true],
      [VERIFIED_ISR_SLUG, true],
    ] as const) {
      const page = await context.newPage();
      const response = await page.goto(`/place/${slug}`, { waitUntil: "domcontentloaded" });
      expect(response?.status(), slug).toBe(200);

      // Single H1 + canonical + Markdown alternate link
      await expect(page.locator("main h1:visible"), slug).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]'), slug).toHaveAttribute(
        "href",
        `${ORIGIN}/place/${slug}`,
      );
      await expect(page.locator('link[rel="alternate"][type="text/markdown"]'), slug).toHaveAttribute(
        "href",
        `${ORIGIN}/place/${slug}.md`,
      );

      // Sakura editorial light mode + white .guide-header + zero 320px horizontal overflow
      await expect(page.locator("body"), slug).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(page.locator("main .guide-header").first(), slug).toHaveCSS(
        "background-color",
        "rgb(255, 255, 255)",
      );
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, `${slug} at 320px`).toBeLessThanOrEqual(320);

      // JSON-LD presence, valid schema graph, zero fabricated ratings across all blocks, 1:1 FAQ parity
      const ldJsonRaws = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(ldJsonRaws.length, slug).toBeGreaterThanOrEqual(1);
      for (const raw of ldJsonRaws) {
        expect(raw, `${slug} must not fabricate aggregateRating`).not.toContain("aggregateRating");
        expect(raw, `${slug} must not fabricate ratingValue`).not.toContain("ratingValue");
      }
      const parsedBlocks = ldJsonRaws.map((raw) => JSON.parse(raw) as Record<string, unknown>);
      const schema = parsedBlocks.find((block) => Array.isArray(block["@graph"])) as
        | { "@graph": Array<Record<string, unknown>> }
        | undefined;
      expect(schema, slug).toBeTruthy();
      const graph = schema!["@graph"];
      expect(Array.isArray(graph), slug).toBe(true);
      expect(graph.some((n) => n["@type"] === "BreadcrumbList"), slug).toBe(true);
      const faqNode = graph.find((n) => n["@type"] === "FAQPage") as
        | { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> }
        | undefined;
      expect(faqNode, slug).toBeTruthy();

      const visibleQuestions = await page.locator(".explore-faq__q").allTextContents();
      const visibleAnswers = await page.locator(".explore-faq__a").allTextContents();
      expect(visibleQuestions.length, slug).toBe(faqNode!.mainEntity.length);
      for (let i = 0; i < visibleQuestions.length; i++) {
        expect(visibleQuestions[i].trim(), `${slug} FAQ Q${i}`).toBe(faqNode!.mainEntity[i].name);
        expect(visibleAnswers[i].trim(), `${slug} FAQ A${i}`).toBe(
          faqNode!.mainEntity[i].acceptedAnswer.text,
        );
      }

      // China Survival Kit rendered on Mainland China places
      if (expectChinaKit) {
        await expect(page.locator(".cn-kit"), slug).toBeVisible();
      } else {
        await expect(page.locator(".cn-kit"), slug).toHaveCount(0);
      }

      // Markdown endpoints (.md + Accept: text/markdown)
      const mdRes = await request.get(`/place/${slug}.md`);
      expect(mdRes.status(), `${slug}.md`).toBe(200);
      expect(mdRes.headers()["content-type"], `${slug}.md`).toContain("text/markdown");
      const mdText = await mdRes.text();
      expect(mdText, `${slug}.md`).toMatch(/^# .+/);
      expect(mdText, `${slug}.md`).toContain(`${ORIGIN}/place/${slug}`);

      const negotiated = await request.get(`/place/${slug}`, {
        headers: { Accept: "text/markdown" },
      });
      expect(negotiated.status(), `negotiated ${slug}`).toBe(200);
      expect(await negotiated.text(), `negotiated ${slug}`).toBe(mdText);

      await page.close();
    }
  } finally {
    await context.close();
  }
});

test("unknown slugs and Tier-3 directory_only slugs strictly return HTTP 404 on HTML and .md", async ({
  request,
}) => {
  const tier3Slug = getSampleTier3DirectorySlug();
  const nonIndexableSlugs = ["definitely-not-a-real-place-xyz", tier3Slug];

  for (const slug of nonIndexableSlugs) {
    const htmlRes = await request.get(`/place/${slug}`, {
      headers: { Accept: "text/html" },
    });
    expect(htmlRes.status(), `HTML /place/${slug}`).toBe(404);

    const mdRes = await request.get(`/place/${slug}.md`);
    expect(mdRes.status(), `MD /place/${slug}.md`).toBe(404);

    const negotiated = await request.get(`/place/${slug}`, {
      headers: { Accept: "text/markdown" },
    });
    expect(negotiated.status(), `negotiated /place/${slug}`).toBe(404);
  }
});

test("verified cards on /explore/taipei link cleanly to /place/[slug]", async ({ page }) => {
  const res = await page.goto("/explore/taipei", { waitUntil: "domcontentloaded" });
  expect(res?.status()).toBe(200);
  const placeLinks = page.locator('article.explore-card a[href^="/place/svp_"]');
  const count = await placeLinks.count();
  expect(count).toBeGreaterThan(0);
  const firstHref = await placeLinks.first().getAttribute("href");
  expect(firstHref).toMatch(/^\/place\/svp_/);
});
