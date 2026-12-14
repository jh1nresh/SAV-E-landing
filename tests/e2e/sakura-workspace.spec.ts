import { expect, test } from "@playwright/test";

test("homepage / is crawlable and links to guides while /planner serves the trip workspace", async ({ request }) => {
  const home = await request.get("/", { headers: { Accept: "text/html" } });
  expect(home.ok()).toBe(true);
  expect(home.headers()["cache-control"]).toContain("public");
  expect(home.headers()["cache-control"]).toContain("s-maxage=3600");
  const html = await home.text();
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  expect(canonical ? new URL(canonical).href : null).toBe("https://savvy.jeezlabs.io/");
  expect(html).toMatch(/<meta name="apple-itunes-app" content="app-id=6769216556"\s*\/?>/);
  expect(html).toMatch(/<h1\b[^>]*id="sk-hero-heading"/);
  expect(html).toContain("釘上地圖");
  for (const path of ["/explore", "/zh-tw/travel", "/zh-tw/posts", "/zh-tw/guides", "/metro", "/shanghai", "/planner", "/privacy", "/support"]) {
    expect(html).toContain(`href="${path}"`);
  }
  const planner = await request.get("/planner", { headers: { Accept: "text/html" } });
  expect(planner.ok()).toBe(true);
  expect(planner.headers()["cache-control"]).toContain("public");
  expect(planner.headers()["cache-control"]).toContain("s-maxage=3600");
  const plannerHtml = await planner.text();
  expect(plannerHtml).toContain('<link rel="canonical" href="https://savvy.jeezlabs.io/planner">');
  expect(plannerHtml).toContain("<h1>Savvy 美食地圖收藏 App</h1>");
  for (const city of ["taipei", "shanghai"]) {
    const oldMapLink = await request.get(`/?city=${city}`, { maxRedirects: 0 });
    expect(oldMapLink.status()).toBe(308);
    expect(oldMapLink.headers().location).toBe(`/metro?city=${city}`);
  }
  expect((await request.get("/?city=not-shanghai", { maxRedirects: 0 })).status()).toBe(200);
  const library = await (await request.get("/trips/library.json")).json();
  const posts = library.filter((item: { kind: string }) => item.kind === "post");
  expect(posts.length).toBeGreaterThanOrEqual(45);
  expect(new Set(posts.map((post: { source: string }) => post.source)).size).toBe(posts.length);
  const index = await (await request.get("/zh-tw/posts")).text();
  for (const { source } of posts) {
    expect(source).toMatch(/^https:\/\/www\.threads\.com\/@savvysave_\/post\/[A-Za-z0-9_-]+$/);
    expect(index).toContain(`href="${source}"`);
  }
});

