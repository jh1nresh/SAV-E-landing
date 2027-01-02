import { expect, test } from "@playwright/test";

const homeTitle = "Savvy · 無業配創作者美食地圖、捷運出口美食與 81 城旅行攻略";
const homeEnglishTitle = "Savvy · Ad-Free Creator Food Maps, Metro Exit Eats & 81-City Travel Guides";
const appTitle = "Savvy · 存了就忘的好店，直接釘上地圖";
const appEnglishTitle = "Savvy · Turn Forgotten Saves Into Your Food Map";

test("discovery schema lists exactly the visible city and station destinations in every locale", async ({ page }) => {
  for (const home of ["/", "/zh-cn", "/en", "/ja", "/ko"]) {
    await page.goto(home + "?view=food");
    const schema = JSON.parse(await page.locator('.food-home script[type="application/ld+json"]').textContent() ?? '{}');
    for (const [id, selector, count] of [
      ["featured-cities", ".fh-cities a, .fh-more a", 12],
      ["featured-stations", ".fh-metro a", 8],
    ] as const) {
      const list = schema["@graph"].find((node: { "@id": string }) => node["@id"]?.endsWith("#" + id));
      const links = await page.locator(selector).evaluateAll(nodes =>
        nodes.map(node => new URL(node.getAttribute("href")!, "https://savvy.jeezlabs.io").href),
      );
      expect(links).toHaveLength(count);
      expect(list.itemListElement.map((entry: { url: string }) => entry.url)).toEqual(links);
    }
  }
});

test("homepage / and /app HTML and Markdown identify curated explore home, iOS app, and verified brand profiles", async ({ request }) => {
  // The static app homepage links to the date-sensitive discovery view.
  const homeRes = await request.get("/");
  expect(homeRes.ok()).toBe(true);
  expect(homeRes.headers()["cache-control"]).toContain("public");
  expect(homeRes.headers()["cache-control"]).toContain("s-maxage=3600");
  const appHome = await homeRes.text();
  expect(appHome).toContain(`<title>${appTitle}</title>`);
  expect(appHome).toContain('href="/explore"');
  expect(appHome).not.toContain('href="/?view=food"');
  const homeMainStart = appHome.indexOf("<main ");
  const homeStripIdx = appHome.indexOf('data-testid="recent-food-maps-strip"');
  const homeMainEnd = appHome.indexOf("</main>");
  expect(homeMainStart).toBeGreaterThan(-1);
  expect(homeStripIdx).toBeGreaterThan(homeMainStart);
  expect(homeStripIdx).toBeLessThan(homeMainEnd);
  const discovery = await request.get("/?view=food");
  expect(discovery.ok()).toBe(true);
  const homeHtml = await discovery.text();
  expect(homeHtml).toContain('rel="canonical" href="https://savvy.jeezlabs.io/explore"');
  expect(homeHtml).toMatch(/<meta name="robots" content="noindex,\s*follow"\s*\/?>/);
  expect(homeHtml).toContain(`<title>${homeTitle}</title>`);
  expect(homeHtml).toContain(`property="og:title" content="${homeTitle}"`);
  const homeLd = [...homeHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const homeGraph = homeLd.find((b: { "@graph"?: unknown[] }) => Array.isArray(b["@graph"]))?.["@graph"];
  expect(Array.isArray(homeGraph)).toBe(true);
  const website = homeGraph.find((node: { "@type": string }) => node["@type"] === "WebSite");
  const organization = homeGraph.find((node: { "@type": string }) => node["@type"] === "Organization");
  const itemLists = homeGraph.filter((node: { "@type": string }) => node["@type"] === "ItemList");
  expect(website?.potentialAction?.["@type"]).toBe("SearchAction");
  expect(itemLists.length).toBeGreaterThanOrEqual(2);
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
    expect(homeHtml).toContain(`href="${profile}"`);
  }
  expect(organization.sameAs).toContain("https://jeezlabs.io");
  expect(organization.sameAs).toContain("https://sav-e.app");

  // Legacy /?lang=en canonicalizes via 301 to CDN-cacheable pure-SSR English /en
  const enQueryRedirect = await request.get("/?lang=en", { maxRedirects: 0 });
  expect(enQueryRedirect.status()).toBe(301);
  expect(enQueryRedirect.headers()["location"]).toMatch(/\/en$/);
  expect(enQueryRedirect.headers()["vary"]).toContain("Accept");
  const enQueryRes = await request.get("/?lang=en");
  expect(enQueryRes.ok()).toBe(true);
  expect(enQueryRes.headers()["cache-control"]).toContain("public");
  expect(enQueryRes.headers()["cache-control"]).toContain("s-maxage=3600");
  expect(await enQueryRes.text()).toContain('rel="canonical" href="https://savvy.jeezlabs.io/en"');

  // Dedicated /en localized home is pure SSR English
  const enHomeRes = await request.get("/en");
  expect(enHomeRes.ok()).toBe(true);
  expect(enHomeRes.headers()["cache-control"]).toContain("public");
  const enHomeHtml = await enHomeRes.text();
  expect(enHomeHtml).toContain(`<title>${appEnglishTitle}</title>`);
  expect(await (await request.get("/en?view=food")).text()).toContain(`<title>${homeEnglishTitle.replaceAll("&", "&amp;")}</title>`);
  expect(enHomeHtml).toContain('rel="canonical" href="https://savvy.jeezlabs.io/en"');

  const alternate = appHome.match(/<link rel="alternate" type="text\/markdown" href="([^"]+)"/)?.[1];
  expect(alternate).toBe("https://savvy.jeezlabs.io/index.md");
  const mdResponse = await request.get(new URL(alternate!).pathname);
  expect(mdResponse.ok()).toBe(true);
  const homeMd = await mdResponse.text();
  expect(homeMd).toContain("# Savvy");
  expect(homeMd).toContain("https://savvy.jeezlabs.io/app");

  // 2. Dedicated iOS App Showcase (/app)
  const appRes = await request.get("/app");
  expect(appRes.ok()).toBe(true);
  expect(appRes.headers()["cache-control"]).toContain("public");
  expect(appRes.headers()["cache-control"]).toContain("s-maxage=3600");
  const appHtml = await appRes.text();
  expect(appHtml).toContain(`<title>${appTitle}</title>`);
  expect(appHtml).not.toContain('data-testid="recent-food-maps-strip"');
  const appCanonical = appHtml.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  expect(appCanonical ? new URL(appCanonical).href : null).toBe("https://savvy.jeezlabs.io/");
  expect(appHtml).toMatch(/<meta name="robots" content="noindex,\s*follow"\s*\/?>/);
  const appLd = [...appHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const appGraph = appLd.find((b: { "@graph"?: unknown[] }) => Array.isArray(b["@graph"]))?.["@graph"];
  const app = appGraph.find((node: { "@type": string }) => node["@type"] === "SoftwareApplication");
  const faq = appGraph.find((node: { "@type": string }) => node["@type"] === "FAQPage");
  expect(app).toMatchObject({
    "@id": "https://savvy.jeezlabs.io/app#app",
    name: "Savvy",
    operatingSystem: "iOS",
    applicationCategory: "TravelApplication",
    publisher: { "@id": organization["@id"] },
  });
  expect(app.description).toContain("美食地圖收藏 App");
  expect(app).not.toHaveProperty("aggregateRating");
  expect(Array.isArray(app.offers)).toBe(true);
  expect(app.offers.some((offer: { price?: string }) => offer.price === "0")).toBe(true);
  expect(faq?.mainEntity?.length).toBe(4);

  const appMd = await (await request.get("/app.md")).text();
  expect(appMd).toContain("# Savvy 美食地圖收藏 App");
  expect(appMd).toContain("確認地點");
});

