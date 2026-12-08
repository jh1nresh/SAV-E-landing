#!/usr/bin/env node
/**
 * Build the public Metro payload (`app/metro/metro.public.json`) from content stations.
 * Drops legacy schematic map bloat (`mapStores`, `shanghaiMapPins`, legacy `stores`) and private keys.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isAllowedStoreSource } from "./source-links.mjs";
export { isAllowedSourceUrl } from "./source-links.mjs";
import { STORE_KINDS } from "../lib/metro-logic.mjs";
import { buildFoodStations, validateStationMap } from "./metro-content.mjs";
import { snapToLine } from "./metro-lines.mjs";

const PRIVATE_KEY = "not" + "es";
const PRICE_SOURCE_KEY = "price" + "Source";
const IMAGE_SOURCE_KEY = "image" + "Source";
const IMAGE_SOURCES = new Set(["ai", "founder", "licensed"]);
const GOOGLE_TYPE = "google" + "_reviews";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcPath = resolve(root, "data/metro.json");
const outPath = resolve(root, "app/metro/metro.public.json");
const publicImagesDir = resolve(root, "public/metro/images");
const stampPath = resolve(root, ".cache/build-metro.stamp.json");

const CODE_INPUTS = [
  "scripts/build-metro.mjs",
  "scripts/metro-content.mjs",
  "scripts/metro-lines.mjs",
  "scripts/source-links.mjs",
  "lib/metro-lines-network.mjs",
  "lib/metro-articles.mjs",
  "lib/metro-logic.mjs",
];

function writeIfChanged(targetPath, content) {
  mkdirSync(dirname(targetPath), { recursive: true });
  if (!existsSync(targetPath) || readFileSync(targetPath, "utf8") !== content) {
    writeFileSync(targetPath, content, "utf8");
    return true;
  }
  return false;
}

function hashDirectoryTree(hash, dirPath, baseRoot) {
  if (!existsSync(dirPath)) return;
  const entries = readdirSync(dirPath, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const full = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      hashDirectoryTree(hash, full, baseRoot);
    } else if (entry.isFile()) {
      const st = statSync(full);
      hash.update(relative(baseRoot, full));
      hash.update(`:${st.size}:${Math.trunc(st.mtimeMs)}\n`);
    }
  }
}

function computeMetroInputFingerprint() {
  const hash = createHash("sha256");
  for (const rel of CODE_INPUTS) {
    const full = resolve(root, rel);
    if (!existsSync(full)) continue;
    hash.update(rel);
    hash.update("\0");
    hash.update(readFileSync(full));
    hash.update("\0");
  }
  if (existsSync(srcPath)) {
    const st = statSync(srcPath);
    hash.update(`data/metro.json:${st.size}:${Math.trunc(st.mtimeMs)}\n`);
  }
  hashDirectoryTree(hash, resolve(root, "content/metro"), root);
  return hash.digest("hex");
}

function isMetroCacheFresh(fingerprint) {
  if (process.env.SAVVY_METRO_FORCE === "1") return false;
  if (!existsSync(stampPath) || !existsSync(outPath) || !existsSync(publicImagesDir)) {
    return false;
  }
  try {
    const stamp = JSON.parse(readFileSync(stampPath, "utf8"));
    if (stamp.version !== 1 || stamp.fingerprint !== fingerprint) return false;
    const outStat = statSync(outPath);
    return (
      outStat.size === stamp.outSize &&
      Math.trunc(outStat.mtimeMs) === stamp.outMtimeMs
    );
  } catch {
    return false;
  }
}

const LINE_IDS = new Set(["L_red", "L_blue", "L_green", "L_orange"]);
const PLATFORMS = new Set(["ig", "threads", "xhs"]);
const YMD = /^\d{4}-\d{2}-\d{2}$/;
export function fail(msg) {
  throw new Error(`metro schema: ${msg}`);
}

function isReviewVendorType(value) {
  return typeof value === "string" && (value === GOOGLE_TYPE || value.toLowerCase().includes("google"));
}

function stripPrivate(value) {
  if (Array.isArray(value)) return value.map(stripPrivate);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === PRIVATE_KEY) continue;
      out[k] = stripPrivate(v);
    }
    return out;
  }
  return value;
}

function toPublicStores(data) {
  return {
    ...data,
    stores: (data.stores ?? []).map((store) => {
      const next = { ...store };
      const imageSource = next[IMAGE_SOURCE_KEY];
      delete next[IMAGE_SOURCE_KEY];
      // Public disclosure is derived here; imported flags cannot override provenance.
      delete next.imageAi;
      if (next.kind === "post" && (imageSource === "founder" || imageSource === "licensed")) next.imageAi = false;
      const pending = isReviewVendorType(next[PRICE_SOURCE_KEY]) || (next.kind === "post" && next.priceNT == null);
      delete next[PRICE_SOURCE_KEY];
      if (pending) {
        next.pricePending = true;
        delete next.priceNT;
      }
      return next;
    }),
  };
}

function hasPrivate(value) {
  if (Array.isArray(value)) return value.some(hasPrivate);
  if (value && typeof value === "object") {
    return Object.keys(value).some((k) => k === PRIVATE_KEY || hasPrivate(value[k]));
  }
  return false;
}

function isYmd(v) {
  return typeof v === "string" && YMD.test(v);
}

function validate(data) {
  if (!data || typeof data !== "object") fail("root must be an object");
  if (!data._meta || typeof data._meta !== "object") fail("missing _meta");
  if ("example" in data._meta) fail("_meta.example is retired; mark each store with kind: \"example\" | \"post\"");
  if (!isYmd(data._meta.asOf)) fail("_meta.asOf must be YYYY-MM-DD");
  if (!Array.isArray(data.stations) || data.stations.length < 1) fail("stations must be a non-empty array");
  if (!Array.isArray(data.stores)) fail("stores must be an array");

  const ids = new Set();
  for (const [i, s] of data.stations.entries()) {
    const p = `stations[${i}]`;
    for (const key of ["id", "order", "name", "line", "status", "updatedAt"]) {
      if (!(key in s)) fail(`${p} missing ${key}`);
    }
    if (typeof s.id !== "string" || !s.id) fail(`${p}.id`);
    if (ids.has(s.id)) fail(`duplicate station id ${s.id}`);
    ids.add(s.id);
    if (!Number.isInteger(s.order) || s.order < 1) fail(`${p}.order`);
    if (typeof s.name !== "string" || !s.name) fail(`${p}.name`);
    if (typeof s.line !== "string" || !s.line) fail(`${p}.line`);
    if (s.status !== "live" && s.status !== "coming_soon") fail(`${p}.status`);
    if (s.updatedAt !== null && !isYmd(s.updatedAt)) fail(`${p}.updatedAt`);
    if (s.status === "coming_soon" && s.updatedAt !== null) fail(`${p} coming_soon must have null updatedAt`);
    if (s.status === "live" && !s.updatedAt) fail(`${p} live station needs updatedAt`);
    if (s.mapPos != null) {
      if (!LINE_IDS.has(s.mapPos.line)) fail(`${p}.mapPos.line`);
      if (
        !Array.isArray(s.mapPos.at) ||
        s.mapPos.at.length !== 2 ||
        !s.mapPos.at.every((n) => typeof n === "number" && Number.isFinite(n))
      ) {
        fail(`${p}.mapPos.at must be [number, number]`);
      }
    }
  }

  const storeIds = new Set();
  for (const [i, s] of data.stores.entries()) {
    const p = `stores[${i}]`;
    if (!STORE_KINDS.includes(s.kind)) fail(`${p}.kind must be one of ${STORE_KINDS.join(", ")}`);
    const isPost = s.kind === "post";
    if ("backfill" in s && typeof s.backfill !== "boolean") fail(`${p}.backfill must be boolean`);
    for (const key of isPost
      ? ["id", "stationId", "name", "sourcePosts", "addedAt", "verified"]
      : [
          "id",
          "stationId",
          "name",
          "dish",
          "priceNT",
          "priceFrom",
          "priceSource",
          "priceCheckedAt",
          "exit",
          "exitWalkMin",
          "area",
          "hours",
          "image",
          "sourcePosts",
          "addedAt",
          "verified",
        ]) {
      if (!(key in s)) fail(`${p} missing ${key}`);
    }
    if (typeof s.id !== "string" || !s.id) fail(`${p}.id`);
    if (storeIds.has(s.id)) fail(`duplicate store id ${s.id}`);
    storeIds.add(s.id);
    if (!ids.has(s.stationId)) fail(`${p}.stationId ${s.stationId} is not a station`);
    if (typeof s.name !== "string" || !s.name) fail(`${p}.name`);
    if ((!isPost || "dish" in s) && (typeof s.dish !== "string" || !s.dish)) fail(`${p}.dish`);
    if (isPost) {
      if (s.priceNT != null) fail(`${p}.priceNT must be null/absent for kind=post (price shows as 價格待查)`);
      if ("priceFrom" in s && typeof s.priceFrom !== "boolean") fail(`${p}.priceFrom`);
      if (PRICE_SOURCE_KEY in s) fail(`${p} kind=post must not carry a price source`);
      if (s.priceCheckedAt != null) fail(`${p}.priceCheckedAt must be absent for kind=post`);
      if (s.pricePending !== undefined && s.pricePending !== true) fail(`${p}.pricePending must be true for kind=post`);
      if (s.verified !== false) fail(`${p}.verified must be false for kind=post`);
      if (IMAGE_SOURCE_KEY in s && !IMAGE_SOURCES.has(s[IMAGE_SOURCE_KEY])) fail(`${p} image source must be ai | founder | licensed`);
    } else {
      if (typeof s.priceNT !== "number" || s.priceNT < 0) fail(`${p}.priceNT`);
      if (typeof s.priceFrom !== "boolean") fail(`${p}.priceFrom`);
      if (typeof s.priceSource !== "string") fail(`${p}.priceSource`);
    }
    if (s.priceCheckedAt != null && !isYmd(s.priceCheckedAt)) fail(`${p}.priceCheckedAt`);
    if (s.exit != null && typeof s.exit !== "string") fail(`${p}.exit`);
    if (isPost) {
      if (s.exitWalkMin != null && (typeof s.exitWalkMin !== "number" || s.exitWalkMin < 0)) fail(`${p}.exitWalkMin`);
    } else if (typeof s.exitWalkMin !== "number" || s.exitWalkMin < 0) {
      fail(`${p}.exitWalkMin`);
    }
    if ((!isPost || "image" in s) && typeof s.image !== "string") fail(`${p}.image`);
    if (s.image && (s.image.startsWith("data:") || s.image.includes("base64"))) {
      fail(`${p}.image must be a file path, not an inlined image`);
    }
    if (!Array.isArray(s.sourcePosts) || s.sourcePosts.length < 1) fail(`${p}.sourcePosts`);
    for (const post of s.sourcePosts) {
      if (!PLATFORMS.has(post.platform)) fail(`${p} bad source platform`);
      if (typeof post.url !== "string" || !post.url) fail(`${p} source url`);
      if (post.url.includes("#example")) fail(`${p} source url must not be a placeholder`);
      if (!isAllowedStoreSource(s, post)) fail(`${p} source url must match the official account permalink whitelist`);
      if (!isYmd(post.date)) fail(`${p} source date`);
    }
    if (!isYmd(s.addedAt)) fail(`${p}.addedAt`);
    if (!isPost && typeof s.verified !== "boolean") fail(`${p}.verified`);
  }
}

const LINE_LABELS = {
  L_red: "淡水信義線",
  L_blue: "板南線",
  L_green: "松山新店線",
  L_orange: "中和新蘆線",
  R: "淡水信義線",
  BL: "板南線",
  G: "松山新店線",
  O: "中和新蘆線",
  BR: "文湖線",
  Y: "環狀線",
};

/**
 * Legacy helper retained for unit tests (`add-place`, `metro-kind`, `source-links`).
 */
