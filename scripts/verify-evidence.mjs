#!/usr/bin/env node
/**
 * Single-command evidence-producing verification CLI for Savvy Web (sav-e-landing).
 *
 * Usage:
 *   npm run verify:evidence
 *   node scripts/verify-evidence.mjs --visual-only --routes /,/explore,/metro
 *   node scripts/verify-evidence.mjs --url http://127.0.0.1:3000
 */

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
export const DEFAULT_ROUTES = [
  "/",
  "/app",
  "/explore",
  "/metro",
  "/en",
  "/en/app",
  "/ja",
  "/ko",
  "/zh-cn",
];
const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
];

export function parseArgs(argv) {
  const opts = {
    visualOnly: false,
    prod: false,
    url: null,
    port: Number(process.env.VERIFY_PORT || 3107),
    routes: DEFAULT_ROUTES,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--visual-only") {
      opts.visualOnly = true;
    } else if (arg === "--prod") {
      opts.prod = true;
    } else if (arg === "--url" && argv[i + 1]) {
      opts.url = argv[++i].replace(/\/+$/, "");
    } else if (arg === "--port" && argv[i + 1]) {
      opts.port = Number(argv[++i]);
    } else if (arg === "--routes" && argv[i + 1]) {
      opts.routes = argv[++i]
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean)
        .map((r) => (r.startsWith("/") ? r : `/${r}`));
    }
  }
  return opts;
}

export function validateJsonLdBlocks(rawBlocks) {
  const errors = [];
  let validCount = 0;
  if (!Array.isArray(rawBlocks) || rawBlocks.length === 0) {
    return {
      ok: false,
      validCount: 0,
      errors: ["missing <script type=\"application/ld+json\"> structured data block"],
    };
  }
  for (let i = 0; i < rawBlocks.length; i += 1) {
    const raw = typeof rawBlocks[i] === "string" ? rawBlocks[i].trim() : "";
    if (!raw) {
      errors.push(`json-ld[${i}]: empty script body`);
      continue;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        errors.push(`json-ld[${i}]: top-level JSON-LD must be an object or array`);
        continue;
      }
      const nodes = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed["@graph"])
          ? parsed["@graph"]
          : [parsed];
      const hasTypedNode = nodes.some(
        (n) => n && typeof n === "object" && typeof n["@type"] !== "undefined",
      );
      if (!hasTypedNode) {
        errors.push(`json-ld[${i}]: parsed JSON-LD has no @type node`);
        continue;
      }
      validCount += 1;
    } catch (err) {
      errors.push(
        `json-ld[${i}]: invalid JSON (${err instanceof Error ? err.message : String(err)})`,
      );
    }
  }
  return { ok: errors.length === 0, validCount, errors };
}

function runCmd(label, cmd, args) {
  const t0 = Date.now();
  const res = spawnSync(cmd, args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const elapsedMs = Date.now() - t0;
  return {
    step: label,
    command: [cmd, ...args].join(" "),
    exit_code: res.status ?? 1,
    passed: res.status === 0,
    elapsed_ms: elapsedMs,
    stdout_tail: (res.stdout || "").trim().split("\n").slice(-15),
    stderr_tail: (res.stderr || "").trim().split("\n").slice(-15),
  };
}

function assertPortFree(port, host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.once("error", (err) => {
      reject(
        new Error(
          `Port ${port} is already in use (${err.code || err.message}). Pass --port <freePort> or --url <existingUrl> to reuse a running server.`
        )
      );
    });
    probe.listen(port, host, () => {
      probe.close(() => resolve());
    });
  });
}

async function waitForServer(baseUrl, serverProc, timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (serverProc && (serverProc.exitCode !== null || serverProc.signalCode !== null)) {
      throw new Error(
        `Spawned Next.js server exited prematurely (code=${serverProc.exitCode}, signal=${serverProc.signalCode})`
      );
    }
    try {
      const res = await fetch(baseUrl, { redirect: "manual" });
      if (res.status < 500) return;
    } catch {
      // server not ready yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for ${baseUrl}`);
}

function routeSlug(route) {
  if (route === "/") return "home";
  return route.replace(/^\/+/, "").replace(/[^a-zA-Z0-9_-]+/g, "_");
}

async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch (err) {
    if (String(err?.message || err).includes("Executable doesn't exist")) {
      return await chromium.launch({ channel: "chrome" });
    }
    throw err;
  }
}

