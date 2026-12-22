import {
  APP_STORE_ID,
  APP_STORE_URL,
  DEFAULT_APP_STORE_URL,
  TESTFLIGHT_URL,
  getAppCtaCopy,
} from "./release-state.mjs";

export { APP_STORE_ID, DEFAULT_APP_STORE_URL };
export const SITE_ORIGIN = "https://savvy.jeezlabs.io";
export const DEFAULT_SAVVY_API_BASE_URL = "https://save-backend-production.up.railway.app";
export const DEFAULT_SHARE_OG_IMAGE_URL = `${SITE_ORIGIN}/assets/savvy-share-monochrome.png`;
export const APP_CLIP_BUNDLE_ID = "com.wanderly.app.Clip";
export const SMART_APP_BANNER_CONTENT = `app-id=${APP_STORE_ID}, app-clip-bundle-id=${APP_CLIP_BUNDLE_ID}, app-clip-display=card`;

const SHORT_CODE_RE = /^[A-Za-z0-9_-]{6,32}$/;
const MAX_EMBEDDED_TOKEN_CHARS = 16 * 1024;
const MAX_PAYLOAD_BYTES = 12 * 1024;
const MAX_URL_CHARS = 2048;
const DEFAULT_FETCH_TIMEOUT_MS = 3500;
const CONTROL_AND_BIDI_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;
const HTML_ESCAPE_RE = /[&<>"']/g;
const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export type InAppBrowserKind = "instagram" | "threads" | "facebook" | "xhs" | "line" | "wechat" | "none";

export type SharedPlacePayload = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  category: string;
  rating: number | null;
  reviewCount: number | null;
  priceRange: string | null;
  hours: string | null;
  sourceLabel: string;
  sourceURL: string | null;
  photoURLs: string[];
  note: string | null;
};

export type SharedPlaceSender = {
  displayName?: string;
  handle?: string;
  /** Non-empty public label: displayName when set, otherwise `@handle`. */
  publicLabel: string;
};

export type SharedPlaceReceipt = {
  code: string | null;
  url: string;
  payload: SharedPlacePayload;
  sender?: SharedPlaceSender;
};

export type SharedPlaceResolution =
  | { kind: "ok"; receipt: SharedPlaceReceipt }
  | { kind: "not_found" }
  | { kind: "expired" }
  | { kind: "invalid" }
  | { kind: "error" };

export type ResolveSharedPlaceOptions = {
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export type RenderSharedPlaceOptions = {
  code: string;
  resolution: SharedPlaceResolution;
  userAgent?: string;
  acceptLanguage?: string;
  appStoreUrl?: string;
  supabaseHost?: string | null;
};

export function escapeHtml(value: string): string {
  HTML_ESCAPE_RE.lastIndex = 0;
  if (!HTML_ESCAPE_RE.test(value)) return value;
  HTML_ESCAPE_RE.lastIndex = 0;
  return value.replace(HTML_ESCAPE_RE, (ch) => HTML_ENTITIES[ch]);
}

export function truncateCodePoints(value: string, maxUnits: number): string {
  if (value.length <= maxUnits) return value;
  let end = maxUnits;
  // Never split a UTF-16 surrogate pair (high surrogate 0xD800..0xDBFF at slice boundary).
  const lastCode = value.charCodeAt(end - 1);
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    end -= 1;
  }
  return value.slice(0, end);
}

export function sanitizeText(value: unknown, maxLen: number, multiline = false): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(CONTROL_AND_BIDI_RE, "");
  const normalized = multiline ? cleaned.trim() : cleaned.replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  return truncateCodePoints(normalized, maxLen);
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function validRating(value: unknown): number | null {
  const num = finiteNumber(value);
  return num !== null && num >= 0 && num <= 5 ? num : null;
}

function nonnegativeInt(value: unknown): number | null {
  const num = finiteNumber(value);
  return num !== null && num >= 0 && Number.isInteger(num) ? num : null;
}

function parseSafeHttpUrl(raw: unknown): URL | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_CHARS) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function safeHttpUrl(raw: unknown): string | null {
  return parseSafeHttpUrl(raw)?.toString() ?? null;
}

