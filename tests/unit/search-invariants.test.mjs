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

const zhConvert = await import("../../lib/zh-convert.mjs");
const exploreCities = await import("../../lib/explore-cities.mjs");
const dirMod = await import("../../lib/places-directory.ts");
const engine = await import("../../lib/clean-review-engine.ts");
const searchRoute = await import("../../app/api/v1/places/search/route.ts");

test("I3: foldCjkForSearch folds Trad->Simp, fullwidth->halfwidth, 臺->台, lowercase, and NEVER applies PHRASE_REPLACEMENTS", () => {
  // Core counterexample: 飯店 must fold to 饭店, NEVER 酒店; 無業配 must fold to 无业配, NEVER 无广
  assert.equal(zhConvert.foldCjkForSearch("頂溪飯店"), "顶溪饭店");
  assert.equal(zhConvert.foldCjkForSearch("無業配飯店"), "无业配饭店");
  assert.equal(zhConvert.foldCjkForSearch("臺北　ＢＡＲ－１２３"), "台北 bar-123");

  const cjkPairs = [
    ["頂溪", "顶溪"],
    ["鐘點棧當歸鴨", "钟点栈当归鸭"],
    ["鍾點棧", "钟点栈"],
    ["雲南婆婆滇緬小吃", "云南婆婆滇缅小吃"],
    ["麒麟閣沙茶火鍋", "麒麟阁沙茶火锅"],
    ["窩活手作餐坊", "窝活手作餐坊"],
    ["滷肉飯湯麵餃子燒餡", "卤肉饭汤面饺子烧馅"],
    ["竹林雞肉-永和總店", "竹林鸡肉-永和总店"],
    ["臺灣臺北", "台湾台北"],
    ["中壢墾丁蘭嶼", "中坜垦丁兰屿"],
  ];
  for (const [trad, expectedSimp] of cjkPairs) {
    assert.equal(zhConvert.foldCjkForSearch(trad), expectedSimp, `foldCjkForSearch(${trad})`);
    assert.equal(
      zhConvert.foldCjkForSearch(expectedSimp),
      expectedSimp,
      `foldCjkForSearch must be idempotent on ${expectedSimp}`,
    );
  }

  assert.equal(zhConvert.foldCjkForSearch(""), "");
});

test("I1: splitShopNameAndBranch handles hyphen, fullwidth dash, parens, and trailing space branches while preserving non-branch names", () => {
  const cases = [
    ["竹林雞肉-永和總店", { base: "竹林雞肉", branch: "永和總店" }],
    ["竹林雞肉－永和總店", { base: "竹林雞肉", branch: "永和總店" }],
    ["竹林雞肉（永和總店）", { base: "竹林雞肉", branch: "永和總店" }],
    ["竹林雞肉(永和總店)", { base: "竹林雞肉", branch: "永和總店" }],
    ["竹林雞肉 - 永和分店", { base: "竹林雞肉", branch: "永和分店" }],
    ["鐘點棧當歸鴨 永和樂華店", { base: "鐘點棧當歸鴨", branch: "永和樂華店" }],
    ["軟食力 行天宮店", { base: "軟食力", branch: "行天宮店" }],
    ["世界豆漿大王（永和創始店）", { base: "世界豆漿大王", branch: "永和創始店" }],
    ["钟点栈当归鸭 永和乐华店", { base: "钟点栈当归鸭", branch: "永和乐华店" }],
    ["竹林鸡肉-永和总店", { base: "竹林鸡肉", branch: "永和总店" }],
    // Non-branch multi-word and English hyphenated names must stay intact
    ["鐘點棧 當歸鴨", { base: "鐘點棧 當歸鴨", branch: "" }],
    ["A-Tian Noodles", { base: "A-Tian Noodles", branch: "" }],
    ["7-Eleven", { base: "7-Eleven", branch: "" }],
    ["宋朝", { base: "宋朝", branch: "" }],
    ["", { base: "", branch: "" }],
  ];
  for (const [input, expected] of cases) {
    assert.deepEqual(
      zhConvert.splitShopNameAndBranch(input),
      expected,
      `splitShopNameAndBranch(${JSON.stringify(input)})`,
    );
  }
});

