import { expect, test } from "@playwright/test";
import guides from "../../data/guides.json";
import { mkdir } from "node:fs/promises";

const origin = "https://savvy.jeezlabs.io";
const root = "/zh-tw/guides";
const paths = [root, ...guides.map(({ slug }) => `${root}/${slug}`)];

for (const width of [390, 1280]) {
  test.describe(`guides without JavaScript at ${width}px`, () => {
    test.use({ javaScriptEnabled: false, viewport: { width, height: 844 } });

    // Each route gets a fresh page/context and its own timeout. Reusing a no-JS
    // WebKit page across guide navigations stalled in Linux CI at page.goto().
    for (const [index, path] of paths.entries()) {
      test(`${path} remains readable`, async ({ page }, testInfo) => {
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);
        await expect(page.locator("main")).toHaveAttribute("lang", "zh-Hant");
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.locator("h1")).toBeVisible();
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}${path}`);
        await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.+/);
        if (path === root) {
          await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
            "href",
            `${origin}/en/guides`,
          );
        } else if (path === `${root}/food-map-apps-comparison-2026`) {
          await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
            "href",
            `${origin}/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map`,
          );
        } else if (path === `${root}/food-creator-consensus-data-report-2026`) {
          await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
            "href",
            `${origin}/en/guides/food-creator-consensus-data-report-2026`,
          );
        } else {
          const slug = path.slice(`${root}/`.length);
          await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(3);
          await expect(page.locator('link[rel="alternate"][hreflang="zh-Hant"]')).toHaveAttribute(
            "href",
            `${origin}${path}`,
          );
          await expect(page.locator('link[rel="alternate"][hreflang="zh-Hans"]')).toHaveAttribute(
            "href",
            `${origin}/zh-cn/guides/${slug}`,
          );
          await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(0);
        }
        const overflow = await page.evaluate(() => ({ page: document.documentElement.scrollWidth > innerWidth, elements: [...document.querySelectorAll("main *")].filter(el => {
          const scrollContainer = el.closest(".guide-table-scroll");
          if (scrollContainer && scrollContainer !== el) return false;
          const r = el.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1);
        }).map(el => el.tagName) }));
        expect(overflow).toEqual({ page: false, elements: [] });
        if (index) {
          const guide = guides[index - 1];
          await expect(page).toHaveTitle(guide.title);
          for (const section of guide.sections) await expect(page.getByRole("heading", { name: section.heading, exact: true })).toBeVisible();
          await expect(page.locator(".guide-next").getByRole("button", { name: "TestFlight 搶先試用" })).toBeVisible();
          await expect(page.locator('.guide-next a[href*="apps.apple.com/app/savvy-turn-links-into-pins/id6769216556"]')).toHaveCount(1);
          await expect(page.locator("article")).toContainText("Jhin（Savvy 編輯部）");
          await expect(page.locator("article")).toContainText("iOS 操作參考");
          await expect(page.locator("article")).toContainText("Map Stamp");
          for (const entry of guides.filter(g => g.slug !== guide.slug)) await expect(page.locator(`main .guide-related a[href="${root}/${entry.slug}"]`)).toBeVisible();
        }
        if (process.env.UPDATE_SCREENSHOTS === "1") {
          await mkdir("guide-screenshots", { recursive: true });
          await page.screenshot({
            path: `guide-screenshots/${testInfo.project.name}-${index}-${width}.png`,
            fullPage: true,
          });
        }
      });
    }
  });
}

test("guide links, keyboard navigation and sitemap use only public canonical pages", async ({ page, request }) => {
  await page.goto(root);
  await page.getByRole("link", { name: /整理 IG 餐廳收藏/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${root}/instagram-restaurants-to-map$`));
  await page.getByRole("link", { name: "從一則分享開始", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#step-1$/);
  const home = await request.get("/");
  expect(await home.text()).toContain(`href="${root}"`);
  const index = await request.get(root);
  for (const path of paths.filter(path => path !== root)) expect(await index.text()).toContain(`href="${path}"`);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const urls = [...(await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]).sort();
  const metroUrls = urls.filter(url => url === `${origin}/metro` || url.startsWith(`${origin}/metro/`));
  expect(metroUrls).toContain(`${origin}/metro`);
  const exploreCityUrls = urls.filter(url => url.startsWith(`${origin}/explore/`));
  expect(exploreCityUrls.length).toBeGreaterThanOrEqual(73);
  for (const slug of ["taipei", "shanghai", "tokyo", "seoul", "hong_kong", "sydney", "new_york"]) {
    expect(exploreCityUrls).toContain(`${origin}/explore/${slug}`);
  }
  const placeUrls = urls.filter(url => url.startsWith(`${origin}/place/`));
  // Option A Store-Review Substance gate indexes high-substance store reviews (~830) while excluding thin stubs.
  expect(placeUrls.length).toBeGreaterThanOrEqual(500);
  expect(placeUrls.length).toBeLessThanOrEqual(3200);
  expect(placeUrls.every(url => /^https:\/\/savvy\.jeezlabs\.io\/place\/svp_[a-z0-9_-]+$/i.test(url))).toBe(true);
  expect(urls.filter(url => !metroUrls.includes(url) && !exploreCityUrls.includes(url) && !placeUrls.includes(url) && !/\/(?:zh-tw\/(?:travel|posts)|(?:zh-cn|en|ja|ko)\/(?:travel|guides|metro))(?:\/|$)/.test(url))).toEqual([`${origin}/`, `${origin}/shanghai`, ...["about", "contact", "docs", "earlyaccess", "en", "explore", "ja", "ko", "privacy", "support", "terms", "threads", "zh-cn"].map(path => `${origin}/${path}`), ...paths.map(path => origin + path)].sort());
  expect(urls.some((url) => /\/app$/.test(new URL(url).pathname))).toBe(false);
  expect(urls).toContain(`${origin}/en/guides`);
  expect(urls).toContain(`${origin}/en/guides/best-apps-save-restaurants-from-instagram-reels-to-map`);
  expect(urls).toContain(`${origin}/en/metro`);
  expect(urls.some((url) => new URL(url).pathname === "/taipei")).toBe(false);
  expect(urls.some((url) => new URL(url).pathname === "/planner")).toBe(false);
  expect(urls.some(url => /\?|token|\/p\/|\/trip\/|\/list|\/r\/|\/u\/|\/my\//.test(url))).toBe(false);
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain(`Sitemap: ${origin}/sitemap-index.xml`);
  for (const path of [`${root}/not-a-guide`, "/does-not-exist", "/.well-known/missing-fixture"]) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
  }
  const aasa = await request.get("/.well-known/apple-app-site-association");
  expect(aasa.status()).toBe(200);
  expect(aasa.headers()["content-type"]).toContain("application/json");
  const aasaBody = await aasa.json();
  expect(aasaBody.applinks?.details?.[0]?.appIDs).toEqual(["JC6858UYM9.com.wanderly.app"]);
  expect(aasaBody.appclips?.apps).toEqual(["JC6858UYM9.com.wanderly.app.Clip"]);
});

// Reusing one WebKit page for another guide load stalled in Linux CI at page.goto().
test("import-google-maps-saves stays Chinese when the query asks for English", async ({ page }) => {
  await page.goto(`${root}/import-google-maps-saves?lang=en`);
  await expect(page.locator("main")).toBeVisible();
  await expect(page.locator("main")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.locator("table")).toContainText("CSV");
  await expect(page.locator("table")).toContainText("目前不支援");
});
