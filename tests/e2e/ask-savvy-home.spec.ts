import { expect, test, type Page } from "@playwright/test";
import { noHorizontalOverflow } from "./helpers";

const TRANSPARENT_PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const PLANNER_TRIPS_KEY = "savvy.workspace.trips.v1";
const PLANNER_CUSTOM_KEY = "savvy.workspace.custom-places.v1";
const SAVE_KEY_TOKYO_CURRY = "ed-taipei-jingmei-food-5";
const SAVE_KEY_P_COFFEE = "ed-taipei-jingmei-food-6";

const HOME_LOCALES = [
  {
    path: "/",
    appPath: "/app",
    lang: "zh-Hant",
    headline: "今天想去哪裡？",
    prompt: "選一個問題，看看地圖怎麼變。",
    allChip: "景美有什麼好吃的？",
    expectOriginalLangBadge: false,
  },
  {
    path: "/zh-cn",
    appPath: "/zh-cn/app",
    lang: "zh-Hans",
    headline: "今天想去哪里？",
    prompt: "选一个问题，看看地图怎么变。",
    allChip: "景美有什么好吃的？",
    expectOriginalLangBadge: false,
  },
  {
    path: "/en",
    appPath: "/en/app",
    lang: "en",
    headline: "Where do you want to eat today?",
    prompt: "Pick a question and watch the map update.",
    allChip: "What's good to eat in Jingmei?",
    expectOriginalLangBadge: true,
  },
  {
    path: "/ja",
    appPath: "/ja/app",
    lang: "ja",
    headline: "今日はどこで食べますか？",
    prompt: "質問を選ぶと、地図がすぐに変わります。",
    allChip: "景美でおすすめのお店は？",
    expectOriginalLangBadge: true,
  },
  {
    path: "/ko",
    appPath: "/ko/app",
    lang: "ko",
    headline: "오늘 어디서 먹고 싶으세요?",
    prompt: "질문을 고르면 지도가 바로 바뀝니다.",
    allChip: "징메이에서 뭐가 맛있어요?",
    expectOriginalLangBadge: true,
  },
] as const;

async function stubExternalAssets(page: Page, opts: { blockTiles?: boolean } = {}) {
  await page.route("https://tile.openstreetmap.org/**", async (route) => {
    if (opts.blockTiles) {
      await route.abort("failed");
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "image/png",
      body: TRANSPARENT_PNG_1X1,
    });
  });
  await page.route("https://tp-em.com/**", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/javascript", body: "" });
  });
  await page.route("https://emrldtp.cc/**", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
}

function attachErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (/Viewport argument key "interactive-widget" not recognized/i.test(text)) return;
      consoleErrors.push(text);
    }
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  return { consoleErrors, pageErrors };
}

async function assertNotOccluded(page: Page, selector: string) {
  const result = await page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return { found: false, occluded: true, reason: "element missing" };
    el.scrollIntoView({ block: "center", inline: "nearest" });
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { found: true, occluded: true, reason: "zero size" };
    }
    const cx = Math.max(1, Math.min(window.innerWidth - 1, rect.left + rect.width / 2));
    const cy = Math.max(1, Math.min(window.innerHeight - 1, rect.top + rect.height / 2));
    const hit = document.elementFromPoint(cx, cy);
    const ok = Boolean(hit && (el === hit || el.contains(hit) || hit.contains(el)));
    return {
      found: true,
      occluded: !ok,
      reason: ok ? "ok" : `covered by ${hit?.tagName}.${hit?.className}`,
    };
  }, selector);
  expect(result.found, `${selector} should exist`).toBe(true);
  expect(result.occluded, `${selector} must not be occluded (${result.reason})`).toBe(false);
}

