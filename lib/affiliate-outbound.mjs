import {
  TRAVELPAYOUTS_PROGRAMS,
  buildTravelpayoutsLink,
  decorateTripcomDirectUrl,
  isProgramActive,
} from "./affiliates-url.mjs";

const SUB_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;
const UNSAFE_URL_CHARS_RE = /[\u0000-\u001f\u007f\u200b-\u200d\ufeff\\]/;

/**
 * Exact allowlist of registrable destination domains per affiliate merchant.
 * Prevents open-redirect abuse on `/api/out`.
 */
export const MERCHANT_ALLOWED_HOSTS = Object.freeze({
  klook: Object.freeze(["klook.com"]),
  tripcom: Object.freeze(["trip.com"]),
  kkday: Object.freeze(["kkday.com"]),
  airalo: Object.freeze(["airalo.com"]),
  tiqets: Object.freeze(["tiqets.com"]),
  gocity: Object.freeze(["gocity.com"]),
  radicalstorage: Object.freeze(["radicalstorage.com"]),
  welcomepickups: Object.freeze(["welcomepickups.com"]),
  getyourguide: Object.freeze(["getyourguide.com"]),
  agoda: Object.freeze(["agoda.com"]),
});

/**
 * Validates that `candidateUrl` uses HTTPS, has no embedded credentials, has a
 * non-opaque origin, and belongs to one of the exact allowlisted registrable
 * domains for `merchant`.
 */
export function isAllowedMerchantTargetUrl(candidateUrl, merchant) {
  if (typeof candidateUrl !== "string" || typeof merchant !== "string") return null;
  const trimmed = candidateUrl.trim();
  if (trimmed.length < 8 || trimmed.length > 1000) return null;
  if (UNSAFE_URL_CHARS_RE.test(trimmed)) return null;
  const normalizedMerchant = merchant.trim().toLowerCase();
  if (!Object.hasOwn(MERCHANT_ALLOWED_HOSTS, normalizedMerchant)) return null;
  const allowedDomains = MERCHANT_ALLOWED_HOSTS[normalizedMerchant];

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.origin === "null") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port) return null;

  const host = parsed.hostname.toLowerCase();
  const matches = allowedDomains.some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
  if (!matches) return null;
  return parsed.toString();
}

/**
 * Converts a canonical affiliate href (either `https://tp.media/r?...` or a
 * direct merchant URL like `https://tw.trip.com/hotels/detail/...`) into a
 * same-origin `/api/out?...` redirect path so raw `tp.media` URLs are never
 * emitted in SSR HTML for crawlers to scrape and trigger.
 */
export function buildAffiliateOutboundHref({ href, merchant, subId }) {
  if (typeof href !== "string" || !href.trim()) return href;
  const normalizedMerchant =
    typeof merchant === "string" ? merchant.trim().toLowerCase() : "";
  const normalizedSubId = typeof subId === "string" ? subId.trim() : "";
  if (!Object.hasOwn(MERCHANT_ALLOWED_HOSTS, normalizedMerchant) || !SUB_ID_RE.test(normalizedSubId)) {
    return href;
  }

  let parsed;
  try {
    parsed = new URL(href.trim());
  } catch {
    return href;
  }
  if (parsed.protocol !== "https:" || parsed.origin === "null") return href;

  let targetUrl = null;
  let effectiveSubId = normalizedSubId;
  const host = parsed.hostname.toLowerCase();
  if (host === "tp.media" && parsed.pathname.replace(/\/+$/, "") === "/r") {
    const rawInner = parsed.searchParams.get("u") ?? "";
    targetUrl = isAllowedMerchantTargetUrl(rawInner, normalizedMerchant);
    const paramSub = (parsed.searchParams.get("sub_id") ?? "").trim();
    if (paramSub && SUB_ID_RE.test(paramSub)) {
      effectiveSubId = paramSub;
    }
  } else {
    targetUrl = isAllowedMerchantTargetUrl(parsed.toString(), normalizedMerchant);
  }

  if (!targetUrl) return href;

  const params = new URLSearchParams();
  params.set("merchant", normalizedMerchant);
  params.set("sub_id", effectiveSubId);
  params.set("u", targetUrl);
  return `/api/out?${params.toString()}`;
}

/**
 * Validates `/api/out` parameters and reconstructs the canonical external
 * affiliate destination URL server-side using fixed program constants.
 */
export function resolveAffiliateOutboundTarget({ merchant, subId, rawTarget }) {
  if (typeof merchant !== "string" || typeof subId !== "string" || typeof rawTarget !== "string") {
    return null;
  }
  const normalizedMerchant = merchant.trim().toLowerCase();
  const normalizedSubId = subId.trim();
  if (!SUB_ID_RE.test(normalizedSubId)) return null;

  const validatedTarget = isAllowedMerchantTargetUrl(rawTarget, normalizedMerchant);
  if (!validatedTarget) return null;

  const program = Object.hasOwn(TRAVELPAYOUTS_PROGRAMS, normalizedMerchant)
    ? TRAVELPAYOUTS_PROGRAMS[normalizedMerchant]
    : null;
  if (program && isProgramActive(normalizedMerchant)) {
    return buildTravelpayoutsLink({
      programId: program.id,
      targetUrl: validatedTarget,
      subId: normalizedSubId,
    });
  }
  if (normalizedMerchant === "tripcom") {
    return decorateTripcomDirectUrl(validatedTarget, normalizedSubId);
  }
  return validatedTarget;
}

/**
 * Extracts and resolves a same-origin `/api/out?...` URL (relative or absolute)
 * back to its canonical external affiliate URL for click telemetry validation.
 */
export function resolveOutboundHrefIfLocal(rawHref, expectedMerchant, expectedSubId) {
  if (typeof rawHref !== "string") return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = trimmed.startsWith("/")
      ? new URL(trimmed, "https://savvy.jeezlabs.io")
      : new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.pathname !== "/api/out") return null;
  const merchant = (parsed.searchParams.get("merchant") ?? "").trim().toLowerCase();
  const subId = (parsed.searchParams.get("sub_id") ?? "").trim();
  const rawTarget = parsed.searchParams.get("u") ?? "";
  if (expectedMerchant && merchant !== expectedMerchant) return null;
  if (expectedSubId && subId !== expectedSubId) return null;
  return resolveAffiliateOutboundTarget({ merchant, subId, rawTarget });
}
