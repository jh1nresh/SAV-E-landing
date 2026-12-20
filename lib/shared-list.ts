import { appendAppleCampaignParams } from "./app-store-attribution.mjs";
import {
  DEFAULT_SHARE_OG_IMAGE_URL,
  SHARED_PLACE_CSS,
  SITE_ORIGIN,
  SMART_APP_BANNER_CONTENT,
  buildAppleMapsUrl,
  detectInAppBrowser,
  escapeHtml,
  prefersEnglish,
  renderInAppBrowserNotice,
  resolveApiBaseUrl,
  resolveAppStoreUrl,
  safeHttpUrl,
  safePublicOgImageUrl,
  sanitizeText,
  truncateCodePoints,
} from "./shared-place";

export const LIST_SMART_APP_BANNER_CONTENT = SMART_APP_BANNER_CONTENT;
export const MAX_LIST_TOKEN_CHARS = 7600;

const SHORT_CODE_RE = /^[A-Za-z0-9_-]{6,32}$/;
const ALLOWED_ROLES = new Set(["viewer", "editor", "owner"] as const);
const MAX_LIST_PAYLOAD_BYTES = 64 * 1024;
const MAX_LIST_ITEMS = 50;
const VISIBLE_ITEM_LIMIT = 12;
const DEFAULT_FETCH_TIMEOUT_MS = 3500;
const DEFAULT_TESTFLIGHT_URL = "https://testflight.apple.com/join/aSVm9hRJ";

function resolveTestFlightUrl(override?: string): string {
  const candidates = [override, process.env.NEXT_PUBLIC_TESTFLIGHT_URL];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" && !parsed.username && !parsed.password) {
        return parsed.toString();
      }
    } catch {
      // Ignore malformed env overrides and fall back safely.
    }
  }
  return DEFAULT_TESTFLIGHT_URL;
}

export type SharedListRole = "viewer" | "editor" | "owner";

export type SharedListItem = {
  id: string;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  category: string | null;
  rating: number | null;
  reviewCount: number | null;
  sourceURL: string | null;
  photoURLs: string[];
  note: string | null;
};

export type SharedListData = {
  id: string;
  title: string;
  note: string | null;
  ownerDisplayName: string | null;
  viewerRole: SharedListRole;
  items: SharedListItem[];
};

export type SharedListQuery = {
  hasCode: boolean;
  code: string | null;
  hasData: boolean;
  rawData: string | null;
  role: SharedListRole | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  ref: string | null;
};

export type SharedListResolution =
  | { kind: "ok"; code: string | null; list: SharedListData }
  | { kind: "empty" }
  | { kind: "not_found" }
  | { kind: "expired" }
  | { kind: "invalid" }
  | { kind: "error" };

export type ResolveSharedListOptions = {
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export type RenderSharedListOptions = {
  query: SharedListQuery;
  resolution: SharedListResolution;
  userAgent?: string;
  acceptLanguage?: string;
  appStoreUrl?: string;
  testflightUrl?: string;
  providerToken?: string;
  supabaseHost?: string | null;
};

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

function parseRole(raw: unknown): SharedListRole | null {
  if (typeof raw !== "string") return null;
  const lowered = raw.trim().toLowerCase();
  if (ALLOWED_ROLES.has(lowered as SharedListRole)) {
    return lowered as SharedListRole;
  }
  return null;
}

function sanitizeQueryParam(raw: string | null, maxLen = 128): string | null {
  if (!raw) return null;
  return sanitizeText(raw, maxLen);
}

export function parseSharedListQuery(input: URLSearchParams | string): SharedListQuery {
  const params = input instanceof URLSearchParams ? input : new URLSearchParams(input);

  const rawCode = params.get("c");
  const trimmedCode = rawCode?.trim() ?? "";
  const hasCode = rawCode !== null && trimmedCode.length > 0;
  const code = hasCode && SHORT_CODE_RE.test(trimmedCode) ? trimmedCode : null;

  const rawDataParam = params.get("d");
  const trimmedData = rawDataParam?.trim() ?? "";
  const hasData = rawDataParam !== null && trimmedData.length > 0;
  const rawData = hasData && trimmedData.length <= MAX_LIST_TOKEN_CHARS ? trimmedData : null;

  return {
    hasCode,
    code,
    hasData,
    rawData,
    role: parseRole(params.get("r")),
    utmSource: sanitizeQueryParam(params.get("utm_source")),
    utmMedium: sanitizeQueryParam(params.get("utm_medium")),
    utmCampaign: sanitizeQueryParam(params.get("utm_campaign")),
    utmContent: sanitizeQueryParam(params.get("utm_content")),
    utmTerm: sanitizeQueryParam(params.get("utm_term")),
    ref: sanitizeQueryParam(params.get("ref")),
  };
}

function sanitizeListItem(raw: unknown): SharedListItem | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const title = sanitizeText(obj.title ?? obj.name, 140);
  if (!title) return null;

  const rawLat = finiteNumber(obj.latitude ?? obj.lat);
  const rawLng = finiteNumber(obj.longitude ?? obj.lng);
  const hasValidCoords =
    rawLat !== null &&
    rawLng !== null &&
    Math.abs(rawLat) <= 90 &&
    Math.abs(rawLng) <= 180;

  const rawPhotos = Array.isArray(obj.photoURLs) ? obj.photoURLs : [];
  const photoURLs: string[] = [];
  for (const item of rawPhotos) {
    if (typeof item !== "string") continue;
    const safe = safeHttpUrl(item);
    if (safe) {
      photoURLs.push(safe);
      if (photoURLs.length >= 2) break;
    }
  }

  return {
    id: sanitizeText(obj.id, 120) ?? "",
    title,
    subtitle: sanitizeText(obj.subtitle ?? obj.address, 220) ?? "",
    lat: hasValidCoords ? rawLat : 0,
    lng: hasValidCoords ? rawLng : 0,
    category: sanitizeText(obj.category, 48),
    rating: validRating(obj.rating),
    reviewCount: nonnegativeInt(obj.reviewCount ?? obj.review_count),
    sourceURL: safeHttpUrl(obj.sourceURL ?? obj.source_url),
    photoURLs,
    note: sanitizeText(obj.note, 240, true),
  };
}

