import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    let base = null;
    if (specifier.startsWith("@/")) {
      base = resolve(repoRoot, specifier.slice(2));
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (base && !existsSync(base)) {
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        if (existsSync(base + ext)) {
          return { url: pathToFileURL(base + ext).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const directoryRoute = await import("../../app/api/v1/places/directory/route.ts");

function resolveRef(spec, ref) {
  assert.ok(ref.startsWith("#/components/schemas/"), `unsupported $ref: ${ref}`);
  const name = ref.slice("#/components/schemas/".length);
  const target = spec.components?.schemas?.[name];
  assert.ok(target, `missing referenced schema: ${ref}`);
  return target;
}

function matchesType(value, expectedType) {
  if (expectedType === "null") return value === null;
  if (expectedType === "array") return Array.isArray(value);
  if (expectedType === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
  if (expectedType === "integer") return typeof value === "number" && Number.isInteger(value);
  if (expectedType === "number") return typeof value === "number" && Number.isFinite(value);
  if (expectedType === "string") return typeof value === "string";
  if (expectedType === "boolean") return typeof value === "boolean";
  return false;
}

function validateAgainstSchema(spec, rawSchema, value, path = "$") {
  const schema = rawSchema.$ref ? resolveRef(spec, rawSchema.$ref) : rawSchema;

  if (schema.oneOf) {
    let matched = 0;
    const errors = [];
    for (const branch of schema.oneOf) {
      try {
        validateAgainstSchema(spec, branch, value, path);
        matched += 1;
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
    assert.equal(matched, 1, `${path}: expected exactly 1 oneOf match, got ${matched} (${errors.join("; ")})`);
    return;
  }

  if (schema.type) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    assert.ok(
      allowed.some((t) => matchesType(value, t)),
      `${path}: expected type ${allowed.join("|")}, got ${value === null ? "null" : Array.isArray(value) ? "array" : typeof value}`,
    );
  }

  if (schema.const !== undefined) {
    assert.deepEqual(value, schema.const, `${path}: expected const ${JSON.stringify(schema.const)}`);
  }

  if (schema.enum) {
    assert.ok(
      schema.enum.includes(value),
      `${path}: value ${JSON.stringify(value)} not in enum ${JSON.stringify(schema.enum)}`,
    );
  }

  if (typeof value === "number" && schema.minimum !== undefined) {
    assert.ok(value >= schema.minimum, `${path}: expected >= ${schema.minimum}, got ${value}`);
  }

  if (Array.isArray(value) && schema.items) {
    for (let i = 0; i < value.length; i += 1) {
      validateAgainstSchema(spec, schema.items, value[i], `${path}[${i}]`);
    }
  }

  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const keys = Object.keys(value);
    if (schema.required) {
      for (const req of schema.required) {
        assert.ok(
          Object.prototype.hasOwnProperty.call(value, req),
          `${path}: missing required key "${req}"`,
        );
      }
    }
    if (schema.additionalProperties === false && schema.properties) {
      for (const key of keys) {
        assert.ok(
          Object.prototype.hasOwnProperty.call(schema.properties, key),
          `${path}: unexpected additional property "${key}"`,
        );
      }
    }
    if (schema.properties) {
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        if (Object.prototype.hasOwnProperty.call(value, propName)) {
          validateAgainstSchema(spec, propSchema, value[propName], `${path}.${propName}`);
        }
      }
    }
    if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
      for (const key of keys) {
        if (!schema.properties || !Object.prototype.hasOwnProperty.call(schema.properties, key)) {
          validateAgainstSchema(spec, schema.additionalProperties, value[key], `${path}.${key}`);
        }
      }
    }
  }
}

function collectRefs(node, acc = []) {
  if (!node || typeof node !== "object") return acc;
  if (Array.isArray(node)) {
    for (const item of node) collectRefs(item, acc);
    return acc;
  }
  if (typeof node.$ref === "string") acc.push(node.$ref);
  for (const val of Object.values(node)) collectRefs(val, acc);
  return acc;
}

test("OpenAPI 3.1.1 spec documents GET /api/v1/places/directory with exact parameters, schemas, and 98,021-place 3-tier description", () => {
  const spec = JSON.parse(readFileSync(join(repoRoot, "public/openapi.json"), "utf8"));
  assert.equal(spec.openapi, "3.1.1");
  assert.match(spec.info.description, /98,021/);
  assert.match(spec.info.description, /3-tier/i);

  // Every $ref across the entire spec must resolve cleanly.
  for (const ref of collectRefs(spec)) {
    resolveRef(spec, ref);
  }

  // Every operation must have a unique operationId and non-empty description.
  const seenIds = new Set();
  for (const [routePath, pathItem] of Object.entries(spec.paths)) {
    assert.ok(pathItem.get, `${routePath} must define get`);
    for (const [method, op] of Object.entries(pathItem)) {
      assert.ok(op.operationId, `${method} ${routePath} missing operationId`);
      assert.ok(op.description, `${method} ${routePath} missing description`);
      assert.equal(seenIds.has(op.operationId), false, `duplicate operationId ${op.operationId}`);
      seenIds.add(op.operationId);
    }
  }

  const dirOp = spec.paths["/api/v1/places/directory"]?.get;
  assert.ok(dirOp, "public/openapi.json missing GET /api/v1/places/directory");
  assert.equal(dirOp.operationId, "searchPlacesDirectory");
  assert.deepEqual(dirOp.security, []);

  // Parameters must strictly match app/api/v1/places/directory/route.ts (no invented params like offset).
  const paramNames = dirOp.parameters.map((p) => p.name);
  assert.deepEqual(paramNames, ["q", "city", "china_only", "limit"]);
  for (const p of dirOp.parameters) {
    assert.equal(p.in, "query");
    assert.equal(p.required, false);
    assert.ok(p.description && p.description.length > 10, `param ${p.name} needs description`);
    assert.notEqual(p.example, undefined, `param ${p.name} needs example`);
  }

  const limitParam = dirOp.parameters.find((p) => p.name === "limit");
  assert.equal(limitParam.schema.minimum, 1);
  assert.equal(limitParam.schema.maximum, 30);
  assert.equal(limitParam.schema.default, 12);

  // 200, 400, 405 responses must be documented with matching content types & schemas.
  const res200 = dirOp.responses["200"];
  assert.ok(res200?.content?.["application/json"]?.schema);
  assert.equal(res200.content["application/json"].schema.$ref, "#/components/schemas/PlacesDirectorySearchResponse");
  // Validate the embedded OpenAPI 200 example itself against the schema.
  validateAgainstSchema(
    spec,
    res200.content["application/json"].schema,
    res200.content["application/json"].example,
    "example200",
  );

  for (const errCode of ["400", "405"]) {
    const errRes = dirOp.responses[errCode];
    assert.ok(errRes, `missing ${errCode} response on /api/v1/places/directory`);
    assert.equal(
      errRes.content?.["application/problem+json"]?.schema?.$ref,
      "#/components/schemas/PublicApiProblem",
    );
  }
  assert.equal(dirOp.responses["405"].headers?.Allow?.schema?.const, "GET, HEAD, OPTIONS");
});

test("GET /api/v1/places/directory live responses strictly conform to OpenAPI PlacesDirectorySearchResponse & PublicApiProblem schemas", async () => {
  const spec = JSON.parse(readFileSync(join(repoRoot, "public/openapi.json"), "utf8"));
  const successSchema = spec.paths["/api/v1/places/directory"].get.responses["200"].content["application/json"].schema;
  const problemSchema = spec.paths["/api/v1/places/directory"].get.responses["400"].content["application/problem+json"].schema;

  // 1. Valid city-filtered query (Taipei)
  const taipeiRes = await directoryRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/v1/places/directory?q=%E5%92%96%E5%95%A1&city=taipei&limit=5"),
  );
  assert.equal(taipeiRes.status, 200);
  assert.equal(taipeiRes.headers.get("Access-Control-Allow-Origin"), "*");
  assert.match(taipeiRes.headers.get("Cache-Control") ?? "", /s-maxage=300/);
  const taipeiBody = await taipeiRes.json();
  validateAgainstSchema(spec, successSchema, taipeiBody, "taipei");
  assert.equal(taipeiBody.city, "taipei");
  assert.ok(taipeiBody.total_catalog_places >= 98021);
  assert.ok(taipeiBody.directory_only_count >= 92550);
  assert.ok(taipeiBody.places.length >= 1 && taipeiBody.places.length <= 5);
  for (const place of taipeiBody.places) {
    assert.equal(place.city, "taipei");
    assert.equal(place.display_gcj02, null);
    assert.equal(place.inbound_china_kit, null);
  }

  // 2. Mainland China china_only=true query (must populate inbound_china_kit)
  const chinaRes = await directoryRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/v1/places/directory?q=%E5%92%96%E5%95%A1&city=shanghai&china_only=true&limit=3"),
  );
  assert.equal(chinaRes.status, 200);
  const chinaBody = await chinaRes.json();
  validateAgainstSchema(spec, successSchema, chinaBody, "shanghai-china-only");
  assert.ok(chinaBody.places.length >= 1);
  for (const place of chinaBody.places) {
    assert.equal(place.region_jurisdiction, "CN_MAINLAND");
    assert.ok(place.inbound_china_kit && place.inbound_china_kit.zh_taxi_card.includes(place.canonical_name));
  }

  // 3. Empty query returns 200 with empty places and catalog totals
  const emptyRes = await directoryRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/v1/places/directory?city=taipei"),
  );
  assert.equal(emptyRes.status, 200);
  const emptyBody = await emptyRes.json();
  validateAgainstSchema(spec, successSchema, emptyBody, "empty-q");
  assert.equal(emptyBody.query, "");
  assert.equal(emptyBody.total_matches, 0);
  assert.deepEqual(emptyBody.places, []);

  // 4. Limit > 30 clamps to 30; undocumented extra params like offset are harmlessly ignored
  const clampedRes = await directoryRoute.GET(
    new Request("https://savvy.jeezlabs.io/api/v1/places/directory?q=%E5%92%96%E5%95%A1&city=taipei&limit=99&offset=10"),
  );
  assert.equal(clampedRes.status, 200);
  const clampedBody = await clampedRes.json();
  validateAgainstSchema(spec, successSchema, clampedBody, "clamped");
  assert.ok(clampedBody.places.length <= 30);

  // 5. HEAD and OPTIONS
  const headRes = await directoryRoute.HEAD(
    new Request("https://savvy.jeezlabs.io/api/v1/places/directory?q=%E5%92%96%E5%95%A1&city=taipei&limit=1"),
  );
  assert.equal(headRes.status, 200);
  assert.equal(await headRes.text(), "");
  const optRes = directoryRoute.OPTIONS();
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get("Access-Control-Allow-Origin"), "*");

  // 6. 400 Problem Details validation errors
  for (const [url, expectedCode] of [
    ["https://savvy.jeezlabs.io/api/v1/places/directory?q=cafe&limit=0", "invalid_limit"],
    ["https://savvy.jeezlabs.io/api/v1/places/directory?q=cafe&limit=-5", "invalid_limit"],
    ["https://savvy.jeezlabs.io/api/v1/places/directory?q=cafe&limit=abc", "invalid_limit"],
    [`https://savvy.jeezlabs.io/api/v1/places/directory?q=${"a".repeat(161)}`, "invalid_query"],
    [`https://savvy.jeezlabs.io/api/v1/places/directory?q=cafe&city=${"c".repeat(65)}`, "invalid_city"],
  ]) {
    const errRes = await directoryRoute.GET(new Request(url));
    assert.equal(errRes.status, 400, url);
    assert.match(errRes.headers.get("Content-Type") ?? "", /application\/problem\+json/i);
    assert.equal(errRes.headers.get("Cache-Control"), "no-store");
    const problem = await errRes.json();
    validateAgainstSchema(spec, problemSchema, problem, `err-${expectedCode}`);
    assert.equal(problem.status, 400);
    assert.equal(problem.code, expectedCode);
  }

  // 7. 405 Method Not Allowed on POST
  const postRes = directoryRoute.POST();
  assert.equal(postRes.status, 405);
  assert.equal(postRes.headers.get("Allow"), "GET, HEAD, OPTIONS");
  assert.match(postRes.headers.get("Content-Type") ?? "", /application\/problem\+json/i);
  const postProblem = await postRes.json();
  validateAgainstSchema(spec, problemSchema, postProblem, "post-405");
  assert.equal(postProblem.status, 405);
  assert.equal(postProblem.code, "method_not_allowed");
});

test("/docs hub client documents GET /api/v1/places/directory in both REST list and cURL quickstart", () => {
  const docsSrc = readFileSync(join(repoRoot, "app/docs/DocsHubClient.tsx"), "utf8");
  assert.match(docsSrc, /\/api\/v1\/places\/directory\?q=&amp;city=&amp;china_only=&amp;limit=/);
  assert.match(docsSrc, /\/api\/v1\/places\/directory\?q=coffee&city=taipei&limit=5/);
  assert.match(docsSrc, /className="guide-header"/);
});
