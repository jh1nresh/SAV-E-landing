import { expect, test } from "@playwright/test";
import { getFoodStations, getShanghaiFoodStations } from "../../lib/metro";
import { noHorizontalOverflow } from "./helpers";

const LEGACY_SLUGS = [
  "xiaojudan",
  "raohe-songshan",
  "shuanglian",
  "dongmen",
  "houshanpi",
  "shilin",
  "gongguan",
  "nanjing-fuxing",
  "zhongxiao-fuxing",
  "ximen",
  "daan",
  "guting",
  "zhongshan",
  "daqiaotou",
  "chiang-kai-shek-memorial-hall",
  "taipei-city-hall",
] as const;

const TAIPEI_HUB_H1 = "台北捷運美食";
const TAIPEI_HUB_H1_EN = "Taipei MRT Food Guide: Local Eats by Line & Exit (2026)";
const SHANGHAI_HUB_H1 = "上海地鐵美食攻略（2026）";
const SHANGHAI_HUB_H1_EN = "Shanghai Metro Food Guide (2026)";

test("metro hub defaults to Taipei, links to Shanghai, and supports instant search with zero-dead-end fallback", async ({ context }) => {
  for (const width of [390, 1280]) {
    const page = await context.newPage();
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto("/metro");
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe("/metro");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(TAIPEI_HUB_H1);
    await expect(page.getByText("先選城市")).toHaveCount(0);
    await expect(page.locator(".map-stage")).toHaveCount(0);
    await expect(page.locator("#taipei .metro-line-section")).toHaveCount(6);
    await expect(page.locator('#taipei a.metro-station-card[href="/metro/xiaojudan"]').first()).toBeVisible();
    await expect(page.locator('nav.top .editorial-tabs a[href="/metro"]')).toHaveAttribute("aria-current", "page");
    const shanghaiLink = page.locator('a.metro-city-switch-link[href="/shanghai"]');
    await expect(shanghaiLink).toBeVisible();
    await expect(shanghaiLink).toHaveText(`上海地鐵美食（${getShanghaiFoodStations().length} 站）→`);
    await noHorizontalOverflow(page);
    await page.close();
  }

  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/metro");
  const search = page.locator("#metro-station-search");
  await search.fill("士林");
  await expect(page.locator('.metro-search-results a.metro-station-card[href="/metro/shilin"]')).toBeVisible();

  // Uncovered Circular-line station returns zero-dead-end nearest covered station recommendations.
  await search.fill("橋和");
  await expect(page.locator(".metro-uncovered-card")).toBeVisible();
  await expect(page.locator(".metro-uncovered-card .metro-nearest-link").first()).toHaveAttribute("href", /^\/metro\/.+/);
  await page.locator(".metro-search-clear").click();
  await expect(page.locator(".metro-search-results")).toHaveCount(0);

  await page.locator('a.metro-city-switch-link[href="/shanghai"]').click();
  await expect(page).toHaveURL(/\/shanghai$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHANGHAI_HUB_H1);
  await expect(page.locator("#shanghai a.metro-station-card")).toHaveCount(getShanghaiFoodStations().length);
  await page.locator('a.metro-city-switch-link[href="/metro"]').click();
  await expect(page).toHaveURL(/\/metro$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TAIPEI_HUB_H1);
  await page.close();
});

test("Accept-Language does not redirect /metro away from Taipei", async ({ request }) => {
  const response = await request.get("/metro", {
    headers: { Accept: "text/html", "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8" },
  });
  expect(response.status()).toBe(200);
  expect(new URL(response.url()).pathname).toBe("/metro");
  const html = await response.text();
  expect(html).toContain(TAIPEI_HUB_H1);
  expect(html).toContain('href="/shanghai"');
  expect(html).not.toContain("geolocation");
  expect(html).not.toContain('href="/taipei"');
  expect(html).not.toContain("先選城市");
});

test("/taipei permanently redirects to /metro and keeps the query string", async ({ page, request }) => {
  for (const [from, to] of [
    ["/taipei", "/metro"],
    ["/taipei/", "/metro"],
    ["/taipei?lang=en", "/metro?lang=en"],
    ["/taipei/?lang=en", "/metro?lang=en"],
    ["/taipei?lang=en&reduce=1", "/metro?lang=en&reduce=1"],
    ["/taipei.md", "/metro.md"],
    ["/taipei.md?lang=en", "/metro.md?lang=en"],
  ] as const) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(301);
    const location = new URL(response.headers().location ?? "", response.url());
    const expected = new URL(to, response.url());
    expect(location.pathname, from).toBe(expected.pathname);
    expect(location.search, from).toBe(expected.search);
  }
  const head = await request.head("/taipei?clock=2026-11-13", { maxRedirects: 0 });
  expect(head.status()).toBe(301);
  expect(new URL(head.headers().location ?? "", head.url()).search).toBe("?clock=2026-11-13");

  await page.goto("/taipei?lang=en#x");
  expect(new URL(page.url()).pathname).toBe("/metro");
  expect(new URL(page.url()).searchParams.get("lang")).toBe("en");
  expect(new URL(page.url()).hash).toBe("#x");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /^https:\/\/savvy\.jeezlabs\.io\/metro$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TAIPEI_HUB_H1_EN);
  await expect(page.locator(".metro-search-panel")).toBeVisible();
  await expect(page.locator("#line-heading-R")).toHaveText("Tamsui-Xinyi Line (Red) Food Guide");
  await expect(page.locator('#taipei a.metro-station-card[href="/en/metro/xiaojudan"] h3')).toContainText("Taipei Arena");
  await expect(page.locator('#taipei a.metro-station-card[href="/en/metro/xiaojudan"] .metro-card-cta')).toHaveText("View station guide →");

  await page.goto("/shanghai?lang=en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHANGHAI_HUB_H1_EN);
  await expect(page.locator('#shanghai a.metro-station-card[href="/en/metro/shanghai-yuyuan"] h3')).toContainText("Yuyuan");

  await page.goto("/metro/xiaojudan?lang=en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Taipei Arena Station Food Guide");
  await expect(page.locator('.food-breadcrumbs a[href="/metro?lang=en"]')).toHaveAttribute("href", "/metro?lang=en");
});