export function sanitizeSharedListPayload(
  raw: unknown,
  roleOverride?: SharedListRole | null,
): SharedListData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  try {
    if (Buffer.byteLength(JSON.stringify(raw), "utf8") > MAX_LIST_PAYLOAD_BYTES) return null;
  } catch {
    return null;
  }

  const root = raw as Record<string, unknown>;
  const container =
    root.list && typeof root.list === "object" && !Array.isArray(root.list)
      ? (root.list as Record<string, unknown>)
      : root.payload && typeof root.payload === "object" && !Array.isArray(root.payload)
        ? ((root.payload as Record<string, unknown>).list &&
          typeof (root.payload as Record<string, unknown>).list === "object" &&
          !Array.isArray((root.payload as Record<string, unknown>).list)
            ? ((root.payload as Record<string, unknown>).list as Record<string, unknown>)
            : (root.payload as Record<string, unknown>))
        : root;

  const title = sanitizeText(container.title ?? container.name, 140);
  if (!title) return null;

  const rawItems = Array.isArray(container.items) ? container.items : [];
  const items: SharedListItem[] = [];
  for (const entry of rawItems) {
    const clean = sanitizeListItem(entry);
    if (clean) {
      items.push(clean);
      if (items.length >= MAX_LIST_ITEMS) break;
    }
  }

  const viewerRole =
    roleOverride ??
    parseRole(root.role) ??
    parseRole(container.viewerRole ?? container.viewer_role) ??
    "viewer";

  return {
    id: sanitizeText(container.id, 120) ?? "",
    title,
    note: sanitizeText(container.note, 400, true),
    ownerDisplayName: sanitizeText(
      container.ownerDisplayName ?? container.owner_display_name,
      80,
    ),
    viewerRole,
    items,
  };
}

export function decodeEmbeddedListToken(
  token: string,
  roleOverride?: SharedListRole | null,
): SharedListData | null {
  if (typeof token !== "string") return null;
  const trimmed = token.trim();
  if (!trimmed || trimmed.length > MAX_LIST_TOKEN_CHARS) return null;
  // Query parsing turns unescaped "+" in standard base64 into spaces; normalize both standard & base64url.
  const normalized = trimmed.replaceAll(" ", "+").replaceAll("-", "+").replaceAll("_", "/");
  if (!normalized || !/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) return null;
  try {
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const decoded = Buffer.from(padded, "base64");
    if (decoded.byteLength === 0 || decoded.byteLength > MAX_LIST_PAYLOAD_BYTES) return null;
    const json = decoded.toString("utf8");
    if (!json.startsWith("{")) return null;
    const parsed: unknown = JSON.parse(json);
    return sanitizeSharedListPayload(parsed, roleOverride);
  } catch {
    return null;
  }
}

