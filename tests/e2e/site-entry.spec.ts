import { expect, test } from "@playwright/test";
import { noHorizontalOverflow } from "./helpers";

const TAIPEI_HUB_H1 = "台北捷運美食";
const SHANGHAI_HUB_H1 = "上海地鐵美食攻略（2026）";

for (const width of [320, 1280]) {
  test(`the map-free metro hub and its navigation fit at ${width}px`, async ({ page }) => {
    const height = 800;
    await page.setViewportSize({ width, height });
    await page.goto("/metro");
    await expect(page.locator("main h1:visible")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(TAIPEI_HUB_H1);
    await expect(page.locator(".metro-search-panel")).toBeVisible();
    await expect(page.locator("#taipei .metro-line-section")).toHaveCount(6);
    await expect(page.locator(".map-stage, [data-testid='metro-map']")).toHaveCount(0);
    await expect(page.locator("a.download-entry, .hero-stk")).toHaveCount(0);
    await expect(page.locator("nav.top")).toHaveCount(1);
    await expect(page.locator("footer.site")).toHaveCount(1);
    await expect(page.locator('nav.top .editorial-tabs a[href="/?view=food"]')).toHaveText("探索");
    await expect(page.locator('nav.top .editorial-tabs a[href="/metro"]')).toHaveAttribute("aria-current", "page");
    await expect(page.locator('a.metro-city-switch-link[href="/shanghai"]')).toBeVisible();
    const langTrigger = page.locator("button[data-lang-trigger]");
    await expect(langTrigger).toHaveAttribute("data-lang-hydrated", "true");
    await langTrigger.press("Enter");
    await page.getByRole("option", { name: "English", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/metro$/);
    await expect(langTrigger).toHaveAttribute("data-lang-hydrated", "true");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator('nav.top .editorial-tabs a[href="/en?view=food"]')).toHaveText("Explore");
    await expect(page.locator('nav.top .editorial-tabs a[href="/en/metro"]')).toHaveText("Metro");
    await expect(page.locator('nav.top .editorial-tabs a[href="/en/travel"]')).toHaveText("Travel");
    await expect(page.locator('a.metro-city-switch-link[href="#shanghai"]')).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Metro food guide");
    await noHorizontalOverflow(page);
  });
}

test("native city and guide links work without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    await page.goto("/metro");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(TAIPEI_HUB_H1);
    await expect(page.locator('#taipei a.metro-station-card[href="/metro/shuanglian"]').first()).toBeVisible();
    await page.locator('a.metro-city-switch-link[href="/shanghai"]').click();
    await expect(page).toHaveURL(/\/shanghai$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHANGHAI_HUB_H1);
    await expect(page.locator('#shanghai a.metro-station-card[href="/metro/shanghai-yuyuan"]')).toBeVisible();
    await page.locator('a.guide-back[href="/metro"]').click();
    await expect(page).toHaveURL(/\/metro$/);
  } finally {
    await context.close();
  }
});
