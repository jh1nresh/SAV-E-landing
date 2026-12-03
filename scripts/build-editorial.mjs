import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { validatePostImages } from "../lib/post-images.mjs";

function validateSections(sections, name) {
  if (!sections?.length) throw new Error("Incomplete guide: " + name);
  for (const section of sections) {
    if (!section.heading || !section.paragraphs?.length) throw new Error("Empty section: " + name);
    for (const paragraph of section.paragraphs) {
      if (!paragraph.text || paragraph.links?.some(link => !link.label || new URL(link.href).protocol !== "https:")) {
        throw new Error("Invalid guide paragraph or link: " + name);
      }
    }
    if (section.table?.rows.some(row => row.length !== section.table.columns.length)) {
      throw new Error("Uneven table: " + name);
    }
  }
}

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
      validateSections(entry.sections, name);
      validatePlaces(entry.places, name);
      validatePostImages(entry);
      if (entry.en) {
        if (!entry.en.title || !entry.en.region || !entry.en.city || !entry.en.description) {
          throw new Error("Incomplete English guide translation: " + name);
        }
        validateSections(entry.en.sections, name + " (en)");
      }
    }
    return entry;
  });
}

const library = {
  travel: records("travel", "slug", /^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  threads: records("threads", "code", /^[A-Za-z0-9_-]+$/),
};
const out = "lib/editorial.public.json";
const json = JSON.stringify(library) + "\n";
if (!existsSync(out) || readFileSync(out, "utf8") !== json) writeFileSync(out, json);
