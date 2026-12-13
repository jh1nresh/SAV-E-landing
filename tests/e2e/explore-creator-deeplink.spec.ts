import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

const PAGE_SIZE = 24;

function expectedFirstPageCountForCreator(creatorId: string): number {
  const pack = JSON.parse(
    readFileSync(resolve(process.cwd(), "lib/social-places.public.json"), "utf8"),
  ) as { social_links?: Array<{ creator_id?: string; trust_tier?: string; savvy_place_id?: string }> };
  const placeIds = new Set(
    (pack.social_links ?? [])
      .filter((l) => l.creator_id === creatorId && l.trust_tier !== "quarantine" && l.savvy_place_id)
      .map((l) => l.savvy_place_id),
  );
  return Math.min(PAGE_SIZE, placeIds.size);
}

test.describe("Explore creator deep links, live search API, and 0 B default mount", () => {
  test("default /explore mount fetches zero shard or full-pack JSON and opens with fill-in-the-blank sentence + Trust Lens", async ({ page }) => {
    const assetRequests: string[] = [];
    await page.route("**/public/v0/places*", (route) => route.abort());
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/assets/explore/") || url.includes("/assets/social-places.public.json")) {
        assetRequests.push(url);
      }
    });

    await page.goto("/explore", { waitUntil: "networkidle" });
    await expect(page.locator(".explore-card")).toHaveCount(0);
    await expect(page.locator(".explore-sentence")).toBeVisible();
    await expect(page.locator(".savvy-globe")).toHaveCount(0);
    await expect(page.locator(".trust-lens-card")).toBeVisible();
    await expect(page.locator(".explore-atlas-card")).toHaveCount(8);
    expect(assetRequests).toEqual([]);

    // Switching Trust Lens to MCP / API renders live JSON protocol preview and /docs link
    await page.locator(".trust-lens__tab", { hasText: "MCP / API" }).click();
    await expect(page.locator(".trust-lens__code")).toContainText("savvy_verify_place");
    await expect(page.locator('.trust-lens__docs-link[href="/docs"]')).toBeVisible();
    await page.locator(".trust-lens__tab").first().click();

    // Opening the City blank popover lets the visitor pick a city without leaving resting state
    await page.locator(".explore-blank--city").click();
    await expect(page.locator("#explore-city-popover")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#explore-city-popover")).toHaveCount(0);

    // Focusing the live inline blank opens 5 examples; typing queries live /api/v1/places/search
    await page.locator(".explore-blank-input").click();
    await expect(page.locator("#explore-query-popover .explore-example-btn")).toHaveCount(5);
    await page.locator("#explore-query-popover .explore-example-btn", { hasText: "寧夏夜市" }).click();
    await expect(page.locator(".explore-card").first()).toBeVisible();
    await expect(page.locator(".explore-card__title").first()).toContainText("寧夏夜市");

    await page.locator(".explore-reset-btn").click();
    await expect(page.locator(".explore-card")).toHaveCount(0);
    await expect(page.locator(".explore-sentence")).toBeVisible();

    // Unlisted shop query shows graceful unverified fallback + Savvy App CTA instead of a dead end
    const blankInput = page.locator(".explore-blank-input");
    await blankInput.fill("不存在的測試神秘拉麵店xyz999");
    await blankInput.press("Enter");
    await expect(page.locator(".explore-unverified")).toBeVisible();
    await expect(page.locator(".explore-unverified__actions a.explore-card__save-btn")).toBeVisible();
  });

  test("non-top-24 creator deep link (/explore?creator=0106_rose) resolves and fetches only its city shard", async ({ page }) => {
    const assetRequests: string[] = [];
    await page.route("**/public/v0/places*", (route) => route.abort());
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/assets/explore/") || url.includes("/assets/social-places.public.json")) {
        assetRequests.push(new URL(url).pathname);
      }
    });

    await page.goto("/explore?creator=0106_rose", { waitUntil: "networkidle" });

    const creatorChip = page.locator(".explore-pill[aria-pressed='true']", {
      hasText: "@0106_rose",
    });
    await expect(creatorChip).toBeVisible();
    await expect(page.locator(".explore-card")).toHaveCount(2);
    await expect(page.locator(".explore-card__title")).toContainText([
      "玉冠嫩仙草",
      "張雨生故事館",
    ]);

    expect(assetRequests).toContain("/assets/explore/creator-cities.json");
    expect(assetRequests).toContain("/assets/explore/penghu.json");
    expect(assetRequests).not.toContain("/assets/social-places.public.json");
    expect(assetRequests.filter((p) => p.startsWith("/assets/explore/") && p !== "/assets/explore/creator-cities.json")).toEqual([
      "/assets/explore/penghu.json",
    ]);
  });

  test("top-24 creator deep link (/explore?creator=fattsai) loads all creator city shards beyond the 16 SSR cards", async ({ page }) => {
    const assetRequests: string[] = [];
    await page.route("**/public/v0/places*", (route) => route.abort());
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/assets/explore/") || url.includes("/assets/social-places.public.json")) {
        assetRequests.push(new URL(url).pathname);
      }
    });

    await page.goto("/explore?creator=fattsai", { waitUntil: "networkidle" });

    const creatorChip = page.locator(".explore-pill[aria-pressed='true']", {
      hasText: "@fattsai",
    });
    const expectedCount = expectedFirstPageCountForCreator("fattsai");
    expect(expectedCount).toBeGreaterThan(16);
    await expect(creatorChip).toBeVisible();
    await expect(page.locator(".explore-card")).toHaveCount(expectedCount);
    expect(assetRequests).toContain("/assets/explore/creator-cities.json");
    expect(assetRequests).toContain("/assets/explore/kaohsiung.json");
    expect(assetRequests).not.toContain("/assets/social-places.public.json");
  });

  test("prototype-key creator param (/explore?creator=__proto__) fails safely with zero city shards fetched", async ({ page }) => {
    const shardRequests: string[] = [];
    await page.route("**/public/v0/places*", (route) => route.abort());
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/assets/explore/") && !url.endsWith("/creator-cities.json")) {
        shardRequests.push(new URL(url).pathname);
      }
    });

    await page.goto("/explore?creator=__proto__", { waitUntil: "networkidle" });
    await expect(page.locator(".explore-card")).toHaveCount(0);
    await expect(page.locator(".explore-atlas-card")).toHaveCount(8);
    expect(shardRequests).toEqual([]);
  });

  test("consumer editorial /explore opens with fill-in-the-blank sentence + Trust Lens + city atlas and reveals live search results on submit", async ({ page }) => {
    await page.route("**/public/v0/places*", (route) => route.abort());
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/explore", { waitUntil: "networkidle" });
      await expect(page.locator("aside.workspace-sidebar")).toHaveCount(0);
      await expect(page.locator(".fui-card-stack, .fui-map, .fui-id-card")).toHaveCount(0);
      await expect(page.locator(".explore-card")).toHaveCount(0);
      await expect(page.locator(".trust-lens-card")).toBeVisible();
      await expect(page.locator(".explore-atlas-card")).toHaveCount(8);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `/explore overflow at ${width}px`).toBeLessThanOrEqual(0);
      if (width === 1280) {
        const firstAtlasBox = await page.locator(".explore-atlas-card").first().boundingBox();
        expect(
          firstAtlasBox && firstAtlasBox.y < 760,
          "first .explore-atlas-card must be visible above the fold at 1280x800",
        ).toBe(true);

        const blankInput = page.locator(".explore-blank-input");
        await blankInput.fill("牛肉麵");
        await blankInput.press("Enter");
        await expect(page.locator(".explore-card").first()).toBeVisible();
        await expect
          .poll(
            async () => (await page.locator(".explore-card").first().boundingBox())?.y ?? Infinity,
            { message: "first search result .explore-card must be visible above the fold at 1280x800" },
          )
          .toBeLessThan(760);
      }
    }
  });
});
