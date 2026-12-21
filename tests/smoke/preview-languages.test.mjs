import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseURL = process.env.PREVIEW_URL || "http://localhost:3210";
const locales = [
  ["en", "/en", "Search", "Search results"],
  ["ja", "/ja", "検索", "検索結果"],
  ["ko", "/ko", "검색", "검색 결과"],
  ["zh-Hans", "/zh-cn", "搜索", "搜索结果"],
  ["zh-Hant", "", "搜尋", "搜尋結果"],
];

test("All five languages share discovery, search, metro, guides and posts", {timeout:300000}, async t=>{
  const browser=await chromium.launch({channel:"chrome"});
  t.after(()=>browser.close());
  const p=await browser.newPage({baseURL,locale:"zh-TW",viewport:{width:390,height:844}});
  p.setDefaultTimeout(30000);
  const errors=[];
  p.on("pageerror",err=>errors.push(err.message));
  await p.goto("/?view=food");
  const check = async lang=>{
    await p.waitForFunction(l=>document.documentElement.lang===l,lang);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),p.url());
  };
  for(const [lang,prefix,button,result] of locales){
    await p.locator('.editorial-tabs a[aria-current="page"]').waitFor({state:"attached"});
    await p.locator(".lang-trigger").click();
    await p.locator('.lang-option[data-l="'+lang+'"]').click();
    const home=(prefix||"/")+"?view=food";
    await p.waitForURL(baseURL+home);
    await p.locator(".food-home").waitFor();
    await check(lang);
    assert.equal(await p.locator(".fh-topics .topic-title").count(),5);
    const firstTopic = await p.locator(".fh-topics .topic-title").first().boundingBox();
    assert.ok(firstTopic && firstTopic.y >= 0 && firstTopic.y < (await p.locator(".fh-intro").boundingBox()).y);
    assert.equal(await p.locator(".fh-intro form button").innerText(),button);
    await p.locator(".mobile-nav summary").click();
    const tabs=p.locator(".mobile-nav-links a");
    assert.deepEqual(await tabs.evaluateAll(links=>links.map(a=>a.getAttribute("href"))),[
      home, prefix+"/metro", (prefix||"/zh-tw")+"/travel", "/zh-tw/posts"+(prefix?"?lang="+lang:"")
    ]);
    await p.locator(".mobile-nav summary").click();
    await p.locator(".site-chrome .brand").click();
    await p.locator(".sk-hero").waitFor();
    await check(lang);
    await p.locator(".savvy-browse").click();
    await p.waitForURL(baseURL+home);
    const dish = p.locator(".dish-gallery strong");
    const first = await dish.innerText();
    await p.locator(".dish-controls button").last().click();
    await p.waitForFunction(v=>document.querySelector(".dish-gallery strong")?.innerText!==v,first);
    const quick=p.locator(".fh-quick a").first();
    const query=await quick.innerText();
    await quick.click();
    await p.locator(".explore-card__title").first().waitFor();
    await check(lang);
    assert.equal(await p.locator("main h1").first().innerText(),result);
    assert.equal(await p.locator(".explore-search-bar input").inputValue(),query);
    await p.goto(prefix+"/metro");
    await check(lang);
    await p.locator("#metro-station-search").fill("Dongmen");
    const station=p.locator('.metro-search-results a[href*="/metro/dongmen"]').first();
    await station.waitFor();
    assert.equal(await station.getAttribute("href"),prefix+"/metro/dongmen");
    await p.goto((prefix||"/zh-tw")+"/travel");
    await check(lang);
    const search=p.locator(".travel-controls input");
    await search.fill("zz-no-such-guide-099");
    await p.locator(".travel-status button").click();
    assert.ok(await p.locator(".guide-grid a").count()>0);
    await p.goto("/zh-tw/posts"+(prefix?"?lang="+lang:""));
    await check(lang);
    const href=await p.locator(".post-card-link").first().getAttribute("href");
    assert.equal(new URL(href,baseURL).searchParams.get("lang"),prefix ? lang : null);
    await p.goto(home);
    console.log(lang,"OK");
  }
  assert.deepEqual(errors,[]);
});

test("topic search headings use the requested language before hydration", async t => {
  const browser = await chromium.launch({channel:"chrome"});
  t.after(() => browser.close());
  const page = await browser.newPage({baseURL, javaScriptEnabled:false});
  for (const [lang, , , heading] of locales) {
    await page.goto("/explore?q=Ramen&lang="+lang, {waitUntil:"domcontentloaded"});
    assert.equal(await page.locator("main h1").first().innerText(), heading);
  }
});
