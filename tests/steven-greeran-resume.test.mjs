import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildCatalog } from '../scripts/build-html5-offline-launcher-assets.mjs';
import { browserCatalog } from '../scripts/build-html5-browser-catalog.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const slug = 'steven-greeran-resume';
const html = read(`public/apps/${slug}/index.html`);

test('owner-approved public support resume is a self-contained catalog app with dates and supplied work preserved', () => {
  const app = buildCatalog().find(item => item.slug === slug);
  assert.ok(app);
  assert.equal(app.name, 'Steven Greeran · Support Resume');
  assert.equal(app.hasRemoteResources, false);
  assert.ok(buildCatalog('network').some(item => item.slug === slug));
  assert.equal(buildCatalog('private').some(item => item.slug === slug), false);
  assert.deepEqual(browserCatalog().apps.find(item => item.slug === slug), {
    slug,
    name: 'Steven Greeran · Support Resume',
    description: 'Customer support and computer-repair operations, repair-bench ownership, production/delivery experience, community work, and concise technical projects. Public contact details shown at the owner\'s request.',
    href: `./${slug}/index.html`,
  });
  for (const required of [
    'Greeransteven@googlemail.com', '(719) 896-1884', 'Fredriksted, Saint Croix, US Virgin Islands',
    'Available for U.S. Eastern business hours', 'Computer Shop Manager', 'Jul – Dec 2004',
    'Jul 2011 – Jan 2013', 'Registrar of Voters', 'State Primary Election',
    'paper manufacturer', 'Japanese printing press', 'the proxy apartments', 'lighting store',
    'My Brother’s Table', 'mbtvi.com', 'paulandjills.com', 'repair-bench', 'Print / Save as PDF',
  ]) assert.ok(html.includes(required), `resume retains ${required}`);
  assert.match(html, /2018/u);
  assert.match(html, /Dec 2004 – Feb 2005/u);
  assert.match(html, /Jun – Sep 2005/u);
  assert.match(html, /Dates not specified/u);
  assert.match(html, /no degree stated in the source record/u);
  assert.doesNotMatch(html, /apps\/Resume\.html|Resume\.html\.xml/u, 'the untrusted upload is not reused');
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=|<link\b[^>]*\bhref\s*=\s*["']https?:/iu, 'no remote scripts, styles, or assets');
  assert.match(html, /@media print/u);
  assert.match(read('public/apps/index.html'), new RegExp(`href="\\./${slug}/index\\.html"`, 'u'));
});
