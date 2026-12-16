import { expect, test } from "@playwright/test";

const homeTitle = "Savvy · 存了就忘的好店，直接釘上地圖";
const homeEnglishTitle = "Savvy · Turn Forgotten Saves Into Your Food Map";

test("homepage HTML and Markdown identify the same app and verified brand profiles", async ({ request }) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain(`<title>${homeTitle}</title>`);
  expect(html).toContain(`property="og:title" content="${homeTitle}"`);
  const ldJsonBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  expect(ldJsonBlocks.length).toBeGreaterThanOrEqual(2);
  expect(ldJsonBlocks.some((b: { "@type"?: string }) => b["@type"] === "Organization")).toBe(true);
  const graph = ldJsonBlocks.find((b: { "@graph"?: unknown[] }) => Array.isArray(b["@graph"]))?.["@graph"];
  expect(Array.isArray(graph)).toBe(true);
  const app = graph.find((node: { "@type": string }) => node["@type"] === "SoftwareApplication");
  const organization = graph.find((node: { "@type": string }) => node["@type"] === "Organization");
  expect(app).toMatchObject({ name: "Savvy", operatingSystem: "iOS", applicationCategory: "TravelApplication", publisher: { "@id": organization["@id"] } });
  expect(app.description).toContain("美食地圖收藏 App");
  expect(app).not.toHaveProperty("aggregateRating");
  expect(Array.isArray(app.offers)).toBe(true);
  expect(app.offers.some((offer: { price?: string }) => offer.price === "0")).toBe(true);
  expect(organization.sameAs).toHaveLength(8);
  for (const profile of [
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
    "https://www.threads.com/@savvysave_",
    "https://www.instagram.com/savvysave_/",
    "https://x.com/savvysave_",
    "https://xhslink.cn/o/19TJXmbP1bp",
    "https://github.com/jh1nresh/SAV-E-landing",
  ]) {
    expect(organization.sameAs).toContain(profile);
    expect(html).toContain(`href="${profile}"`);
  }
  expect(organization.sameAs).toContain("https://jeezlabs.io");
  expect(organization.sameAs).toContain("https://sav-e.app");

  // Homepage / is statically rendered & CDN-cacheable (no searchParams dynamic opt-out);
  // ?lang=en still returns 200 with canonical / and public cache headers, while client hydration translates UI & title.
  const enResponse = await request.get("/?lang=en");
  expect(enResponse.ok()).toBe(true);
  expect(enResponse.headers()["cache-control"]).toContain("public");
  expect(enResponse.headers()["cache-control"]).toContain("s-maxage=3600");
  const enHtml = await enResponse.text();
  expect(enHtml).toMatch(/rel="canonical" href="https:\/\/savvy\.jeezlabs\.io\/?"/);

  const markdown = await (await request.get("/index.md")).text();
  expect(markdown).toContain("# Savvy 美食地圖收藏 App");
  expect(markdown).toContain("確認地點");
});

test("flagship homepage / and /planner redirects keep product titles and visible app labels", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.goto("/");
  await expect(page.locator("#sk-hero-heading")).toContainText("存了就忘的好店");
  await expect(page.locator("#sk-hero-heading")).toContainText("釘上地圖");
  await expect(page.locator(".sk-hero-sub")).toHaveText("貼上 IG、小紅書連結，出門打開就能順路吃。");
  await expect(page).toHaveTitle(homeTitle);

  await page.goto("/?lang=en");
  await expect(page).toHaveTitle(homeEnglishTitle);
  await expect(page.locator("#sk-hero-heading")).toContainText("Turn Forgotten Saves");
  await expect(page.locator("#sk-hero-heading")).toContainText("Your Food Map");
  await expect(page.locator(".sk-hero-sub")).toHaveText("Paste IG, RedNote, or Threads links and walk straight to every spot.");

  // /planner permanently redirects into /explore?tab=planner
  await page.goto("/planner");
  await expect(page).toHaveURL(/\/explore\?tab=planner$/);
  await expect(page.locator('[data-explore-tab="planner"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-explore-panel="planner"]')).toBeVisible();

  // Legacy /planner#app redirects cleanly to flagship /
  await page.goto("/planner#app");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#sk-hero-heading")).toContainText("存了就忘的好店");
});
