import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildIndexNowPayload,
  createServiceAccountJwt,
  DEFAULT_INDEXNOW_KEY,
  INDEXNOW_MAX_URLS,
  isSitemapIndexXml,
  parseCliArgs,
  parseSitemapUrls,
} from "../../scripts/notify-search-engines.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const scriptPath = join(repoRoot, "scripts/notify-search-engines.mjs");

function runCliAsync(args, env = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      cwd: repoRoot,
      env: {
        PATH: process.env.PATH,
        ...env,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", rejectPromise);
    child.on("close", (code) => {
      resolvePromise({ code, stdout, stderr });
    });
  });
}

async function withMockServer(handler, fn) {
  const server = createServer(handler);
  await new Promise((res) => server.listen(0, "127.0.0.1", res));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((res) => server.close(res));
  }
}

test("public IndexNow key file and proxy.ts bypass are configured cleanly", () => {
  const keyFile = readFileSync(
    join(repoRoot, `public/${DEFAULT_INDEXNOW_KEY}.txt`),
    "utf8",
  );
  assert.equal(keyFile, DEFAULT_INDEXNOW_KEY);

  const proxySource = readFileSync(join(repoRoot, "proxy.ts"), "utf8");
  assert.match(proxySource, new RegExp(`"/${DEFAULT_INDEXNOW_KEY}\\.txt"`));
});

