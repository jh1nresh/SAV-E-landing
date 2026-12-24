#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const defaultRepoRoot = resolve(scriptDir, "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
      if (!existsSync(base)) {
        for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
          if (existsSync(base + ext)) {
            return { url: pathToFileURL(base + ext).href, shortCircuit: true };
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  ASK_SAVVY_SCENARIO_CONFIGS,
  buildEditorialSaveKey,
  resolveAskSavvyGuideHref,
} = await import("../app/lib/ask-savvy-data.ts");
const { ASK_SAVVY_I18N, ASK_SAVVY_LOCALES } = await import("../app/lib/ask-savvy-i18n.ts");

const SCENARIO_ID_RE = /^[a-z0-9_-]{1,48}$/;

const REQUIRED_INTERNAL_ROUTE_PAGES = [
  { href: "/explore", pageFile: "app/explore/page.tsx" },
  { href: "/app", pageFile: "app/app/page.tsx" },
  { href: "/zh-cn/app", pageFile: "app/zh-cn/app/page.tsx" },
  { href: "/en/app", pageFile: "app/en/app/page.tsx" },
  { href: "/ja/app", pageFile: "app/ja/app/page.tsx" },
  { href: "/ko/app", pageFile: "app/ko/app/page.tsx" },
];

const TRAVEL_LOCALE_ROUTE_PAGES = {
  "/zh-tw/travel/": "app/zh-tw/travel/[slug]/page.tsx",
  "/zh-cn/travel/": "app/zh-cn/travel/[slug]/page.tsx",
  "/en/travel/": "app/en/travel/[slug]/page.tsx",
  "/ja/travel/": "app/ja/travel/[slug]/page.tsx",
  "/ko/travel/": "app/ko/travel/[slug]/page.tsx",
};

/**
 * Build-time validator for Ask Savvy editorial scenarios, guide JSON references,
 * placeIds, duplicate options, internal links, public photos, and 5-locale copy.
 */
export function validateAskSavvyConfig(rootDir = defaultRepoRoot, options = {}) {
  const root = resolve(rootDir);
  const scenarioConfigs = options.scenarioConfigs ?? ASK_SAVVY_SCENARIO_CONFIGS;
  const i18nDict = options.i18n ?? ASK_SAVVY_I18N;
  const checkPublicAssets = options.checkPublicAssets ?? true;
  const checkRoutePages = options.checkRoutePages ?? true;

  const errors = [];
  let scenariosChecked = 0;
  let placesChecked = 0;
  let linksChecked = 0;

  if (!Array.isArray(scenarioConfigs) || scenarioConfigs.length === 0) {
    return {
      ok: false,
      scenariosChecked: 0,
      placesChecked: 0,
      linksChecked: 0,
      errors: ["scenarioConfigs must be a non-empty array"],
    };
  }

  // 1. Validate scenario ID uniqueness, format, and presence of entry scenarios
  const scenarioById = new Map();
  let entryCount = 0;
  for (const cfg of scenarioConfigs) {
    if (!cfg || typeof cfg !== "object") {
      errors.push("scenarioConfigs contains a non-object entry");
      continue;
    }
    const id = typeof cfg.id === "string" ? cfg.id.trim() : "";
    if (!id || !SCENARIO_ID_RE.test(id)) {
      errors.push(`invalid scenario id: ${JSON.stringify(cfg.id)}`);
      continue;
    }
    if (scenarioById.has(id)) {
      errors.push(`duplicate scenario id: "${id}"`);
      continue;
    }
    scenarioById.set(id, cfg);
    if (cfg.isEntry) entryCount += 1;
  }

  if (entryCount === 0) {
    errors.push("scenarioConfigs must declare at least one isEntry: true scenario");
  }

  // 2. Load and validate every referenced guide JSON from disk
  const guidesBySlug = new Map();
  const guidePlaceIds = new Map();
  const referencedSlugs = new Set(
    scenarioConfigs
      .map((cfg) => (typeof cfg?.guideSlug === "string" ? cfg.guideSlug.trim() : ""))
      .filter(Boolean),
  );

  for (const slug of referencedSlugs) {
    const guideFile = join(root, "content", "travel", `${slug}.json`);
    if (!existsSync(guideFile)) {
      errors.push(`missing travel guide JSON for configured slug "${slug}": expected content/travel/${slug}.json`);
      continue;
    }

    let parsed;
    try {
      parsed = JSON.parse(readFileSync(guideFile, "utf8"));
    } catch (err) {
      errors.push(
        `invalid JSON in content/travel/${slug}.json: ${err instanceof Error ? err.message : String(err)}`,
      );
      continue;
    }

    if (parsed.slug !== slug) {
      errors.push(
        `content/travel/${slug}.json slug mismatch: expected "${slug}", got ${JSON.stringify(parsed.slug)}`,
      );
    }

    if (!Array.isArray(parsed.places) || parsed.places.length === 0) {
      errors.push(`content/travel/${slug}.json must contain a non-empty places array`);
      continue;
    }

    const idSet = new Set();
    parsed.places.forEach((place, idx) => {
      placesChecked += 1;
      const pid = typeof place?.placeId === "string" ? place.placeId.trim() : "";
      if (!pid) {
        errors.push(`content/travel/${slug}.json places[${idx}] missing placeId`);
        return;
      }
      if (idSet.has(pid)) {
        errors.push(`content/travel/${slug}.json duplicate placeId "${pid}"`);
        return;
      }
      idSet.add(pid);

      // Verify save key format can be constructed from 1-based original index
      try {
        buildEditorialSaveKey(slug, idx + 1);
      } catch (err) {
        errors.push(
          `content/travel/${slug}.json places[${idx}] saveKey error: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      if (checkPublicAssets && typeof place?.photoSrc === "string" && place.photoSrc.startsWith("/")) {
        const assetPath = join(root, "public", place.photoSrc);
        if (!existsSync(assetPath)) {
          errors.push(
            `content/travel/${slug}.json places[${idx}] missing public photo ${place.photoSrc}`,
          );
        }
      }
    });

    guidesBySlug.set(slug, parsed);
    guidePlaceIds.set(slug, idSet);

    // Validate resolved internal guide links for all 5 locales
    for (const locale of ASK_SAVVY_LOCALES) {
      const href = resolveAskSavvyGuideHref(parsed, locale);
      linksChecked += 1;
      if (href.startsWith("/planner")) {
        errors.push(`scenario guide "${slug}" (${locale}) resolved retired /planner link: ${href}`);
        continue;
      }
      const matchedPrefix = Object.keys(TRAVEL_LOCALE_ROUTE_PAGES).find((prefix) =>
        href.startsWith(prefix),
      );
      if (!matchedPrefix) {
        errors.push(`scenario guide "${slug}" (${locale}) resolved unexpected internal href: ${href}`);
        continue;
      }
      if (matchedPrefix === "/en/travel/" && !parsed.en && !parsed.enOnly) {
        errors.push(`scenario guide "${slug}" (${locale}) points to ${href} but guide lacks English translation`);
      }
      if (matchedPrefix === "/ja/travel/" && !parsed.ja) {
        errors.push(`scenario guide "${slug}" (${locale}) points to ${href} but guide lacks Japanese translation`);
      }
      if (matchedPrefix === "/ko/travel/" && !parsed.ko) {
        errors.push(`scenario guide "${slug}" (${locale}) points to ${href} but guide lacks Korean translation`);
      }
      if (matchedPrefix === "/zh-tw/travel/" && parsed.enOnly) {
        errors.push(`scenario guide "${slug}" (${locale}) points to ${href} but guide is enOnly`);
      }
      if (checkRoutePages) {
        const routeFile = join(root, TRAVEL_LOCALE_ROUTE_PAGES[matchedPrefix]);
        if (!existsSync(routeFile)) {
          errors.push(`missing Next.js route page ${TRAVEL_LOCALE_ROUTE_PAGES[matchedPrefix]} for ${href}`);
        }
      }
    }
  }

  // 3. Validate each scenario's placeIds, nextScenarioIds, duplicates, and 5-locale labels/answers
  for (const cfg of scenarioConfigs) {
    if (!cfg || typeof cfg !== "object" || typeof cfg.id !== "string") continue;
    scenariosChecked += 1;
    const id = cfg.id.trim();
    const slug = typeof cfg.guideSlug === "string" ? cfg.guideSlug.trim() : "";
    const placeIds = guidePlaceIds.get(slug);

    if (!slug) {
      errors.push(`scenario "${id}": missing guideSlug`);
    } else if (!placeIds) {
      // Missing guide already reported above
    } else {
      const candidates = Array.isArray(cfg.candidatePlaceIds) ? cfg.candidatePlaceIds : null;
      if (!candidates) {
        errors.push(`scenario "${id}": candidatePlaceIds must be an array`);
      } else {
        if (cfg.allowZeroResults) {
          if (candidates.length > 0) {
            errors.push(`scenario "${id}": allowZeroResults scenario must have empty candidatePlaceIds`);
          }
          if (cfg.primaryPlaceId) {
            errors.push(`scenario "${id}": allowZeroResults scenario must not define primaryPlaceId`);
          }
        } else if (candidates.length === 0) {
          errors.push(`scenario "${id}": candidatePlaceIds cannot be empty unless allowZeroResults is true`);
        }

        const seenCandidates = new Set();
        for (const pid of candidates) {
          if (typeof pid !== "string" || !pid.trim()) {
            errors.push(`scenario "${id}": invalid empty candidatePlaceId`);
            continue;
          }
          if (seenCandidates.has(pid)) {
            errors.push(`scenario "${id}": duplicate candidatePlaceId "${pid}"`);
            continue;
          }
          seenCandidates.add(pid);
          if (!placeIds.has(pid)) {
            errors.push(
              `scenario "${id}": candidatePlaceId "${pid}" does not exist in guide "${slug}"`,
            );
          }
        }

        if (cfg.primaryPlaceId !== undefined) {
          if (typeof cfg.primaryPlaceId !== "string" || !placeIds.has(cfg.primaryPlaceId)) {
            errors.push(
              `scenario "${id}": primaryPlaceId ${JSON.stringify(cfg.primaryPlaceId)} does not exist in guide "${slug}"`,
            );
          }
        }
      }
    }

    // Validate nextScenarioIds
    const nextIds = Array.isArray(cfg.nextScenarioIds) ? cfg.nextScenarioIds : null;
    if (!nextIds) {
      errors.push(`scenario "${id}": nextScenarioIds must be an array`);
    } else {
      const seenNext = new Set();
      for (const nextId of nextIds) {
        if (seenNext.has(nextId)) {
          errors.push(`scenario "${id}": duplicate nextScenarioId "${nextId}"`);
          continue;
        }
        seenNext.add(nextId);
        if (nextId === id) {
          errors.push(`scenario "${id}": nextScenarioIds cannot reference itself`);
        } else if (!scenarioById.has(nextId)) {
          errors.push(`scenario "${id}": dangling nextScenarioId "${nextId}"`);
        }
      }
    }

    // Validate 5-locale labels & answers
    for (const locale of ASK_SAVVY_LOCALES) {
      const label = cfg.label?.[locale];
      const answer = cfg.answer?.[locale];
      if (typeof label !== "string" || label.trim().length === 0) {
        errors.push(`scenario "${id}": missing non-empty label for locale "${locale}"`);
      }
      if (typeof answer !== "string" || answer.trim().length === 0) {
        errors.push(`scenario "${id}": missing non-empty answer for locale "${locale}"`);
      }
    }
  }

  // 4. Verify core internal entry routes exist under app/
  if (checkRoutePages) {
    for (const { href, pageFile } of REQUIRED_INTERNAL_ROUTE_PAGES) {
      linksChecked += 1;
      if (!existsSync(join(root, pageFile))) {
        errors.push(`broken internal route ${href}: missing ${pageFile}`);
      }
    }
  }

  // 5. Verify 5-locale UI dictionary completeness
  for (const locale of ASK_SAVVY_LOCALES) {
    const entry = i18nDict?.[locale];
    if (!entry) {
      errors.push(`ASK_SAVVY_I18N missing locale "${locale}"`);
      continue;
    }
    for (const key of ["headline", "prompt", "zeroResultsTitle", "openPlannerLabel", "appEntryLabel"]) {
      if (typeof entry[key] !== "string" || entry[key].trim().length === 0) {
        errors.push(`ASK_SAVVY_I18N["${locale}"].${key} must be a non-empty string`);
      }
    }
  }
  if (i18nDict?.["zh-Hant"]?.prompt !== "選一個問題，看看地圖怎麼變。") {
    errors.push('ASK_SAVVY_I18N["zh-Hant"].prompt must equal "選一個問題，看看地圖怎麼變。"');
  }
  if (i18nDict?.["zh-Hant"]?.zeroResultsTitle !== "這篇還沒有符合的店") {
    errors.push('ASK_SAVVY_I18N["zh-Hant"].zeroResultsTitle must equal "這篇還沒有符合的店"');
  }

  return {
    ok: errors.length === 0,
    scenariosChecked,
    placesChecked,
    linksChecked,
    errors,
  };
}

const isCli =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const targetRoot = process.argv[2] ? resolve(process.argv[2]) : defaultRepoRoot;
  const result = validateAskSavvyConfig(targetRoot);
  if (!result.ok) {
    for (const err of result.errors) {
      console.error(`check-ask-savvy error: ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `check-ask-savvy: ok (${result.scenariosChecked} scenarios, ${result.placesChecked} places, ${result.linksChecked} links)`,
  );
  process.exit(0);
}