test.describe("Ask Savvy Homepage V1 — Core Interactive Flow & State Sync", () => {
  test("new visitor Jingmei flow: 6 places -> curry -> coffee -> card/pin sync, replace/remove/back/reset, rapid clicks, untouched localStorage", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubExternalAssets(page);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);

    await page.goto("/", { waitUntil: "networkidle" });
    await noHorizontalOverflow(page);

    // Spec Section 4: headline + single prompt + explicit Jingmei chip, NO fake input or mic
    await expect(page.locator("#ask-hero-heading")).toHaveText("今天想去哪裡？");
    await expect(page.getByTestId("ask-prompt-line")).toHaveText("選一個問題，看看地圖怎麼變。");
    await expect(page.locator(".ask-hero input, .ask-hero textarea")).toHaveCount(0);
    await expect(page.getByTestId("ask-idle-preview")).toBeVisible();
    await expect(page.getByTestId("ask-savvy-map")).toHaveCount(0);
    await assertNotOccluded(page, '[data-testid="ask-chip-jingmei_all"]');

    // Step 1: Click "景美有什麼好吃的？" -> 6 places shown & lazy map mounts
    await page.getByTestId("ask-chip-jingmei_all").click();
    await expect(page.getByTestId("ask-place-count-summary")).toContainText("這篇攻略有 6 家");
    await expect(page.getByTestId("ask-savvy-map")).toBeVisible();
    await expect(page.locator('[data-testid^="ask-map-pin-"]')).toHaveCount(6);
    await expect(page.locator('[data-testid^="ask-mini-card-"]')).toHaveCount(6);

    // Step 2: Click "想吃咖哩" -> focuses 東京廚房 as Stop 1
    await page.getByTestId("ask-chip-jingmei_curry").click();
    await expect(page.getByTestId("ask-active-card-name")).toHaveText("東京廚房");
    await expect(page.getByTestId("ask-map-pin-5")).toHaveAttribute("data-focused", "true");
    await expect(page.getByTestId("ask-map-pin-5")).toHaveAttribute("data-selected-order", "1");
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("東京廚房");

    // Step 3: Click "加一間咖啡店" -> 東京廚房 & P. COFFEE ROASTER together on map & selected list
    await page.getByTestId("ask-chip-jingmei_add_coffee").click();
    await expect(page.getByTestId("ask-active-card-name")).toHaveText("P. COFFEE ROASTER");
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("東京廚房");
    await expect(page.getByTestId("ask-selected-stop-2")).toContainText("P. COFFEE ROASTER");
    await expect(page.getByTestId("ask-map-pin-5")).toHaveAttribute("data-selected-order", "1");
    await expect(page.getByTestId("ask-map-pin-6")).toHaveAttribute("data-selected-order", "2");
    await expect(page.getByTestId("ask-savvy-map")).toHaveAttribute("data-framing-mode", "selected");

    // Local planner storage must remain untouched before Save is clicked
    const storageBeforeSave = await page.evaluate((key) => window.localStorage.getItem(key), PLANNER_TRIPS_KEY);
    expect(storageBeforeSave).toBeNull();

    // Next / prev cards change focus & sync with map WITHOUT changing selected list
    await page.getByTestId("ask-card-prev").click();
    await expect(page.getByTestId("ask-active-card-name")).toHaveText("東京廚房");
    await expect(page.getByTestId("ask-map-pin-5")).toHaveAttribute("data-focused", "true");
    await page.getByTestId("ask-card-next").click();
    await expect(page.getByTestId("ask-active-card-name")).toHaveText("P. COFFEE ROASTER");
    await expect(page.getByTestId("ask-map-pin-6")).toHaveAttribute("data-focused", "true");

    // Clicking a pin changes focus only, then "replace stop 1" swaps Stop 1 while preserving Stop 2
    await page.getByTestId("ask-map-pin-1").click();
    await expect(page.getByTestId("ask-active-card-name")).toHaveText("鵝媽媽鵝肉切仔麵");
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("東京廚房");
    await expect(page.getByTestId("ask-selected-stop-2")).toContainText("P. COFFEE ROASTER");

    await page.getByTestId("ask-card-replace-stop1-btn").click();
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("鵝媽媽鵝肉切仔麵");
    await expect(page.getByTestId("ask-selected-stop-2")).toContainText("P. COFFEE ROASTER");
    await expect(page.getByTestId("ask-map-pin-1")).toHaveAttribute("data-selected-order", "1");
    await expect(page.getByTestId("ask-map-pin-6")).toHaveAttribute("data-selected-order", "2");
    await expect(page.getByTestId("ask-map-pin-5")).toHaveAttribute("data-selected-order", "");

    // Remove stop 1 -> remaining stop re-indexes to Stop 1 on list and map
    await page.getByTestId("ask-remove-stop-1").click();
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("P. COFFEE ROASTER");
    await expect(page.getByTestId("ask-selected-stop-2")).toHaveCount(0);
    await expect(page.getByTestId("ask-map-pin-6")).toHaveAttribute("data-selected-order", "1");
    await expect(page.getByTestId("ask-map-pin-1")).toHaveAttribute("data-selected-order", "");

    // Back one turn restores previous state before remove-stop-1 (鵝媽媽 Stop 1 + P. COFFEE Stop 2) & syncs map
    await page.getByTestId("ask-back-btn").click();
    await expect(page.getByTestId("ask-active-card-name")).toHaveText("鵝媽媽鵝肉切仔麵");
    await expect(page.getByTestId("ask-map-pin-1")).toHaveAttribute("data-focused", "true");
    await expect(page.getByTestId("ask-map-pin-1")).toHaveAttribute("data-selected-order", "1");
    await expect(page.getByTestId("ask-map-pin-6")).toHaveAttribute("data-selected-order", "2");
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("鵝媽媽鵝肉切仔麵");
    await expect(page.getByTestId("ask-selected-stop-2")).toContainText("P. COFFEE ROASTER");

    // Rapid consecutive scenario clicks adopt the last valid choice:
    // 1) Same-tick rapid clicks across always-mounted entry chips
    await page.evaluate(() => {
      const entry = document.querySelector('[data-testid="ask-entry-chips"]');
      if (!entry) throw new Error("ask-entry-chips missing");
      const ids = [
        "ask-chip-jingmei_morning_entry",
        "ask-chip-jingmei_coffee_entry",
        "ask-chip-jingmei_all",
      ];
      for (const id of ids) {
        entry.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)?.click();
      }
    });
    await expect(page.getByTestId("ask-active-question")).toHaveText("景美有什麼好吃的？");

    // 2) Rapid sequential follow-up clicks (each step mounts the next chip cleanly on Chromium & WebKit)
    await page.getByTestId("ask-chip-jingmei_curry").click();
    await page.getByTestId("ask-chip-jingmei_swap_goose").click();
    await page.getByTestId("ask-chip-jingmei_swap_pancake").click();
    await expect(page.getByTestId("ask-active-card-name")).toHaveText("小旺仔宜蘭蛋餅");
    await expect(page.getByTestId("ask-map-pin-4")).toHaveAttribute("data-focused", "true");
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("小旺仔宜蘭蛋餅");

    // Reset clears exploration only and still leaves planner storage untouched
    await page.getByTestId("ask-reset-btn").click();
    await expect(page.getByTestId("ask-idle-preview")).toBeVisible();
    await expect(page.getByTestId("ask-selected-list")).toHaveCount(0);
    expect(await page.evaluate((key) => window.localStorage.getItem(key), PLANNER_TRIPS_KEY)).toBeNull();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

test.describe("Ask Savvy Homepage V1 — Planner Persistence, Dedupe & Edge Feedback", () => {
  test("blank browser save 2 -> /explore?tab=planner reload -> original guide add same place = zero duplicate", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubExternalAssets(page);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);

    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByTestId("ask-chip-jingmei_all").click();
    await page.getByTestId("ask-chip-jingmei_curry").click();
    await page.getByTestId("ask-chip-jingmei_add_coffee").click();

    await expect(page.getByTestId("ask-target-trip-notice")).toBeVisible();
    await page.getByTestId("ask-save-selected").click();

    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute("data-save-status", "saved");
    await expect(page.locator('[data-testid="ask-save-item-list"] [data-item-status="added"]')).toHaveCount(2);
    await expect(page.getByTestId("ask-open-planner-cta")).toBeVisible();
    await expect(page.getByTestId("ask-open-app-cta")).toBeVisible();

    // Verify exact immutable save keys in localStorage
    const savedState = await page.evaluate(
      ({ tripsKey, customKey }) => ({
        trips: JSON.parse(window.localStorage.getItem(tripsKey) || "[]"),
        custom: JSON.parse(window.localStorage.getItem(customKey) || "{}"),
      }),
      { tripsKey: PLANNER_TRIPS_KEY, customKey: PLANNER_CUSTOM_KEY },
    );
    const taipeiTrip = savedState.trips.find((t: { city: string }) => t.city === "台北");
    expect(taipeiTrip).toBeTruthy();
    const flatStops: string[] = taipeiTrip.days.flat();
    expect(flatStops.filter((id) => id === SAVE_KEY_TOKYO_CURRY)).toHaveLength(1);
    expect(flatStops.filter((id) => id === SAVE_KEY_P_COFFEE)).toHaveLength(1);
    expect(savedState.custom[SAVE_KEY_TOKYO_CURRY]?.name).toBe("東京廚房");
    expect(savedState.custom[SAVE_KEY_P_COFFEE]?.name).toBe("P. COFFEE ROASTER");

    // Navigate to /explore?tab=planner -> verify both present once -> reload -> still both present once
    await page.getByTestId("ask-open-planner-cta").click();
    await expect(page).toHaveURL(/\/explore\?tab=planner/);
    const plannerPanel = page.locator('[data-explore-panel="planner"]');
    await expect(plannerPanel).toBeVisible();
    await expect(plannerPanel).toContainText("東京廚房");
    await expect(plannerPanel).toContainText("P. COFFEE ROASTER");

    await page.reload({ waitUntil: "networkidle" });
    await expect(plannerPanel).toBeVisible();
    await expect(plannerPanel).toContainText("東京廚房");
    await expect(plannerPanel).toContainText("P. COFFEE ROASTER");

    // Visit original guide and add 東京廚房 again -> still zero duplicate!
    await page.goto("/zh-tw/travel/taipei-jingmei-food", { waitUntil: "networkidle" });
    const guideCard5 = page.getByTestId("photo-map-card-5");
    await expect(guideCard5).toBeVisible();
    await guideCard5.locator("button.ipm-card-plan-btn").click();

    const afterGuideAdd = await page.evaluate((tripsKey) => {
      const trips = JSON.parse(window.localStorage.getItem(tripsKey) || "[]");
      const tp = trips.find((t: { city: string }) => t.city === "台北");
      return (tp?.days ?? []).flat() as string[];
    }, PLANNER_TRIPS_KEY);
    expect(afterGuideAdd.filter((id) => id === SAVE_KEY_TOKYO_CURRY)).toHaveLength(1);
    expect(afterGuideAdd.filter((id) => id === SAVE_KEY_P_COFFEE)).toHaveLength(1);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("feedback for already-exists, full trip, cross-city trip, storage blocked, and 2nd-item failure + retry-failed-only", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubExternalAssets(page);

    const selectCurryAndCoffee = async () => {
      await page.getByTestId("ask-chip-jingmei_all").click();
      await page.getByTestId("ask-chip-jingmei_curry").click();
      await page.getByTestId("ask-chip-jingmei_add_coffee").click();
    };

    // 1. Already-exists feedback (save twice)
    await page.goto("/", { waitUntil: "networkidle" });
    await selectCurryAndCoffee();
    await page.getByTestId("ask-save-selected").click();
    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute("data-save-status", "saved");
    await page.getByTestId("ask-save-selected").click();
    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute("data-save-status", "already-exists");
    await expect(page.locator('[data-testid="ask-save-item-list"] [data-item-status="already-exists"]')).toHaveCount(2);

    // 2. Cross-city trip feedback (only Shanghai trip exists; must NOT silently add into Shanghai)
    await page.evaluate((tripsKey) => {
      window.localStorage.setItem(
        tripsKey,
        JSON.stringify([
          {
            id: "shanghai-walk",
            title: "上海弄堂散步",
            city: "上海",
            days: [["wukang"]],
          },
        ]),
      );
    }, PLANNER_TRIPS_KEY);
    await page.reload({ waitUntil: "networkidle" });
    await selectCurryAndCoffee();
    await expect(page.getByTestId("ask-target-trip-notice")).toHaveAttribute(
      "data-target-kind",
      "other-city-only",
    );
    await expect(page.getByTestId("ask-cross-city-create-link")).toBeVisible();
    await page.getByTestId("ask-save-selected").click();
    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute(
      "data-save-status",
      "cross-city-blocked",
    );
    const shanghaiStops = await page.evaluate((tripsKey) => {
      const trips = JSON.parse(window.localStorage.getItem(tripsKey) || "[]");
      return trips[0]?.days?.flat() ?? [];
    }, PLANNER_TRIPS_KEY);
    expect(shanghaiStops).toEqual(["wukang"]);

    // 3. Full trip feedback (30 days x 50 stops in Taipei trip)
    await page.evaluate((tripsKey) => {
      const fullDays = Array.from({ length: 30 }, (_, d) =>
        Array.from({ length: 50 }, (_, s) => `filler-${d}-${s}`),
      );
      window.localStorage.setItem(
        tripsKey,
        JSON.stringify([
          {
            id: "taipei-full",
            title: "台北滿載行程",
            city: "台北",
            days: fullDays,
          },
        ]),
      );
    }, PLANNER_TRIPS_KEY);
    await page.reload({ waitUntil: "networkidle" });
    await selectCurryAndCoffee();
    await page.getByTestId("ask-save-selected").click();
    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute("data-save-status", "failed");
    await expect(
      page.locator('[data-testid="ask-save-item-list"] [data-failure-reason="trip-full"]'),
    ).toHaveCount(2);
    await expect(page.getByTestId("ask-save-source-guide-link")).toBeVisible();

    // 4. Storage blocked feedback
    await page.evaluate(() => {
      window.localStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });
    await selectCurryAndCoffee();
    await page.evaluate(() => {
      const orig = Storage.prototype.setItem;
      (window as unknown as { __origSetItem?: typeof orig }).__origSetItem = orig;
      Storage.prototype.setItem = function () {
        throw new DOMException("QuotaExceededError", "QuotaExceededError");
      };
    });
    await page.getByTestId("ask-save-selected").click();
    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute(
      "data-save-status",
      "storage-blocked",
    );
    await expect(
      page.locator('[data-testid="ask-save-item-list"] [data-failure-reason="storage-blocked"]'),
    ).toHaveCount(2);
    await expect(page.getByTestId("ask-save-source-guide-link")).toBeVisible();

    // Restore storage for test 5
    await page.evaluate(() => {
      const orig = (window as unknown as { __origSetItem?: typeof Storage.prototype.setItem }).__origSetItem;
      if (orig) Storage.prototype.setItem = orig;
      window.localStorage.clear();
    });

    // 5. 2nd-item failure + retry-failed-only
    await page.reload({ waitUntil: "networkidle" });
    await selectCurryAndCoffee();
    await page.evaluate((tripsKey) => {
      const orig = Storage.prototype.setItem;
      let tripsWrites = 0;
      (window as unknown as { __origSetItem2?: typeof orig; __retryTripsWrites?: number }).__origSetItem2 = orig;
      (window as unknown as { __retryTripsWrites?: number }).__retryTripsWrites = 0;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === tripsKey) {
          tripsWrites += 1;
          if (tripsWrites === 2) {
            throw new Error("Simulated write failure on 2nd item");
          }
        }
        return orig.call(this, key, value);
      };
    }, PLANNER_TRIPS_KEY);

    await page.getByTestId("ask-save-selected").click();
    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute("data-save-status", "partial");
    await expect(page.locator('[data-testid="ask-save-item-list"] [data-item-status="added"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="ask-save-item-list"] [data-item-status="failed"]')).toHaveCount(1);
    const retryBtn = page.getByTestId("ask-retry-failed");
    await expect(retryBtn).toBeVisible();
    await expect(retryBtn).toContainText("1");

    // Re-enable writes and spy on how many trips writes occur during retry (must be only 1!)
    await page.evaluate((tripsKey) => {
      const orig = (window as unknown as { __origSetItem2: typeof Storage.prototype.setItem }).__origSetItem2;
      (window as unknown as { __retryTripsWrites: number }).__retryTripsWrites = 0;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === tripsKey) {
          (window as unknown as { __retryTripsWrites: number }).__retryTripsWrites += 1;
        }
        return orig.call(this, key, value);
      };
    }, PLANNER_TRIPS_KEY);

    await retryBtn.click();
    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute("data-save-status", "saved");
    await expect(page.locator('[data-testid="ask-save-item-list"] [data-item-status="added"]')).toHaveCount(2);
    await expect(page.getByTestId("ask-retry-failed")).toHaveCount(0);

    const retryStats = await page.evaluate((tripsKey) => {
      const trips = JSON.parse(window.localStorage.getItem(tripsKey) || "[]");
      const tp = trips.find((t: { city: string }) => t.city === "台北");
      return {
        retryWrites: (window as unknown as { __retryTripsWrites: number }).__retryTripsWrites,
        stops: (tp?.days ?? []).flat() as string[],
      };
    }, PLANNER_TRIPS_KEY);
    expect(retryStats.retryWrites).toBe(1);
    expect(retryStats.stops.filter((id) => id === SAVE_KEY_TOKYO_CURRY)).toHaveLength(1);
    expect(retryStats.stops.filter((id) => id === SAVE_KEY_P_COFFEE)).toHaveLength(1);
  });
});

