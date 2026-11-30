export { mount as mountBanano } from './banano-panel.mjs';

export const VFS_LIMITS = Object.freeze({ fileBytes: 1048576, totalBytes: 4194304, imageChars: 8388608, entries: 256, editorChars: 65536 });
const bytes = (value) => new TextEncoder().encode(value).length;
export function validateVfsName(value) {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() || /[/\\\u0000-\u001f\u007f]/u.test(value) || value === '.' || value === '..' || bytes(value) > 200) throw new Error('Use a filename without slashes, dot segments or control characters (200 UTF-8 bytes maximum).');
  return value;
}
export function validateVfsImage(text) {
  if (typeof text !== 'string' || text.length > VFS_LIMITS.imageChars) throw new Error('Filesystem images are limited to 8 MiB of JSON text.');
  const image = JSON.parse(text);
  if (image?.format !== 'haiku-vfs' || image.version !== 1 || !Array.isArray(image.entries) || image.entries.length > VFS_LIMITS.entries) throw new Error('Unsupported filesystem image/version or more than 256 entries.');
  const paths = new Set(); let total = 0;
  const entries = image.entries.map((entry) => {
    if (!entry || typeof entry.path !== 'string' || !entry.path.startsWith('/') || entry.path.length > 400 || /[\\\u0000-\u001f\u007f]/u.test(entry.path) || (entry.path !== '/' && entry.path.split('/').slice(1).some((part) => { try { validateVfsName(part); return false; } catch { return true; } })) || paths.has(entry.path)) throw new Error('Invalid, noncanonical or duplicate filesystem path.');
    paths.add(entry.path);
    if (!['file', 'dir'].includes(entry.type) || (entry.path === '/' && entry.type !== 'dir')) throw new Error('Invalid filesystem entry type.');
    const mtime = Number.isSafeInteger(entry.mtime) && entry.mtime >= 0 ? entry.mtime : 0;
    if (entry.type === 'dir') return { path: entry.path, type: 'dir', mime: 'inode/directory', mtime };
    if (typeof entry.mime !== 'string' || !/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/iu.test(entry.mime) || entry.mime.length > 120 || typeof entry.data !== 'string' || !['base64', 'utf8'].includes(entry.encoding)) throw new Error('Invalid file MIME type, encoding or content.');
    let size;
    if (entry.encoding === 'base64') {
      if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u.test(entry.data)) throw new Error('Invalid base64 file data.');
      size = entry.data.length / 4 * 3 - (entry.data.endsWith('==') ? 2 : entry.data.endsWith('=') ? 1 : 0);
    } else size = bytes(entry.data);
    total += size;
    if (size > VFS_LIMITS.fileBytes || total > VFS_LIMITS.totalBytes) throw new Error('Filesystem import limit: 1 MiB per file / 4 MiB total.');
    return { path: entry.path, type: 'file', mime: entry.mime.toLowerCase(), encoding: entry.encoding, data: entry.data, mtime };
  });
  for (const entry of entries) {
    let path = entry.path;
    while (path.lastIndexOf('/') > 0) {
      path = path.slice(0, path.lastIndexOf('/'));
      if (entries.some((candidate) => candidate.path === path && candidate.type === 'file')) throw new Error('A filesystem file cannot contain child entries.');
    }
  }
  return { format: 'haiku-vfs', version: 1, name: 'validated-import', entries };
}
/** Preflight the entire merge, including implicit parents, before the original importer writes anything. */
export function validateVfsMerge(image, current) {
  const paths = new Map(current.map((entry) => [entry.path, { type: entry.type, bytes: entry.bytes ?? 0 }]));
  for (const entry of image.entries) {
    const existing = paths.get(entry.path);
    if (existing && existing.type !== entry.type) throw new Error('Filesystem import would replace a file with a directory or a directory with a file.');
    let parent = entry.path;
    while (parent.lastIndexOf('/') > 0) {
      parent = parent.slice(0, parent.lastIndexOf('/'));
      if (paths.get(parent)?.type === 'file') throw new Error('Filesystem import parent is an existing file.');
      if (!paths.has(parent)) paths.set(parent, { type: 'dir', bytes: 0 });
    }
    if (!existing) paths.set(entry.path, { type: entry.type, bytes: entry.type === 'dir' ? 0 : entry.encoding === 'base64' ? entry.data.length / 4 * 3 - (entry.data.endsWith('==') ? 2 : entry.data.endsWith('=') ? 1 : 0) : bytes(entry.data) });
  }
  if (paths.size > VFS_LIMITS.entries || [...paths.values()].reduce((sum, entry) => sum + entry.bytes, 0) > VFS_LIMITS.totalBytes) throw new Error('Merged filesystem exceeds 256 entries / 4 MiB total.');
}
export function validateVfsUploads(files, usage) {
  if (files.length + usage.files + usage.dirs > VFS_LIMITS.entries || files.reduce((sum, file) => sum + file.size, usage.bytes) > VFS_LIMITS.totalBytes) throw new Error('Filesystem capacity: 256 entries / 4 MiB total.');
  for (const file of files) { validateVfsName(file.name); if (file.size > VFS_LIMITS.fileBytes) throw new Error('Uploaded files are limited to 1 MiB each.'); }
}