export function resolveConfiguredSupabaseHost(override?: string | null): string | null {
  if (override === null) return null;
  const candidates =
    override !== undefined
      ? [override]
      : [process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_URL];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const raw = candidate.includes("://") ? candidate : `https://${candidate}`;
    const parsed = parseSafeHttpUrl(raw);
    if (parsed && parsed.protocol === "https:") {
      const host = parsed.hostname.toLowerCase();
      if (host.endsWith(".supabase.co")) return host;
    }
  }
  return null;
}

function hasDotSegmentTraversal(value: string): boolean {
  return /(?:^|[\\/])(?:\.|%2e){2}(?:[\\/]|$)/i.test(value);
}

export function safePublicOgImageUrl(
  photoURLs: readonly string[],
  supabaseHost?: string | null,
): string {
  if (photoURLs.length === 0) return DEFAULT_SHARE_OG_IMAGE_URL;
  const configuredSupabaseHost =
    supabaseHost !== undefined ? resolveConfiguredSupabaseHost(supabaseHost) : resolveConfiguredSupabaseHost();
  for (const raw of photoURLs) {
    if (hasDotSegmentTraversal(raw)) continue;
    const parsed = parseSafeHttpUrl(raw);
    if (!parsed || parsed.protocol !== "https:") continue;
    if (parsed.searchParams.has("photo_reference")) continue;
    if (hasDotSegmentTraversal(parsed.pathname)) continue;
    const host = parsed.hostname.toLowerCase();
    const isSavvyOrigin = host === "savvy.jeezlabs.io" || host === "sav-e-app.vercel.app";
    const isSavvySupabasePublicStorage =
      configuredSupabaseHost !== null &&
      host === configuredSupabaseHost &&
      parsed.pathname.startsWith("/storage/v1/object/public/");
    if (isSavvyOrigin || isSavvySupabasePublicStorage) return parsed.toString();
  }
  return DEFAULT_SHARE_OG_IMAGE_URL;
}

export function sanitizeSharedPlacePayload(raw: unknown): SharedPlacePayload | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  try {
    if (Buffer.byteLength(JSON.stringify(raw), "utf8") > MAX_PAYLOAD_BYTES) return null;
  } catch {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const name = sanitizeText(obj.name, 200);
  const lat = finiteNumber(obj.lat);
  const lng = finiteNumber(obj.lng);
  if (!name || lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }

  const rawPhotos = Array.isArray(obj.photoURLs) ? obj.photoURLs : [];
  const photoURLs: string[] = [];
  for (const item of rawPhotos) {
    if (typeof item !== "string" || hasDotSegmentTraversal(item)) continue;
    const safe = safeHttpUrl(item);
    if (safe) {
      photoURLs.push(safe);
      if (photoURLs.length >= 3) break;
    }
  }

  return {
    id: sanitizeText(obj.id, 120) ?? "",
    name,
    address: sanitizeText(obj.address, 300) ?? "",
    lat,
    lng,
    category: sanitizeText(obj.category, 60) ?? "Place",
    rating: validRating(obj.rating),
    reviewCount: nonnegativeInt(obj.reviewCount),
    priceRange: sanitizeText(obj.priceRange, 40),
    hours: sanitizeText(obj.hours, 200),
    sourceLabel: sanitizeText(obj.sourceLabel, 80) ?? "Savvy",
    sourceURL: safeHttpUrl(obj.sourceURL),
    photoURLs,
    note: sanitizeText(obj.note, 500, true),
  };
}

export function sanitizeSharedPlaceSender(raw: unknown): SharedPlaceSender | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const displayName = sanitizeText(obj.display_name ?? obj.displayName, 80) ?? undefined;
  const rawHandle = sanitizeText(obj.handle, 60);
  const strippedHandle = rawHandle ? rawHandle.replace(/^@+/, "").trim() : "";
  const handle = strippedHandle || undefined;
  const publicLabel = displayName ?? (handle ? `@${handle}` : null);
  if (!publicLabel) return undefined;
  return { displayName, handle, publicLabel };
}

export function decodeEmbeddedPlaceToken(token: string): SharedPlacePayload | null {
  if (!token || token.length > MAX_EMBEDDED_TOKEN_CHARS) return null;
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(token)) return null;
  try {
    const base64 = token.replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const decoded = Buffer.from(padded, "base64");
    if (decoded.byteLength === 0 || decoded.byteLength > MAX_PAYLOAD_BYTES) return null;
    const json = decoded.toString("utf8");
    if (!json.startsWith("{")) return null;
    const parsed: unknown = JSON.parse(json);
    return sanitizeSharedPlacePayload(parsed);
  } catch {
    return null;
  }
}

