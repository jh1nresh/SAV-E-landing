import { expect, test } from "@playwright/test";

const origin = "https://savvy.jeezlabs.io";
const launchSlugs = [
  "shanghai-bib-gourmand",
  "shanghai-streets-disney",
  "taipei-traditional-breakfast",
] as const;

test("public HTML guide routes keep CDN Cache-Control and Vary: Accept, /.well-known bypasses 406, and launch guides expose reciprocal hreflang and English storefronts", async ({
  request,
}) => {
  for (const path of [
    "/",
    "/planner",
    "/zh-tw/travel",
    "/en/travel",
    "/zh-tw/travel/shanghai-bib-gourmand",
    "/en/travel/shanghai-bib-gourmand",
    "/metro/shuanglian",
    "/about",
  ]) {
    const html = await request.get(path, { headers: { Accept: "text/html" } });
    expect(html.status(), path).toBe(200);
    expect(html.headers()["cache-control"], path).toContain("public");
    expect(html.headers()["cache-control"], path).toContain("s-maxage=3600");
    expect(html.headers()["cache-control"], path).toContain("stale-while-revalidate");
    // Next.js App Router pages overwrite Vary in local `next start` (Vercel Edge
    // applies vercel.json Vary: Accept on / and all App Router routes in prod),
    // while Route Handler /planner preserves Vary: Accept directly in next start.
    if (path === "/planner") {
      expect(
        (html.headers()["vary"] ?? "").toLowerCase().split(/,\s*/),
        "Vary header on /planner",
      ).toContain("accept");
    }

    const md = await request.get(path, { headers: { Accept: "text/markdown" } });
    expect(md.status(), `${path} markdown`).toBe(200);
    expect(md.headers()["cache-control"], `${path} markdown`).toContain("no-store");
    expect(
      (md.headers()["vary"] ?? "").toLowerCase().split(/,\s*/),
      `Vary header on ${path} markdown`,
    ).toContain("accept");
  }

  const missingHtml = await request.get("/__ora-missing-page", {
    headers: { Accept: "text/html" },
  });
  expect(missingHtml.status()).toBe(404);
  expect(missingHtml.headers()["cache-control"]).toContain("no-store");

  const wellKnown = await request.get("/.well-known/apple-app-site-association", {
    headers: { Accept: "application/json" },
  });
  expect(wellKnown.status()).toBe(200);
  expect(wellKnown.headers()["content-type"]).toContain("application/json");
  expect((await wellKnown.json()).appclips?.apps).toEqual(["JC6858UYM9.com.wanderly.app.Clip"]);

  for (const slug of launchSlugs) {
    const zhPath = `/zh-tw/travel/${slug}`;
    const enPath = `/en/travel/${slug}`;

    const zhHtml = await (await request.get(zhPath)).text();
    expect(zhHtml).toContain(`rel="canonical" href="${origin}${zhPath}"`);
    expect(zhHtml).toMatch(new RegExp(`hreflang="en" href="${origin}${enPath}"`, "i"));
    expect(zhHtml).toMatch(new RegExp(`hreflang="zh-Hant" href="${origin}${zhPath}"`, "i"));
    expect(zhHtml).toContain("tw.trip.com");

    const enHtml = await (await request.get(enPath)).text();
    expect(enHtml).toContain(`rel="canonical" href="${origin}${enPath}"`);
    expect(enHtml).toMatch(new RegExp(`hreflang="zh-Hant" href="${origin}${zhPath}"`, "i"));
    expect(enHtml).toMatch(new RegExp(`hreflang="en" href="${origin}${enPath}"`, "i"));
    expect(enHtml).toContain("www.trip.com");
    expect(enHtml).toContain("Show driver / Amap:");
    expect(enHtml).toContain("Try on TestFlight");
    expect(enHtml).toContain("https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556");

    const enMd = await request.get(`${enPath}.md`);
    expect(enMd.status()).toBe(200);
    expect(await enMd.text()).toContain("Show driver / Amap:");

    const apiDoc = await request.get("/api/public/content", {
      params: { path: enPath },
      headers: { Accept: "application/json" },
    });
    expect(apiDoc.status()).toBe(200);
    expect((await apiDoc.json()).url).toBe(`${origin}${enPath}`);
  }
});

test("English launch guide renders without overflow and submits waitlist attribution", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/travel/shanghai-streets-disney");
  await expect(page.locator("main")).toHaveAttribute("lang", "en");
  await expect(page.locator("h1")).toContainText("Shanghai Street Walks & Disneyland Guide");
  await expect(page.locator("#places")).toContainText("上海迪士尼乐园");
  await expect(page.locator('a[href*="www.trip.com"]').first()).toBeVisible();
  await expect(page.locator('a[href*="shanghai-disney-resort-ticket-shanghai"]').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  let capturedPayload: unknown = null;
  await page.route("**/api/test-list", async (route) => {
    capturedPayload = route.request().postDataJSON();
    await route.fulfill({ json: { state: "confirmed" } });
  });

  await page.locator(".guide-next").getByRole("button", { name: "Try on TestFlight" }).click();
  const dialog = page.getByRole("dialog", { name: "Try on TestFlight" });
  await dialog.getByRole("textbox", { name: "Email" }).fill("traveler@example.com");
  await dialog.getByRole("button", { name: "Try on TestFlight" }).click();
  await expect(dialog.getByRole("status")).toContainText("Your iOS TestFlight invite email is on the way.");
  await expect(dialog.getByRole("link", { name: /Open TestFlight Download/ })).toHaveAttribute(
    "href",
    /^https:\/\/testflight\.apple\.com\/join\/[A-Za-z0-9_-]+$/,
  );
  await expect(dialog.getByRole("link", { name: /Pre-Order on the App Store/ })).toHaveAttribute(
    "href",
    /^https:\/\/apps\.apple\.com\/app\/savvy-turn-links-into-pins\/id6769216556/,
  );
  expect(capturedPayload).toEqual({
    email: "traveler@example.com",
    city: "Shanghai",
    guideSlug: "shanghai-streets-disney",
    lang: "en",
  });
});
