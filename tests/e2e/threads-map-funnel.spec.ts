import { expect, test, type Page } from "@playwright/test";
import { noHorizontalOverflow } from "./helpers";

const TRANSPARENT_PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const THREADS_IOS_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22C152 Barcelona 361.0.0.29.108";

const DINGXI_SHOPS = [
  "竹林雞肉-永和總店",
  "麒麟閣沙茶火鍋",
  "宋朝",
  "雲南婆婆滇緬小吃",
  "鐘點棧當歸鴨 永和樂華店",
  "窩活手作餐坊",
] as const;

async function stubMapTiles(page: Page) {
  await page.route("https://tile.openstreetmap.org/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "image/png",
      body: TRANSPARENT_PNG_1X1,
    });
  });
  await page.route("https://tp-em.com/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: "",
    });
  });
  await page.route("https://emrldtp.cc/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });
}

test.describe("Threads 1-Link Hub -> Interactive Photo Map -> /list handoff funnel", () => {
  test("mobile 390x844 full funnel: /threads -> Dingxi photo map -> /list?d= with zero scroll trap & zero broken images", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubMapTiles(page);

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedSameOrigin: string[] = [];
    let isNavigating = false;

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        // WebKit emits an informational console error for standard Chromium interactive-widget viewport key
        if (/Viewport argument key "interactive-widget" not recognized/i.test(text)) return;
        consoleErrors.push(text);
      }
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("requestfailed", (req) => {
      if (req.url().startsWith("http://127.0.0.1") || req.url().startsWith("http://localhost")) {
        const errorText = req.failure()?.errorText ?? "failed";
        // Ignore WebKit "Load request cancelled" and Chromium "net::ERR_ABORTED" ONLY for
        // requests aborted by route navigation (in-flight during navigation or belonging to the previous route).
        if (errorText === "Load request cancelled" || errorText === "net::ERR_ABORTED") {
          let refererPath: string | null = null;
          let currentPath: string | null = null;
          try {
            const ref = req.headers()["referer"];
            if (ref) refererPath = new URL(ref).pathname;
            currentPath = new URL(page.url()).pathname;
          } catch {
            // ignore URL parse errors
          }
          if (
            isNavigating ||
            (refererPath !== null && currentPath !== null && refererPath !== currentPath)
          ) {
            return;
          }
        }
        failedSameOrigin.push(`${req.method()} ${req.url()} (${errorText})`);
      }
    });

    // 1. /threads 1-Link Bio Hub
    const threadsRes = await page.goto("/threads", { waitUntil: "networkidle" });
    expect(threadsRes?.status()).toBe(200);
    await noHorizontalOverflow(page);

    const dingxiCard = page.locator(
      'main [data-testid="threads-hub-grid"] a[data-guide-slug="taipei-dingxi-food"]',
    );
    await expect(dingxiCard).toBeVisible();
    await expect(dingxiCard).toContainText("頂溪站");
    await expect(dingxiCard).toContainText("含互動實拍地圖");

    // 2. Navigate to Dingxi travel guide with interactive real-photo map
    isNavigating = true;
    await dingxiCard.click();
    await expect(page).toHaveURL(/\/zh-tw\/travel\/taipei-dingxi-food$/);
    isNavigating = false;

    const mapSection = page.getByTestId("interactive-photo-map");
    await expect(mapSection).toBeVisible();
    await noHorizontalOverflow(page);

    const pins = mapSection.locator('[data-testid^="photo-map-pin-"]');
    await expect(pins).toHaveCount(6);

    // Wait for all map pin + card photos to finish loading and assert zero broken images
    const imgAudit = await mapSection.evaluate(async (section) => {
      const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("img.ipm-pin-photo, .ipm-card-thumb img"));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((resolve) => {
                img.addEventListener("load", resolve, { once: true });
                img.addEventListener("error", resolve, { once: true });
                setTimeout(resolve, 4000);
              }),
        ),
      );
      return imgs.map((img) => {
        const rect = img.getBoundingClientRect();
        return {
          src: img.getAttribute("src") ?? "",
          isPinPhoto: img.classList.contains("ipm-pin-photo"),
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          renderedWidth: Math.round(rect.width),
          renderedHeight: Math.round(rect.height),
        };
      });
    });

    expect(imgAudit.length).toBeGreaterThanOrEqual(6);
    const pinPhotoAudit = imgAudit.filter((img) => img.isPinPhoto);
    expect(pinPhotoAudit.length).toBe(6);
    for (const img of imgAudit) {
      expect(img.complete && img.naturalWidth > 0, `broken map image: ${img.src}`).toBe(true);
      if (img.isPinPhoto) {
        expect(
          img.renderedWidth,
          `pin photo width exploded (${img.renderedWidth}px): ${img.src}`,
        ).toBeLessThanOrEqual(64);
        expect(
          img.renderedHeight,
          `pin photo height exploded (${img.renderedHeight}px): ${img.src}`,
        ).toBeLessThanOrEqual(64);
      }
    }

    // 3. Cooperative scroll-trap guard on 390x844
    const mapWrap = mapSection.locator(".ipm-map-wrap");
    await expect(mapWrap).toHaveAttribute("data-scroll-locked", "true");
    const touchAction = await mapSection
      .locator(".leaflet-container")
      .evaluate((el) => getComputedStyle(el).touchAction);
    expect(touchAction).toContain("pan-y");

    await mapWrap.scrollIntoViewIfNeeded();
    const mapBox = await mapWrap.boundingBox();
    expect(mapBox).not.toBeNull();
    expect(mapBox!.height).toBeLessThanOrEqual(380);

    // Vertical scroll over the visible map viewport must scroll the page (not trapped by Leaflet)
    const beforeScrollY = await page.evaluate(() => window.scrollY);
    const wheelX = Math.max(8, Math.min(382, mapBox!.x + mapBox!.width / 2));
    const wheelY = Math.max(8, Math.min(836, mapBox!.y + mapBox!.height / 2));
    await page.mouse.move(wheelX, wheelY);
    await page.mouse.wheel(0, 260);
    await expect
      .poll(async () => page.evaluate(() => window.scrollY), { timeout: 2000 })
      .toBeGreaterThan(beforeScrollY);

    // Toggle pill unlocks and re-locks cleanly
    const interactToggle = mapSection.getByTestId("photo-map-interact-toggle");
    await interactToggle.click();
    await expect(interactToggle).toHaveAttribute("aria-pressed", "true");
    await expect(mapWrap).toHaveAttribute("data-scroll-locked", "false");
    await interactToggle.click();
    await expect(interactToggle).toHaveAttribute("aria-pressed", "false");
    await expect(mapWrap).toHaveAttribute("data-scroll-locked", "true");

    // 4. Bidirectional card <-> pin sync
    const card2Trigger = mapSection.locator('[data-testid="photo-map-card-2"] button.ipm-card-trigger');
    await card2Trigger.click();
    await expect(mapSection.getByTestId("photo-map-pin-2")).toHaveAttribute("aria-pressed", "true");

    // 5. Primary CTA -> Swift-compatible /list?d=...&r=viewer with all 6 Dingxi shops
    const saveCta = mapSection.getByTestId("photo-map-save-list-cta");
    await expect(saveCta).toHaveText("把這 6 家存進 Savvy 地圖");
    const saveHref = await saveCta.getAttribute("href");
    expect(saveHref).toMatch(/^\/list\?d=[A-Za-z0-9%]+&r=viewer$/);

    isNavigating = true;
    await saveCta.click();
    await expect(page).toHaveURL(/\/list\?d=.*&r=viewer/);
    isNavigating = false;
    for (const shopName of DINGXI_SHOPS) {
      await expect(page.locator("body")).toContainText(shopName);
    }

    expect(consoleErrors, `console errors: ${consoleErrors.join("; ")}`).toEqual([]);
    expect(pageErrors, `page errors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(failedSameOrigin, `failed requests: ${failedSameOrigin.join("; ")}`).toEqual([]);
  });

  test("desktop 1440x900 homepage strip + /threads search filter + Threads Barcelona UA Safari handoff banner", async ({
    browser,
    baseURL,
  }) => {
    // Part A: Desktop homepage & /threads filter
    const desktopCtx = await browser.newContext({
      baseURL,
      viewport: { width: 1440, height: 900 },
    });
    let dingxiListHref = "";
    try {
      const page = await desktopCtx.newPage();
      await stubMapTiles(page);

      await page.goto("/", { waitUntil: "networkidle" });
      await noHorizontalOverflow(page);
      const homeStrip = page.getByTestId("recent-food-maps-strip");
      await expect(homeStrip).toBeVisible();
      await expect(homeStrip.locator('a[href="/threads"]')).toBeVisible();

      await page.goto("/threads", { waitUntil: "networkidle" });
      await noHorizontalOverflow(page);
      const searchInput = page.locator("main input.th-search-input");
      await searchInput.fill("竹林雞肉");
      const matchingCard = page.locator(
        'main [data-testid="threads-hub-grid"] a[data-guide-slug="taipei-dingxi-food"]',
      );
      await expect(matchingCard).toBeVisible();
      await expect(page.locator('main [data-testid="threads-hub-grid"] a.th-card')).toHaveCount(1);

      await matchingCard.click();
      await expect(page).toHaveURL(/\/zh-tw\/travel\/taipei-dingxi-food$/);
      const saveCta = page.getByTestId("photo-map-save-list-cta");
      await expect(saveCta).toBeVisible();
      dingxiListHref = (await saveCta.getAttribute("href")) ?? "";
      expect(dingxiListHref).toMatch(/^\/list\?d=.*&r=viewer$/);
    } finally {
      await desktopCtx.close();
    }

    // Part B: Threads iOS Barcelona WebView User-Agent -> Safari handoff banner on /list
    const threadsCtx = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      userAgent: THREADS_IOS_UA,
    });
    try {
      const threadsPage = await threadsCtx.newPage();
      const listRes = await threadsPage.goto(dingxiListHref, { waitUntil: "domcontentloaded" });
      expect(listRes?.status()).toBe(200);
      const threadsNotice = threadsPage.locator('aside[data-browser-hint="threads"]');
      await expect(threadsNotice).toBeVisible();
      await expect(threadsNotice).toContainText("Safari");
      for (const shopName of DINGXI_SHOPS) {
        await expect(threadsPage.locator("body")).toContainText(shopName);
      }
    } finally {
      await threadsCtx.close();
    }
  });
});
