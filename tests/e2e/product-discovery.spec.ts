import { expect, test } from "@playwright/test";

const title = "Savvy 美食地圖收藏 App｜把想去的地方存成地圖";

test("homepage HTML and Markdown identify the same app and verified brand profiles", async ({ request }) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain(`<title>${title}</title>`);
  expect(html).toContain(`property="og:title" content="${title}"`);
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
  const markdown = await (await request.get("/index.md")).text();
  expect(markdown).toContain("# Savvy 美食地圖收藏 App");
  expect(markdown).toContain("確認地點");
});

test("flagship homepage / and /planner keep product titles and visible app labels", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SAVVY");
  await expect(page.locator("#cover-subtitle")).toHaveText("把刷到的好店，變成真的去過。");
  await expect(page).toHaveTitle(title);

  await page.goto("/?lang=en");
  const homeEnglishTitle = "Savvy saved-place app: Keep food and travel finds on your map";
  await expect(page).toHaveTitle(homeEnglishTitle);
  await expect(page.locator("#cover-subtitle")).toHaveText("Turn saved links into places you actually walk.");

  await page.goto("/planner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Savvy 美食地圖收藏 App");
  await expect(page.locator(".trip-others h2")).toHaveText("我的行程");
  await expect(page).toHaveTitle(title);
  await page.goto("/planner#app");
  await expect(page.locator(".app-intro-brand")).toHaveText("Savvy 美食地圖收藏 App");
  await expect(page).toHaveTitle(title);
  await page.locator("#workspace-language").selectOption("en");
  const englishTitle = "Savvy saved-place app — Keep food and travel finds on your map";
  await expect(page).toHaveTitle(englishTitle);
  await expect(page.locator(".app-intro-brand")).toHaveText("Savvy saved-place app");
  await page.reload();
  await expect(page).toHaveTitle(englishTitle);
  await page.goto("/planner#trips");
  await expect(page).toHaveTitle(englishTitle);
  await page.locator("#workspace-language").selectOption("zh-Hant");
  await expect(page).toHaveTitle(title);
});