export function resolveApiBaseUrl(override?: string): string {
  const candidates = [override, process.env.SAVVY_API_URL, process.env.NEXT_PUBLIC_SAVVY_API_URL];
  for (const candidate of candidates) {
    const parsed = parseSafeHttpUrl(candidate);
    if (parsed) return parsed.toString().replace(/\/+$/, "");
  }
  return DEFAULT_SAVVY_API_BASE_URL;
}

export function resolveAppStoreUrl(override?: string): string {
  const candidates = [override, process.env.NEXT_PUBLIC_APP_STORE_URL, APP_STORE_URL];
  for (const candidate of candidates) {
    const parsed = parseSafeHttpUrl(candidate);
    if (parsed && parsed.protocol === "https:") return parsed.toString();
  }
  return DEFAULT_APP_STORE_URL;
}

export async function resolveSharedPlace(
  rawCode: string,
  options: ResolveSharedPlaceOptions = {},
): Promise<SharedPlaceResolution> {
  const code = rawCode.trim();
  if (!code || code.length > MAX_EMBEDDED_TOKEN_CHARS) {
    return { kind: "invalid" };
  }

  // Non-short-code tokens (including legacy base64url App Clip payloads >32 chars) decode locally.
  if (!SHORT_CODE_RE.test(code)) {
    const embedded = decodeEmbeddedPlaceToken(code);
    if (!embedded) return { kind: "invalid" };
    return {
      kind: "ok",
      receipt: {
        code: null,
        url: `${SITE_ORIGIN}/p/${encodeURIComponent(code)}`,
        payload: embedded,
      },
    };
  }

  const apiBaseUrl = resolveApiBaseUrl(options.apiBaseUrl);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(
      `${apiBaseUrl}/v0/shared-place-links/${encodeURIComponent(code)}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: controller.signal,
      },
    );

    if (response.status === 404) return { kind: "not_found" };
    if (response.status === 410) return { kind: "expired" };
    if (!response.ok) return { kind: "error" };

    const body = (await response.json()) as Record<string, unknown>;
    const payload = sanitizeSharedPlacePayload(body?.payload);
    if (!payload) return { kind: "error" };

    const rawBodyCode = sanitizeText(body.code, 32);
    const resolvedCode = rawBodyCode && SHORT_CODE_RE.test(rawBodyCode) ? rawBodyCode : code;

    return {
      kind: "ok",
      receipt: {
        code: resolvedCode,
        url: `${SITE_ORIGIN}/p/${encodeURIComponent(resolvedCode)}`,
        payload,
        sender: sanitizeSharedPlaceSender(body.sender),
      },
    };
  } catch {
    return { kind: "error" };
  } finally {
    clearTimeout(timer);
  }
}

export function detectInAppBrowser(userAgent: string): InAppBrowserKind {
  if (!userAgent) return "none";
  if (/\bBarcelona\b/i.test(userAgent)) return "threads";
  if (/\bInstagram\b/i.test(userAgent)) return "instagram";
  if (/FBAN|FBAV/i.test(userAgent)) return "facebook";
  if (/discover\/|xhslink/i.test(userAgent)) return "xhs";
  if (/\bLine\//i.test(userAgent)) return "line";
  if (/\bMicroMessenger\b/i.test(userAgent)) return "wechat";
  return "none";
}

export function prefersEnglish(acceptLanguage: string): boolean {
  if (!acceptLanguage) return false;
  let bestZh = { q: -1, index: Infinity };
  let bestEn = { q: -1, index: Infinity };
  const parts = acceptLanguage.split(",");
  for (let i = 0; i < parts.length; i += 1) {
    const segments = parts[i].split(";");
    const primary = segments[0]?.trim().toLowerCase().split(/[-_]/)[0];
    if (primary !== "zh" && primary !== "en") continue;
    let q = 1;
    for (let j = 1; j < segments.length; j += 1) {
      const m = segments[j].trim().match(/^q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/i);
      if (m) {
        q = Number(m[1]);
        break;
      }
    }
    if (q <= 0) continue;
    const target = primary === "zh" ? bestZh : bestEn;
    if (q > target.q) {
      target.q = q;
      target.index = i;
    }
  }
  if (bestEn.q <= 0) return false;
  if (bestZh.q <= 0) return true;
  return bestEn.q > bestZh.q || (bestEn.q === bestZh.q && bestEn.index < bestZh.index);
}

export function buildAppleMapsUrl(
  payload: Pick<SharedPlacePayload, "lat" | "lng" | "name"> & { address?: string },
): string {
  const hasRealCoords = !(payload.lat === 0 && payload.lng === 0);
  if (!hasRealCoords) {
    return `https://maps.apple.com/?q=${encodeURIComponent(payload.address || payload.name)}`;
  }
  return `https://maps.apple.com/?ll=${payload.lat},${payload.lng}&q=${encodeURIComponent(payload.name)}`;
}

