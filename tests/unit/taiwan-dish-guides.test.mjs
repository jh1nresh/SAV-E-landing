import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { hasUnapprovedVendorMention } from "../../scripts/public-guide-copy.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
    }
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
  load(url, context, nextLoad) {
    if (url.startsWith("file:") && url.endsWith(".json")) {
      return {
        format: "json",
        source: readFileSync(fileURLToPath(url), "utf8"),
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const travelContentMod = await import("../../app/zh-tw/travel/content.ts");
const sitemapMod = await import("../../app/sitemap.ts");
const markdownMod = await import("../../lib/markdown.ts");
const metroEditorialMod = await import("../../lib/metro-editorial.ts");
const coversMod = await import("../../lib/editorial-covers.ts");

const metroPublic = JSON.parse(
  readFileSync(join(repoRoot, "app/metro/metro.public.json"), "utf8"),
);

const DISH_GUIDE_SLUGS = [
  "taipei-dan-bing-by-mrt",
  "taipei-lu-rou-fan-by-mrt",
  "taipei-beef-noodle-soup-by-mrt",
  "taipei-oyster-vermicelli-by-mrt",
  "taipei-shaved-ice-and-douhua-by-mrt",
];

const taipeiStationsBySlug = new Map(
  (metroPublic.foodStations ?? []).map((station) => [station.slug, station]),
);

const verifiedAddresses = new Set(
  (metroPublic.foodStations ?? []).flatMap((station) =>
    (station.shops ?? []).map((shop) => shop.address).filter(Boolean),
  ),
);

test("all 5 Taiwan Dish Guides exist in enTravelGuides, travelGuides, sitemap(), and have existing photo covers", () => {
  const enBySlug = new Map(travelContentMod.enTravelGuides.map((g) => [g.slug, g]));
  const zhBySlug = new Map(travelContentMod.travelGuides.map((g) => [g.slug, g]));
  const sitemapUrls = new Set(sitemapMod.default().map((entry) => entry.url));

  for (const slug of DISH_GUIDE_SLUGS) {
    const enGuide = enBySlug.get(slug);
    const zhGuide = zhBySlug.get(slug);
    assert.ok(enGuide, `missing ${slug} in enTravelGuides`);
    assert.ok(zhGuide, `missing ${slug} in travelGuides`);
    assert.equal(enGuide.city, "台北");
    assert.equal(enGuide.en.city, "Taipei");

    assert.ok(
      sitemapUrls.has(`https://savvy.jeezlabs.io/en/travel/${slug}`),
      `missing /en/travel/${slug} in sitemap()`,
    );
    assert.ok(
      sitemapUrls.has(`https://savvy.jeezlabs.io/zh-tw/travel/${slug}`),
      `missing /zh-tw/travel/${slug} in sitemap()`,
    );

    const cover = coversMod.getTravelCover(slug, enGuide.region, enGuide.city);
    assert.equal(cover.kind, "photo", `expected photo cover for ${slug}`);
    assert.ok(
      existsSync(join(repoRoot, "public", cover.src)),
      `missing cover asset public${cover.src} for ${slug}`,
    );
  }
});

test("all 5 Taiwan Dish Guides have verified metro.public.json shops, valid bilingual tables, FAQs, and zero placeholder or forbidden URLs", () => {
  const enBySlug = new Map(travelContentMod.enTravelGuides.map((g) => [g.slug, g]));
  const zhBySlug = new Map(travelContentMod.travelGuides.map((g) => [g.slug, g]));
  const forbiddenUrlRe = /example\.com|#example|placeholder|maps\.google|googleapis|gstatic/i;

  for (const slug of DISH_GUIDE_SLUGS) {
    const rawJson = readFileSync(join(repoRoot, "content/travel", `${slug}.json`), "utf8");
    assert.equal(
      hasUnapprovedVendorMention(rawJson),
      false,
      `unapproved vendor mention in ${slug}.json`,
    );
    assert.equal(forbiddenUrlRe.test(rawJson), false, `forbidden/placeholder URL in ${slug}.json`);

    const guide = enBySlug.get(slug);
    assert.ok(guide);

    // Places: 5-6 verified shops with verbatim addresses in metro.public.json & Apple Maps URLs
    assert.ok(
      Array.isArray(guide.places) && guide.places.length >= 5 && guide.places.length <= 6,
      `expected 5-6 verified places in ${slug}, got ${guide.places?.length}`,
    );
    for (const place of guide.places) {
      assert.ok(
        verifiedAddresses.has(place.localAddress),
        `unverified address in ${slug}: "${place.localAddress}" not found verbatim in metro.public.json`,
      );
      const mapUrl = new URL(place.mapHref);
      assert.equal(mapUrl.protocol, "https:");
      assert.equal(mapUrl.hostname, "maps.apple.com");
      assert.ok(place.metro && place.metroEn, `missing bilingual metro transit in ${slug}/${place.name}`);
    }

    // Bilingual comparison tables + Mandarin pronunciation tables + FAQs
    for (const [localeLabel, localized] of [
      ["zh-Hant", guide],
      ["en", guide.en],
    ]) {
      assert.ok(
        Array.isArray(localized.tldr) && localized.tldr.length >= 3,
        `expected >= 3 TL;DR points in ${slug} (${localeLabel})`,
      );
      assert.ok(
        Array.isArray(localized.faqs) && localized.faqs.length >= 4,
        `expected >= 4 FAQs in ${slug} (${localeLabel})`,
      );

      const comparisonTable = localized.sections[0]?.table;
      assert.ok(comparisonTable, `missing shop comparison table in ${slug} (${localeLabel})`);
      assert.equal(
        comparisonTable.rows.length,
        guide.places.length,
        `comparison table row count must match places count in ${slug} (${localeLabel})`,
      );
      for (const row of comparisonTable.rows) {
        assert.equal(row.length, comparisonTable.columns.length);
        for (const cell of row) {
          assert.ok(cell.trim().length > 0, `empty table cell in ${slug} (${localeLabel})`);
        }
      }

      const pronunciationTable = localized.sections[1]?.table;
      assert.ok(
        pronunciationTable && pronunciationTable.rows.length >= 4,
        `missing Chinese ordering + pinyin table in ${slug} (${localeLabel})`,
      );

      // Verify every internal link in sections resolves to a real station or sibling travel guide
      let metroLinkCount = 0;
      let siblingLinkCount = 0;
      for (const section of localized.sections) {
        for (const paragraph of section.paragraphs) {
          for (const link of paragraph.links ?? []) {
            const parsed = new URL(link.href);
            assert.equal(parsed.protocol, "https:");
            assert.equal(parsed.hostname, "savvy.jeezlabs.io");
            const enMetroMatch = /^\/en\/metro\/([a-z0-9-]+)$/.exec(parsed.pathname);
            const zhMetroMatch = /^\/metro\/([a-z0-9-]+)$/.exec(parsed.pathname);
            const enTravelMatch = /^\/en\/travel\/([a-z0-9-]+)$/.exec(parsed.pathname);
            const zhTravelMatch = /^\/zh-tw\/travel\/([a-z0-9-]+)$/.exec(parsed.pathname);
            if (enMetroMatch) {
              assert.ok(
                taipeiStationsBySlug.has(enMetroMatch[1]),
                `broken /en/metro/${enMetroMatch[1]} link in ${slug}`,
              );
              metroLinkCount += 1;
            } else if (zhMetroMatch) {
              assert.ok(
                taipeiStationsBySlug.has(zhMetroMatch[1]),
                `broken /metro/${zhMetroMatch[1]} link in ${slug}`,
              );
              metroLinkCount += 1;
            } else if (enTravelMatch) {
              assert.notEqual(enTravelMatch[1], slug, `self-link in ${slug}`);
              assert.ok(enBySlug.has(enTravelMatch[1]), `broken sibling link /en/travel/${enTravelMatch[1]}`);
              siblingLinkCount += 1;
            } else if (zhTravelMatch) {
              assert.notEqual(zhTravelMatch[1], slug, `self-link in ${slug}`);
              assert.ok(zhBySlug.has(zhTravelMatch[1]), `broken sibling link /zh-tw/travel/${zhTravelMatch[1]}`);
              siblingLinkCount += 1;
            }
          }
        }
      }
      assert.ok(metroLinkCount >= 5, `expected >= 5 verified MRT station links in ${slug} (${localeLabel})`);
      assert.equal(siblingLinkCount, 4, `expected 4 sibling dish guide links in ${slug} (${localeLabel})`);
    }
  }
});

test("bidirectional station -> dish guide cross-linking works for every linked Taipei MRT station and rejects external spoofed URLs", () => {
  const enBySlug = new Map(travelContentMod.enTravelGuides.map((g) => [g.slug, g]));

  for (const dishSlug of DISH_GUIDE_SLUGS) {
    const guide = enBySlug.get(dishSlug);
    const linkedStations = new Set();
    for (const section of guide.en.sections) {
      for (const paragraph of section.paragraphs) {
        for (const link of paragraph.links ?? []) {
          const match = /^https:\/\/savvy\.jeezlabs\.io\/en\/metro\/([a-z0-9-]+)$/.exec(link.href);
          if (match) linkedStations.add(match[1]);
        }
      }
    }
    assert.ok(linkedStations.size >= 5, `expected >= 5 station links in ${dishSlug}`);

    for (const stationSlug of linkedStations) {
      const station = taipeiStationsBySlug.get(stationSlug);
      assert.ok(station, `station ${stationSlug} must exist in metro.public.json`);
      const related = metroEditorialMod.relatedEnglishTravelGuidesForStation(
        station,
        travelContentMod.enTravelGuides,
      );
      const relatedSlugs = related.map((g) => g.slug);
      assert.equal(
        new Set(relatedSlugs).size,
        relatedSlugs.length,
        `duplicate related travel guides on station ${stationSlug}`,
      );
      assert.ok(
        relatedSlugs.includes(dishSlug),
        `station /en/metro/${stationSlug} did not cross-link back to ${dishSlug}; got [${relatedSlugs.join(", ")}]`,
      );
    }
  }

  // Counterexample: external domain with /en/metro/<slug> path must NOT be treated as an internal link
  const spoofedGuides = [
    {
      slug: "spoofed-guide",
      en: {
        city: "Shanghai",
        sections: [
          {
            paragraphs: [
              { links: [{ href: "https://evil.example/en/metro/dongmen" }] },
            ],
          },
        ],
      },
    },
    {
      slug: "real-taipei-guide",
      en: { city: "Taipei", sections: [] },
    },
  ];
  const dongmenRelated = metroEditorialMod.relatedEnglishTravelGuidesForStation(
    { slug: "dongmen", city: "taipei" },
    spoofedGuides,
  );
  assert.deepEqual(
    dongmenRelated.map((g) => g.slug),
    ["real-taipei-guide"],
    "external host link must never trigger reverse station cross-link",
  );

  // Counterexample: prototype-chain station slugs must never throw TypeError on curated lookup
  for (const protoSlug of ["constructor", "toString", "valueOf", "hasOwnProperty", "__proto__"]) {
    const res = metroEditorialMod.relatedEnglishTravelGuidesForStation(
      { slug: protoSlug, city: "taipei" },
      spoofedGuides,
    );
    assert.deepEqual(
      res.map((g) => g.slug),
      ["real-taipei-guide"],
      `prototype key ${protoSlug} must safely fall back without throwing`,
    );
  }
});

test("markdownFor(), getLlmsText(), and getLlmsFullText() render all 5 Taiwan Dish Guides cleanly", () => {
  const llms = markdownMod.getLlmsText();
  const llmsFull = markdownMod.getLlmsFullText();

  for (const slug of DISH_GUIDE_SLUGS) {
    const enMd = markdownMod.markdownFor(`/en/travel/${slug}`);
    const zhMd = markdownMod.markdownFor(`/zh-tw/travel/${slug}`);
    assert.ok(enMd && enMd.includes("# "), `markdownFor(/en/travel/${slug}) failed`);
    assert.ok(zhMd && zhMd.includes("# "), `markdownFor(/zh-tw/travel/${slug}) failed`);
    assert.ok(enMd.includes("| Shop |"), `expected English comparison table in ${slug} markdown`);
    assert.ok(zhMd.includes("| 店家 |"), `expected zh-Hant comparison table in ${slug} markdown`);
    assert.ok(enMd.includes("Pinyin"), `expected pronunciation table in ${slug} markdown`);
    assert.ok(llms.includes(`/en/travel/${slug}.md`), `missing ${slug} in /llms.txt`);
    assert.ok(llmsFull.includes(`/en/travel/${slug}.md`), `missing ${slug} in /llms-full.txt`);
  }
});
