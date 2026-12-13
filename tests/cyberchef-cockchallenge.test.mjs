// 2026-12-13 COCKCHALLENGE (cock.li unblock proof-of-work) op tests.
// The op mines/verifies COCKLI-UNBLOCK-<8hex>-<n> codes where the win condition is
// BE32(argon2(code)[0:4]) < 2^32/difficulty, era defaults Argon2i / hash_len=16,
// salt zfill(16). Every expected value below was produced by the reference
// implementation (argon2-cffi 25.1.0 low_level.hash_secret_raw, Type.I), never by
// the JS under test. Harness pattern follows tests/cyberchef-hash-lab.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const appHtml = readFileSync(new URL("../public/apps/cyberchef/index.html", import.meta.url), "utf8");

function createDom() {
  return new JSDOM(appHtml, {
    runScripts: "dangerously",
    url: "https://example.test/apps/cyberchef/",
    pretendToBeVisual: true,
    beforeParse(window) {
      window.alert = () => undefined;
      window.confirm = () => false;
      window.prompt = () => null;
      window.URL.createObjectURL = () => "blob:cockchallenge-test";
      window.URL.revokeObjectURL = () => undefined;
    },
  });
}

function opRun(dom, id, input, args) {
  return dom.window.eval(`(async () => {
    const op = OPERATIONS.find(o => o.id === ${JSON.stringify(id)});
    if (!op) throw new Error("missing op " + ${JSON.stringify(id)});
    return await op.run(${JSON.stringify(input)}, ${JSON.stringify(args)});
  })()`);
}

let dom;
test("registry boots with the cockUnblock op and recipe pack", () => {
  dom = createDom();
  const ids = dom.window.eval("OPERATIONS.map(o => o.id)");
  assert.ok(ids.includes("cockUnblock"), "cockUnblock registered");
  const packs = dom.window.eval("JSON.stringify(Object.keys(RECIPE_PACKS))");
  assert.match(packs, /COCKCHALLENGE/);
});

// Tiny synthetic challenge: COCKCHALLENGE:32:1:SALTTESTKITCHEN:8 (threshold 2^32/8).
const TINY = {
  challenge: "COCKCHALLENGE:32:1:SALTTESTKITCHEN:8",
  variant: "i", prefix: "DEADBEEF", start: "1", maxIter: "100",
};

test("cockUnblock mines the first solution (tiny challenge, reference vector)", async () => {
  const out = await opRun(dom, "cockUnblock", "", TINY);
  assert.match(out, /SOLUTION FOUND/);
  assert.match(out, /Your unblock code is: COCKLI-UNBLOCK-DEADBEEF-9/);
  assert.match(out, /01945a2e83e1d4f6d76870c944a06a38/);
  assert.match(out, /first4 = 26499630 < 536870912/);
});

test("cockUnblock verify mode: failing candidate (tiny challenge)", async () => {
  const out = await opRun(dom, "cockUnblock", "COCKLI-UNBLOCK-DEADBEEF-1", TINY);
  assert.match(out, /^FAIL  COCKLI-UNBLOCK-DEADBEEF-1/);
  assert.match(out, /first4 = 840508560/);
  assert.match(out, /hash   = 32192490bfcb559be6199007a39eccbe/);
});

test("cockUnblock reads the challenge from the input pane", async () => {
  const out = await opRun(dom, "cockUnblock", "COCKCHALLENGE:32:1:SALTTESTKITCHEN:8",
    { ...TINY, challenge: "" });
  assert.match(out, /COCKLI-UNBLOCK-DEADBEEF-9/);
});

// Real-world vector: the live challenge from 2026-12-13, full 262144 KiB memory.
// Slow in pure JS (one ~256 MiB Argon2i fill); kept as the era-correctness anchor
// against argon2-cffi Type.I output b11d41167a613cf3e3872722533a9f54.
test("cockUnblock verify mode: real challenge, era-correct Argon2i (slow)", { timeout: 600000 }, async () => {
  const out = await opRun(dom, "cockUnblock", "COCKLI-UNBLOCK-AAAE6268-7491", {
    challenge: "COCKCHALLENGE:262144:1:SALTe2651f7b:4500",
    variant: "i", prefix: "AAAE6268", start: "1", maxIter: "10",
  });
  assert.match(out, /^FAIL  COCKLI-UNBLOCK-AAAE6268-7491/);
  assert.match(out, /first4 = 2971484438/);
  assert.match(out, /hash   = b11d41167a613cf3e3872722533a9f54/);
});
