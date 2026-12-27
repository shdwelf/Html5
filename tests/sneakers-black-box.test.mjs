// Regression tests for the standalone Sneakers Black Box decoder.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { JSDOM } from "jsdom";
import { unzipSync } from "fflate";

const html = readFileSync(new URL("../public/apps/cyberchef/black-box.html", import.meta.url), "utf8");
const pressKitZip = readFileSync(new URL("../webxdc-sneakers-exact/source/Sneakers_Promotional_Diskette.zip", import.meta.url));
const exe = unzipSync(new Uint8Array(pressKitZip), { filter: file => file.name === "SNEAKERS.EXE" })["SNEAKERS.EXE"];
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const EXPECTED_INTRO = ";\r\n; Universal Pictures' Sneakers\r\n;";

function boot(url = "https://example.test/apps/cyberchef/black-box.html") {
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    url,
    beforeParse(window) {
      window.URL.createObjectURL = () => "blob:black-box-test";
      window.URL.revokeObjectURL = () => undefined;
    },
  });
  return { dom, box: dom.window.SneakersBlackBox };
}

test("the dossier link stays same-origin on the web but targets the packaged sibling app offline", () => {
  const web = boot();
  try {
    assert.equal(web.dom.window.document.getElementById("dossierLink").href, "https://example.test/apps/sneakers-grasp-dossier/");
  } finally { web.dom.window.close(); }
  const offline = boot("https://app-cyberchef.invalid/black-box.html");
  try {
    assert.equal(offline.dom.window.document.getElementById("dossierLink").href, "https://app-sneakers-grasp-dossier.invalid/index.html");
  } finally { offline.dom.window.close(); }
});

test("standalone page decrypts the pinned Sneakers GRASP ciphertext from its UI", () => {
  const { dom, box } = boot();
  try {
    dom.window.document.getElementById("loadExample").click();
    dom.window.document.getElementById("decryptHex").click();
    assert.equal(dom.window.document.getElementById("output").textContent, EXPECTED_INTRO);
    assert.match(dom.window.document.getElementById("status").textContent, /Decoded 36 bytes with GRASP key 0xec70/);
    const cipher = box.parseHex(dom.window.document.getElementById("cipherHex").value);
    assert.equal(box.latin1(box.decodeBytes(cipher, box.keyNumber("0xec70"))), EXPECTED_INTRO);
  } finally { dom.window.close(); }
});

test("standalone page statically reads the EXE-bound GL directory and extracts a member", () => {
  const { dom, box } = boot();
  try {
    const library = box.parseLibrary(exe);
    assert.equal(library.offset, 121997);
    assert.equal(library.keyWord, 0xec70);
    assert.equal(library.members.length, 224);
    assert.equal(library.members.filter(member => member.ok).length, 224);
    const intro = box.extractMember(library, "asintro.txt");
    const introText = box.latin1(intro);
    assert.ok(introText.startsWith(EXPECTED_INTRO));
    assert.match(introText, /chr\(random\(33,240\)\)/);
    assert.equal(sha256(intro), "4184e79efdf783e8ebd1fb4bc57cd16cb7287b42ffe67cfa1d043de2d1ed9b68");
    const movie2 = box.latin1(box.extractMember(library, "movie2.txt"));
    assert.match(movie2, /Set-up portion - fill left side with gibberish/);
    assert.match(movie2, /local goo random\(10,21\)/);
    assert.match(movie2, /mark random\(2,5\)/);
    const boxDrawing = box.latin1(box.extractMember(library, "boxdrw.txt"));
    assert.match(boxDrawing, /chr\(random\(33,126\)\)/);
    const dossier = box.latin1(box.extractMember(library, "doss.txt"));
    assert.match(dossier, /note \(random\(20,200\)\/10\)\*10,30,5/);
    assert.throws(() => box.extractMember(library, "nope.txt"), /No member named/);
  } finally { dom.window.close(); }
});

test("standalone page visibly explains the two-word password and three-word reveal", () => {
  const { dom } = boot();
  try {
    const section = dom.window.document.getElementById("anagramTitle").parentElement.textContent;
    assert.match(section, /SETEC ASTRONOMY/);
    assert.match(section, /TOO MANY SECRETS/);
    assert.match(section, /ACEEMNOORSSTTY/);
    assert.match(section, /spaces are discarded/);
    assert.match(section, /NECESSARY MOTTO/);
    assert.match(section, /STORY NOTES CAME/);
  } finally { dom.window.close(); }
});

