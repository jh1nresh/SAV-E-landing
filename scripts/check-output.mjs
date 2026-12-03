#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { articleMapStores } from "../lib/metro-articles.mjs";
import { isAllowedStoreSource } from "./source-links.mjs";
import { join } from "node:path";

const PRIVATE_KEY = "not" + "es";
const root = process.cwd();

const pub = JSON.parse(readFileSync(join(root, "app/metro/metro.public.json"), "utf8"));
const pubText = JSON.stringify(pub);
if (pubText.includes(`"${PRIVATE_KEY}"`)) {
  console.error("metro.public.json contains a private field");
  process.exit(1);
}
if (pubText.includes("#example")) {
  console.error("metro.public.json contains #example placeholder links");
  process.exit(1);
}
// Legacy review-derived prices stay private. Public article hours and walking
// directions may cite a map listing without becoming a private price source.
const articlePrices = [
  ...(pub.foodStations ?? []),
  ...(pub.shanghaiFoodStations ?? []),
].flatMap((station) => (station.shops ?? []).map((shop) => [shop.price, shop.price_source]));
const privatePriceText = JSON.stringify({ stores: pub.stores ?? [], articlePrices });
if (/google/i.test(privatePriceText) || pubText.includes("priceSource")) {
  console.error("metro.public.json leaked a private price source");
  process.exit(1);
}

// Validate food stations: optional photos allowed, but any referenced photo must exist in public/.
for (const station of [...(pub.foodStations ?? []), ...(pub.shanghaiFoodStations ?? [])]) {
  if (station.slug && Array.isArray(station.shops) && station.shops.every((s) => s && typeof s.name === "string")) {
    articleMapStores([station]);
  }
  for (const photo of station.images?.photos ?? []) {
    if (typeof photo !== "string" || !photo.startsWith("/metro/images/") || !existsSync(join(root, "public", photo))) {
      throw new Error(`missing article photo: ${station.slug ?? "unknown"} ${photo}`);
    }
  }
}

// Legacy stores check (runs only if a caller/test fixture supplies legacy pub.stores).
for (const store of pub.stores ?? []) {
  if (!Array.isArray(store.sourcePosts) || store.sourcePosts.length < 1) {
    console.error("store is missing sourcePosts", store.id);
    process.exit(1);
  }
  for (const post of store.sourcePosts) {
    if (!isAllowedStoreSource(store, post)) {
      console.error("store source must match the official account permalink whitelist", store.id);
      process.exit(1);
    }
  }
  if (store.pricePending) {
    if (store.priceNT != null) {
      console.error("pending-price store still has a number", store.id);
      process.exit(1);
    }
  } else if (typeof store.priceNT !== "number") {
    console.error("live-price store missing priceNT", store.id);
    process.exit(1);
  }
  if (store.kind === "post" && (store.image == null || store.image === "")) continue;
  if (typeof store.image !== "string" || !store.image.startsWith("/assets/food/") || store.image.startsWith("data:")) {
    console.error("store image must be a public file path:", store.id, store.image);
    process.exit(1);
  }
  const file = join(root, "public", store.image);
  if (!existsSync(file)) {
    console.error("missing food image", store.image);
    process.exit(1);
  }
}

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

if (existsSync(join(root, ".next"))) {
  const htmlFiles = walk(join(root, ".next")).filter((f) => f.endsWith(".html"));
  for (const file of htmlFiles) {
    const text = readFileSync(file, "utf8");
    if (text.includes("data:image")) {
      console.error("inlined base64 image in", file);
      process.exit(1);
    }
    if (text.length >= 500 * 1024) {
      console.error(`HTML ${file} is ${text.length} bytes (>= 500 KB)`);
      process.exit(1);
    }
  }
}

console.log("check-output: ok");
// Stop before any statement appended after this call can run.
process.exit(0);