test("legacy Taipei station URLs stay intact, hubs cover all 109 Taipei and 8 Shanghai stations, and /metro defaults to Taipei", async ({ request }) => {
  const taipei = getFoodStations();
  const shanghai = getShanghaiFoodStations();
  expect(taipei.length).toBe(109);
  expect(shanghai.length).toBe(8);
  for (const slug of LEGACY_SLUGS) expect(taipei.some((station) => station.slug === slug)).toBe(true);
  expect(taipei.some((station) => station.slug === "nangang")).toBe(true);
  expect(taipei.some((station) => station.city !== "taipei" || station.slug.startsWith("shanghai-"))).toBe(false);

  const list = await request.get("/metro");
  expect(list.status()).toBe(200);
  const listHtml = await list.text();
  expect(listHtml).toContain("小巨蛋");
  expect(listHtml).toContain("南港");
  expect(listHtml).toContain('href="/shanghai"');
  expect(listHtml).toMatch(/<link rel="canonical" href="https:\/\/savvy\.jeezlabs\.io\/metro"/);
  for (const station of taipei) {
    expect(listHtml, station.slug).toContain(`href="/metro/${station.slug}"`);
  }

  const shanghaiHub = await request.get("/shanghai");
  expect(shanghaiHub.status()).toBe(200);
  const shanghaiHtml = await shanghaiHub.text();
  expect(shanghaiHtml).toMatch(/<link rel="canonical" href="https:\/\/savvy\.jeezlabs\.io\/shanghai"/);
  for (const station of shanghai) {
    expect(shanghaiHtml, station.slug).toContain(`href="/metro/${station.slug}"`);
  }

  for (const station of taipei) {
    const response = await request.get(`/metro/${station.slug}`);
    expect(response.status(), station.slug).toBe(200);
    expect(response.headers().location ?? "", station.slug).toBe("");
    const html = await response.text();
    expect(html, station.slug).toContain(station.station);
    expect(html, station.slug).not.toContain("豫園");
  }

  const stationPage = await request.get("/metro/xiaojudan");
  const stationHtml = await stationPage.text();
  expect(stationHtml).toContain("查看全部台北捷運美食 →");
  expect(stationHtml).toContain('href="/metro"');

  const city = await request.get("/taipei", { maxRedirects: 0 });
  expect(city.status()).toBe(301);
  expect(new URL(city.headers().location ?? "", city.url()).pathname).toBe("/metro");
});

const SHANGHAI_WIDTHS = [390, 1280] as const;

test.describe("Shanghai map-free directory and station guides work across viewports", () => {
  for (const width of SHANGHAI_WIDTHS) {
    test(`renders all 8 Shanghai stations, filters cleanly, and navigates to station guides at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/shanghai");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHANGHAI_HUB_H1);
      await expect(page.locator(".map-stage")).toHaveCount(0);
      await noHorizontalOverflow(page);

      const shanghaiStations = getShanghaiFoodStations();
      await expect(page.locator("#shanghai a.metro-station-card")).toHaveCount(shanghaiStations.length);
      for (const station of shanghaiStations) {
        await expect(page.locator(`#shanghai a.metro-station-card[href="/metro/${station.slug}"]`)).toBeVisible();
      }

      const search = page.locator("#metro-station-search");
      await search.fill("豫園");
      await expect(page.locator('.metro-search-results a.metro-station-card[href="/metro/shanghai-yuyuan"]')).toBeVisible();
      await page.locator('.metro-search-results a.metro-station-card[href="/metro/shanghai-yuyuan"]').click();

      await expect(page).toHaveURL(/\/metro\/shanghai-yuyuan$/);
      await expect(page.locator("h1")).toHaveText("上海豫園站美食攻略");
      await expect(page.locator("main")).not.toContainText("NT$");
      await expect(page.locator("main")).toContainText("價格（人民幣）");
      await noHorizontalOverflow(page);

      await page.locator(".food-breadcrumbs").getByRole("link", { name: "上海地鐵美食攻略" }).click();
      await expect(page).toHaveURL(/\/shanghai$/);
    });
  }
});

test("standalone Shanghai entry, history navigation, and no-JS content work without the map", async ({ page, browser }) => {
  await page.goto("/shanghai");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHANGHAI_HUB_H1);
  await page.locator('a.metro-city-switch-link[href="/metro"]').click();
  await expect(page).toHaveURL(/\/metro$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TAIPEI_HUB_H1);
  await page.goBack();
  await expect(page).toHaveURL(/\/shanghai$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SHANGHAI_HUB_H1);

  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const noJS = await context.newPage();
    await noJS.goto("/shanghai");
    await expect(noJS.locator("#shanghai a.metro-station-card")).toHaveCount(8);
    await noJS.locator('#shanghai a.metro-station-card[href="/metro/shanghai-yuyuan"]').click();
    await expect(noJS).toHaveURL(/\/metro\/shanghai-yuyuan$/);
    await expect(noJS.getByText("豫園路87號", { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