test("flagship / Kree8 landing page covers download CTAs, interactive previews, language switch, legacy hash redirects, and responsive fit", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, `flagship / overflow at ${width}px`).toBeLessThanOrEqual(0);
  }

  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto("/");
  await expect(page.locator("header.site-chrome nav.top")).toBeVisible();
  for (const href of ["/explore", "/metro", "/zh-tw/travel", "/zh-tw/posts", "/planner#app"]) {
    await expect(page.locator(`header.site-chrome .editorial-tabs a[href="${href}"]`)).toBeVisible();
  }
  await expect(page.locator("#sk-hero-heading")).toContainText("存了就忘的好店");
  await expect(page.locator(".sl-hero-actions a.sk-btn-accent")).toHaveAttribute(
    "href",
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
  );

  // Interactive Taxi Card toggle & iOS app screen switcher
  const taxiBtn = page.locator(".sk-mini-btn");
  await taxiBtn.click();
  await expect(page.locator(".sk-mini-driver")).toBeVisible();
  await taxiBtn.click();
  await expect(page.locator(".sk-mini-place")).toBeVisible();

  const craftTabs = page.locator('[id^="craft-tab-"]');
  await expect(craftTabs).toHaveCount(4);
  await craftTabs.first().click();
  await expect(craftTabs.first()).toHaveAttribute("aria-selected", "true");

  // Mobile 320px opens drawer menu cleanly without overflow
  await page.setViewportSize({ width: 320, height: 740 });
  const mobileNav = page.locator("header.site-chrome details.mobile-nav");
  await mobileNav.locator("summary").click();
  await expect(mobileNav.locator('a[href="/explore"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(mobileNav).not.toHaveAttribute("open", "");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // Language switcher translates homepage copy to English cleanly
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.locator("[data-lang-trigger]").click();
  await page.locator('#site-lang-menu [data-l="en"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#sk-hero-heading")).toContainText("Turn Forgotten Saves");

  // Legacy homepage workspace hashes redirect to /planner preserving query & fragment
  for (const [legacyUrl, expectedPattern] of [
    ["/#app", /\/planner#app$/],
    ["/#trips", /\/planner#trips$/],
    ["/?lang=en#atlas?view=metro", /\/planner\?lang=en#atlas\?view=metro$/],
    ["/?lang=en#collection", /\/planner\?lang=en#collection$/],
    ["/#journey", /\/planner#journey$/],
  ] as const) {
    await page.goto(legacyUrl);
    await expect(page, legacyUrl).toHaveURL(expectedPattern);
  }
});

test("/planner opens collections and Atlas, and Shanghai links to the Lan Xin guide", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/planner");
  const main = page.locator("#workspace");
  await expect(page.locator(".workspace-tabs .seams span")).toHaveCount(6);
  await expect(page.locator(".appbar .mobile-nav")).toBeHidden();

  await expect(main.getByRole("heading", { name: "我的行程", exact: true })).toBeVisible();
  // Top navbar exposes direct links to Home (#trips), /explore, /metro, /zh-tw/travel, /zh-tw/posts, and #app
  await expect(page.locator('.workspace-tabs a[href="#trips"]')).toHaveText("Home");
  await expect(page.locator('.workspace-tabs a[href="#trips"]')).toHaveAttribute("aria-current", "page");
  await expect(page.locator('.workspace-tabs a[href="/explore"]')).toHaveText("探索");
  await expect(page.locator('.workspace-tabs a[href="/explore"]')).not.toHaveAttribute("aria-current", "page");
  await expect(page.locator('.workspace-tabs a[href="/metro"]')).toHaveText("捷運美食");
  await expect(page.locator('.workspace-tabs a[href="/zh-tw/travel"]')).toHaveText("旅行攻略");
  await expect(page.locator('.workspace-tabs a[href="/zh-tw/posts"]')).toHaveText("城市貼文");
  await expect(page.locator('.workspace-tabs a[href="#app"]')).toHaveText("App");
  // Legacy workspace hash deep-links remain functional on /planner
  await page.goto("/planner#collection");
  await expect(main.getByRole("heading", { name: "攻略與原文" })).toBeVisible();
  await main.getByRole("combobox", { name: "依內容類型篩選" }).selectOption("post");
  await expect(main.locator('.col-ws-publications a[href^="https://www.threads.com/"]').first()).toBeVisible();
  await page.goto("/planner#atlas");
  await expect(main.locator(".atlas-ws-stat strong")).toHaveText("0 / 9");
  await main.getByRole("button", { name: "我去過上海" }).click();
  await expect(main.locator(".atlas-ws-stat strong")).toHaveText("1 / 9");
  await page.goto("/planner#journey");
  await expect(main.getByRole("heading", { name: "遊記", exact: true })).toBeVisible();
  await page.goto("/planner#trips");
  await main.locator('a[href^="#trip/shanghai-walk"]').first().click();
  await main.getByRole("link", { name: "蘭心", exact: true }).press("Enter");
  await expect(page).toHaveURL(/#guide\/shanghai.*stop=lan-xin/);
  await expect(main.getByRole("link", { name: /完整原文/ })).toHaveAttribute("href", "/zh-tw/travel/shanghai-benbang");
});

test("the phone menu opens with a keyboard and closes after choosing a workspace tab", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/planner#trips");
  const menu = page.locator(".appbar .mobile-nav");
  const trigger = menu.locator("summary");
  await expect(trigger).toHaveAccessibleName("選單");
  await expect(page.locator(".appnav")).toBeHidden();
  await expect(menu.getByRole("link", { name: "App", exact: true })).toBeHidden();

  await trigger.press("Enter");
  await expect(menu.getByRole("link", { name: "探索", exact: true })).toHaveAttribute("href", "/explore");
  const appTab = menu.getByRole("link", { name: "App", exact: true });
  await appTab.focus();
  await appTab.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(appTab).toBeHidden();

  await trigger.click();
  await appTab.press("Enter");
  await expect(page).toHaveURL(/#app$/);
  await expect(page.locator("#workspace")).toBeFocused();
  await expect(appTab).toBeHidden();
  await trigger.click();
  await expect(appTab).toHaveAttribute("aria-current", "page");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("the brand, language or beta controls, and hamburger fit at 320px in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [path, header, controls] of [
    ["/planner", ".shellbar", ".header-actions"],
    ["/zh-tw/travel", "nav.top", ".header-actions"],
  ]) {
    for (const lang of ["zh-Hant", "en"]) {
      await page.goto(lang === "en" ? `${path}?lang=en` : path);
      const nav = page.locator(header);
      await expect(nav.locator(".mobile-nav summary")).toHaveAccessibleName(lang === "en" ? "Menu" : "選單");
      const gaps = await nav.evaluate(async (element, controls) => {
        await document.fonts.ready;
        const brand = document.createRange();
        brand.selectNodeContents(element.querySelector(".brand")!);
        const actions = element.querySelector(controls)!.getBoundingClientRect();
        const menu = element.querySelector(".mobile-nav summary")!.getBoundingClientRect();
        return [actions.left - brand.getBoundingClientRect().right, menu.left - actions.right, innerWidth - menu.right];
      }, controls);
      for (const gap of gaps) expect(gap, `${path} ${lang}`).toBeGreaterThanOrEqual(4);
    }
  }
});

test("Sakuga signup buttons close, validate and confirm using the existing API", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let requests = 0;
  await page.route("**/api/test-list", async route => {
    requests++;
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ email: "savvy-test@example.com" });
    await route.fulfill({ json: { state: "confirmed" } });
  });

  await page.goto("/planner#app");
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute("content", "app-id=6769216556");
  await expect(page.locator(".appbar").getByRole("link", { name: "預購 iOS App" })).toHaveAttribute(
    "href",
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
  );
  const launcher = page.locator("#workspace").getByRole("button", { name: "加入 TestFlight 搶先測試" });
  await launcher.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator('a[href*="testflight.apple.com/join/"]:visible')).toHaveCount(1);
  await expect(dialog.locator('a[href*="apps.apple.com/app/savvy-turn-links-into-pins/id6769216556"]:visible')).toHaveCount(1);
  const close = dialog.locator('sakuga-button[variant="secondary"]');
  const submit = dialog.locator('sakuga-button[variant="primary"]');
  await expect(close.getByRole("button", { name: "關閉" })).toBeVisible();
  await close.getByRole("button").focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await launcher.click();
  const email = dialog.getByRole("textbox", { name: "Email" });
  await email.fill("invalid");
  await submit.getByRole("button").click();
  expect(requests).toBe(0);
  await email.fill("savvy-test@example.com");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await submit.getByRole("button").click();
  await expect(dialog.getByRole("status")).toContainText("已寄出 iOS TestFlight 試用邀請");
  await expect(email).toBeEmpty();
  await expect.poll(() => submit.evaluate(el => Number((el.shadowRoot?.querySelector("button") as HTMLElement).style.getPropertyValue("--ok")))).toBeGreaterThan(0.3);
  expect(requests).toBe(1);
  await email.fill("savvy-test@example.com");
  await email.press("Enter");
  await expect.poll(() => requests).toBe(2);
});

test("English signup labels and confirmation expose both Pre-Order and TestFlight", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/test-list", route => route.fulfill({ json: { state: "confirmed" } }));
  await page.goto("/planner?lang=en#app");
  await expect(page.locator(".appbar").getByRole("link", { name: "Pre-Order App" })).toHaveAttribute(
    "href",
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
  );
  await page.locator("#workspace").getByRole("button", { name: "Try Now on TestFlight" }).click();
  const dialog = page.getByRole("dialog", { name: "Join Savvy TestFlight & Pre-Order" });
  await dialog.getByRole("textbox", { name: "Email" }).fill("savvy-test@example.com");
  await dialog.getByRole("button", { name: "Get TestFlight Link" }).click();
  await expect(dialog.getByRole("status")).toContainText("Your iOS TestFlight invite & App Store pre-order link are on the way.");
});

