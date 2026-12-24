import {
  affiliateClickSupabaseConfig,
  createClickRateLimiter,
  insertAffiliateClick,
  isSuspiciousClickHeaders,
  normalizeAffiliateClick,
} from "../../../lib/affiliate-clicks.mjs";

const noStore = { "Cache-Control": "private, no-store" };
const MAX_BODY_BYTES = 4096;
const allowedClick = createClickRateLimiter();

async function readClickPayload(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let content = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(content + decoder.decode());
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      content += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  }
}

export function GET() {
  return new Response(null, {
    status: 405,
    headers: { ...noStore, Allow: "POST" },
  });
}

export async function POST(request: Request) {
  const host = request.headers.get("Host");
  const scheme =
    process.env.VERCEL === "1" ? "https:" : new URL(request.url).protocol;
  const origin = request.headers.get("Origin");
  if (!host || origin !== `${scheme}//${host}`) {
    return Response.json(
      { ok: false, error: "forbidden" },
      { status: 403, headers: noStore },
    );
  }

  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json" && contentType !== "text/plain") {
    return Response.json(
      { ok: false, error: "unsupported_media_type" },
      { status: 415, headers: noStore },
    );
  }

  const userAgent = request.headers.get("User-Agent");
  const suspicion = isSuspiciousClickHeaders({
    userAgent,
    purpose: request.headers.get("Purpose") ?? request.headers.get("X-Purpose"),
    secPurpose: request.headers.get("Sec-Purpose"),
    secFetchSite: request.headers.get("Sec-Fetch-Site"),
  });
  if (suspicion === "cross_site") {
    return Response.json(
      { ok: false, error: "forbidden" },
      { status: 403, headers: noStore },
    );
  }
  if (suspicion === "bot_ua" || suspicion === "prefetch") {
    return new Response(null, { status: 204, headers: noStore });
  }

  const ip =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown";
  if (!allowedClick(ip)) {
    return Response.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: noStore },
    );
  }

  const payload = await readClickPayload(request);
  const row = normalizeAffiliateClick(payload, {
    country: request.headers.get("x-vercel-ip-country"),
    userAgent,
  });
  if (!row) {
    return Response.json(
      { ok: false, error: "invalid_payload" },
      { status: 400, headers: noStore },
    );
  }

  const config = affiliateClickSupabaseConfig(process.env);
  if (!config) {
    // Allow local dev / preview runs without Supabase credentials to succeed quietly.
    return new Response(null, { status: 204, headers: noStore });
  }

  try {
    const result = await insertAffiliateClick(row, config);
    if (!result.ok) {
      return Response.json(
        { ok: false, error: "upstream_error" },
        { status: 502, headers: noStore },
      );
    }
    return new Response(null, { status: 204, headers: noStore });
  } catch {
    return Response.json(
      { ok: false, error: "upstream_unavailable" },
      { status: 503, headers: noStore },
    );
  }
}