test("parseSitemapUrls extracts, decodes XML entities, filters origin, and deduplicates preserving order", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://savvy.jeezlabs.io/</loc></url>
  <url><loc>  https://savvy.jeezlabs.io/metro?line=red&amp;station=daan  </loc></url>
  <url><loc>https://savvy.jeezlabs.io/</loc></url>
  <url><loc>http://savvy.jeezlabs.io/insecure</loc></url>
  <url><loc>https://evil.example.com/phish</loc></url>
  <url><loc>https://savvy.jeezlabs.io.evil.com/spoof</loc></url>
  <url><loc>not-a-valid-url</loc></url>
  <url><loc><![CDATA[https://savvy.jeezlabs.io/zh-tw/travel/shanghai-bib-gourmand?a=1&amp;b=2]]></loc></url>
  <url><loc>https://savvy.jeezlabs.io/en/travel/taipei-traditional-breakfast</loc></url>
</urlset>`;

  assert.deepEqual(parseSitemapUrls(xml), [
    "https://savvy.jeezlabs.io/",
    "https://savvy.jeezlabs.io/metro?line=red&station=daan",
    "https://savvy.jeezlabs.io/zh-tw/travel/shanghai-bib-gourmand?a=1&b=2",
    "https://savvy.jeezlabs.io/en/travel/taipei-traditional-breakfast",
  ]);

  // Does not double-decode &amp;lt; into <
  const entityXml = `<urlset><url><loc>https://savvy.jeezlabs.io/search?q=a&amp;lt;b</loc></url></urlset>`;
  assert.deepEqual(parseSitemapUrls(entityXml), [
    "https://savvy.jeezlabs.io/search?q=a&lt;b",
  ]);

  // Custom allowedOrigin
  const customXml = `<urlset><url><loc>https://example.test/page</loc></url></urlset>`;
  assert.deepEqual(parseSitemapUrls(customXml, "https://example.test"), [
    "https://example.test/page",
  ]);

  // Empty / invalid inputs
  assert.deepEqual(parseSitemapUrls(""), []);
  assert.deepEqual(parseSitemapUrls("   "), []);
  assert.deepEqual(parseSitemapUrls("<invalid>no loc tags</invalid>"), []);
  assert.deepEqual(parseSitemapUrls(null), []);
  assert.deepEqual(parseSitemapUrls(undefined), []);
});

test("buildIndexNowPayload validates schema and enforces the 10,000 URL cap", () => {
  const payload = buildIndexNowPayload({
    host: "savvy.jeezlabs.io",
    key: DEFAULT_INDEXNOW_KEY,
    keyLocation: `https://savvy.jeezlabs.io/${DEFAULT_INDEXNOW_KEY}.txt`,
    urls: ["https://savvy.jeezlabs.io/", "https://savvy.jeezlabs.io/metro"],
  });

  assert.deepEqual(payload, {
    host: "savvy.jeezlabs.io",
    key: DEFAULT_INDEXNOW_KEY,
    keyLocation: `https://savvy.jeezlabs.io/${DEFAULT_INDEXNOW_KEY}.txt`,
    urlList: ["https://savvy.jeezlabs.io/", "https://savvy.jeezlabs.io/metro"],
  });

  // Exact upper bound succeeds
  const maxUrls = Array.from(
    { length: INDEXNOW_MAX_URLS },
    (_, i) => `https://savvy.jeezlabs.io/p/${i}`,
  );
  const maxPayload = buildIndexNowPayload({
    host: "savvy.jeezlabs.io",
    key: DEFAULT_INDEXNOW_KEY,
    keyLocation: `https://savvy.jeezlabs.io/${DEFAULT_INDEXNOW_KEY}.txt`,
    urls: maxUrls,
  });
  assert.equal(maxPayload.urlList.length, INDEXNOW_MAX_URLS);

  // 10,001 URLs rejected
  assert.throws(
    () =>
      buildIndexNowPayload({
        host: "savvy.jeezlabs.io",
        key: DEFAULT_INDEXNOW_KEY,
        keyLocation: `https://savvy.jeezlabs.io/${DEFAULT_INDEXNOW_KEY}.txt`,
        urls: [...maxUrls, "https://savvy.jeezlabs.io/p/overflow"],
      }),
    RangeError,
  );

  // Empty URL list or missing fields rejected
  assert.throws(
    () =>
      buildIndexNowPayload({
        host: "savvy.jeezlabs.io",
        key: DEFAULT_INDEXNOW_KEY,
        keyLocation: `https://savvy.jeezlabs.io/${DEFAULT_INDEXNOW_KEY}.txt`,
        urls: [],
      }),
    /at least one URL/,
  );
  assert.throws(
    () =>
      buildIndexNowPayload({
        host: "",
        key: DEFAULT_INDEXNOW_KEY,
        keyLocation: `https://savvy.jeezlabs.io/${DEFAULT_INDEXNOW_KEY}.txt`,
        urls: ["https://savvy.jeezlabs.io/"],
      }),
    /non-empty host/,
  );
});

test("createServiceAccountJwt mints a valid RS256 JWT verifiable with RSA-SHA256", () => {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const now = 1_760_000_000;
  const jwt = createServiceAccountJwt(
    {
      client_email: "search-notify@savvy-test.iam.gserviceaccount.com",
      private_key: privateKey,
      private_key_id: "key-id-123",
    },
    now,
  );

  const parts = jwt.split(".");
  assert.equal(parts.length, 3);

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
  const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));

  assert.deepEqual(header, { alg: "RS256", typ: "JWT", kid: "key-id-123" });
  assert.deepEqual(claims, {
    iss: "search-notify@savvy-test.iam.gserviceaccount.com",
    scope: "https://www.googleapis.com/auth/webmasters",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  });

  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isValid = verifier.verify(publicKey, Buffer.from(signatureB64, "base64url"));
  assert.equal(isValid, true);

  assert.throws(
    () => createServiceAccountJwt({ client_email: "", private_key: privateKey }, now),
    /client_email/,
  );
  assert.throws(
    () => createServiceAccountJwt({ client_email: "a@b.c", private_key: "" }, now),
    /private_key/,
  );
});

test("parseCliArgs parses flags and rejects invalid combinations", () => {
  assert.deepEqual(parseCliArgs(["--dry-run", "--wait-ms=1500"]), {
    dryRun: true,
    gscOnly: false,
    indexNowOnly: false,
    waitMs: 1500,
  });
  assert.throws(() => parseCliArgs(["--gsc-only", "--indexnow-only"]), /Cannot combine/);
  assert.throws(() => parseCliArgs(["--wait-ms=-5"]), /Invalid --wait-ms/);
  assert.throws(() => parseCliArgs(["--unknown"]), /Unknown CLI flag/);
});