export function buildSavvyDeepLink(code: string): string {
  return `savvy://p/${encodeURIComponent(code)}`;
}

export function buildLineExternalUrl(canonicalUrl: string): string {
  const separator = canonicalUrl.includes("?") ? "&" : "?";
  return `${canonicalUrl}${separator}openExternalBrowser=1`;
}

export function renderInAppBrowserNotice(
  browser: InAppBrowserKind,
  canonicalUrl: string,
  en: boolean,
  copy?: {
    lineBodyEn?: string;
    lineBodyZh?: string;
    threadsBodyEn?: string;
    threadsBodyZh?: string;
  },
): string {
  if (browser === "line") {
    const lineBody = en
      ? (copy?.lineBodyEn ?? "Open in Safari to save this pin in the Savvy App or App Clip.")
      : (copy?.lineBodyZh ?? "切換到 Safari 即可用 Savvy App 直接收藏這個地點。");
    return `<aside class="notice" data-browser-hint="line">
          <strong>${en ? "Opened inside LINE" : "正在 LINE 內建瀏覽器檢視"}</strong>
          <span>${escapeHtml(lineBody)}</span>
          <a class="btn btn-accent" href="${escapeHtml(buildLineExternalUrl(canonicalUrl))}">${
            en ? "Open in Safari" : "用 Safari 開啟預覽"
          }</a>
        </aside>`;
  }
  if (browser === "threads") {
    const threadsBody = en
      ? (copy?.threadsBodyEn ?? "Tap the Safari icon or ⋯ in the corner → Open in Safari to save directly into Savvy.")
      : (copy?.threadsBodyZh ?? "點右下角 Safari 圖示或右上角 ⋯ →「在 Safari 開啟」，即可一鍵存進 Savvy。");
    return `<aside class="notice" data-browser-hint="threads">
            <strong>${en ? "Opened inside Threads" : "正在 Threads 內建瀏覽器檢視"}</strong>
            <span>${escapeHtml(threadsBody)}</span>
          </aside>`;
  }
  if (browser === "instagram" || browser === "wechat" || browser === "facebook" || browser === "xhs") {
    const heading =
      browser === "instagram"
        ? en
          ? "Opened inside Instagram"
          : "正在 Instagram 內建瀏覽器檢視"
        : browser === "facebook"
          ? en
            ? "Opened inside Facebook"
            : "正在 Facebook 內建瀏覽器檢視"
          : browser === "xhs"
            ? en
              ? "Opened inside Xiaohongshu"
              : "正在小紅書內建瀏覽器檢視"
            : en
              ? "Opened inside WeChat"
              : "正在微信內建瀏覽器檢視";
    return `<aside class="notice" data-browser-hint="${browser}">
            <strong>${heading}</strong>
            <span>${
              en
                ? "If “Open in Savvy” does not jump directly, tap ⋯ in the top corner → Open in external browser (Safari)."
                : "如果點「在 Savvy 中打開」沒有直接跳轉，請點右上角 ⋯ →「在外部瀏覽器開啟」即可在 Safari 開啟 Savvy。"
            }</span>
          </aside>`;
  }
  return "";
}

