import { expect, test } from "@playwright/test";

test("official Savvy API resources are discoverable and describe live read operations", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain('rel="service-desc" href="/openapi.json"');
  expect(html).toMatch(/href="\/docs"[^>]*>[\s\S]*?Savvy API/);
  expect(html).toContain('https://github.com/jh1nresh/SAV-E-landing');
  expect(html).toMatch(/<h1\b[^>]*id="ask-hero-heading"/);
  const appHtml = await (await request.get("/app")).text();
  expect(appHtml).toContain('"keywords":"美食地圖收藏 App, 美食地圖, 旅行攻略, place memory"');
  expect(appHtml).toMatch(/<h1\b[^>]*id="sk-hero-heading"/);
  expect(appHtml).toContain("釘上地圖");
  for (const path of ["/docs", "/llms.txt", "/docs.md"]) {
    const doc = await request.get(path);
    expect(doc.ok(), path).toBe(true);
    expect(await doc.text(), path).toContain("/openapi.json");
  }

  const resource = await request.get("/openapi.json", { headers: { Accept: "application/json" } });
  expect(resource.ok()).toBe(true);
  expect(resource.headers()["content-type"]).toContain("application/json");
  const spec = await resource.json();
  expect(spec.openapi).toBe("3.1.1");
  expect(spec.servers[0].url).toBe("https://savvy.jeezlabs.io");
  expect(Object.keys(spec.paths).sort()).toEqual([
    "/api/mcp",
    "/api/public/content",
    "/api/v1/places/directory",
    "/api/v1/places/search",
    "/api/v1/places/{slug}",
    "/trips/library.json",
  ]);
  const dirParams = spec.paths["/api/v1/places/directory"].get.parameters.map(
    (p: { name: string }) => p.name,
  );
  expect(dirParams).toEqual(["q", "city", "china_only", "limit"]);
  const docsHtml = await (await request.get("/docs")).text();
  expect(docsHtml).toContain("/api/v1/places/directory");
  expect(docsHtml).not.toContain("73 cities");
  expect(docsHtml).not.toContain("5,127+");
  const docsMd = await (await request.get("/docs.md")).text();
  expect(docsMd).toContain("/api/v1/places/directory");
  expect(docsMd).not.toMatch(/no supported public account API,\s*MCP server/i);
  const mcpManifest = await (await request.get("/api/mcp")).json();
  expect(mcpManifest.description).toContain(`${mcpManifest.catalog_stats.cities_covered} cities`);
  expect(docsHtml).toContain(`${mcpManifest.catalog_stats.cities_covered} cities`);
  const ids = new Set();
  for (const operations of Object.values(spec.paths)) {
    const ops = operations as Record<string, { operationId: string; description: string }>;
    expect(ops.get).toBeTruthy();
    for (const op of Object.values(ops)) {
      expect(op.operationId).toBeTruthy();
      expect(op.description).toBeTruthy();
      expect(ids.has(op.operationId)).toBe(false);
      ids.add(op.operationId);
    }
  }

  const catalog = await request.get("/trips/library.json", { headers: { Accept: "application/json" } });
  expect(catalog.ok()).toBe(true);
  const rows = await catalog.json();
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row.kind).toMatch(/^(guide|post)$/);
    expect(row.href).toMatch(/^\//);
    expect(row.title).toBeTruthy();
    if (row.kind === "post") expect(row.source).toMatch(/^https:\/\/www\.threads\.com\//);
  }

  const document = await request.get("/api/public/content", { params: { path: "/zh-tw/travel" }, headers: { Accept: "application/json" } });
  expect(document.ok()).toBe(true);
  expect(document.headers()["content-type"]).toContain("application/json");
  const markdown = await (await request.get("/zh-tw/travel", { headers: { Accept: "text/markdown" } })).text();
  expect(await document.json()).toEqual({ url: "https://savvy.jeezlabs.io/zh-tw/travel", markdown });
  const head = await request.head("/api/public/content", { params: { path: "/" } });
  expect(head.status()).toBe(200);
  expect(await head.text()).toBe("");

  const dirRes = await request.get("/api/v1/places/directory", {
    params: { q: "咖啡", city: "taipei", limit: "3" },
    headers: { Accept: "application/json" },
  });
  expect(dirRes.ok()).toBe(true);
  expect(dirRes.headers()["content-type"]).toContain("application/json");
  expect(dirRes.headers()["access-control-allow-origin"]).toBe("*");
  const dirBody = await dirRes.json();
  expect(dirBody.city).toBe("taipei");
  expect(dirBody.total_catalog_places).toBeGreaterThanOrEqual(98021);
  expect(dirBody.directory_only_count).toBeGreaterThanOrEqual(92550);
  expect(dirBody.places.length).toBeGreaterThanOrEqual(1);
  expect(dirBody.places.length).toBeLessThanOrEqual(3);
  for (const place of dirBody.places) {
    expect(place.city).toBe("taipei");
    expect(place.display_gcj02).toBeNull();
    expect(place.unbiased_consensus.source_count).toBe(0);
    expect(place.links).toEqual([]);
  }

  const dirChina = await request.get("/api/v1/places/directory", {
    params: { q: "咖啡", city: "shanghai", china_only: "true", limit: "2" },
    headers: { Accept: "application/json" },
  });
  expect(dirChina.ok()).toBe(true);
  const dirChinaBody = await dirChina.json();
  expect(dirChinaBody.places.length).toBeGreaterThanOrEqual(1);
  for (const place of dirChinaBody.places) {
    expect(place.region_jurisdiction).toBe("CN_MAINLAND");
    expect(place.inbound_china_kit?.zh_taxi_card).toBeTruthy();
  }

  const dirHead = await request.head("/api/v1/places/directory", {
    params: { q: "咖啡", city: "taipei", limit: "1" },
  });
  expect(dirHead.status()).toBe(200);
  expect(await dirHead.text()).toBe("");
});

