import type { NextRequest } from "next/server";
import { renderSharedPlaceHtml, resolveSharedPlace } from "../../../lib/shared-place";

export const dynamic = "force-dynamic";

async function buildSharedPlaceResponse(
  request: NextRequest,
  paramsPromise: Promise<{ code: string }>,
  headOnly: boolean,
): Promise<Response> {
  const { code } = await paramsPromise;
  const resolution = await resolveSharedPlace(code);
  const { status, html } = renderSharedPlaceHtml({
    code,
    resolution,
    userAgent: request.headers.get("user-agent") ?? "",
    acceptLanguage: request.headers.get("accept-language") ?? "",
  });

  return new Response(headOnly ? null : html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      Vary: "Accept, User-Agent, Accept-Language",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
): Promise<Response> {
  return buildSharedPlaceResponse(request, context.params, false);
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
): Promise<Response> {
  return buildSharedPlaceResponse(request, context.params, true);
}
