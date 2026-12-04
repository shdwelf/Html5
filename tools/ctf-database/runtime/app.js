(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const payload = JSON.parse($('ctf-data').textContent);
  const records = payload.records;
  const searchText = records.map(row => Object.values(row).join('\n').toLowerCase());
  let sortKey = null, ascending = true;
  function textElement(tag, text) {
    const node = document.createElement(tag);
    node.textContent = String(text);
    return node;
  }
  function populate(id, values, label) {
    const select = $(id), placeholder = textElement('option', label);
    placeholder.value = '';
    select.replaceChildren(placeholder);
    for (const value of values) {
      const option = textElement('option', value);
      option.value = String(value);
      select.append(option);
    }
  }
  function filtered() {
    const query = $('searchBox').value.trim().toLowerCase();
    const category = $('catFilter').value, difficulty = $('diffFilter').value, year = $('yearFilter').value;
    const indexes = records.flatMap((row, index) => (!category || row.cat === category) && (!difficulty || row.diff === difficulty) && (!year || String(row.year) === year) && (!query || searchText[index].includes(query)) ? [index] : []);
    if (sortKey) indexes.sort((a, b) => {
      const left = records[a][sortKey], right = records[b][sortKey];
      const compared = sortKey === 'year' ? left - right : String(left).localeCompare(String(right));
      return (ascending ? compared : -compared) || a - b;
    });
    return indexes;
  }
  function showDetail(index) {
    const row = records[index];
    $('detailTitle').textContent = row.name;
    const fields = $('detailFields');
    fields.replaceChildren();
    for (const [label, value] of [['Event', row.ctf], ['Category', row.cat + ' / ' + row.sub], ['Year', row.year], ['Difficulty', row.diff], ['Technique', row.tech], ['Tools', row.tools], ['Flag / hint', row.flag]]) fields.append(textElement('dt', label), textElement('dd', value));
    // Challenge snippets include HTML/script and shell syntax. They are data,
    // never markup, links, workers, clipboard commands, eval or live probes.
    $('solution').textContent = row.sol || 'No solution was supplied for this record.';
    $('detailModal').showModal();
  }
  function render() {
    const indexes = filtered(), fragment = document.createDocumentFragment();
    for (const index of indexes) {
      const row = records[index], tr = document.createElement('tr'), name = document.createElement('td');
      const button = textElement('button', row.name);
      button.type = 'button';
      button.dataset.recordIndex = String(index);
      button.addEventListener('click', () => showDetail(index));
      name.append(button); tr.append(name);
      for (const key of ['cat', 'ctf', 'year', 'diff', 'tech']) tr.append(textElement('td', row[key]));
      fragment.append(tr);
    }
    $('tableBody').replaceChildren(fragment);
    $('statsBar').textContent = indexes.length + ' of ' + records.length + ' imported records · ' + new Set(indexes.map(index => records[index].cat)).size + ' categories';
    $('noResults').hidden = indexes.length !== 0;
    for (const th of document.querySelectorAll('th[data-sort]')) {
      if (th.dataset.sort === sortKey) th.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    }
  }
  function download(content, type, name) {
    const blob = new Blob([content], { type }), url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = name;
    document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $('downloadStatus').textContent = 'Download requested: ' + name + '. Check your browser; this is not a native saved-file receipt.';
  }
  for (const [id, key, label] of [['catFilter', 'cat', 'All categories'], ['diffFilter', 'diff', 'All difficulties'], ['yearFilter', 'year', 'All years']]) {
    const values = [...new Set(records.map(row => row[key]))];
    values.sort(key === 'year' ? (a, b) => b - a : (a, b) => a.localeCompare(b));
    populate(id, values, label);
    $(id).addEventListener('change', render);
  }
  $('searchBox').addEventListener('input', render);
  $('resetFilters').addEventListener('click', () => {
    for (const id of ['searchBox', 'catFilter', 'diffFilter', 'yearFilter']) $(id).value = '';
    sortKey = null; ascending = true; render();
  });
  for (const th of document.querySelectorAll('th[data-sort]')) th.querySelector('button').addEventListener('click', () => {
    ascending = sortKey === th.dataset.sort ? !ascending : true;
    sortKey = th.dataset.sort; render();
  });
  $('closeDetail').addEventListener('click', () => $('detailModal').close());
  $('exportJson').addEventListener('click', () => download(JSON.stringify({ schema: payload.schema, source: payload.source, records: filtered().map(index => records[index]) }, null, 2) + '\n', 'application/json', 'ctf-filtered.json'));
  $('downloadSelf').addEventListener('click', () => {
    const clone = document.documentElement.cloneNode(true);
    clone.querySelector('#tableBody').replaceChildren();
    clone.querySelector('#detailModal').removeAttribute('open');
    for (const id of ['detailTitle', 'detailFields', 'solution', 'downloadStatus']) clone.querySelector('#' + id).replaceChildren();
    for (const id of ['searchBox', 'catFilter', 'diffFilter', 'yearFilter']) clone.querySelector('#' + id).removeAttribute('value');
    download('<!doctype html>\n' + clone.outerHTML, 'text/html', 'ctf-database-local.html');
  });
  $('sourceReceipt').textContent = 'Original: ' + payload.source.file + ' · SHA-256 ' + payload.source.sha256 + ' · Dataset SHA-256 ' + payload.source.datasetSha256;
  render();
})();