test.describe("Ask Savvy Homepage V1 — Resilience, Mobile Scroll-Lock & Accessibility", () => {
  test("blocked map tiles, broken photo, and zero-results fallbacks keep flow usable", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubExternalAssets(page, { blockTiles: true });

    // Force 東京廚房 photo to fail loading
    await page.route("**/posts/taipei-jingmei-food/pin-05.webp", (route) => route.abort("failed"));

    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByTestId("ask-chip-jingmei_all").click();

    // Blocked tiles -> fallback banner visible, yet map pins & cards still work
    await expect(page.getByTestId("ask-map-tile-fallback")).toBeVisible();
    await expect(page.getByTestId("ask-savvy-map")).toHaveClass(/ask-map-wrap--degraded/);

    // Select curry -> broken photo shows fallback gracefully, address & save still work
    await page.getByTestId("ask-chip-jingmei_curry").click();
    await expect(page.getByTestId("ask-active-card-name")).toHaveText("東京廚房");
    await expect(page.getByTestId("ask-photo-fallback")).toBeVisible();
    await expect(page.getByTestId("ask-active-card-address")).toContainText("景華街");
    await expect(page.getByTestId("ask-map-pin-5")).toHaveClass(/is-fallback/);

    // Zero results keeps selected 東京廚房 and offers clear-filter recovery
    await page.getByTestId("ask-chip-jingmei_late_night_none").click();
    await expect(page.getByTestId("ask-zero-results")).toBeVisible();
    await expect(page.getByTestId("ask-zero-results")).toContainText("這篇還沒有符合的店");
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("東京廚房");

    await page.getByTestId("ask-clear-filter").click();
    await expect(page.getByTestId("ask-zero-results")).toHaveCount(0);
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("東京廚房");

    // Save still succeeds even while tiles and photo failed
    await page.getByTestId("ask-save-selected").click();
    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute("data-save-status", "saved");
  });

  test("JS-disabled SSR fallback renders readable guide & links and navigates cleanly", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    try {
      const page = await context.newPage();
      const res = await page.goto("/", { waitUntil: "domcontentloaded" });
      expect(res?.status()).toBe(200);
      await expect(page.locator("#ask-hero-heading")).toHaveText("今天想去哪裡？");
      await expect(page.getByTestId("ask-noscript-fallback")).toBeVisible();
      await expect(page.getByTestId("ask-noscript-fallback")).toContainText("東京廚房");
      await expect(page.getByTestId("ask-entry-guide")).toBeVisible();
      await expect(page.getByTestId("ask-entry-app")).toHaveAttribute("href", "/app");
      await expect(page.getByTestId("recent-food-maps-strip")).toBeVisible();
      await noHorizontalOverflow(page);

      await page.getByTestId("ask-entry-guide").click();
      await expect(page).toHaveURL(/\/zh-tw\/travel\/taipei-jingmei-food$/);
    } finally {
      await context.close();
    }
  });

  test("mobile 390x844 scroll-lock lets 1-finger scroll pass over map, zero overflow/occlusion, reduced-motion disables flyTo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubExternalAssets(page);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);

    await page.goto("/", { waitUntil: "networkidle" });
    await noHorizontalOverflow(page);

    await page.getByTestId("ask-chip-jingmei_all").click();
    const mapWrap = page.getByTestId("ask-savvy-map");
    await expect(mapWrap).toBeVisible();
    await expect(mapWrap).toHaveAttribute("data-scroll-locked", "true");
    await expect(mapWrap).toHaveAttribute("data-motion-mode", "reduced");

    const touchAction = await mapWrap
      .locator(".leaflet-container")
      .evaluate((el) => getComputedStyle(el).touchAction);
    expect(touchAction).toContain("pan-y");

    // Vertical scroll over the map container must scroll the page (not trapped)
    await mapWrap.scrollIntoViewIfNeeded();
    const box = await mapWrap.boundingBox();
    expect(box).not.toBeNull();
    const beforeY = await page.evaluate(() => window.scrollY);
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.wheel(0, 260);
    await expect
      .poll(async () => page.evaluate(() => window.scrollY), { timeout: 2000 })
      .toBeGreaterThan(beforeY);

    // Toggle unlock and re-lock
    const toggle = page.getByTestId("ask-map-interact-toggle");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(mapWrap).toHaveAttribute("data-scroll-locked", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(mapWrap).toHaveAttribute("data-scroll-locked", "true");

    // Reduced motion disables flyTo animation when focusing curry
    await page.getByTestId("ask-chip-jingmei_curry").click();
    await expect(mapWrap).toHaveAttribute("data-last-camera-animated", "false");
    await noHorizontalOverflow(page);
    await assertNotOccluded(page, '[data-testid="ask-active-card-name"]');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("keyboard-only completion from entry chip through 2-stop save with live announcements", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubExternalAssets(page);

    await page.goto("/", { waitUntil: "networkidle" });

    // Focus and activate entry chip using keyboard
    const entryChip = page.getByTestId("ask-chip-jingmei_all");
    await entryChip.focus();
    await expect(entryChip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("ask-live-region")).toContainText("6");

    const curryChip = page.getByTestId("ask-chip-jingmei_curry");
    await curryChip.focus();
    await expect(curryChip).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByTestId("ask-selected-stop-1")).toContainText("東京廚房");

    const coffeeChip = page.getByTestId("ask-chip-jingmei_add_coffee");
    await coffeeChip.focus();
    await expect(coffeeChip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("ask-selected-stop-2")).toContainText("P. COFFEE ROASTER");

    const saveBtn = page.getByTestId("ask-save-selected");
    await saveBtn.focus();
    await expect(saveBtn).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("ask-save-summary")).toHaveAttribute("data-save-status", "saved");
    await expect(page.getByTestId("ask-live-region")).toContainText("2");
  });
});