test("/earlyaccess renders the dedicated TestFlight & Pre-Order conversion page in zh-Hant and English", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const payloads: Array<Record<string, unknown>> = [];
  await page.route("**/api/test-list", async route => {
    payloads.push(route.request().postDataJSON());
    await route.fulfill({ json: { state: "confirmed" } });
  });

  const enSsr = await request.get("/earlyaccess?lang=en");
  expect(enSsr.ok()).toBe(true);
  const enSsrHtml = await enSsr.text();
  expect(enSsrHtml).toContain("Savvy Early Access: Try on TestFlight &amp; Pre-Order on App Store");
  expect(enSsrHtml).toContain('property="og:locale" content="en_US"');

  await page.goto("/earlyaccess");
  await expect(page.locator("#sl-ea-title")).toContainText("搶先試用 Savvy");
  const zhCard = page.locator("#early-access");
  await expect(zhCard).toBeVisible();
  await zhCard.getByRole("textbox", { name: "Email" }).fill("early@example.com");
  await zhCard.getByRole("button", { name: "寄出 TestFlight 邀請" }).click();
  await expect(zhCard.getByRole("status")).toContainText("已寄出 iOS TestFlight 試用邀請");
  expect(payloads).toEqual([{ email: "early@example.com", guideSlug: "earlyaccess" }]);
  await page.locator(".sl-ea-back").click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/earlyaccess?lang=en");
  await expect(page.locator("#sl-ea-title")).toContainText("Try Savvy early");
  const enCard = page.locator("#early-access");
  await expect(enCard).toBeVisible();
  await enCard.getByRole("textbox", { name: "Email" }).fill("early-en@example.com");
  await enCard.getByRole("button", { name: "Send TestFlight invite" }).click();
  await expect(enCard.getByRole("status")).toContainText("Your iOS TestFlight invite email is on the way.");
  expect(payloads[1]).toEqual({ email: "early-en@example.com", guideSlug: "earlyaccess", lang: "en" });
});

