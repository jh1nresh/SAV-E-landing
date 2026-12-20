import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
      if (!existsSync(base)) {
        for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
          if (existsSync(base + ext)) {
            return { url: pathToFileURL(base + ext).href, shortCircuit: true };
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  buildAttributedListAppStoreUrl,
  parseSharedListQuery,
  renderSharedListHtml,
} = await import("../../lib/shared-list.ts");

test("buildAttributedListAppStoreUrl resolves both NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN and NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN", () => {
  const query = parseSharedListQuery("c=AbCd1234&utm_source=threads&utm_campaign=jingmei");
  const baseUrl = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556";

  const prevApple = process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN;
  const prevPlain = process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN;
  try {
    process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN = "12345678";
    delete process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN;
    const fromAppleEnv = new URL(buildAttributedListAppStoreUrl(baseUrl, query, "AbCd1234"));
    assert.equal(fromAppleEnv.searchParams.get("pt"), "12345678");
    assert.equal(fromAppleEnv.searchParams.get("ct"), "threads_jingmei");
    assert.equal(fromAppleEnv.searchParams.get("mt"), "8");

    delete process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN;
    process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN = "87654321";
    const fromPlainEnv = new URL(buildAttributedListAppStoreUrl(baseUrl, query, "AbCd1234"));
    assert.equal(fromPlainEnv.searchParams.get("pt"), "87654321");
    assert.equal(fromPlainEnv.searchParams.get("ct"), "threads_jingmei");
  } finally {
    if (prevApple === undefined) delete process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN;
    else process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN = prevApple;
    if (prevPlain === undefined) delete process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN;
    else process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN = prevPlain;
  }
});

test("renderSharedListHtml renders honest pre-order + TestFlight CTAs, mobile sticky bar, and funnel click beacon", () => {
  const query = parseSharedListQuery(
    "c=List0001&utm_source=threads&utm_medium=comment&utm_campaign=jingmei_b",
  );
  const { status, html } = renderSharedListHtml({
    query,
    providerToken: "12345678",
    acceptLanguage: "zh-TW,zh;q=0.9",
    resolution: {
      kind: "ok",
      code: "List0001",
      list: {
        id: "list-1",
        title: "景美站 6 家美食",
        note: "出站步行 5 分鐘內",
        ownerDisplayName: "Savvy",
        viewerRole: "viewer",
        items: [
          {
            id: "s1",
            title: "景美鵝媽媽",
            subtitle: "台北市文山區景美街37之3號",
            lat: 24.9912,
            lng: 121.5413,
            category: "台式",
            rating: 4.3,
            reviewCount: 512,
            sourceURL: null,
            photoURLs: [],
            note: null,
          },
          {
            id: "s2",
            title: "Mint Pasta",
            subtitle: "台北市文山區景興路274之2號",
            lat: 24.9901,
            lng: 121.5432,
            category: "義式",
            rating: 4.4,
            reviewCount: 1200,
            sourceURL: null,
            photoURLs: [],
            note: null,
          },
        ],
      },
    },
  });

  assert.equal(status, 200);
  assert.match(html, /class="has-list-sticky"/);
  assert.match(html, /data-savvy-list-sticky/);
  assert.match(html, /把這 2 家存進 Savvy/);
  assert.match(html, /App Store 免費預購/);
  assert.match(html, /TestFlight 立即試用/);
  assert.match(html, /https:\/\/testflight\.apple\.com\/join\/aSVm9hRJ/);
  assert.match(html, /pt=12345678/);
  assert.match(html, /ct=threads_jingmei_b/);
  assert.match(html, /data-savvy-cta="app_store"/);
  assert.match(html, /data-savvy-cta="testflight"/);
  assert.match(html, /app_store_cta_click/);
  assert.match(html, /testflight_cta_click/);
  // Must not falsely claim already available as generic download on main card
  assert.doesNotMatch(html, /下載 Savvy iOS App/);
});

test("renderSharedListHtml omits sticky bar on empty list and keeps fallback honest", () => {
  const query = parseSharedListQuery("");
  const { status, html } = renderSharedListHtml({
    query,
    acceptLanguage: "en-US,en;q=0.9",
    resolution: { kind: "empty" },
  });
  assert.equal(status, 200);
  assert.doesNotMatch(html, /class="has-list-sticky"/);
  assert.match(html, /Pre-Order on App Store/);
  assert.match(html, /Try Today on TestFlight/);
});

test("metro station pages mount MobileStickyAppBar and expose direct TestFlight + App Store CTAs", () => {
  for (const relPath of [
    "app/metro/[slug]/page.tsx",
    "app/en/metro/[slug]/page.tsx",
    "app/components/LocalizedMetroViews.tsx",
  ]) {
    const src = readFileSync(resolve(relPath), "utf8");
    assert.match(src, /MobileStickyAppBar/, `${relPath} must mount MobileStickyAppBar`);
    assert.match(src, /id="food-save-section"/, `${relPath} must expose #food-save-section`);
    assert.match(src, /TESTFLIGHT_URL/, `${relPath} must link direct TESTFLIGHT_URL`);
    assert.match(src, /data-cta-surface="metro_save_card"/, `${relPath} must tag metro_save_card surface`);
  }
});
