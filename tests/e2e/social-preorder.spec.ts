import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

test.beforeEach(async ({ page, baseURL }) => {
  await page.route("**/*", route => {
    const req = route.request();
    return req.method() === "GET" && req.url().startsWith(baseURL + "/")
      ? route.continue() : route.abort();
  });
});

test("a new social source replaces the previous campaign in the same tab", async ({ page }) => {
  await page.goto("/threads?utm_source=instagram&utm_medium=story&utm_campaign=map&utm_content=01");
  await page.waitForFunction(() => sessionStorage.getItem("savvy_aff_attr_v1")?.includes("instagram"));
  await page.goto("/threads?utm_source=threads&utm_campaign=trip");
  await page.waitForFunction(() => sessionStorage.getItem("savvy_aff_attr_v1")?.includes("threads"));
  const stored = await page.evaluate(() => JSON.parse(sessionStorage.getItem("savvy_aff_attr_v1")!));
  expect(stored).toEqual({ utm_source: "threads", utm_campaign: "trip" });
});

test("the map list and an attributed store link share the first mobile screen", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { __SAVVY_APP_STORE_PROVIDER_TOKEN: "123456789" });
    document.addEventListener("click", e => e.preventDefault(), true);
    window.addEventListener("savvy:app_store_click", e => {
      const data = (e as CustomEvent).detail;
      document.body.dataset.outbound = [data.surface, data.apple_ct].join("/");
    });
  });
  await page.goto("/threads?utm_source=threads&utm_medium=bio&utm_campaign=map");
  await page.waitForFunction(() => sessionStorage.getItem("savvy_aff_attr_v1")?.includes("threads"));
  const link = page.locator('.th-hero a[data-swap="appstore-url"]');
  await expect(link).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".th-card").first()).toBeInViewport({ ratio: 1 });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-outbound", "threads_hero/threads_map");
  const url = new URL((await link.getAttribute("href"))!);
  expect(url.hostname).toBe("apps.apple.com");
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ ct: "threads_map", pt: "123456789", mt: "8" });
});
