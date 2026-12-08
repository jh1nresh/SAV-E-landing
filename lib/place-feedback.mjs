import { safeTruncate } from "./social-places-filter.mjs";

export const ALLOWED_FEEDBACK_SIGNALS = [
  "suspected_ad_shill",
  "place_closed",
  "coord_wrong",
  "foreign_card_ok",
  "foreign_card_failed",
  "english_menu_ok",
  "helpful_consensus",
];

const SIGNAL_SET = new Set(ALLOWED_FEEDBACK_SIGNALS);
const STORAGE_KEY = "savvy.place_feedback.v1";

const DATE_COMPACT_RE = /^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/;
const DATE_SEPARATED_RE = /^(?:19|20)\d{2}[-.](?:0[1-9]|1[0-2])[-.](?:0[1-9]|[12]\d|3[01])$/;
const YEAR_RANGE_RE = /^(?:19|20)\d{2}\s*[–—-]\s*(?:19|20)\d{2}$/;

function redactPhoneMatch(match) {
  const trimmed = match.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 8) return match;
  if (
    !trimmed.startsWith("+") &&
    (DATE_COMPACT_RE.test(trimmed) ||
      DATE_SEPARATED_RE.test(trimmed) ||
      YEAR_RANGE_RE.test(trimmed))
  ) {
    return match;
  }
  return "[redacted]";
}

export function scrubFeedbackReason(value) {
  if (typeof value !== "string") return null;
  let clean = value
    .normalize("NFKC")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[redacted]")
    .replace(
      /(?:\+\d{1,3}[\s.–—-]?)?(?:\(\d{1,4}\)[\s.–—-]?)?(?:\d{8,13}|\d{2,5}(?:[\s.–—-]\d{1,6}){1,3})(?!\d)/g,
      redactPhoneMatch,
    )
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return null;
  return safeTruncate(clean, 160);
}

export function buildFeedbackPayload({
  signalType,
  socialLinkId = null,
  reasonText = null,
}) {
  if (typeof signalType !== "string" || !SIGNAL_SET.has(signalType)) {
    throw new Error(`Unsupported feedback signal_type: ${String(signalType)}`);
  }
  const cleanLinkId =
    typeof socialLinkId === "string" && socialLinkId.trim()
      ? socialLinkId.trim()
      : null;
  const cleanReason = scrubFeedbackReason(reasonText);

  return {
    signal_type: signalType,
    social_link_id: cleanLinkId,
    client_surface: "web_explore",
    reason_text: cleanReason,
  };
}

function readStorageMap() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function readRecordedSignals(savvyPlaceId) {
  if (!savvyPlaceId) return [];
  const store = readStorageMap();
  const list = Object.hasOwn(store, savvyPlaceId) ? store[savvyPlaceId] : null;
  if (!Array.isArray(list)) return [];
  return list.filter((item) => typeof item === "string" && SIGNAL_SET.has(item));
}

export function recordLocalSignal(savvyPlaceId, signalType) {
  if (typeof window === "undefined" || !savvyPlaceId || !SIGNAL_SET.has(signalType)) {
    return false;
  }
  try {
    const store = readStorageMap();
    const current =
      Object.hasOwn(store, savvyPlaceId) && Array.isArray(store[savvyPlaceId])
        ? store[savvyPlaceId]
        : [];
    if (current.includes(signalType)) return true;
    store[savvyPlaceId] = [...current, signalType].slice(-10);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return false;
  } catch {
    return false;
  }
}

function resolveApiBaseUrl(overrideBase) {
  const raw =
    typeof overrideBase === "string"
      ? overrideBase
      : typeof process !== "undefined"
        ? process.env.NEXT_PUBLIC_SAVVY_API_URL
        : "";
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export async function submitPlaceFeedback({
  savvyPlaceId,
  signalType,
  socialLinkId = null,
  reasonText = null,
  apiBaseUrl,
}) {
  if (typeof savvyPlaceId !== "string" || !savvyPlaceId.startsWith("svp_")) {
    return { ok: false, accepted: false, deduplicated: false, mode: "invalid" };
  }
  const payload = buildFeedbackPayload({ signalType, socialLinkId, reasonText });
  if (readRecordedSignals(savvyPlaceId).includes(signalType)) {
    return { ok: true, accepted: true, deduplicated: true, mode: "local" };
  }

  const base = resolveApiBaseUrl(apiBaseUrl);
  if (!base || typeof fetch !== "function") {
    recordLocalSignal(savvyPlaceId, signalType);
    return { ok: true, accepted: true, deduplicated: false, mode: "local" };
  }

  try {
    const response = await fetch(
      `${base}/public/v0/places/${encodeURIComponent(savvyPlaceId)}/feedback`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal:
          typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
            ? AbortSignal.timeout(5000)
            : undefined,
      },
    );
    if (!response.ok) {
      return { ok: false, accepted: false, deduplicated: false, mode: "error" };
    }
    const data = await response.json().catch(() => null);
    const accepted = data?.accepted !== false;
    if (!accepted) {
      return {
        ok: false,
        accepted: false,
        deduplicated: Boolean(data?.deduplicated),
        mode: "error",
      };
    }
    recordLocalSignal(savvyPlaceId, signalType);
    return {
      ok: true,
      accepted: true,
      deduplicated: Boolean(data?.deduplicated),
      mode: "remote",
    };
  } catch {
    return { ok: false, accepted: false, deduplicated: false, mode: "error" };
  }
}
