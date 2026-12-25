/* gpub-reader UI runtime. Inlined into gpub-reader.html after gpub-core.mjs
 * (exports stripped). Browser-only: uses document, FileReader, URL. No network,
 * no storage, no inline handlers; all book content stays inert and escaped. */
/* global parseGpubInput, renderGemtext, parseIndex */
function installGpubReader() {
  'use strict';
  const $ = id => document.getElementById(id);
  const ui = {
    drop: $('drop'), file: $('file'), openBtn: $('openBtn'), status: $('status'),
    meta: $('meta'), toc: $('toc'), view: $('view'), cover: $('cover'),
    coverImg: $('coverImg'), prev: $('prev'), next: $('next'), topLink: $('topLink'),
    reader: $('reader'), picker: $('picker'), bundlePicker: $('bundlePicker'), bundleList: $('bundleList')
  };
  for (const [k, n] of Object.entries(ui)) if (!n) throw Error('gpub reader: missing control ' + k);

  const state = { book: null, order: [], index: -1, coverUrl: null, imageUrls: new Map(), fileSet: new Set() };

  function setStatus(msg, isError) {
    ui.status.textContent = msg;
    ui.status.style.color = isError ? 'var(--err)' : 'var(--dim)';
  }

  // Resolve a gemtext target against the archive: relative to the index file's
  // directory per the Gempub layout, with archive-root and book/ fallbacks.
  function resolveMember(target) {
    if (!state.book) return null;
    let t = String(target || '').split('#')[0].split('?')[0];
    if (!t || t.includes('..') || t.includes('\\')) return null;
    const base = (state.book.indexPath || '').replace(/[^/]*$/, '');
    const candidates = t.startsWith('/')
      ? [t.replace(/^\/+/, '')]
      : [base + t, t, 'book/' + t.replace(/^\.?\//, '')];
    for (const c of candidates) if (state.fileSet.has(c)) return c;
    return null;
  }

  function chapterHref(target) {
    const t = resolveMember(target);
    if (!t || !/\.gmi$/i.test(t)) return null;
    return state.book.chapters.some(c => c.name === t) ? '#c=' + encodeURIComponent(t) : null;
  }

  function imageSrc(target) {
    const t = resolveMember(target);
    return (t && state.imageUrls.get(t)) || null;
  }

  function releaseMedia() {
    if (state.coverUrl) { URL.revokeObjectURL(state.coverUrl); state.coverUrl = null; }
    for (const url of state.imageUrls.values()) URL.revokeObjectURL(url);
    state.imageUrls.clear();
  }

  function showCover() {
    if (state.coverUrl) { URL.revokeObjectURL(state.coverUrl); state.coverUrl = null; }
    const cover = state.book && state.book.cover;
    if (cover) {
      const blob = new Blob([cover.bytes], { type: guessImage(cover.name) });
      state.coverUrl = URL.createObjectURL(blob);
      ui.coverImg.src = state.coverUrl;
      ui.coverImg.alt = 'Cover: ' + (state.book.title || 'gpub');
      ui.cover.hidden = false;
    } else {
      ui.cover.hidden = true;
    }
  }

  function bindImages() {
    for (const img of state.book.images || []) {
      state.imageUrls.set(img.name, URL.createObjectURL(new Blob([img.bytes], { type: guessImage(img.name) })));
    }
  }

  function guessImage(name) {
    const ext = (name.split('.').pop() || '').toLowerCase();
    return { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif' }[ext] || 'application/octet-stream';
  }

  function renderMeta() {
    const b = state.book, m = b.metadata;
    const rows = [['Title', b.title], ['Author', b.author], ['Language', b.language], ['Gempub', b.version],
      ['License', m.license || ''], ['Chapters', String(b.chapters.length)]].filter(r => r[1]);
    ui.meta.innerHTML = rows.map(r => '<div class="mrow"><span class="mk"></span><span class="mv"></span></div>').join('');
    rows.forEach((r, i) => {
      const row = ui.meta.children[i];
      row.querySelector('.mk').textContent = r[0];
      row.querySelector('.mv').textContent = r[1];
    });
  }

  function renderToc() {
    const b = state.book;
    ui.toc.innerHTML = '';
    if (!b.toc.length) { ui.toc.innerHTML = '<li class="dim">No table of contents.</li>'; return; }
    for (const entry of b.toc) {
      const li = document.createElement('li');
      if (entry.kind === 'header') {
        li.className = 'toc-h toc-' + entry.level;
        li.textContent = entry.text;
      } else {
        const href = chapterHref(entry.target);
        if (href) {
          const a = document.createElement('a');
          a.href = href; a.textContent = entry.label; a.className = 'toc-link';
          li.append(a);
        } else {
          li.className = 'toc-ext'; li.textContent = entry.label;
        }
      }
      ui.toc.append(li);
    }
  }

  function renderIndex() {
    state.index = -1;
    const b = state.book;
    ui.view.innerHTML = '<h1></h1>' + renderGemtext(b.indexText, { linkHref: chapterHref, imageSrc });
    ui.view.querySelector('h1').textContent = b.title;
    updateNav();
  }

  function renderChapter(name) {
    const b = state.book;
    const ch = b.chapters.find(c => c.name === name);
    if (!ch) { setStatus('Chapter not found: ' + name, true); return; }
    state.index = state.order.indexOf(name);
    ui.view.innerHTML = renderGemtext(ch.text, { linkHref: chapterHref, imageSrc });
    updateNav();
    ui.view.scrollTop = 0;
    try { window.scrollTo(0, 0); } catch (_) { /* non-browser hosts */ }
  }

  function updateNav() {
    const b = state.book; if (!b) return;
    ui.prev.disabled = state.index <= 0;
    ui.next.disabled = state.index < 0 || state.index >= state.order.length - 1;
    ui.prev.textContent = state.index > 0 ? '← ' + labelFor(state.index - 1) : '← Prev';
    ui.next.textContent = state.index >= 0 && state.index < state.order.length - 1 ? labelFor(state.index + 1) + ' →' : 'Next →';
    ui.topLink.textContent = state.index >= 0 ? state.order[state.index] : (b.indexPath + ' (index)');
  }
  function labelFor(i) {
    const linkEntries = state.book.toc.filter(e => e.kind === 'link');
    const name = state.order[i];
    const found = linkEntries.find(e => chapterHref(e.target) === '#c=' + encodeURIComponent(name));
    return (found && found.label) || (name ? name.replace(/^book\//, '').replace(/\.gmi$/i, '') : '');
  }

  function openBook(book, sourceLabel) {
    releaseMedia();
    state.book = book;
    state.fileSet = new Set(book.files || []);
    bindImages();
    // Reading order follows the index links (Gempub: order = index order);
    // chapters not referenced from the index are appended afterwards.
    const seen = new Set();
    state.order = [];
    for (const e of book.toc) {
      if (e.kind !== 'link') continue;
      const name = resolveMember(e.target);
      if (name && /\.gmi$/i.test(name) && !seen.has(name) && book.chapters.some(c => c.name === name)) {
        seen.add(name); state.order.push(name);
      }
    }
    for (const c of book.chapters) if (!seen.has(c.name)) state.order.push(c.name);
    renderMeta(); renderToc(); showCover(); renderIndex();
    ui.bundlePicker.hidden = true;
    ui.picker.hidden = true; ui.reader.hidden = false;
    document.title = book.title + ' — gpub reader';
    setStatus('Opened "' + book.title + '" — ' + book.chapters.length + ' chapters' + (sourceLabel ? ' · ' + sourceLabel : '') + '.');
  }

  function showBundlePicker(books) {
    ui.bundleList.replaceChildren();
    for (const item of books) {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bundle-book';
      button.textContent = item.book.title + (item.book.author ? ' — ' + item.book.author : '') + ' (' + item.name + ')';
      button.addEventListener('click', () => openBook(item.book, item.name));
      li.append(button);
      ui.bundleList.append(li);
    }
    ui.bundlePicker.hidden = false;
    ui.picker.hidden = false;
    ui.reader.hidden = true;
    setStatus('Found ' + books.length + ' Gempub books. Choose one to read.');
  }

  async function openFile(file) {
    if (!file) return;
    setStatus('Reading ' + file.name + ' …');
    try {
      const buf = await file.arrayBuffer();
      if (buf.byteLength > 32 * 1024 * 1024) throw Error('file exceeds the 32 MiB bound');
      const input = await parseGpubInput(new Uint8Array(buf));
      if (input.kind === 'bundle') { showBundlePicker(input.books); return; }
      openBook(input.book, file.name);
    } catch (e) {
      setStatus('Could not open: ' + (e && e.message ? e.message : String(e)), true);
    }
  }

  // Route #c=<chapter> hash links.
  function route() {
    const h = location.hash;
    if (!state.book) return;
    const m = /^#c=(.+)$/.exec(h);
    if (m) renderChapter(decodeURIComponent(m[1]));
    else renderIndex();
  }

  ui.openBtn.addEventListener('click', () => ui.file.click());
  ui.file.addEventListener('change', () => openFile(ui.file.files[0]));
  ui.prev.addEventListener('click', () => { if (state.index > 0) renderChapter(state.order[state.index - 1]); });
  ui.next.addEventListener('click', () => { if (state.index >= 0 && state.index < state.order.length - 1) renderChapter(state.order[state.index + 1]); });
  window.addEventListener('hashchange', route);

  // Drag & drop.
  ['dragover', 'drop'].forEach(ev => document.addEventListener(ev, e => {
    e.preventDefault();
    if (ev === 'drop' && e.dataTransfer && e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]);
  }));
  document.addEventListener('keydown', e => {
    if (!state.book) return;
    if (e.key === 'ArrowLeft' && !ui.prev.disabled) ui.prev.click();
    if (e.key === 'ArrowRight' && !ui.next.disabled) ui.next.click();
  });

  setStatus('Choose a .gpub file or ZIP bundle to read offline. Nothing is uploaded or stored.');
}
