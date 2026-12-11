import { expect, test } from "@playwright/test";
import { noHorizontalOverflow } from "./helpers";

const LANGUAGES = [
  {
    code: "zh-Hant",
    option: "繁體中文",
    metroH1: "台北捷運美食攻略：依路線與出口找在地餐廳（2026）",
    shanghaiH1: "上海地鐵美食攻略（2026）",
    exploreH1: "別人怎麼說：無業配美食與旅遊地圖",
    aboutH1: "關於 Savvy",
    homeH1: "Savvy 美食地圖收藏 App",
  },
  {
    code: "zh-Hans",
    option: "简体中文",
    metroH1: "台北捷运美食攻略：按线路与出口找地道餐厅（2026）",
    shanghaiH1: "上海地铁美食攻略（2026）",
    exploreH1: "大家怎么说：无广美食与旅行地图",
    aboutH1: "关于 Savvy",
    homeH1: "Savvy 美食地图收藏 App",
  },
  {
    code: "en",
    option: "English",
    metroH1: "Taipei MRT Food Guide: Local Eats by Line & Exit (2026)",
    shanghaiH1: "Shanghai Metro Food Guide (2026)",
    exploreH1: "What People Really Say — Zero Paid Ads",
    aboutH1: "About Savvy",
    homeH1: "Savvy saved-place app",
  },
  {
    code: "ja",
    option: "日本語",
    metroH1: "台北MRTグルメガイド：路線・出口別に探す人気店（2026）",
    shanghaiH1: "上海地下鉄グルメガイド（2026）",
    exploreH1: "みんなのリアルな声：広告なしグルメ＆旅マップ",
    aboutH1: "Savvy について",
    homeH1: "Savvy グルメマップ保存アプリ",
  },
  {
    code: "ko",
    option: "한국어",
    metroH1: "타이베이 MRT 맛집 가이드: 노선·출구별 로컬 맛집 (2026)",
    shanghaiH1: "상하이 지하철 맛집 가이드 (2026)",
    exploreH1: "실제 후기로 보는 광고 없는 맛집·여행 지도",
    aboutH1: "Savvy 소개",
    homeH1: "Savvy 맛집 지도 저장 앱",
  },
] as const;

test("5-language selector switches language, updates html[lang], and persists across navigation links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/metro");
  const trigger = page.locator("button[data-lang-trigger]");

  for (const item of LANGUAGES) {
    await trigger.click();
    const listbox = page.locator("#site-lang-menu");
    await expect(listbox).toBeVisible();
    await listbox.getByRole("option", { name: item.option, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", item.code);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.metroH1);
    if (item.code === "zh-Hant") {
      expect(new URL(page.url()).searchParams.get("lang")).toBeNull();
    } else {
      expect(new URL(page.url()).searchParams.get("lang")).toBe(item.code);
    }
    await noHorizontalOverflow(page);
  }

  // Persist Japanese across /metro -> /shanghai -> /explore -> /about
  await trigger.click();
  await page.getByRole("option", { name: "日本語", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await page.locator('a.metro-city-switch-link[href="/shanghai?lang=ja"]').click();
  await expect(page).toHaveURL(/\/shanghai\?lang=ja$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(LANGUAGES[3].shanghaiH1);

  await page.locator('nav.top .editorial-tabs a[href="/explore?lang=ja"]').click();
  await expect(page).toHaveURL(/\/explore\?lang=ja$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(LANGUAGES[3].exploreH1);

  await page.locator('footer.site a[href="/about?lang=ja"]').click();
  await expect(page).toHaveURL(/\/about\?lang=ja$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(LANGUAGES[3].aboutH1);

  // Japanese Travel Guides nav link routes to /en/travel?lang=ja consistently across Next.js & /
  await expect(page.locator('nav.top .editorial-tabs a[href="/en/travel?lang=ja"]')).toBeVisible();
});

test("planner workspace renders all 5 languages via header popover, #workspace-language, aliases, and #app tab", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/planner?lang=ja_JP");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.locator('.workspace-tabs a[href="/en/travel?lang=ja"]')).toBeVisible();

  await page.goto("/planner");
  const trigger = page.locator("button[data-lang-trigger]");
  const menu = page.locator("#workspace-lang-menu");
  const select = page.locator("#workspace-language");
  await expect(select.locator("option")).toHaveCount(5);

  for (const item of LANGUAGES) {
    await trigger.click();
    await expect(menu).toBeVisible();
    await menu.getByRole("option", { name: item.option, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", item.code);
    await expect(select).toHaveValue(item.code);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.homeH1);
    if (item.code === "en") {
      await expect(page.locator('.workspace-tabs a[href="/zh-tw/posts?lang=en"]')).toBeVisible();
    }
    await noHorizontalOverflow(page);
  }

  // Verify #app tab renders visible localized heading in ja/ko/zh-Hans without blanking
  await page.goto("/planner?lang=ko#app");
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  await expect(page.locator(".app-hero-title")).toContainText("저장한 맛집을,");
});

test("mobile 320px header fits 5-language selector across all languages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  for (const item of LANGUAGES) {
    await page.goto(item.code === "zh-Hant" ? "/metro" : `/metro?lang=${item.code}`);
    await expect(page.locator("html")).toHaveAttribute("lang", item.code);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.metroH1);
    await noHorizontalOverflow(page);
  }
});
