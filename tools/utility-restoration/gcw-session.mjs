/** Authored runtime functions; embedded verbatim, with GCW/React passed explicitly. */
export function utilityDownload(content, type, name) {
  const blob = new Blob([content], { type }), url = URL.createObjectURL(blob), anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function utilityHtmlDownload(name) {
  const clone = document.documentElement.cloneNode(true);
  const root = clone.querySelector('#root');
  if (!root) throw Error('Missing canonical application root');
  root.replaceChildren();
  utilityDownload('<!doctype html>\n' + clone.outerHTML, 'text/html;charset=utf-8', name);
}
export function createGcwNotesToolbar(React, GCW, download) {
  return function NotesToolbar({ records, onImport, onToast }) {
    const generation = React.useRef(0), mounted = React.useRef(true);
    React.useEffect(() => { generation.current++; }, [records]);
    React.useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);
    const h = React.createElement;
    const apply = value => { const parsed = GCW.notes(value); onImport(parsed); onToast('Validated notes imported into this session only.'); };
    const load = async event => {
      const file = event.target.files?.[0]; event.target.value = '';
      const epoch = ++generation.current;
      try {
        if (!file || file.size > 1048576) throw Error('Choose JSON up to 1 MiB');
        const value = await file.text();
        if (!mounted.current || epoch !== generation.current) return;
        apply(value);
      } catch (error) { if (mounted.current && epoch === generation.current) onToast('Import refused; session unchanged: ' + error.message); }
    };
    return h('section', { className: 'review-toolbar', 'aria-label': 'Session-only scratchpad files' },
      h('p', null, 'Session-only notes. Explicit JSON exports are PLAINTEXT. The app HTML does not back up notes. Old browser backups are neither auto-read nor deleted.'),
      h('button', { type: 'button', 'data-gcw-export-notes': '', onClick: () => {
        try { download(JSON.stringify({ schema: 'gcw-notes/1', notes: GCW.notes(records) }, null, 2) + '\n', 'application/json', 'gcwizard-notes.json'); onToast('Plaintext notes download requested; check your browser.'); }
        catch (error) { onToast('Export refused: ' + error.message); }
      } }, 'Export plaintext notes JSON'),
      h('label', null, 'Import notes JSON', h('input', { type: 'file', accept: '.json,application/json', 'data-gcw-import-notes': '', onChange: load })),
      h('button', { type: 'button', 'data-gcw-clear-notes': '', onClick: () => { generation.current++; onImport([{ id: 'note-empty', gcCode: '', title: '', notes: '', variables: [], formula: '', lastUpdated: Date.now() }]); onToast('Session cleared. Saved files and old browser backups are not erased.'); } }, 'Clear session'),
      h('button', { type: 'button', 'data-gcw-legacy-notes': '', onClick: () => {
        generation.current++;
        try { const value = localStorage.getItem('gcwizard_notes'); if (!value) throw Error('No old notes at this origin'); apply(value); }
        catch (error) { onToast('Legacy import refused; session unchanged: ' + error.message); }
      } }, 'Read old browser notes explicitly'));
  };
}
