#!/usr/bin/env node
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "lib", "social-places.public.json");
const summaryPath = join(root, "lib", "social-places-summary.public.json");
const publicAssetPath = join(root, "public", "assets", "social-places.public.json");
const shardsDir = join(root, "public", "assets", "explore");
const creatorCitiesPath = join(shardsDir, "creator-cities.json");
const RESERVED_SHARD_FILES = new Set(["creator-cities.json"]);
const stampPath = join(root, ".cache", "build-social-pack.stamp.json");

const SCRIPT_INPUTS = [
  join(root, "scripts", "build-social-pack.mjs"),
  join(root, "lib", "canonical-redirects.mjs"),
  join(root, "lib", "social-places-filter.mjs"),
  join(root, "lib", "place-transit.mjs"),
  join(root, "lib", "explore-cities.mjs"),
];

const explicitSource = process.env.SAVVY_SOCIAL_PACK_PATH || null;
const fallbackSamples = [
  resolve(root, "../studio/colab/sample_social_place_pack.json"),
  resolve(root, "../savvy/studio/colab/sample_social_place_pack.json"),
];

// Prefer an explicit SAVVY_SOCIAL_PACK_PATH override; otherwise use the committed
// repo snapshot so stale sibling sample packs never clobber local builds/tests.
const sourcePath =
  explicitSource && existsSync(explicitSource)
    ? explicitSource
    : existsSync(outPath)
      ? null
      : fallbackSamples.find((candidate) => existsSync(candidate)) ?? null;
const effectiveInputPath = sourcePath ?? (existsSync(outPath) ? outPath : null);

function writeIfChanged(targetPath, content) {
  mkdirSync(dirname(targetPath), { recursive: true });
  if (!existsSync(targetPath) || readFileSync(targetPath, "utf8") !== content) {
    writeFileSync(targetPath, content);
  }
}

function statSignature(filePath) {
  if (!existsSync(filePath)) return null;
  const st = statSync(filePath);
  return { size: st.size, mtimeMs: Math.trunc(st.mtimeMs) };
}

function computeCodeHash() {
  const hash = createHash("sha256");
  for (const file of SCRIPT_INPUTS) {
    hash.update(file);
    hash.update("\0");
    hash.update(readFileSync(file));
    hash.update("\0");
  }
  return hash.digest("hex");
}

