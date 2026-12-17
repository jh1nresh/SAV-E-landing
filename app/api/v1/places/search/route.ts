import { getCatalogStats, searchCleanReviews } from "../../../../../lib/clean-review-engine";
import {
  enforcePublicApiRateLimit,
  PUBLIC_API_STANDARD_HEADERS,
  publicProblem,
} from "../../../../../lib/public-api";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
  "X-Content-Type-Options": "nosniff",
};

const CACHE_HEADER = "public, s-maxage=300, stale-while-revalidate=3600";

function parseBooleanParam(raw: string | null): { ok: true; value: boolean } | { ok: false } {
  if (raw === null || raw === "") return { ok: true, value: false };
  const lowered = raw.trim().toLowerCase();
  if (lowered === "true" || lowered === "1") return { ok: true, value: true };
  if (lowered === "false" || lowered === "0") return { ok: true, value: false };
  return { ok: false };
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const rate = enforcePublicApiRateLimit(request, CORS_HEADERS);
  if (!rate.ok) return rate.response;

  const { searchParams } = new URL(request.url);

  const q = searchParams.get("q") ?? "";
  if (q.length > 160) {
    return publicProblem(
      400,
      "invalid_query",
      "The query parameter q must be 160 characters or fewer.",
      "Shorten q to a shop name, dish, neighborhood, or transit station.",
      CORS_HEADERS,
    );
  }

  const city = searchParams.get("city") ?? "";
  if (city.length > 64) {
    return publicProblem(
      400,
      "invalid_city",
      "The city parameter must be 64 characters or fewer.",
      `Pass a city slug such as taipei, shanghai, tokyo, or omit city to search all ${getCatalogStats().cities_covered} cities.`,
      CORS_HEADERS,
    );
  }

  const metro = searchParams.get("metro") ?? "";
  if (metro.length > 80) {
    return publicProblem(
      400,
      "invalid_parameter",
      "The metro parameter must be 80 characters or fewer.",
      "Pass a Taipei MRT or Shanghai Metro station name or slug such as shuanglian or 雙連.",
      CORS_HEADERS,
    );
  }

  const chinaParsed = parseBooleanParam(searchParams.get("china_ready"));
  if (!chinaParsed.ok) {
    return publicProblem(
      400,
      "invalid_parameter",
      "The china_ready parameter must be true, false, 1, or 0.",
      "Use china_ready=true to filter Mainland China places with taxi driver cards and Amap links.",
      CORS_HEADERS,
    );
  }

  const limitRaw = searchParams.get("limit");
  let limit = 10;
  if (limitRaw !== null && limitRaw.trim() !== "") {
    if (!/^\d+$/.test(limitRaw.trim())) {
      return publicProblem(
        400,
        "invalid_limit",
        "The limit parameter must be a positive integer.",
        "Use an integer between 1 and 25 (values above 25 are clamped to 25).",
        CORS_HEADERS,
      );
    }
    const parsedLimit = Number.parseInt(limitRaw.trim(), 10);
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
      return publicProblem(
        400,
        "invalid_limit",
        "The limit parameter must be at least 1.",
        "Use an integer between 1 and 25.",
        CORS_HEADERS,
      );
    }
    limit = Math.min(25, parsedLimit);
  }

  const lang = searchParams.get("lang") ?? undefined;

  const payload = await searchCleanReviews({
    q,
    city: city || undefined,
    metro: metro || undefined,
    china_ready: chinaParsed.value,
    limit,
    lang,
  });

  return Response.json(payload, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      ...PUBLIC_API_STANDARD_HEADERS,
      "Cache-Control": CACHE_HEADER,
    },
  });
}

export async function HEAD(request: Request) {
  const res = await GET(request);
  return new Response(null, { status: res.status, headers: res.headers });
}

export function POST() {
  return publicProblem(
    405,
    "method_not_allowed",
    "This endpoint only supports read-only search requests.",
    "Use GET /api/v1/places/search with optional q, city, metro, china_ready, limit, and lang query parameters.",
    { ...CORS_HEADERS, Allow: "GET, HEAD, OPTIONS" },
  );
}