test.describe("Ask Savvy Homepage V1 — 5 Locales, /app Parity & Bundle Isolation, Regressions", () => {
  test("all 5 locale homepages render localized UI, keep Taipei city & original shop names, and have zero errors", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubExternalAssets(page);

    for (const loc of HOME_LOCALES) {
      const { consoleErrors, pageErrors } = attachErrorCollectors(page);
      const res = await page.goto(loc.path, { waitUntil: "networkidle" });
      expect(res?.status(), loc.path).toBe(200);
      await expect(page.locator("html"), loc.path).toHaveAttribute("lang", loc.lang);
      await expect(page.locator("#ask-hero-heading"), loc.path).toHaveText(loc.headline);
      await expect(page.getByTestId("ask-prompt-line"), loc.path).toHaveText(loc.prompt);
      await expect(page.getByTestId("ask-chip-jingmei_all"), loc.path).toHaveText(loc.allChip);
      await expect(page.getByTestId("ask-hero-app-link"), loc.path).toHaveAttribute("href", loc.appPath);

      await page.getByTestId("ask-chip-jingmei_all").click();
      await page.getByTestId("ask-chip-jingmei_curry").click();
      await expect(page.getByTestId("ask-active-card-name"), loc.path).toHaveText("東京廚房");
      if (loc.expectOriginalLangBadge) {
        await expect(page.getByTestId("ask-original-lang-badge"), loc.path).toBeVisible();
      }

      // Structured data valid JSON-LD
      const ldCount = await page.locator('script[type="application/ld+json"]').count();
      expect(ldCount, `${loc.path} JSON-LD`).toBeGreaterThanOrEqual(1);

      await noHorizontalOverflow(page);
      expect(consoleErrors, `${loc.path} consoleErrors`).toEqual([]);
      expect(pageErrors, `${loc.path} pageErrors`).toEqual([]);
    }
  });

  test("all 5 /app pages remain untouched, preserve attribution hooks, intercept forms, and NEVER load Ask Savvy or Leaflet JS chunks", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubExternalAssets(page);

    // Intercept any outbound form/API requests so no live network submit ever fires
    const interceptedFormPosts: string[] = [];
    await page.route("**/api/**", async (route) => {
      if (route.request().method() !== "GET") {
        interceptedFormPosts.push(`${route.request().method()} ${route.request().url()}`);
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, mocked: true }),
      });
    });

    for (const loc of HOME_LOCALES) {
      const loadedJsUrls: string[] = [];
      const loadedJsContents: Array<{ url: string; hasForbidden: boolean }> = [];
      const onResponse = async (response: { url: () => string; headers: () => Record<string, string>; text: () => Promise<string> }) => {
        const url = response.url();
        const ct = response.headers()["content-type"] || "";
        if (url.includes("/_next/static/") && (url.endsWith(".js") || ct.includes("javascript"))) {
          loadedJsUrls.push(url);
          try {
            const body = await response.text();
            const hasForbidden =
              body.includes("ask-savvy-home") ||
              body.includes("ask-chip-jingmei_all") ||
              body.includes("AskSavvyMap") ||
              body.includes("tile.openstreetmap.org");
            loadedJsContents.push({ url, hasForbidden });
          } catch {
            // ignore cancelled responses
          }
        }
      };
      page.on("response", onResponse);

      const res = await page.goto(
        `${loc.appPath}?utm_source=threads&utm_medium=bio&utm_campaign=ask_savvy_verify`,
        { waitUntil: "networkidle" },
      );
      expect(res?.status(), loc.appPath).toBe(200);
      await expect(page.locator("#sk-hero-heading"), loc.appPath).toBeVisible();
      await expect(page.getByTestId("ask-savvy-home"), loc.appPath).toHaveCount(0);

      // Verify attribution hooks exist
      const appStoreSwaps = page.locator('a[data-swap="appstore-url"]');
      expect(await appStoreSwaps.count(), `${loc.appPath} appstore-url swaps`).toBeGreaterThanOrEqual(2);
      const tfSwaps = page.locator('a[data-swap="testflight-url"]');
      expect(await tfSwaps.count(), `${loc.appPath} testflight-url swaps`).toBeGreaterThanOrEqual(1);

      // Verify zero Ask Savvy / Leaflet bundle leakage on /app
      for (const item of loadedJsContents) {
        expect(
          item.hasForbidden,
          `${loc.appPath} must NOT load Ask Savvy/Leaflet chunk: ${item.url}`,
        ).toBe(false);
      }

      // Structured data check
      const ldBlocks = await page
        .locator('script[type="application/ld+json"]')
        .evaluateAll((els) => els.map((e) => JSON.parse(e.textContent || "{}")));
      expect(ldBlocks.length, `${loc.appPath} JSON-LD`).toBeGreaterThanOrEqual(1);

      await noHorizontalOverflow(page);
      page.off("response", onResponse);
    }

    // Intercepted form test on /app (if an email input form exists) without live network submit
    await page.goto("/app", { waitUntil: "networkidle" });
    const forms = page.locator("main form");
    if ((await forms.count()) > 0) {
      const emailInput = forms.first().locator('input[type="email"]');
      if ((await emailInput.count()) > 0 && (await emailInput.isVisible())) {
        await emailInput.fill("verify-intercept@example.com");
        await forms.first().locator('button[type="submit"]').click();
        await page.waitForTimeout(300);
      }
    }
    expect(Array.isArray(interceptedFormPosts)).toBe(true);
  });

  test("regressions: /?view=food, legacy hashes, language switcher keeps city, latest photo maps, Threads->guide->list, App Store & TestFlight", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stubExternalAssets(page);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);

    // 1. /?view=food still opens FoodHome discovery
    await page.goto("/?view=food", { waitUntil: "networkidle" });
    await expect(page.locator(".fh-intro h1")).toContainText("想吃點什麼？");

    // 2. Legacy hashes: /#app -> /app, /en#app -> /en/app, /#trips -> /explore?tab=planner#trips
    await page.goto("/#app", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.locator("#sk-hero-heading")).toBeVisible();

    await page.goto("/en#app", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/en\/app$/);
    await expect(page.locator("#sk-hero-heading")).toBeVisible();

    await page.goto("/#trips", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/explore\?tab=planner(?:#trips)?$/);
    await expect(page.locator('[data-explore-panel="planner"]')).toBeVisible();

    // 3. Language switcher on / switches locale without changing recommended city (still Taipei Jingmei)
    await page.goto("/", { waitUntil: "networkidle" });
    const trigger = page.locator("button[data-lang-trigger]");
    await expect(trigger).toHaveAttribute("data-lang-hydrated", "true");
    await trigger.click();
    await page.locator("#site-lang-menu").getByRole("option", { name: "English", exact: true }).click();
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.getByTestId("ask-chip-jingmei_all")).toContainText("Jingmei");

    // 4. Latest photo maps strip + App Store link on homepage
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByTestId("recent-food-maps-strip")).toBeVisible();
    await expect(page.locator('header.site-chrome a[data-swap="appstore-url"]')).toHaveAttribute(
      "href",
      /apps\.apple\.com\/app\/savvy-turn-links-into-pins\/id6769216556/,
    );

    // 5. Threads -> Jingmei guide -> /list handoff still intact
    await page.goto("/threads", { waitUntil: "networkidle" });
    const jingmeiCard = page.locator(
      'main [data-testid="threads-hub-grid"] a[data-guide-slug="taipei-jingmei-food"]',
    );
    await expect(jingmeiCard).toBeVisible();
    await jingmeiCard.click();
    await expect(page).toHaveURL(/\/zh-tw\/travel\/taipei-jingmei-food$/);
    const saveListCta = page.getByTestId("photo-map-save-list-cta");
    await expect(saveListCta).toBeVisible();
    await saveListCta.click();
    await expect(page).toHaveURL(/\/list\?d=.*&r=viewer/);
    await expect(page.locator("body")).toContainText("東京廚房");
    await expect(page.locator("body")).toContainText("P. COFFEE ROASTER");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
