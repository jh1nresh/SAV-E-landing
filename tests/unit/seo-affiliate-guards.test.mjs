import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import {
  auditAgentsMd,
  auditRobotsSource,
  auditTravelContentJson,
  checkAgentsMdContract,
  findKlookPrimaryExclusionsInSource,
  findMissingAffiliateRelInSource,
  findStaleLaunchDateDriftInText,
  findStalePricingDriftInText,
  findUnscopedE2eAnchorLocators,
  runSeoAffiliateGuards,
} from "../../scripts/check-seo-affiliate-guards.mjs";

const REPO_ROOT = resolve(new URL("../..", import.meta.url).pathname);
const CLI_PATH = join(REPO_ROOT, "scripts/check-seo-affiliate-guards.mjs");

const CLEAN_AGENTS_MD = `# AGENTS.md

- Verify: \`npm run check\` (full matrix in \`.github/workflows/ci.yml\`).
- Never commit secrets, credentials, or private user data.
- Require explicit approval before deploying (\`vercel --prod\`), merging PRs, or mutating external services.

<!-- BEGIN:nextjs-agent-rules -->
managed
<!-- END:nextjs-agent-rules -->
`;

const CLEAN_ROBOTS_TS = `export const PRIVATE_DISALLOW_PATHS = [
  "/r/",
  "/u/",
  "/my/",
  "/api/affiliate-click/",
  "/api/out/",
  "/*?*place=",
  "/*?*city=",
  "/*?*lang=",
] as const;

export default function robots() {
  return { rules: [{ userAgent: "*", allow: "/", disallow: [...PRIVATE_DISALLOW_PATHS] }] };
}
`;

const CLEAN_AFFILIATES_SOURCE = `
// Comment with apostrophe: doesn't break parser
const TRAVEL_SEEDS = {
  "taiwan-theme-parks": [
    {
      merchant: "klook",
      primary: true,
      label: "六福村主題遊樂園電子門票（12% 高佣）",
      labelEn: "Leofoo Village Theme Park E-Ticket",
      targetUrl: "https://www.klook.com/zh-TW/activity/3328-leofoo-village-theme-park-taipei/",
    },
    {
      merchant: "kkday",
      primary: true,
      label: "台北美食餐券與展覽聯票（KKday 非 Klook 排除）",
      targetUrl: "https://www.kkday.com/zh-tw/product/productlist?keyword=%E5%8F%B0%E5%8C%97%E9%A4%90%E5%88%B8",
    },
    {
      merchant: "klook",
      label: "非主推資訊連結（無 primary: true）台北展覽",
      targetUrl: "https://www.klook.com/zh-TW/activity/18104-taipei-101-observatory-ticket/",
    },
  ],
};
`;

const CLEAN_TRAVEL_JSON = {
  slug: "north-taiwan-hot-springs",
  sourceUrl: "https://www.threads.net/@savvysave_/post/ABC123",
  places: [
    {
      name: "享溫泉",
      ticketHref:
        "https://tp.media/r?marker=810133&trs=605221&p=4110&sub_id=web_nths_01&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F47700-xiang-hot-spring-spa-beitou%2F",
    },
  ],
  sections: [
    {
      paragraphs: [
        {
          links: [
            {
              label: "查飯店",
              href: "https://tw.trip.com/hotels/detail/?cityId=617&Allianceid=11467744&SID=336761006&trip_sub1=web_tp_nye_united&locale=zh-TW",
            },
          ],
        },
      ],
    },
  ],
};

