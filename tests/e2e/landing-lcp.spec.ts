import { expect, test } from "@playwright/test";
import { noHorizontalOverflow } from "./helpers";

test.describe("dedicated map attribution", () => {
  test("OSM attribution link is present with the licence href", async ({ context }) => {
    const zh = await context.newPage();
    await zh.goto("/metro");
    const link = zh.getByTestId("osm-attribution");
    await expect(link).toHaveText("Map data © OpenStreetMap contributors");
    await expect(link).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(link).toHaveCount(1);
    await zh.close();

    const en = await context.newPage();
    await en.goto("/metro?lang=en");
    await expect(en.getByTestId("osm-attribution")).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/copyright",
    );
    await expect(en.getByTestId("osm-attribution")).toHaveCount(1);
    await en.close();
  });

  for (const width of [375, 390]) {
    test(`OSM credit does not overflow at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/metro");
      await page.getByTestId("osm-attribution").scrollIntoViewIfNeeded();
      await expect(page.getByTestId("osm-attribution")).toBeVisible();
      await noHorizontalOverflow(page);
    });
  }
});

test.describe("hero eager image overscale budget", () => {
  for (const viewport of [
    { name: "desktop-1440", width: 1440, height: 900 },
    { name: "mobile-390", width: 390, height: 844 },
  ]) {
    test(`eager hero images stay within 4x natural/rendered ratio on ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/app", { waitUntil: "networkidle" });

      const metrics = await page.evaluate(async () => {
        const imgs = Array.from(
          document.querySelectorAll<HTMLImageElement>('section.sk-hero img[loading="eager"]'),
        );
        await Promise.all(
          imgs.map((img) =>
            img.complete && img.naturalWidth > 0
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
          const renderedWidth = Math.max(1, img.offsetWidth || rect.width);
          const renderedHeight = Math.max(1, img.offsetHeight || rect.height);
          return {
            src: img.getAttribute("src") || "",
            complete: img.complete,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            renderedWidth: Number(renderedWidth.toFixed(1)),
            renderedHeight: Number(renderedHeight.toFixed(1)),
            widthRatio: Number((img.naturalWidth / renderedWidth).toFixed(2)),
            heightRatio: Number((img.naturalHeight / renderedHeight).toFixed(2)),
          };
        });
      });

      expect(metrics.length).toBeGreaterThanOrEqual(8);
      for (const item of metrics) {
        expect(item.complete && item.naturalWidth > 0, `broken eager hero image: ${item.src}`).toBe(true);
        expect(
          item.widthRatio,
          `overscaled eager hero image ${item.src}: natural ${item.naturalWidth}px vs rendered ${item.renderedWidth}px (${item.widthRatio}x > 4x)`,
        ).toBeLessThanOrEqual(4);
        expect(
          item.heightRatio,
          `overscaled eager hero image ${item.src}: natural ${item.naturalHeight}px vs rendered ${item.renderedHeight}px (${item.heightRatio}x > 4x)`,
        ).toBeLessThanOrEqual(4);
      }
    });
  }
});
