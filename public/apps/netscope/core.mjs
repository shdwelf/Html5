/** Local address math and bounded imported observations. No network I/O. */
export const LIMITS = Object.freeze({ bytes: 2 * 1024 * 1024, hosts: 256, edges: 1024, ports: 256 });
const fail = (message) => { throw new Error(message); };
const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
function keys(value, allowed, name) {
  if (!object(value) || Object.keys(value).some((key) => !allowed.includes(key))) fail(`Invalid ${name} fields.`);
}
function text(value, max, name) {
  if (typeof value !== 'string' || value.length > max || /[\x00-\x08\x0b-\x1f]/u.test(value)) fail(`Invalid ${name}.`);
  return value;
}
export function parseIPv4(input) {
  if (typeof input !== 'string' || !/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/u.test(input)) fail('Enter a canonical IPv4 address (no leading zeros).');
  const parts = input.split('.').map(Number);
  if (parts.some((part) => part > 255)) fail('IPv4 octets must be 0–255.');
  return parts.reduce((value, part) => (value << 8n) | BigInt(part), 0n);
}
export function parseIPv6(input) {
  if (typeof input !== 'string' || !input || /[%\s\[\]\/]/u.test(input)) fail('Enter an IPv6 address without a zone, brackets or prefix.');
  let value = input.toLowerCase();
  if (value.includes('.')) {
    const split = value.lastIndexOf(':');
    if (split < 0) fail('Invalid embedded IPv4 address.');
    const v4 = parseIPv4(value.slice(split + 1));
    value = value.slice(0, split + 1) + (v4 >> 16n).toString(16) + ':' + (v4 & 65535n).toString(16);
  }
  if ((value.match(/::/gu) || []).length > 1) fail('An IPv6 address can contain only one ::.');
  const compressed = value.includes('::');
  const [left, right = ''] = value.split('::');
  const a = left ? left.split(':') : [], b = right ? right.split(':') : [];
  if ([...a, ...b].some((part) => !/^[0-9a-f]{1,4}$/u.test(part)) || (compressed ? a.length + b.length >= 8 : a.length !== 8)) fail('Invalid IPv6 hextets or length.');
  const parts = compressed ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a;
  return parts.reduce((result, part) => (result << 16n) | BigInt(parseInt(part, 16)), 0n);
}
export function formatAddress(value, family) {
  if (family === 4) return [24n, 16n, 8n, 0n].map((shift) => Number((value >> shift) & 255n)).join('.');
  const parts = Array.from({ length: 8 }, (_, index) => ((value >> BigInt((7 - index) * 16)) & 65535n).toString(16));
  let best = -1, length = 1;
  for (let start = 0; start < 8;) {
    if (parts[start] !== '0') { start++; continue; }
    let end = start; while (end < 8 && parts[end] === '0') end++;
    if (end - start > length) { best = start; length = end - start; }
    start = end;
  }
  if (best === -1) return parts.join(':');
  return parts.slice(0, best).join(':') + '::' + parts.slice(best + length).join(':');
}
export function address(input) {
  const family = typeof input === 'string' && input.includes(':') ? 6 : 4;
  const value = family === 4 ? parseIPv4(input) : parseIPv6(input);
  return { family, value, canonical: formatAddress(value, family) };
}
export function subnet(input) {
  if (typeof input !== 'string' || input.length > 100) fail('Enter an address and CIDR prefix.');
  const parts = input.trim().split('/');
  if (parts.length !== 2 || !/^(?:0|[1-9]\d{0,2})$/u.test(parts[1])) fail('Use address/prefix notation.');
  const ip = address(parts[0]), width = ip.family === 4 ? 32 : 128, prefix = Number(parts[1]);
  if (prefix > width) fail(`The prefix must be 0–${width}.`);
  const count = 1n << BigInt(width - prefix), mask = ((1n << BigInt(width)) - 1n) ^ (count - 1n);
  const network = ip.value & mask, last = network + count - 1n;
  const traditional = ip.family === 4 && prefix < 31;
  return {
    family: ip.family, prefix, address: ip.canonical, network: formatAddress(network, ip.family),
    last: formatAddress(last, ip.family), mask: ip.family === 4 ? formatAddress(mask, 4) : null,
    addresses: count.toString(), usable: (traditional ? count - 2n : count).toString(),
    firstHost: formatAddress(traditional ? network + 1n : network, ip.family),
    lastHost: formatAddress(traditional ? last - 1n : last, ip.family),
    broadcast: ip.family === 4 ? (prefix < 31 ? formatAddress(last, 4) : null) : null,
    caveat: ip.family === 6 ? 'IPv6 has no broadcast. Address count is not a count of usable or discovered devices.' : prefix === 31 ? '/31 point-to-point semantics: both addresses can be endpoints (RFC 3021).' : prefix === 32 ? '/32 is one host route, not a conventional broadcast subnet.' : 'Usable count excludes the IPv4 network and directed-broadcast addresses; it does not discover hosts.',
  };
}
export function sameSubnet(cidr, candidate) {
  const net = subnet(cidr), other = address(candidate);
  return net.family === other.family && other.value >= address(net.network).value && other.value <= address(net.last).value;
}
function observed(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/u.test(value) || !Number.isFinite(Date.parse(value))) fail('observedAt must be a UTC ISO timestamp or null.');
  const parsed = new Date(value).toISOString();
  if (parsed.slice(0, 19) !== value.slice(0, 19)) fail('Invalid calendar date in observedAt.');
  return value;
}
export function validateTopology(value) {
  keys(value, ['schema', 'source', 'observedAt', 'synthetic', 'hosts', 'edges'], 'topology');
  if (value.schema !== 1 || !Array.isArray(value.hosts) || !Array.isArray(value.edges) || value.hosts.length > LIMITS.hosts || value.edges.length > LIMITS.edges || (value.synthetic !== undefined && typeof value.synthetic !== 'boolean')) fail('Expected schema 1 with at most 256 hosts and 1,024 edges.');
  const seen = new Set();
  const hosts = value.hosts.map((host) => {
    keys(host, ['address', 'label', 'ports'], 'host');
    const ip = address(host.address).canonical;
    if (seen.has(ip)) fail('Duplicate canonical host address.');
    seen.add(ip);
    if (!Array.isArray(host.ports) || host.ports.length > LIMITS.ports) fail('Each host needs at most 256 port observations.');
    const portsSeen = new Set();
    const ports = host.ports.map((port) => {
      keys(port, ['port', 'protocol', 'state', 'service'], 'port');
      if (!Number.isInteger(port.port) || port.port < 1 || port.port > 65535 || !['tcp', 'udp'].includes(port.protocol) || !['open', 'closed', 'filtered', 'open|filtered', 'unfiltered', 'closed|filtered', 'unknown'].includes(port.state)) fail('Invalid port observation.');
      const id = `${port.protocol}/${port.port}`; if (portsSeen.has(id)) fail('Duplicate port observation.'); portsSeen.add(id);
      return { port: port.port, protocol: port.protocol, state: port.state, service: text(port.service ?? '', 100, 'service name') };
    });
    return { address: ip, label: text(host.label ?? '', 120, 'host label'), ports };
  });
  const edgeSeen = new Set();
  const edges = value.edges.map((edge) => {
    keys(edge, ['from', 'to', 'kind'], 'edge');
    const from = address(edge.from).canonical, to = address(edge.to).canonical;
    if (!seen.has(from) || !seen.has(to) || from === to || !['reported-link', 'trace-hop'].includes(edge.kind)) fail('Edges must join two existing distinct hosts and state their evidence kind.');
    const key = `${from}|${to}|${edge.kind}`; if (edgeSeen.has(key)) fail('Duplicate edge.'); edgeSeen.add(key);
    return { from, to, kind: edge.kind };
  });
  return { schema: 1, source: text(value.source, 200, 'source'), observedAt: observed(value.observedAt), synthetic: value.synthetic === true, hosts, edges };
}
export function parseTopology(input, Parser = globalThis.DOMParser) {
  if (typeof input !== 'string' || new TextEncoder().encode(input).length > LIMITS.bytes) fail('Import is limited to 2 MiB.');
  if (!input.trimStart().startsWith('<')) return validateTopology(JSON.parse(input));
  if (/<!\s*(?:DOCTYPE|ENTITY)/iu.test(input)) fail('XML declarations of DTDs or entities are not accepted.');
  if (!Parser) fail('Nmap XML import requires the browser XML parser.');
  const doc = new Parser().parseFromString(input, 'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.tagName !== 'nmaprun') fail('Expected well-formed Nmap XML.');
  const rows = [...doc.documentElement.children].filter((node) => node.tagName === 'host');
  if (rows.length > LIMITS.hosts) fail('Too many Nmap hosts.');
  const hosts = [];
  for (const row of rows) {
    const addr = [...row.querySelectorAll('address')].find((node) => ['ipv4', 'ipv6'].includes(node.getAttribute('addrtype')));
    if (!addr) continue;
    const ports = [...row.querySelectorAll('ports > port')];
    if (ports.length > LIMITS.ports) fail('Too many Nmap port observations.');
    hosts.push({ address: addr.getAttribute('addr'), label: row.querySelector('hostnames > hostname')?.getAttribute('name') ?? '', ports: ports.map((node) => ({ port: Number(node.getAttribute('portid')), protocol: node.getAttribute('protocol'), state: node.querySelector('state')?.getAttribute('state') ?? 'unknown', service: node.querySelector('service')?.getAttribute('name') ?? '' })) });
  }
  // Discovery does NOT establish links. Nmap script output, MAC addresses,
  // arbitrary service banners, credentials and command lines are not retained.
  const finished = doc.querySelector('runstats > finished')?.getAttribute('time');
  const seconds = finished && /^\d{1,12}$/u.test(finished) ? Number(finished) : NaN;
  return validateTopology({ schema: 1, source: 'User-imported Nmap XML; reported observations, not verified by this app', observedAt: Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString() : null, hosts, edges: [] });
}
export const DEMO = Object.freeze({ schema: 1, source: 'SYNTHETIC documentation-address example — not your network', synthetic: true, observedAt: null, hosts: [
  { address: '192.0.2.1', label: 'Example router', ports: [{ port: 443, protocol: 'tcp', state: 'open', service: 'https' }] },
  { address: '192.0.2.20', label: 'Example workstation', ports: [] },
  { address: '192.0.2.40', label: 'Example service', ports: [{ port: 22, protocol: 'tcp', state: 'filtered', service: 'ssh' }] },
  { address: '2001:db8::20', label: 'Example IPv6 endpoint', ports: [] },
], edges: [{ from: '192.0.2.1', to: '192.0.2.20', kind: 'reported-link' }, { from: '192.0.2.1', to: '192.0.2.40', kind: 'reported-link' }] });