test("G1 & G2: parameterized 30+ Trad/Simp/branch/station search variants hit verified editorial spots with zero duplicate slugs", async () => {
  const variantMatrix = [
    // Station queries (Trad / Simp / with 站 / Greater Taipei cities)
    { q: "頂溪", mustInclude: "竹林雞肉" },
    { q: "顶溪", mustInclude: "竹林雞肉" },
    { q: "頂溪站", mustInclude: "麒麟閣" },
    { q: "顶溪站", mustInclude: "雲南婆婆" },
    { q: "頂溪", city: "taipei", mustInclude: "竹林雞肉" },
    { q: "頂溪", city: "new_taipei", mustInclude: "竹林雞肉" },
    { q: "顶溪", city: "taipei", mustInclude: "鐘點棧" },
    { q: "顶溪", city: "new_taipei", mustInclude: "窩活" },
    // Bamboo Chicken (hyphen / fullwidth hyphen / parens / base / Simp)
    { q: "竹林雞肉", mustInclude: "竹林雞肉" },
    { q: "竹林鸡肉", mustInclude: "竹林雞肉" },
    { q: "竹林雞肉-永和總店", mustInclude: "竹林雞肉" },
    { q: "竹林雞肉－永和總店", mustInclude: "竹林雞肉" },
    { q: "竹林雞肉（永和總店）", mustInclude: "竹林雞肉" },
    { q: "竹林雞肉(永和總店)", mustInclude: "竹林雞肉" },
    { q: "竹林鸡肉-永和总店", mustInclude: "竹林雞肉" },
    { q: "竹林雞肉", city: "taipei", mustInclude: "竹林雞肉" },
    { q: "竹林雞肉", city: "new_taipei", mustInclude: "竹林雞肉" },
    // Qilinge Hotpot
    { q: "麒麟閣", mustInclude: "麒麟閣" },
    { q: "麒麟阁", mustInclude: "麒麟閣" },
    { q: "麒麟閣沙茶火鍋", mustInclude: "麒麟閣" },
    { q: "麒麟阁沙茶火锅", mustInclude: "麒麟閣" },
    // Songchao
    { q: "宋朝", mustInclude: "宋朝" },
    { q: "宋朝", city: "new_taipei", mustInclude: "宋朝" },
    { q: "宋朝", city: "taipei", mustInclude: "宋朝" },
    // Yunnan Popo
    { q: "雲南婆婆", mustInclude: "雲南婆婆" },
    { q: "云南婆婆", mustInclude: "雲南婆婆" },
    { q: "雲南婆婆滇緬小吃", mustInclude: "雲南婆婆" },
    // Zhongdianzhan (space branch / without branch / Simp / variant char 鍾)
    { q: "鐘點棧", mustInclude: "鐘點棧" },
    { q: "钟点栈", mustInclude: "鐘點棧" },
    { q: "鍾點棧", mustInclude: "鐘點棧" },
    { q: "鐘點棧 當歸鴨", mustInclude: "鐘點棧" },
    { q: "鐘點棧當歸鴨 永和樂華店", mustInclude: "鐘點棧" },
    { q: "钟点栈当归鸭 永和乐华店", mustInclude: "鐘點棧" },
    // Wohuo
    { q: "窩活手作餐坊", mustInclude: "窩活" },
    { q: "窝活手作餐坊", mustInclude: "窩活" },
  ];

  for (const row of variantMatrix) {
    const res = await engine.searchCleanReviews({
      q: row.q,
      city: row.city,
      limit: 24,
      lang: "zh-Hant",
      allowUpstreamFallback: false,
    });
    assert.equal(res.status, "verified", `expected verified for ${JSON.stringify(row)}`);
    assert.ok(
      res.results.some((r) => r.name.includes(row.mustInclude)),
      `expected ${row.mustInclude} in results for ${JSON.stringify(row)}, got ${res.results.map((r) => r.name).join(", ")}`,
    );
    const slugs = res.results.map((r) => r.slug);
    assert.equal(new Set(slugs).size, slugs.length, `duplicate slugs for ${JSON.stringify(row)}`);

    // Verified entries must strictly precede any catalog_directory entries
    let seenDir = false;
    for (const item of res.results) {
      if (item.source_catalog === "catalog_directory") {
        seenDir = true;
      } else {
        assert.equal(seenDir, false, `verified ${item.slug} ranked after catalog_directory for ${row.q}`);
      }
    }
  }

  // Direct slug lookup for editorial_guide verdict works and preserves non-svp_ id + absolute savvy_url
  const songRes = await engine.searchCleanReviews({ q: "宋朝", limit: 5, lang: "zh-Hant", allowUpstreamFallback: false });
  assert.equal(songRes.results[0].name, "宋朝");
  assert.equal(songRes.results[0].source_catalog, "editorial_guide");
  assert.ok(songRes.results[0].slug.startsWith("ed_"));
  const direct = engine.getCleanReviewBySlug(songRes.results[0].slug, "zh-Hant");
  assert.ok(direct);
  assert.equal(direct.slug, songRes.results[0].slug);
  assert.equal(direct.source_catalog, "editorial_guide");
  assert.match(direct.savvy_url, /^https:\/\/savvy\.jeezlabs\.io\/zh-tw\/travel\/taipei-dingxi-food$/);
});

