import { createHash } from "node:crypto";
import {
  confirmationHtml,
  confirmationSubject,
  confirmationTextFor,
  normalizeSameOriginPagePath,
} from "./test-list-email.mjs";

const acceptedProperty = "savvy_test_confirmation";
// Resend retains send idempotency keys for 24 hours. Leave room for clock skew.
const safeRetryWindow = 23 * 60 * 60 * 1000;

export function normalizeSignupAttribution(input) {
  if (!input || typeof input !== "object") return null;
  const rawCity = typeof input.city === "string" ? input.city.trim().replace(/\s+/g, " ") : "";
  const city = rawCity && rawCity.length <= 48 && /^[\p{L}\p{N}_ -]+$/u.test(rawCity) ? rawCity : undefined;
  const rawSlug = typeof input.guideSlug === "string" ? input.guideSlug.trim().toLowerCase() : "";
  const guideSlug =
    rawSlug && rawSlug.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawSlug) ? rawSlug : undefined;
  const rawSource = typeof input.source === "string" ? input.source.trim().toLowerCase() : "";
  const source =
    rawSource && rawSource.length <= 48 && /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(rawSource)
      ? rawSource
      : undefined;
  const ALLOWED_LANGS = new Set(["zh-Hant", "zh-Hans", "en", "ja", "ko"]);
  const lang = typeof input.lang === "string" && ALLOWED_LANGS.has(input.lang) ? input.lang : undefined;
  const pagePath = normalizeSameOriginPagePath(input.pagePath) ?? undefined;
  if (!city && !guideSlug && !source && !lang && !pagePath) return null;
  return {
    ...(city ? { city } : {}),
    ...(guideSlug ? { guideSlug } : {}),
    ...(source ? { source } : {}),
    ...(lang ? { lang } : {}),
    ...(pagePath ? { pagePath } : {}),
  };
}

export function createSignupRateLimiter({
  maxPerWindow = 6,
  windowMs = 60_000,
  maxEntries = 1000,
} = {}) {
  const recent = new Map();
  return function allowedRequest(ip, now = Date.now()) {
    if (!Number.isFinite(maxPerWindow) || maxPerWindow <= 0) return false;
    for (const [key, entry] of recent) {
      if (entry.expires <= now) recent.delete(key);
    }
    const entry = recent.get(ip);
    if (entry) return ++entry.count <= maxPerWindow;
    if (maxEntries > 0) {
      if (recent.size >= maxEntries) {
        const oldestKey = recent.keys().next().value;
        if (oldestKey !== undefined) recent.delete(oldestKey);
      }
      recent.set(ip, { count: 1, expires: now + windowMs });
    }
    return true;
  };
}

export function testListConfig(env) {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.SAVVY_TEST_LIST_FROM?.trim();
  const segment = env.SAVVY_TEST_LIST_SEGMENT?.trim();
  const replyTo = env.SAVVY_TEST_LIST_REPLY_TO?.trim();
  const appStoreUrl = env.NEXT_PUBLIC_APP_STORE_URL?.trim();
  const testflightUrl = env.NEXT_PUBLIC_TESTFLIGHT_URL?.trim();
  return apiKey && from && segment
    ? {
        apiKey,
        from,
        segment,
        ...(replyTo ? { replyTo } : {}),
        ...(appStoreUrl ? { appStoreUrl } : {}),
        ...(testflightUrl ? { testflightUrl } : {}),
      }
    : null;
}

function toContactAttributionProperties(attribution) {
  if (!attribution) return null;
  const props = {};
  if (attribution.city) props.savvy_signup_city = attribution.city;
  if (attribution.guideSlug) props.savvy_signup_guide = attribution.guideSlug;
  if (attribution.source) props.savvy_signup_source = attribution.source;
  if (attribution.lang) props.savvy_signup_lang = attribution.lang;
  return Object.keys(props).length > 0 ? props : null;
}

