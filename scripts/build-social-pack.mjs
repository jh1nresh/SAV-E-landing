#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeSocialPlacePack } from "../lib/social-places-filter.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "lib", "social-places.public.json");
const publicAssetPath = join(root, "public", "assets", "social-places.public.json");

const candidateSources = [
  process.env.SAVVY_SOCIAL_PACK_PATH,
  resolve(root, "../studio/colab/sample_social_place_pack.json"),
  resolve(root, "../savvy/studio/colab/sample_social_place_pack.json"),
].filter(Boolean);

const sourcePath = candidateSources.find((candidate) => existsSync(candidate));

function writeIfChanged(targetPath, content) {
  mkdirSync(dirname(targetPath), { recursive: true });
  if (!existsSync(targetPath) || readFileSync(targetPath, "utf8") !== content) {
    writeFileSync(targetPath, content);
  }
}

if (!sourcePath) {
  if (existsSync(outPath)) {
    const existing = JSON.parse(readFileSync(outPath, "utf8"));
    const clean = sanitizeSocialPlacePack(existing);
    const compactJson = JSON.stringify(clean) + "\n";
    writeIfChanged(outPath, compactJson);
    writeIfChanged(publicAssetPath, compactJson);
    console.log(
      `build-social-pack: kept bundled snapshot (${clean.summary.total_places} places, ${clean.summary.total_verified_links} verified links)`,
    );
    process.exit(0);
  }
  console.error("build-social-pack: no upstream pack or bundled snapshot found");
  process.exit(1);
}

const raw = JSON.parse(readFileSync(sourcePath, "utf8"));
const clean = sanitizeSocialPlacePack(raw);
const compactJson = JSON.stringify(clean) + "\n";

writeIfChanged(outPath, compactJson);
writeIfChanged(publicAssetPath, compactJson);

console.log(
  `build-social-pack: synced ${clean.summary.total_places} places, ${clean.summary.total_verified_links} verified links (quarantined blocked: ${clean.summary.total_quarantined_links}) -> lib/social-places.public.json`,
);
process.exit(0);