test("CLI --dry-run exits 0 without sending external POST/PUT mutations or leaking secrets", async () => {
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const mutations = [];
  await withMockServer(
    (req, res) => {
      if (req.method !== "GET") {
        mutations.push({ method: req.method, url: req.url });
        res.writeHead(500);
        res.end("unexpected mutation");
        return;
      }
      if (req.url === "/sitemap.xml") {
        res.writeHead(200, { "Content-Type": "application/xml" });
        res.end(
          `<urlset><url><loc>https://savvy.jeezlabs.io/</loc></url><url><loc>https://savvy.jeezlabs.io/metro</loc></url></urlset>`,
        );
        return;
      }
      if (req.url === `/${DEFAULT_INDEXNOW_KEY}.txt`) {
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end(DEFAULT_INDEXNOW_KEY);
        return;
      }
      res.writeHead(404);
      res.end("not found");
    },
    async (baseUrl) => {
      const commonEnv = {
        NOTIFY_SITEMAP_URL: `${baseUrl}/sitemap.xml`,
        NOTIFY_KEY_LOCATION: `${baseUrl}/${DEFAULT_INDEXNOW_KEY}.txt`,
        NOTIFY_INDEXNOW_ENDPOINT: `${baseUrl}/indexnow`,
        NOTIFY_GSC_TOKEN_URL: `${baseUrl}/oauth/token`,
        NOTIFY_GSC_API_BASE: `${baseUrl}/webmasters/v3`,
      };

      // Case 1: --dry-run without GSC credentials (warns + skips GSC, verifies key, skips IndexNow POST)
      const noCreds = await runCliAsync(["--dry-run"], commonEnv);
      assert.equal(noCreds.code, 0, noCreds.stderr);
      assert.match(noCreds.stderr, /GSC_SERVICE_ACCOUNT_JSON is not set/);
      assert.match(noCreds.stdout, /Prepared payload with 2 URL\(s\)/);
      assert.equal(mutations.length, 0);

      // Case 2: --dry-run WITH GSC credentials (validates JWT locally, zero mutations, never leaks key)
      const saJson = JSON.stringify({
        client_email: "bot@savvy-test.iam.gserviceaccount.com",
        private_key: privateKey,
      });
      const withCreds = await runCliAsync(["--dry-run"], {
        ...commonEnv,
        GSC_SERVICE_ACCOUNT_JSON: saJson,
      });
      assert.equal(withCreds.code, 0, withCreds.stderr);
      assert.match(withCreds.stdout, /Validated service account/);
      assert.equal(withCreds.stdout.includes("BEGIN PRIVATE KEY"), false);
      assert.equal(withCreds.stderr.includes("BEGIN PRIVATE KEY"), false);
      assert.equal(mutations.length, 0);

      // Case 3: --gsc-only without credentials exits 1
      const gscOnlyMissing = await runCliAsync(["--gsc-only", "--dry-run"], commonEnv);
      assert.equal(gscOnlyMissing.code, 1);
      assert.match(gscOnlyMissing.stderr, /GSC_SERVICE_ACCOUNT_JSON is required/);
    },
  );
});