test("Explore Home (/), App Showcase (/app), and /planner redirects keep product titles and visible labels", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.goto("/");
  await expect(page.locator("#sk-hero-heading")).toContainText("存了就忘的好店");
  await expect(page).toHaveTitle(appTitle);
  await page.locator('.editorial-tabs a[href="/explore"]').click();
  await expect(page).toHaveURL(/\/explore$/);
  await page.goto("/?view=food");
  await expect(page.locator(".fh-intro h1")).toContainText("想吃點什麼？");
  await expect(page.locator('form[role="search"][action="/explore"] input[name="q"]')).toBeVisible();
  await expect(page).toHaveTitle(homeTitle);

  await page.goto("/?lang=en");
  await expect(page).toHaveTitle(appEnglishTitle);
  await expect(page.locator('.editorial-tabs a[href="/explore"]')).toHaveText("Explore");
  await page.goto("/en?view=food");
  await expect(page).toHaveTitle(homeEnglishTitle);
  await expect(page.locator(".fh-intro h1")).toContainText("eat next?");

  await page.goto("/app");
  await expect(page.locator("#sk-hero-heading")).toContainText("存了就忘的好店");
  await expect(page.locator("#sk-hero-heading")).toContainText("釘上地圖");
  await expect(page.locator(".sk-hero-sub")).toHaveText("貼上 IG、小紅書連結，出門打開就能順路吃。");
  await expect(page).toHaveTitle(appTitle);

  await page.goto("/app?lang=en");
  await expect(page).toHaveTitle(appEnglishTitle);
  await expect(page.locator("#sk-hero-heading")).toContainText("Turn Forgotten Saves");
  await expect(page.locator("#sk-hero-heading")).toContainText("Your Food Map");
  await expect(page.locator(".sk-hero-sub")).toHaveText("Paste IG, RedNote, or Threads links and walk straight to every spot.");

  // /planner permanently redirects into /explore?tab=planner
  await page.goto("/planner");
  await expect(page).toHaveURL(/\/explore\?tab=planner$/);
  await expect(page.locator('[data-explore-tab="planner"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-explore-panel="planner"]')).toBeVisible();

  // Legacy /planner#app redirects cleanly to /app
  await page.goto("/planner#app");
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.locator("#sk-hero-heading")).toContainText("存了就忘的好店");
});
