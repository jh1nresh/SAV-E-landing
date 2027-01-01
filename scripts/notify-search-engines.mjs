#!/usr/bin/env node
import { createSign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

export const DEFAULT_SITE_ORIGIN = "https://savvy.jeezlabs.io";
export const DEFAULT_HOST = "savvy.jeezlabs.io";
export const DEFAULT_SITEMAP_URL = `${DEFAULT_SITE_ORIGIN}/sitemap-index.xml`;
export const DEFAULT_GSC_SITE_URL = `${DEFAULT_SITE_ORIGIN}/`;
export const DEFAULT_INDEXNOW_KEY = "850b3fcf1638fd2912636c027536fcaa";
export const DEFAULT_INDEXNOW_KEY_LOCATION = `${DEFAULT_SITE_ORIGIN}/${DEFAULT_INDEXNOW_KEY}.txt`;
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_MAX_URLS = 10_000;
export const GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GSC_WEBMASTERS_SCOPE = "https://www.googleapis.com/auth/webmasters";
export const GSC_API_BASE = "https://www.googleapis.com/webmasters/v3";

const REQUEST_TIMEOUT_MS = 15_000;
const KEY_VERIFY_MAX_RETRIES = 3;
const DEFAULT_KEY_RETRY_MS = 10_000;
const MAX_WAIT_MS = 600_000;

const LOCAL_KEY_FILE = fileURLToPath(
  new URL(`../public/${DEFAULT_INDEXNOW_KEY}.txt`, import.meta.url),
);

function decodeXmlEntities(text) {
  return text.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g,
    (match, entity) => {
      if (entity === "amp") return "&";
      if (entity === "lt") return "<";
      if (entity === "gt") return ">";
      if (entity === "quot") return '"';
      if (entity === "apos") return "'";
      if (entity.startsWith("#x") || entity.startsWith("#X")) {
        const codePoint = Number.parseInt(entity.slice(2), 16);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }
      if (entity.startsWith("#")) {
        const codePoint = Number.parseInt(entity.slice(1), 10);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }
      return match;
    },
  );
}

function stripXmlComments(xml) {
  return typeof xml === "string" ? xml.replace(/<!--[\s\S]*?-->/g, "") : "";
}

/**
 * Returns true when an XML document is a `<sitemapindex>` pointing to child sitemaps.
 * Strips XML comments first so commented-out tags never misclassify a `<urlset>`.
 */
export function isSitemapIndexXml(xml) {
  const uncommented = stripXmlComments(xml);
  return uncommented.trim().length > 0 && /<\s*sitemapindex(?:\s|>)/i.test(uncommented);
}

/**
 * Extracts <loc> URLs from a sitemap XML document, decodes XML entities,
 * filters strictly to allowedOrigin, and deduplicates while preserving order.
 */
export function parseSitemapUrls(xml, allowedOrigin = DEFAULT_SITE_ORIGIN) {
  const uncommented = stripXmlComments(xml);
  if (!uncommented.trim()) return [];

  let targetOrigin;
  try {
    targetOrigin = new URL(allowedOrigin).origin;
  } catch {
    throw new Error(`Invalid allowedOrigin: ${allowedOrigin}`);
  }

  const locRegex = /<loc(?:\s[^>]*)?>([\s\S]*?)<\/loc>/gi;
  const seen = new Set();
  const urls = [];

  for (const match of uncommented.matchAll(locRegex)) {
    let raw = match[1].trim();
    if (raw.startsWith("<![CDATA[") && raw.endsWith("]]>")) {
      raw = raw.slice(9, -3).trim();
    }
    const decoded = decodeXmlEntities(raw).trim();
    if (!decoded) continue;

    let parsed;
    try {
      parsed = new URL(decoded);
    } catch {
      continue;
    }

    if (parsed.origin !== targetOrigin) continue;
    if (seen.has(decoded)) continue;

    seen.add(decoded);
    urls.push(decoded);
  }

  return urls;
}

/**
 * Builds an IndexNow JSON submission payload and enforces the 10,000 URL cap.
 */
