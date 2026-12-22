import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    let base = null;
    if (specifier.startsWith("@/")) {
      base = resolve(repoRoot, specifier.slice(2));
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (base && !existsSync(base)) {
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        if (existsSync(base + ext)) {
          return { url: pathToFileURL(base + ext).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const payloadMod = await import("../../lib/editorial-list-payload.ts");
const sharedListMod = await import("../../lib/shared-list.ts");

const {
  MAX_EDITORIAL_LIST_BASE64_CHARS,
  deterministicUuidV5,
  encodeGuideToSwiftListUrl,
  isValidCoord,
} = payloadMod;
const { decodeEmbeddedListToken, parseSharedListQuery, renderSharedListHtml } = sharedListMod;

const UUID_V5_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const STANDARD_BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const CF_EPOCH_UNIX_SECONDS = 978307200;

function extractRawDataParam(href) {
  const match = href.match(/^\/list\?d=([^&]+)&r=viewer$/);
  assert.ok(match, `expected /list?d=...&r=viewer format, got: ${href.slice(0, 80)}`);
  return match[1];
}

test("isValidCoord rejects Null Island, NaN, Infinity, out-of-range, and non-numbers", () => {
  assert.equal(isValidCoord(25.0146663, 121.5184932), true);
  assert.equal(isValidCoord(-90, 180), true);
  assert.equal(isValidCoord(90, -180), true);
  assert.equal(isValidCoord(0, 121.5), true);
  assert.equal(isValidCoord(25.0, 0), true);

  for (const [lat, lng] of [
    [0, 0],
    [Number.NaN, 121.5],
    [25.0, Number.NaN],
    [Number.POSITIVE_INFINITY, 121.5],
    [25.0, Number.NEGATIVE_INFINITY],
    [90.0001, 121.5],
    [-90.0001, 121.5],
    [25.0, 180.0001],
    [25.0, -180.0001],
    ["25.0", "121.5"],
    [null, undefined],
  ]) {
    assert.equal(isValidCoord(lat, lng), false, `expected invalid coord: (${lat}, ${lng})`);
  }
});

test("deterministicUuidV5 produces valid RFC 4122 v5 UUIDs matching node:crypto SHA-1", () => {
  const sample = "savvy:list:taipei-dingxi-food";
  const uuid = deterministicUuidV5(sample);
  assert.match(uuid, UUID_V5_RE);
  assert.equal(deterministicUuidV5(sample), uuid);
  assert.notEqual(deterministicUuidV5("savvy:list:other-slug"), uuid);

  // Cross-check against Node crypto SHA-1 with DNS namespace
  const nsBytes = Buffer.from("6ba7b8109dad11d180b400c04fd430c8", "hex");
  const hash = createHash("sha1").update(Buffer.concat([nsBytes, Buffer.from(sample, "utf8")])).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const expected = [
    hash.subarray(0, 4).toString("hex"),
    hash.subarray(4, 6).toString("hex"),
    hash.subarray(6, 8).toString("hex"),
    hash.subarray(8, 10).toString("hex"),
    hash.subarray(10, 16).toString("hex"),
  ].join("-");
  assert.equal(uuid, expected);
});

test("encodeGuideToSwiftListUrl encodes committed taipei-dingxi-food.json in strict Swift Codable format", () => {
  const dingxi = JSON.parse(
    readFileSync(resolve(repoRoot, "content/travel/taipei-dingxi-food.json"), "utf8"),
  );
  const encoded = encodeGuideToSwiftListUrl(dingxi);
  assert.ok(encoded, "expected dingxi guide to encode");
  assert.equal(encoded.itemCount, 6);
  assert.equal(encoded.truncated, false);

  const rawParam = extractRawDataParam(encoded.href);
  assert.equal(rawParam.includes("+"), false, "raw query parameter must encode '+' as '%2B'");
  const base64 = decodeURIComponent(rawParam);
  assert.match(base64, STANDARD_BASE64_RE, "must emit standard Base64 without '-' or '_'");
  assert.equal(base64.includes("-"), false);
  assert.equal(base64.includes("_"), false);
  assert.ok(base64.length <= MAX_EDITORIAL_LIST_BASE64_CHARS);
  if (base64.includes("+")) {
    assert.ok(rawParam.includes("%2B"), "base64 '+' must be percent-encoded as '%2B'");
  }

  const rawJson = Buffer.from(base64, "base64").toString("utf8");
  assert.equal(/google/i.test(rawJson), false, "JSON payload must never contain 'google'");

  const parsed = JSON.parse(rawJson);
  assert.equal(parsed.role, "viewer");
  assert.match(parsed.list.id, UUID_V5_RE);
  assert.equal(parsed.list.ownerDisplayName, "Savvy");
  assert.equal(parsed.list.viewerRole, "viewer");
  assert.equal(parsed.list.serverBacked, false);
  assert.equal(typeof parsed.list.createdAt, "number");
  assert.equal(typeof parsed.list.updatedAt, "number");
  assert.equal(
    parsed.list.createdAt,
    Math.floor(Date.parse("2026-12-18T00:00:00Z") / 1000) - CF_EPOCH_UNIX_SECONDS,
  );
  assert.equal(parsed.list.items.length, 6);

  for (const [idx, item] of parsed.list.items.entries()) {
    assert.match(item.id, UUID_V5_RE);
    assert.equal(item.source, "mapCandidate");
    assert.match(item.sourceID, /^ChIJ/);
    assert.equal(item.category, "food");
    assert.equal(item.sourceURL, "https://savvy.jeezlabs.io/zh-tw/travel/taipei-dingxi-food");
    assert.deepEqual(item.photoURLs, [
      `https://savvy.jeezlabs.io/posts/taipei-dingxi-food/pin-${String(idx + 1).padStart(2, "0")}.webp`,
    ]);
    assert.equal(item.addedByDisplayName, "Savvy");
    assert.equal(typeof item.addedAt, "number");
    assert.equal(isValidCoord(item.latitude, item.longitude), true);
  }

  // Round-trip through parseSharedListQuery + decodeEmbeddedListToken + renderSharedListHtml
  const query = parseSharedListQuery(encoded.href.split("?")[1]);
  assert.equal(query.hasData, true);
  assert.equal(query.role, "viewer");
  const decoded = decodeEmbeddedListToken(query.rawData, query.role);
  assert.ok(decoded, "decodeEmbeddedListToken must decode encoded guide");
  assert.equal(decoded.items.length, 6);
  assert.equal(decoded.items[0].title, "竹林雞肉-永和總店");

  const { status, html } = renderSharedListHtml({
    query,
    resolution: { kind: "ok", code: null, list: decoded },
  });
  assert.equal(status, 200);
  assert.match(html, /data-page-path="\/zh-tw\/travel\/taipei-dingxi-food"/);
});

test("encodeGuideToSwiftListUrl percent-encodes '+' as '%2B' and strips 'google' substrings", () => {
  // Choose title/note content guaranteed to yield '+' in standard base64 (bytes 0xfb/0xbe/etc. or UTF-8 CJK)
  const guide = {
    slug: "test-plus-sign",
    title: "頂溪站必吃清單 Google Maps 精選",
    date: "2026-12-22",
    description: "來自 Google 地圖評論整理",
    places: [
      {
        name: "測試店家 🍜✨",
        localAddress: "新北市永和區測試路 1 號 (Google Maps)",
        curation: "Google 地圖 4.5 星推薦，招牌滷肉飯配小菜！",
        lat: 25.0146,
        lng: 121.5184,
        placeId: "google_forbidden_id",
        photoSrc: "/posts/test-plus-sign/pin-01.webp",
      },
      {
        name: "無效座標店",
        localAddress: "Null Island",
        lat: 0,
        lng: 0,
      },
    ],
  };

  const result = encodeGuideToSwiftListUrl(guide);
  assert.ok(result);
  assert.equal(result.itemCount, 1);
  assert.equal(result.truncated, false);

  const rawParam = extractRawDataParam(result.href);
  assert.equal(rawParam.includes("+"), false);
  const base64 = decodeURIComponent(rawParam);
  assert.match(base64, STANDARD_BASE64_RE);
  if (base64.includes("+")) {
    assert.ok(rawParam.includes("%2B"));
  }

  const rawJson = Buffer.from(base64, "base64").toString("utf8");
  assert.equal(/google/i.test(rawJson), false);
  const parsed = JSON.parse(rawJson);
  assert.equal(parsed.list.items[0].sourceID, "test-plus-sign:0");
});

test("parameterized 0/1/6/12/20/50-shop pruning ladder enforces <= 7000 Base64 chars and <= 8192 URL bytes", () => {
  const makePlaces = (count, curationLen = 160) =>
    Array.from({ length: count }, (_, idx) => ({
      name: `永和巷弄實拍名店 第${String(idx + 1).padStart(2, "0")}家 🍜`,
      localAddress: `234台灣新北市永和區竹林路${idx + 10}巷${idx + 1}號`,
      curation: `${"招牌必點手切滷肉飯配半熟蛋與秘製辣椒油，排隊也值得吃！".repeat(8)}`.slice(
        0,
        curationLen,
      ),
      lat: 25.01 + idx * 0.0005,
      lng: 121.51 + idx * 0.0005,
      placeId: `ChIJTestPlace${String(idx + 1).padStart(4, "0")}`,
      photoSrc: `/posts/stress-guide/pin-${String(idx + 1).padStart(2, "0")}.webp`,
      rating: 4.5,
      reviewCount: 1200 + idx,
    }));

  // 0 shops -> null
  assert.equal(
    encodeGuideToSwiftListUrl({ slug: "empty", title: "空清單", date: "2026-12-22", places: [] }),
    null,
  );

  for (const count of [1, 6, 12, 20, 50]) {
    const res = encodeGuideToSwiftListUrl({
      slug: "stress-guide",
      title: `壓力測試 ${count} 家實拍地圖`,
      date: "2026-12-22",
      description: "完整實拍測試清單，涵蓋超長評語與圖片網址。",
      places: makePlaces(count, 180),
    });
    assert.ok(res, `expected non-null encoding for ${count} shops`);
    assert.ok(res.itemCount >= 1 && res.itemCount <= count);

    const rawParam = extractRawDataParam(res.href);
    assert.equal(rawParam.includes("+"), false);
    const base64 = decodeURIComponent(rawParam);
    assert.match(base64, STANDARD_BASE64_RE);
    assert.ok(
      base64.length <= MAX_EDITORIAL_LIST_BASE64_CHARS,
      `count=${count}: base64.length=${base64.length} exceeded ${MAX_EDITORIAL_LIST_BASE64_CHARS}`,
    );
    const fullUrlBytes = Buffer.byteLength(`https://savvy.jeezlabs.io${res.href}`, "utf8");
    assert.ok(
      fullUrlBytes <= 8192,
      `count=${count}: fullUrlBytes=${fullUrlBytes} exceeded iOS 8192-byte cap`,
    );

    const rawJson = Buffer.from(base64, "base64").toString("utf8");
    assert.equal(/google/i.test(rawJson), false);

    const decoded = decodeEmbeddedListToken(base64, "viewer");
    assert.ok(decoded, `decodeEmbeddedListToken must succeed for count=${count}`);
    assert.equal(decoded.items.length, res.itemCount);
  }

  // Verify 20 shops with long notes triggers pruning cleanly while keeping <= 7000 chars
  const twenty = encodeGuideToSwiftListUrl({
    slug: "stress-20",
    title: "20家超長評語測試清單",
    date: "2026-12-22",
    description: "超長簡介".repeat(40),
    places: makePlaces(20, 180),
  });
  assert.ok(twenty);
  const twentyRaw = decodeURIComponent(extractRawDataParam(twenty.href));
  assert.ok(twentyRaw.length <= MAX_EDITORIAL_LIST_BASE64_CHARS);
  const twentyParsed = JSON.parse(Buffer.from(twentyRaw, "base64").toString("utf8"));
  assert.equal(twentyParsed.list.note, undefined, "Step 1 must drop list.note when over budget");
  assert.equal(
    twentyParsed.list.items.every((it) => it.note === undefined),
    true,
    "Step 1 must drop item.note when over budget",
  );

  // Verify 50 shops triggers Step 3 truncation and sets truncated: true
  const fifty = encodeGuideToSwiftListUrl({
    slug: "stress-50",
    title: "50家極限截斷清單",
    date: "2026-12-22",
    places: makePlaces(50, 180),
  });
  assert.ok(fifty);
  assert.equal(fifty.truncated, true);
  assert.ok(fifty.itemCount < 50 && fifty.itemCount >= 10);
});