export async function resolveSharedList(
  query: SharedListQuery,
  options: ResolveSharedListOptions = {},
): Promise<SharedListResolution> {
  if (query.hasCode) {
    if (!query.code) return { kind: "invalid" };
    const apiBaseUrl = resolveApiBaseUrl(options.apiBaseUrl);
    const fetchImpl = options.fetchImpl ?? fetch;
    const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(
        `${apiBaseUrl}/v0/shared-list-links/${encodeURIComponent(query.code)}`,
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

      const text = await response.text();
      if (Buffer.byteLength(text, "utf8") > MAX_LIST_PAYLOAD_BYTES * 2) {
        return { kind: "error" };
      }
      const parsed: unknown = JSON.parse(text);
      const list = sanitizeSharedListPayload(parsed, query.role);
      if (!list) return { kind: "error" };
      return { kind: "ok", code: query.code, list };
    } catch {
      return { kind: "error" };
    } finally {
      clearTimeout(timer);
    }
  }

  if (query.hasData) {
    if (!query.rawData) return { kind: "invalid" };
    const list = decodeEmbeddedListToken(query.rawData, query.role);
    if (!list) return { kind: "invalid" };
    return { kind: "ok", code: null, list };
  }

  return { kind: "empty" };
}

function buildPreservedParams(
  query: SharedListQuery,
  options: { resolvedCode?: string | null; includeValidatedData?: boolean } = {},
): URLSearchParams {
  const params = new URLSearchParams();
  const code = options.resolvedCode ?? query.code;
  if (code && SHORT_CODE_RE.test(code)) {
    params.set("c", code);
  } else if (
    options.includeValidatedData &&
    query.rawData &&
    query.rawData.length <= MAX_LIST_TOKEN_CHARS
  ) {
    params.set("d", query.rawData);
  }
  if (query.role) params.set("r", query.role);
  if (query.utmSource) params.set("utm_source", query.utmSource);
  if (query.utmMedium) params.set("utm_medium", query.utmMedium);
  if (query.utmCampaign) params.set("utm_campaign", query.utmCampaign);
  if (query.utmContent) params.set("utm_content", query.utmContent);
  if (query.utmTerm) params.set("utm_term", query.utmTerm);
  if (query.ref) params.set("ref", query.ref);
  return params;
}

export function buildListCanonicalUrl(
  query: SharedListQuery,
  options: { resolvedCode?: string | null; includeValidatedData?: boolean } = {},
): string {
  const qs = buildPreservedParams(query, options).toString();
  return qs ? `${SITE_ORIGIN}/list?${qs}` : `${SITE_ORIGIN}/list`;
}

export function buildSavvyListDeepLink(
  query: SharedListQuery,
  options: { resolvedCode?: string | null; includeValidatedData?: boolean } = {},
): string {
  const qs = buildPreservedParams(query, options).toString();
  return qs ? `savvy://list?${qs}` : "savvy://list";
}

export function buildAttributedListAppStoreUrl(
  baseAppStoreUrl: string,
  query: SharedListQuery,
  resolvedCode?: string | null,
  providerToken?: string,
): string {
  const resolvedProvider =
    providerToken ??
    (process.env.NEXT_PUBLIC_APPLE_APP_STORE_PROVIDER_TOKEN?.trim() ||
      process.env.NEXT_PUBLIC_APP_STORE_PROVIDER_TOKEN?.trim() ||
      undefined);
  const attribution = {
    utm_source: query.utmSource ?? query.ref ?? "shared_list",
    ...(query.utmMedium ? { utm_medium: query.utmMedium } : {}),
    utm_campaign: query.utmCampaign ?? (resolvedCode ? `list_${resolvedCode}` : "list_share"),
    ...(query.utmContent ? { utm_content: query.utmContent } : {}),
  };
  return appendAppleCampaignParams(baseAppStoreUrl, attribution, resolvedProvider).href;
}

