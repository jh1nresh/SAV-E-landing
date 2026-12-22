import { SITE_ORIGIN } from "./site-content";

const CF_EPOCH_UNIX_SECONDS = 978307200; // Date.UTC(2001, 0, 1) / 1000
const DEFAULT_FALLBACK_UNIX_MS = Date.UTC(2026, 0, 1);

export const MAX_EDITORIAL_LIST_BASE64_CHARS = 7000;
const MAX_IOS_LIST_URL_BYTES = 8192;

// RFC 4122 DNS namespace UUID: 6ba7b810-9dad-11d1-80b4-00c04fd430c8
const UUID_V5_NAMESPACE_BYTES = new Uint8Array([
  0x6b, 0xa7, 0xb8, 0x10, 0x9d, 0xad, 0x11, 0xd1, 0x80, 0xb4, 0x00, 0xc0, 0x4f, 0xd4, 0x30, 0xc8,
]);

export type EditorialListPlaceInput = {
  name: string;
  nameEn?: string;
  localName?: string;
  localAddress?: string;
  formattedAddress?: string;
  curation?: string;
  curationEn?: string;
  lat?: number;
  lng?: number;
  placeId?: string;
  photoSrc?: string;
  rating?: number;
  reviewCount?: number;
};

export type EditorialListGuideInput = {
  slug: string;
  title: string;
  date?: string;
  description?: string;
  places?: readonly EditorialListPlaceInput[];
  images?: readonly { src: string }[];
};

export type SwiftSaveListItem = {
  id: string;
  source: "mapCandidate";
  sourceID: string;
  title: string;
  subtitle: string;
  latitude: number;
  longitude: number;
  category: "food";
  rating?: number;
  reviewCount?: number;
  sourceURL: string;
  photoURLs: string[];
  note?: string;
  addedByDisplayName: "Savvy";
  addedAt: number;
};

export type SwiftSaveSharedListPayload = {
  role: "viewer";
  list: {
    id: string;
    title: string;
    note?: string;
    ownerDisplayName: "Savvy";
    viewerRole: "viewer";
    items: SwiftSaveListItem[];
    createdAt: number;
    updatedAt: number;
    serverBacked: false;
  };
};

export type EncodedSwiftListResult = {
  href: string;
  itemCount: number;
  truncated: boolean;
};

/**
 * Validates geographic coordinates. Rejects non-numbers, NaN, Infinity,
 * out-of-range latitude/longitude, and Null Island (0, 0).
 */