test("G3 & G4: zh-Hant zero-match & 15+ hostile/boundary queries never return CN_MAINLAND/Xiamen or bare '同區', while 武康路 china_ready=true is preserved", async () => {
  const hostileQueries = [
    "",
    "   ",
    "---",
    "...",
    "!!!",
    "🍜🥟",
    "🍜",
    "<script>alert(1)</script>",
    "'; DROP TABLE places; --",
    "絕不存在永和神店",
    "完全不存在隨機神秘神店XYZ999",
    "永和不存在的隱藏神店99999",
    "NonExistentQuantumRamenShop777",
    "😀🎉🔥",
    "   ---   ",
    "()[]{}（）【】",
  ];

  for (const q of hostileQueries) {
    const res = await engine.searchCleanReviews({
      q,
      lang: "zh-Hant",
      china_ready: false,
      limit: 6,
      allowUpstreamFallback: false,
    });
    assert.equal(res.status, "unverified_query", `expected unverified_query for ${JSON.stringify(q)}`);
    assert.equal(res.results.length, 0, `expected 0 results for ${JSON.stringify(q)}`);
    assert.ok(
      res.fallback_scope === "region_tw" || res.fallback_scope === "city",
      `unexpected fallback_scope ${res.fallback_scope} for ${JSON.stringify(q)}`,
    );
    assert.ok(res.verify_hint, `expected verify_hint for ${JSON.stringify(q)}`);
    assert.equal(
      res.verify_hint.includes("同區") || res.verify_hint.includes("同区"),
      false,
      `verify_hint must never contain bare 同區/同区 for ${JSON.stringify(q)}: ${res.verify_hint}`,
    );
    for (const s of res.suggestions) {
      assert.notEqual(s.city, "xiamen", `Xiamen leaked for ${JSON.stringify(q)}`);
      assert.equal(s.china_survival, null, `CN_MAINLAND leaked (${s.city}) for ${JSON.stringify(q)}`);
      const reg = exploreCities.getCityRegistryEntry(s.city);
      assert.equal(reg?.regionId, "tw", `expected TW suggestion for zh-Hant fallback, got ${s.city}`);
    }
  }

  // Explicitly assert generic zh-Hant query gets region_tw (not city), while Yonghe query infers new_taipei (Taiwan)
  const generic = await engine.searchCleanReviews({
    q: "完全不存在隨機神秘神店XYZ999",
    lang: "zh-Hant",
    china_ready: false,
    limit: 6,
    allowUpstreamFallback: false,
  });
  assert.equal(generic.fallback_scope, "region_tw");
  assert.ok(generic.verify_hint?.includes("台灣熱門"));

  const yonghe = await engine.searchCleanReviews({
    q: "絕不存在永和神店",
    lang: "zh-Hant",
    china_ready: false,
    limit: 6,
    allowUpstreamFallback: false,
  });
  assert.equal(yonghe.fallback_scope, "city");
  assert.ok(yonghe.verify_hint?.includes("新北"));
  assert.equal(yonghe.verify_hint?.includes("同區"), false);

  // 161-char query rejected cleanly with 400 RFC 7807 problem object via HTTP route
  const overlongRes = await searchRoute.GET(
    new Request(`https://savvy.jeezlabs.io/api/v1/places/search?q=${"a".repeat(161)}`),
  );
  assert.equal(overlongRes.status, 400);
  const problem = await overlongRes.json();
  assert.equal(problem.code, "invalid_query");

  // Emoji & punctuation queries return clean 200 via HTTP route with zero crash
  for (const rawQ of ["", "   ", "---", "🍜", "<script>"]) {
    const httpRes = await searchRoute.GET(
      new Request(`https://savvy.jeezlabs.io/api/v1/places/search?q=${encodeURIComponent(rawQ)}&lang=zh-Hant`),
    );
    assert.equal(httpRes.status, 200, `expected 200 for ${JSON.stringify(rawQ)}`);
    const body = await httpRes.json();
    assert.equal(body.results.length, 0);
    assert.equal(body.suggestions.some((s) => s.city === "xiamen"), false);
  }

  // Bidirectional check: 武康路 with china_ready=true stays 100% preserved
  const wukangRes = await engine.searchCleanReviews({
    q: "武康路",
    china_ready: true,
    lang: "zh-Hant",
    limit: 5,
    allowUpstreamFallback: false,
  });
  assert.equal(wukangRes.status, "verified");
  assert.ok(wukangRes.results.length >= 1);
  assert.equal(wukangRes.results[0].city, "shanghai");
  assert.ok(wukangRes.results[0].china_survival?.driver_card.includes("武康路"));
});

