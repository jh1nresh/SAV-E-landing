/**
 * Pure SSR locale transform for the flagship Travel Poster landing HTML (`/`).
 *
 * Keeps default `/` byte-for-byte in Traditional Chinese (`zh-Hant`) while
 * rendering English SSR HTML (lang, title, meta/OG/Twitter tags, JSON-LD,
 * above-the-fold cover copy, and plan/FAQ copy) when `?lang=en` is requested
 * (e.g., from the US App Store `sellerUrl` or English X launch links).
 */

import { getAppCtaCopy } from "./release-state.mjs";
import { parseSiteLangStrict } from "./site-lang.mjs";

const EN_CTA = getAppCtaCopy("en");

const EN_HTML_REPLACEMENTS = [
  ['<html lang="zh-Hant">', '<html lang="en">'],
  [
    '<title>Savvy 美食地圖收藏 App｜把想去的地方存成地圖</title>',
    '<title>Savvy saved-place app: Keep food and travel finds on your map</title>',
  ],
  [
    '<meta name="description" content="Savvy 是美食地圖收藏 App：台灣、大陸到全球 73 城，把 IG、小紅書、Threads、抖音刷到的好店一鍵存成照片牆與實景圖釘地圖，跨平台無業配真實共識、順路步行排程與你的散步護照。">',
    '<meta name="description" content="Savvy turns Instagram Reels, TikTok, Threads, RedNote, and web food links into one private photo-pin map and walk passport across 73+ cities. Free for 50 places + 7-day Pro trial, zero ads.">',
  ],
  ['<meta property="og:locale" content="zh_TW">', '<meta property="og:locale" content="en_US">'],
  [
    '<meta property="og:title" content="Savvy 美食地圖收藏 App｜把想去的地方存成地圖">',
    '<meta property="og:title" content="Savvy saved-place app: Keep food and travel finds on your map">',
  ],
  [
    '<meta property="og:description" content="把 IG、小紅書、Threads、抖音刷到的好店一鍵存成照片牆與實景圓形圖釘地圖，抵達按下我到了收成散步護照。">',
    '<meta property="og:description" content="Turn saved Instagram, TikTok, Threads, and RedNote spots into a private photo-pin map, walkable routes, and your city walk passport.">',
  ],
  [
    '<meta name="twitter:title" content="Savvy 美食地圖收藏 App｜把想去的地方存成地圖">',
    '<meta name="twitter:title" content="Savvy saved-place app: Keep food and travel finds on your map">',
  ],
  [
    '<meta name="twitter:description" content="把刷到的好店，變成真的去過。台灣、大陸到全球 73 城美食與旅行地圖收藏 App。">',
    '<meta name="twitter:description" content="Turn saved links into places you actually walk. Free for 50 saved places + 7-day Pro trial, zero ads.">',
  ],
  ['"inLanguage":"zh-Hant"', '"inLanguage":"en"'],
  [
    '"description":"Savvy 是美食地圖收藏 App：儲存社群連結，確認地點後收藏到地圖，並用來排行程。"',
    '"description":"Savvy is a private place-memory map app for iOS: save social links, confirm the real venue, pin it on your photo map, and plan walkable trips."',
  ],
  [
    '<p class="cover-subtitle" id="cover-subtitle" data-i18n="coverSub">把刷到的好店，變成真的去過。</p>',
    '<p class="cover-subtitle" id="cover-subtitle" data-i18n="coverSub">Turn saved links into places you actually walk.</p>',
  ],
  [
    '<span data-i18n="ctaPreorder">App Store 免費預購</span>',
    `<span data-i18n="ctaPreorder">${EN_CTA.storePrimaryLabel}</span>`,
  ],
  [
    'data-i18n="ctaTestflight">TestFlight 搶先試用</button>',
    `data-i18n="ctaTestflight">${EN_CTA.testflightLabel}</button>`,
  ],
  [
    '<span data-i18n="coverScroll">向下探索五幕體驗</span>',
    '<span data-i18n="coverScroll">Scroll through 5 scenes</span>',
  ],
  [
    '<button type="button" class="corner-btn corner-btn--ghost" id="lang-toggle" data-lang-toggle>EN</button>',
    '<button type="button" class="corner-btn corner-btn--ghost" id="lang-toggle" data-lang-toggle>繁中</button>',
  ],
  [
    'data-i18n="navCta">免費預購</button>',
    `data-i18n="navCta">${EN_CTA.navbarLabel}</button>`,
  ],
];

export function isEnglishLandingLang(rawLang) {
  return parseSiteLangStrict(rawLang) === "en";
}

export function renderLandingHtml(baseHtml, rawLang) {
  if (!isEnglishLandingLang(rawLang)) return baseHtml;
  let out = baseHtml;
  for (const [zhNeedle, enReplacement] of EN_HTML_REPLACEMENTS) {
    out = out.replaceAll(zhNeedle, enReplacement);
  }
  return out;
}