test("CLI live mode retries key verification and submits both GSC and IndexNow payloads", async () => {
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  let keyChecks = 0;
  let receivedIndexNow = null;
  let receivedGscPut = null;

  await withMockServer(
    async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = Buffer.concat(chunks).toString("utf8");

      if (req.method === "GET" && req.url === "/sitemap.xml") {
        res.writeHead(200, { "Content-Type": "application/xml" });
        res.end(`<urlset><url><loc>https://savvy.jeezlabs.io/</loc></url></urlset>`);
        return;
      }
      if (req.method === "GET" && req.url === `/${DEFAULT_INDEXNOW_KEY}.txt`) {
        keyChecks += 1;
        if (keyChecks === 1) {
          res.writeHead(503);
          res.end("deploying");
          return;
        }
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end(DEFAULT_INDEXNOW_KEY);
        return;
      }
      if (req.method === "POST" && req.url === "/oauth/token") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ access_token: "ephemeral-test-access-token" }));
        return;
      }
      if (req.method === "PUT" && req.url.startsWith("/webmasters/v3/sites/")) {
        receivedGscPut = {
          url: req.url,
          auth: req.headers.authorization,
        };
        res.writeHead(204);
        res.end();
        return;
      }
      if (req.method === "POST" && req.url === "/indexnow") {
        receivedIndexNow = {
          contentType: req.headers["content-type"],
          body: JSON.parse(body),
        };
        res.writeHead(202);
        res.end();
        return;
      }
      res.writeHead(404);
      res.end("not found");
    },
    async (baseUrl) => {
      const saJson = JSON.stringify({
        client_email: "bot@savvy-test.iam.gserviceaccount.com",
        private_key: privateKey,
      });

      const result = await runCliAsync([], {
        GSC_SERVICE_ACCOUNT_JSON: saJson,
        NOTIFY_SITEMAP_URL: `${baseUrl}/sitemap.xml`,
        NOTIFY_KEY_LOCATION: `${baseUrl}/${DEFAULT_INDEXNOW_KEY}.txt`,
        NOTIFY_INDEXNOW_ENDPOINT: `${baseUrl}/indexnow`,
        NOTIFY_GSC_TOKEN_URL: `${baseUrl}/oauth/token`,
        NOTIFY_GSC_API_BASE: `${baseUrl}/webmasters/v3`,
        NOTIFY_KEY_RETRY_MS: "10",
      });

      assert.equal(result.code, 0, result.stderr);
      assert.equal(keyChecks, 2);
      assert.equal(result.stdout.includes("ephemeral-test-access-token"), false);
      assert.equal(result.stderr.includes("ephemeral-test-access-token"), false);
      assert.equal(result.stdout.includes("BEGIN PRIVATE KEY"), false);

      assert.ok(receivedGscPut);
      assert.equal(receivedGscPut.auth, "Bearer ephemeral-test-access-token");
      assert.equal(
        receivedGscPut.url,
        `/webmasters/v3/sites/${encodeURIComponent("https://savvy.jeezlabs.io/")}/sitemaps/${encodeURIComponent(`${baseUrl}/sitemap.xml`)}`,
      );

      assert.ok(receivedIndexNow);
      assert.equal(receivedIndexNow.contentType, "application/json; charset=utf-8");
      assert.deepEqual(receivedIndexNow.body, {
        host: "savvy.jeezlabs.io",
        key: DEFAULT_INDEXNOW_KEY,
        keyLocation: `${baseUrl}/${DEFAULT_INDEXNOW_KEY}.txt`,
        urlList: ["https://savvy.jeezlabs.io/"],
      });
    },
  );
});