const SHARED_LIST_EXTRA_CSS = `
:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
}
.btn {
  transition: transform 150ms var(--ease-out), opacity 150ms ease, background-color 150ms ease, border-color 150ms ease;
}
.btn:active:not(:disabled) {
  transform: scale(0.97);
}
.btn:focus-visible,
.list-item-map:focus-visible,
.list-crm-input:focus-visible {
  outline: 2.5px solid var(--accent);
  outline-offset: 2px;
}
.list-items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.list-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 13px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: 14px;
}
.list-item-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.list-item-title {
  font-size: 14px;
  font-weight: 650;
  color: var(--ink);
  word-break: break-word;
}
.list-item-sub {
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--muted);
  word-break: break-word;
}
.list-item-map {
  flex: none;
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 4px 11px;
  border-radius: 9999px;
  background: var(--canvas);
  border: 1px solid var(--hairline);
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: transform 150ms var(--ease-out), background-color 150ms ease, border-color 150ms ease;
}
.list-item-map:active {
  transform: scale(0.97);
}
.list-more {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
}
.list-crm {
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: 18px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.list-crm-copy {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--ink);
  font-weight: 600;
}
.list-crm-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.list-crm-input {
  flex: 1 1 190px;
  min-height: 44px;
  padding: 10px 14px;
  border-radius: 9999px;
  border: 1px solid var(--hairline);
  background: var(--canvas);
  color: var(--ink);
  font: inherit;
  font-size: 15px;
  transition: border-color 150ms ease, background-color 150ms ease;
}
.list-crm-btn {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 10px 16px;
  border: 0;
  cursor: pointer;
  font: inherit;
  font-size: 14px;
}
.list-crm-btn:disabled {
  cursor: default;
  opacity: 0.55;
}
.list-crm-status {
  margin: 0;
  min-height: 1.2em;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--muted);
}
@media (hover: hover) and (pointer: fine) {
  .btn:hover:not(:disabled) {
    opacity: 0.9;
  }
  .list-item-map:hover {
    border-color: var(--muted);
  }
}
@media (prefers-reduced-motion: reduce) {
  .btn,
  .list-item-map,
  .list-crm-input {
    transition: opacity 150ms ease, background-color 150ms ease, border-color 150ms ease;
  }
  .btn:active:not(:disabled),
  .list-item-map:active {
    transform: none;
  }
}
.sr-only, .sr-hp {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.list-sticky-bar {
  display: none;
}
@media (max-width: 768px) {
  body.has-list-sticky {
    padding-bottom: calc(82px + env(safe-area-inset-bottom, 0px));
  }
  .list-sticky-bar {
    position: fixed;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: 40;
    display: flex;
    justify-content: center;
    padding: 10px max(12px, env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom, 0px)) max(12px, env(safe-area-inset-left));
    background: var(--canvas);
    border-top: 1px solid var(--hairline);
    box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.12);
  }
  .list-sticky-bar[hidden] {
    display: none;
  }
  .list-sticky-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    max-width: 560px;
    min-width: 0;
  }
  .list-sticky-hook {
    margin: 0;
    min-width: 0;
    flex: 1 1 auto;
    color: var(--ink);
    font-size: 13px;
    font-weight: 700;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .list-sticky-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .list-sticky-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 7px 12px;
    border-radius: 9999px;
    font-size: 12.5px;
    font-weight: 700;
    text-decoration: none;
    white-space: nowrap;
  }
  .list-sticky-btn-primary {
    background: var(--ink);
    color: var(--canvas);
    border: 1px solid var(--ink);
  }
  .list-sticky-btn-secondary {
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--hairline);
  }
  .list-sticky-dismiss {
    display: inline-grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border-radius: 9999px;
    border: 1px solid var(--hairline);
    background: var(--canvas);
    color: var(--muted);
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
    flex-shrink: 0;
  }
}
`.trim();

