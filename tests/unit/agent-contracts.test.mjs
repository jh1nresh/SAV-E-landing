import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const agentsPath = new URL("../../AGENTS.md", import.meta.url);

test("AGENTS.md contains no wrong-stack boilerplate or personal paths", () => {
  const text = readFileSync(agentsPath, "utf8");
  for (const forbidden of [
    /\bSwift\/Xcode\b/i,
    /\bxcodebuild\b/i,
    /\bSolidity\b/i,
    /\bFoundry\b/i,
    /\bHardhat\b/i,
    /~\/|\/Users\//,
  ]) {
    assert.doesNotMatch(text, forbidden, `AGENTS.md matched forbidden pattern ${forbidden}`);
  }
  assert.match(text, /<!-- BEGIN:nextjs-agent-rules -->/);
  assert.match(text, /<!-- END:nextjs-agent-rules -->/);
});
