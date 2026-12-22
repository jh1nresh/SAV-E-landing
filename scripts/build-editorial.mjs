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
import { validatePostImages } from "../lib/post-images.mjs";

const scriptFile = fileURLToPath(import.meta.url);
const scriptRoot = resolve(dirname(scriptFile), "..");
const cwd = process.cwd();
const out = "lib/editorial.public.json";
const stampPath = join(cwd, ".cache", "build-editorial.stamp.json");

function hashDir(hash, dirPath) {
  if (!existsSync(dirPath)) return;
  const entries = readdirSync(dirPath, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const full = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      hashDir(hash, full);
    } else if (entry.isFile()) {
      const st = statSync(full);
      hash.update(relative(cwd, full));
      hash.update(`:${st.size}:${Math.trunc(st.mtimeMs)}\n`);
    }
  }
}

function computeEditorialFingerprint() {
  const hash = createHash("sha256");
  for (const codeFile of [scriptFile, join(scriptRoot, "lib", "post-images.mjs")]) {
    if (!existsSync(codeFile)) continue;
    hash.update(codeFile);
    hash.update("\0");
    hash.update(readFileSync(codeFile));
    hash.update("\0");
  }
  hashDir(hash, join(cwd, "content", "travel"));
  hashDir(hash, join(cwd, "content", "threads"));
  hashDir(hash, join(cwd, "public", "posts"));
  return hash.digest("hex");
}

function isEditorialCacheFresh(fingerprint) {
  if (process.env.SAVVY_EDITORIAL_FORCE === "1") return false;
  if (!existsSync(stampPath) || !existsSync(out)) return false;
  try {
    const stamp = JSON.parse(readFileSync(stampPath, "utf8"));
    if (stamp.version !== 1 || stamp.fingerprint !== fingerprint) return false;
    const outStat = statSync(out);
    return (
      outStat.size === stamp.outSize &&
      Math.trunc(outStat.mtimeMs) === stamp.outMtimeMs
    );
  } catch {
    return false;
  }
}

function writeIfChanged(targetPath, content) {
  mkdirSync(dirname(targetPath), { recursive: true });
  if (!existsSync(targetPath) || readFileSync(targetPath, "utf8") !== content) {
    writeFileSync(targetPath, content);
    return true;
  }
  return false;
}

const SELF_GUIDE_HOSTS = new Set(["savvy.jeezlabs.io", "www.savvy.jeezlabs.io"]);

function isSelfGuideLink(parsedUrl, slug) {
  const targetSlug = typeof slug === "string" ? slug.trim().toLowerCase() : "";
  if (!targetSlug || !SELF_GUIDE_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
    return false;
  }
  const segments = parsedUrl.pathname
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter(Boolean);
  if (segments.length !== 2 && segments.length !== 3) {
    return false;
  }
  const rawSlug = segments[segments.length - 1].replace(/\.md$/i, "");
  return segments[segments.length - 2] === "travel" && rawSlug === targetSlug;
}

function validateSections(sections, name, slug = "") {
  if (!sections?.length) throw new Error("Incomplete guide: " + name);
  for (const section of sections) {
    if (!section.heading || !section.paragraphs?.length) throw new Error("Empty section: " + name);
    for (const paragraph of section.paragraphs) {
      if (!paragraph.text) {
        throw new Error("Invalid guide paragraph or link: " + name);
      }
      for (const link of paragraph.links ?? []) {
        const parsed = new URL(link.href);
        if (!link.label || parsed.protocol !== "https:") {
          throw new Error("Invalid guide paragraph or link: " + name);
        }
        if (isSelfGuideLink(parsed, slug)) {
          throw new Error("Circular self-link in guide: " + name + " -> " + link.href);
        }
      }
    }
    if (section.table?.rows.some(row => row.length !== section.table.columns.length)) {
      throw new Error("Uneven table: " + name);
    }
  }
}

const THREADS_POST_URL_RE = /^https:\/\/www\.threads\.com\/@savvysave_\/post\/[A-Za-z0-9_-]+$/;