test("extractLegacyTablePlaces skips booking/affiliate comparison tables and handles malformed guides safely", () => {
  assert.deepEqual(engine.extractLegacyTablePlaces(null), []);
  assert.deepEqual(engine.extractLegacyTablePlaces({}), []);
  assert.deepEqual(
    engine.extractLegacyTablePlaces({
      sections: [
        {
          table: {
            columns: ["平台／管道", "主要優勢", "推薦預訂項目", "適合對象"],
            rows: [
              ["Klook", "便宜", "一日遊", "自由行"],
              ["KKday", "客服", "包車", "家庭"],
              ["Airalo", "eSIM", "上網", "海外"],
            ],
          },
        },
      ],
    }),
    [],
  );

  const extracted = engine.extractLegacyTablePlaces({
    sections: [
      {
        table: {
          columns: ["編號", "名稱／區域", "必看亮點", "地址與實用資訊"],
          rows: [
            ["01", "竹林雞肉-永和總店｜竹林路39巷 · 帶皮嫩雞", "銷魂雞飯 $80", "竹林路39巷13號 · 11:00–14:00"],
          ],
        },
      },
    ],
  });
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].name, "竹林雞肉-永和總店");
});

test("places-directory fast header stats and ExploreClient guard invariants", () => {
  const dirStats = dirMod.getDirectoryStats();
  assert.ok(dirStats.total_catalog_places >= 98021);
  assert.ok(dirStats.directory_only_count >= 92550);
  assert.ok(dirStats.cities_covered >= 68);

  const exploreSrc = readFileSync(join(repoRoot, "app/explore/ExploreClient.tsx"), "utf8");
  assert.equal(exploreSrc.includes("同區"), false, "ExploreClient.tsx must never hardcode bare 同區");
  assert.equal(exploreSrc.includes("同区"), false, "ExploreClient.tsx must never hardcode bare 同区");
  assert.ok(exploreSrc.includes("editorial_guide"), "ExploreClient.tsx must handle editorial_guide source_catalog");
  assert.ok(exploreSrc.includes("fallback_scope"), "ExploreClient.tsx must read fallback_scope");
  assert.ok(exploreSrc.includes("hasMeaningfulSearchChars"), "ExploreClient.tsx must short-circuit empty/emoji/punct queries");
});

