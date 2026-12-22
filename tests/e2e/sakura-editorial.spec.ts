import { expect, test, type Page } from "@playwright/test";

// In WebKit a backdrop filter creates a compositing layer for every tag,
// including those on offscreen cards with plain backgrounds.
async function expectFlatCardTags(page: Page) {
  const filters = await page.locator(".guide-card-tag").evaluateAll(tags =>
    tags.map(tag => getComputedStyle(tag).backdropFilter),
  );
  expect(filters.length).toBeGreaterThan(0);
  expect([...new Set(filters)]).toEqual(["none"]);
}

test("all six homepage resources use the Sakura reading layout, including article pages", async ({ browser }, testInfo) => {
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: 320, height: 780 },
    javaScriptEnabled: false,
  });
  try {
    const paths = ["/zh-tw/travel", "/zh-tw/posts", "/zh-tw/guides", "/metro", "/privacy", "/support"];
    const home = await context.newPage();
    await home.goto("/");
    for (const path of paths) await expect(home.locator(`footer.site a[href="${path}"]`)).toBeVisible();
    for (const path of [...paths.filter(path => path !== "/metro"), "/zh-tw/travel/paris-eiffel-tower-tickets", "/zh-tw/posts/DgKYy3EDGw0", "/zh-tw/guides/instagram-restaurants-to-map", "/metro/xiaojudan", "/metro/shuanglian", "/about", "/contact", "/docs"]) {
      const page = await context.newPage();
      const response = await page.goto(path);
      expect(response?.ok(), path).toBe(true);
      await expect(page.locator("main h1:visible"), path).toHaveCount(1);
      await expect(page.locator("nav.top .brand img.brand-icon")).toHaveAttribute("src", "/icon.png");
      const menu = page.locator("nav.top .mobile-nav");
      const exploreLink = menu.getByRole("link", { name: "探索", exact: true });
      await expect(page.locator("nav.top .editorial-tabs")).toBeHidden();
      await expect(exploreLink).toBeHidden();
      await menu.locator("summary").press("Enter");
      await expect(exploreLink).toHaveAttribute("href", "/?view=food");
      await expect(exploreLink).toBeVisible();
      await menu.locator("summary").press("Enter");
      await expect(exploreLink).toBeHidden();
      await expect(page.locator("body"), path).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(page.locator("main :is(.guide-header,h1.h):visible").first(), path).toHaveCSS("background-color", "rgb(255, 255, 255)");
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
      if (path === "/zh-tw/travel/paris-eiffel-tower-tickets") {
        const table = page.locator(".guide-table-scroll").first();
        await expect(table.getByRole("table")).toBeVisible();
        await table.focus();
        await expect(table).toBeFocused();
        expect(await table.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
      }
      await page.close();
    }
  } finally {
    await context.close();
  }
});

test("Sakura dark mode carries between travel guides and /explore?tab=planner", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/zh-tw/travel");
  await expectFlatCardTags(page);
  await page.getByRole("switch", { name: "深色模式" }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(10, 10, 10)");
  await expectFlatCardTags(page);
  await page.goto("/explore?tab=planner");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".theme-switch")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator('[data-explore-panel="planner"]')).toBeVisible();
});

test("both city metro hubs keep Sakura controls and dark mode on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  for (const [path, sibling] of [
    ["/metro", "/shanghai"],
    ["/shanghai", "/metro"],
  ] as const) {
    await page.goto(path);
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.locator("nav.top .mobile-nav")).toBeVisible();
    await expect(page.locator('nav.top .editorial-tabs a[href="/metro"]')).toHaveAttribute("aria-current", "page");
    await expect(page.locator(`a.metro-city-switch-link[href="${sibling}"]`)).toBeVisible();
    await expect(page.locator("footer.site")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
  await page.goto("/zh-tw/travel");
  await page.locator("nav.top .mobile-nav summary").click();
  await page.locator("nav.top .mobile-nav-theme").click();
  await page.goto("/metro");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(10, 10, 10)");
  await page.goto("/shanghai");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(10, 10, 10)");
  await page.goto("/trips/pocket-city/Taipei/index.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(10, 10, 10)");
  await expect(page.locator(".top")).toHaveCSS("background-color", "rgb(20, 20, 20)");
  await expect(page.locator(".tools")).toHaveCSS("background-color", "rgb(20, 20, 20)");
  await expect(page.locator(".tools .tool").last()).toHaveCSS("color", "rgb(245, 245, 247)");
});

