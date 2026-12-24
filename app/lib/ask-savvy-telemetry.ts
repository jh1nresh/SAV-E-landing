import type { SiteLang } from "../site";

export const ASK_SAVVY_EVENT_NAMES = Object.freeze([
  "ask_view",
  "ask_start",
  "ask_results",
  "ask_select",
  "ask_save_result",
  "ask_open_planner",
] as const);

export type AskSavvyEventName = (typeof ASK_SAVVY_EVENT_NAMES)[number];

export type AskSavvyEntryPoint = "home" | "guide" | "metro" | "threads";

export type AskSavvyResultCategory =
  | "ok"
  | "zero_results"
  | "saved"
  | "already_exists"
  | "partial"
  | "failed"
  | "cross_city_blocked"
  | "storage_blocked"
  | "trip_full"
  | "tile_degraded";

export interface AskSavvyTelemetryInput {
  event: AskSavvyEventName;
  locale: SiteLang;
  entry?: AskSavvyEntryPoint;
  scenarioCode?: string;
  totalCount?: number;
  mappedCount?: number;
  selectedCount?: number;
  addedCount?: number;
  alreadyExistsCount?: number;
  failedCount?: number;
  resultCategory?: AskSavvyResultCategory;
  ts?: number;
}

export interface AskSavvyTelemetryPayload {
  event: AskSavvyEventName;
  locale: SiteLang;
  entry: AskSavvyEntryPoint;
  scenario_code?: string;
  total_count?: number;
  mapped_count?: number;
  selected_count?: number;
  added_count?: number;
  already_exists_count?: number;
  failed_count?: number;
  result_category?: AskSavvyResultCategory;
  /** True at most once per session when added_count >= 1 (primary metric numerator). */
  effective_save?: boolean;
  ts: number;
}

const ALLOWED_EVENTS = new Set<string>(ASK_SAVVY_EVENT_NAMES);
const ALLOWED_ENTRIES = new Set<AskSavvyEntryPoint>(["home", "guide", "metro", "threads"]);
const ALLOWED_CATEGORIES = new Set<AskSavvyResultCategory>([
  "ok",
  "zero_results",
  "saved",
  "already_exists",
  "partial",
  "failed",
  "cross_city_blocked",
  "storage_blocked",
  "trip_full",
  "tile_degraded",
]);
const SCENARIO_CODE_RE = /^[a-z0-9_-]{1,48}$/;

export const ASK_SAVVY_EFFECTIVE_SAVE_SESSION_KEY = "savvy.ask.effective-save.v1";

let sessionEffectiveSaveRecorded = false;

function hasSessionEffectiveSaveRecorded(): boolean {
  if (sessionEffectiveSaveRecorded) return true;
  if (typeof window === "undefined") return false;
  try {
    if (window.sessionStorage?.getItem(ASK_SAVVY_EFFECTIVE_SAVE_SESSION_KEY) === "1") {
      sessionEffectiveSaveRecorded = true;
      return true;
    }
  } catch {
    // sessionStorage unavailable or blocked; fall back to in-memory flag.
  }
  return false;
}

function markSessionEffectiveSaveRecorded(): void {
  sessionEffectiveSaveRecorded = true;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage?.setItem(ASK_SAVVY_EFFECTIVE_SAVE_SESSION_KEY, "1");
  } catch {
    // sessionStorage unavailable or blocked; in-memory flag still guards current page.
  }
}

export function resetAskSavvySessionTelemetry(
  options: { clearSessionStorage?: boolean } = {},
): void {
  sessionEffectiveSaveRecorded = false;
  if (options.clearSessionStorage === false || typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage?.removeItem(ASK_SAVVY_EFFECTIVE_SAVE_SESSION_KEY);
  } catch {
    // Ignore blocked sessionStorage.
  }
}

function sanitizeCount(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  return Math.max(0, Math.floor(raw));
}

function sanitizeScenarioCode(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().toLowerCase();
  return SCENARIO_CODE_RE.test(trimmed) ? trimmed : undefined;
}

function sanitizeBeaconUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (/[\u0000-\u001f\u007f\s"'<>]/.test(trimmed)) return null;
  if (trimmed.startsWith("/")) {
    return trimmed.startsWith("//") || trimmed.includes("\\") ? null : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Builds a strict privacy-safe Ask Savvy telemetry payload.
 * Never includes free-text, coordinates, audio, full URLs, or private trip contents,
 * and never duplicates App Store attribution events.
 */
export function buildAskSavvyTelemetryEvent(
  input: AskSavvyTelemetryInput,
): AskSavvyTelemetryPayload {
  if (!ALLOWED_EVENTS.has(input.event)) {
    throw new Error(`Unsupported Ask Savvy telemetry event: ${String(input.event)}`);
  }

  const entry: AskSavvyEntryPoint =
    input.entry && ALLOWED_ENTRIES.has(input.entry) ? input.entry : "home";
  const scenarioCode = sanitizeScenarioCode(input.scenarioCode);
  const totalCount = sanitizeCount(input.totalCount);
  const mappedCount = sanitizeCount(input.mappedCount);
  const selectedCount = sanitizeCount(input.selectedCount);
  const addedCount = sanitizeCount(input.addedCount);
  const alreadyExistsCount = sanitizeCount(input.alreadyExistsCount);
  const failedCount = sanitizeCount(input.failedCount);
  const resultCategory =
    input.resultCategory && ALLOWED_CATEGORIES.has(input.resultCategory)
      ? input.resultCategory
      : undefined;

  let effectiveSave: boolean | undefined;
  if (input.event === "ask_save_result") {
    if ((addedCount ?? 0) >= 1 && !hasSessionEffectiveSaveRecorded()) {
      markSessionEffectiveSaveRecorded();
      effectiveSave = true;
    } else {
      effectiveSave = false;
    }
  }

  const ts = typeof input.ts === "number" && Number.isFinite(input.ts) ? input.ts : Date.now();

  return {
    event: input.event,
    locale: input.locale,
    entry,
    ...(scenarioCode ? { scenario_code: scenarioCode } : {}),
    ...(totalCount !== undefined ? { total_count: totalCount } : {}),
    ...(mappedCount !== undefined ? { mapped_count: mappedCount } : {}),
    ...(selectedCount !== undefined ? { selected_count: selectedCount } : {}),
    ...(addedCount !== undefined ? { added_count: addedCount } : {}),
    ...(alreadyExistsCount !== undefined ? { already_exists_count: alreadyExistsCount } : {}),
    ...(failedCount !== undefined ? { failed_count: failedCount } : {}),
    ...(resultCategory ? { result_category: resultCategory } : {}),
    ...(effectiveSave !== undefined ? { effective_save: effectiveSave } : {}),
    ts,
  };
}

/**
 * Resolves the sanitized funnel beacon URL in strict priority order:
 * 1. Explicit `options.beaconUrl`
 * 2. `<meta name="savvy-funnel-beacon">` content
 * 3. `process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL` (or legacy alias `NEXT_PUBLIC_FUNNEL_BEACON_URL`)
 * Returns `null` when all sources are unset, blank, or invalid (no-op).
 */
export function resolveAskSavvyBeaconUrl(
  options: { beaconUrl?: string } = {},
): string | null {
  const fromOption = sanitizeBeaconUrl(options.beaconUrl);
  if (fromOption) return fromOption;

  const metaContent =
    typeof document !== "undefined"
      ? document.querySelector<HTMLMetaElement>('meta[name="savvy-funnel-beacon"]')?.content
      : undefined;
  const fromMeta = sanitizeBeaconUrl(metaContent);
  if (fromMeta) return fromMeta;

  const envPrimary =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_SAVVY_FUNNEL_BEACON_URL
      : undefined;
  const fromEnvPrimary = sanitizeBeaconUrl(envPrimary);
  if (fromEnvPrimary) return fromEnvPrimary;

  const envAlias =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_FUNNEL_BEACON_URL
      : undefined;
  return sanitizeBeaconUrl(envAlias);
}

function sendNonBlockingAskBeacon(url: string, serialized: string): void {
  const sameOrigin = url.startsWith("/");
  let sent = false;
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      const blob = new Blob([serialized], {
        type: sameOrigin ? "application/json" : "text/plain",
      });
      sent = navigator.sendBeacon(url, blob);
    } catch {
      sent = false;
    }
  }
  if (!sent && typeof fetch === "function") {
    try {
      void fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": sameOrigin ? "application/json" : "text/plain",
        },
        body: serialized,
        keepalive: true,
        credentials: sameOrigin ? "same-origin" : "omit",
      }).catch(() => {
        // Non-blocking best-effort beacon; never surface unhandled rejections.
      });
    } catch {
      // Non-blocking best-effort beacon.
    }
  }
}

/**
 * Emits a privacy-safe Ask Savvy telemetry event via CustomEvent (`savvy:ask_event`),
 * optional `window.dataLayer`, and optional configured funnel beacon (non-blocking).
 */
export function emitAskSavvyTelemetry(
  input: AskSavvyTelemetryInput,
  options: { beaconUrl?: string } = {},
): AskSavvyTelemetryPayload {
  const payload = buildAskSavvyTelemetryEvent(input);

  if (typeof window === "undefined") {
    return payload;
  }

  try {
    if (typeof CustomEvent === "function") {
      window.dispatchEvent(
        new CustomEvent<AskSavvyTelemetryPayload>("savvy:ask_event", {
          detail: payload,
        }),
      );
    }
  } catch {
    // Telemetry must never break user interactions.
  }

  try {
    const win = window as unknown as { dataLayer?: unknown[] };
    if (Array.isArray(win.dataLayer)) {
      win.dataLayer.push(payload);
    }
  } catch {
    // Ignore dataLayer push issues.
  }

  try {
    const beaconUrl = resolveAskSavvyBeaconUrl(options);
    if (beaconUrl) {
      sendNonBlockingAskBeacon(beaconUrl, JSON.stringify(payload));
    }
  } catch {
    // Non-blocking best-effort beacon.
  }

  return payload;
}
