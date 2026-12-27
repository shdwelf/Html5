// Letter-accounting explanation for the Sneakers password/reveal anagram.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const html = readFileSync(new URL("../public/apps/cyberchef/index.html", import.meta.url), "utf8");
const signature = text => text.toUpperCase().replace(/[^A-Z]/g, "").split("").sort().join("");

function boot() {
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    url: "https://example.test/apps/cyberchef/",
    beforeParse(window) {
      window.alert = () => undefined;
      window.confirm = () => false;
      window.prompt = () => null;
    },
  });
  const operation = dom.window.eval("OPERATIONS.find(op => op.id === 'sneakersChip')");
  assert.ok(operation, "Sneakers Chip operation is registered");
  return {dom, operation};
}

test("two-word SETEC password and three-word reveal use the same 14 letters", () => {
  const source = "SETEC ASTRONOMY", reveal = "TOO MANY SECRETS";
  assert.equal(source.split(/\s+/).length, 2);
  assert.equal(reveal.split(/\s+/).length, 3);
  assert.equal(source.replace(/[^A-Z]/gi, "").length, 14);
  assert.equal(reveal.replace(/[^A-Z]/gi, "").length, 14);
  assert.equal(signature(source), "ACEEMNOORSSTTY");
  assert.equal(signature(reveal), signature(source));
});

test("Sneakers Chip renders the letter sorting and makes word spacing explicit", () => {
  const {dom, operation} = boot();
  try {
    const args = Object.fromEntries(operation.args.map(arg => [arg.key, arg.default]));
    const result = operation.run("SETEC ASTRONOMY", {...args, mode: "anagram"});
    assert.equal(result.__visual, true);
    assert.match(result.__html, /SETEC ASTRONOMY \(2 words; 14 letters\)/);
    assert.match(result.__html, /TOO MANY SECRETS \(3 words; 14 letters\)/);
    assert.match(result.__html, /ACEEMNOORSSTTY/);
    assert.match(result.__html, /spaces are removed, not transformed/);
    assert.match(result.__html, /NECESSARY MOTTO/);
    assert.match(result.__html, /STORY NOTES CAME/);
  } finally { dom.window.close(); }
});

test("decoded password alternatives are also letter-for-letter anagrams", () => {
  const base = signature("SETEC ASTRONOMY");
  for (const phrase of ["NECESSARY MOTTO", "STORY NOTES CAME", "TOO MANY SECRETS"])
    assert.equal(signature(phrase), base, phrase);
});