test("isSitemapIndexXml detects sitemapindex and expands same-origin child sitemaps while ignoring comments, foreign hosts, nested indexes & self-loops", async () => {
  assert.equal(isSitemapIndexXml('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></sitemapindex>'), true);
  assert.equal(isSitemapIndexXml("<SITEMAPINDEX><sitemap><loc>x</loc></sitemap></SITEMAPINDEX>"), true);
  assert.equal(isSitemapIndexXml('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'), false);
  assert.equal(isSitemapIndexXml(""), false);

  // Overlord Replay Seed A: XML comment spoofing <sitemapindex> inside <urlset>
  assert.equal(
    isSitemapIndexXml('<?xml version="1.0"?><!-- <sitemapindex> --><urlset><url><loc>https://savvy.jeezlabs.io/</loc></url></urlset>'),
    false,
  );
  // Overlord Replay Seed B: commented-out <loc> inside XML must never leak into IndexNow
  assert.deepEqual(
    parseSitemapUrls('<?xml version="1.0"?><urlset><!-- <url><loc>https://savvy.jeezlabs.io/draft-secret</loc></url> --><url><loc>https://savvy.jeezlabs.io/</loc></url></urlset>'),
    ["https://savvy.jeezlabs.io/"],
  );

  let receivedIndexNow = null;
  let dynamicBaseUrl = "";
  await withMockServer(
    async (req, res) => {
      if (req.url === `/${DEFAULT_INDEXNOW_KEY}.txt`) {
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end(DEFAULT_INDEXNOW_KEY);
        return;
      }
      if (req.url === "/sitemap-index.xml") {
        res.writeHead(200, { "Content-Type": "application/xml" });
        res.end(
          `<?xml version="1.0"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
            `<sitemap><loc>${dynamicBaseUrl}/sitemap-index.xml</loc></sitemap>` +
            `<sitemap><loc>${dynamicBaseUrl}/sitemap-core.xml</loc></sitemap>` +
            `<sitemap><loc>${dynamicBaseUrl}/sitemap-places.xml</loc></sitemap>` +
            `<sitemap><loc>https://evil.example/sitemap.xml</loc></sitemap>` +
            `</sitemapindex>`,
        );
        return;
      }
      if (req.url === "/sitemap-nested.xml") {
        res.writeHead(200, { "Content-Type": "application/xml" });
        res.end(`<sitemapindex><sitemap><loc>${dynamicBaseUrl}/sitemap-child-index.xml</loc></sitemap></sitemapindex>`);
        return;
      }
      if (req.url === "/sitemap-child-index.xml") {
        res.writeHead(200, { "Content-Type": "application/xml" });
        res.end(`<sitemapindex><sitemap><loc>${dynamicBaseUrl}/sitemap-core.xml</loc></sitemap></sitemapindex>`);
        return;
      }
      if (req.url === "/sitemap-core.xml") {
        res.writeHead(200, { "Content-Type": "application/xml" });
        res.end(
          `<urlset><url><loc>https://savvy.jeezlabs.io/</loc></url>` +
            `<url><loc>https://savvy.jeezlabs.io/en/guides/mapstr-alternatives</loc></url></urlset>`,
        );
        return;
      }
      if (req.url === "/sitemap-places.xml") {
        res.writeHead(200, { "Content-Type": "application/xml" });
        res.end(
          `<urlset><url><loc>https://savvy.jeezlabs.io/</loc></url>` +
            `<url><loc>https://savvy.jeezlabs.io/place/svp_taipei_poi_09845316</loc></url></urlset>`,
        );
        return;
      }
      if (req.url === "/indexnow") {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        receivedIndexNow = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        res.writeHead(200);
        res.end();
        return;
      }
      res.writeHead(404);
      res.end("not found");
    },
    async (baseUrl) => {
      dynamicBaseUrl = baseUrl;
      const result = await runCliAsync(["--indexnow-only"], {
        NOTIFY_SITEMAP_URL: `${baseUrl}/sitemap-index.xml`,
        NOTIFY_KEY_LOCATION: `${baseUrl}/${DEFAULT_INDEXNOW_KEY}.txt`,
        NOTIFY_INDEXNOW_ENDPOINT: `${baseUrl}/indexnow`,
        NOTIFY_KEY_RETRY_MS: "10",
      });
      assert.equal(result.code, 0, result.stderr);
      assert.ok(receivedIndexNow);
      assert.deepEqual(receivedIndexNow.urlList, [
        "https://savvy.jeezlabs.io/",
        "https://savvy.jeezlabs.io/en/guides/mapstr-alternatives",
        "https://savvy.jeezlabs.io/place/svp_taipei_poi_09845316",
      ]);

      // Overlord Replay Seed D: nested <sitemapindex> inside child sitemap must fail cleanly
      const nestedResult = await runCliAsync(["--indexnow-only"], {
        NOTIFY_SITEMAP_URL: `${baseUrl}/sitemap-nested.xml`,
        NOTIFY_KEY_LOCATION: `${baseUrl}/${DEFAULT_INDEXNOW_KEY}.txt`,
        NOTIFY_INDEXNOW_ENDPOINT: `${baseUrl}/indexnow`,
        NOTIFY_KEY_RETRY_MS: "10",
      });
      assert.notEqual(nestedResult.code, 0);
      assert.match(nestedResult.stderr, /Nested <sitemapindex>/);
    },
  );
});