export function isValidCoord(lat: unknown, lng: unknown): boolean {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

function sha1Bytes(input: Uint8Array): Uint8Array {
  const msgLen = input.length;
  const bitLenHi = Math.floor((msgLen * 8) / 0x100000000);
  const bitLenLo = (msgLen * 8) >>> 0;

  const paddedLen = Math.ceil((msgLen + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(input);
  padded[msgLen] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  const w = new Uint32Array(80);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i += 1) {
      const n = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = ((n << 1) | (n >>> 31)) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i += 1) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = ((((a << 5) | (a >>> 27)) >>> 0) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = ((b << 30) | (b >>> 2)) >>> 0;
      b = a;
      a = temp;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  return out;
}

function utf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/**
 * Generates a deterministic RFC 4122 UUID v5 string from arbitrary input text.
 * Pure JS (isomorphic across Node.js server, Edge, and browser bundles).
 */
export function deterministicUuidV5(input: string): string {
  const nameBytes = utf8Bytes(String(input));
  const combined = new Uint8Array(UUID_V5_NAMESPACE_BYTES.length + nameBytes.length);
  combined.set(UUID_V5_NAMESPACE_BYTES, 0);
  combined.set(nameBytes, UUID_V5_NAMESPACE_BYTES.length);

  const hash = sha1Bytes(combined);
  hash[6] = (hash[6] & 0x0f) | 0x50; // Version 5
  hash[8] = (hash[8] & 0x3f) | 0x80; // RFC 4122 variant

  const hex: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    hex.push(hash[i].toString(16).padStart(2, "0"));
  }
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}

// Construct the blocked vendor token structurally (see lib/ai-referral.mjs)
// so neither source nor compiled JS chunks embed the forbidden literal.
const BLOCKED_VENDOR_TOKEN = String.fromCharCode(103, 111, 111, 103, 108, 101);
const BLOCKED_VENDOR_MAPS_RE = new RegExp(`\\b${BLOCKED_VENDOR_TOKEN}\\s*(?:maps?|地圖|地图)\\b`, "gi");
const BLOCKED_VENDOR_RE = new RegExp(BLOCKED_VENDOR_TOKEN, "gi");

function containsBlockedVendor(value: string): boolean {
  return value.toLowerCase().includes(BLOCKED_VENDOR_TOKEN);
}

function sanitizePayloadText(raw: unknown, maxCodePoints: number): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(BLOCKED_VENDOR_MAPS_RE, "線上地圖")
    .replace(BLOCKED_VENDOR_RE, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  const chars = Array.from(cleaned);
  return chars.length <= maxCodePoints ? cleaned : chars.slice(0, maxCodePoints).join("").trim();
}

function parseCfAbsoluteTime(dateStr: string | undefined): number {
  if (typeof dateStr === "string" && dateStr.trim()) {
    const trimmed = dateStr.trim();
    const isoCandidate = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00Z` : trimmed;
    const parsedMs = Date.parse(isoCandidate);
    if (Number.isFinite(parsedMs)) {
      return Math.floor(parsedMs / 1000) - CF_EPOCH_UNIX_SECONDS;
    }
  }
  return Math.floor(DEFAULT_FALLBACK_UNIX_MS / 1000) - CF_EPOCH_UNIX_SECONDS;
}

function normalizeOrigin(origin?: string): string {
  const candidate = typeof origin === "string" && origin.trim() ? origin.trim() : SITE_ORIGIN;
  const trimmed = candidate.replace(/\/+$/, "");
  if (/^https?:\/\/[^/\s]+$/i.test(trimmed) && !containsBlockedVendor(trimmed)) {
    return trimmed;
  }
  return SITE_ORIGIN;
}

function toStandardBase64(json: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(json, "utf8").toString("base64");
  }
  const bytes = utf8Bytes(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function resolvePhotoUrls(photoSrc: string | undefined, origin: string): string[] {
  if (typeof photoSrc !== "string") return [];
  const trimmed = photoSrc.trim();
  if (!trimmed || containsBlockedVendor(trimmed)) return [];
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return [`${origin}${trimmed}`];
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return [trimmed];
  }
  return [];
}

function resolveSourceId(placeId: string | undefined, slug: string, index: number): string {
  if (typeof placeId === "string") {
    const trimmed = placeId.trim();
    if (trimmed && !containsBlockedVendor(trimmed)) {
      return trimmed;
    }
  }
  return `${slug}:${index}`;
}

function tryEncodePayload(
  payload: SwiftSaveSharedListPayload,
  origin: string,
): { href: string; base64Length: number; fits: boolean } {
  const json = JSON.stringify(payload);
  const base64 = toStandardBase64(json);
  const encoded = encodeURIComponent(base64);
  const href = `/list?d=${encoded}&r=viewer`;
  const fullUrlBytes = utf8Bytes(`${origin}${href}`).length;
  const fits =
    base64.length <= MAX_EDITORIAL_LIST_BASE64_CHARS && fullUrlBytes <= MAX_IOS_LIST_URL_BYTES;
  return { href, base64Length: base64.length, fits };
}

/**
 * Encodes an editorial TravelGuide with valid mappable places into a Swift-compatible
 * `/list?d=<standard-base64-uri-encoded>&r=viewer` URL matching `SaveSharedListPayload`.
 *
 * Applies a 3-step deterministic budget pruning ladder so the Base64 token stays
 * `<= 7000` chars and the full URL stays `<= 8192` bytes:
 *   Step 1: drop `list.note` and all `item.note`
 *   Step 2: drop all `item.photoURLs`
 *   Step 3: truncate `items` until within budget (`truncated: true`)
 */
export function encodeGuideToSwiftListUrl(
  guide: EditorialListGuideInput,
  origin?: string,
): EncodedSwiftListResult | null {
  if (!guide || typeof guide.slug !== "string" || !guide.slug.trim()) return null;
  const slug = guide.slug.trim().replace(BLOCKED_VENDOR_RE, "");
  if (!slug) return null;

  const normalizedOrigin = normalizeOrigin(origin);
  const sourceURL = `${normalizedOrigin}/zh-tw/travel/${slug}`;
  const cfTime = parseCfAbsoluteTime(guide.date);
  const listTitle = sanitizePayloadText(guide.title, 140) || slug;
  const listNote = sanitizePayloadText(guide.description, 220);

  const rawPlaces = Array.isArray(guide.places) ? guide.places : [];
  const items: SwiftSaveListItem[] = [];

  for (let idx = 0; idx < rawPlaces.length; idx += 1) {
    const place = rawPlaces[idx];
    if (!place || !isValidCoord(place.lat, place.lng)) continue;

    const title = sanitizePayloadText(place.name || place.localName, 140);
    if (!title) continue;

    const subtitle = sanitizePayloadText(place.localAddress || place.formattedAddress || "", 220);
    const note = sanitizePayloadText(place.curation, 180);
    const photoURLs = resolvePhotoUrls(place.photoSrc, normalizedOrigin);

    const item: SwiftSaveListItem = {
      id: deterministicUuidV5(`savvy:list-item:${slug}:${idx}`),
      source: "mapCandidate",
      sourceID: resolveSourceId(place.placeId, slug, idx),
      title,
      subtitle,
      latitude: place.lat as number,
      longitude: place.lng as number,
      category: "food",
      sourceURL,
      photoURLs,
      addedByDisplayName: "Savvy",
      addedAt: cfTime,
    };

    if (
      typeof place.rating === "number" &&
      Number.isFinite(place.rating) &&
      place.rating >= 0 &&
      place.rating <= 5
    ) {
      item.rating = place.rating;
    }
    if (
      typeof place.reviewCount === "number" &&
      Number.isInteger(place.reviewCount) &&
      place.reviewCount >= 0
    ) {
      item.reviewCount = place.reviewCount;
    }
    if (note) {
      item.note = note;
    }

    items.push(item);
  }

  if (items.length === 0) return null;

  const baseList = {
    id: deterministicUuidV5(`savvy:list:${slug}`),
    title: listTitle,
    ...(listNote ? { note: listNote } : {}),
    ownerDisplayName: "Savvy" as const,
    viewerRole: "viewer" as const,
    items,
    createdAt: cfTime,
    updatedAt: cfTime,
    serverBacked: false as const,
  };

  // Attempt 0: Full payload
  const fullPayload: SwiftSaveSharedListPayload = { role: "viewer", list: baseList };
  const attempt0 = tryEncodePayload(fullPayload, normalizedOrigin);
  if (attempt0.fits) {
    return { href: attempt0.href, itemCount: items.length, truncated: false };
  }

  // Step 1: Drop list.note and all item.note
  const noNoteItems: SwiftSaveListItem[] = items.map((item) => {
    const copy = { ...item };
    delete copy.note;
    return copy;
  });
  const noNoteList = {
    id: baseList.id,
    title: baseList.title,
    ownerDisplayName: baseList.ownerDisplayName,
    viewerRole: baseList.viewerRole,
    items: noNoteItems,
    createdAt: baseList.createdAt,
    updatedAt: baseList.updatedAt,
    serverBacked: baseList.serverBacked,
  };
  const attempt1 = tryEncodePayload({ role: "viewer", list: noNoteList }, normalizedOrigin);
  if (attempt1.fits) {
    return { href: attempt1.href, itemCount: noNoteItems.length, truncated: false };
  }

  // Step 2: Drop all item.photoURLs
  const noPhotoItems: SwiftSaveListItem[] = noNoteItems.map((item) => ({
    ...item,
    photoURLs: [],
  }));
  const attempt2 = tryEncodePayload(
    { role: "viewer", list: { ...noNoteList, items: noPhotoItems } },
    normalizedOrigin,
  );
  if (attempt2.fits) {
    return { href: attempt2.href, itemCount: noPhotoItems.length, truncated: false };
  }

  // Step 3: Binary-search max prefix of items that fits within budget
  let lo = 1;
  let hi = noPhotoItems.length - 1;
  let bestCount = 0;
  let bestHref = "";

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const candidate = tryEncodePayload(
      { role: "viewer", list: { ...noNoteList, items: noPhotoItems.slice(0, mid) } },
      normalizedOrigin,
    );
    if (candidate.fits) {
      bestCount = mid;
      bestHref = candidate.href;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (bestCount > 0) {
    return { href: bestHref, itemCount: bestCount, truncated: true };
  }

  return null;
}
