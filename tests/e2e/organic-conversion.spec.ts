import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

test("search entry identifies the shop on both outbound links and survives internal navigation", async ({ page, baseURL }) => {
  const id = "svp_taitung_poi_01cb2116";
  const path = "/place/" + id;
  await page.route("**/*", route => {
    const request = route.request();
    return request.method() === "GET" && request.url().startsWith(baseURL + "/")
      ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    document.addEventListener("click", event => event.preventDefault(), true);
    window.addEventListener("savvy:app_store_click", event => {
      document.body.dataset.campaign = (event as CustomEvent).detail.apple_ct;
    });
    window.addEventListener("savvy:affiliate_click", event => {
      document.body.dataset.subId = (event as CustomEvent).detail.sub_id;
    });
  });
  await page.goto(path + "?utm_source=threads");
  await page.waitForFunction(() => sessionStorage.getItem("savvy_aff_attr_v1")?.includes("threads"));
  await page.goto(path, { referer: "https://www.google.com/" });
  await page.waitForFunction(() => sessionStorage.getItem("savvy_organic_landing_v1"));
  const save = page.locator('[data-cta-label="save_map"]');
  await expect(save).toBeInViewport();
  await save.click();
  await expect(page.locator("body")).toHaveAttribute("data-campaign", "gseo_place_01cb2116");
  const offer = page.locator("a[data-affiliate-subid]").first();
  const subId = id + "_explore_taitung_klook";
  const url = new URL((await offer.getAttribute("href"))!, baseURL);
  expect(url.pathname).toBe("/api/out");
  expect(url.searchParams.get("sub_id")).toBe(subId);
  expect(url.searchParams.get("u")).toContain("/activity/43657-");
  await offer.click();
  await expect(page.locator("body")).toHaveAttribute("data-sub-id", subId);
  await page.goto("/metro/ximen", { referer: baseURL + path });
  await page.waitForLoadState("networkidle");
  await save.click();
  await expect(page.locator("body")).toHaveAttribute("data-campaign", "gseo_place_01cb2116");
});

test("Suzuka leads the Pixar guide with the exhibition ticket still visible on arrival", async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
  await page.goto("/zh-tw/travel/kaohsiung-mundo-pixar");
  const first = page.locator("a[data-affiliate-subid]").first();
  await expect(first).toBeInViewport();
  await expect(first).toHaveAttribute("data-affiliate-subid", "hero_travel_kaohsiung-mundo-pixar_klook_suzuka");
  await expect(first).toContainText("鈴鹿");
  await expect(first).toHaveAttribute("href", /8302-suzuka/);
  const ticket = page.locator('[data-affiliate-subid="hero_travel_kaohsiung-mundo-pixar_klook_ticket_top"]');
  await expect(ticket).toBeInViewport({ ratio: 1 });
  await expect(first).toHaveAttribute("data-affiliate-position", "0");
  await expect(ticket).toHaveAttribute("data-affiliate-position", "1");
  await expect(ticket).toHaveAttribute("rel", /sponsored/);
  const amounts = await page.locator(".exhibit-prices strong").allTextContents();
  expect(amounts).toHaveLength(2);
  for (const [index, amount] of amounts.entries()) {
    await expect(page.locator("#section-1 tbody tr").nth(index)).toContainText("Klook NT$" + amount);
  }
  await expect(ticket).toContainText("皮克斯");
  await expect(ticket).toHaveAttribute("href", /228488-mundo-pixar/);
  await expect(first).toHaveAttribute("rel", /sponsored/);
  await expect(page.locator('[data-affiliate-subid="top_travel_kaohsiung-mundo-pixar_klook_ticket_top"]')).toHaveCount(1);
});

test("Ximen shows a photo, save action and usable directory before the notes with JS off", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    await page.goto("/metro/ximen");
    const heading = page.locator("main h1");
    expect(await heading.innerText()).toBe("西門站6號出口美食｜步行5分鐘內必吃、價格與地圖");
    await expect(page.locator(".station-scene img")).toBeInViewport();
    await expect(page.locator('[data-cta-label="save_map"]')).toBeInViewport({ ratio: 1 });
    const directory = page.locator(".food-quick-index");
    const first = directory.getByRole("link", { name: "阿宗麵線" });
    await expect(first).toBeInViewport();
    await expect(directory.locator("tbody a")).toHaveCount(5);
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      const table = directory.locator(".guide-table-scroll");
      expect(await table.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await first.click();
    await expect(page.locator("#shop-azong")).toBeFocused();
  } finally {
    await page.close();
  }
});

test("GSC rank 11-20 refreshed pages attach unique ideaId fallback on direct arrival without breaking layout", async ({ page, baseURL }) => {
  await page.route("**/*", route => {
    const request = route.request();
    return request.method() === "GET" && request.url().startsWith(baseURL + "/")
      ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    document.addEventListener("click", event => event.preventDefault(), true);
    window.addEventListener("savvy:app_store_click", event => {
      const detail = (event as CustomEvent).detail;
      document.body.dataset.campaign = detail.apple_ct ?? "";
      document.body.dataset.ideaId = detail.idea_id ?? "";
    });
  });

  const cases = [
    { path: "/metro/xiangshan", ideaId: "gsc2612_xiangshan", mustContain: "象山站 2 號出口與松仁路步行美食路線" },
    { path: "/zh-tw/posts/taipei-ginger-duck-hot-pot-top-6", ideaId: "gsc2612_ginger_duck", mustContain: "收藏台北薑母鴨 6 家" },
  ];
  for (const item of cases) {
    await page.goto(item.path);
    const save = page.locator(`[data-cta-label="save_map"][data-idea-id="${item.ideaId}"]`);
    await expect(save).toBeVisible();
    await expect(page.locator("main")).toContainText(item.mustContain);
    const jsonLd = await page.locator('main script[type="application/ld+json"]').first().textContent();
    expect(jsonLd).toContain('"dateModified":"2026-12-28"');
    await save.click();
    await expect(page.locator("body")).toHaveAttribute("data-campaign", item.ideaId);
    await expect(page.locator("body")).toHaveAttribute("data-idea-id", item.ideaId);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