export const SHARED_PLACE_CSS = `
:root {
  color-scheme: light dark;
  --canvas: #ffffff;
  --surface: #f4f4f5;
  --ink: #111111;
  --muted: #52525b;
  --caption: #6e6e73;
  --primary: #111111;
  --action-ink: #ffffff;
  --accent: #c93b1e;
  --hairline: #e5e5ea;
  --shadow: rgba(17, 17, 17, 0.08);
  --font: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang TC", "PingFang SC", "Hiragino Sans", "Noto Sans TC", system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root {
    --canvas: #0a0a0a;
    --surface: #141414;
    --ink: #f5f5f7;
    --muted: #a1a1aa;
    --caption: #a1a1aa;
    --primary: #f5f5f7;
    --action-ink: #0a0a0a;
    --accent: #ff6b4a;
    --hairline: rgba(255, 255, 255, 0.12);
    --shadow: rgba(0, 0, 0, 0.45);
  }
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: var(--canvas);
  color: var(--ink);
  font-family: var(--font);
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
body {
  display: flex;
  justify-content: center;
  padding: max(16px, env(safe-area-inset-top)) 16px max(28px, env(safe-area-inset-bottom));
}
.shell {
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 4px 2px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--ink);
  text-decoration: none;
  font-weight: 700;
  font-size: 16px;
  letter-spacing: -0.02em;
}
.brand img {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  display: block;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: 9999px;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  max-width: 100%;
}
.chip-dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background: var(--accent);
  flex: none;
}
.card {
  background: var(--canvas);
  border: 1px solid var(--hairline);
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 8px 24px var(--shadow);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
h1 {
  margin: 0;
  font-size: 24px;
  line-height: 1.28;
  letter-spacing: -0.02em;
  font-weight: 700;
  word-break: break-word;
}
.addr {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.5;
}
.addr svg {
  width: 16px;
  height: 16px;
  margin-top: 2px;
  flex: none;
  color: var(--caption);
}
.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.section-box {
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: 14px;
  padding: 13px 14px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.section-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}
.section-value {
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink);
  word-break: break-word;
}
.source-link {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 6px;
  margin-top: 6px;
  padding: 7px 12px;
  border-radius: 9999px;
  background: var(--canvas);
  border: 1px solid var(--hairline);
  color: var(--ink);
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
}
.verified {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--muted);
}
.actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 4px;
}
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 50px;
  padding: 12px 18px;
  border-radius: 9999px;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  text-align: center;
  transition: opacity 150ms ease, background-color 150ms ease;
}
.btn:active { opacity: 0.84; }
.btn-primary {
  background: var(--primary);
  color: var(--action-ink);
}
.btn-secondary {
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--hairline);
}
.btn-accent {
  background: var(--accent);
  color: #ffffff;
}
.notice {
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: 16px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--muted);
}
.notice strong {
  color: var(--ink);
  font-size: 14px;
}
.footer-links {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 13px;
}
.footer-links a {
  color: var(--muted);
  text-decoration: none;
}
.footer-links a:hover {
  text-decoration: underline;
}
`.trim();

function buildDescription(receipt: SharedPlaceReceipt, en: boolean): string {
  const { payload, sender } = receipt;
  const parts: string[] = [];
  if (sender?.publicLabel) {
    parts.push(en ? `${sender.publicLabel} shared with you` : `${sender.publicLabel} 分享給你`);
  }
  if (payload.address) parts.push(payload.address);
  if (payload.note) parts.push(payload.note.replace(/\s+/g, " ").trim());
  else if (payload.category) parts.push(payload.category);
  const joined = parts.join(" · ");
  if (joined) return truncateCodePoints(joined, 220);
  return en
    ? "View this shared place on Savvy — turn links into pins on your map."
    : "在 Savvy 查看朋友分享的地點，把連結存成地圖上的點。";
}

