import { DEMO, LIMITS, parseTopology, sameSubnet, subnet, validateTopology } from './core.mjs';
import './source-desk.mjs';
const $ = (id) => document.getElementById(id), ns = 'http://www.w3.org/2000/svg';
let report = null, revision = 0;
const status = (message) => { $('status').textContent = message; };
function panel(name) {
  for (const id of ['topology', 'subnet', 'sources']) { $(id + '-panel').hidden = id !== name; $('tab-' + id).setAttribute('aria-pressed', String(id === name)); }
}
function svgNode(tag, attrs, content) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (content !== undefined) node.textContent = content;
  return node;
}
function inspect(host) {
  $('selection').textContent = `${host.label || 'Unlabelled host'}\n${host.address}\n${host.ports.length ? host.ports.map((port) => `${port.protocol}/${port.port} · ${port.state} · ${port.service || 'service unknown'}`).join('\n') : 'No reported port observations.'}\nImported assertions only; not live or independently verified.`;
}
function table() {
  const filter = $('host-filter').value.toLowerCase(); $('hosts').replaceChildren();
  for (const host of report?.hosts ?? []) {
    if (!(host.address + ' ' + host.label).toLowerCase().includes(filter)) continue;
    const row = document.createElement('tr');
    for (const value of [host.address, host.label || '—', host.ports.map((port) => `${port.protocol}/${port.port} ${port.state}`).join(', ') || 'Not reported']) { const cell = document.createElement('td'); cell.textContent = value; row.append(cell); }
    $('hosts').append(row);
  }
}
function render() {
  const graph = $('topology'); graph.replaceChildren();
  $('host-count').textContent = report?.hosts.length ?? 0; $('edge-count').textContent = report?.edges.length ?? 0;
  $('port-count').textContent = report?.hosts.reduce((sum, host) => sum + host.ports.length, 0) ?? 0;
  $('evidence-kind').textContent = report ? report.synthetic ? 'SYNTHETIC EXAMPLE' : 'IMPORTED · UNVERIFIED' : 'EMPTY';
  $('source-note').textContent = report ? `${report.source} · Observed: ${report.observedAt ?? 'unknown (not captured by this app)'}` : 'No data loaded. No devices have been discovered.';
  graph.setAttribute('aria-label', `Schematic topology: ${report?.hosts.length ?? 0} reported hosts, ${report?.edges.length ?? 0} explicit edges. Not a live discovery.`);
  const positions = new Map();
  const hosts = report?.hosts ?? [];
  hosts.forEach((host, index) => { const theta = 2 * Math.PI * index / Math.max(1, hosts.length) - Math.PI / 2; positions.set(host.address, { x: hosts.length === 1 ? 400 : 400 + 285 * Math.cos(theta), y: hosts.length === 1 ? 215 : 220 + 155 * Math.sin(theta) }); });
  for (const edge of report?.edges ?? []) {
    const from = positions.get(edge.from), to = positions.get(edge.to), line = svgNode('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y });
    line.append(svgNode('title', {}, `${edge.kind}: ${edge.from} → ${edge.to}; imported assertion, not a measured physical link`)); graph.append(line);
  }
  hosts.forEach((host) => {
    const { x, y } = positions.get(host.address), group = svgNode('g', { tabindex: 0, role: 'button', 'aria-label': `${host.address} ${host.label}; inspect imported ports` });
    group.append(svgNode('circle', { cx: x, cy: y, r: hosts.length > 60 ? 5 : 17 }), svgNode('title', {}, `${host.label} ${host.address}`));
    if (hosts.length <= 24) group.append(svgNode('text', { x, y: y + 38, 'text-anchor': 'middle' }, host.address));
    group.addEventListener('click', () => inspect(host)); group.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); inspect(host); } }); graph.append(group);
  });
  if (!hosts.length) graph.append(svgNode('text', { x: 400, y: 220, 'text-anchor': 'middle' }, 'Import observations to build your map.'));
  $('selection').textContent = 'Select a host to inspect its reported ports.';
  $('export-json').disabled = !report; $('export-svg').disabled = !report; table();
}
function load(input) {
  try { const next = parseTopology(input); report = next; render(); status(`Loaded ${next.hosts.length} reported hosts. ${next.synthetic ? 'Synthetic example only.' : 'No scan was performed.'}`); }
  catch (error) { status(`Import refused; previous report retained. ${error.message}`); }
}
function download(value, name, type) {
  const url = URL.createObjectURL(new Blob([value], { type })), anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  status('Download requested. Verify your saved file; choose on-device storage if you do not want a cloud provider.');
}
$('import').addEventListener('click', () => { revision++; load($('evidence').value); });
$('evidence').addEventListener('input', () => { revision++; });
$('evidence-file').addEventListener('change', async () => {
  const file = $('evidence-file').files[0], run = ++revision; if (!file) return;
  try { if (file.size > LIMITS.bytes) throw new Error('Import is limited to 2 MiB.'); const value = await file.text(); if (run !== revision) return; load(value); }
  catch (error) { if (run === revision) status(`Import refused; previous report retained. ${error.message}`); }
  finally { $('evidence-file').value = ''; }
});
$('demo').addEventListener('click', () => { revision++; report = validateTopology(DEMO); $('evidence').value = JSON.stringify(report, null, 2); render(); status('Synthetic documentation-address example loaded. This is not your network.'); });
$('clear').addEventListener('click', () => { revision++; report = null; $('evidence').value = ''; $('evidence-file').value = ''; render(); status('Local observations cleared. Nothing was stored or transmitted.'); });
$('host-filter').addEventListener('input', table);
$('export-json').addEventListener('click', () => { if (report) download(JSON.stringify(validateTopology(report), null, 2) + '\n', 'network-observations.json', 'application/json'); });
$('export-svg').addEventListener('click', () => {
  if (!report) return;
  // Standalone SVG must retain context and styling, but no scripts or controls.
  const graph = $('topology').cloneNode(true); graph.setAttribute('xmlns', ns); graph.setAttribute('viewBox', '0 0 800 520');
  for (const node of graph.querySelectorAll('g')) { node.removeAttribute('tabindex'); node.removeAttribute('role'); }
  const style = svgNode('style', {}, 'svg{background:#101d20}line{stroke:#789d89;stroke-width:1.5;stroke-dasharray:6 5}circle{fill:#152c27;stroke:#b7f49a;stroke-width:2}text{fill:#e5efeb;font:12px monospace}'); graph.prepend(style);
  graph.append(svgNode('text', { x: 20, y: 480 }, report.synthetic ? 'SYNTHETIC EXAMPLE — not your network' : 'USER-IMPORTED OBSERVATIONS — not live or verified'));
  graph.append(svgNode('text', { x: 20, y: 504 }, 'Schematic layout. Dashed edges are reported links / trace hops, not proven physical links.'));
  download(new XMLSerializer().serializeToString(graph), 'network-topology.svg', 'image/svg+xml');
});
for (const name of ['topology', 'subnet', 'sources']) $('tab-' + name).addEventListener('click', () => panel(name));
function invalidate() { $('subnet-results').replaceChildren(); $('subnet-heading').textContent = 'Input changed — calculate again'; $('membership').textContent = ''; $('subnet-caveat').textContent = ''; }
for (const id of ['cidr', 'candidate']) $(id).addEventListener('input', invalidate);
$('calculate').addEventListener('click', () => {
  invalidate();
  try {
    const result = subnet($('cidr').value); const peer = $('candidate').value.trim();
    const membership = peer ? sameSubnet($('cidr').value, peer) : null;
    $('subnet-heading').textContent = `${result.network}/${result.prefix}`;
    for (const [key, value] of [['Address family', `IPv${result.family}`], ['Network', result.network], ['Netmask', result.mask ?? 'Not an IPv4 mask'], ['Last address', result.last], ['Address count', result.addresses], ['Host-count convention', result.usable], ['First host / endpoint', result.firstHost], ['Last host / endpoint', result.lastHost], ['Broadcast', result.broadcast ?? 'None']]) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = key; dd.textContent = value; $('subnet-results').append(dt, dd); }
    $('membership').textContent = peer ? `${peer}: ${membership ? 'inside' : 'outside'} this subnet. This does not prove reachability or gateway validity.` : 'Enter a peer address to compare subnet membership.';
    $('subnet-caveat').textContent = result.caveat; status('Calculated locally. No hosts were probed.');
  } catch (error) { $('subnet-heading').textContent = 'Calculation refused'; status(error.message); }
});
if (document.body.dataset.defaultPanel === 'subnet') { $('app-title').textContent = 'NetScope'; panel('subnet'); }
render();

if (globalThis.webxdc) { const back = document.querySelector('a.back'); back.removeAttribute('href'); back.textContent = 'STANDALONE OFFLINE ARCHIVE'; }