function isCacheFresh(inputPath, codeHash) {
  if (process.env.SAVVY_SOCIAL_PACK_FORCE === "1") return false;
  if (!existsSync(stampPath)) return false;
  try {
    const stamp = JSON.parse(readFileSync(stampPath, "utf8"));
    if (stamp.version !== 2 || stamp.codeHash !== codeHash) return false;
    if (stamp.inputPath !== inputPath) return false;
    const curInput = statSignature(inputPath);
    if (
      !curInput ||
      curInput.size !== stamp.inputSig?.size ||
      curInput.mtimeMs !== stamp.inputSig?.mtimeMs
    ) {
      return false;
    }
    const curOut = statSignature(outPath);
    const curSummary = statSignature(summaryPath);
    const curPublic = statSignature(publicAssetPath);
    const curCreatorCities = statSignature(creatorCitiesPath);
    if (!curOut || !curSummary || !curPublic || !curCreatorCities) return false;
    if (
      curOut.size !== stamp.outSig?.size ||
      curSummary.size !== stamp.summarySig?.size ||
      curPublic.size !== stamp.publicSig?.size ||
      curCreatorCities.size !== stamp.creatorCitiesSig?.size
    ) {
      return false;
    }
    if (!existsSync(shardsDir) || !Array.isArray(stamp.cityIds) || stamp.cityIds.length === 0) {
      return false;
    }
    for (const cityId of stamp.cityIds) {
      if (!existsSync(join(shardsDir, `${cityId}.json`))) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function joinAndSortPlaces(pack) {
  const linksByPlace = new Map();
  for (const link of pack.social_links) {
    let bucket = linksByPlace.get(link.savvy_place_id);
    if (!bucket) {
      bucket = [];
      linksByPlace.set(link.savvy_place_id, bucket);
    }
    bucket.push(link);
  }
  const decorated = [];
  for (const place of pack.places) {
    const links = linksByPlace.get(place.savvy_place_id);
    if (!links || links.length === 0) continue;
    let hasExternal = 0;
    for (const l of links) {
      if (l.ownership !== "owned") {
        hasExternal = 1;
        break;
      }
    }
    decorated.push({
      place: { ...place, links },
      hasExternal,
      isRooftop: place.coord_precision === "rooftop" ? 1 : 0,
    });
  }
  decorated.sort((a, b) => {
    const byCreators =
      b.place.unbiased_consensus.creator_count -
      a.place.unbiased_consensus.creator_count;
    if (byCreators !== 0) return byCreators;
    const bySources =
      b.place.unbiased_consensus.source_count -
      a.place.unbiased_consensus.source_count;
    if (bySources !== 0) return bySources;
    if (b.hasExternal !== a.hasExternal) return b.hasExternal - a.hasExternal;
    if (b.isRooftop !== a.isRooftop) return b.isRooftop - a.isRooftop;
    const ua = a.place.updated_at;
    const ub = b.place.updated_at;
    return ua < ub ? 1 : ua > ub ? -1 : 0;
  });
  return decorated.map((d) => d.place);
}

function buildSlimShardPlace(place) {
  const uc = place.unbiased_consensus;
  const slimConsensus = {
    summary: uc.summary,
    ...(uc.summary_en ? { summary_en: uc.summary_en } : {}),
    highlights: uc.highlights,
    ...(uc.highlights_en?.length ? { highlights_en: uc.highlights_en } : {}),
    caveats: uc.caveats,
    ...(uc.caveats_en?.length ? { caveats_en: uc.caveats_en } : {}),
    ...(uc.must_order?.length ? { must_order: uc.must_order } : {}),
    anti_ad_badge: uc.anti_ad_badge,
    source_count: uc.source_count,
    creator_count: uc.creator_count,
  };

  const slimLinks = place.links.map((link) => ({
    link_id: link.link_id,
    canonical_url: link.canonical_url,
    platform: link.platform,
    creator_id: link.creator_id,
    creator_handle: link.creator_handle,
    ...(link.creator_display_name ? { creator_display_name: link.creator_display_name } : {}),
    ownership: link.ownership,
    trust_tier: link.trust_tier,
    evidence_quote: link.evidence_quote,
  }));

  return {
    savvy_place_id: place.savvy_place_id,
    canonical_name: place.canonical_name,
    localized_names: place.localized_names,
    category: place.category,
    city: place.city,
    district: place.district,
    address: place.address,
    nearest_transit: place.nearest_transit,
    region_jurisdiction: place.region_jurisdiction,
    canonical_wgs84: place.canonical_wgs84,
    coord_precision: place.coord_precision,
    ...(place.inbound_china_kit ? { inbound_china_kit: place.inbound_china_kit } : {}),
    ...(place.cover_image ? { cover_image: place.cover_image } : {}),
    ...(place.place_info ? { place_info: place.place_info } : {}),
    unbiased_consensus: slimConsensus,
    links: slimLinks,
  };
}

function buildSummaryPayload(clean, byCity, getCityRegistryEntry, getExploreCityLabel) {
  const cityFacets = [...byCity.entries()]
    .map(([id, list]) => {
      const entry = getCityRegistryEntry(id);
      const labels = entry
        ? { zh: entry.labelZh, en: entry.labelEn }
        : getExploreCityLabel(id);
      let mainlandCount = 0;
      for (const p of list) {
        if (p.region_jurisdiction === "CN_MAINLAND") mainlandCount += 1;
      }
      const isMainland =
        entry?.isMainland ?? (mainlandCount > 0 && mainlandCount >= list.length / 2);
      return {
        id,
        labelZh: labels.zh,
        labelEn: labels.en,
        count: list.length,
        isMainland,
        regionId: entry?.regionId ?? (isMainland ? "cn" : "tw"),
        countryCode: entry?.countryCode ?? (isMainland ? "CN" : "TW"),
      };
    })
    .sort((a, b) => {
      const prioA = getCityRegistryEntry(a.id)?.priority ?? Number.POSITIVE_INFINITY;
      const prioB = getCityRegistryEntry(b.id)?.priority ?? Number.POSITIVE_INFINITY;
      if (prioA !== prioB) return prioA - prioB;
      return b.count - a.count;
    });

  const creatorCounts = new Map();
  for (const link of clean.social_links) {
    creatorCounts.set(link.creator_handle, (creatorCounts.get(link.creator_handle) ?? 0) + 1);
  }
  const topCreators = clean.creators
    .filter((creator) => (creatorCounts.get(creator.creator_handle) ?? 0) > 0)
    .sort((a, b) => (creatorCounts.get(b.creator_handle) ?? 0) - (creatorCounts.get(a.creator_handle) ?? 0))
    .slice(0, 24);

  return {
    generated_at: clean.generated_at,
    summary: clean.summary,
    city_facets: cityFacets,
    top_creators: topCreators,
  };
}

if (!effectiveInputPath) {
  console.error("build-social-pack: no upstream pack or bundled snapshot found");
  process.exit(1);
}

const codeHash = computeCodeHash();
if (isCacheFresh(effectiveInputPath, codeHash)) {
  console.log("build-social-pack: up-to-date (cache hit)");
  process.exit(0);
}

const [
  { getCityRegistryEntry, getExploreCityLabel },
  { buildCreatorCitiesIndex, sanitizeSocialPlacePack },
] = await Promise.all([
  import("../lib/explore-cities.mjs"),
  import("../lib/social-places-filter.mjs"),
]);

const raw = JSON.parse(readFileSync(effectiveInputPath, "utf8"));
const clean = sanitizeSocialPlacePack(raw);
const compactJson = JSON.stringify(clean) + "\n";

writeIfChanged(outPath, compactJson);
writeIfChanged(publicAssetPath, compactJson);

const joined = joinAndSortPlaces(clean);
const byCity = new Map();
for (const place of joined) {
  let bucket = byCity.get(place.city);
  if (!bucket) {
    bucket = [];
    byCity.set(place.city, bucket);
  }
  bucket.push(place);
}

const summaryPayload = buildSummaryPayload(
  clean,
  byCity,
  getCityRegistryEntry,
  getExploreCityLabel,
);
writeIfChanged(summaryPath, JSON.stringify(summaryPayload) + "\n");

mkdirSync(shardsDir, { recursive: true });
const activeCityIds = new Set();
for (const facet of summaryPayload.city_facets) {
  const cityPlaces = byCity.get(facet.id) ?? [];
  const slimPlaces = cityPlaces.map(buildSlimShardPlace);
  const shardJson = JSON.stringify({
    city: facet.id,
    generated_at: clean.generated_at,
    places: slimPlaces,
  });
  writeIfChanged(join(shardsDir, `${facet.id}.json`), shardJson);
  activeCityIds.add(facet.id);
}

const creatorCitiesIndex = buildCreatorCitiesIndex(joined);
writeIfChanged(creatorCitiesPath, JSON.stringify(creatorCitiesIndex));

// Prune any stale city shard files no longer present in the pack.
for (const entry of readdirSync(shardsDir)) {
  if (!entry.endsWith(".json") || RESERVED_SHARD_FILES.has(entry)) continue;
  const slug = entry.slice(0, -".json".length);
  if (!activeCityIds.has(slug)) {
    rmSync(join(shardsDir, entry), { force: true });
  }
}

mkdirSync(dirname(stampPath), { recursive: true });
writeFileSync(
  stampPath,
  JSON.stringify({
    version: 2,
    codeHash,
    inputPath: effectiveInputPath,
    inputSig: statSignature(effectiveInputPath),
    outSig: statSignature(outPath),
    summarySig: statSignature(summaryPath),
    publicSig: statSignature(publicAssetPath),
    creatorCitiesSig: statSignature(creatorCitiesPath),
    cityIds: summaryPayload.city_facets.map((c) => c.id),
  }) + "\n",
);

const label = sourcePath ? "synced" : "kept bundled snapshot";
console.log(
  `build-social-pack: ${label} (${clean.summary.total_places} places, ${clean.summary.total_verified_links} verified links, ${activeCityIds.size} city shards + creator-cities + summary)`,
);
process.exit(0);
