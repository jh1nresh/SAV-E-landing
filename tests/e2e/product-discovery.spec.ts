import { expect, test } from "@playwright/test";

const homeTitle = "Savvy · 存了就忘的好店，直接釘上地圖";
const homeEnglishTitle = "Savvy · Turn Forgotten Saves Into Your Food Map";
const plannerTitle = "Savvy 美食地圖收藏 App｜把想去的地方存成地圖";

test("homepage HTML and Markdown identify the same app and verified brand profiles", async ({ request }) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain(`<title>${homeTitle}</title>`);
  expect(html).toContain(`property="og:title" content="${homeTitle}"`);
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  expect(json).toBeTruthy();
  const graph = JSON.parse(json!)["@graph"];
  const app = graph.find((node: { "@type": string }) => node["@type"] === "SoftwareApplication");
  const organization = graph.find((node: { "@type": string }) => node["@type"] === "Organization");
  expect(app).toMatchObject({ name: "Savvy", operatingSystem: "iOS", applicationCategory: "TravelApplication", publisher: { "@id": organization["@id"] } });
  expect(app.description).toContain("美食地圖收藏 App");
  expect(app).not.toHaveProperty("aggregateRating");
  expect(app).not.toHaveProperty("offers");
  for (const profile of organization.sameAs) expect(html).toContain(`href="${profile}"`);
  expect(organization.sameAs).toHaveLength(5);

  const enResponse = await request.get("/?lang=en");
  expect(enResponse.ok()).toBe(true);
  const enHtml = await enResponse.text();
  expect(enHtml).toContain(`<title>${homeEnglishTitle}</title>`);
  expect(enHtml).toContain(`property="og:title" content="${homeEnglishTitle}"`);
  expect(enHtml).toContain('property="og:locale" content="en_US"');
  expect(enHtml).toContain(`name="twitter:title" content="${homeEnglishTitle}"`);
  expect(enHtml).toContain('"inLanguage":"en"');

  const markdown = await (await request.get("/index.md")).text();
  expect(markdown).toContain("# Savvy 美食地圖收藏 App");
  expect(markdown).toContain("確認地點");
});

test("flagship homepage / and /planner keep product titles and visible app labels", async ({ page }) => {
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

  await page.goto("/planner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Savvy 美食地圖收藏 App");
  await expect(page.locator(".trip-others h2")).toHaveText("我的行程");
  await expect(page).toHaveTitle(plannerTitle);
  await page.goto("/planner#app");
  await expect(page.locator(".app-intro-brand")).toHaveText("Savvy 美食地圖收藏 App");
  await expect(page).toHaveTitle(plannerTitle);
  await page.locator("#workspace-language").selectOption("en");
  const englishTitle = "Savvy saved-place app — Keep food and travel finds on your map";
  await expect(page).toHaveTitle(englishTitle);
  await expect(page.locator(".app-intro-brand")).toHaveText("Savvy saved-place app");
  await page.reload();
  await expect(page).toHaveTitle(englishTitle);
  await page.goto("/planner#trips");
  await expect(page).toHaveTitle(englishTitle);
  await page.locator("#workspace-language").selectOption("zh-Hant");
  await expect(page).toHaveTitle(plannerTitle);
});
