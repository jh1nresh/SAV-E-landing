import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { topicAliases } from "../../lib/topic-search.mjs";
import { seasonalTopics, exploreTopics } from "../../lib/explore-topics.mjs";
import { SITE_LANGS, localePathPrefix } from "../../lib/site-lang.mjs";

const { travel } = JSON.parse(readFileSync(new URL("../../lib/editorial.public.json", import.meta.url)));
const picks = time => seasonalTopics("zh-Hant", new Date(time)).topics.map(t => t.label);

test("event picks leave the shelf at midnight in Taipei and don't return next year", () => {
  assert.deepEqual(picks("2026-12-22T15:59Z"), ["冬至吃湯圓","上海聖誕市集","全台跨年煙火","台北草莓季","天冷吃鍋"]);
  assert.equal(picks("2026-12-22T16:00Z")[0], "上海聖誕市集");
  assert.equal(picks("2026-12-25T16:00Z")[0], "全台跨年煙火");
  assert.equal(picks("2026-12-31T16:00Z")[0], "台北草莓季");
  assert.ok(!picks("2027-12-21").some(t => /跨年|聖誕|冬至/.test(t)));
});

test("five distinct topics per language lead to available local guides, stations or localized searches", () => {
  const terms = new Map(topicAliases);
  for (const lang of SITE_LANGS) {
    for (const day of ["2026-12-21", "2027-01-02", "2027-07-01", "2027-12-23"]) {
      const {topics, title} = seasonalTopics(lang, new Date(day));
      assert.ok(title);
      assert.equal(new Set(topics.map(t=>t.href)).size, 5);
      for (const {href, label} of topics) {
        assert.ok(label);
        const url = new URL(href, "https://example.org");
        if (url.pathname === "/explore") {
          assert.equal(url.searchParams.get("lang") ?? "zh-Hant", lang);
          assert.equal(url.searchParams.get("q"), label);
          assert.ok(terms.has(label.toLowerCase()));
        } else if (url.pathname.includes("/travel/")) {
          assert.ok(url.pathname.startsWith(localePathPrefix(lang) + "/travel/"));
          const guide = travel.find(g => g.slug === url.pathname.split("/").at(-1));
          assert.ok(guide && (lang.startsWith("zh") ? !guide.enOnly : guide[lang]), href);
        } else {
          assert.equal(url.pathname, localePathPrefix(lang) + "/metro/shuanglian");
        }
      }
    }
  }
});


test("the first December spotlight surfaces exhibitions, tickets and bookable year-end stays", () => {
  for (const locale of SITE_LANGS) {
    const {topics} = exploreTopics(locale, new Date("2026-12-21T05:00Z"));
    assert.equal(new Set(topics.map(t=>t.href)).size, 5);
    if (["zh-Hant","zh-Hans","en"].includes(locale)) assert.match(topics[0].href,/taipei-dec-2026-exhibitions$/);
    for (const topic of topics) {
      assert.ok(topic.href.startsWith(localePathPrefix(locale)+"/travel/"));
      const guide = travel.find(g=>g.slug===topic.href.split("/").at(-1));
      assert.ok(guide && (locale.startsWith("zh") || guide[locale]));
      assert.ok(topic.action && guide.places.some(p=>p.ticketHref));
    }
  }
});

test("promotions start 14 days before their peak and expire at Taiwan midnight", () => {
  const hasEvent = date => exploreTopics("zh-Hant", new Date(date)).topics.some(t=>t.href.endsWith("taipei-dec-2026-exhibitions"));
  assert.equal(hasEvent("2026-12-09T15:59Z"), false);
  assert.equal(hasEvent("2026-12-09T16:00Z"), true);
  assert.equal(hasEvent("2026-12-31T16:00Z"), false);
});

test("recent Threads can displace a campaign but unpublished and expired posts cannot", () => {
  const threads = ["2026-12-07","2026-12-08","2026-12-22"].map(date=>({slug:date,date,title:"活動"}));
  const source = {travel,threads};
  const now = new Date("2026-12-21T08:00Z");
  const picks = exploreTopics("zh-Hant", now, source).topics;
  assert.equal(picks[1].href,"/zh-tw/posts/2026-12-08");
  assert.equal(picks.filter(t=>t.tag==="Threads").length,1);
  assert.equal(exploreTopics("ja",now,source).topics.some(t=>t.tag==="Threads"),false);
});

test("unrecognized ticket destinations get no booking shortcut", () => {
  const guide = travel.find(g=>g.slug==="taipei-dec-2026-exhibitions");
  const source = {threads:[], travel:[{...guide,places:[{ticketLabel:"offer",ticketHref:"https://example.org"}]}]};
  const first = exploreTopics("zh-Hant",new Date("2026-12-21"),source).topics[0];
  assert.match(first.href,/taipei-dec-2026-exhibitions$/);
  assert.equal(first.action,undefined);
});

const publicationDay = new Date("2026-12-21T08:00Z");
const template = travel.find(g => g.slug === "asia-luggage-storage-airport-transfers-guide");
const makeArticle = (slug, date, count) => ({
  ...template, slug, date, places: template.places.slice(0, count),
});
const newArticles = [
  makeArticle("old-many-links", "2026-12-19", 12),
  makeArticle("yesterday", "2026-12-20", 1),
  makeArticle("today", "2026-12-21", 1),
  makeArticle("tomorrow", "2026-12-22", 8),
  makeArticle("no-affiliate", "2026-12-21", 0),
];
test("a full event schedule still leaves two places for the newest eligible articles in each language", () => {
  for (const lang of SITE_LANGS) {
    const source = {travel:[...travel.filter(g => g.date < "2026-12-19"), ...newArticles], threads:[]};
    const list = exploreTopics(lang, publicationDay, source).topics;
    assert.equal(new Set(list.map(t=>t.href)).size, 5);
    assert.deepEqual(list.filter(t=>t.kind==="guide").map(t=>t.href),
      ["today","yesterday"].map(slug => localePathPrefix(lang)+"/travel/"+slug));
    assert.equal(list.filter(t=>t.kind==="event").length,3);
    assert.equal(list[0].kind, "event");
    assert.equal(list[1].kind, "guide");
    const tomorrow = exploreTopics(lang,new Date("2026-12-21T16:00Z"),source).topics;
    assert.deepEqual(tomorrow.filter(t=>t.kind==="guide").map(t=>t.href.split("/").at(-1)),["tomorrow","today"]);
  }
});

test("same-day links break ties, with an exclusive 14-day cutoff and no repeat or unusable CTA", () => {
  const source = {threads:[],travel:[
    makeArticle("expired","2026-12-07",6),
    makeArticle("same-day","2026-12-08",1),
    makeArticle("same-day-more","2026-12-08",3),
    makeArticle("same-day-more","2026-12-08",3),
    {...makeArticle("unrecognized","2026-12-21",0), places:[{ticketHref:"https://example.org",ticketLabel:"買票"}]},
  ]};
  const {topics} = exploreTopics("zh-Hant",publicationDay,source);
  assert.deepEqual(topics.filter(t=>t.kind==="guide").map(t=>t.href.split("/").at(-1)),["same-day-more","same-day"]);
  assert.equal(new Set(topics.map(t=>t.href)).size,5);
});
