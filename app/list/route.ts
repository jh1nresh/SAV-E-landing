import type { NextRequest } from "next/server";
import {
  parseSharedListQuery,
  renderSharedListHtml,
  resolveSharedList,
} from "../../lib/shared-list";

export const dynamic = "force-dynamic";

async function buildSharedListResponse(
  request: NextRequest,
  headOnly: boolean,
): Promise<Response> {
  const query = parseSharedListQuery(request.nextUrl.searchParams);
  const resolution = await resolveSharedList(query);
  const { status, html } = renderSharedListHtml({
    query,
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

export async function GET(request: NextRequest): Promise<Response> {
  return buildSharedListResponse(request, false);
}

export async function HEAD(request: NextRequest): Promise<Response> {
  return buildSharedListResponse(request, true);
}