export function buildIndexNowPayload({ host, key, keyLocation, urls }) {
  if (typeof host !== "string" || !host.trim()) {
    throw new Error("IndexNow payload requires a non-empty host");
  }
  if (typeof key !== "string" || !key.trim()) {
    throw new Error("IndexNow payload requires a non-empty key");
  }
  if (typeof keyLocation !== "string" || !keyLocation.trim()) {
    throw new Error("IndexNow payload requires a non-empty keyLocation");
  }
  if (!Array.isArray(urls) || urls.length === 0) {
    throw new Error("IndexNow payload requires at least one URL");
  }
  if (urls.length > INDEXNOW_MAX_URLS) {
    throw new RangeError(
      `IndexNow payload exceeds maximum of ${INDEXNOW_MAX_URLS} URLs (received ${urls.length})`,
    );
  }

  const urlList = urls.map((url, idx) => {
    if (typeof url !== "string" || !url.trim()) {
      throw new Error(`IndexNow payload URL at index ${idx} must be a non-empty string`);
    }
    return url.trim();
  });

  return {
    host: host.trim(),
    key: key.trim(),
    keyLocation: keyLocation.trim(),
    urlList,
  };
}

function encodeBase64UrlJson(value) {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

/**
 * Mints a standard RS256 Google OAuth2 service account JWT for the Webmasters API.
 */
export function createServiceAccountJwt(sa, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!sa || typeof sa !== "object") {
    throw new Error("Service account credentials must be an object");
  }
  if (typeof sa.client_email !== "string" || !sa.client_email.trim()) {
    throw new Error("Service account is missing client_email");
  }
  if (typeof sa.private_key !== "string" || !sa.private_key.trim()) {
    throw new Error("Service account is missing private_key");
  }
  if (typeof nowSeconds !== "number" || !Number.isFinite(nowSeconds) || nowSeconds < 0) {
    throw new Error("nowSeconds must be a finite non-negative number");
  }

  const iat = Math.floor(nowSeconds);
  const header = { alg: "RS256", typ: "JWT" };
  if (typeof sa.private_key_id === "string" && sa.private_key_id.trim()) {
    header.kid = sa.private_key_id.trim();
  }

  const claims = {
    iss: sa.client_email.trim(),
    scope: GSC_WEBMASTERS_SCOPE,
    aud: GOOGLE_OAUTH_TOKEN_URL,
    iat,
    exp: iat + 3600,
  };

  const signingInput = `${encodeBase64UrlJson(header)}.${encodeBase64UrlJson(claims)}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(sa.private_key).toString("base64url");

  return `${signingInput}.${signature}`;
}

export function parseCliArgs(argv) {
  const options = {
    dryRun: false,
    gscOnly: false,
    indexNowOnly: false,
    waitMs: 0,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--gsc-only") {
      options.gscOnly = true;
    } else if (arg === "--indexnow-only") {
      options.indexNowOnly = true;
    } else if (arg.startsWith("--wait-ms=")) {
      const raw = arg.slice("--wait-ms=".length);
      if (!/^\d+$/.test(raw)) {
        throw new Error(`Invalid --wait-ms value: ${raw}`);
      }
      const parsed = Number.parseInt(raw, 10);
      if (parsed > MAX_WAIT_MS) {
        throw new Error(`--wait-ms exceeds maximum of ${MAX_WAIT_MS}ms`);
      }
      options.waitMs = parsed;
    } else {
      throw new Error(`Unknown CLI flag: ${arg}`);
    }
  }

  if (options.gscOnly && options.indexNowOnly) {
    throw new Error("Cannot combine --gsc-only and --indexnow-only");
  }

  return options;
}

function resolveIndexNowKey() {
  if (existsSync(LOCAL_KEY_FILE)) {
    const key = readFileSync(LOCAL_KEY_FILE, "utf8").trim();
    if (key) return key;
  }
  return DEFAULT_INDEXNOW_KEY;
}

function summarizeErrorBody(text) {
  const compact = String(text ?? "").replace(/\s+/g, " ").trim();
  return compact.length > 300 ? `${compact.slice(0, 300)}...` : compact;
}

function parseServiceAccountEnv(rawJson) {
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("GSC_SERVICE_ACCOUNT_JSON is not valid JSON");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof parsed.client_email !== "string" ||
    !parsed.client_email.trim() ||
    typeof parsed.private_key !== "string" ||
    !parsed.private_key.trim()
  ) {
    throw new Error("GSC_SERVICE_ACCOUNT_JSON must contain client_email and private_key");
  }
  return parsed;
}

async function notifyGoogleSearchConsole({
  dryRun,
  gscOnly,
  env = process.env,
}) {
  const rawCredentials = (env.GSC_SERVICE_ACCOUNT_JSON ?? "").trim();
  if (!rawCredentials) {
    if (gscOnly) {
      throw new Error(
        "GSC_SERVICE_ACCOUNT_JSON is required when running with --gsc-only",
      );
    }
    console.warn(
      "[gsc] Warning: GSC_SERVICE_ACCOUNT_JSON is not set; skipping Google Search Console sitemap submission.",
    );
    return { status: "skipped" };
  }

  const serviceAccount = parseServiceAccountEnv(rawCredentials);
  const siteUrl = env.NOTIFY_GSC_SITE_URL || DEFAULT_GSC_SITE_URL;
  const sitemapUrl = env.NOTIFY_SITEMAP_URL || DEFAULT_SITEMAP_URL;
  const tokenUrl = env.NOTIFY_GSC_TOKEN_URL || GOOGLE_OAUTH_TOKEN_URL;
  const apiBase = (env.NOTIFY_GSC_API_BASE || GSC_API_BASE).replace(/\/+$/, "");
  const submitUrl =
    `${apiBase}/sites/${encodeURIComponent(siteUrl)}/sitemaps/${encodeURIComponent(sitemapUrl)}`;

  // Minting validates the key format locally even in --dry-run without leaking secrets.
  const assertion = createServiceAccountJwt(serviceAccount);

  if (dryRun) {
    console.log(
      `[gsc] [dry-run] Validated service account (${serviceAccount.client_email}) and skipped OAuth2 token exchange + PUT ${submitUrl}`,
    );
    return { status: "dry-run" };
  }

  const tokenRes = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!tokenRes.ok) {
    throw new Error(
      `Google OAuth2 token exchange failed with HTTP ${tokenRes.status}`,
    );
  }

  const tokenPayload = await tokenRes.json();
  const accessToken =
    tokenPayload && typeof tokenPayload.access_token === "string"
      ? tokenPayload.access_token.trim()
      : "";
  if (!accessToken) {
    throw new Error("Google OAuth2 token response did not include an access_token");
  }

  const putRes = await fetch(submitUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (putRes.status < 200 || putRes.status > 204) {
    const errDetail = summarizeErrorBody(await putRes.text().catch(() => ""));
    throw new Error(
      `GSC sitemap submission failed with HTTP ${putRes.status}${errDetail ? `: ${errDetail}` : ""}`,
    );
  }

  console.log(`[gsc] Submitted sitemap ${sitemapUrl} (HTTP ${putRes.status})`);
  return { status: "ok", httpStatus: putRes.status };
}

async function verifyIndexNowKeyFile({
  keyLocation,
  expectedKey,
  dryRun,
  retryMs,
}) {
  const maxRetries = dryRun ? 0 : KEY_VERIFY_MAX_RETRIES;
  let lastReason = "unknown error";

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (attempt > 0) {
      console.log(
        `[indexnow] Key file check attempt ${attempt}/${maxRetries} failed (${lastReason}); retrying in ${retryMs}ms...`,
      );
      await delay(retryMs);
    }

    try {
      const res = await fetch(keyLocation, {
        method: "GET",
        headers: { Accept: "text/plain" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const body = (await res.text()).trim();
      if (res.status === 200 && body === expectedKey) {
        console.log(`[indexnow] Verified live key file at ${keyLocation}`);
        return true;
      }
      lastReason =
        res.status !== 200
          ? `HTTP ${res.status}`
          : "response body did not match expected IndexNow key";
    } catch (err) {
      lastReason = err instanceof Error ? err.message : String(err);
    }
  }

  if (dryRun) {
    console.warn(
      `[indexnow] [dry-run] Warning: live key file check at ${keyLocation} did not pass (${lastReason}); live runs retry ${KEY_VERIFY_MAX_RETRIES} times and abort if unavailable.`,
    );
    return false;
  }

  throw new Error(
    `IndexNow key verification failed at ${keyLocation} after ${maxRetries + 1} attempts: ${lastReason}`,
  );
}

async function notifyIndexNow({ dryRun, env = process.env }) {
  const allowedOrigin = env.NOTIFY_ALLOWED_ORIGIN || DEFAULT_SITE_ORIGIN;
  const host = env.NOTIFY_HOST || new URL(allowedOrigin).host || DEFAULT_HOST;
  const sitemapUrl = env.NOTIFY_SITEMAP_URL || DEFAULT_SITEMAP_URL;
  const key = resolveIndexNowKey();
  const keyLocation = env.NOTIFY_KEY_LOCATION || DEFAULT_INDEXNOW_KEY_LOCATION;
  const endpoint = env.NOTIFY_INDEXNOW_ENDPOINT || INDEXNOW_ENDPOINT;
  const rawRetryMs = env.NOTIFY_KEY_RETRY_MS;
  const retryMs =
    rawRetryMs !== undefined && /^\d+$/.test(rawRetryMs)
      ? Number.parseInt(rawRetryMs, 10)
      : DEFAULT_KEY_RETRY_MS;

  await verifyIndexNowKeyFile({
    keyLocation,
    expectedKey: key,
    dryRun,
    retryMs,
  });

  const sitemapRes = await fetch(sitemapUrl, {
    method: "GET",
    headers: { Accept: "application/xml, text/xml;q=0.9, */*;q=0.1" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!sitemapRes.ok) {
    throw new Error(`Failed to fetch sitemap ${sitemapUrl} (HTTP ${sitemapRes.status})`);
  }

  const xml = await sitemapRes.text();
  let urls;
  if (isSitemapIndexXml(xml)) {
    const sitemapOrigin = new URL(sitemapUrl).origin;
    const childSitemaps = parseSitemapUrls(xml, sitemapOrigin).filter((u) => u !== sitemapUrl);
    const seen = new Set();
    urls = [];
    for (const childUrl of childSitemaps) {
      const childRes = await fetch(childUrl, {
        method: "GET",
        headers: { Accept: "application/xml, text/xml;q=0.9, */*;q=0.1" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!childRes.ok) {
        throw new Error(`Failed to fetch child sitemap ${childUrl} (HTTP ${childRes.status})`);
      }
      const childXml = await childRes.text();
      if (isSitemapIndexXml(childXml)) {
        throw new Error(`Nested <sitemapindex> is not allowed in child sitemap ${childUrl}`);
      }
      for (const pageUrl of parseSitemapUrls(childXml, allowedOrigin)) {
        if (!seen.has(pageUrl)) {
          seen.add(pageUrl);
          urls.push(pageUrl);
        }
      }
    }
  } else {
    urls = parseSitemapUrls(xml, allowedOrigin);
  }
  if (urls.length === 0) {
    throw new Error(`Parsed 0 URLs from sitemap ${sitemapUrl} for origin ${allowedOrigin}`);
  }

  const payload = buildIndexNowPayload({
    host,
    key,
    keyLocation,
    urls,
  });

  if (dryRun) {
    console.log(
      `[indexnow] [dry-run] Prepared payload with ${payload.urlList.length} URL(s) for host ${payload.host}; skipping POST ${endpoint}`,
    );
    return { status: "dry-run", urlCount: payload.urlList.length };
  }

  const postRes = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (postRes.status !== 200 && postRes.status !== 202) {
    const errDetail = summarizeErrorBody(await postRes.text().catch(() => ""));
    throw new Error(
      `IndexNow submission failed with HTTP ${postRes.status}${errDetail ? `: ${errDetail}` : ""}`,
    );
  }

  console.log(
    `[indexnow] Submitted ${payload.urlList.length} URL(s) to ${endpoint} (HTTP ${postRes.status})`,
  );
  return { status: "ok", httpStatus: postRes.status, urlCount: payload.urlList.length };
}

export async function run(argv = process.argv.slice(2), env = process.env) {
  const options = parseCliArgs(argv);

  if (options.waitMs > 0) {
    console.log(`[notify] Waiting ${options.waitMs}ms for deployment/CDN propagation...`);
    await delay(options.waitMs);
  }

  const failures = [];

  if (!options.indexNowOnly) {
    try {
      await notifyGoogleSearchConsole({
        dryRun: options.dryRun,
        gscOnly: options.gscOnly,
        env,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[gsc] Error: ${msg}`);
      failures.push(`GSC: ${msg}`);
    }
  }

  if (!options.gscOnly) {
    try {
      await notifyIndexNow({
        dryRun: options.dryRun,
        env,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[indexnow] Error: ${msg}`);
      failures.push(`IndexNow: ${msg}`);
    }
  }

  if (failures.length > 0) {
    throw new Error(`Search engine notification failed:\n- ${failures.join("\n- ")}`);
  }
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return fileURLToPath(import.meta.url) === resolve(entry);
}

if (isDirectRun()) {
  run()
    .then(() => {
      process.exit(0);
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