export async function registerForTesting(
  email,
  config,
  request = fetch,
  now = Date.now,
  attribution = null,
) {
  const path = `/contacts/${encodeURIComponent(email)}`;
  const attributionProps = toContactAttributionProperties(attribution);
  const pagePath = normalizeSameOriginPagePath(attribution?.pagePath);

  function emailIdempotencyKey() {
    if (pagePath) {
      const pageDigest = createHash("sha256")
        .update(`${config.segment}/${email}/${pagePath}`)
        .digest("hex");
      return `savvy-page-link/${pageDigest}`;
    }
    const digest = createHash("sha256").update(`${config.segment}/${email}`).digest("hex");
    return `savvy-test-list/${digest}`;
  }

  function buildEmailPayload() {
    return {
      from: config.from,
      to: [email],
      subject: confirmationSubject,
      html: confirmationHtml(undefined, {
        testflightUrl: config.testflightUrl,
        appStoreUrl: config.appStoreUrl,
        ...(pagePath ? { pagePath } : {}),
      }),
      text: confirmationTextFor(config.testflightUrl, config.appStoreUrl, pagePath),
      ...(config.replyTo ? { reply_to: config.replyTo } : {}),
    };
  }

  async function resend(path, method = "GET", body, idempotencyKey) {
    const headers = { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" };
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    return request(`https://api.resend.com${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  }

  async function patchContactProperties(baseProperties) {
    if (!attributionProps) {
      return resend(path, "PATCH", { properties: baseProperties });
    }
    const merged = await resend(path, "PATCH", {
      properties: { ...baseProperties, ...attributionProps },
    });
    if (merged.ok || ![400, 422].includes(merged.status)) return merged;
    // Fall back to the required confirmation marker if optional attribution
    // properties have not been provisioned in the Resend workspace yet.
    return resend(path, "PATCH", { properties: baseProperties });
  }

  let contact = await resend(path);
  if (contact.status === 404) {
    const created = await resend("/contacts", "POST", { email, segments: [{ id: config.segment }] });
    if (!created.ok) {
      if (![409, 422].includes(created.status)) throw new Error("contact_create");
      // A parallel submit can create the contact between the lookup and insert.
      contact = await resend(path);
      if (!contact.ok) throw new Error("contact_create");
    }
  }

  const pendingPrefix = `pending/${config.segment}/`;
  let pendingSince = null;
  if (contact.ok) {
    const profile = await contact.json();
    const marker = profile.properties?.[acceptedProperty]?.value;
    const membership = `${path}/segments`;
    const added = await resend(`${membership}/${encodeURIComponent(config.segment)}`, "POST");
    if (!added.ok) {
      const memberships = await resend(membership);
      if (!memberships.ok || !(await memberships.json()).data?.some(item => item.id === config.segment)) {
        throw new Error("segment_add");
      }
    }
    if (marker === config.segment) {
      if (attributionProps) {
        await resend(path, "PATCH", { properties: attributionProps }).catch(() => {});
      }
      if (!pagePath) {
        return "confirmed";
      }
      // Returning confirmed subscriber requesting a specific map/guide/list page:
      // deliver that page link with an idempotency key scoped to (segment, email, pagePath)
      // instead of swallowing the request under the one-time signup confirmation marker.
      try {
        const receipt = await resend(
          "/emails",
          "POST",
          buildEmailPayload(),
          emailIdempotencyKey(),
        );
        if (!receipt.ok || !(await receipt.json()).id) return "confirmation_pending";
        return "confirmed";
      } catch {
        return "confirmation_pending";
      }
    }
    if (typeof marker === "string" && marker.startsWith(pendingPrefix)) pendingSince = Number(marker.slice(pendingPrefix.length));
  } else if (contact.status !== 404) {
    throw new Error("contact_lookup");
  }

  try {
    if (pendingSince === null) {
      // Reserve a retry window before sending. A timed-out or unrecorded send
      // may have reached Resend, so it must never be replayed outside that window.
      const pending = await patchContactProperties({ [acceptedProperty]: pendingPrefix + now() });
      if (!pending.ok) return "confirmation_pending";
    } else if (!pagePath && (!Number.isSafeInteger(pendingSince) || now() - pendingSince >= safeRetryWindow)) {
      // Only gate the one-time generic signup confirmation on the segment-wide 23h window;
      // page-specific map-link requests use their own per-(segment, email, pagePath) key.
      return "confirmation_unknown";
    }
    const receipt = await resend("/emails", "POST", buildEmailPayload(), emailIdempotencyKey());
    if (!receipt.ok || !(await receipt.json()).id) return "confirmation_pending";
    await patchContactProperties({ [acceptedProperty]: config.segment }).catch(() => {});
    return "confirmed";
  } catch {
    return "confirmation_pending";
  }
}
