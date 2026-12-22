import assert from "node:assert/strict";
import test from "node:test";

async function configFor(t, port, ci) {
  t.mock.property(process, "env", { ...process.env, PORT: port, CI: ci });
  return (await import(`../../playwright.config.ts?port=${port}&ci=${ci}`)).default;
}

for (const ci of ["", "1"]) {
  for (const port of ["", "4173", "65535"]) {
    test(`Playwright starts and probes the same server (CI=${ci}, PORT=${port})`, async (t) => {
      const { webServer, use } = await configFor(t, port, ci);
      const expected = port || "3000";
      assert.equal(use.baseURL, `http://127.0.0.1:${expected}`);
      assert.equal(webServer.url, use.baseURL);
      assert.equal(webServer.command, `npm run ${ci ? "start" : "dev"} -- --port ${expected}`);
    });
  }
}

for (const port of ["0", "-1", "65536", "3.5", "3000 extra", "abc"]) {
  test(`reject invalid PORT ${port} before starting Next`, async (t) => {
    await assert.rejects(configFor(t, port, ""), /PORT must be/);
  });
}