test("Rule 1: stale pricing drift catches 15-place variants and ignores clean 50-place / non-pricing copy", () => {
  const clean =
    "Savvy Free includes 50 saved places and 10 daily AI requests. 免費版可存 50 處地點。拉麵一碗 NT$15，Top 15 排行榜，步行 15 分鐘。";
  assert.deepEqual(findStalePricingDriftInText(clean), []);

  for (const claim of ["免費先存 15 家", "免費存15家", "免費就能先存 15 家", "免费先存15家"]) {
    assert.equal(findStalePricingDriftInText(claim).length, 1);
  }
  assert.deepEqual(findStalePricingDriftInText("免費先存 50 家。15 家餐廳推薦，免費接駁 15 分鐘。"), []);

  const violating = [
    "免費版可存 15 處地點且 AI 擷取免費開放。",
    "Savvy 免費版可保存 15 個已確認地點，若口袋名單超過 15 處可升級 Pro。",
    "若原有口袋名單超過 15 筆請先精選。",
    "Free tier allows 15 saved places without ads.",
    "Get 15 free places on the starter plan.",
  ].join("\n");

  const hits = findStalePricingDriftInText(violating);
  assert.ok(hits.length >= 6, `Expected >= 6 stale pricing hits, got ${hits.length}`);
  assert.ok(hits.some((h) => h.match.includes("15 處地點")));
  assert.ok(hits.some((h) => h.match.includes("15 個已確認地點")));
  assert.ok(hits.some((h) => h.match.includes("超過 15 處")));
  assert.ok(hits.some((h) => h.match.includes("超過 15 筆")));
  assert.ok(hits.some((h) => /15 saved places/i.test(h.match)));
  assert.ok(hits.some((h) => /15 free places/i.test(h.match)));
});

test("Rule 2: travel JSON audit catches threads_ sub-IDs and raw unwrapped klook/kkday/airalo URLs, passes wrapped links", () => {
  assert.deepEqual(auditTravelContentJson(CLEAN_TRAVEL_JSON, "content/travel/clean.json"), []);

  const violating = {
    slug: "taiwan-theme-parks",
    subId: "threads_top_level",
    places: [
      {
        name: "六福村",
        ticketHref: "https://www.klook.com/zh-TW/activity/3328-leofoo-village-theme-park-taipei/",
      },
      {
        name: "麗寶樂園",
        ticketHref: "https://www.kkday.com/zh-tw/product/12345",
      },
      {
        name: "eSIM",
        ticketHref: "https://www.airalo.com/taiwan-esim",
      },
    ],
    sections: [
      {
        body: "Inline markdown [搶票](https://klook.com/zh-TW/activity/8302-suzuka/)",
        links: [
          {
            href: "https://tp.media/r?marker=810133&trs=605221&p=4110&sub_id=threads_tp_01&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F3328%2F",
          },
          {
            href: "https://tw.trip.com/hotels/detail/?cityId=2&trip_sub1=threads_sh_nye_atour",
          },
        ],
      },
    ],
  };

  const errors = auditTravelContentJson(violating, "content/travel/violating.json");
  assert.ok(errors.some((e) => e.includes("raw unwrapped affiliate URL (www.klook.com)")));
  assert.ok(errors.some((e) => e.includes("raw unwrapped affiliate URL (www.kkday.com)")));
  assert.ok(errors.some((e) => e.includes("raw unwrapped affiliate URL (www.airalo.com)")));
  assert.ok(errors.some((e) => e.includes("raw unwrapped affiliate URL (klook.com)")));
  assert.ok(errors.some((e) => e.includes("sub_id=threads_tp_01")));
  assert.ok(errors.some((e) => e.includes("trip_sub1=threads_sh_nye_atour")));
  assert.ok(errors.some((e) => e.includes('disallowed threads_ sub-ID field "threads_top_level"')));

  const missingAttribution = {
    slug: "missing-subids",
    places: [
      { ticketHref: "https://klook.tpx.lu/BVY7IaRt" },
      { ticketHref: "https://tp.media/r?marker=810133&trs=605221&p=4110&u=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F3328%2F" },
      { ticketHref: "https://tw.trip.com/hotels/list?city=619&Allianceid=11467744&SID=336761006" },
    ],
  };
  const attrErrors = auditTravelContentJson(missingAttribution, "content/travel/missing-subids.json");
  assert.ok(attrErrors.some((e) => e.includes("disallowed unattributed *.tpx.lu shortlink")));
  assert.ok(attrErrors.some((e) => e.includes("tp.media affiliate link missing required sub_id")));
  assert.ok(attrErrors.some((e) => e.includes("Trip.com affiliate link missing required trip_sub1")));
});