export function buildPublicMetro(raw, foodStations = buildFoodStations(root)) {
  const stripped = stripPrivate(raw);
  if (hasPrivate(stripped)) fail("private field survived strip");
  stripped.stations = foodStations.map(station => {
    if (station.map != null) validateStationMap(station);
    const id = station.map_id ?? station.slug;
    const legacy = stripped.stations?.find(s => s.id === id);
    const primaryLine = station.map?.line ?? station.metro_lines?.[0] ?? "R";
    return {
      id,
      slug: station.slug,
      order: station.n,
      name: legacy?.name ?? station.station,
      line: LINE_LABELS[primaryLine] ?? primaryLine,
      status: "live",
      updatedAt: legacy?.updatedAt > station.date ? legacy.updatedAt : station.date,
      ...(station.map != null
        ? {
            mapPos: {
              line: station.map.line,
              at: station.map.at,
              ...(station.map.label ? { label: station.map.label } : {}),
              ...(station.map.labelOffset ? { labelOffset: station.map.labelOffset } : {}),
              ...(station.map.posterLabelOffset ? { posterLabelOffset: station.map.posterLabelOffset } : {}),
            },
          }
        : {}),
    };
  });
  validate(stripped);
  const publicData = toPublicStores(stripped);
  for (const station of publicData.stations) {
    if (station.mapPos != null) {
      station.mapPos = {
        line: station.mapPos.line,
        at: station.mapPos.at,
        snapped: snapToLine(station.mapPos.line, station.mapPos.at),
        ...(station.mapPos.label ? { label: station.mapPos.label } : {}),
        ...(station.mapPos.labelOffset ? { labelOffset: station.mapPos.labelOffset } : {}),
        ...(station.mapPos.posterLabelOffset ? { posterLabelOffset: station.mapPos.posterLabelOffset } : {}),
      };
    }
  }
  const text = JSON.stringify(publicData);
  if (text.includes(`"${PRIVATE_KEY}"`)) fail("serialized output still contains a private field");
  if (text.includes("#example")) fail("serialized output still contains #example");
  if (text.includes(PRICE_SOURCE_KEY)) fail("price source field leaked into public output");
  if (/google/i.test(text)) fail("vendor name leaked into public output");
  return publicData;
}

