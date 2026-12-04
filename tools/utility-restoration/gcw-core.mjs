/** Authored, bounded helpers embedded into the preserved full GCWizard UI. */
export function createGcwCore() {
  const mod = (n, m) => ((n % m) + m) % m;
  const R = 6371000, rad = Math.PI / 180;
  const text = value => { if (typeof value !== 'string' || value.length > 32768) throw Error('Text limit: 32768 characters'); return value; };
  const integer = value => { if (!Number.isSafeInteger(value)) throw Error('An exact integer is required'); return value; };
  const position = (lat, lon) => { if (![lat, lon].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw Error('Latitude −90…90 and longitude −180…180 required'); };
  function caesar(input, shift, decode = false) {
    text(input); integer(shift);
    return input.replace(/[a-z]/gi, char => { const base = char <= 'Z' ? 65 : 97; return String.fromCharCode(base + mod(char.charCodeAt(0) - base + (decode ? -shift : shift), 26)); });
  }
  function affine(input, a, b, decode = false) {
    text(input); integer(a); integer(b); a = mod(a, 26); b = mod(b, 26);
    let inverse = 0; for (let i = 1; i < 26; i++) if (a * i % 26 === 1) inverse = i;
    if (!inverse) throw Error('Affine multiplier must be coprime with 26');
    return input.replace(/[a-z]/gi, char => { const base = char <= 'Z' ? 65 : 97, x = char.charCodeAt(0) - base; return String.fromCharCode(base + mod(decode ? inverse * (x - b) : a * x + b, 26)); });
  }
  function playfair(input, keyword, decode = false) {
    text(input); text(keyword);
    const clean = value => value.toUpperCase().replace(/J/g, 'I').replace(/[^A-Z]/g, '');
    const alphabet = [...new Set(clean(keyword) + 'ABCDEFGHIKLMNOPQRSTUVWXYZ')].join('');
    const letters = clean(input), pairs = [];
    if (decode) {
      if (letters.length % 2) throw Error('Playfair ciphertext needs complete pairs');
      for (let i = 0; i < letters.length; i += 2) pairs.push(letters.slice(i, i + 2));
    } else for (let i = 0; i < letters.length;) {
      const a = letters[i], duplicate = letters[i + 1] === a, b = letters[i + 1];
      pairs.push(a + (!b || duplicate ? (a === 'X' ? 'Q' : 'X') : b));
      i += !b || duplicate ? 1 : 2;
    }
    const delta = decode ? -1 : 1;
    return pairs.map(pair => {
      const a = alphabet.indexOf(pair[0]), b = alphabet.indexOf(pair[1]), ar = Math.floor(a / 5), ac = a % 5, br = Math.floor(b / 5), bc = b % 5;
      const at = (r, c) => alphabet[mod(r, 5) * 5 + mod(c, 5)];
      return ar === br ? at(ar, ac + delta) + at(br, bc + delta) : ac === bc ? at(ar + delta, ac) + at(br + delta, bc) : at(ar, bc) + at(br, ac);
    }).join(' ');
  }
  function format(lat, lon, seconds = false) {
    position(lat, lon);
    const one = (value, latitude) => {
      const negative = value < 0 || Object.is(value, -0), hemisphere = latitude ? (negative ? 'S' : 'N') : negative ? 'W' : 'E';
      const units = Math.round(Math.abs(value) * (seconds ? 360000 : 60000));
      const degrees = Math.floor(units / (seconds ? 360000 : 60000));
      const rest = units % (seconds ? 360000 : 60000);
      return seconds ? `${hemisphere} ${degrees}° ${Math.floor(rest / 6000)}' ${((rest % 6000) / 100).toFixed(2)}"` : `${hemisphere} ${String(degrees).padStart(latitude ? 1 : 3, '0')}° ${(rest / 1000).toFixed(3)}'`;
    };
    return { latStr: one(lat, true), lonStr: one(lon, false) };
  }
  function distance(lat, lon, lat2, lon2) {
    position(lat, lon); position(lat2, lon2);
    const a = lat * rad, b = lat2 * rad, dl = (lon2 - lon) * rad;
    const h = Math.min(1, Math.max(0, Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(dl / 2) ** 2));
    return { distanceM: 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)), bearingDeg: h > 1 - 1e-15 ? NaN : h === 0 ? 0 : mod(Math.atan2(Math.sin(dl) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(dl)) / rad, 360) };
  }
  function project(lat, lon, bearing, meters) {
    position(lat, lon);
    if (!Number.isFinite(bearing) || !Number.isFinite(meters) || meters < 0 || meters > 40000000) throw Error('Finite bearing and distance 0…40000000 m required');
    const a = lat * rad, b = bearing * rad, d = meters / R;
    const next = Math.asin(Math.max(-1, Math.min(1, Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(b))));
    const l = lon * rad + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(next));
    return { lat: next / rad, lon: mod(l / rad + 180, 360) - 180 };
  }
  function midpoint(lat, lon, lat2, lon2) {
    position(lat, lon); position(lat2, lon2);
    const a = lat * rad, b = lat2 * rad, dl = (lon2 - lon) * rad;
    const x = Math.cos(a) + Math.cos(b) * Math.cos(dl), y = Math.cos(b) * Math.sin(dl), z = Math.sin(a) + Math.sin(b);
    if (Math.hypot(x, y, z) < 1e-12) throw Error('Antipodal points have no unique midpoint');
    return { lat: Math.atan2(z, Math.hypot(x, y)) / rad, lon: mod(lon + Math.atan2(y, x) / rad + 180, 360) - 180 };
  }
  // WGS84 transverse-Mercator series, with Norway/Svalbard zone exceptions.
  // Independent pyproj/PROJ controls test this approximation; not survey certification.
  function utm(lat, lon) {
    position(lat, lon); if (lat < -80 || lat > 84) throw Error('UTM latitude range is −80…84');
    let zone = Math.min(60, Math.floor((lon + 180) / 6) + 1);
    if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) zone = 32;
    if (lat >= 72 && lat < 84 && lon >= 0 && lon < 42) zone = lon < 9 ? 31 : lon < 21 ? 33 : lon < 33 ? 35 : 37;
    const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), e4 = e2 * e2, e6 = e4 * e2, ep2 = e2 / (1 - e2), k = 0.9996;
    const p = lat * rad, c = Math.cos(p), t = Math.tan(p), T = t * t, C = ep2 * c * c, A = c * (lon - (zone * 6 - 183)) * rad, N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
    const M = a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * p - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * p) + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * p) - 35 * e6 / 3072 * Math.sin(6 * p));
    return { zone, hemisphere: lat < 0 ? 'S' : 'N', easting: 500000 + k * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120), northing: (lat < 0 ? 10000000 : 0) + k * (M + N * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720)) };
  }
  function expression(input, variables = {}) {
    if (typeof input !== 'string' || input.length > 512) throw Error('Expression exceeds 512 characters');
    const tokens = input.match(/\*\*|(?:\d+(?:\.\d*)?|\.\d+)|[A-Z][A-Z0-9]{0,7}|[()+*/%^-]|\S/g) || [];
    if (tokens.length > 128) throw Error('Expression exceeds 128 tokens');
    let i = 0, depth = 0;
    const finite = n => { if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw Error('Nonfinite/oversized arithmetic result'); return n; };
    function atom() {
      if (++depth > 32) throw Error('Expression nesting exceeds 32');
      let result, token = tokens[i++];
      if (token === '+' || token === '-') result = (token === '-' ? -1 : 1) * atom();
      else if (token === '(') { result = sum(); if (tokens[i++] !== ')') throw Error('Unbalanced expression'); }
      else if (/^(?:\d+(?:\.\d*)?|\.\d+)$/u.test(token || '')) result = Number(token);
      else if (/^[A-Z][A-Z0-9]{0,7}$/u.test(token || '') && Object.hasOwn(variables, token)) result = variables[token];
      else throw Error('Unknown variable or unsupported syntax');
      depth--; return finite(result);
    }
    function power() { let n = atom(); if (tokens[i] === '**' || tokens[i] === '^') { i++; const exponent = power(); if (Math.abs(exponent) > 12) throw Error('Exponent limit: 12'); n = finite(n ** exponent); } return n; }
    function product() { let n = power(); while (['*', '/', '%'].includes(tokens[i])) { const op = tokens[i++], v = power(); if ((op === '/' || op === '%') && v === 0) throw Error('Division by zero'); n = finite(op === '*' ? n * v : op === '/' ? n / v : n % v); } return n; }
    function sum() { let n = product(); while (tokens[i] === '+' || tokens[i] === '-') { const op = tokens[i++], v = product(); n = finite(op === '+' ? n + v : n - v); } return n; }
    const result = sum(); if (i !== tokens.length) throw Error('Unsupported expression syntax'); return result;
  }
  function formula(note) {
    try {
      if (!note?.formula) return 'No formula entered...';
      if (typeof note.formula !== 'string' || note.formula.length > 2048 || !Array.isArray(note.variables) || note.variables.length > 26) throw Error('Formula/variable limit exceeded');
      const vars = Object.create(null);
      for (const entry of note.variables) {
        if (!/^[A-Z][A-Z0-9]{0,7}$/u.test(entry.key) || Object.hasOwn(vars, entry.key) || String(entry.value).trim() === '' || !Number.isFinite(Number(entry.value)) || Math.abs(Number(entry.value)) > 1e9) throw Error('Invalid or duplicate variable');
        vars[entry.key] = Number(entry.value);
      }
      let output = '';
      for (let i = 0; i < note.formula.length;) {
        if (note.formula[i] !== '(') { output += note.formula[i++]; continue; }
        const start = ++i; let level = 1;
        while (i < note.formula.length && level) { if (note.formula[i] === '(') level++; if (note.formula[i] === ')') level--; if (level > 32) throw Error('Expression nesting exceeds 32'); i++; }
        if (level) throw Error('Unbalanced expression');
        output += String(Math.round(expression(note.formula.slice(start, i - 1), vars)));
      }
      return output;
    } catch (error) { return 'Formula refused: ' + error.message; }
  }
  function notes(input) {
    const value = typeof input === 'string' ? (input.length <= 1048576 ? JSON.parse(input) : null) : input;
    const rows = Array.isArray(value) ? value : value?.schema === 'gcw-notes/1' ? value.notes : null;
    if (!Array.isArray(rows) || !rows.length || rows.length > 100 || JSON.stringify(rows).length > 1048576) throw Error('Require 1…100 notes in at most 1 MiB');
    const ids = new Set();
    return rows.map(row => {
      if (!row || Object.keys(row).some(key => !['id', 'gcCode', 'title', 'notes', 'variables', 'formula', 'lastUpdated'].includes(key))) throw Error('Unknown note fields');
      for (const [key, max] of [['id', 64], ['gcCode', 32], ['title', 128], ['notes', 16384], ['formula', 2048]]) if (typeof row[key] !== 'string' || row[key].length > max) throw Error('Invalid note field: ' + key);
      if (!/^[A-Za-z0-9_-]{1,64}$/u.test(row.id) || ids.has(row.id) || !Array.isArray(row.variables) || row.variables.length > 26 || !Number.isFinite(row.lastUpdated)) throw Error('Invalid/duplicate note identity or variables');
      ids.add(row.id);
      const keys = new Set();
      const variables = row.variables.map(entry => {
        if (!entry || Object.keys(entry).some(key => !['key', 'value', 'description'].includes(key)) || typeof entry.key !== 'string' || !/^[A-Z][A-Z0-9]{0,7}$/u.test(entry.key) || keys.has(entry.key) || typeof entry.value !== 'number' || !Number.isFinite(entry.value) || Math.abs(entry.value) > 1e9 || typeof entry.description !== 'string' || entry.description.length > 128) throw Error('Invalid/duplicate note variable');
        keys.add(entry.key); return { key: entry.key, value: entry.value, description: entry.description };
      });
      return { id: row.id, gcCode: row.gcCode, title: row.title, notes: row.notes, variables, formula: row.formula, lastUpdated: row.lastUpdated };
    });
  }
  function toRoman(input) {
    const s=String(input);if(!/^\d{1,4}$/u.test(s)||Number(s)<1||Number(s)>3999)throw Error('Roman range: exact integers 1…3999');
    let n=Number(s),out='';for(const [symbol,value] of [['M',1000],['CM',900],['D',500],['CD',400],['C',100],['XC',90],['L',50],['XL',40],['X',10],['IX',9],['V',5],['IV',4],['I',1]])while(n>=value){out+=symbol;n-=value;}return out;
  }
  function fromRoman(input) {
    if(typeof input!=='string'||!input||input.length>15||!/^(?=[MDCLXVI]+$)M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/iu.test(input))throw Error('Canonical Roman numeral 1…3999 required');
    const s=input.toUpperCase(),values={M:1000,D:500,C:100,L:50,X:10,V:5,I:1};let n=0;for(let i=0;i<s.length;i++)n+=values[s[i]]<(values[s[i+1]]||0)?-values[s[i]]:values[s[i]];return n;
  }
  function bases(input) {
    try {
      if (typeof input !== 'string' || !/^[+-]?\d{1,256}$/u.test(input)) throw Error('Enter an exact decimal integer, at most 256 digits');
      const n = BigInt(input);
      return { dec: n.toString(), bin: n.toString(2), oct: n.toString(8), hex: n.toString(16).toUpperCase(), base64: btoa(n.toString()), ascii: n >= 0n && n <= 0x10ffffn && !(n >= 0xd800n && n <= 0xdfffn) ? String.fromCodePoint(Number(n)) : 'Not a Unicode scalar value' };
    } catch (error) { return Object.fromEntries(['dec', 'bin', 'oct', 'hex', 'base64', 'ascii'].map(key => [key, 'Input refused: ' + error.message])); }
  }
  function primeReport(input) {
    const s = String(input);
    if (!/^\d{1,11}$/u.test(s) || Number(s) < 2 || Number(s) > 10000000000) return { num: NaN, factors: [], primeStatus: false, error: 'Factorization refused: integer 2…10000000000 required' };
    const num = Number(s), factors = []; let n = num;
    for (let d = 2; d * d <= n; d += d === 2 ? 1 : 2) while (n % d === 0) { factors.push(d); n /= d; }
    if (n > 1) factors.push(n);
    return { num, factors, primeStatus: factors.length === 1, error: '' };
  }
  const display = fn => { try { return fn(); } catch (error) { return 'Input refused: ' + error.message; } };
  const safePosition = fn => { try { return fn(); } catch { return { lat: NaN, lon: NaN }; } };
  const coordinateDisplay = (lat, lon, seconds = false) => { try { return format(lat, lon, seconds); } catch { return { latStr: 'Invalid coordinates', lonStr: '' }; } };
  async function sha256(input) {
    text(input); if (!globalThis.crypto?.subtle) throw Error('Real SHA-256 requires Web Crypto; no fake fallback');
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
  }
  async function copyText(value, toast, success = 'Copied') {
    try { if (!globalThis.navigator?.clipboard) throw Error('Clipboard unavailable'); await navigator.clipboard.writeText(String(value)); toast(success); }
    catch { toast('Clipboard refused; select and copy the visible text manually.'); }
  }
  function randomText(alphabet, length) {
    const chars = [...new Set(alphabet)];
    if (!chars.length || chars.length > 256 || !Number.isInteger(length) || length < 1 || length > 128 || !globalThis.crypto?.getRandomValues) throw Error('Charset 1…256, length 1…128 and secure randomness required');
    let result = ''; const bytes = new Uint32Array(128), ceiling = Math.floor(4294967296 / chars.length) * chars.length;
    while ([...result].length < length) { crypto.getRandomValues(bytes); for (const byte of bytes) if (byte < ceiling) { result += chars[byte % chars.length]; if ([...result].length === length) break; } }
    return result;
  }
  async function mine({ pattern, match, mode, alphabet, length, sensitive, alive, onProgress, onMatch, md5, maxAttempts = 100000, maxMs = 5000, now = () => performance.now(), yieldTask = () => new Promise(resolve => setTimeout(resolve, 0)) }) {
    if (typeof pattern !== 'string' || !pattern.trim() || pattern.length > 128 || !['prefix', 'suffix', 'contains'].includes(match) || !['raw', 'md5', 'sha256'].includes(mode) || !Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 100000 || !Number.isFinite(maxMs) || maxMs < 1 || maxMs > 5000) throw Error('Invalid mining parameters or budget');
    if (mode !== 'raw' && (!/^[a-f0-9]+$/iu.test(pattern) || pattern.length > (mode === 'md5' ? 32 : 64))) throw Error('A fitting hexadecimal hash pattern is required');
    if (mode === 'raw' && ([...pattern].length > length || [...pattern].some(char => ![...alphabet].some(a => sensitive ? a === char : a.toLowerCase() === char.toLowerCase())))) throw Error('Pattern cannot occur in selected raw charset/length');
    let attempts = 0; const start = now();
    const report = () => ({ attempts, time: Math.max(0, now() - start) });
    while (alive() && attempts < maxAttempts && now() - start < maxMs) {
      const input = randomText(alphabet, length); attempts++;
      const output = mode === 'raw' ? input : mode === 'sha256' ? await sha256(input) : md5(input);
      if (!alive()) return { ...report(), reason: 'cancelled' };
      const a = sensitive ? output : output.toLowerCase(), b = sensitive ? pattern : pattern.toLowerCase();
      if (match === 'prefix' ? a.startsWith(b) : match === 'suffix' ? a.endsWith(b) : a.includes(b)) { onProgress(report()); onMatch({ input, output, ...report() }); return { ...report(), reason: 'found' }; }
      if (attempts % 128 === 0) { onProgress(report()); await yieldTask(); }
    }
    if (alive()) onProgress(report());
    return { ...report(), reason: alive() ? 'budget' : 'cancelled' };
  }
  return { caesar, affine, playfair, format, distance, project, midpoint, utm, expression, formula, notes, toRoman, fromRoman, bases, primeReport, display, safePosition, coordinateDisplay, sha256, copyText, randomText, mine,
    utf8Binary: value => Array.from(new TextEncoder().encode(text(value)), byte => String.fromCharCode(byte)).join(''),
    decimal: value => typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/u.test(value.trim()) ? Number(value) : NaN,
    validPosition: (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180,
  };
}
