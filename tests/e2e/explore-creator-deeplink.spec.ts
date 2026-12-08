import { expect, test } from "@playwright/test";

test.describe("Explore creator deep links and 0 B default mount", () => {
  test("default /explore mount fetches zero shard or full-pack JSON", async ({ page }) => {
    const assetRequests: string[] = [];
    await page.route("**/public/v0/places*", (route) => route.abort());
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/assets/explore/") || url.includes("/assets/social-places.public.json")) {
        assetRequests.push(url);
      }
    });

    await page.goto("/explore", { waitUntil: "networkidle" });
    await expect(page.locator(".explore-card")).toHaveCount(16);
    expect(assetRequests).toEqual([]);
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
    await expect(creatorChip).toBeVisible();
    await expect(page.locator(".explore-card")).toHaveCount(22);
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
    await expect(page.locator(".explore-card")).toHaveCount(16);
    expect(shardRequests).toEqual([]);
  });
});