async function captureVisualEvidence(baseUrl, routes, outDir) {
  const browser = await launchBrowser();
  const results = [];
  const origin = new URL(baseUrl).origin;

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();

      for (const route of routes) {
        const consoleErrors = [];
        const pageErrors = [];
        const failedRequests = [];

        const onConsole = (msg) => {
          if (msg.type() === "error") consoleErrors.push(msg.text());
        };
        const onPageError = (err) => pageErrors.push(String(err));
        const onRequestFailed = (req) => {
          if (req.url().startsWith(origin)) {
            failedRequests.push(`${req.method()} ${req.url()} (${req.failure()?.errorText || "failed"})`);
          }
        };

        page.on("console", onConsole);
        page.on("pageerror", onPageError);
        page.on("requestfailed", onRequestFailed);

        const targetUrl = `${baseUrl}${route}`;
        const t0 = Date.now();
        let status = 0;
        let redirectedFrom = null;
        let overflowPx = 0;
        let jsonLd = { ok: false, validCount: 0, errors: [] };
        const shotPath = path.join(outDir, `${routeSlug(route)}-${vp.name}.png`);

        try {
          const resp = await page.goto(targetUrl, {
            waitUntil: "networkidle",
            timeout: 30_000,
          });
          status = resp ? resp.status() : 0;
          redirectedFrom = resp?.request()?.redirectedFrom()?.url() ?? null;
          await page.waitForTimeout(300);

          overflowPx = await page.evaluate(() => {
            const doc = document.documentElement;
            return Math.max(0, Math.round(doc.scrollWidth - window.innerWidth));
          });

          const rawJsonLdBlocks = await page.evaluate(() =>
            Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
              (el) => el.textContent ?? "",
            ),
          );
          jsonLd = validateJsonLdBlocks(rawJsonLdBlocks);

          await page.screenshot({ path: shotPath, fullPage: true });
        } catch (err) {
          pageErrors.push(`navigation_error: ${err.message || err}`);
        } finally {
          page.off("console", onConsole);
          page.off("pageerror", onPageError);
          page.off("requestfailed", onRequestFailed);
        }

        const passed =
          status === 200 &&
          redirectedFrom === null &&
          jsonLd.ok &&
          pageErrors.length === 0 &&
          consoleErrors.length === 0 &&
          failedRequests.length === 0 &&
          overflowPx <= 2;

        results.push({
          route,
          viewport: vp.name,
          status,
          redirected_from: redirectedFrom,
          overflow_px: overflowPx,
          json_ld_count: jsonLd.validCount,
          json_ld_errors: jsonLd.errors,
          console_errors: consoleErrors,
          page_errors: pageErrors,
          failed_requests: failedRequests,
          screenshot: shotPath,
          elapsed_ms: Date.now() - t0,
          passed,
        });
      }

      await context.close();
    }
  } finally {
    await browser.close();
  }

  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(ROOT, ".verify-evidence", stamp);
  fs.mkdirSync(outDir, { recursive: true });

  const staticSteps = [];
  if (!opts.visualOnly) {
    staticSteps.push(runCmd("check", "npm", ["run", "check"]));
    staticSteps.push(runCmd("typecheck", "npm", ["run", "typecheck"]));
    staticSteps.push(runCmd("test:unit", "npm", ["run", "test:unit"]));
  }

  let serverProc = null;
  let baseUrl = opts.url;
  let visualResults = [];
  let serverError = null;

  try {
    if (!baseUrl) {
      await assertPortFree(opts.port);
      baseUrl = `http://127.0.0.1:${opts.port}`;
      const serverScript = opts.prod ? "start" : "dev";
      serverProc = spawn("npm", ["run", serverScript, "--", "--port", String(opts.port)], {
        cwd: ROOT,
        stdio: "ignore",
        detached: true,
      });
      await waitForServer(baseUrl, serverProc);
    }
    visualResults = await captureVisualEvidence(baseUrl, opts.routes, outDir);
  } catch (err) {
    serverError = String(err.message || err);
  } finally {
    if (serverProc && serverProc.pid) {
      try {
        process.kill(-serverProc.pid, "SIGTERM");
      } catch {
        try {
          serverProc.kill("SIGTERM");
        } catch {
          // ignore
        }
      }
    }
  }

  const staticPassed = staticSteps.every((s) => s.passed);
  const visualPassed =
    !serverError &&
    visualResults.length > 0 &&
    visualResults.every((r) => r.passed);
  const allPassed = staticPassed && visualPassed;

  const evidence = {
    surface: "savvy-web",
    base_url: baseUrl,
    timestamp_utc: new Date().toISOString(),
    passed: allPassed,
    server_error: serverError,
    static_steps: staticSteps,
    visual_checks: visualResults,
  };

  const evidencePath = path.join(outDir, "evidence.json");
  fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2) + "\n");

  console.log(`[${allPassed ? "PASS" : "FAIL"}] Savvy web evidence -> ${evidencePath}`);
  for (const s of staticSteps) {
    console.log(`  - ${s.step}: ${s.passed ? "OK" : "FAIL"} (${s.elapsed_ms}ms)`);
  }
  if (serverError) {
    console.error(`  - server_error: ${serverError}`);
  }
  for (const r of visualResults) {
    const note = r.passed
      ? `HTTP ${r.status}, jsonLd=${r.json_ld_count}, overflow=${r.overflow_px}px`
      : `HTTP ${r.status}, redirected=${Boolean(r.redirected_from)}, jsonLdErr=${r.json_ld_errors.length}, overflow=${r.overflow_px}px, console=${r.console_errors.length}, pageErr=${r.page_errors.length}, reqFail=${r.failed_requests.length}`;
    console.log(`  - [${r.passed ? "OK" : "FAIL"}] ${r.route} (${r.viewport}): ${note}`);
    console.log(`      screenshot: ${r.screenshot}`);
  }

  process.exit(allPassed ? 0 : 1);
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  main();
}