function statusCardContent(
  kind: "not_found" | "expired" | "invalid" | "error",
  en: boolean,
  appStoreUrl: string,
) {
  if (kind === "expired") {
    return {
      status: 410,
      title: en ? "Shared link expired | Savvy" : "分享連結已過期｜Savvy",
      heading: en ? "This shared place link has expired" : "這個地點分享連結已過期",
      body: en
        ? "Ask your friend to share the place again from Savvy."
        : "請朋友從 Savvy 重新分享一次這個地點。",
      ctaLabel: en ? "Explore Savvy" : "探索 Savvy",
      ctaHref: `${SITE_ORIGIN}/`,
    };
  }
  if (kind === "error") {
    const cta = getAppCtaCopy(en ? "en" : "zh-Hant");
    return {
      status: 503,
      title: en ? "Temporarily unavailable | Savvy" : "暫時無法載入地點｜Savvy",
      heading: en ? "Could not load this shared place right now" : "暫時無法載入這個地點",
      body: en
        ? "Please refresh in a moment or open the link in Safari."
        : "請稍後重新整理，或改用 Safari 開啟此連結。",
      ctaLabel: cta.storePrimaryLabel,
      ctaHref: appStoreUrl,
    };
  }
  return {
    status: 404,
    title: en ? "Shared place not found | Savvy" : "找不到這個分享地點｜Savvy",
    heading: en ? "This shared place link is unavailable" : "找不到這個地點分享連結",
    body: en ? "The link may be incomplete or no longer active." : "連結可能不完整或已失效。",
    ctaLabel: en ? "Explore Savvy" : "前往 Savvy 首頁",
    ctaHref: `${SITE_ORIGIN}/`,
  };
}

function renderHtmlDocument(doc: {
  en: boolean;
  title: string;
  ogTitle: string;
  description: string;
  canonicalUrl?: string;
  ogImage: string;
  ogImageAlt: string;
  topbarRightHtml?: string;
  mainHtml: string;
}): string {
  const escTitle = escapeHtml(doc.title);
  const escOgTitle = escapeHtml(doc.ogTitle);
  const escDesc = escapeHtml(doc.description);
  const escImage = escapeHtml(doc.ogImage);
  const escAlt = escapeHtml(doc.ogImageAlt);
  const canonicalMeta = doc.canonicalUrl
    ? `\n  <link rel="canonical" href="${escapeHtml(doc.canonicalUrl)}" />\n  <meta property="og:url" content="${escapeHtml(doc.canonicalUrl)}" />`
    : "";

  return `<!DOCTYPE html>
<html lang="${doc.en ? "en" : "zh-Hant"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
  <meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escTitle}</title>
  <meta name="description" content="${escDesc}" />
  <link rel="icon" href="/icon.png" />${canonicalMeta}
  <meta name="apple-itunes-app" content="${SMART_APP_BANNER_CONTENT}" />
  <meta property="og:site_name" content="Savvy" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="${doc.en ? "en_US" : "zh_Hant_TW"}" />
  <meta property="og:title" content="${escOgTitle}" />
  <meta property="og:description" content="${escDesc}" />
  <meta property="og:image" content="${escImage}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escAlt}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escOgTitle}" />
  <meta name="twitter:description" content="${escDesc}" />
  <meta name="twitter:image" content="${escImage}" />
  <style>${SHARED_PLACE_CSS}</style>
</head>
<body>
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="${SITE_ORIGIN}/">
        <img src="/icon.png" alt="Savvy" width="26" height="26" />
        <span>Savvy</span>
      </a>${doc.topbarRightHtml ? `\n      <div class="chips">${doc.topbarRightHtml}</div>` : ""}
    </header>
    ${doc.mainHtml}
  </main>
</body>
</html>`;
}

