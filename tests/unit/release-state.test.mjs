import assert from "node:assert/strict";
import test from "node:test";
import {
  APP_RELEASE_STATE,
  APP_STORE_ID,
  APP_STORE_URL,
  DEFAULT_APP_STORE_URL,
  DEFAULT_TESTFLIGHT_URL,
  TESTFLIGHT_STATE,
  TESTFLIGHT_URL,
  getAppCtaCopy,
  resolveReleaseState,
  resolveTestFlightState,
} from "../../lib/release-state.mjs";
import { SITE_LANGS } from "../../lib/site-lang.mjs";
import { confirmationHtml, confirmationTextFor } from "../../lib/test-list-email.mjs";
import {
  checkReleaseStateCtaGuards,
  findHardcodedStoreUrlsInSource,
  findPrelaunchForbiddenCtaInSource,
} from "../../scripts/check-seo-affiliate-guards.mjs";

const RELEASE_STATES = ["prelaunch", "live"];
const TESTFLIGHT_STATES = ["open", "full", "closed"];
const FORBIDDEN_PRELAUNCH_COPY = [
  "下載 App",
  "Download App",
  "下載 Savvy iOS App",
  "免費預購下載",
  "免费预订下载",
];

test("release-state exports valid canonical HTTPS App Store & TestFlight URLs and safe defaults", () => {
  assert.equal(APP_STORE_ID, "6769216556");
  assert.equal(
    DEFAULT_APP_STORE_URL,
    "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556",
  );
  assert.equal(DEFAULT_TESTFLIGHT_URL, "https://testflight.apple.com/join/aSVm9hRJ");
  assert.equal(new URL(APP_STORE_URL).protocol, "https:");
  assert.equal(new URL(TESTFLIGHT_URL).protocol, "https:");
  assert.equal(APP_RELEASE_STATE, "prelaunch");
  assert.equal(TESTFLIGHT_STATE, "open");
});

test("resolveReleaseState & resolveTestFlightState enforce strict allowlists and safe fallbacks", () => {
  assert.equal(resolveReleaseState("prelaunch"), "prelaunch");
  assert.equal(resolveReleaseState("  PRELAUNCH "), "prelaunch");
  assert.equal(resolveReleaseState("live"), "live");
  assert.equal(resolveReleaseState(" LIVE\n"), "live");
  for (const invalid of ["", "   ", "typo", "beta", "production", null]) {
    assert.equal(resolveReleaseState(invalid), "prelaunch", `invalid release state: ${String(invalid)}`);
  }

  assert.equal(resolveTestFlightState("open", "prelaunch"), "open");
  assert.equal(resolveTestFlightState("FULL ", "prelaunch"), "full");
  assert.equal(resolveTestFlightState("closed", "prelaunch"), "closed");
  assert.equal(resolveTestFlightState("open", "live"), "open");
  for (const invalid of ["", "   ", "typo", "waitlist", null, undefined]) {
    assert.equal(
      resolveTestFlightState(invalid, "prelaunch"),
      "open",
      `invalid tf state in prelaunch: ${String(invalid)}`,
    );
    assert.equal(
      resolveTestFlightState(invalid, "live"),
      "closed",
      `invalid tf state in live: ${String(invalid)}`,
    );
  }
});

test("2 releaseStates x 3 tfStates x 5 locales = 30-combo matrix maintains zero contradictory copy and exact state flags", () => {
  let combosChecked = 0;

  for (const releaseState of RELEASE_STATES) {
    for (const tfState of TESTFLIGHT_STATES) {
      for (const lang of SITE_LANGS) {
        combosChecked += 1;
        const copy = getAppCtaCopy(lang, releaseState, tfState);

        for (const field of [
          "navbarLabel",
          "storePrimaryLabel",
          "storeSubnote",
          "testflightLabel",
          "saveIntentLabel",
          "schemaAvailability",
          "iosOnlyBadge",
        ]) {
          assert.equal(
            typeof copy[field],
            "string",
            `${releaseState}/${tfState}/${lang}.${field} must be string`,
          );
          assert.ok(
            copy[field].trim().length > 0,
            `${releaseState}/${tfState}/${lang}.${field} must be non-empty`,
          );
        }

        assert.equal(
          copy.testflightDirectEnabled,
          tfState === "open",
          `${releaseState}/${tfState}/${lang}.testflightDirectEnabled`,
        );

        const expectBetaSaveRoute = releaseState !== "live" && tfState === "open";
        assert.equal(
          copy.saveIntentHref,
          expectBetaSaveRoute ? TESTFLIGHT_URL : APP_STORE_URL,
          `${releaseState}/${tfState}/${lang}.saveIntentHref`,
        );
        assert.equal(
          copy.saveIntentSwap,
          expectBetaSaveRoute ? "testflight-url" : "appstore-url",
          `${releaseState}/${tfState}/${lang}.saveIntentSwap`,
        );

        assert.equal(
          copy.schemaAvailability,
          releaseState === "live" ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
          `${releaseState}/${tfState}/${lang}.schemaAvailability`,
        );

        if (releaseState === "prelaunch") {
          const allText = [
            copy.navbarLabel,
            copy.storePrimaryLabel,
            copy.storeSubnote,
            copy.testflightLabel,
            copy.saveIntentLabel,
            copy.iosOnlyBadge,
          ].join(" | ");
          for (const banned of FORBIDDEN_PRELAUNCH_COPY) {
            assert.equal(
              allText.includes(banned),
              false,
              `prelaunch/${tfState}/${lang} must never contain "${banned}" (got: ${allText})`,
            );
          }
        }
      }
    }
  }

  assert.equal(combosChecked, 30);

  // Spot-check canonical prelaunch navbar labels across all 5 locales
  assert.equal(getAppCtaCopy("zh-Hant", "prelaunch", "open").navbarLabel, "免費預購");
  assert.equal(getAppCtaCopy("zh-Hans", "prelaunch", "open").navbarLabel, "免费预订");
  assert.equal(getAppCtaCopy("en", "prelaunch", "open").navbarLabel, "Pre-Order");
  assert.equal(getAppCtaCopy("ja", "prelaunch", "open").navbarLabel, "無料予約");
  assert.equal(getAppCtaCopy("ko", "prelaunch", "open").navbarLabel, "사전 예약");

  // Omitting tfState when overriding releaseState to "live" defaults TestFlight to closed
  const liveDefault = getAppCtaCopy("en", "live");
  assert.equal(liveDefault.testflightDirectEnabled, false);
  assert.equal(liveDefault.schemaAvailability, "https://schema.org/InStock");
});

