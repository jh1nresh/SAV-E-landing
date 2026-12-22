import { expect, test } from "@playwright/test";
import { noHorizontalOverflow } from "./helpers";

const LANGUAGES = [
  {
    code: "zh-Hant",
    option: "繁體中文",
    metroPath: "/metro",
    nativeMetroH1: "台北捷運美食",
    legacyMetroH1: "台北捷運美食",
    shanghaiH1: "上海地鐵美食攻略（2026）",
    exploreH1: "無業配真話與必點",
    aboutH1: "關於 Savvy",
    homeH1: "Savvy 美食地圖收藏 App",
  },
  {
    code: "zh-Hans",
    option: "简体中文",
    metroPath: "/zh-cn/metro",
    nativeMetroH1: "地铁美食",
    legacyMetroH1: "台北捷运美食攻略：按线路与出口找地道餐厅（2026）",
    shanghaiH1: "上海地铁美食攻略（2026）",
    exploreH1: "无广真话与必点",
    aboutH1: "关于 Savvy",
    homeH1: "Savvy 美食地图收藏 App",
  },
  {
    code: "en",
    option: "English",
    metroPath: "/en/metro",
    nativeMetroH1: "Metro food guide",
    legacyMetroH1: "Taipei MRT Food Guide: Local Eats by Line & Exit (2026)",
    shanghaiH1: "Shanghai Metro Food Guide (2026)",
    exploreH1: "unbiased consensus",
    aboutH1: "About Savvy",
    homeH1: "Savvy saved-place app",
  },
  {
    code: "ja",
    option: "日本語",
    metroPath: "/ja/metro",
    nativeMetroH1: "駅近グルメ",
    legacyMetroH1: "台北MRTグルメガイド：路線・出口別に探す人気店（2026）",
    shanghaiH1: "上海地下鉄グルメガイド（2026）",
    exploreH1: "PR抜きの本音",
    aboutH1: "Savvy について",
    homeH1: "Savvy グルメマップ保存アプリ",
  },
  {
    code: "ko",
    option: "한국어",
    metroPath: "/ko/metro",
    nativeMetroH1: "역 주변 맛집",
    legacyMetroH1: "타이베이 MRT 맛집 가이드: 노선·출구별 로컬 맛집 (2026)",
    shanghaiH1: "상하이 지하철 맛집 가이드 (2026)",
    exploreH1: "광고 없는 진짜 후기",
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
    await expect(trigger).toHaveAttribute("data-lang-hydrated", "true");
    await trigger.click();
    const listbox = page.locator("#site-lang-menu");
    await expect(listbox).toBeVisible();
    await listbox.getByRole("option", { name: item.option, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${item.metroPath.replace(/\//g, "\\/")}$`));
    await expect(trigger).toHaveAttribute("data-lang-hydrated", "true");
    await expect(page.locator("html")).toHaveAttribute("lang", item.code);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.nativeMetroH1);
    expect(new URL(page.url()).pathname).toBe(item.metroPath);
    expect(new URL(page.url()).searchParams.get("lang")).toBeNull();
    await noHorizontalOverflow(page);
  }

  // Persist Japanese across /metro -> /shanghai -> /explore -> /about
  await expect(trigger).toHaveAttribute("data-lang-hydrated", "true");
  await trigger.click();
  await page.getByRole("option", { name: "日本語", exact: true }).click();
  await expect(page).toHaveURL(/\/ja\/metro$/);
  await expect(trigger).toHaveAttribute("data-lang-hydrated", "true");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await page.locator('a.metro-city-switch-link[href="#shanghai"]').click();
  await expect(page).toHaveURL(/\/ja\/metro#shanghai$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.locator("#shanghai h2").first()).toHaveText("上海地下鉄グルメガイド");

  await page.locator('nav.top .editorial-tabs a[href="/ja?view=food"]').click();
  await expect(page.locator(".fh-intro h1")).toContainText("何食べる？");
  await page.locator('.fh-heading a[href="/explore?lang=ja"]').click();
  await expect(page).toHaveURL(/\/explore\?lang=ja$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("お店を探す");

  await page.locator('footer.site a[href="/about?lang=ja"]').click();
  await expect(page).toHaveURL(/\/about\?lang=ja$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(LANGUAGES[3].aboutH1);

  // Japanese Travel Guides nav link routes to native /ja/travel
  await expect(page.locator('nav.top .editorial-tabs a[href="/ja/travel"]')).toBeVisible();
});

test("/explore?tab=planner renders all 5 languages via header popover, locale aliases, and /planner#app redirects to /", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/planner?lang=ja_JP");
  await expect(page).toHaveURL(/\/explore\?.*tab=planner/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.locator('[data-explore-tab="planner"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-explore-panel="planner"]')).toBeVisible();

  await page.goto("/explore?tab=planner");
  const trigger = page.locator("button[data-lang-trigger]");
  const menu = page.locator("#site-lang-menu");

  for (const item of LANGUAGES) {
    await expect(trigger).toHaveAttribute("data-lang-hydrated", "true");
    await trigger.click();
    await expect(menu).toBeVisible();
    await menu.getByRole("option", { name: item.option, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", item.code);
    await expect(page.locator('[data-explore-panel="planner"]')).toBeVisible();
    await noHorizontalOverflow(page);
  }

  // Legacy /planner?lang=ko#app redirects cleanly to localized /ko/app preserving language
  await page.goto("/planner?lang=ko#app");
  await expect(page).toHaveURL(/\/ko\/app$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  await expect(page.locator("#sk-hero-heading")).toContainText("저장만 해둔 맛집을");
});

test("mobile 320px header fits 5-language selector across all languages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  for (const item of LANGUAGES) {
    await page.goto(item.code === "zh-Hant" ? "/metro" : `/metro?lang=${item.code}`);
    await expect(page.locator("html")).toHaveAttribute("lang", item.code);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.legacyMetroH1);
    await noHorizontalOverflow(page);
  }
});