test("the DEADBEEF panel distinguishes cryptographic conventions from fictional display text", () => {
  const { dom } = boot();
  try {
    const section = dom.window.document.getElementById("deadbeefTitle").parentElement;
    assert.match(section.textContent, /Alice and Bob.*conventional example participants/u);
    assert.match(section.textContent, /dead beef attack.*key-identification spoofing\/collision/u);
    assert.match(section.textContent, /not breaking PGP message encryption/u);
    assert.match(section.textContent, /does not establish author intent/u);
    assert.match(section.textContent, /not an OpenPGP key, fingerprint, private key/u);
    const links = [...section.querySelectorAll('a[href]')].map(a => a.href);
    assert.ok(links.some(url => url.includes('rfc-editor.org/rfc/rfc1824')));
    assert.ok(links.some(url => url.includes('gutenberg.org/files/3008')));
    assert.ok(links.some(url => url.includes('groups.google.com/g/sci.crypt')));
    assert.ok(links.some(url => url.includes('rfc-editor.org/rfc/rfc9580')));
    assert.ok([...section.querySelectorAll('a')].every(a => a.rel.includes('noopener')));
  } finally { dom.window.close(); }
});

test("the local-file size cap rejects oversized selections before reading their contents", async () => {
  const { dom } = boot();
  try {
    let readCalled = false;
    Object.defineProperty(dom.window.document.getElementById("libraryFile"), "files", {
      configurable: true,
      value: [{ size: 64 * 1024 * 1024 + 1, arrayBuffer() { readCalled = true; throw new Error("must not read"); } }],
    });
    dom.window.document.getElementById("inspectLibrary").click();
    assert.match(dom.window.document.getElementById("status").textContent, /maximum 64 MiB/u);
    assert.equal(readCalled, false);
  } finally { dom.window.close(); }
});

test("the Janek lecture note preserves the transcript's Arden wording and adds qualified math references", () => {
    const { dom } = boot();
  try {
    assert.equal(dom.window.document.querySelector('a[href="../sneakers-grasp-dossier/"]')?.textContent, 'Open interactive dossier port');
    const section = dom.window.document.getElementById("janekMathTitle").parentElement;
    assert.match(section.textContent, /transcript says Arden map and calls/u);
    assert.match(section.textContent, /possible sound-alike, not a verified correction/u);
    assert.match(section.textContent, /“breakthrough of gaussian proportions\.”/u);
    assert.match(section.textContent, /not a named factoring or decryption method/u);
    assert.match(section.textContent, /not evidence that a cyclotomic\/NFS method decrypts/u);
    const links = [...section.querySelectorAll('a[href]')].map(a => a.href);
    assert.ok(links.some(url => url.includes('usc-sail/mica-scriptsonscreen-scripts')));
    assert.ok(links.some(url => url.includes('Lenstra-Lenstra-Manasse-Pollard')));
    assert.ok(links.some(url => url.includes('02-regular.pdf')));
    assert.ok(links.some(url => url.includes('artinmap.pdf')));
    assert.ok(links.some(url => url.includes('kedlaya/cft/blob/bd7abab0db7f870a094e5685b07c112f0513431b/source/sec_artinrec.ptx')));
    assert.match(section.textContent, /Generalized ideal class groups and the Artin reciprocity law/u);
    assert.match(section.textContent, /suitable ideals in an abelian extension/u);
    assert.ok([...section.querySelectorAll('a')].every(a => a.rel.includes('noopener')));
  } finally { dom.window.close(); }
});

test("standalone page distinguishes source-generated noise from the unverified Rand20 model", () => {
  const { dom } = boot();
  try {
    const section = dom.window.document.getElementById("noiseTitle").parentElement.textContent;
    assert.match(section, /random\(33,240\)/);
    assert.match(section, /random\(33,126\)/);
    assert.match(section, /random\(10,21\)/);
    assert.match(section, /random\(20,200\)/);
    assert.match(section, /rounded musical note values/);
    assert.match(section, /probe = \(probe \+ Random\(20\)\)/);
    assert.match(section, /not present in the recovered press-kit script/);
  } finally { dom.window.close(); }
});

test("invalid hex and keys return actionable errors", () => {
  const { dom, box } = boot();
  try {
    assert.throws(() => box.parseHex("0g"), /non-hexadecimal/);
    assert.throws(() => box.parseHex("abc"), /complete bytes/);
    assert.throws(() => box.keyNumber("xyz"), /1–4 hexadecimal digits/);
    dom.window.document.getElementById("cipherHex").value = "abc";
    dom.window.document.getElementById("decryptHex").click();
    assert.match(dom.window.document.getElementById("status").textContent, /complete bytes/);
    assert.ok(dom.window.document.getElementById("status").classList.contains("error"));
  } finally { dom.window.close(); }
});
