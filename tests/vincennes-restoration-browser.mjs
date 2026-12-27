import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createVincennesBuild } from '../tools/utility-restoration/vincennes.mjs';

// CI-only: requires Chromium (@sparticuz/chromium or system chrome). Skipped locally.
let chromium, puppeteer;
try {
  ({ chromium } = await import('playwright'));
} catch {
  try { ({ chromium } = await import('puppeteer')); } catch { chromium = null; }
}
const ok = !!chromium;

async function launch() {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  return { browser, page };
}

function html() {
  return createVincennesBuild().get('index.html');
}

describe('vincennes-viewer browser (CI-only)', { skip: !ok }, () => {
  it('boots idle, REPLOT renders real canvas pixels (non-blank), 12 fixes', async () => {
    const { browser, page } = await launch();
    await page.setContent(html(), { waitUntil: 'load' });
    assert.match(await page.textContent('#hint'), /Idle/);
    const idleBackgroundOnly = await page.$eval('#cv', c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < d.length; i += 4)
        if (d[i] !== 13 || d[i + 1] !== 27 || d[i + 2] !== 42 || d[i + 3] !== 255) return false;
      return true;
    });
    assert.equal(idleBackgroundOnly, true, 'canvas shows only its uniform idle background before REPLOT');
    await page.selectOption('#theater', 'all');
    await page.click('#apply');
    assert.match(await page.textContent('#count'), /12 fixes/);
    const painted = await page.$eval('#cv', c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0 && (d[i - 3] > 40 || d[i - 2] > 40 || d[i - 1] > 40)) n++;
      return n;
    });
    assert.ok(painted > 500, 'canvas has rendered content, got ' + painted);
    await browser.close();
  });

  it('CLEAR/STOP wipes the canvas back to the idle background', async () => {
    const { browser, page } = await launch();
    await page.setContent(html(), { waitUntil: 'load' });
    await page.click('#apply');
    await page.click('#stop');
    const bgOnly = await page.$eval('#cv', c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      // background #0d1b2a = rgb(13,27,42)
      let off = 0; for (let i = 0; i < d.length; i += 4) {
        if (Math.abs(d[i] - 13) > 6 || Math.abs(d[i + 1] - 27) > 6 || Math.abs(d[i + 2] - 42) > 6) off++;
      }
      return off;
    });
    assert.equal(bgOnly, 0, 'canvas reset to uniform background');
    assert.match(await page.textContent('#hint'), /Idle/);
    await browser.close();
  });

  it('formosa theater shows 7, savo shows 5', async () => {
    const { browser, page } = await launch();
    await page.setContent(html(), { waitUntil: 'load' });
    await page.selectOption('#theater', 'formosa');
    await page.click('#apply');
    assert.match(await page.textContent('#count'), /7 fixes/);
    await page.click('#reset');
    await page.selectOption('#theater', 'savo');
    await page.click('#apply');
    assert.match(await page.textContent('#count'), /5 fixes/);
    await browser.close();
  });

  it('ASCII table toggles and contains the not-official disclaimer', async () => {
    const { browser, page } = await launch();
    await page.setContent(html(), { waitUntil: 'load' });
    await page.click('#apply');
    await page.click('#toggleAscii');
    const cls = await page.$eval('#log', n => n.className);
    assert.match(cls, /on/);
    const txt = await page.textContent('#log');
    assert.match(txt, /NIMITZ GRAYBOOK/);
    assert.match(txt, /Not a complete official track chart/);
    await browser.close();
  });

  it('oversized pasted log surfaces an error and does not render', async () => {
    const { browser, page } = await launch();
    await page.setContent(html(), { waitUntil: 'load' });
    await page.fill('#extra', 'x'.repeat(70 * 1024));
    await page.click('#apply');
    assert.match(await page.textContent('#hint'), /64 KiB/);
    const rendered = await page.$eval('body', b => b.dataset.vincennesRendered);
    assert.equal(rendered, 'false');
    await browser.close();
  });

  it('page makes zero network requests and uses no storage', async () => {
    const { browser, page } = await launch();
    const reqs = [];
    page.on('request', r => reqs.push(r.url()));
    await page.setContent(html(), { waitUntil: 'load' });
    await page.click('#apply');
    await page.waitForTimeout(400);
    const real = reqs.filter(u => !u.startsWith('data:') && !u.startsWith('about:'));
    assert.equal(real.length, 0, 'no network: ' + real.join(','));
    const storage = await page.evaluate(() => ({ ls: Object.keys(localStorage).length, ss: Object.keys(sessionStorage).length }));
    assert.equal(storage.ls + storage.ss, 0);
    await browser.close();
  });

  it('hidden tab clears the render (visibilitychange)', async () => {
    const { browser, page } = await launch();
    await page.setContent(html(), { waitUntil: 'load' });
    await page.click('#apply');
    assert.equal(await page.$eval('body', b => b.dataset.vincennesRendered), 'true');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.equal(await page.$eval('body', b => b.dataset.vincennesRendered), 'false');
    assert.match(await page.textContent('#hint'), /Idle/);
    await browser.close();
  });
});
