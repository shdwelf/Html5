import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildCatalog } from '../scripts/build-html5-offline-launcher-assets.mjs';
import { browserCatalog } from '../scripts/build-html5-browser-catalog.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const slug = 'steven-greeran-resume';
const html = read(`public/apps/${slug}/index.html`);

test('owner-approved public support resume is a self-contained ACME RC4 workstation with dates and supplied work preserved', () => {
  const app = buildCatalog().find(item => item.slug === slug);
  assert.ok(app);
  assert.equal(app.name, 'Steven Greeran · Support Resume');
  assert.equal(app.hasRemoteResources, false);
  assert.ok(buildCatalog('network').some(item => item.slug === slug));
  assert.equal(buildCatalog('private').some(item => item.slug === slug), false);
  assert.deepEqual(browserCatalog().apps.find(item => item.slug === slug), {
    slug,
    name: 'Steven Greeran · Support Resume',
    description: 'ACME Cryptographic Audit Workstation and portfolio quine with live RC4 stream cipher decryption, verified customer support and repair-bench operations resume, and educational credentials.',
    href: `./${slug}/index.html`,
  });
  for (const required of [
    'Greeransteven@googlemail.com', '(719) 896-1884', 'Fredriksted, Saint Croix, US Virgin Islands',
    'Customer Support & Computer-Repair Operations Specialist', 'Computer Shop Manager', 'Jul 2004 – Dec 2004',
    'Jul 2011 – Jan 2013', 'Registrar of Voters', 'State Primary Election',
    'Paper manufacturer', 'Japanese printing press', 'Proxy apartments', 'Lighting store',
    'My Brother’s Table', 'mbtvi.com', 'paulandjills.com', 'repair-bench', 'ACME Cryptographic Decryption Engine', 'RC4'
  ]) assert.ok(html.includes(required), `resume retains ${required}`);
  assert.match(html, /2018/u);
  assert.match(html, /Dec 2004 – Feb 2005/u);
  assert.match(html, /Jun – Sep 2005/u);
  assert.match(html, /Dates not specified/u);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=|<link\b[^>]*\bhref\s*=\s*["']https?:/iu, 'no remote scripts, styles, or assets');
  assert.doesNotMatch(html, /cloudflareinsights/u, 'no tracking beacon scripts');
  assert.match(read('public/apps/index.html'), new RegExp(`href="\\./${slug}/index\\.html"`, 'u'));
});
