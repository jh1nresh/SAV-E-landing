import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  appendAppleCampaignParams,
  buildAppleCampaignToken,
  buildAppStoreClickEventPayload,
  classifyAppleCtaHref,
  inferCtaSurface,
} from "../../lib/app-store-attribution.mjs";

test("classifyAppleCtaHref accepts only exact https App Store and TestFlight hosts", () => {
  assert.equal(
    classifyAppleCtaHref("https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556"),
    "app_store",
  );
  assert.equal(
    classifyAppleCtaHref("https://testflight.apple.com/join/aSVm9hRJ"),
    "testflight",
  );
  assert.equal(classifyAppleCtaHref("http://apps.apple.com/app/id6769216556"), null);
  assert.equal(classifyAppleCtaHref("https://apps.apple.com.evil.com/app/id6769216556"), null);
  assert.equal(classifyAppleCtaHref("https://user:pass@apps.apple.com/app/id6769216556"), null);
  assert.equal(classifyAppleCtaHref("https://www.klook.com/activity/123"), null);
});

test("appendAppleCampaignParams appends pt/ct/mt=8 on App Store links when utm_source is present", () => {
  const baseUrl = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556";

  // Without utm_source, URL is untouched
  const direct = appendAppleCampaignParams(baseUrl, {}, "126789012");
  assert.equal(direct.modified, false);
  assert.equal(direct.href, baseUrl);
  assert.equal(direct.ct, undefined);

  // With utm_source + campaign + content + numeric pt
  const attributed = appendAppleCampaignParams(
    baseUrl,
    {
      utm_source: "Threads",
      utm_medium: "social",
      utm_campaign: "taipei-yuanshan",
      utm_content: "slide8",
    },
    "126789012",
  );
  assert.equal(attributed.modified, true);
  assert.equal(attributed.pt, "126789012");
  assert.equal(attributed.ct, "threads_taipei-yuanshan_slide8");
  assert.equal(attributed.mt, "8");
  const parsed = new URL(attributed.href);
  assert.equal(parsed.searchParams.get("pt"), "126789012");
  assert.equal(parsed.searchParams.get("ct"), "threads_taipei-yuanshan_slide8");
  assert.equal(parsed.searchParams.get("mt"), "8");

  // Existing pt/ct/mt params on link are preserved
  const preTagged = "https://apps.apple.com/app/id6769216556?pt=999999&ct=manual&mt=8";
  const preserved = appendAppleCampaignParams(
    preTagged,
    { utm_source: "threads", utm_campaign: "override" },
    "126789012",
  );
  assert.equal(preserved.modified, false);
  assert.equal(preserved.pt, "999999");
  assert.equal(preserved.ct, "manual");

  // TestFlight URL is never rewritten with App Store campaign params
  const tfUrl = "https://testflight.apple.com/join/aSVm9hRJ";
  const tfResult = appendAppleCampaignParams(tfUrl, { utm_source: "threads" }, "126789012");
  assert.equal(tfResult.modified, false);
  assert.equal(tfResult.href, tfUrl);
});

test("buildAppleCampaignToken bounds generated campaign tokens at 30 characters", () => {
  const token = buildAppleCampaignToken({
    utm_source: "threads",
    utm_campaign: "very-long-taipei-food-carousel-campaign-2026-12",
    utm_content: "bio-cta-slide-08",
  });
  assert.ok(token);
  assert.equal(token.length, 30);
  const prefix = "x".repeat(30);
  assert.equal(buildAppleCampaignToken({ utm_source: prefix }), prefix);
  const first = buildAppleCampaignToken({ utm_source: prefix + "a" });
  assert.equal(first.length, 30);
  assert.notEqual(first, buildAppleCampaignToken({ utm_source: prefix + "b" }));
  assert.equal(buildAppleCampaignToken({ ai_assistant: prefix }).length, 30);
  assert.match(token, /^[a-z0-9_-]+$/);
});

test("buildAppStoreClickEventPayload carries UTM attribution and maps surfaces cleanly", () => {
  assert.equal(inferCtaSurface("/"), "landing");
  assert.equal(inferCtaSurface("/en/explore/taipei"), "explore");
  assert.equal(inferCtaSurface("/zh-tw/metro/taipei/yuanshan"), "metro");
  assert.equal(inferCtaSurface("/zh-tw/travel/busan"), "travel");

  const { detail, analyticsBody } = buildAppStoreClickEventPayload({
    destination: "app_store",
    href: "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556?pt=126789012&ct=threads_launch&mt=8",
    page: "/zh-tw/explore/taipei?utm_source=threads",
    locale: "zh-Hant",
    label: "下載 Savvy iOS",
    attribution: {
      referrer_host: "www.threads.net",
      utm_source: "threads",
      utm_medium: "social",
      utm_campaign: "launch",
      utm_content: "bio",
    },
    sessionId: "abc12345def67890",
    appleCt: "threads_launch",
    applePt: "126789012",
    ts: Date.parse("2026-12-10T12:00:00.000Z"),
  });

  assert.equal(detail.event, "app_store_cta_click");
  assert.equal(detail.surface, "explore");
  assert.equal(detail.page, "/zh-tw/explore/taipei");
  assert.equal(detail.utm_source, "threads");
  assert.equal(detail.utm_medium, "social");
  assert.equal(detail.utm_campaign, "launch");
  assert.equal(detail.utm_content, "bio");
  assert.equal(detail.apple_ct, "threads_launch");
  assert.equal(detail.apple_pt, "126789012");

  assert.equal(analyticsBody.event, "app_store_cta_click");
  assert.equal(analyticsBody.distinct_id, "web_abc12345def67890");
  assert.equal(analyticsBody.properties.platform, "web");
  assert.equal(analyticsBody.properties.utm_source, "threads");
  assert.equal(analyticsBody.properties.apple_ct, "threads_launch");
});

test("AffiliateClickTracker is mounted globally in layout.tsx and wires Apple CTA attribution", () => {
  const layoutSrc = readFileSync(resolve("app/layout.tsx"), "utf8");
  const trackerSrc = readFileSync(resolve("app/components/AffiliateClickTracker.tsx"), "utf8");
  assert.match(layoutSrc, /<AffiliateClickTracker \/>/);
  assert.match(trackerSrc, /appendAppleCampaignParams/);
  assert.match(trackerSrc, /classifyAppleCtaHref/);
  assert.match(trackerSrc, /savvy:app_store_click/);
});