test("PR1 review invariants: transit line names never override Taipei city, enOnly guides link to /en/travel, and non-food categories are preserved", async () => {
  // 1. Grand Hyatt (台北市信義區松壽路2號, near 淡水信義線) must stay in taipei, not leak into city=new_taipei
  const grandHyattNewTaipei = await engine.searchCleanReviews({
    q: "台北君悅",
    city: "new_taipei",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.equal(
    grandHyattNewTaipei.results.some((r) => r.name.includes("君悅")),
    false,
    "Taipei address mentioning 淡水信義線 must not be misassigned to new_taipei",
  );

  // 2. enOnly guide (where-to-stay-in-taipei-by-mrt) must emit /en/travel/ URL and hotel category
  const ximenHotels = await engine.searchCleanReviews({
    q: "台北西門町捷運周邊精選飯店",
    city: "taipei",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  const ximenHit = ximenHotels.results.find((r) => r.name.includes("台北西門町捷運周邊精選飯店"));
  assert.ok(ximenHit, "expected 台北西門町捷運周邊精選飯店 match in taipei");
  assert.equal(ximenHit.savvy_url, "https://savvy.jeezlabs.io/en/travel/where-to-stay-in-taipei-by-mrt");
  assert.equal(ximenHit.receipts[0]?.url, "https://savvy.jeezlabs.io/en/travel/where-to-stay-in-taipei-by-mrt");
  assert.equal(ximenHit.category, "hotel");

  const zhongshanNewTaipei = await engine.searchCleanReviews({
    q: "台北中山站赤峰街設計旅宿圈",
    city: "new_taipei",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.equal(
    zhongshanNewTaipei.results.some((r) => r.name.includes("赤峰街")),
    false,
    "Taipei Zhongshan entry mentioning 淡水信義線 must not leak into new_taipei",
  );

  // 3. Non-food editorial guides must not be mislabeled as restaurant
  const londonEye = await engine.searchCleanReviews({
    q: "倫敦眼",
    city: "london",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  const eyeHit = londonEye.results.find((r) => r.name.includes("倫敦眼"));
  assert.ok(eyeHit, "expected 倫敦眼 match in london");
  assert.notEqual(eyeHit.category, "restaurant");

  const taoyuanExpress = await engine.searchCleanReviews({
    q: "桃園機場捷運直達車",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  const expressHit = taoyuanExpress.results.find((r) => r.name.includes("桃園機場捷運直達車"));
  assert.ok(expressHit, "expected 桃園機場捷運直達車 match");
  assert.notEqual(expressHit.category, "restaurant");

  // 4. Directory dedup must preserve distinct branches sharing the same brand name
  const izakayaRes = await engine.searchCleanReviews({
    q: "蔦燒日式居酒屋",
    city: "new_taipei",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.ok(
    izakayaRes.results.some((r) => r.slug === "svp_new_taipei_cat_c5ca77d8ea"),
    "distinct 新市一路 branch svp_new_taipei_cat_c5ca77d8ea must not be suppressed by verified 竹圍店",
  );

  // 5. Explicit city name in query (大阪) must take precedence over Taipei station/district substring (南港)
  const osakaNankoRes = await engine.searchCleanReviews({
    q: "大阪南港咖啡",
    lang: "zh-Hant",
    limit: 6,
    allowUpstreamFallback: false,
  });
  assert.equal(osakaNankoRes.status, "unverified_query");
  assert.equal(osakaNankoRes.fallback_scope, "city");
  assert.ok(
    osakaNankoRes.suggestions.every((s) => s.city === "osaka"),
    `expected Osaka suggestions for 大阪南港咖啡, got: ${osakaNankoRes.suggestions.map((s) => s.city).join(",")}`,
  );

  // 6. Non-Taiwan guide (Okinawa whale watching mentioning 那霸三重城港) must stay in okinawa, never new_taipei
  const okinawaNewTaipei = await engine.searchCleanReviews({
    q: "沖繩冬季賞鯨",
    city: "new_taipei",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.equal(
    okinawaNewTaipei.results.some((r) => r.name.includes("賞鯨")),
    false,
    "Okinawa tours mentioning 三重城港 must not be classified as new_taipei",
  );
  const okinawaSelf = await engine.searchCleanReviews({
    q: "沖繩冬季賞鯨",
    city: "okinawa",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.ok(
    okinawaSelf.results.some((r) => r.city === "okinawa"),
    "Okinawa whale-watching tours must be searchable under city=okinawa",
  );

  // 7. Distinct editorial branch (福州世祖胡椒餅（饒河夜市）at 饒河街249號) must not be absorbed into 重慶南路 branch
  const pepperBunRes = await engine.searchCleanReviews({
    q: "福州世祖胡椒餅 饒河",
    city: "taipei",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.ok(
    pepperBunRes.results.some((r) => r.name.includes("饒河") || (r.district ?? "").includes("饒河")),
    "Raohe branch of 福州世祖胡椒餅 must remain searchable separately from Chongqing South Rd branch",
  );

  // 8. Legacy tables whose 3rd column is opening hours (營業與公休提醒) must retain areaNote as address/district
  const aChengRes = await engine.searchCleanReviews({
    q: "阿城號",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  const aChengEditorial = aChengRes.results.find((r) => r.name.includes("阿城號"));
  assert.ok(aChengEditorial, "expected 阿城號 match");
  assert.equal(aChengEditorial.city, "hsinchu");
  assert.match(aChengEditorial.district ?? "", /中山路75號/);
  assert.doesNotMatch(aChengEditorial.district ?? "", /07:00/);

  // 9. Nationwide lists with a single guide.city (e.g. taiwan-bawan-wangui city=台北) must resolve
  // per-place explicit cities from location annotations without false-matching shop or street names
  const aSanTaipei = await engine.searchCleanReviews({
    q: "阿三肉圓",
    city: "taipei",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.equal(
    aSanTaipei.results.some((r) => r.name.includes("阿三肉圓")),
    false,
    "阿三肉圓 (彰化 · 三民路242號) must not be assigned to taipei",
  );
  const aSanChanghua = await engine.searchCleanReviews({
    q: "阿三肉圓",
    city: "changhua",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.ok(
    aSanChanghua.results.some((r) => r.name.includes("阿三肉圓") && r.city === "changhua"),
    "阿三肉圓 must resolve to changhua",
  );

  // Counterexamples: shop name containing another city (阿財彰化肉圓 in 中山) & street names (杭州南路) stay in taipei
  const aCaiTaipei = await engine.searchCleanReviews({
    q: "阿財彰化肉圓",
    city: "taipei",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.ok(
    aCaiTaipei.results.some((r) => r.name.includes("阿財彰化肉圓") && r.city === "taipei"),
    "阿財彰化肉圓 (中山 · 龍江路21巷13號) must stay in taipei, not changhua",
  );
  const nongXiangTaichung = await engine.searchCleanReviews({
    q: "濃鄉臭豆腐",
    city: "taichung",
    lang: "zh-Hant",
    limit: 10,
    allowUpstreamFallback: false,
  });
  assert.ok(
    nongXiangTaichung.results.some((r) => r.name.includes("濃鄉臭豆腐") && r.city === "taichung"),
    "濃鄉臭豆腐 (台中東區 · 大智路89-1號) must resolve to taichung",
  );
});
