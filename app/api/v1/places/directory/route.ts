import { searchPlacesDirectory } from "../../../../../lib/places-directory";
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

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const rate = enforcePublicApiRateLimit(request, CORS_HEADERS);
  if (!rate.ok) return rate.response;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length > 160) {
    return publicProblem(
      400,
      "invalid_query",
      "The query parameter q must be 160 characters or fewer.",
      "Shorten q to a venue name, district, or street.",
      CORS_HEADERS,
    );
  }

  const city = (searchParams.get("city") ?? "").trim();
  if (city.length > 64) {
    return publicProblem(
      400,
      "invalid_city",
      "The city parameter must be 64 characters or fewer.",
      "Pass a city slug such as taipei, shanghai, or tokyo, or omit city.",
      CORS_HEADERS,
    );
  }

  const chinaRaw = (searchParams.get("china_only") ?? "").trim().toLowerCase();
  const chinaOnly = chinaRaw === "1" || chinaRaw === "true";

  const limitRaw = (searchParams.get("limit") ?? "").trim();
  let limit = 12;
  if (limitRaw) {
    if (!/^\d+$/.test(limitRaw)) {
      return publicProblem(
        400,
        "invalid_limit",
        "The limit parameter must be a positive integer.",
        "Pass an integer between 1 and 30.",
        CORS_HEADERS,
      );
    }
    const parsed = Number.parseInt(limitRaw, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      return publicProblem(
        400,
        "invalid_limit",
        "The limit parameter must be at least 1.",
        "Pass an integer between 1 and 30.",
        CORS_HEADERS,
      );
    }
    limit = Math.min(30, parsed);
  }

  const result = searchPlacesDirectory({
    q,
    city: city || null,
    chinaOnly,
    limit,
  });

  return Response.json(result, {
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
    "This endpoint only supports read-only directory search requests.",
    "Use GET /api/v1/places/directory with q, optional city, china_only, and limit parameters.",
    { ...CORS_HEADERS, Allow: "GET, HEAD, OPTIONS" },
  );
}