function loadValidStationSlugs() {
  const localMetroDir = join(cwd, "content", "metro");
  const metroDir = existsSync(localMetroDir)
    ? localMetroDir
    : join(scriptRoot, "content", "metro");
  const slugs = new Set();
  if (!existsSync(metroDir)) return slugs;

  const basePath = join(metroDir, "stations.json");
  if (existsSync(basePath)) {
    const base = JSON.parse(readFileSync(basePath, "utf8"));
    if (Array.isArray(base)) {
      for (const st of base) {
        if (typeof st?.slug === "string" && st.slug.trim()) slugs.add(st.slug.trim());
      }
    }
  }

  const stationsRoot = join(metroDir, "stations");
  for (const city of ["taipei", "shanghai"]) {
    const cityDir = join(stationsRoot, city);
    if (!existsSync(cityDir)) continue;
    for (const file of readdirSync(cityDir)) {
      if (!file.endsWith(".json")) continue;
      const st = JSON.parse(readFileSync(join(cityDir, file), "utf8"));
      if (typeof st?.slug === "string" && st.slug.trim()) slugs.add(st.slug.trim());
    }
  }

  const dailyRoot = join(metroDir, "daily");
  if (existsSync(dailyRoot)) {
    const walkDaily = dir => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          walkDaily(full);
        } else if (entry.name === "web.json") {
          const st = JSON.parse(readFileSync(full, "utf8"));
          if (typeof st?.slug === "string" && st.slug.trim()) slugs.add(st.slug.trim());
        }
      }
    };
    walkDaily(dailyRoot);
  }

  return slugs;
}

const validStationSlugs = loadValidStationSlugs();

function validatePlaces(places, name) {
  if (!places) return;
  if (!Array.isArray(places) || places.length === 0) throw new Error("Invalid places array: " + name);
  for (const place of places) {
    const required = [
      place.name,
      place.nameEn,
      place.localName,
      place.localAddress,
      place.category,
      place.categoryEn,
      place.curation,
      place.curationEn,
      place.mapLabel,
      place.mapLabelEn,
    ];
    if (required.some(field => typeof field !== "string" || !field.trim())) {
      throw new Error("Missing bilingual place field in " + name);
    }
    if (new URL(place.mapHref).protocol !== "https:") {
      throw new Error("Invalid place mapHref in " + name);
    }
    if (place.ticketHref !== undefined) {
      if (
        typeof place.ticketHref !== "string" ||
        new URL(place.ticketHref).protocol !== "https:" ||
        typeof place.ticketLabel !== "string" ||
        !place.ticketLabel.trim() ||
        typeof place.ticketLabelEn !== "string" ||
        !place.ticketLabelEn.trim()
      ) {
        throw new Error("Invalid place ticket link in " + name);
      }
    }
    if (place.lat !== undefined || place.lng !== undefined) {
      if (
        typeof place.lat !== "number" ||
        typeof place.lng !== "number" ||
        !Number.isFinite(place.lat) ||
        !Number.isFinite(place.lng) ||
        Math.abs(place.lat) > 90 ||
        Math.abs(place.lng) > 180 ||
        (place.lat === 0 && place.lng === 0)
      ) {
        throw new Error("Invalid place lat/lng in " + name);
      }
    }
    if (place.placeId !== undefined) {
      if (
        typeof place.placeId !== "string" ||
        !place.placeId.trim() ||
        /google/i.test(place.placeId)
      ) {
        throw new Error("Invalid placeId in " + name);
      }
    }
    if (place.photoSrc !== undefined) {
      if (
        typeof place.photoSrc !== "string" ||
        !place.photoSrc.startsWith("/posts/") ||
        place.photoSrc.includes("..") ||
        !existsSync(join(cwd, "public", place.photoSrc))
      ) {
        throw new Error("Invalid or missing place photoSrc in " + name);
      }
    }
    if (place.rating !== undefined) {
      if (typeof place.rating !== "number" || !Number.isFinite(place.rating) || place.rating < 0 || place.rating > 5) {
        throw new Error("Invalid place rating in " + name);
      }
    }
    if (place.reviewCount !== undefined) {
      if (typeof place.reviewCount !== "number" || !Number.isInteger(place.reviewCount) || place.reviewCount < 0) {
        throw new Error("Invalid place reviewCount in " + name);
      }
    }
    if (place.hours !== undefined) {
      if (!Array.isArray(place.hours) || place.hours.some(h => typeof h !== "string" || !h.trim())) {
        throw new Error("Invalid place hours in " + name);
      }
    }
    if (place.formattedAddress !== undefined) {
      if (typeof place.formattedAddress !== "string" || !place.formattedAddress.trim()) {
        throw new Error("Invalid place formattedAddress in " + name);
      }
    }
  }
}