test("Rule 3: Klook 0%-commission primary exclusion guard catches events/dining/18104/16902 and allows clean primary seeds", () => {
  assert.deepEqual(findKlookPrimaryExclusionsInSource(CLEAN_AFFILIATES_SOURCE), []);

  const violatingSource = `
    // Jing'an comment shouldn't break lexer
    const BAD_SEEDS = {
      exhibitions: [{
        merchant: "klook",
        primary: true,
        label: "台北特展早鳥票",
        targetUrl: "https://www.klook.com/zh-TW/search/result/?query=%E5%8F%B0%E5%8C%97+%E5%B1%95%E8%A6%BD",
      }],
      dining: [{
        merchant: "klook",
        primary: true,
        label: "台北美食餐券優惠",
        targetUrl: "https://www.klook.com/zh-TW/city/taipei-19/",
      }],
      taipei101: [{
        merchant: "klook",
        primary: true,
        label: "Taipei 101 Deck",
        targetUrl: "https://www.klook.com/zh-TW/activity/18104-taipei-101-observatory-ticket/",
      }],
      maokong: [{
        merchant: "klook",
        primary: true,
        label: "Maokong Ride",
        targetUrl: "https://www.klook.com/zh-TW/activity/16902-maokong-gondola/",
      }],
    };
  `;

  const errors = findKlookPrimaryExclusionsInSource(violatingSource);
  assert.ok(errors.some((e) => e.includes("Events/Exhibitions")));
  assert.ok(errors.some((e) => e.includes("Dining Vouchers")));
  assert.ok(errors.some((e) => e.includes("18104")));
  assert.ok(errors.some((e) => e.includes("16902")));
});

test("Rule 4: robots.ts guard verifies query-param disallows, private disallows, and rejects blanket root disallow", () => {
  assert.deepEqual(auditRobotsSource(CLEAN_ROBOTS_TS), []);

  const missingQueryParams = `export const PRIVATE_DISALLOW_PATHS = ["/r/", "/u/", "/my/", "/api/affiliate-click/"];`;
  const missingErrors = auditRobotsSource(missingQueryParams);
  assert.ok(missingErrors.some((e) => e.includes("/*?*place=")));
  assert.ok(missingErrors.some((e) => e.includes("/*?*city=")));
  assert.ok(missingErrors.some((e) => e.includes("/*?*lang=")));

  const blanketDisallow = `${CLEAN_ROBOTS_TS}\nconst BAD_DISALLOW = ["/"];`;
  const blanketErrors = auditRobotsSource(blanketDisallow);
  assert.ok(blanketErrors.some((e) => e.includes('blanket disallow "/"')));
});

test("Rule 5: AGENTS.md contract guard passes current repo AGENTS.md and catches regressions", () => {
  assert.deepEqual(checkAgentsMdContract(REPO_ROOT), []);

  const badScript = auditAgentsMd(
    CLEAN_AGENTS_MD.replace("`npm run check`", "`npm run does-not-exist`"),
    { check: "echo ok" },
  );
  assert.ok(badScript.some((e) => e.includes("npm run does-not-exist")));

  const missingApproval = auditAgentsMd(
    CLEAN_AGENTS_MD.replace(/explicit approval/i, "team consensus"),
    { check: "echo ok" },
  );
  assert.ok(missingApproval.some((e) => e.includes("explicit-approval safety boundary")));

  const personalPath = auditAgentsMd(`${CLEAN_AGENTS_MD}\nRead /Users/dev/secret.md`, {
    check: "echo ok",
  });
  assert.ok(personalPath.some((e) => e.includes("forbidden pattern")));
});