// Strictly static progressive-enhancement script (ZERO user-controlled values interpolated).
const LIST_CRM_SCRIPT = `(() => {
  const FUNNEL_URL = "https://save-backend-production.up.railway.app/v0/analytics/events";
  const stickyBar = document.querySelector("[data-savvy-list-sticky]");
  const stickyDismiss = document.querySelector("[data-savvy-list-sticky-dismiss]");
  if (stickyBar && stickyDismiss) {
    stickyDismiss.addEventListener("click", () => {
      stickyBar.hidden = true;
      document.body.classList.remove("has-list-sticky");
    });
  }

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a[data-savvy-cta]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    const destination = anchor.dataset.savvyCta;
    if (destination !== "app_store" && destination !== "testflight") return;
    const params = new URLSearchParams(window.location.search);
    let appleCt;
    let applePt;
    try {
      const destUrl = new URL(anchor.href);
      appleCt = destUrl.searchParams.get("ct") || undefined;
      applePt = destUrl.searchParams.get("pt") || undefined;
    } catch {}
    const payload = JSON.stringify({
      event: destination === "testflight" ? "testflight_cta_click" : "app_store_cta_click",
      distinct_id: "web_list_" + Date.now(),
      timestamp: new Date().toISOString(),
      properties: {
        platform: "web",
        destination,
        surface: anchor.dataset.ctaSurface || "shared_list",
        page: window.location.pathname,
        locale: document.documentElement.lang || "",
        ...(params.get("utm_source") ? { utm_source: params.get("utm_source").slice(0, 64) } : {}),
        ...(params.get("utm_medium") ? { utm_medium: params.get("utm_medium").slice(0, 64) } : {}),
        ...(params.get("utm_campaign") ? { utm_campaign: params.get("utm_campaign").slice(0, 64) } : {}),
        ...(params.get("utm_content") ? { utm_content: params.get("utm_content").slice(0, 64) } : {}),
        ...(appleCt ? { apple_ct: appleCt } : {}),
        ...(applePt ? { apple_pt: applePt } : {}),
      },
    });
    if (typeof navigator.sendBeacon === "function") {
      try {
        navigator.sendBeacon(FUNNEL_URL, new Blob([payload], { type: "text/plain" }));
      } catch {}
    }
  }, { capture: true, passive: true });

  const form = document.querySelector("form[data-savvy-list-crm]");
  if (!form) return;
  const input = form.querySelector('input[name="email"]');
  const hp = form.querySelector('input[name="website"]');
  const btn = form.querySelector('button[type="submit"]');
  const status = document.querySelector("[data-savvy-list-crm-status]");
  const en = document.documentElement.lang === "en";
  const msgs = en
    ? {
        submitting: "Sending…",
        confirmed: "You’re in! Check your inbox for your Savvy map link & TestFlight invite.",
        preview: "Local preview complete (no email sent).",
        confirmation_pending: "Received! Email delivery is queued — try again shortly if needed.",
        confirmation_unknown: "Received! Contact Savvy if no email arrives.",
        invalid: "Please enter a valid email address.",
        slow_down: "Too many attempts — please wait a minute.",
        unavailable: "Temporarily unavailable. Please try again later.",
      }
    : {
        submitting: "送出中…",
        confirmed: "已登記成功！地圖連結與 TestFlight 試用邀請已寄出，請收信。",
        preview: "本機測試完成（未實際寄信）。",
        confirmation_pending: "已收到登記，寄信確認中，可稍後重試。",
        confirmation_unknown: "已收到登記，若未收到請聯絡 Savvy。",
        invalid: "請確認 Email 格式後再送出。",
        slow_down: "提交太頻繁，請稍候一分鐘再試。",
        unavailable: "暫時無法完成登記，請稍後再試。",
      };
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!input || !btn || btn.disabled) return;
    const email = input.value.trim();
    if (!email) {
      if (status) status.textContent = msgs.invalid;
      return;
    }
    btn.disabled = true;
    if (status) status.textContent = msgs.submitting;
    try {
      const res = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          source: form.dataset.source || "shared-list",
          guideSlug: form.dataset.guideSlug || "shared-list",
          lang: form.dataset.lang || (en ? "en" : "zh-Hant"),
          ...(form.dataset.pagePath ? { pagePath: form.dataset.pagePath } : {}),
          ...(hp && hp.value ? { website: hp.value } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      const key = typeof data.state === "string" && Object.hasOwn(msgs, data.state) ? data.state : "unavailable";
      if (status) status.textContent = msgs[key];
      if (key === "confirmed" || key === "preview") {
        form.reset();
        return;
      }
    } catch {
      if (status) status.textContent = msgs.unavailable;
    }
    btn.disabled = false;
  });
})();`;

function buildListDescription(list: SharedListData, en: boolean): string {
  const parts: string[] = [];
  if (list.ownerDisplayName) {
    parts.push(
      en ? `${list.ownerDisplayName} shared a list` : `${list.ownerDisplayName} 分享的清單`,
    );
  }
  if (list.items.length > 0) {
    parts.push(en ? `${list.items.length} places` : `${list.items.length} 個地點`);
  }
  if (list.note) {
    parts.push(list.note.replace(/\s+/g, " ").trim());
  } else if (list.items.length > 0) {
    parts.push(
      list.items
        .slice(0, 3)
        .map((item) => item.title)
        .join("、"),
    );
  }
  const joined = parts.join(" · ");
  if (joined) return truncateCodePoints(joined, 220);
  return en
    ? "Open this shared place list in Savvy — turn links into pins on your map."
    : "在 Savvy 開啟朋友分享的口袋清單，把連結直接存成地圖上的點。";
}

function collectListOgImage(list: SharedListData, supabaseHost?: string | null): string {
  const photos: string[] = [];
  for (const item of list.items) {
    for (const url of item.photoURLs) {
      photos.push(url);
      if (photos.length >= 6) break;
    }
    if (photos.length >= 6) break;
  }
  return safePublicOgImageUrl(photos, supabaseHost);
}