// Bundle editorial records at build time so Pages and the Markdown proxy use
// the same public inventory, including on deployments without a source tree.
function records(folder, key, pattern) {
  const dir = join("content", folder);
  if (!existsSync(dir)) return [];
  const slugs = new Set();
  return readdirSync(dir).filter(name => name.endsWith(".json")).sort().map(name => {
    const entry = JSON.parse(readFileSync(join(dir, name), "utf8"));
    if (!pattern.test(entry[key]) || name !== entry[key] + ".json") {
      throw new Error("Invalid editorial filename or identifier: " + name);
    }
    if (!entry.title || !entry.region || !entry.date || Number.isNaN(Date.parse(entry.date))) {
      throw new Error("Missing title, region or date in " + name);
    }
    if (folder === "threads") {
      if (typeof entry.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug) || slugs.has(entry.slug)) {
        throw new Error("Missing, invalid or duplicate post slug in " + name);
      }
      slugs.add(entry.slug);
      if (entry.url !== "https://www.threads.com/@savvysave_/post/" + entry.code || !entry.text?.trim()) {
        throw new Error("Missing original Threads source or text in " + name);
      }
      validatePostImages(entry);
    } else {
      if (!entry.city || !entry.description) throw new Error("Incomplete guide: " + name);
      if (entry.stationSlug !== undefined) {
        if (typeof entry.stationSlug !== "string" || !validStationSlugs.has(entry.stationSlug)) {
          throw new Error("Invalid stationSlug in " + name + ": " + String(entry.stationSlug));
        }
      }
      if (entry.threadsUrl !== undefined) {
        if (typeof entry.threadsUrl !== "string" || !THREADS_POST_URL_RE.test(entry.threadsUrl)) {
          throw new Error("Invalid threadsUrl in " + name);
        }
      }
      validateSections(entry.sections, name, entry.slug);
      validatePlaces(entry.places, name);
      validatePostImages(entry);
      if (entry.enOnly && !entry.en) {
        throw new Error("enOnly guide requires en translation: " + name);
      }
      for (const localeKey of ["en", "zhHans", "ja", "ko"]) {
        const translation = entry[localeKey];
        if (!translation) continue;
        if (!translation.title || !translation.region || !translation.city || !translation.description) {
          throw new Error(`Incomplete ${localeKey} guide translation: ` + name);
        }
        validateSections(translation.sections, `${name} (${localeKey})`, entry.slug);
      }
    }
    return entry;
  });
}

const fingerprint = computeEditorialFingerprint();
if (!isEditorialCacheFresh(fingerprint)) {
  const library = {
    travel: records("travel", "slug", /^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    threads: records("threads", "code", /^[A-Za-z0-9_-]+$/),
  };
  const json = JSON.stringify(library) + "\n";
  writeIfChanged(out, json);
  const outStat = statSync(out);
  mkdirSync(dirname(stampPath), { recursive: true });
  writeFileSync(
    stampPath,
    JSON.stringify({
      version: 1,
      fingerprint,
      outSize: outStat.size,
      outMtimeMs: Math.trunc(outStat.mtimeMs),
    }) + "\n",
  );
}
process.exit(0);
