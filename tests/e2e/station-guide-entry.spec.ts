import { expect, test } from "@playwright/test";
import { getShanghaiFoodStations } from "../../lib/metro";
import { foodShopRows } from "../../lib/metro-logic.mjs";
import { splitAuditField } from "../../lib/metro-guide.mjs";
import { noHorizontalOverflow } from "./helpers";

function formatSourceText(value: string) {
  return value.replace(/https?:\/\/[^\s]+/g, url => "查看來源 ↗" + (url.match(/[。，；、）]+$/u)?.[0] ?? ""));
}

for (const width of [320, 390, 1280]) {
  test(`both city hubs visibly link to full guides with usable touch targets at ${width}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: true });
    try {
      for (const { city, hubPath, slug, name, backLabel } of [
        { city: "taipei", hubPath: "/metro", slug: "xiaojudan", name: "小巨蛋", backLabel: "台北捷運美食攻略" },
        { city: "shanghai", hubPath: "/shanghai", slug: "shanghai-yuyuan", name: "豫園", backLabel: "上海地鐵美食攻略" },
      ]) {
        const page = await context.newPage();
        await page.goto(hubPath);
        const card = page.locator(`a.metro-station-card[href="/metro/${slug}"]`).first();
        await expect(card).toBeVisible();
        await expect(card).toContainText(`${name}站`);
        await expect(card).toContainText("看這站美食攻略 →");
        const box = (await card.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
        await card.tap();
        await expect(page).toHaveURL(new RegExp(`/metro/${slug}$`));
        await expect(page.locator("h1")).toHaveText(`${city === "shanghai" ? "上海" : "台北"}${name}站美食攻略`);
        await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", `https://savvy.jeezlabs.io/metro/${slug}`);
        await noHorizontalOverflow(page);
        await page.locator(".food-breadcrumbs").getByRole("link", { name: backLabel, exact: true }).tap();
        await expect(page).toHaveURL(new RegExp(`${hubPath}$`));
        await page.close();
      }
    } finally { await context.close(); }
  });
}

test("every published Shanghai guide retains source details, working photos, and is discoverable", async ({ context, request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const station of getShanghaiFoodStations()) {
    const url = `/metro/${station.slug}`;
    expect(sitemap).toContain(`https://savvy.jeezlabs.io${url}`);
    const page = await context.newPage();
    const response = await page.goto(url);
    expect(response!.status()).toBe(200);
    await expect(page.locator("h1")).toHaveText(`上海${station.station}站美食攻略`);
    await expect.poll(() => page.title()).toContain(`${station.station}站美食攻略`);
    const shops = page.locator(".food-shops article");
    await expect(shops).toHaveCount(station.shops.length);
    for (const [i, shop] of station.shops.entries()) {
      const card = shops.nth(i);
      if (shop.name) await expect(card.locator("h2")).toHaveText(shop.name);
      const mainRows = card.locator(":scope > dl .food-row");
      const sourceRows = card.locator("details.food-sources dl .food-row");
      const hoursSplit = splitAuditField(shop.hours);
      const exitSplit = splitAuditField(shop.exit_walk);
      const expected = foodShopRows(shop, station.city);

      for (const [label, value] of expected) {
        const display = formatSourceText(String(value));
        if (label === "價格出處") {
          const field = sourceRows.filter({ has: page.locator("dt", { hasText: /^價格出處$/ }) });
          await expect(field.locator("dd")).toHaveText(display);
          await expect(field.locator("dd")).toBeHidden();
          continue;
        }
        if (label === "營業時間" && hoursSplit.record) {
          const summaryField = mainRows.filter({ has: page.locator("dt", { hasText: /^營業速覽$/ }) });
          await expect(summaryField.locator("dd")).toHaveText(formatSourceText(hoursSplit.display));
          const auditField = sourceRows.filter({ has: page.locator("dt", { hasText: /^營業時間$/ }) });
          await expect(auditField.locator("dd")).toHaveText(display);
          await expect(auditField.locator("dd")).toBeHidden();
          continue;
        }
        if (label === "出口／步行" && exitSplit.record) {
          const summaryField = mainRows.filter({ has: page.locator("dt", { hasText: /^出口／步行$/ }) });
          await expect(summaryField.locator("dd")).toHaveText(formatSourceText(exitSplit.display));
          const auditField = sourceRows.filter({ has: page.locator("dt", { hasText: /^出口／步行$/ }) });
          await expect(auditField.locator("dd")).toHaveText(display);
          await expect(auditField.locator("dd")).toBeHidden();
          continue;
        }
        const escapedLabel = label.replace(/[()]/g, "\\$&");
        const field = mainRows.filter({ has: page.locator("dt", { hasText: new RegExp(`^${escapedLabel}$`) }) });
        await expect(field.locator("dd")).toHaveText(display);
        for (const href of String(value).match(/https?:\/\/[^\s]+/g) ?? []) {
          expect(await field.locator("dd a").evaluateAll(links => links.map(link => link.getAttribute("href"))))
            .toContain(href.replace(/[。，；、）]+$/u, ""));
        }
      }
    }
    // Verify Shanghai photos (without removed slides) load cleanly when present.
    await page.locator(".food-shop-photo img").evaluateAll(async images => {
      await Promise.all(images.map(img => new Promise<void>((resolve, reject) => {
        const image = img as HTMLImageElement;
        image.loading = "eager";
        if (image.complete) return image.naturalWidth ? resolve() : reject(new Error(image.src));
        image.onload = () => resolve();
        image.onerror = () => reject(new Error(image.src));
      })));
    });
    expect((await page.locator(".food-posts a").evaluateAll(links => links.map(link => link.getAttribute("href")))).sort())
      .toEqual(Object.values(station.posts).filter(Boolean).sort());
    for (const [path, headers] of [[`${url}.md`, {}], [url, { Accept: "text/markdown" }]] as const) {
      const markdown = await request.get(path, { headers });
      expect(markdown.status()).toBe(200);
      expect(markdown.headers()["content-type"]).toContain("text/markdown");
      const body = await markdown.text();
      expect(body).toContain(`# 上海${station.station}站美食攻略`);
      for (const shop of station.shops) {
        if (shop.name) expect(body).toContain(`## ${shop.name}`);
        for (const [label, value] of foodShopRows(shop, station.city)) expect(body).toContain(`- ${label}: ${value}`);
      }
    }
    await page.close();
  }
  expect((await request.get("/metro/shanghai-not-a-published-station")).status()).toBe(404);
});
