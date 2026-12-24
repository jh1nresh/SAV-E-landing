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
  const url = new URL((await offer.getAttribute("href"))!);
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
  await expect(ticket).toBeInViewport();
  await expect(ticket).toContainText("皮克斯");
  await expect(ticket).toHaveAttribute("href", /228488-mundo-pixar/);
  await expect(first).toHaveAttribute("rel", /sponsored/);
  await expect(page.locator('[data-affiliate-subid="top_travel_kaohsiung-mundo-pixar_klook_ticket_top"]')).toHaveCount(1);
});
