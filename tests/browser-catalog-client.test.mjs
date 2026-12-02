// Exercise the shipped browser validator, not only the catalog generator.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../public/apps/' + path, import.meta.url), 'utf8');
const client = read('catalog-browser.js');
const catalogs = Object.fromEntries(['public', 'network'].map(profile => [profile, JSON.parse(read(profile === 'public' ? 'catalog.json' : 'network-catalog.json'))]));

async function boot(profile, catalog = catalogs[profile]) {
  const page = profile === 'public' ? 'index.html' : 'network.html';
  const dom = new JSDOM(read(page), { runScripts: 'outside-only', url: 'https://catalog.example.test/public/apps/' + page });
  const requests = [], originalList = dom.window.document.getElementById('app-list').innerHTML;
  dom.window.fetch = async (url, options) => {
    requests.push({ url, options: { ...options } });
    return { ok: true, json: async () => structuredClone(catalog) };
  };
  dom.window.eval(client);
  await setImmediate();
  return { dom, document: dom.window.document, requests, originalList };
}

for (const [profile, count] of [['public', 106], ['network', 110]]) {
  test(`actual browser catalog client renders all ${count} approved ${profile} entries and preserves the SDR boundary`, async t => {
    const { dom, document, requests } = await boot(profile);
    t.after(() => dom.window.close());
    assert.deepEqual(requests, [{ url: profile === 'public' ? './catalog.json' : './network-catalog.json', options: { cache: 'no-store' } }]);
    assert.equal(document.getElementById('app-count').textContent, `${count} of ${count} approved apps`);
    assert.equal(document.querySelectorAll('#app-list .card').length, count);
    assert.deepEqual([...document.querySelectorAll('#app-list a')].map(node => node.getAttribute('href')), catalogs[profile].apps.map(app => app.href));
    const search = document.getElementById('app-search');
    search.value = 'Signal Lab'; search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.equal(document.querySelectorAll('#app-list .card').length, profile === 'network' ? 1 : 0);
    if (profile === 'network') assert.equal(document.querySelector('#app-list a').getAttribute('href'), '../network-apps/sdr-workbench/index.html');
  });
}

test('browser catalog client still rejects unapproved network routes, duplicate identities and cross-profile payloads without partial rendering', async () => {
  const invalid = [];
  for (const href of ['../network-apps/unreviewed/index.html', 'javascript:alert(1)', '/network-apps/sdr-workbench/index.html', '../network-apps/sdr-workbench/index.html?unreviewed=1', '../network-apps/../sdr-workbench/index.html']) {
    const catalog = structuredClone(catalogs.network);
    catalog.apps.find(app => app.slug === 'sdr-workbench').href = href;
    invalid.push(['network', catalog]);
  }
  const extra = structuredClone(catalogs.network);
  extra.apps.push({ slug: 'unreviewed', name: 'Unreviewed', description: 'Synthetic negative control', href: '../network-apps/unreviewed/index.html' });
  invalid.push(['network', extra]);
  const duplicate = structuredClone(catalogs.network);
  duplicate.apps.push(structuredClone(duplicate.apps.find(app => app.slug === 'sdr-workbench')));
  invalid.push(['network', duplicate]);
  invalid.push(['public', { ...structuredClone(catalogs.network), profile: 'public' }], ['public', catalogs.network], ['network', catalogs.public]);
  for (const [profile, catalog] of invalid) {
    const { dom, document, originalList } = await boot(profile, catalog);
    try {
      assert.match(document.getElementById('app-count').textContent, /full catalog could not load/);
      assert.equal(document.getElementById('app-list').innerHTML, originalList, 'no partially accepted or unreviewed cards');
    } finally { dom.window.close(); }
  }
});