function renderEmailCaptureSection(en: boolean, resolvedCode: string | null): string {
  const hasShortCode = Boolean(resolvedCode && SHORT_CODE_RE.test(resolvedCode));
  const slug = hasShortCode
    ? `list-${resolvedCode!.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`.slice(0, 64)
    : "shared-list";
  const pagePath = hasShortCode ? `/list?c=${resolvedCode}` : "/explore";
  const copy = hasShortCode
    ? en
      ? "Not on iOS or installing later? Email yourself this list link + Friday’s ad-free Taipei spots radar."
      : "非 iOS 或晚點再裝？留 Email 把這份清單連結寄給自己＋每週五《台北無業配新店雷達》"
    : en
      ? "Not on iOS or installing later? Email yourself Savvy’s ad-free photo map link + Friday’s Taipei spots radar."
      : "非 iOS 或晚點再裝？留 Email 領 Savvy 實拍美食地圖連結＋每週五《台北無業配新店雷達》";
  const placeholder = en ? "you@example.com" : "輸入你的 Email";
  const submitLabel = hasShortCode
    ? en
      ? "Email list link"
      : "寄給我"
    : en
      ? "Send map link"
      : "免費領取";

  return `<section class="list-crm" aria-label="${en ? "Email updates" : "留 Email 領地圖"}">
      <p class="list-crm-copy">${escapeHtml(copy)}</p>
      <form class="list-crm-form" method="post" action="/api/test-list" data-savvy-list-crm data-source="shared-list" data-guide-slug="${escapeHtml(slug)}" data-page-path="${escapeHtml(pagePath)}" data-lang="${en ? "en" : "zh-Hant"}">
        <label class="sr-only" for="list-crm-email">Email</label>
        <input class="sr-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <input class="list-crm-input" id="list-crm-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="254" required placeholder="${escapeHtml(placeholder)}" />
        <button class="btn btn-primary list-crm-btn" type="submit">${escapeHtml(submitLabel)}</button>
      </form>
      <p class="list-crm-status" role="status" aria-live="polite" data-savvy-list-crm-status></p>
    </section>`;
}