test("test-list confirmation email adapts cleanly to TESTFLIGHT_STATE=full waitlist and live mode", () => {
  const waitlistText = confirmationTextFor(TESTFLIGHT_URL, APP_STORE_URL, null, {
    releaseState: "prelaunch",
    testflightState: "full",
  });
  const waitlistHtml = confirmationHtml(undefined, {
    releaseState: "prelaunch",
    testflightState: "full",
  });
  assert.equal(waitlistText.includes(TESTFLIGHT_URL), false, "full waitlist text must hide direct TestFlight URL");
  assert.equal(waitlistHtml.includes(TESTFLIGHT_URL), false, "full waitlist HTML must hide direct TestFlight URL");
  assert.ok(waitlistText.includes(APP_STORE_URL));
  assert.ok(waitlistHtml.includes(APP_STORE_URL));
  assert.ok(waitlistHtml.includes("WAITLIST · PRE-ORDER"));
  assert.match(waitlistText, /候補名單/);

  const prelaunchClosedText = confirmationTextFor(TESTFLIGHT_URL, APP_STORE_URL, null, {
    releaseState: "prelaunch",
    testflightState: "closed",
  });
  const prelaunchClosedHtml = confirmationHtml(undefined, {
    releaseState: "prelaunch",
    testflightState: "closed",
  });
  assert.equal(prelaunchClosedText.includes(TESTFLIGHT_URL), false);
  assert.match(prelaunchClosedText, /免費預購/);
  assert.doesNotMatch(prelaunchClosedText, /立即下載|Get Savvy on the Apple App Store/);
  assert.ok(prelaunchClosedHtml.includes("APP STORE · PRE-ORDER"));
  assert.match(prelaunchClosedHtml, /Pre-order free on the Apple App Store/);

  const liveOpenText = confirmationTextFor(TESTFLIGHT_URL, APP_STORE_URL, null, {
    releaseState: "live",
    testflightState: "open",
  });
  const liveOpenHtml = confirmationHtml(undefined, {
    releaseState: "live",
    testflightState: "open",
  });
  assert.doesNotMatch(liveOpenText, /免費預購|Pre-order free/);
  assert.doesNotMatch(liveOpenHtml, /免費預購|Pre-order free/);
  assert.ok(liveOpenHtml.includes("SAVVY iOS · TESTFLIGHT"));

  const liveHtml = confirmationHtml(undefined, {
    releaseState: "live",
    testflightState: "closed",
  });
  assert.equal(liveHtml.includes(TESTFLIGHT_URL), false, "live closed HTML must omit TestFlight URL");
  assert.ok(liveHtml.includes("下載 Savvy iOS App"));
});

test("CI Rule 8 blocks hardcoded store/TestFlight URLs outside lib/release-state.mjs and contradictory prelaunch copy", () => {
  const hardcoded = findHardcodedStoreUrlsInSource(
    `const a = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556";\nconst b = "https://testflight.apple.com/join/aSVm9hRJ";`,
    "app/FakeComponent.tsx",
  );
  assert.equal(hardcoded.length, 2);

  // lib/release-state.mjs is the sole allowlisted source
  assert.deepEqual(
    findHardcodedStoreUrlsInSource(
      `const a = "https://apps.apple.com/app/savvy-turn-links-into-pins/id6769216556";`,
      "lib/release-state.mjs",
    ),
    [],
  );

  // Forbidden prelaunch copy is flagged in live code and ignored in comments
  const prelaunchViolations = findPrelaunchForbiddenCtaInSource(
    [
      `// Comment mentioning 下載 App is ignored`,
      `const bad1 = "下載 App";`,
      `const bad2 = "Download App";`,
      `const bad3 = "下載 Savvy iOS App";`,
      `const bad4 = "免費預購下載";`,
      `const bad5 = "免费预订下载";`,
    ].join("\n"),
    "app/SiteChrome.tsx",
  );
  assert.equal(prelaunchViolations.length, 5);

  // Current repo must pass Rule 8 cleanly
  assert.deepEqual(checkReleaseStateCtaGuards(process.cwd()), []);
});