export function renderSharedPlaceHtml(options: RenderSharedPlaceOptions): {
  status: number;
  html: string;
} {
  const en = prefersEnglish(options.acceptLanguage ?? "");
  const browser = detectInAppBrowser(options.userAgent ?? "");
  const appStoreUrl = resolveAppStoreUrl(options.appStoreUrl);

  if (options.resolution.kind !== "ok") {
    const info = statusCardContent(options.resolution.kind, en, appStoreUrl);
    return {
      status: info.status,
      html: renderHtmlDocument({
        en,
        title: info.title,
        ogTitle: info.title,
        description: info.body,
        ogImage: DEFAULT_SHARE_OG_IMAGE_URL,
        ogImageAlt: "Savvy",
        mainHtml: `<article class="card">
      <h1>${escapeHtml(info.heading)}</h1>
      <p class="addr">${escapeHtml(info.body)}</p>
      <div class="actions">
        <a class="btn btn-primary" href="${escapeHtml(info.ctaHref)}">${escapeHtml(info.ctaLabel)}</a>
      </div>
    </article>`,
      }),
    };
  }

  const { receipt } = options.resolution;
  const { payload, sender } = receipt;
  const description = buildDescription(receipt, en);
  const ogImage = safePublicOgImageUrl(payload.photoURLs, options.supabaseHost);
  const mapsUrl = buildAppleMapsUrl(payload);
  const deepLinkUrl = buildSavvyDeepLink(receipt.code ?? options.code.trim());
  const senderLabel = sender?.publicLabel ?? null;

  const metaChips: string[] = [];
  if (payload.rating !== null) {
    const ratingText = payload.reviewCount
      ? `★ ${payload.rating.toFixed(1)} (${payload.reviewCount})`
      : `★ ${payload.rating.toFixed(1)}`;
    metaChips.push(`<span class="chip">${escapeHtml(ratingText)}</span>`);
  }
  if (payload.priceRange) metaChips.push(`<span class="chip">${escapeHtml(payload.priceRange)}</span>`);
  if (payload.hours) metaChips.push(`<span class="chip">${escapeHtml(payload.hours)}</span>`);

  const topbarChips = [
    senderLabel
      ? `<span class="chip"><span class="chip-dot" aria-hidden="true"></span>${escapeHtml(
          en ? `Shared by ${senderLabel}` : `${senderLabel} 分享`,
        )}</span>`
      : "",
    payload.category ? `<span class="chip">${escapeHtml(payload.category)}</span>` : "",
  ].join("");

  const noteBlock = payload.note
    ? `<div class="section-box">
        <span class="section-label">${escapeHtml(
          senderLabel
            ? en
              ? `Note from ${senderLabel}`
              : `${senderLabel} 的備註`
            : en
              ? "Note"
              : "備註",
        )}</span>
        <span class="section-value">${escapeHtml(payload.note)}</span>
      </div>`
    : "";

  const sourceBlock = `<div class="section-box">
      <span class="section-label">${en ? "Original source" : "原始來源"}</span>
      <span class="section-value">${escapeHtml(payload.sourceLabel)}</span>
      ${
        payload.sourceURL
          ? `<a class="source-link" href="${escapeHtml(payload.sourceURL)}" target="_blank" rel="noopener noreferrer">${
              en ? "Open original source ↗" : "打開原始來源 ↗"
            }</a>`
          : ""
      }
    </div>`;

  const verifiedLine = senderLabel
    ? `<p class="verified">✓ ${
        en
          ? "Share record verified by Savvy. Saving stays private."
          : "分享紀錄已由 Savvy 驗證；儲存後仍是私人記憶。"
      }</p>`
    : "";

  const inAppNotice = renderInAppBrowserNotice(browser, receipt.url, en);
  const cta = getAppCtaCopy(en ? "en" : "zh-Hant");
  const testflightHref = cta.testflightDirectEnabled ? TESTFLIGHT_URL : `${SITE_ORIGIN}/earlyaccess`;
  const testflightTarget = cta.testflightDirectEnabled
    ? ' target="_blank" rel="noopener noreferrer"'
    : "";

  const mainHtml = `<article class="card">
      <h1>${escapeHtml(payload.name)}</h1>
      ${
        payload.address
          ? `<p class="addr"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg><span>${escapeHtml(payload.address)}</span></p>`
          : ""
      }
      ${metaChips.length > 0 ? `<div class="meta-row">${metaChips.join("")}</div>` : ""}
      ${noteBlock}
      ${sourceBlock}
      ${verifiedLine}

      <div class="actions">
        <a class="btn btn-primary" href="${escapeHtml(deepLinkUrl)}">${
          en ? "Open in Savvy" : "在 Savvy 中打開"
        }</a>
        <a class="btn btn-secondary" href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer">${
          en ? "Open in Maps" : "在地圖中打開"
        }</a>
      </div>
      <p class="verified">${escapeHtml(cta.iosOnlyBadge)}</p>
    </article>

    ${inAppNotice}

    <nav class="footer-links" aria-label="Savvy links">
      <a href="${escapeHtml(appStoreUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(cta.storePrimaryLabel)}</a>
      <a href="${escapeHtml(testflightHref)}"${testflightTarget}>${escapeHtml(cta.testflightLabel)}</a>
    </nav>`;

  return {
    status: 200,
    html: renderHtmlDocument({
      en,
      title: `${payload.name}｜Savvy`,
      ogTitle: payload.name,
      description,
      canonicalUrl: receipt.url,
      ogImage,
      ogImageAlt: payload.name,
      topbarRightHtml: topbarChips,
      mainHtml,
    }),
  };
}