test("invalid, missing and unsupported public API requests return actionable Problem Details", async ({ request }) => {
  for (const [method, path, status, code] of [
    ["GET", "/api/public/content", 400, "invalid_path"],
    ["GET", "/api/public/content?path=%2Fa&path=%2Fb", 400, "invalid_path"],
    ["GET", "/api/public/content?path=%2F%2Fexample.org", 400, "invalid_path"],
    ["GET", "/api/public/content?path=%2Fprivacy%3Ftoken%3Dprivate-fixture", 400, "invalid_path"],
    ["GET", "/api/public/content?path=%2Fprivate-fixture", 404, "content_not_found"],
    ["GET", "/api/public/content?path=%2Fapi%2Ftest-list", 404, "content_not_found"],
    ["GET", "/api/public/private-fixture", 404, "endpoint_not_found"],
    ["POST", "/api/public/content", 405, "method_not_allowed"],
    ["GET", "/api/v1/places/directory?q=cafe&limit=abc", 400, "invalid_limit"],
    ["GET", "/api/v1/places/directory?q=cafe&limit=0", 400, "invalid_limit"],
    [`GET`, `/api/v1/places/directory?q=${"a".repeat(161)}`, 400, "invalid_query"],
    [`GET`, `/api/v1/places/directory?q=cafe&city=${"c".repeat(65)}`, 400, "invalid_city"],
    ["POST", "/api/v1/places/directory", 405, "method_not_allowed"],
  ] as const) {
    const response = await request.fetch(path, { method, headers: { Accept: "application/json" } });
    expect(response.status(), path).toBe(status);
    expect(response.headers()["content-type"], path).toContain("application/problem+json");
    const problem = await response.json();
    expect(problem).toMatchObject({ type: "about:blank", status, code });
    for (const property of ["title", "detail", "hint"]) expect(problem[property], path).toBeTruthy();
    expect(JSON.stringify(problem), path).not.toContain("private-fixture");
    if (status === 405) expect(response.headers().allow).toBe("GET, HEAD, OPTIONS");
  }
});