test("End-to-end CLI and runner pass on clean synthetic workspace and exit non-zero on violations", () => {
  const cleanDir = mkdtempSync(join(tmpdir(), "savvy-seo-guards-clean-"));
  try {
    mkdirSync(join(cleanDir, "app"), { recursive: true });
    mkdirSync(join(cleanDir, "lib"), { recursive: true });
    mkdirSync(join(cleanDir, "data"), { recursive: true });
    mkdirSync(join(cleanDir, "content/travel"), { recursive: true });

    writeFileSync(join(cleanDir, "AGENTS.md"), CLEAN_AGENTS_MD);
    writeFileSync(
      join(cleanDir, "package.json"),
      JSON.stringify({ scripts: { check: "echo ok" } }, null, 2),
    );
    writeFileSync(join(cleanDir, "app/robots.ts"), CLEAN_ROBOTS_TS);
    writeFileSync(join(cleanDir, "lib/affiliates-core.mjs"), CLEAN_AFFILIATES_SOURCE);
    writeFileSync(
      join(cleanDir, "data/guides.json"),
      JSON.stringify({ description: "免費版可存 50 處地點，AI 免費開放。" }),
    );
    writeFileSync(
      join(cleanDir, "content/travel/north-taiwan-hot-springs.json"),
      JSON.stringify(CLEAN_TRAVEL_JSON, null, 2),
    );

    const cleanResult = runSeoAffiliateGuards(cleanDir);
    assert.equal(cleanResult.ok, true, `Expected clean fixture to pass: ${cleanResult.errors.join("\n")}`);

    const stdout = execFileSync(process.execPath, [CLI_PATH, cleanDir], { encoding: "utf8" });
    assert.match(stdout, /check-seo-affiliate-guards: ok/);

    // Inject one violation into data/guides.json and verify CLI exits non-zero.
    writeFileSync(
      join(cleanDir, "data/guides.json"),
      JSON.stringify({ description: "免費版可存 15 處地點。" }),
    );
    const badResult = runSeoAffiliateGuards(cleanDir);
    assert.equal(badResult.ok, false);
    assert.ok(badResult.summary.stalePricing.length === 1);

    assert.throws(
      () => execFileSync(process.execPath, [CLI_PATH, cleanDir], { stdio: "pipe" }),
      (err) => err && typeof err === "object" && "status" in err && err.status === 1,
    );
  } finally {
    rmSync(cleanDir, { recursive: true, force: true });
  }
});

test("Rule 6 & 7: guards catch stale 12/21 launch date claims and unscoped E2E page.locator('a[href...]') calls", () => {
  // Rule 6: catches stale launch date, ignores unrelated shop hours like 12/21–22 臨時調整
  assert.equal(findStaleLaunchDateDriftInText("Savvy 12/21 iOS 上線，免費存 50 家").length, 1);
  assert.equal(findStaleLaunchDateDriftInText("Dec 21, 2026 iOS app launch").length, 1);
  assert.equal(findStaleLaunchDateDriftInText("2027/1/12 iOS 上線；首頁另有 12/21–22 臨時調整公告").length, 0);

  // Rule 7: catches strict-mode-vulnerable unscoped page.locator('a[href...]'), permits scoped, .first(), & commented lines
  const badSpec = `
    // page.locator('a[href="/ignored-comment"]')
    await expect(page.locator(\`a[href="/zh-tw/guides/foo"]\`)).toBeVisible();
    await expect(page.locator('a[href*="trip.com"]').first()).toBeVisible();
    await expect(page.locator('main .guide-related a[href="/zh-tw/guides/foo"]')).toBeVisible();
    await expect(page.locator('footer.site a[href="/about"]')).toBeVisible();
  `;
  const hits = findUnscopedE2eAnchorLocators(badSpec, "tests/e2e/sample.spec.ts");
  assert.equal(hits.length, 1);
  assert.match(hits[0], /tests\/e2e\/sample\.spec\.ts:3:.*unscoped page\.locator/);
});

