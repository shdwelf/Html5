import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createVincennesBuild, VINCENNES_SOURCE } from '../tools/utility-restoration/vincennes.mjs';

const ROOT = new URL('..', import.meta.url).pathname;

function buildDom() {
  const out = createVincennesBuild();
  const html = out.get('index.html');
  assert.ok(html, 'index.html emitted');
  assert.ok(out.get('provenance.json'), 'provenance.json emitted');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true });
  // Inject a fake 2D canvas context before scripts run.
  const win = dom.window;
  win.HTMLCanvasElement.prototype.getContext = function () { return fakeCtx(); };
  return { dom, win, doc: win.document, out };
}

function fakeCtx() {
  const calls = [];
  const noop = () => {};
  return new Proxy({ __calls: calls, canvas: null }, {
    get(target, prop) {
      if (prop === '__calls') return calls;
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'getBoundingClientRect') return () => ({ left: 0, top: 0, width: 960, height: 640 });
      if (typeof prop === 'string') return target[prop] !== undefined ? target[prop] : (...a) => { calls.push([prop, ...a]); };
      return noop;
    },
    set(target, prop, v) { target[prop] = v; return true; }
  });
}

function run(dom) {
  const html = dom.window.document.documentElement.outerHTML;
  const script = [...dom.window.document.scripts].pop().textContent;
  dom.window.eval(script);
  return dom.window.document;
}

