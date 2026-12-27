import {
  createClickRateLimiter,
  isSuspiciousOutboundHeaders,
} from "../../../lib/affiliate-clicks.mjs";
import { resolveAffiliateOutboundTarget } from "../../../lib/affiliate-outbound.mjs";

const BASE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "origin-when-cross-origin",
};

const allowedRedirect = createClickRateLimiter({ maxPerWindow: 30, windowMs: 60_000 });

export function HEAD() {
  return new Response(null, {
    status: 405,
    headers: { ...BASE_HEADERS, Allow: "GET" },
  });
}

export function POST() {
  return new Response(null, {
    status: 405,
    headers: { ...BASE_HEADERS, Allow: "GET" },
  });
}

export function GET(request: Request) {
  const suspicion = isSuspiciousOutboundHeaders({
    userAgent: request.headers.get("User-Agent"),
    purpose: request.headers.get("Purpose") ?? request.headers.get("X-Purpose"),
    secPurpose: request.headers.get("Sec-Purpose"),
    xMoz: request.headers.get("X-Moz"),
    secFetchSite: request.headers.get("Sec-Fetch-Site"),
    secFetchMode: request.headers.get("Sec-Fetch-Mode"),
    secFetchDest: request.headers.get("Sec-Fetch-Dest"),
  });
  if (suspicion) {
    return Response.json(
      { ok: false, error: "blocked", reason: suspicion },
      { status: 403, headers: BASE_HEADERS },
    );
  }

  const ip =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown";
  if (!allowedRedirect(ip)) {
    return Response.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: BASE_HEADERS },
    );
  }

  const url = new URL(request.url);
  const destination = resolveAffiliateOutboundTarget({
    merchant: url.searchParams.get("merchant") ?? "",
    subId: url.searchParams.get("sub_id") ?? "",
    rawTarget: url.searchParams.get("u") ?? "",
  });
  if (!destination) {
    return Response.json(
      { ok: false, error: "invalid_target" },
      { status: 400, headers: BASE_HEADERS },
    );
  }

  return new Response(null, {
    status: 302,
    headers: {
      ...BASE_HEADERS,
      Location: destination,
    },
  });
}
