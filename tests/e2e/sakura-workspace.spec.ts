import { expect, test } from "@playwright/test";

test("homepage / and /explore are crawlable with 301 /planner redirects and link to the public library", async ({ request }) => {
  const home = await request.get("/", { headers: { Accept: "text/html" } });
  expect(home.ok()).toBe(true);
  expect(home.headers()["cache-control"]).toContain("public");
  expect(home.headers()["cache-control"]).toContain("s-maxage=3600");
  const html = await home.text();
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  expect(canonical ? new URL(canonical).href : null).toBe("https://savvy.jeezlabs.io/");
  expect(html).toMatch(/<meta name="apple-itunes-app" content="app-id=6769216556"\s*\/?>/);
  expect(html).toMatch(/<h1\b[^>]*id="ask-hero-heading"/);
  expect(html).toContain('href="/?view=food"');
  expect(await (await request.get("/?view=food")).text()).toContain('action="/explore"');
  for (const path of ["/app", "/explore", "/zh-tw/travel", "/zh-tw/posts", "/zh-tw/guides", "/metro", "/shanghai", "/explore?tab=planner", "/privacy", "/support"]) {
    expect(html).toContain(`href="${path}"`);
  }
  const appPage = await request.get("/app", { headers: { Accept: "text/html" } });
  expect(appPage.ok()).toBe(true);
  expect(appPage.headers()["cache-control"]).toContain("public");
  expect(appPage.headers()["cache-control"]).toContain("s-maxage=3600");
  const appHtml = await appPage.text();
  expect(appHtml).toContain('<link rel="canonical" href="https://savvy.jeezlabs.io/app"');
  expect(appHtml).toMatch(/<h1\b[^>]*id="sk-hero-heading"/);
  expect(appHtml).toContain("釘上地圖");
  for (const [from, to] of [
    ["/planner", "/explore?tab=planner"],
    ["/planner/", "/explore?tab=planner"],
    ["/planner.md", "/explore.md"],
    ["/trips/index.html", "/explore?tab=planner"],
  ] as const) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status(), from).toBe(301);
    expect(res.headers().location, from).toBe(to);
  }
  const explore = await request.get("/explore", { headers: { Accept: "text/html" } });
  expect(explore.ok()).toBe(true);
  expect(explore.headers()["cache-control"]).toContain("public");
  expect(explore.headers()["cache-control"]).toContain("s-maxage=3600");
  const exploreMd = await request.get("/explore", { headers: { Accept: "text/markdown" } });
  expect(exploreMd.ok()).toBe(true);
  expect((exploreMd.headers().vary ?? "").toLowerCase().split(/,\s*/)).toContain("accept");
  const exploreHtml = await explore.text();
  expect(exploreHtml).toContain('<link rel="canonical" href="https://savvy.jeezlabs.io/explore"');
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

