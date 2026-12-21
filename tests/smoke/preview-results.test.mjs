const baseURL = process.env.PREVIEW_URL || "http://localhost:3210";
import {test} from "node:test";
import assert from "node:assert/strict";
import {chromium} from "playwright";

test("Only settled searches can report zero or suggest an unverified place",async t=>{
  const browser=await chromium.launch({channel:"chrome"});
  t.after(()=>browser.close());
  const p=await browser.newPage({locale:'zh-TW',viewport:{width:390,height:844}});
  p.setDefaultTimeout(12000);
  await p.addInitScript(()=>{
    window.statuses=[];
    new MutationObserver(()=>{
      const status=document.querySelector(".explore-results-meta__count")?.innerText;
      if(status && window.statuses.at(-1)!==status) window.statuses.push(status);
    }).observe(document,{childList:true,characterData:true,subtree:true});
  });
  const holds=new Map();
  function hold(q) {
    const ready=Promise.withResolvers(), finish=Promise.withResolvers();
    holds.set(q,{ready,finish});
    return {started:ready.promise,release:finish.resolve};
  }
  await p.route("**/public/v0/places?*",r=>r.fulfill({json:{places:[],total:0}}));
  await p.route("**/api/v1/places/search?*",async r=>{
    const q=new URL(r.request().url()).searchParams.get("q");
    const gate=holds.get(q);
    if(gate){gate.ready.resolve();await gate.finish.promise}
    if(q==='永康牛肉麵')return r.continue();
    if(q==='error-case')return r.fulfill({status:503});
    return r.fulfill({json:{query:q,status:"unverified_query",results:[],suggestions:[]}});
  });
  const status=p.locator(".explore-results-meta__count");
  const checkBusy=async()=>{
    assert.doesNotMatch(await status.innerText(),/\b0\s*處/);
    assert.equal(await p.locator(".explore-unverified").count(),0);
    assert.equal(await p.locator('[aria-busy=true].result-loading').count(),1);
  };
  const first=hold("永康牛肉麵");
  const initial=await p.goto(baseURL + "/explore?q=永康牛肉麵");
  const html=await initial.text();
  assert.match(html,/class="result-loading"/);
  assert.doesNotMatch(html,/class="explore-hero-stage"/);
  await first.started;
  await checkBusy();
  first.release();
  await p.locator('.explore-card__title').filter({hasText:'永康牛肉麵'}).first().waitFor();
  const items=await p.locator(".explore-card").first().locator(".consensus-must-order__item").allInnerTexts();
  assert.ok(items.length>0 && items.every(item=>!item.match(/（\d{4}$|^\d{1,2}\s*食記）/)));
  const input=p.locator(".explore-search-bar input");
  const earlier=hold("missing-a"), newer=hold("missing-b");
  await input.fill("missing-a");await earlier.started;
  await input.fill("missing-b");await newer.started;
  earlier.release();
  await checkBusy();
  assert.doesNotMatch((await p.evaluate(()=>window.statuses)).join(","),/\b0\s*處/);
  newer.release();
  await p.locator('.explore-unverified').waitFor();
  assert.match(await status.innerText(),/\b0\s*處/);
  await input.fill("error-case");
  await p.locator(".result-error").waitFor();
  assert.doesNotMatch(await status.innerText(),/\b0\s*處/);
  assert.equal(await p.locator(".explore-unverified").count(),0);
});

test("A delayed catalog cannot flash a zero count or replace a newer result",async t=>{
  const browser=await chromium.launch({channel:"chrome"});
  t.after(()=>browser.close());
  const p=await browser.newPage({locale:'zh-TW'});
  p.setDefaultTimeout(11000);
  const start=Promise.withResolvers(),done=Promise.withResolvers();
  await p.route("**/public/v0/places?*",async r=>{
    if(r.request().url().includes("not-in-catalog")) {
      start.resolve();
      await done.promise;
    }
    await r.fulfill({json:{places:[],total:0}});
  });
  await p.route("**/api/v1/places/search?*",r=>r.request().url().includes("not-in-catalog") ?
    r.fulfill({json:{query:"not-in-catalog",status:"unverified_query",results:[],suggestions:[]}}) : r.continue());
  await p.goto(baseURL + "/explore?q=not-in-catalog");
  await start.promise;
  assert.equal(await p.locator(".result-loading").count(),1);
  assert.doesNotMatch(await p.locator(".explore-results-meta__count").innerText(),/\b0\s*處/);
  await p.locator(".explore-search-bar input").fill("永康牛肉麵");
  await p.locator(".explore-card__title").filter({hasText:"永康牛肉麵"}).first().waitFor();
  done.resolve();
  await p.locator('.explore-results-meta__count').filter({hasText:/找到 [1-9]/}).waitFor();
  assert.equal(await p.locator('.explore-unverified').count(),0);
});
