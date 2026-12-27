import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createDossierApp } from '../tools/build_sneakers_grasp_dossier_app.mjs';
import { SOURCE_BYTES, SOURCE_SHA256 } from '../tools/sneakers_grasp_dossier.mjs';

const sha = value => createHash('sha256').update(value).digest('hex');
function boot() {
  const html = createDossierApp();
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.test/sneakers-grasp-dossier.html' });
  const script = dom.window.document.scripts[0].textContent;
  dom.window.eval(script);
  return { dom, html, doc: dom.window.document };
}

test('single-file HTML5 app is deterministic, hash-CSP-pinned, offline and tied to the recovered dossier bytes', async () => {
  const html = createDossierApp();
  assert.equal(html, createDossierApp());
  assert.equal(html, await readFile(new URL('../public/apps/sneakers-grasp-dossier/index.html', import.meta.url), 'utf8'));
  assert.equal(sha(Buffer.from(html)), sha(Buffer.from(createDossierApp())));
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const script = doc.scripts[0].textContent;
  const policy = doc.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  assert.match(policy, new RegExp("'sha256-" + createHash('sha256').update(script).digest('base64') + "'", 'u'));
  assert.match(policy, /connect-src 'none'/u);
  assert.match(policy, /default-src 'none'/u);
  assert.equal(doc.querySelectorAll('script').length, 1);
  assert.equal(doc.querySelectorAll('script[src],link[href],iframe,form,object,embed,base,[src]').length, 0);
  assert.equal(doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content.includes("connect-src 'none'"), true);
  assert.ok(html.includes(SOURCE_BYTES.toLocaleString('en-US')));
  assert.ok(html.includes(SOURCE_SHA256));
  assert.match(doc.querySelector('.notice').textContent, /not GRASPRT 4\.00d/i);
  dom.window.close();
});

test('the converted port runs through all eight records and retains its source operation trace', () => {
  const { dom, doc } = boot();
  try {
    assert.match(doc.querySelector('#mode').textContent, /Not started/u);
    doc.querySelector('#start').click();
    assert.match(doc.querySelector('#record-title').textContent, /Martin Bishop/u);
    assert.match(doc.querySelector('#quote-data').textContent, /rent-a-cops/u);
    for (let file = 0; file < 7; file++) {
      doc.querySelector('#space').click();
      doc.querySelector('#next').click();
    }
    assert.match(doc.querySelector('#record-title').textContent, /Abbott/u);
    assert.equal(doc.querySelector('#password-panel').hidden, false);
    assert.match(doc.querySelector('#prompt').textContent, /Enter Password #1/u);
    assert.ok(Number(doc.querySelector('#trace-count').textContent.replace(/\D/gu, '')) > 100);
    assert.match(doc.querySelector('#trace-list').textContent, /databegin\("abbott"\)/u);
  } finally { dom.window.close(); }
});

test('accepted phrase, source fallback, navigation and refusal paths work without persistence', () => {
  const first = boot();
  try {
    const { doc } = first;
    doc.querySelector('#start').click();
    for (let file = 0; file < 7; file++) { doc.querySelector('#space').click(); doc.querySelector('#next').click(); }
    doc.querySelector('#password').value = 'necessary motto';
    doc.querySelector('#submit').click();
    assert.match(doc.querySelector('#access').textContent, /Access 2/u);
    assert.match(doc.querySelector('#prompt').textContent, /Access granted: 2/u);
    doc.querySelector('#menu').click();
    assert.match(doc.querySelector('#record-title').textContent, /Martin Bishop/u);
    assert.equal(doc.querySelector('#previous').disabled, true);
  } finally { first.dom.window.close(); }

  const second = boot();
  try {
    const { doc } = second;
    doc.querySelector('#start').click();
    for (let file = 0; file < 7; file++) { doc.querySelector('#space').click(); doc.querySelector('#next').click(); }
    for (const wrong of ['x', 'y']) { doc.querySelector('#password').value = wrong; doc.querySelector('#submit').click(); }
    doc.querySelector('#password').value = 'wrong final attempt';
    doc.querySelector('#submit').click();
    assert.match(doc.querySelector('#access').textContent, /Access 2/u, 'the documented third-attempt source fallback is retained');
  } finally { second.dom.window.close(); }
});
