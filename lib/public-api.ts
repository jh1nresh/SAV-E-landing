import { SITE_ORIGIN } from "./site-content";

const titles = {
  400: "Bad Request",
  404: "Not Found",
  405: "Method Not Allowed",
} as const;

export const PUBLIC_API_VERSION = "2026-12";

export const PUBLIC_API_STANDARD_HEADERS: Record<string, string> = {
  "API-Version": PUBLIC_API_VERSION,
  "RateLimit-Policy": "120;w=60",
  "RateLimit": "limit=120, remaining=119, reset=60",
  "Link": `<${SITE_ORIGIN}/openapi.json>; rel="service-desc", <${SITE_ORIGIN}/docs>; rel="service-doc"`,
};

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
