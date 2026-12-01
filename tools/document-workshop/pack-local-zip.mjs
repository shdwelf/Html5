import { createHash } from 'node:crypto';
import { closeSync, fstatSync, lstatSync, openSync, readSync, writeSync, constants } from 'node:fs';
import { Zip, ZipDeflate, ZipPassThrough } from '../../vendor/fflate/index.mjs';

/** Streaming, stable local ZIP writer. Callers own new-directory/entry policies.
 * Files are opened without following a final symlink; no shell/system unzip. */
export function packLocalZip(output, entries, { maxBytes = 100 * 1024 ** 2 } = {}) {
  if (!Array.isArray(entries) || !Number.isSafeInteger(maxBytes) || maxBytes < 22) throw Error('Invalid ZIP entries/output bound');
  const seen = new Map();
  for (const e of entries) {
    if (!e || typeof e.name !== 'string' || e.directory !== undefined && typeof e.directory !== 'boolean') throw Error('Unsafe ZIP name');
    const key = (e.directory === true ? e.name.slice(0, -1) : e.name).toLowerCase();
    if (/[\u0000-\u001f\\:]/u.test(e.name) || key.split('/').some(p => !p || p === '.' || p === '..') ||
        e.directory === true && !e.name.endsWith('/') || seen.has(key)) throw Error('Unsafe/duplicate ZIP name');
    seen.set(key, e.directory === true);
    if (e.directory === true) {
      if (Object.hasOwn(e, 'path') || Object.hasOwn(e, 'data')) throw Error('ZIP directory cannot carry a file source');
    } else if (Object.hasOwn(e, 'path') === Object.hasOwn(e, 'data')) throw Error('ZIP entry needs exactly one source');
  }
  for (const name of seen.keys()) {
    const parts = name.split('/');
    for (let i = 1; i < parts.length; i++) if (seen.get(parts.slice(0, i).join('/')) === false) throw Error('ZIP file/directory parent conflict');
  }
  const handle = openSync(output, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
  let count = 0, complete = false;
  const hash = createHash('sha256');
  const members = [];
  try {
    const zip = new Zip((error, data, final) => {
      if (error) throw error;
      count += data.length;
      if (count > maxBytes) throw Error('ZIP output bound exceeded at ' + count + ' bytes');
      let offset = 0;
      while (offset < data.length) {
        const wrote = writeSync(handle, data, offset, data.length - offset);
        if (!wrote) throw Error('ZIP output write made no progress');
        offset += wrote;
      }
      hash.update(data);
      if (final) complete = true;
    });
    for (const e of [...entries].sort((a,b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      const stream = e.store || e.directory ? new ZipPassThrough(e.name) : new ZipDeflate(e.name, { level: 6 });
      // fflate encodes local date fields; a fixed local date is TZ-independent.
      stream.mtime = new Date(2000, 0, 1, 0, 0, 0);
      stream.os = 3;
      stream.attrs = e.directory ? (0o040700 << 16) | 0x10 : 0o100600 << 16;
      zip.add(stream);
      const sourceHash = createHash('sha256');
      let length = 0;
      if (e.directory) {
        stream.push(new Uint8Array(), true);
      } else if (e.path) {
        const before = lstatSync(e.path);
        if (!before.isFile() || before.isSymbolicLink()) throw Error('Nonregular ZIP source');
        const input = openSync(e.path, constants.O_RDONLY | constants.O_NOFOLLOW);
        try {
          const stat = fstatSync(input);
          if (stat.dev !== before.dev || stat.ino !== before.ino || !stat.isFile()) throw Error('ZIP source changed');
          const buffer = Buffer.alloc(1024 ** 2);
          while (true) {
            const got = readSync(input, buffer, 0, buffer.length, null);
            if (!got) break;
            length += got;
            sourceHash.update(buffer.subarray(0, got));
            stream.push(buffer.subarray(0, got), false);
          }
          if (length !== stat.size || fstatSync(input).size !== stat.size) throw Error('ZIP source length changed');
          stream.push(new Uint8Array(), true);
        } finally { closeSync(input); }
      } else {
        const data = typeof e.data === 'string' ? new TextEncoder().encode(e.data) : e.data;
        if (!(data instanceof Uint8Array)) throw Error('ZIP source must be bytes/text');
        length = data.length;
        sourceHash.update(data);
        stream.push(data, true);
      }
      members.push({ name: e.name, directory: e.directory === true, bytes: length, sha256: sourceHash.digest('hex'), crc32: (stream.crc >>> 0).toString(16).padStart(8, '0') });
    }
    zip.end();
    if (!complete) throw Error('ZIP stream did not complete');
  } finally { closeSync(handle); }
  return { bytes: count, sha256: hash.digest('hex'), members };
}