for (const width of [320, 1280]) {
  test(`Atlas switches between city scenes and metro food at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 667 : 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/planner#atlas");
    const views = page.locator(".atlas-ws-views");
    await expect(views.getByRole("link", { name: "城市", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".atlas-ws-metro-frame")).toHaveCount(0);
    await page.locator(".atlas-ws-tile").filter({ hasText: "台北" }).click();

    await views.getByRole("link", { name: "捷運美食" }).press("Enter");
    await expect(page).toHaveURL(/#atlas\?view=metro$/);
    await expect(views.getByRole("link", { name: "捷運美食" })).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".atlas-ws-frame")).toHaveCount(0);

    const frame = page.frameLocator(".atlas-ws-metro-frame");
    const tiles = page.locator(".atlas-ws-index .atlas-ws-tile");
    const cityIndex = (await page.locator(".atlas-ws-metro-mode .atlas-ws-index").boundingBox())!;
    const metro = (await page.locator(".atlas-ws-metro").boundingBox())!;
    if (width === 320) expect(cityIndex.y).toBeLessThan(metro.y);
    else expect(cityIndex.x).toBeGreaterThan(metro.x);
    await expect(tiles.filter({ hasText: "台北" })).toHaveAttribute("aria-pressed", "true");
    await expect(frame.locator(".metro-hub")).toBeVisible();
    await expect(frame.locator("#taipei")).toBeVisible();
    await expect(frame.locator(".metro-search-panel")).toBeVisible();
    await expect(frame.locator("nav.top")).toBeHidden();
    await expect(frame.locator("footer.site")).toBeHidden();
    await expect(frame.locator(".guide-back")).toBeHidden();
    await expect(page.locator(".atlas-ws-metro-guides")).toHaveAttribute("href", "/metro");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await page.locator("#workspace-language").selectOption("en");
    await expect(frame.locator("html")).toHaveAttribute("lang", "en");
    await expect(views.getByRole("link", { name: "Metro food" })).toBeVisible();
    if (width <= 480) {
      await page.locator(".appbar .mobile-nav summary").click();
      await page.locator(".appbar .mobile-nav-theme").click();
      await page.locator(".appbar .mobile-nav summary").click();
    } else {
      await page.locator(".appbar .theme-switch").click();
    }
    await expect(frame.locator("body")).toHaveCSS("background-color", "rgb(10, 10, 9)");
    await page.locator(".atlas-ws-index").getByRole("button", { name: "Tokyo", exact: true }).click();
    await expect(page.getByText("There are no metro food guides for this city yet.")).toBeVisible();
    await expect(page.locator(".atlas-ws-metro-frame")).toHaveCount(0);
    await tiles.filter({ hasText: "Shanghai" }).click();
    await expect(tiles.filter({ hasText: "Shanghai" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".atlas-ws-metro-guides")).toHaveAttribute("href", "/shanghai");
    await expect(frame.locator("#shanghai")).toBeVisible();
    await expect(frame.locator("html")).toHaveAttribute("lang", "en");
    await expect(frame.locator("nav.top")).toBeHidden();
    await frame.locator('#shanghai a.metro-station-card[href="/metro/shanghai-yuyuan?lang=en"]').click();
    await expect(page).toHaveURL(/\/metro\/shanghai-yuyuan\?lang=en$/);
    await page.goBack();
    await expect(page).toHaveURL(/#atlas\?view=metro$/);
    await expect(page.locator(".atlas-ws-metro-frame")).toBeVisible();

    await page.locator("#workspace-language").selectOption("zh-Hant");
    await views.getByRole("link", { name: "城市", exact: true }).click();
    await expect(page).toHaveURL(/#atlas$/);
    await expect(page.locator(".atlas-ws-metro-frame")).toHaveCount(0);
    await expect(page.locator(".atlas-ws-tile").filter({ hasText: "上海" })).toHaveAttribute("aria-pressed", "true");
  });
}

test("an English deep link opens Atlas directly in the English metro view", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 667 });
  await page.goto("/planner?lang=en#atlas?view=metro");
  const frame = page.frameLocator(".atlas-ws-metro-frame");
  await expect(frame.locator("html")).toHaveAttribute("lang", "en");
  await expect(frame.locator("#shanghai")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Atlas views" }).getByRole("link", { name: "Metro food" }))
    .toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Browse all Shanghai metro food guides →" })).toHaveAttribute("href", "/shanghai");
  await page.locator(".atlas-ws-tile").filter({ hasText: "Taipei" }).click();
  await expect(frame.locator("#taipei")).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse all metro food guides →" })).toHaveAttribute("href", "/metro");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("Sakuga Atlas tabs animate in place and retain keyboard focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/planner#atlas");
  const views = page.locator(".atlas-ws-views");
  const rail = views.locator("sakuga-tabs");
  await expect(rail.locator(".seams span")).toHaveCount(2);
  const tube = rail.locator('[part="indicator"]');
  await expect(tube).toBeVisible();
  await rail.evaluate(el => el.setAttribute("data-test-original", ""));
  const start = await tube.evaluate(el => getComputedStyle(el).transform);
  const metro = views.getByRole("link", { name: "捷運美食" });
  await metro.press("Enter");
  await expect(page).toHaveURL(/#atlas\?view=metro$/);
  await expect(rail).toHaveAttribute("data-test-original", "");
  await expect(metro).toBeFocused();
  await expect(metro).toHaveAttribute("aria-current", "page");
  await expect.poll(() => tube.evaluate(el => getComputedStyle(el).transform)).not.toBe(start);
  await expect(metro).toHaveAttribute("data-raised", "");
  await page.goBack();
  await expect(views.getByRole("link", { name: "城市", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".atlas-ws-metro-frame")).toHaveCount(0);
});

test("Explore hero image fills 100% of the spotlight card width across desktop viewports", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/planner");
    const track = page.locator(".trip-feature .trip-cover-track").first();
    const win = page.locator(".trip-feature .trip-window").first();
    const img = page.locator(".trip-feature .trip-window .trip-photo").first();
    await expect(img).toBeVisible();
    const [trackBox, winBox, imgBox] = await Promise.all([
      track.boundingBox(),
      win.boundingBox(),
      img.boundingBox(),
    ]);
    expect(trackBox && winBox && imgBox, `missing boxes at ${width}px`).toBeTruthy();
    expect(Math.abs(winBox!.width - trackBox!.width), `trip-window width at ${width}px`).toBeLessThanOrEqual(2);
    expect(Math.abs(imgBox!.width - trackBox!.width), `trip-photo width at ${width}px`).toBeLessThanOrEqual(2);
    expect(Math.abs(imgBox!.height - winBox!.height), `trip-photo height at ${width}px`).toBeLessThanOrEqual(2);
  }
});

test("Scheme A workspace renders editorial desk, explore filter/search, metro pills, and collapsible travel tools", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/planner");

  // Clutter removed: no fake trip-stats or duplicate hero quick-link bar
  await expect(page.locator(".trip-stats")).toHaveCount(0);
  await expect(page.locator(".trip-feature-bar")).toHaveCount(0);

  // Above-the-fold right rail: 4 weekly visual picks + Metro quick entry (no wrong-city photos)
  await expect(page.locator(".home-weekly .home-pick-row")).toHaveCount(4);
  await expect(page.locator('.home-weekly img[src*="seoul-scene"], .home-weekly img[src*="discovery-live-tokyo"]')).toHaveCount(0);
  await expect(page.locator('.home-metro-quick a[href="/metro"]')).toBeVisible();
  await expect(page.locator('.home-metro-quick a[href="/metro?city=shanghai"]')).toBeVisible();

  // Value banner with H1 & verified metrics
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Savvy 美食地圖收藏 App");
  await expect(page.locator(".home-value-metrics .home-metric")).toHaveCount(4);

  // Explore feed filter chips + distinct Card 1 cover + authentic photography
  await expect(page.locator(".home-explore-grid .home-explore-card")).toHaveCount(9);
  await expect(page.locator(".home-explore-grid .home-explore-card").first().locator("img")).toHaveAttribute("src", "/posts/taipei-dec-2026-exhibitions/02.webp");
  await expect(page.locator('.home-explore-grid img[src*="seoul-scene"], .home-explore-grid img[src*="discovery-live-tokyo"]')).toHaveCount(0);
  await page.locator('.home-explore-chip[data-filter="shanghai"]').click();
  await expect(page.locator('.home-explore-chip[data-filter="shanghai"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".home-explore-grid .home-explore-card")).toHaveCount(3);
  await page.locator('.home-explore-chip[data-filter="overseas"]').click();
  await expect(page.locator(".home-explore-grid .home-explore-card")).toHaveCount(3);
  await expect(page.locator(".home-explore-grid .home-explore-media--editorial")).toHaveCount(3);
  await expect(page.locator(".home-explore-grid img")).toHaveCount(0);

  // Real site-wide instant search (curated cards + /trips/library.json)
  const search = page.locator("#home-explore-search");
  await search.fill("龍山寺");
  await expect(page.locator('.home-search-library a[href="/metro/longshan-temple"]')).toBeVisible();
  await search.fill("莫內");
  await expect(page.locator('.home-explore-grid a[href="/zh-tw/travel/taipei-dec-2026-exhibitions"]')).toBeVisible();
  await search.fill("");

  // Visual Metro Food Map cards use real illustrated previews + hot-station pills
  await expect(page.locator('.home-metro-card img[src="/trips/news-assets/metro-taipei-preview.webp"]')).toBeVisible();
  await expect(page.locator('.home-metro-card img[src="/trips/news-assets/metro-shanghai-preview.webp"]')).toBeVisible();
  await expect(page.locator('.home-metro-card a[href="/metro/dongmen"]')).toBeVisible();
  await expect(page.locator('.home-metro-card a[href="/metro/shanghai-yuyuan"]')).toBeVisible();

  // Travel tools drawer is collapsed by default and opens cleanly with working FX + clocks
  const toolsDrawer = page.locator(".trip-tools-drawer");
  await expect(toolsDrawer).not.toHaveAttribute("open", "");
  await toolsDrawer.locator("summary").click();
  await expect(toolsDrawer).toHaveAttribute("open", "");
  await expect(toolsDrawer.locator(".trip-fx output")).not.toBeEmpty();
  await expect(toolsDrawer.locator("time[data-zone]").first()).toHaveText(/^\d{2}:\d{2}$/);
});

test("Scheme A workspace has zero horizontal overflow across viewports and translates cleanly in English", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/planner");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/planner?lang=en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Savvy saved-place app");
  await expect(page.locator(".home-weekly-head h2")).toHaveText("Weekly picks");
  await expect(page.locator(".home-explore-head h2")).toHaveText("Explore city finds");
  await expect(page.locator(".home-metro-section h2")).toHaveText("Metro Station Food Maps");

  // Searching English placeholder term ("Monet") matches translated teaser
  await page.locator("#home-explore-search").fill("Monet");
  await expect(page.locator('.home-explore-grid a[href="/zh-tw/travel/taipei-dec-2026-exhibitions"]')).toBeVisible();

  // Modified sample trip stops bypass SSR default hydration so updated stop counts render on reload
  await page.evaluate(() => {
    localStorage.setItem(
      "savvy.workspace.trips.v1",
      JSON.stringify([
        { id: "shanghai-walk", title: "上海弄堂散步", city: "上海", image: "/trips/news-assets/wukang-wide.webp", days: [["wukang", "anfu", "chun"], ["lan-xin", "chun"]] },
        { id: "taipei-food", title: "台北小吃一日走", city: "台北", image: "/trips/news-assets/discovery-live-taipei.webp", days: [["shop-xiaowang", "shop-yuanfang", "shop-zhouji"]] },
      ]),
    );
  });
  await page.goto("/planner");
  await expect(page.locator('a[href="#trip/shanghai-walk"] small')).toHaveText("2 天 · 5 個地點");
});