function renderListDocument(doc: {
  en: boolean;
  title: string;
  ogTitle: string;
  description: string;
  canonicalUrl: string;
  ogImage: string;
  ogImageAlt: string;
  topbarRightHtml?: string;
  mainHtml: string;
  stickyBarHtml?: string;
}): string {
  const escTitle = escapeHtml(doc.title);
  const escOgTitle = escapeHtml(doc.ogTitle);
  const escDesc = escapeHtml(doc.description);
  const escImage = escapeHtml(doc.ogImage);
  const escAlt = escapeHtml(doc.ogImageAlt);
  const escCanonical = escapeHtml(doc.canonicalUrl);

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
  <link rel="icon" href="/icon.png" />
  <link rel="canonical" href="${escCanonical}" />
  <meta property="og:url" content="${escCanonical}" />
  <meta name="apple-itunes-app" content="${LIST_SMART_APP_BANNER_CONTENT}" />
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
  <style>${SHARED_PLACE_CSS}
${SHARED_LIST_EXTRA_CSS}</style>
</head>
<body${doc.stickyBarHtml ? ' class="has-list-sticky"' : ""}>
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="${SITE_ORIGIN}/">
        <img src="/icon.png" alt="Savvy" width="26" height="26" />
        <span>Savvy</span>
      </a>${doc.topbarRightHtml ? `\n      <div class="chips">${doc.topbarRightHtml}</div>` : ""}
    </header>
    ${doc.mainHtml}
  </main>${doc.stickyBarHtml ? `\n  ${doc.stickyBarHtml}` : ""}
  <script>${LIST_CRM_SCRIPT}</script>
</body>
</html>`;
}

function fallbackCardContent(
  kind: "empty" | "not_found" | "expired" | "invalid" | "error",
  en: boolean,
) {
  if (kind === "empty") {
    return {
      status: 200,
      title: en ? "Shared place lists | Savvy" : "分享口袋清單｜Savvy",
      heading: en ? "Turn shared links into walkable place lists" : "把朋友分享的清單直接存進地圖",
      body: en
        ? "Open any Savvy shared list link on iOS to preview every spot in App Clip or save the whole list to your private map."
        : "用 iPhone 開啟 Savvy 分享清單連結，即可透過 App Clip 預覽全部店家，或一鍵收進你的私人地圖。",
    };
  }
  if (kind === "expired") {
    return {
      status: 410,
      title: en ? "Shared list expired | Savvy" : "分享清單連結已過期｜Savvy",
      heading: en ? "This shared list link has expired" : "這個分享清單連結已過期",
      body: en
        ? "Ask your friend to share the list again from Savvy, or explore curated Taipei & Tokyo food maps below."
        : "請朋友從 Savvy 重新分享一次清單，或先逛逛 Savvy 的無業配美食地圖。",
    };
  }
  if (kind === "error") {
    return {
      status: 503,
      title: en ? "Temporarily unavailable | Savvy" : "暫時無法載入清單｜Savvy",
      heading: en ? "Could not load this shared list right now" : "暫時無法載入這份清單",
      body: en
        ? "Please refresh in a moment, open the link in Safari, or get Savvy for iOS."
        : "請稍後重新整理、改用 Safari 開啟此連結，或直接下載 Savvy iOS App。",
    };
  }
  return {
    status: 404,
    title: en ? "Shared list unavailable | Savvy" : "找不到這個分享清單｜Savvy",
    heading: en ? "This shared list link is unavailable" : "找不到這個分享清單連結",
    body: en
      ? "This list link may be too long, incomplete, or malformed. Ask your friend to re-share a short link from Savvy, or get Savvy for iOS below."
      : "清單連結可能過長、不完整或格式有誤。請朋友從 Savvy 重新分享短連結，或直接下載 Savvy iOS App 瀏覽無業配美食地圖。",
  };
}

export function renderSharedListHtml(options: RenderSharedListOptions): {
  status: number;
  html: string;
} {
  const en = prefersEnglish(options.acceptLanguage ?? "");
  const browser = detectInAppBrowser(options.userAgent ?? "");
  const baseAppStoreUrl = resolveAppStoreUrl(options.appStoreUrl);
  const testflightUrl = resolveTestFlightUrl(options.testflightUrl);
  const resolvedCode = options.resolution.kind === "ok" ? options.resolution.code : options.query.code;
  const includeValidatedData = options.resolution.kind === "ok" && !resolvedCode;
  const canonicalUrl = buildListCanonicalUrl(options.query, {
    resolvedCode,
    includeValidatedData,
  });
  const deepLinkUrl = buildSavvyListDeepLink(options.query, {
    resolvedCode,
    includeValidatedData,
  });
  const attributedAppStoreUrl = buildAttributedListAppStoreUrl(
    baseAppStoreUrl,
    options.query,
    resolvedCode,
    options.providerToken,
  );
  const inAppNotice = renderInAppBrowserNotice(browser, canonicalUrl, en, {
    lineBodyEn: "Open in Safari to preview this list in Savvy App Clip or save every spot in the app.",
    lineBodyZh: "切換到 Safari 即可用 Savvy App Clip 預覽或一鍵收藏整份清單。",
  });
  const emailCaptureHtml = renderEmailCaptureSection(en, resolvedCode);

  if (options.resolution.kind !== "ok") {
    const info = fallbackCardContent(options.resolution.kind, en);
    const mainHtml = `<article class="card">
      <h1>${escapeHtml(info.heading)}</h1>
      <p class="addr">${escapeHtml(info.body)}</p>
      <div class="actions">
        <a class="btn btn-primary" href="${escapeHtml(attributedAppStoreUrl)}" data-savvy-cta="app_store" data-cta-surface="shared_list_fallback" target="_blank" rel="noopener noreferrer">${
          en ? "Pre-Order on App Store" : "App Store 免費預購"
        }</a>
        <a class="btn btn-secondary" href="${escapeHtml(testflightUrl)}" data-savvy-cta="testflight" data-cta-surface="shared_list_fallback" target="_blank" rel="noopener noreferrer">${
          en ? "Try Today on TestFlight" : "TestFlight 立即試用"
        }</a>
        <a class="btn btn-secondary" href="${SITE_ORIGIN}/explore">${
          en ? "Explore Ad-Free Food Map" : "逛無業配創作者美食地圖"
        }</a>
      </div>
    </article>

    ${inAppNotice}

    ${emailCaptureHtml}

    <nav class="footer-links" aria-label="Savvy links">
      <a href="${SITE_ORIGIN}/earlyaccess">${en ? "Join iOS TestFlight" : "加入 TestFlight 搶先試用"}</a>
      <a href="${SITE_ORIGIN}/">${en ? "Savvy Home" : "回到 Savvy 首頁"}</a>
    </nav>`;

    return {
      status: info.status,
      html: renderListDocument({
        en,
        title: info.title,
        ogTitle: info.title,
        description: info.body,
        canonicalUrl,
        ogImage: DEFAULT_SHARE_OG_IMAGE_URL,
        ogImageAlt: "Savvy",
        mainHtml,
      }),
    };
  }

  const { list } = options.resolution;
  const description = buildListDescription(list, en);
  const ogImage = collectListOgImage(list, options.supabaseHost);
  const visibleItems = list.items.slice(0, VISIBLE_ITEM_LIMIT);
  const hiddenCount = Math.max(0, list.items.length - visibleItems.length);

  const topbarChips = [
    list.ownerDisplayName
      ? `<span class="chip"><span class="chip-dot" aria-hidden="true"></span>${escapeHtml(
          en ? `Shared by ${list.ownerDisplayName}` : `${list.ownerDisplayName} 分享`,
        )}</span>`
      : "",
    `<span class="chip">${escapeHtml(
      en ? `${list.items.length} places` : `${list.items.length} 個地點`,
    )}</span>`,
  ].join("");

  const noteBlock = list.note
    ? `<div class="section-box">
        <span class="section-label">${en ? "List note" : "清單說明"}</span>
        <span class="section-value">${escapeHtml(list.note)}</span>
      </div>`
    : "";

  const itemsHtml =
    visibleItems.length > 0
      ? `<ol class="list-items">${visibleItems
          .map((item) => {
            const metaParts = [
              item.category,
              item.rating !== null
                ? item.reviewCount
                  ? `★ ${item.rating.toFixed(1)} (${item.reviewCount})`
                  : `★ ${item.rating.toFixed(1)}`
                : null,
              item.subtitle || null,
            ].filter(Boolean);
            const mapsUrl = buildAppleMapsUrl({
              lat: item.lat,
              lng: item.lng,
              name: item.title,
              address: item.subtitle,
            });
            return `<li class="list-item">
              <div class="list-item-body">
                <span class="list-item-title">${escapeHtml(item.title)}</span>
                ${metaParts.length > 0 ? `<span class="list-item-sub">${escapeHtml(metaParts.join(" · "))}</span>` : ""}
                ${item.note ? `<span class="list-item-sub">${escapeHtml(item.note)}</span>` : ""}
              </div>
              <a class="list-item-map" href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer">${
                en ? "Maps ↗" : "地圖 ↗"
              }</a>
            </li>`;
          })
          .join("")}</ol>${
          hiddenCount > 0
            ? `<p class="list-more">${escapeHtml(
                en
                  ? `+ ${hiddenCount} more places inside Savvy`
                  : `還有 ${hiddenCount} 個地點，打開 Savvy 查看完整清單`,
              )}</p>`
            : ""
        }`
      : "";

  const mainHtml = `<article class="card">
      <h1>${escapeHtml(list.title)}</h1>
      ${noteBlock}
      ${itemsHtml}
      <div class="actions">
        <a class="btn btn-primary" href="${escapeHtml(deepLinkUrl)}">${
          en ? "Open List in Savvy" : "在 Savvy 中開啟清單"
        }</a>
        <a class="btn btn-secondary" href="${escapeHtml(attributedAppStoreUrl)}" data-savvy-cta="app_store" data-cta-surface="shared_list" target="_blank" rel="noopener noreferrer">${
          en ? "Pre-Order on App Store" : "App Store 免費預購"
        }</a>
        <a class="btn btn-secondary" href="${escapeHtml(testflightUrl)}" data-savvy-cta="testflight" data-cta-surface="shared_list" target="_blank" rel="noopener noreferrer">${
          en ? "Try Today on TestFlight" : "TestFlight 立即試用"
        }</a>
      </div>
    </article>

    ${inAppNotice}

    ${emailCaptureHtml}

    <nav class="footer-links" aria-label="Savvy links">
      <a href="${escapeHtml(attributedAppStoreUrl)}" data-savvy-cta="app_store" data-cta-surface="shared_list_footer" target="_blank" rel="noopener noreferrer">${
        en ? "App Store Pre-Order" : "App Store 免費預購"
      }</a>
      <a href="${escapeHtml(testflightUrl)}" data-savvy-cta="testflight" data-cta-surface="shared_list_footer" target="_blank" rel="noopener noreferrer">${
        en ? "Join iOS TestFlight" : "加入 TestFlight 搶先試用"
      }</a>
      <a href="${SITE_ORIGIN}/earlyaccess">${en ? "Early Access Info" : "測試與預購說明"}</a>
    </nav>`;

  const stickyBarHtml =
    list.items.length > 0
      ? `<aside class="list-sticky-bar" data-savvy-list-sticky aria-label="${
          en ? "Savvy quick actions" : "Savvy 快速行動列"
        }">
    <div class="list-sticky-inner">
      <p class="list-sticky-hook">${escapeHtml(
        en ? `Save all ${list.items.length} spots` : `把這 ${list.items.length} 家存進 Savvy`,
      )}</p>
      <div class="list-sticky-actions">
        <a class="list-sticky-btn list-sticky-btn-secondary" href="${escapeHtml(testflightUrl)}" data-savvy-cta="testflight" data-cta-surface="shared_list_sticky" target="_blank" rel="noopener noreferrer">${
          en ? "Try Beta" : "先試用"
        }</a>
        <a class="list-sticky-btn list-sticky-btn-primary" href="${escapeHtml(attributedAppStoreUrl)}" data-savvy-cta="app_store" data-cta-surface="shared_list_sticky" target="_blank" rel="noopener noreferrer">${
          en ? "Pre-Order" : "免費預購"
        }</a>
        <button class="list-sticky-dismiss" type="button" data-savvy-list-sticky-dismiss aria-label="${
          en ? "Dismiss bar" : "關閉行動列"
        }"><span aria-hidden="true">×</span></button>
      </div>
    </div>
  </aside>`
      : "";

  return {
    status: 200,
    html: renderListDocument({
      en,
      title: `${list.title}｜Savvy`,
      ogTitle: list.title,
      description,
      canonicalUrl,
      ogImage,
      ogImageAlt: list.title,
      topbarRightHtml: topbarChips,
      mainHtml,
      stickyBarHtml,
    }),
  };
}