test("Rule 9: outbound affiliate guard enforces rel tokens AND real buildAffiliateOutboundHref(/api/out) JSX call expressions", () => {
  const cleanCases = [
    `<a href={buildAffiliateOutboundHref({ href: item.href, merchant: item.merchant, subId: item.subId })} target="_blank" rel="nofollow sponsored noopener noreferrer" data-affiliate-subid={item.subId}>Book</a>`,
    `<a href={(\n  buildAffiliateOutboundHref({\n    href: "https://example.com/?q=(1}",\n    merchant: "klook",\n    subId: item.subId,\n  })\n)} target="_blank" rel="nofollow sponsored noopener noreferrer" data-affiliate-subid={item.subId}>Multiline</a>`,
  ];
  for (const snippet of cleanCases) {
    assert.deepEqual(findMissingAffiliateRelInSource(snippet, "app/components/Sample.tsx"), []);
  }

  const badTsx = `
    <a href={buildAffiliateOutboundHref({ href: item.href, merchant: item.merchant, subId: item.subId })} target="_blank" rel="sponsored noopener noreferrer" data-affiliate-subid={item.subId}>
      Missing nofollow
    </a>
    <a href={buildAffiliateOutboundHref({ href: item.href, merchant: item.merchant, subId: item.subId })} target="_blank" data-affiliate-subid={item.subId}>
      Missing rel completely
    </a>
    <a href={item.href} target="_blank" rel="nofollow sponsored noopener noreferrer" data-affiliate-subid={item.subId}>
      Bypassed /api/out wrapper
    </a>
  `;
  const errs = findMissingAffiliateRelInSource(badTsx, "app/components/Bad.tsx");
  assert.equal(errs.length, 3);
  assert.match(errs[0], /missing required token\(s\): nofollow/);
  assert.match(errs[1], /missing rel attribute/);
  assert.match(errs[2], /must route href through buildAffiliateOutboundHref/);

  // Table-driven bypass counterexamples: string literals, comments, fallbacks,
  // member calls, data-href decoys, and empty-arg calls must ALL be rejected.
  const bypassCases = [
    ["double-quoted literal containing call text", `href="https://www.klook.com/buildAffiliateOutboundHref("`],
    ["single-quoted literal containing call text", `href='https://www.klook.com/buildAffiliateOutboundHref()'`],
    ["JSX string expression containing call text", `href={"https://www.klook.com/buildAffiliateOutboundHref("}`],
    ["JSX template literal containing call text", "href={`https://www.klook.com/buildAffiliateOutboundHref(${item.id})`}"],
    ["comment spoof inside JSX expression", `href={/* buildAffiliateOutboundHref(item) */ item.href}`],
    ["fallback to raw href after wrapper call", `href={buildAffiliateOutboundHref({ href: item.href }) || item.href}`],
    ["conditional with unwrapped branch", `href={cond ? item.href : buildAffiliateOutboundHref({ href: item.href })}`],
    ["member expression spoofing wrapper name", `href={evil.buildAffiliateOutboundHref({ href: item.href })}`],
    ["empty-argument call", `href={buildAffiliateOutboundHref()}`],
    ["comment-only argument call", `href={buildAffiliateOutboundHref(/* empty */)}`],
    ["data-href decoy with raw href", `data-href={buildAffiliateOutboundHref({ href: item.href })} href={item.href}`],
    ["missing href attribute", ``],
  ];
  for (const [label, hrefAttr] of bypassCases) {
    const snippet = `<a ${hrefAttr} target="_blank" rel="nofollow sponsored noopener noreferrer" data-affiliate-subid={item.subId}>Bypass</a>`;
    const bypassErrs = findMissingAffiliateRelInSource(snippet, "app/components/Bypass.tsx");
    assert.equal(
      bypassErrs.length,
      1,
      `Expected bypass case "${label}" to produce 1 error, got ${JSON.stringify(bypassErrs)}`,
    );
    assert.match(bypassErrs[0], /must route href through buildAffiliateOutboundHref/);
  }
});
