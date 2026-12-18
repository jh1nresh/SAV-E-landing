import { SITE_ORIGIN } from "./site-content";

const titles = {
  400: "Bad Request",
  404: "Not Found",
  405: "Method Not Allowed",
  429: "Too Many Requests",
} as const;

export const PUBLIC_API_VERSION = "2026-12";
export const PUBLIC_API_RATE_LIMIT_MAX = 120;
export const PUBLIC_API_RATE_LIMIT_WINDOW_MS = 60_000;
export const PUBLIC_API_RATE_LIMIT_WINDOW_SECONDS = Math.round(
  PUBLIC_API_RATE_LIMIT_WINDOW_MS / 1000,
);
export const PUBLIC_API_RATE_LIMIT_POLICY = `${PUBLIC_API_RATE_LIMIT_MAX};w=${PUBLIC_API_RATE_LIMIT_WINDOW_SECONDS}`;

// Safe for both CDN-cached (public, s-maxage=300) and uncached responses.
// Caller-specific mutable quota state (RateLimit: limit=..., remaining=..., reset=...)
// is ONLY attached to uncached (no-store) and 429 responses so shared CDN caches
// never leak one caller's quota state to another or advertise fictitious counts.
export const PUBLIC_API_STANDARD_HEADERS: Record<string, string> = {
  "API-Version": PUBLIC_API_VERSION,
  "RateLimit-Policy": PUBLIC_API_RATE_LIMIT_POLICY,
  "Link": `<${SITE_ORIGIN}/openapi.json>; rel="service-desc", <${SITE_ORIGIN}/docs>; rel="service-doc"`,
};

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
  policyHeader: string;
  rateLimitHeader: string;
}

export interface RateLimiterOptions {
  maxPerWindow?: number;
  windowMs?: number;
  maxEntries?: number;
  now?: () => number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export function extractRateLimitClientKey(request?: Request): string {
  if (!request) return "unknown";
  // Prefer Vercel's trusted platform header first (matching affiliate-click & test-list routes)
  // so callers cannot bypass quotas by rotating spoofable headers like cf-connecting-ip.
  const candidates = [
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0],
    request.headers.get("x-forwarded-for")?.split(",")[0],
    request.headers.get("x-real-ip"),
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const cleaned = raw.replace(/[\r\n\t\0]/g, "").trim().slice(0, 64);
    if (cleaned.length > 0) return cleaned;
  }
  return "unknown";
}

export function createPublicApiRateLimiter(options: RateLimiterOptions = {}) {
  const maxPerWindow = options.maxPerWindow ?? PUBLIC_API_RATE_LIMIT_MAX;
  const windowMs = options.windowMs ?? PUBLIC_API_RATE_LIMIT_WINDOW_MS;
  const maxEntries = options.maxEntries ?? 4096;
  const nowFn = options.now ?? (() => Date.now());
  const windowSeconds = Math.max(1, Math.round(windowMs / 1000));
  const policyHeader = `${maxPerWindow};w=${windowSeconds}`;
  const buckets = new Map<string, RateBucket>();

  function sweepAndBound(now: number) {
    if (buckets.size < maxEntries) return;
    for (const [k, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(k);
    }
    while (buckets.size >= maxEntries) {
      const oldest = buckets.keys().next().value;
      if (oldest === undefined) break;
      buckets.delete(oldest);
    }
  }

  function consume(clientKey: string): RateLimitDecision {
    const now = nowFn();
    let bucket = buckets.get(clientKey);
    if (!bucket || bucket.resetAt <= now) {
      if (!bucket) sweepAndBound(now);
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(clientKey, bucket);
    }

    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    if (bucket.count >= maxPerWindow) {
      return {
        allowed: false,
        limit: maxPerWindow,
        remaining: 0,
        resetSeconds,
        policyHeader,
        rateLimitHeader: `limit=${maxPerWindow}, remaining=0, reset=${resetSeconds}`,
      };
    }

    bucket.count += 1;
    const remaining = Math.max(0, maxPerWindow - bucket.count);
    return {
      allowed: true,
      limit: maxPerWindow,
      remaining,
      resetSeconds,
      policyHeader,
      rateLimitHeader: `limit=${maxPerWindow}, remaining=${remaining}, reset=${resetSeconds}`,
    };
  }

  return {
    consume,
    reset: () => buckets.clear(),
    size: () => buckets.size,
  };
}

const defaultPublicApiLimiter = createPublicApiRateLimiter();

export function resetPublicApiRateLimiter() {
  defaultPublicApiLimiter.reset();
}

export function enforcePublicApiRateLimit(
  request?: Request,
  extraHeaders?: Record<string, string>,
): { ok: true; decision: RateLimitDecision; dynamicHeaders: Record<string, string> } | { ok: false; response: Response } {
  const key = extractRateLimitClientKey(request);
  const decision = defaultPublicApiLimiter.consume(key);
  const dynamicHeaders: Record<string, string> = {
    "RateLimit-Policy": decision.policyHeader,
    "RateLimit": decision.rateLimitHeader,
  };
  if (!decision.allowed) {
    return {
      ok: false,
      response: publicProblem(
        429,
        "rate_limit_exceeded",
        `Rate limit of ${decision.limit} requests per ${PUBLIC_API_RATE_LIMIT_WINDOW_SECONDS} seconds exceeded.`,
        `Wait ${decision.resetSeconds} seconds (see Retry-After header) before retrying.`,
        {
          ...extraHeaders,
          ...dynamicHeaders,
          "Retry-After": String(decision.resetSeconds),
        },
      ),
    };
  }
  return { ok: true, decision, dynamicHeaders };
}

export function publicProblem(
  status: keyof typeof titles,
  code: string,
  detail: string,
  hint: string,
  headers?: Record<string, string>,
) {
  return Response.json({ type: "about:blank", title: titles[status], status, code, detail, hint }, {
    status,
    headers: {
      ...PUBLIC_API_STANDARD_HEADERS,
      ...headers,
      "Content-Type": "application/problem+json",
      "Cache-Control": "no-store",
    },
  });
}

export const publicPathPattern = /^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*)?$/;
