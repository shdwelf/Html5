/** Data-only project reader/compiler. Never evaluate a project, package script,
 * plugin, config or generated module here. The browser calls this in a disposable
 * worker with an independent hard deadline. Dependencies are supplied explicitly. */
export function createQuineCore({ Babel, html, postcss, valueParser, now = () => performance.now() } = {}) {
  const MiB = 1024 * 1024;
  const limits = Object.freeze({ inputBytes: 16 * MiB, expandedBytes: 32 * MiB, fileBytes: 4 * MiB,
    textBytes: MiB, codeBytes: 2 * MiB, cssBytes: 2 * MiB, payloadBytes: 12 * MiB,
    entries: 256, inputs: 256, projects: 8, modules: 128, nodes: 100000,
    ratio: 200, pathBytes: 240, depth: 24, jobMs: 8000, previewMs: 15000 });
  const utf8 = new TextDecoder('utf-8', { fatal: true }), enc = new TextEncoder();
  const fail = message => { throw Error(message); };
  const byteLength = value => enc.encode(value).length;
  function checkpoint(options = {}) {
    if (options.signal?.aborted) fail('Canceled');
    if (options.deadline !== undefined && now() >= options.deadline) fail('Project operation exceeded its time bound');
  }
  function boundedText(bytes, label = 'Source') {
    if (!(bytes instanceof Uint8Array) || bytes.length > limits.textBytes) fail(label + ' exceeds the 1 MiB UTF-8 source bound');
    let text; try { text = utf8.decode(bytes); } catch { fail(label + ' is not valid UTF-8'); }
    if (text.includes('\0')) fail(label + ' contains NUL bytes');
    return text;
  }
  function pathName(name, { directory = false } = {}) {
    if (typeof name !== 'string' || !name || byteLength(name) > limits.pathBytes || name !== name.normalize('NFC') || !name.isWellFormed() ||
      /[\\:%?#\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(name) || name.startsWith('/')) fail('Unsafe or unsupported project path');
    const parts = (directory && name.endsWith('/') ? name.slice(0, -1) : name).split('/');
    if (parts.length > limits.depth || parts.some(p => !p || p === '.' || p === '..' || /[. ]$/u.test(p) || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(p))) fail('Unsafe project path segment');
    return parts.join('/') + (directory ? '/' : '');
  }
  function checkPaths(rows) {
    const seen = new Map();
    for (const row of rows) {
      const name = pathName(row.name, { directory: !!row.directory }), key = name.replace(/\/$/u, '').toLowerCase();
      if (seen.has(key)) fail('Duplicate or case-ambiguous project path: ' + name);
      seen.set(key, !!row.directory);
    }
    for (const key of seen.keys()) {
      const parts = key.split('/'); parts.pop();
      while (parts.length) { const p = parts.join('/'); if (seen.has(p) && !seen.get(p)) fail('A project file is also a parent directory'); parts.pop(); }
    }
  }
  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) { crc ^= bytes[i]; for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
    return (crc ^ 0xffffffff) >>> 0;
  }
  function extraFields(data, start, length) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength), end = start + length;
    for (let p = start; p < end;) {
      if (p + 4 > end) fail('Truncated ZIP extra field');
      const id = view.getUint16(p, true), n = view.getUint16(p + 2, true); p += 4;
      if (p + n > end) fail('Truncated ZIP extra data');
      if ([0x0001, 0x000d, 0x5855, 0x756e, 0x7075, 0x6375].includes(id)) fail('ZIP64, link/Unix or alternate-name ZIP metadata is not supported');
      p += n;
    }
  }
  async function inflateRaw(compressed, size, options) {
    if (typeof DecompressionStream !== 'function') fail('This browser needs native raw-DEFLATE DecompressionStream support');
    const reader = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const output = new Uint8Array(size); let position = 0;
    try {
      for (;;) {
        checkpoint(options); const { done, value } = await reader.read(); checkpoint(options);
        if (done) break;
        if (position + value.length > size) fail('ZIP inflated beyond its declared size');
        output.set(value, position); position += value.length;
      }
      if (position !== size) fail('ZIP inflated size mismatch');
      return output;
    } catch (error) { await reader.cancel().catch(() => {}); throw error; }
    finally { reader.releaseLock(); }
  }
  async function parseZip(input, options = {}) {
    const data = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (data.length < 22 || data.length > limits.inputBytes) fail('ZIP input must be 22 bytes to 16 MiB');
    const v = new DataView(data.buffer, data.byteOffset, data.byteLength), u16 = n => v.getUint16(n, true), u32 = n => v.getUint32(n, true);
    let end = -1;
    for (let p = data.length - 22; p >= Math.max(0, data.length - 65557); p--) {
      if (u32(p) === 0x06054b50 && p + 22 + u16(p + 20) === data.length) { end = p; break; }
    }
    if (end < 0) fail('No complete classic ZIP end record');
    if (u16(end + 4) || u16(end + 6) || u16(end + 8) !== u16(end + 10)) fail('Multi-disk ZIP is not supported');
    const count = u16(end + 10), centralSize = u32(end + 12), centralOffset = u32(end + 16);
    if (!count || count > limits.entries || centralOffset + centralSize !== end || centralOffset < 30 || count === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) fail('ZIP entry/directory bound or ZIP64 refusal');
    const rows = []; let p = centralOffset, total = 0;
    for (let i = 0; i < count; i++) {
      checkpoint(options);
      if (p + 46 > end || u32(p) !== 0x02014b50) fail('Truncated or invalid ZIP central record');
      const version = u16(p + 6), flags = u16(p + 8), method = u16(p + 10), crc = u32(p + 16), compressedSize = u32(p + 20), size = u32(p + 24);
      const nl = u16(p + 28), el = u16(p + 30), cl = u16(p + 32), local = u32(p + 42), attrs = u32(p + 38), host = data[p + 5];
      if (!nl || p + 46 + nl + el + cl > end || u16(p + 34) || [size, compressedSize, local].includes(0xffffffff)) fail('ZIP member metadata bound');
      if (version > 20 || (flags & ~0x080e) || (method !== 0 && method !== 8) || (method === 0 && (flags & 6))) fail('Encrypted or unsupported ZIP flags/method');
      const nameBytes = data.subarray(p + 46, p + 46 + nl);
      if (!(flags & 0x800) && nameBytes.some(b => b > 127)) fail('ZIP legacy non-ASCII names are not supported; use UTF-8');
      let name; try { name = utf8.decode(nameBytes); } catch { fail('ZIP path is not UTF-8'); }
      const directory = name.endsWith('/'), type = (attrs >>> 16) & 0xf000;
      pathName(name, { directory });
      if (![0, 0x8000, 0x4000].includes(type) || (type === 0x4000 && !directory) || (type === 0x8000 && directory) || ((attrs & 0x10) && !directory)) fail('ZIP links, devices or conflicting member types are refused');
      if (size > limits.fileBytes || (total += size) > limits.expandedBytes || size > Math.max(1, compressedSize) * limits.ratio || (directory && (size || compressedSize || crc)) || (method === 0 && compressedSize !== size)) fail('ZIP expansion, per-file, ratio or directory-size bound');
      extraFields(data, p + 46 + nl, el);
      rows.push({ name, directory, version, flags, method, crc, compressedSize, size, local, nameBytes }); p += 46 + nl + el + cl;
    }
    if (p !== end) fail('ZIP central directory length mismatch');
    checkPaths(rows);
    const sorted = [...rows].sort((a, b) => a.local - b.local); let edge = 0;
    for (const row of sorted) {
      checkpoint(options); const lp = row.local;
      if (lp !== edge || lp + 30 > centralOffset || u32(lp) !== 0x04034b50) fail('ZIP local overlap, gap, preamble or signature mismatch');
      const nl = u16(lp + 26), el = u16(lp + 28), start = lp + 30 + nl + el;
      if (u16(lp + 4) !== row.version || u16(lp + 6) !== row.flags || u16(lp + 8) !== row.method || nl !== row.nameBytes.length || start > centralOffset || start + row.compressedSize > centralOffset || !row.nameBytes.every((b, i) => data[lp + 30 + i] === b)) fail('ZIP central/local metadata mismatch');
      extraFields(data, lp + 30 + nl, el);
      const localValues = [u32(lp + 14), u32(lp + 18), u32(lp + 22)], expected = [row.crc, row.compressedSize, row.size];
      if (localValues.some((value, i) => value !== expected[i] && (!(row.flags & 8) || value !== 0))) fail('ZIP central/local CRC or sizes differ');
      edge = start + row.compressedSize;
      if (row.flags & 8) {
        if (edge + 12 > centralOffset) fail('Truncated ZIP data descriptor');
        if (u32(edge) === 0x08074b50) edge += 4;
        if (edge + 12 > centralOffset || expected.some((n, i) => u32(edge + 4 * i) !== n)) fail('ZIP data descriptor mismatch');
        edge += 12;
      }
      row.start = start;
    }
    if (edge !== centralOffset) fail('ZIP unreferenced local data or directory mismatch');
    const files = [];
    for (const row of rows) {
      checkpoint(options); if (row.directory) continue;
      const compressed = data.subarray(row.start, row.start + row.compressedSize);
      const bytes = row.method === 0 ? compressed.slice() : await inflateRaw(compressed, row.size, options);
      checkpoint(options); if (crc32(bytes) !== row.crc) fail('ZIP CRC-32 mismatch: ' + row.name);
      files.push({ name: row.name, bytes });
    }
    return { files, entryCount: rows.length, expandedBytes: total };
  }
  function validateProject(project) {
    if (!project || typeof project.name !== 'string' || byteLength(project.name) > limits.pathBytes || !Array.isArray(project.files) || !project.files.length || project.files.length > limits.entries) fail('Invalid/empty project or entry bound');
    checkPaths(project.files); let total = 0;
    for (const f of project.files) if (f.directory || !(f.bytes instanceof Uint8Array) || f.bytes.length > limits.fileBytes || (total += f.bytes.length) > limits.expandedBytes) fail('Project file/expansion bound');
    return project;
  }
  async function loadInputs(inputs, options = {}) {
    if (!Array.isArray(inputs) || !inputs.length || inputs.length > limits.inputs) fail('Choose 1–256 local files');
    let inputTotal = 0, expanded = 0, entries = 0; const projects = [], loose = [];
    for (const input of inputs) {
      checkpoint(options);
      if (typeof input.name !== 'string' || byteLength(input.name) > limits.pathBytes || !(input.bytes instanceof Uint8Array) || (inputTotal += input.bytes.length) > limits.inputBytes) fail('Combined input exceeds 16 MiB or has invalid metadata');
      if (/\.zip$/iu.test(input.name)) {
        const parsed = await parseZip(input.bytes, options);
        projects.push({ name: input.name, ...parsed }); expanded += parsed.expandedBytes; entries += parsed.entryCount;
      } else {
        pathName(input.name); if (input.bytes.length > limits.fileBytes) fail('Loose file exceeds 4 MiB');
        loose.push({ name: input.name, bytes: input.bytes }); expanded += input.bytes.length; entries++;
      }
      if (expanded > limits.expandedBytes || entries > limits.entries || projects.length + (loose.length ? 1 : 0) > limits.projects) fail('Combined project/entry/expansion bound');
    }
    if (loose.length) projects.push({ name: '(loose files)', files: loose, entryCount: loose.length, expandedBytes: loose.reduce((n, f) => n + f.bytes.length, 0) });
    for (const p of projects) validateProject(p);
    return projects;
  }
  const ext = path => path.split('.').at(-1).toLowerCase();
  const dirname = path => path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';
  function roots(project) {
    const packages = project.files.filter(f => /(?:^|\/)package\.json$/u.test(f.name)).map(f => dirname(f.name));
    if (packages.length) return packages.sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
    const prefix = project.files[0].name.split('/')[0] + '/';
    return [project.files.every(f => f.name.startsWith(prefix)) ? prefix : ''];
  }
  function rootPath(root) { if (root !== '') { if (!root.endsWith('/')) fail('Invalid project root'); pathName(root, { directory: true }); } return root; }
  function resolvePath(from, reference, root = '') {
    rootPath(root);
    if (typeof reference !== 'string' || !reference || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/iu.test(reference) || /[\\\u0000-\u001f\u007f]/u.test(reference)) fail('External or unsafe project reference: ' + String(reference).slice(0, 120));
    let raw; try { raw = decodeURIComponent(reference.split(/[?#]/u)[0]); } catch { fail('Invalid URL encoding in project reference'); }
    if (!raw || /[\\:%?#\u0000-\u001f\u007f]/u.test(raw)) fail('Unsupported project reference');
    const parts = (raw.startsWith('/') ? root : dirname(from)).split('/').filter(Boolean), floor = root.split('/').filter(Boolean).length;
    if (!from.startsWith(root)) fail('Reference begins outside the selected project root');
    for (const p of raw.split('/')) {
      if (!p || p === '.') continue;
      if (p === '..') { if (parts.length <= floor) fail('Reference traverses outside the project root'); parts.pop(); } else parts.push(p);
    }
    const result = pathName(parts.join('/')); if (!result.startsWith(root)) fail('Reference escapes project root'); return result;
  }
  function mime(path) {
    return ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', ico: 'image/x-icon', bmp: 'image/bmp', avif: 'image/avif', css: 'text/css', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', mp3: 'audio/mpeg', mp4: 'video/mp4', ogg: 'audio/ogg', wav: 'audio/wav' })[ext(path)] || 'application/octet-stream';
  }
  function dataUrl(bytes, type) {
    let binary = ''; for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return 'data:' + type + ';base64,' + btoa(binary);
  }
  function packageInfo(project, root) {
    const file = project.files.find(f => f.name === root + 'package.json'); if (!file) return {};
    let pkg; try { pkg = JSON.parse(boundedText(file.bytes, file.name)); } catch { fail('Invalid package.json JSON/UTF-8'); }
    if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) fail('package.json must be an object');
    return pkg;
  }
  function analyzeProject(project) {
    validateProject(project); const candidates = roots(project), root = candidates[0], pkg = packageInfo(project, root);
    const dependencies = { ...pkg.devDependencies, ...pkg.dependencies }, frameworks = [];
    for (const [name, title] of [['react', 'React'], ['vite', 'Vite'], ['tailwindcss', 'Tailwind'], ['@tailwindcss/vite', 'Tailwind'], ['next', 'Next.js'], ['vue', 'Vue'], ['svelte', 'Svelte'], ['lucide-react', 'Lucide']]) if (Object.hasOwn(dependencies, name) && !frameworks.includes(title)) frameworks.push(title);
    const sources = project.files.filter(f => /\.(?:m?js|jsx|tsx?|cjs)$/iu.test(f.name) && !/\.d\.ts$/iu.test(f.name) && !/(?:^|\/)(?:node_modules|\.git)\//u.test(f.name));
    const entries = [...sources].sort((a, b) => {
      const rank = name => /(?:^|\/)main\.[^/]+$/iu.test(name) ? 0 : /(?:^|\/)index\.[^/]+$/iu.test(name) ? 1 : /(?:^|\/)App\.[^/]+$/u.test(name) ? 2 : 3;
      return rank(a.name) - rank(b.name) || a.name.localeCompare(b.name);
    }).map(f => f.name);
    const folders = new Map(); for (const f of project.files) { const n = f.name.split('/')[0]; folders.set(n, (folders.get(n) || 0) + 1); }
    return { name: project.name, fileCount: project.files.length, expandedBytes: project.files.reduce((n, f) => n + f.bytes.length, 0), rootCandidates: candidates, root,
      title: typeof pkg.name === 'string' ? pkg.name.slice(0, 120) : 'Local project', frameworks, entries,
      htmlEntries: project.files.filter(f => /\.html?$/iu.test(f.name)).map(f => f.name),
      cssEntries: project.files.filter(f => /\.css$/iu.test(f.name)).map(f => f.name),
      imageCount: project.files.filter(f => mime(f.name).startsWith('image/')).length,
      folders: [...folders].sort((a, b) => b[1] - a[1]).slice(0, 12) };
  }
  function htmlTree(text, options) {
    if (!html || byteLength(text) > limits.textBytes) fail('HTML exceeds the 1 MiB bound or the local HTML parser is missing');
    const tree = html.parse(text); walkHtml(tree, () => {}, options); return tree;
  }
  function walkHtml(tree, visit, options = {}) {
    const stack = [tree]; let count = 0;
    while (stack.length) {
      const node = stack.pop(); if (++count > limits.nodes) fail('HTML node bound'); if (count % 512 === 0) checkpoint(options);
      if (node.attrs?.length > 256) fail('HTML attribute bound'); visit(node);
      if (node.content) stack.push(node.content);
      if (node.childNodes) for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]);
    }
  }
  const getAttr = (node, name) => node.attrs?.find(a => a.name === name)?.value;
  const setAttr = (node, name, value) => { node.attrs ||= []; const a = node.attrs.find(a => a.name === name); if (a) a.value = value; else node.attrs.push({ name, value }); };
  function removeNode(node) { const list = node.parentNode?.childNodes; if (list) { const i = list.indexOf(node); if (i >= 0) list.splice(i, 1); } }
  function auditHtml(text, options = {}) {
    const tree = htmlTree(text, options), refs = [], flags = [], warnings = [], suggestions = [];
    let charset = false, viewport = false, title = false, moduleScripts = 0, handlers = 0, activeFrames = 0, refresh = 0;
    walkHtml(tree, n => {
      if (n.tagName === 'meta') { if (getAttr(n, 'charset')) charset = true; if (getAttr(n, 'name')?.toLowerCase() === 'viewport') viewport = true; if (getAttr(n, 'http-equiv')?.toLowerCase() === 'refresh') refresh++; }
      if (n.tagName === 'title' && n.childNodes?.some(c => c.value?.trim())) title = true;
      if (n.tagName === 'script' && getAttr(n, 'type')?.toLowerCase() === 'module') moduleScripts++;
      if (['iframe', 'frame', 'object', 'embed', 'base'].includes(n.tagName)) activeFrames++;
      for (const a of n.attrs || []) { if (/^on/iu.test(a.name)) handlers++; if (['href', 'src', 'srcset', 'poster', 'action', 'data', 'xlink:href'].includes(a.name)) refs.push(a.value); }
    }, options);
    const external = refs.filter(r => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/iu.test(r) && !/^data:/iu.test(r)), absolute = refs.filter(r => /^\/(?!\/)/u.test(r)); let score = 100;
    if (!tree.childNodes.some(n => n.nodeName === '#documentType' && n.name === 'html')) { score -= 15; warnings.push('Missing HTML5 doctype'); suggestions.push('Add <!DOCTYPE html>.'); } else flags.push('HTML5 doctype');
    for (const [ok, cost, label] of [[charset, 8, 'charset'], [viewport, 8, 'viewport'], [title, 6, 'title']]) if (ok) flags.push(label); else { score -= cost; warnings.push('Missing ' + label); }
    if (external.length) { score -= Math.min(25, external.length * 5); warnings.push(external.length + ' external reference(s); offline fetches are never performed'); }
    if (absolute.length) { score -= Math.min(15, absolute.length * 3); warnings.push(absolute.length + ' root-relative reference(s)'); }
    if (moduleScripts) { score -= 6; warnings.push(moduleScripts + ' module script(s); use the module compiler'); }
    if (handlers) warnings.push(handlers + ' inline handler(s); offline export rewrites them into listeners (not full HTML event-scope emulation)');
    if (activeFrames || refresh) warnings.push('Frames/objects/base/refresh will be suppressed in the isolated export');
    warnings.push('Static compatibility heuristic, NOT a security audit, full JS/CSS analysis or proof of offline behavior.');
    return { score: Math.max(0, score), flags, warnings, suggestions, external, absolute, moduleScripts, handlers, activeFrames, refresh };
  }
  function context(project, options) {
    validateProject(project); const root = rootPath(options.root ?? roots(project)[0]), files = new Map(project.files.map(f => [f.name, f]));
    let assets = 0, codeBytes = 0, cssBytes = 0, cssOutputBytes = 0, assetBytes = 0; const cssSeen = new Set(), css = [], warnings = [], assetCache = new Map();
    const source = name => { const f = files.get(name); if (!f || !name.startsWith(root)) fail('Missing project source: ' + name); return boundedText(f.bytes, name); };
    function asset(from, ref) {
      if (ref.startsWith('#')) return ref;
      if (/^data:/iu.test(ref)) { if (!/^data:(?:image\/(?:png|jpeg|gif|webp|bmp|svg\+xml|avif|x-icon)|font\/(?:woff2?|ttf|otf)|audio\/(?:mpeg|ogg|wav)|video\/mp4);base64,[a-z0-9+/=]+(?:#[\w-]+)?$/iu.test(ref) || byteLength(ref) > limits.fileBytes * 1.4) fail('Unsupported or oversized data asset'); return ref; }
      if (options.inlineAssets === false) fail('Asset inlining is disabled, but the project needs: ' + ref);
      const name = resolvePath(from, ref, root), f = files.get(name), type = mime(name);
      if (!f || type === 'application/octet-stream') fail('Missing or unsupported offline asset: ' + name);
      const encodedSize = 4 * Math.ceil(f.bytes.length / 3) + type.length + 32;
      if ((assetBytes += encodedSize) > limits.payloadBytes) fail('Repeated inlined asset output exceeds 12 MiB');
      if (!assetCache.has(name)) assetCache.set(name, dataUrl(f.bytes, type));
      assets++; return assetCache.get(name) + (ref.includes('#') ? '#' + ref.split('#')[1].replace(/[^\w-]/gu, '') : '');
    }
    function cssUnescape(value) { return value.replace(/\\([0-9a-f]{1,6})\s?|\\([^\r\n])/giu, (_, h, c) => h ? String.fromCodePoint(Math.min(parseInt(h, 16) || 0xfffd, 0x10ffff)) : c); }
    function cssValue(from, value) {
      const ast = valueParser(value); let count = 0;
      ast.walk(n => {
        if (++count > limits.nodes) fail('CSS value node bound');
        if (n.type === 'function' && ['image-set', '-webkit-image-set'].includes(cssUnescape(n.value).toLowerCase())) fail('CSS image-set is not supported by the offline inliner; use url()');
        if (n.type === 'function' && cssUnescape(n.value).toLowerCase() === 'url') {
          const children = n.nodes.filter(c => c.type !== 'space' && c.type !== 'comment');
          if (children.length !== 1 || !['string', 'word'].includes(children[0].type)) fail('Ambiguous CSS URL');
          n.value = 'url'; n.nodes = [{ type: 'string', quote: '"', value: asset(from, cssUnescape(children[0].value)) }];
        }
      }); return ast.toString();
    }
    function cssText(from, text, chain = []) {
      checkpoint(options); if (!postcss || !valueParser) fail('Local CSS parsers are missing');
      if (chain.length > 16 || chain.includes(from)) fail('CSS import cycle/depth bound');
      cssBytes += byteLength(text); if (cssBytes > limits.cssBytes) fail('CSS input exceeds 2 MiB');
      const ast = postcss.parse(text, { from: undefined, map: false }); let count = 0;
      ast.walk(n => {
        if (++count > limits.nodes) fail('CSS node bound'); checkpoint(options);
        if (n.type === 'atrule') {
          const name = cssUnescape(n.name).toLowerCase();
          if (['plugin', 'config', 'source', 'reference'].includes(name)) fail('Tailwind plugin/config/source/reference directives are not executed');
          if (name === 'tailwind') {
            if (!options.tailwind || !['base', 'components', 'utilities'].includes(n.params.trim())) fail('Unsupported Tailwind directive'); n.remove(); return;
          }
          if (name === 'import') {
            const values = valueParser(n.params).nodes.filter(n => n.type !== 'space' && n.type !== 'comment');
            if (values.length !== 1 || !['word', 'string'].includes(values[0].type)) fail('CSS @import only supports one local quoted path (no conditions/plugins)');
            const ref = cssUnescape(values[0].value);
            if (ref === 'tailwindcss') { if (!options.tailwind) fail('Enable local Tailwind for this stylesheet'); n.remove(); return; }
            const target = resolvePath(from, ref, root);
            if (!/\.css$/iu.test(target)) fail('CSS import is not a stylesheet');
            n.replaceWith(postcss.parse(cssText(target, source(target), [...chain, from]), { from: undefined })); return;
          }
          // URLs in arbitrary at-rule parameters would escape declaration-only rewriting.
          if (/url\s*\(/iu.test(cssUnescape(n.params || ''))) n.params = cssValue(from, n.params);
        }
        if (n.type === 'decl') n.value = cssValue(from, n.value);
      });
      const result = ast.toString(); if (byteLength(result) > limits.cssBytes) fail('Inlined CSS exceeds 2 MiB'); return result;
    }
    function pushCss(text) {
      if (css.length >= 256) fail('Stylesheet count exceeds 256');
      if ((cssOutputBytes += byteLength(text)) > limits.cssBytes) fail('Combined inlined CSS exceeds 2 MiB');
      css.push(text);
    }
    function addCss(name) {
      if (cssSeen.has(name)) return;
      if (/\.module\.css$/iu.test(name)) fail('CSS Modules need their actual build pipeline; they are not silently flattened');
      cssSeen.add(name); pushCss(cssText(name, source(name)));
    }
    return { project, root, files, source, asset, cssText, cssValue, pushCss, addCss, css, warnings,
      chargeCode(text) { codeBytes += byteLength(text); if (codeBytes > limits.codeBytes) fail('Reachable script input exceeds 2 MiB'); },
      stats: () => ({ assetsInlined: assets, sourceBytes: codeBytes, cssInputBytes: cssBytes }) };
  }
  function prepareDocument(ctx, name, { compiling = false, entry = '' } = {}, options = {}) {
    const text = name ? ctx.source(name) : '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local project</title></head><body><div id="root"></div></body></html>';
    const tree = htmlTree(text, options), scripts = [], handlers = []; let handlerIndex = 0, moduleCount = 0;
    const nodes = []; walkHtml(tree, n => nodes.push(n), options);
    for (const n of nodes) {
      checkpoint(options); if (!n.tagName) continue;
      if (['iframe', 'frame', 'frameset', 'object', 'embed', 'base'].includes(n.tagName) || (n.tagName === 'meta' && getAttr(n, 'http-equiv'))) { ctx.warnings.push('Suppressed ' + n.tagName + ' active/navigation metadata'); removeNode(n); continue; }
      if (n.tagName === 'script') {
        const type = (getAttr(n, 'type') || '').trim().toLowerCase(), src = getAttr(n, 'src');
        if (type === 'module') {
          moduleCount++;
          if (!compiling || !src || resolvePath(name, src, ctx.root) !== entry || moduleCount > 1) fail('HTML modules require the compiler and one matching local selected entry');
          removeNode(n); continue;
        }
        if (['application/json', 'application/ld+json'].includes(type) && !src) continue;
        if (type && !['text/javascript', 'application/javascript'].includes(type)) fail('Unsupported HTML script type: ' + type);
        if (getAttr(n, 'async') !== undefined) fail('Async classic script timing is not emulated by the offline inliner');
        const code = src ? ctx.source(resolvePath(name, src, ctx.root)) : (n.childNodes || []).map(c => c.value || '').join('');
        ctx.chargeCode(code); if (scripts.length >= 256) fail('Classic HTML script count exceeds 256'); scripts.push(code); removeNode(n); continue;
      }
      if (n.tagName === 'style') { ctx.pushCss(ctx.cssText(name || ctx.root + 'index.html', (n.childNodes || []).map(c => c.value || '').join(''))); removeNode(n); continue; }
      if (n.tagName === 'link') {
        if ((getAttr(n, 'rel') || '').toLowerCase() === 'stylesheet') { const ref = getAttr(n, 'href'); if (!ref) fail('Stylesheet has no href'); ctx.addCss(resolvePath(name, ref, ctx.root)); }
        else ctx.warnings.push('Suppressed link resource (icons/preload/manifest are not portable app dependencies)');
        removeNode(n); continue;
      }
      n.attrs = (n.attrs || []).filter(a => !a.name.startsWith('data-quine-event-'));
      for (const a of [...n.attrs]) {
        if (/^on/iu.test(a.name)) {
          if (!/^on[a-z]+$/u.test(a.name)) fail('Unsupported inline event handler name');
          const id = String(handlerIndex++); if (handlerIndex > 256) fail('Inline handler count bound');
          handlers.push({ id, event: a.name.slice(2), code: a.value }); setAttr(n, 'data-quine-event-' + id, '');
          n.attrs.splice(n.attrs.indexOf(a), 1); continue;
        }
        if (['srcdoc', 'srcset', 'imagesrcset'].includes(a.name)) fail('srcdoc/srcset require an explicit single-asset rewrite before offline export');
        if (a.name === 'style') a.value = ctx.cssValue(name, a.value);
        if (['action', 'formaction', 'target', 'ping', 'download', 'integrity', 'nonce', 'crossorigin'].includes(a.name)) { n.attrs.splice(n.attrs.indexOf(a), 1); continue; }
        if (['href', 'src', 'poster', 'data'].includes(a.name)) {
          if ((n.tagName === 'a' || n.tagName === 'area') && a.name === 'href') { if (!a.value.startsWith('#')) { n.attrs.splice(n.attrs.indexOf(a), 1); ctx.warnings.push('Suppressed non-fragment navigation link'); } }
          else a.value = ctx.asset(name, a.value);
        }
      }
    }
    for (const item of handlers) {
      const code = `document.querySelector('[data-quine-event-${item.id}]')?.addEventListener(${JSON.stringify(item.event)},function(event){const result=(function(event){\n${item.code}\n}).call(this,event);if(result===false){event.preventDefault();event.stopPropagation();}});`;
      ctx.chargeCode(code); scripts.push(code);
    }
    if (handlers.length) ctx.warnings.push('Inline event attributes rewritten to listeners; HTML named-property scope and exact parser-time script ordering are not emulated');
    return { document: html.serialize(tree), scripts };
  }
  function transform(code, filename, { transpile = true } = {}, options = {}) {
    if (!Babel) fail('The pinned local Babel compiler is missing');
    checkpoint(options);
    const isTS = /\.[cm]?tsx?$/iu.test(filename), jsx = /\.[jt]sx$/iu.test(filename);
    if (!transpile && (isTS || jsx)) fail('Enable JSX/TypeScript transpilation for ' + filename);
    const guard = api => ({ visitor: {
      MetaProperty(path) { if (path.node.meta.name === 'import') throw path.buildCodeFrameError('import.meta / Vite env requires a real reviewed Vite build'); },
      AwaitExpression(path) { if (!path.getFunctionParent()) throw path.buildCodeFrameError('Top-level await is not supported by this CommonJS-lowered bundle'); },
      ForOfStatement(path) { if (path.node.await && !path.getFunctionParent()) throw path.buildCodeFrameError('Top-level for-await requires a real ESM build'); },
      CallExpression(path) {
        if (path.node.callee.type === 'Import') {
          const [arg] = path.node.arguments; if (path.node.arguments.length !== 1 || arg?.type !== 'StringLiteral') throw path.buildCodeFrameError('Dynamic import requires one static local/pinned module string');
          const t = api.types;
          path.replaceWith(t.callExpression(t.memberExpression(t.callExpression(t.memberExpression(t.identifier('Promise'), t.identifier('resolve')), []), t.identifier('then')), [t.arrowFunctionExpression([], t.callExpression(t.identifier('require'), [arg]))]));
        }
      },
      Program(path) { for (const n of ['require', 'module', 'exports']) if (path.scope.hasOwnBinding(n)) throw path.buildCodeFrameError('Reserved bundle binding: ' + n); }
    } });
    const presets = [];
    if (isTS) presets.push(['typescript', { allExtensions: true, isTSX: jsx, allowDeclareFields: true }]);
    if (transpile) presets.push(['react', { runtime: 'automatic', development: false }]);
    const output = Babel.transform(code, { filename, babelrc: false, configFile: false, sourceType: 'module', ast: true, code: true, sourceMaps: false,
      presets, plugins: [guard, 'transform-modules-commonjs'], comments: true, compact: false });
    const dependencies = new Set(), stack = [output.ast]; let count = 0;
    while (stack.length) {
      const n = stack.pop(); if (!n || typeof n !== 'object') continue;
      if (++count > limits.nodes) fail('Script AST node bound'); if (count % 512 === 0) checkpoint(options);
      if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 'require') {
        if (n.arguments.length !== 1 || n.arguments[0].type !== 'StringLiteral') fail('require() needs a static local/pinned module string');
        dependencies.add(n.arguments[0].value);
      }
      if (n.type === 'MemberExpression' && n.object.type === 'Identifier' && n.object.name === 'require') fail('require.resolve/context are not browser module features');
      for (const [key, value] of Object.entries(n)) if (!['loc', 'start', 'end', 'leadingComments', 'trailingComments', 'innerComments', 'extra', 'tokens'].includes(key)) { if (Array.isArray(value)) for (const c of value) stack.push(c); else if (value && typeof value === 'object') stack.push(value); }
    }
    checkpoint(options); return { code: output.code, dependencies: [...dependencies] };
  }
  function validateRuntimeDependencies(ctx) {
    const pkg = packageInfo(ctx.project, ctx.root), deps = { ...pkg.devDependencies, ...pkg.dependencies };
    const compatible = value => {
      if (typeof value !== 'string') return false;
      if (['19', '19.x', '19.*', '19.2', '19.2.x', '19.2.*', '19.2.6'].includes(value)) return true;
      const match = /^([~^])19\.(\d+)\.(\d+)$/u.exec(value); if (!match) return false;
      const minor = Number(match[2]), patch = Number(match[3]);
      return (minor < 2 || (minor === 2 && patch <= 6)) && (match[1] === '^' || minor === 2);
    };
    for (const name of ['react', 'react-dom']) if (Object.hasOwn(deps, name) && !compatible(deps[name])) fail('The localized runtime is React/ReactDOM 19.2.6; incompatible/unsupported declared range: ' + name);
    for (const name of ['next', 'vue', 'svelte']) if (Object.hasOwn(deps, name)) fail(name + ' needs its own reviewed build/runtime, not a React label');
  }
  function completePayload(ctx, result, extra, options) {
    const title = String(options.title || 'Local project').trim(); if (!title || title.length > 120 || /[\u0000-\u001f]/u.test(title)) fail('Title must be 1–120 printable characters');
    const payload = { schema: 'quine-isolated-project/1', title, document: result.document, scripts: result.scripts,
      css: ctx.css, tailwind: !!options.tailwind, lucide: !!options.lucide, warnings: [...new Set(ctx.warnings)], stats: { ...ctx.stats(), ...extra } };
    if (payload.scripts.length > 512 || payload.css.length > 256) fail('Combined script/stylesheet count exceeds 512/256');
    if (byteLength(JSON.stringify(payload)) > limits.payloadBytes) fail('Compiled/inlined payload exceeds 12 MiB');
    checkpoint(options); return payload;
  }
  function compileProject(project, options = {}) {
    checkpoint(options); const ctx = context(project, options); validateRuntimeDependencies(ctx);
    let entry = options.entry || analyzeProject(project).entries.find(n => n.startsWith(ctx.root));
    if (!entry || !ctx.files.has(entry) || !entry.startsWith(ctx.root) || !/\.(?:[jt]sx?|mjs)$/iu.test(entry)) fail('Select a local JS/JSX/TS/TSX entry');
    const originalEntry = entry;
    if (/(?:^|\/)App\.[jt]sx?$/u.test(entry)) {
      entry = ctx.root + '__quine_entry__.jsx'; if (ctx.files.has(entry)) fail('Reserved synthetic entry collision');
      const rel = './' + originalEntry.slice(ctx.root.length);
      ctx.files.set(entry, { name: entry, bytes: enc.encode(`import {createRoot} from 'react-dom/client';import App from ${JSON.stringify(rel)};createRoot(document.getElementById('root')).render(<App/>);`) });
      ctx.warnings.push('App-only entry explicitly wrapped in createRoot; this does not execute a Vite config');
    }
    let generatedBytes = 0;
    const modules = [], ids = new Map(), allowed = new Set(['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'clsx', 'tailwind-merge']);
    if (options.lucide) allowed.add('lucide-react');
    function resolveImport(from, specifier) {
      if (allowed.has(specifier)) return { library: specifier };
      if (specifier === 'lucide-react') fail('Enable the pinned local Lucide option for this import');
      if (!specifier.startsWith('.') && !specifier.startsWith('/') && !specifier.startsWith('@/')) fail('Unsupported offline package: ' + specifier + '. No npm scripts/plugins or CDN fallbacks are executed.');
      const ref = specifier.startsWith('@/') ? '/' + 'src/' + specifier.slice(2) : specifier;
      const query = ref.includes('?') ? ref.split('?')[1] : '';
      if (ref.includes('#') || (query && !['raw', 'url'].includes(query))) fail('Unsupported module query/fragment');
      const base = resolvePath(from, ref, ctx.root), candidates = [base, ...['.tsx', '.jsx', '.ts', '.js', '.mjs', '.json', '/index.tsx', '/index.jsx', '/index.ts', '/index.js', '/index.mjs'].map(s => base + s)];
      const matches = candidates.filter(n => ctx.files.has(n));
      if (!matches.length || (matches.length > 1 && matches[0] !== base)) fail('Missing or ambiguous local module: ' + specifier + ' from ' + from);
      return { path: matches[0], query };
    }
    function visit(name, query = '') {
      checkpoint(options); const key = name + (query ? '?' + query : ''); if (ids.has(key)) return ids.get(key);
      if (modules.length >= limits.modules) fail('Reachable module count exceeds 128');
      const id = modules.length, item = { name: key, deps: [], code: '' }; ids.set(key, id); modules.push(item);
      if (query === 'raw') { const text = ctx.source(name); ctx.chargeCode(text); item.code = 'module.exports=' + JSON.stringify(text) + ';'; }
      else if (query === 'url' || mime(name) !== 'application/octet-stream') item.code = 'module.exports=' + JSON.stringify(ctx.asset(name, './' + name.split('/').at(-1))) + ';';
      else if (/\.json$/iu.test(name)) { const text = ctx.source(name); ctx.chargeCode(text); let data; try { data = JSON.parse(text); } catch { fail('Invalid imported JSON: ' + name); } item.code = 'module.exports=JSON.parse(' + JSON.stringify(JSON.stringify(data)) + ');'; }
      else if (/\.css$/iu.test(name)) { ctx.addCss(name); item.code = 'module.exports={};'; }
      else if (/\.(?:[jt]sx?|mjs)$/iu.test(name) && !/(?:^|\/)(?:node_modules|\.git)\//u.test(name) && !/\.d\.ts$/iu.test(name)) {
        const text = ctx.source(name); ctx.chargeCode(text); const result = transform(text, name, options, options); item.code = result.code;
        for (const specifier of result.dependencies) { const resolved = resolveImport(name, specifier); item.deps.push([specifier, resolved.library ? ['library', resolved.library] : ['module', visit(resolved.path, resolved.query)]]); }
      } else fail('Unsupported source module: ' + name);
      if ((generatedBytes += byteLength(item.code)) > limits.codeBytes * 2) fail('Transformed module output exceeds 4 MiB'); return id;
    }
    const entryId = visit(entry), htmlEntry = options.htmlEntry || '';
    if (htmlEntry && (!ctx.files.has(htmlEntry) || !htmlEntry.startsWith(ctx.root))) fail('Invalid HTML shell selection');
    const doc = prepareDocument(ctx, htmlEntry, { compiling: true, entry: originalEntry }, options);
    for (const name of options.cssEntries || []) { if (!ctx.files.has(name) || !name.startsWith(ctx.root)) fail('Invalid CSS selection'); ctx.addCss(name); }
    const program = `(function(){'use strict';const factories=[${modules.map(m => 'function(require,module,exports){\n' + m.code + '\n}').join(',\n')}];const maps=${JSON.stringify(modules.map(m => m.deps))}.map(p=>new Map(p)),cache=new Map();function load(id){if(cache.has(id))return cache.get(id).exports;const module={exports:{}};cache.set(id,module);try{factories[id](name=>{const target=maps[id].get(name);if(!target)throw Error('Unmapped module: '+name);if(target[0]==='library'){if(!Object.hasOwn(QUINE_LIBRARIES,target[1]))throw Error('Unavailable library');return QUINE_LIBRARIES[target[1]];}return load(target[1]);},module,module.exports);return module.exports;}catch(error){cache.delete(id);throw error;}}load(${entryId});})();`;
    if (byteLength(program) > limits.codeBytes * 2) fail('Generated script exceeds 4 MiB'); doc.scripts.push(program);
    ctx.warnings.push('Browser Babel/CommonJS-lowered module bundle, not a full Vite build, TypeScript typecheck, server/SSR, Node runtime or arbitrary npm/plugin installer. Only reachable imports are bundled; CommonJS cycle semantics apply.');
    return completePayload(ctx, doc, { modules: modules.length, entry: originalEntry, modulePaths: modules.map(m => m.name) }, options);
  }
  function repairHtml(project, options = {}) {
    const ctx = context(project, options), entry = options.entry;
    if (!entry || !/\.html?$/iu.test(entry) || !ctx.files.has(entry) || !entry.startsWith(ctx.root)) fail('Select an HTML entry within the project root');
    const result = prepareDocument(ctx, entry, {}, options);
    // Parse only: never run these classic scripts in the compiler worker.
    for (const code of result.scripts) Babel.transform(code, { ast: false, code: false, sourceType: 'script', babelrc: false, configFile: false });
    ctx.warnings.push('Local assets inlined; active navigation/frames suppressed. Scripts run only after explicit consent in an opaque sandbox. Exact parser-time/defer/async/document.write behavior and universal fidelity are not guaranteed.');
    return completePayload(ctx, result, { modules: 0, entry }, options);
  }
  return Object.freeze({ limits, byteLength, boundedText, pathName, checkPaths, crc32, parseZip, loadInputs, validateProject, roots, resolvePath, mime, dataUrl, analyzeProject, auditHtml, compileProject, repairHtml });
}
