import { getCleanReviewBySlug } from "../../../../../lib/clean-review-engine";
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
const SLUG_RE = /^[A-Za-z0-9_-]{1,120}$/;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const rate = enforcePublicApiRateLimit(request, CORS_HEADERS);
  if (!rate.ok) return rate.response;

  const { slug } = await context.params;
  if (!slug || !SLUG_RE.test(slug)) {
    return publicProblem(
      400,
      "invalid_slug",
      "The place slug must contain 1 to 120 URL-safe characters (letters, digits, underscore, hyphen).",
      "Find valid slugs from GET /api/v1/places/search.",
      CORS_HEADERS,
    );
  }

  const lang = new URL(request.url).searchParams.get("lang") ?? undefined;
  const verdict = getCleanReviewBySlug(slug, lang);
  if (!verdict) {
    return publicProblem(
      404,
      "place_not_found",
      "No verified Savvy Clean Review exists for this slug.",
      "Search across all verified places and metro guides via GET /api/v1/places/search?q=...",
      CORS_HEADERS,
    );
  }

  return Response.json(verdict, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      ...PUBLIC_API_STANDARD_HEADERS,
      "Cache-Control": CACHE_HEADER,
    },
  });
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const res = await GET(request, context);
  return new Response(null, { status: res.status, headers: res.headers });
}

export function POST() {
  return publicProblem(
    405,
    "method_not_allowed",
    "This endpoint only supports read-only place verdict lookups.",
    "Use GET /api/v1/places/{slug}.",
    { ...CORS_HEADERS, Allow: "GET, HEAD, OPTIONS" },
  );
}