test("native editorial controls work cleanly without decorative sakuga-vfx overhead", async ({ page }) => {
  await page.goto("/metro/shuanglian");
  const source = page.locator("#shop-atian summary");
  await source.press("Enter");
  await expect(page.locator("#shop-atian details")).toHaveAttribute("open", "");
  // Decorative sakuga-vfx / sakura-effects.js are intentionally removed from global RootLayout for CWV.
  await expect(page.locator("canvas.sakuga-fx")).toHaveCount(0);
  await expect(page.locator('script[src*="sakuga-vfx"], script[src*="sakura-effects"]')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await source.press("Enter");
  await expect(page.locator("#shop-atian details")).toHaveAttribute("open", "");
  await expect(page.locator("canvas.sakuga-fx")).toHaveCount(0);
});

test("Sakura styles the credits and the missing-page screen", async ({ page }) => {
  await page.goto("/trips/savvy-media-credits.html");
  await expect(page.locator("h1")).toHaveCSS("background-color", "rgb(244, 244, 245)");
  const missing = await page.goto("/not-a-savvy-page");
  expect(missing?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveText("找不到這個頁面");
  await expect(page.getByRole("link", { name: /回到 Savvy 首頁/ })).toHaveAttribute("href", "/");
});

test("all 5 languages keep editorial tabs the same dimensions without clipping", async ({ page }) => {
  const tabs = page.locator("nav.top .editorial-tabs");
  const dimensions = () => tabs.evaluate(el => {
    const { width, height } = el.getBoundingClientRect();
    return { width, height, cells: [...el.querySelectorAll("a")].map(link => {
      const bounds = link.getBoundingClientRect();
      const label = document.createRange();
      label.selectNodeContents(link);
      const text = label.getBoundingClientRect();
      return {
        width: bounds.width,
        height: bounds.height,
        fits: text.left >= bounds.left && text.right <= bounds.right,
      };
    }) };
  });
  await page.goto("/zh-tw/posts");
  await expectFlatCardTags(page);
  const langTrigger = page.locator("button[data-lang-trigger]");
  const selectLanguage = async (optName: string, expectedUrl: RegExp, metroLabel: string) => {
    await expect(langTrigger).toHaveAttribute("data-lang-hydrated", "true");
    await langTrigger.click();
    await page.getByRole("option", { name: optName, exact: true }).click();
    await expect(page).toHaveURL(expectedUrl);
    await expect(langTrigger).toHaveAttribute("data-lang-hydrated", "true");
    await expect(tabs.getByRole("link", { name: metroLabel, exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
  };

  // Regression guard: selecting the active language on /zh-tw/posts must not reload the page.
  await page.evaluate(() => {
    (window as unknown as { __savvySameLangStay?: number }).__savvySameLangStay = 1;
  });
  for (const width of [801, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await selectLanguage("繁體中文", /\/zh-tw\/posts$/, "捷運美食");
    if (width === 801) {
      expect(
        await page.evaluate(() => (window as unknown as { __savvySameLangStay?: number }).__savvySameLangStay),
      ).toBe(1);
    }
    const chinese = await dimensions();
    expect(chinese.cells).toHaveLength(4);
    expect(chinese.cells.every(cell => cell.fits)).toBe(true);
    for (const [optName, expectedUrl, metroLabel] of [
      ["简体中文", /\/zh-tw\/posts\?lang=zh-Hans$/, "地铁美食"],
      ["English", /\/zh-tw\/posts\?lang=en$/, "Metro"],
      ["日本語", /\/zh-tw\/posts\?lang=ja$/, "駅グルメ"],
      ["한국어", /\/zh-tw\/posts\?lang=ko$/, "역 맛집"],
    ] as const) {
      await selectLanguage(optName, expectedUrl, metroLabel);
      expect(await dimensions(), `${optName} at ${width}px`).toEqual(chinese);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});