describe('vincennes-viewer restoration', () => {
  it('emits index.html + provenance with pinned source and closed acceptance gates', () => {
    const { out } = buildDom();
    const prov = JSON.parse(out.get('provenance.json'));
    assert.equal(prov.utility, 'vincennes-viewer');
    assert.equal(prov.sources[0].sha256, VINCENNES_SOURCE.sha256);
    assert.equal(prov.sources[0].bytes, VINCENNES_SOURCE.bytes);
    assert.equal(prov.originalExecuted, false);
    assert.equal(prov.dependencies.length, 0);
    assert.equal(prov.acceptance.localReviewOnly, true);
    assert.equal(prov.acceptance.publicCatalogAdded, false);
    assert.equal(prov.acceptance.officialTrackChart, false);
    assert.equal(prov.acceptance.navigationProduct, false);
    assert.equal(prov.acceptance.historicalAuthorityEndorsement, false);
    assert.equal(prov.outputs['index.html'].bytes, Buffer.byteLength(out.get('index.html')));
  });

  it('retains all 10 original controls, appends stop, adds CSP + banner, no auto-render', () => {
    const { dom } = buildDom();
    const doc = dom.window.document;
    for (const id of ['cv', 'hint', 'log', 'count', 'theater', 'scale', 'extra', 'apply', 'reset', 'toggleAscii'])
      assert.ok(doc.getElementById(id), 'control ' + id);
    assert.ok(doc.getElementById('stop'), 'stop control appended');
    assert.ok(doc.querySelector('meta[http-equiv=Content-Security-Policy]'), 'CSP present');
    assert.ok(doc.querySelector('.vincennes-review'), 'review banner present');
    assert.match(doc.querySelector('title').textContent, /local review/);
    // Before running the script, the canvas must be blank (no auto-render).
    const hintBefore = doc.getElementById('hint').textContent;
    assert.match(hintBefore, /Idle — press REPLOT/);
  });

  it('runtime installs idle state, REPLOT renders all 12 fixes, count matches', () => {
    const { dom } = buildDom();
    const doc = run(dom);
    const $ = id => doc.getElementById(id);
    // After install: idle, apply enabled, stop disabled.
    assert.equal($('apply').disabled, false);
    assert.equal($('stop').disabled, true);
    assert.match($('hint').textContent, /Idle/);
    assert.equal(doc.body.dataset.vincennesRendered, 'false');
    // REPLOT → all theater (default 'all' = 12 fixes).
    $('theater').value = 'all';
    $('apply').click();
    assert.equal(doc.body.dataset.vincennesRendered, 'true');
    assert.equal($('apply').disabled, true);
    assert.equal($('stop').disabled, false);
    assert.match($('count').textContent, /12 fixes/);
    assert.match($('log').textContent, /12/);
    assert.match($('log').textContent, /Not a complete official track chart/);
  });

  it('theater selector limits dataset: formosa=7, savo=5, all=12', () => {
    const { dom } = buildDom();
    const doc = run(dom);
    const $ = id => doc.getElementById(id);
    $('theater').value = 'formosa'; $('theater').dispatchEvent(new dom.window.Event('change'));
    $('apply').click();
    assert.match($('count').textContent, /7 fixes/);
    $('reset').click(); // clears + empties extra
    $('theater').value = 'savo'; $('theater').dispatchEvent(new dom.window.Event('change'));
    $('apply').click();
    assert.match($('count').textContent, /5 fixes/);
  });

  it('CLEAR/STOP returns to idle, hides tooltip, count cleared', () => {
    const { dom } = buildDom();
    const doc = run(dom);
    const $ = id => doc.getElementById(id);
    $('apply').click();
    assert.equal(doc.body.dataset.vincennesRendered, 'true');
    $('stop').click();
    assert.equal(doc.body.dataset.vincennesRendered, 'false');
    assert.equal($('stop').disabled, true);
    assert.equal($('apply').disabled, false);
    assert.match($('hint').textContent, /Idle/);
    assert.equal($('count').textContent, '');
  });

  it('bounded parser: accepts pipe lines and JSON, rejects oversized input and bad numbers', () => {
    const { dom } = buildDom();
    const doc = run(dom);
    const $ = id => doc.getElementById(id);
    // valid pipe line appended to default all (12) → 13
    $('extra').value = 'USS Test|now|10|20|90|5|testing';
    $('theater').value = 'all';
    $('theater').dispatchEvent(new dom.window.Event('change'));
    $('apply').click();
    assert.match($('count').textContent, /13 fixes/);
    $('reset').click();
    // JSON array
    $('extra').value = JSON.stringify([{ ship: 'J', time: 't', lat: 1, lon: 2, course: 0, speed: 1 }]);
    $('theater').value = 'all';
    $('theater').dispatchEvent(new dom.window.Event('change'));
    $('apply').click();
    assert.match($('count').textContent, /13 fixes/);
    $('reset').click();
    // oversized input rejected
    $('extra').value = 'x'.repeat(70 * 1024);
    $('apply').click();
    assert.match($('hint').textContent, /64 KiB/);
    assert.equal($('hint').dataset.error, 'true');
    $('reset').click();
    // bad latitude
    $('extra').value = 'A|t|91|0|0|0|s';
    $('apply').click();
    assert.match($('hint').textContent, /latitude/);
  });

  it('no storage/network/inline handlers in emitted document; single inline script only', () => {
    const { dom } = buildDom();
    const doc = dom.window.document;
    const html = '<!doctype html>\n' + doc.documentElement.outerHTML;
    assert.equal([...doc.scripts].filter(s => s.src).length, 0, 'no external scripts');
    assert.equal(doc.querySelectorAll('script').length, 1, 'exactly one script');
    assert.equal(doc.querySelectorAll('link[href],iframe,form,object,embed,base').length, 0);
    assert.equal(doc.querySelectorAll('[onclick],[onmouseover],[onload],[onerror]').length, 0, 'no inline handlers');
    assert.ok(!/localStorage|sessionStorage|indexedDB/.test(html), 'no storage API in markup');
    assert.ok(!/fetch\(|XMLHttpRequest|navigator\.sendBeacon|new WebSocket/.test([...doc.scripts].pop().textContent), 'no network in runtime');
    assert.ok(/sha256-/.test(doc.querySelector('meta[http-equiv=Content-Security-Policy]').content));
  });

  it('RESET LOGS empties the textarea and clears the plot', () => {
    const { dom } = buildDom();
    const doc = run(dom);
    const $ = id => doc.getElementById(id);
    $('extra').value = 'USS X|t|1|1|0|0|s';
    $('theater').value = 'all';
    $('theater').dispatchEvent(new dom.window.Event('change'));
    $('apply').click();
    assert.match($('count').textContent, /13 fixes/);
    $('reset').click();
    assert.equal($('extra').value, '');
    assert.equal(doc.body.dataset.vincennesRendered, 'false');
    assert.equal($('count').textContent, '');
  });
});
