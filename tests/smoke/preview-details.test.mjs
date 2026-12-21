import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseURL = process.env.PREVIEW_URL || "http://localhost:3210";

test("App homepage, food discovery, articles and places stay connected", {timeout:120000}, async t => {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const errors = [];
  const p = await browser.newPage({ baseURL, locale: "zh-TW" });
  p.on("pageerror", e => errors.push(e.message));
  p.setDefaultTimeout(14000);

  async function checkLayout() {
    await p.locator("main h1").first().waitFor();
    const {width, layout, headings} = await p.evaluate(() => ({
      layout: window.innerWidth,
      width: document.documentElement.scrollWidth,
      headings: document.querySelectorAll("main h1").length,
    }));
    assert.ok(width <= layout, p.url() + " overflows by " + (width - layout));
    assert.equal(headings, 1);
    for (const img of await p.locator(".detail-cover img").all()) {
      assert.ok(await img.evaluate(async el => {await el.decode(); return el.naturalWidth > 0}));
    }
  }

  for (const width of [390, 1366]) {
    await p.setViewportSize({width, height: 855});
    await p.goto("/");
    await checkLayout();
    assert.match(await p.locator("main h1").innerText(), /釘上地圖/);
    assert.equal(await p.locator(".sl-hero-actions a[data-swap]").getAttribute("href"),
      await p.locator("a.header-cta").getAttribute("href"));
    const mobile = width < 600;
    const tabs = p.locator(mobile ? ".mobile-nav-links" : ".editorial-tabs");
    if (mobile) await p.locator(".mobile-nav summary").click();
    assert.deepEqual(await tabs.locator("a").allInnerTexts(), ["探索", "捷運美食", "旅行攻略", "城市貼文"]);
    const explore = tabs.getByRole("link", {name: "探索", exact: true});
    assert.equal(await explore.getAttribute("href"), await p.locator(".savvy-browse").getAttribute("href"));
    await explore.click();
    await p.locator(".food-home").waitFor();
    if (mobile) await p.locator(".mobile-nav summary").click();
    await tabs.locator('a[aria-current="page"]').waitFor();
    assert.equal(await tabs.locator('a[aria-current="page"]').innerText(), "探索");
    if (mobile) await p.locator(".mobile-nav summary").click();
    await p.locator(".site-chrome .brand").click();
    await p.locator(".sk-hero").waitFor();
    assert.equal(new URL(p.url()).search, "");
    await p.locator(".savvy-browse").click();
    await checkLayout();
    assert.equal(await p.locator("form[role=search]").getAttribute("action"), "/explore");
    await p.locator(".fh-quick a").first().click();
    await p.locator(".explore-card__title").filter({hasText:"永康牛肉麵"}).first().waitFor();
    await p.goto("/place/svp_taipei_poi_05776f90");
    await checkLayout();
    assert.match(await p.locator(".detail-cover img").getAttribute("src"), /yong-kang/);
    assert.match(await p.locator(".detail-intro .guide-button").getAttribute("href"), /maps.apple/);
    await p.locator(".detail-intro a[href*='place=']").click();
    await p.locator(".explore-card__title").first().waitFor();
    assert.match(await p.locator(".explore-card__title").first().innerText(),/永康牛肉麵/);
    await p.goto("/place/svp_taipei_poi_ae5a5522");
    await checkLayout();
    assert.equal(await p.locator(".detail-cover").count(),0);
    assert.match(await p.locator(".detail-location").innerText(), /重慶南路/);
    await p.goto("/zh-tw/travel/shanghai-streets-disney");
    await checkLayout();
    const link = p.locator(".reading-layout .guide-toc a").first();
    const hash = await link.getAttribute("href");
    await link.click();
    assert.equal(new URL(p.url()).hash,hash);
    await p.waitForFunction(id => {
      const box = document.querySelector(id)?.getBoundingClientRect();
      return box && box.top >= 0 && box.top < window.innerHeight;
    },hash);
    for (const path of ["/zh-tw/posts/taipei-traditional-breakfast-top-10","/metro/dongmen","/explore/taipei"]) {
      await p.goto(path);
      await checkLayout();
      assert.equal(await p.locator(".detail-cover img").count(),1);
    }
  }
  assert.deepEqual(errors,[]);
});