test("App home and food discovery and /app Kree8 showcase cover search, seasonal strip, interactive previews, language switch, legacy hash redirects, and responsive fit", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(homeOverflow, `App home / overflow at ${width}px`).toBeLessThanOrEqual(0);
    await page.goto("/app");
    const appOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(appOverflow, `/app overflow at ${width}px`).toBeLessThanOrEqual(0);
  }

  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto("/");
  await expect(page.locator("header.site-chrome nav.top")).toBeVisible();
  for (const href of ["/?view=food", "/metro", "/zh-tw/travel", "/zh-tw/posts"]) {
    await expect(page.locator(`header.site-chrome .editorial-tabs a[href="${href}"]`)).toBeVisible();
  }
  await expect(page.locator('header.site-chrome .editorial-tabs a[href="/planner#app"]')).toHaveCount(0);
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveAttribute(
    "href",
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
  );
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveAttribute("data-cta-surface", "header_nav");
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveAttribute("target", "_blank");
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveText("免費預購");
  await expect(page.locator("#ask-hero-heading")).toBeVisible();
  await expect(page.locator('.editorial-tabs a[href="/app"]')).toHaveCount(0);
  await page.locator('.editorial-tabs a[href="/?view=food"]').click();
  await expect(page.locator(".fh-intro h1")).toBeVisible();
  const picks = page.locator(".topic-story .topic-title");
  await expect(picks).toHaveCount(5);
  expect(new Set(await picks.evaluateAll(links => links.map(link => link.getAttribute("href")))).size).toBe(5);
  await expect(page.locator(".fh-cities a")).toHaveCount(4);
  await expect(page.locator(".fh-metro a")).toHaveCount(8);
  await page.locator("nav.top .brand").click();
  await expect(page.locator("#ask-hero-heading")).toBeVisible();

  // Dedicated /app Kree8 showcase & interactive demos
  await page.goto("/app");
  await expect(page.locator("#sk-hero-heading")).toContainText("存了就忘的好店");
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveAttribute(
    "href",
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
  );
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveAttribute("data-cta-surface", "header_nav");
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveAttribute("target", "_blank");
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveText("免費預購");
  const expectedTestFlightUrl =
    process.env.NEXT_PUBLIC_TESTFLIGHT_URL?.trim() || "https://testflight.apple.com/join/aSVm9hRJ";
  await expect(page.locator(".sl-hero-actions a.sk-btn-accent")).toHaveAttribute(
    "href",
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
  );
  await expect(page.locator(".sl-hero-actions a.sk-btn-earlyaccess")).toHaveAttribute(
    "href",
    expectedTestFlightUrl,
  );
  await expect(page.locator("#early-access a.sl-btn-launch-ghost")).toHaveCount(0);

  // Interactive Clue tabs, Saved Spot Card toggle & Arrived stamp
  const demoTabs = page.locator('[id^="demo-tab-"]');
  await expect(demoTabs).toHaveCount(3);
  await demoTabs.nth(1).click();
  await expect(demoTabs.nth(1)).toHaveAttribute("aria-selected", "true");

  const spotToggleBtn = page.locator(".sg-flip-btn");
  await spotToggleBtn.click();
  await expect(page.locator(".sg-spot-face")).toBeVisible();
  await spotToggleBtn.click();
  await expect(page.locator(".sg-place-face")).toBeVisible();

  await page.locator(".sl-btn-stamp").click();
  await expect(page.locator(".sl-arrival-seal")).toBeVisible();

  // Mobile 320px opens drawer menu cleanly without overflow
  await page.setViewportSize({ width: 320, height: 740 });
  const mobileNav = page.locator("header.site-chrome details.mobile-nav");
  await mobileNav.locator("summary").click();
  await expect(mobileNav.locator('a[href="/?view=food"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(mobileNav).not.toHaveAttribute("open", "");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // Language switcher translates /app copy to English cleanly
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.locator("[data-lang-trigger]").click();
  await page.locator('#site-lang-menu [data-l="en"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#sk-hero-heading")).toContainText("Turn Forgotten Saves");
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveAttribute(
    "href",
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
  );
  await expect(page.locator("header.site-chrome a.header-cta")).toHaveText("Pre-Order");
  await expect(page.locator(".sl-hero-actions a.sk-btn-earlyaccess")).toHaveAttribute(
    "href",
    expectedTestFlightUrl,
  );
  await expect(page.locator("#early-access a.sl-btn-launch-ghost")).toHaveCount(0);

  // Legacy /#app redirects cleanly to /app
  await page.goto("/#app");
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.locator("#sk-hero-heading")).toBeVisible();

  // Legacy homepage planner hashes redirect directly into /explore?tab=planner (1 hop)
  for (const [legacyUrl, expectedPattern] of [
    ["/#trips", /\/explore\?tab=planner#trips$/],
    ["/?lang=en#atlas?view=metro", /\/explore\?lang=en&tab=planner#atlas\?view=metro$/],
    ["/?lang=en#collection", /\/explore\?lang=en&tab=planner#collection$/],
    ["/#journey", /\/explore\?tab=planner#journey$/],
  ] as const) {
    await page.goto(legacyUrl);
    await expect(page, legacyUrl).toHaveURL(expectedPattern);
  }
});

test("/planner redirects to /explore?tab=planner, preserves localStorage trips, and /planner#app redirects to /", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto("/planner");
  await expect(page).toHaveURL(/\/explore\?tab=planner$/);
  await expect(page.locator("header.site-chrome")).toBeVisible();
  await expect(page.locator("footer.site")).toBeVisible();
  await expect(page.locator('[data-explore-tab="planner"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-explore-tab="discover"]')).toHaveAttribute("aria-selected", "false");
  const panel = page.locator('[data-explore-panel="planner"]');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("上海弄堂散步");
  await expect(panel).toContainText("台北小吃一日走");

  // Switching back to Explore discovery tab hides planner panel
  await page.locator('[data-explore-tab="discover"]').click();
  await expect(page.locator('[data-explore-tab="discover"]')).toHaveAttribute("aria-selected", "true");
  await expect(panel).toBeHidden();

  // Persisted savvy.workspace.trips.v1 localStorage trips load cleanly in /explore?tab=planner
  await page.evaluate(() => {
    localStorage.setItem(
      "savvy.workspace.trips.v1",
      JSON.stringify([
        { id: "shanghai-walk", title: "上海弄堂散步", city: "上海", image: "/trips/news-assets/wukang-wide.webp", days: [["wukang", "anfu", "chun"], ["lan-xin", "chun"]] },
        { id: "custom-kyoto", title: "京都咖啡散步", city: "京都", image: null, days: [[]] },
      ]),
    );
  });
  await page.goto("/explore?tab=planner");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("京都咖啡散步");

  // Legacy /planner#app and /explore#app redirect cleanly to /app
  await page.goto("/planner#app");
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/explore#app");
  await expect(page).toHaveURL(/\/app$/);
});

test("the brand, language controls, and hamburger fit at 320px in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [path, header, controls] of [
    ["/explore?tab=planner", "nav.top", ".header-actions"],
    ["/zh-tw/travel", "nav.top", ".header-actions"],
  ]) {
    for (const lang of ["zh-Hant", "en"]) {
      const target = lang === "en"
        ? (path.includes("?") ? `${path}&lang=en` : `${path}?lang=en`)
        : path;
      await page.goto(target);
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

test("/earlyaccess keeps one email waitlist across all five posters in zh-Hant and English", async ({ page, request }) => {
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
  expect(enSsrHtml).toContain("Join the Savvy waitlist");
  expect(enSsrHtml).toContain('property="og:locale" content="en_US"');

  await page.goto("/earlyaccess");
  await expect(page.locator(".sl-ea-hero")).toHaveCount(0);
  await expect(page.locator(".sl-craft-device")).toHaveCount(0);
  await expect(page.locator("#sl-ea-title")).toContainText("把想去的地方");
  const zhCard = page.locator("#early-access");
  await expect(zhCard).toBeVisible();
  const zhEmailInput = zhCard.getByRole("textbox", { name: "Email" });
  const zhEmailBox = await zhEmailInput.boundingBox();
  expect(zhEmailBox, "Email input must be immediately visible above the fold on mobile").not.toBeNull();
  expect((zhEmailBox?.y ?? 9999) + (zhEmailBox?.height ?? 0)).toBeLessThanOrEqual(844);
  await expect(zhCard.locator('a[href*="testflight.apple.com"], a[href*="apps.apple.com"]')).toHaveCount(0);
  await expect(zhCard.getByRole("link", { name: "隱私權政策" })).toHaveAttribute("href", "/privacy");
  const join = zhCard.getByRole("button", { name: "加入候補名單" });
  await expect(join).toBeInViewport();
  await zhEmailInput.fill("invalid");
  await join.click();
  expect(payloads).toHaveLength(0);
  await zhEmailInput.fill("early@example.com");
  const steps = page.getByRole("navigation", { name: "切換場景" }).getByRole("button");
  await expect(steps).toHaveCount(5);
  for (let index = 1; index < 5; index++) {
    await steps.nth(index).click();
    await expect(steps.nth(index)).toHaveAttribute("aria-current", "step");
    await expect(zhEmailInput).toHaveValue("early@example.com");
    await expect(join).toBeInViewport();
  }
  await join.click();
  await expect(zhCard.getByRole("status")).toContainText("你已加入 Savvy 候補名單");
  await expect(zhCard.locator('a[href*="apps.apple.com"]')).toBeVisible();
  await expect(zhCard.locator('a[href*="testflight.apple.com"]').first()).toBeVisible();
  expect(payloads).toEqual([{ email: "early@example.com", guideSlug: "earlyaccess" }]);
  await page.locator(".sl-ea-back").click();
  await expect(page).toHaveURL(/\/app$/);

  await page.goto("/earlyaccess?lang=en");
  await expect(page.locator("#sl-ea-title")).toContainText("Map the places");
  const enCard = page.locator("#early-access");
  await expect(enCard).toBeVisible();
  await expect(enCard.locator('a[href*="testflight.apple.com"]')).toHaveCount(0);
  await expect(enCard.locator('a[href*="apps.apple.com"]')).toHaveCount(0);
  const enEmail = enCard.getByRole("textbox", { name: "Email" });
  await enEmail.fill("early-en@example.com");
  for (const lang of ["ja", "ko", "zh-Hans", "en"]) {
    await page.locator("[data-lang-trigger]").click();
    await page.locator(`[role="option"][data-l="${lang}"]`).click();
    await expect(page.locator("main")).toHaveAttribute("lang", lang);
    await expect(enEmail).toHaveValue("early-en@example.com");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
  await enCard.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(enCard.getByRole("status")).toContainText("You’re on the Savvy waitlist!");
  await expect(enCard.locator('a[href*="testflight.apple.com"]').first()).toBeVisible();
  expect(payloads[1]).toEqual({ email: "early-en@example.com", guideSlug: "earlyaccess", lang: "en" });
});

test("/earlyaccess offers contact help when invitation delivery is uncertain", async ({ page }) => {
  await page.route("**/api/test-list", route => route.fulfill({ json: { state: "confirmation_unknown" } }));
  await page.goto("/earlyaccess");
  await page.getByRole("textbox", { name: "Email" }).fill("pending@example.com");
  const join = page.getByRole("button", { name: "加入候補名單" });
  await join.click();
  await expect(join).toBeDisabled();
  const status = page.getByRole("status");
  await expect(status.getByRole("link", { name: "聯絡 Savvy" })).toHaveAttribute("href", "/contact");
  await page.locator("[data-lang-trigger]").click();
  await page.locator('[role="option"][data-l="en"]').click();
  await expect(status.getByRole("link", { name: "Contact Savvy" })).toHaveAttribute("href", "/contact?lang=en");
  await expect(status.locator("[data-swap]")).toHaveCount(0);
});

test("/earlyaccess keeps the form accessible on scroll and allows retry after an outage", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/test-list", route => {
    attempts++;
    return attempts === 1
      ? route.fulfill({ status: 503, json: { state: "unavailable" } })
      : route.fulfill({ json: { state: "confirmed" } });
  });
  await page.goto("/earlyaccess");
  const input = page.getByRole("textbox", { name: "Email" });
  await input.fill("retry@example.com");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("旅行護照");
  await expect(input).toBeInViewport();
  await expect(input).toHaveValue("retry@example.com");
  await input.press("Enter");
  await expect(page.getByRole("status")).toContainText("暫時無法完成報名");
  await expect(input).toHaveValue("retry@example.com");
  await input.press("Enter");
  await expect(page.getByRole("status")).toContainText("你已加入 Savvy 候補名單");
  expect(attempts).toBe(2);
});

test("/explore?tab=planner has zero horizontal overflow across desktop and mobile viewports", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/explore?tab=planner");
    await expect(page.locator('[data-explore-panel="planner"]')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, `/explore?tab=planner horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
  }
});