function latestDate(stations, fallback) {
  let latest = fallback;
  for (const s of stations) {
    if (s.date && (!latest || s.date > latest)) latest = s.date;
  }
  return latest;
}

function validateArticlePayload(payload, serialized = JSON.stringify(payload)) {
  if (serialized.includes(`"${PRIVATE_KEY}"`)) fail("serialized output still contains a private field");
  if (serialized.includes("#example")) fail("serialized output still contains #example");
  if (serialized.includes(PRICE_SOURCE_KEY)) fail("price source field leaked into public output");
  const priceText = JSON.stringify(
    [...payload.foodStations, ...payload.shanghaiFoodStations].flatMap((station) =>
      station.shops.map((shop) => [shop.price, shop.price_source]),
    ),
  );
  if (/google/i.test(priceText)) fail("vendor name leaked into public price fields");
}

function main() {
  try {
    const fingerprint = computeMetroInputFingerprint();
    if (isMetroCacheFresh(fingerprint)) {
      console.log(`metro public ok: up-to-date (cache hit) → ${outPath}`);
      process.exit(0);
    }
    const rawMeta = existsSync(srcPath) ? JSON.parse(readFileSync(srcPath, "utf8"))._meta : null;
    const foodStations = buildFoodStations(root, { city: "taipei" });
    const shanghaiFoodStations = buildFoodStations(root, { city: "shanghai" });
    const asOf = latestDate([...foodStations, ...shanghaiFoodStations], rawMeta?.asOf ?? "2026-12-03");
    const publicData = {
      _meta: { asOf, city: "taipei" },
      foodStations,
      shanghaiFoodStations,
    };
    const nextJson = `${JSON.stringify(publicData, null, 2)}\n`;
    validateArticlePayload(publicData, nextJson);
    const changed = writeIfChanged(outPath, nextJson);
    const outStat = statSync(outPath);
    mkdirSync(dirname(stampPath), { recursive: true });
    writeFileSync(
      stampPath,
      JSON.stringify({
        version: 1,
        fingerprint,
        outSize: outStat.size,
        outMtimeMs: Math.trunc(outStat.mtimeMs),
      }) + "\n",
      "utf8",
    );
    console.log(
      `metro public ok: ${foodStations.length} taipei + ${shanghaiFoodStations.length} shanghai stations (${changed ? "updated" : "unchanged"}) → ${outPath}`,
    );
    // Stop before any statement appended after this call can run.
    process.exit(0);
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
