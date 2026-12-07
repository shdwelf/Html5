import React, { useContext, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createAcmeCore } from './acme-core.mjs';
import { createAcmeJobClient } from './acme-jobs.mjs';
import { SUITE_LIMITS, suiteText, meanMoon, generateLyrics, createAcmeSession, serverConfig, vectorArt, serializeVector } from './acme-suite-core.mjs';
const Context = React.createContext(null), core = createAcmeCore();
const today = () => new Date().toISOString().slice(0, 10); // Explicit device-clock UTC default, not research evidence.
const errorText = e => String(e?.message || 'Operation refused.').slice(0, 400);
const empty = message => ({ result: null, busy: false, error: '', message });

/** A route-local owner for every worker, read, clipboard completion and URL.
 * No user code, module name, worker source or config is executed. */
export function useAcmeTool() {
  const services = useContext(Context), [state, setState] = useState(empty('Ready.'));
  const ref = useRef(null);
  if (!ref.current) {
    const owner = { active: false, epoch: 0, reader: null, jobs: null, urls: new Map(), stops: new Set() };
    owner.release = url => { const timer = owner.urls.get(url); if (timer !== undefined) { clearTimeout(timer); URL.revokeObjectURL(url); owner.urls.delete(url); } };
    owner.invalidate = () => {
      owner.epoch++;
      if (owner.reader) { const reader = owner.reader; owner.reader = null; reader.onload = reader.onerror = reader.onabort = null; if (reader.readyState === FileReader.LOADING) reader.abort(); }
      owner.jobs?.cancel('input/route/stop', false);
      for (const url of owner.urls.keys()) owner.release(url);
    };
    owner.stop = (reason = 'Stopped. No automatic replay.') => {
      owner.invalidate(); for (const stop of owner.stops) stop();
      if (owner.active) setState(empty(reason));
    };
    ref.current = owner;
  }
  const owner = ref.current;
  useEffect(() => {
    owner.active = true; services.owners.add(owner);
    return () => { owner.active = false; owner.stop(); owner.jobs?.dispose(); services.owners.delete(owner); };
  }, [owner, services]);
  function fail(error) { if (owner.active) setState({ ...empty('No result accepted.'), error: errorText(error) }); }
  function change(value, setter, maximum = SUITE_LIMITS.text) {
    owner.invalidate(); // Even a rejected edit cancels the previous operation.
    try { suiteText(value, maximum); setter(value); setState(empty('Input changed; previous result invalidated.')); } catch (error) { fail(error); }
  }
  function perform(fn) {
    owner.invalidate();
    try { const result = fn(); if (owner.active) setState({ ...empty('Completed locally.'), result }); } catch (error) { fail(error); }
  }
  function run(operation, input, argument) {
    owner.invalidate();
    if (!owner.active || document.hidden) { fail(Error('Start a local operation only in the visible active page.')); return; }
    setState({ ...empty('Working in a bounded local worker…'), busy: true });
    if (!owner.jobs) owner.jobs = createAcmeJobClient({
      workerFactory() {
        const url = URL.createObjectURL(new Blob([services.kit.workerCode], { type: 'text/javascript' })); let worker;
        try { worker = new Worker(url); } catch (error) { URL.revokeObjectURL(url); throw error; }
        return { worker, release() { URL.revokeObjectURL(url); } };
      },
      onEvent(event) {
        if (!owner.active) return;
        if (event.type === 'progress') setState({ ...empty(`Exact factor trials: ${event.value.trials} / ${event.value.trialLimit}.`), busy: true });
        else if (event.type === 'result') setState({ ...empty('Completed locally.'), result: event.value });
        else if (event.type === 'error') fail(event.error);
        else setState(empty('Cancelled. No completed result.'));
      },
    });
    owner.jobs.run(operation, input, argument);
  }
  function read(file, binary, accept, maximum = binary ? core.limits.binaryBytes : SUITE_LIMITS.textFileBytes) {
    owner.invalidate(); const token = owner.epoch;
    if (!file) return;
    if (!Number.isSafeInteger(file.size) || file.size > maximum) { fail(Error(`File exceeds ${maximum} bytes; nothing imported.`)); return; }
    const reader = new FileReader(); owner.reader = reader; setState({ ...empty('Reading selected local file…'), busy: true });
    const current = () => owner.active && token === owner.epoch && owner.reader === reader;
    const finish = () => { owner.reader = null; reader.onload = reader.onerror = reader.onabort = null; };
    reader.onload = () => {
      if (!current()) return;
      try {
        const bytes = new Uint8Array(reader.result);
        const value = binary ? bytes : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
        finish(); setState(empty('Selected file read locally.')); accept(value);
      } catch (error) { finish(); fail(error); }
    };
    reader.onerror = () => { if (current()) { finish(); fail(Error('Selected file could not be read; nothing imported.')); } };
    reader.onabort = () => { if (current()) { finish(); setState(empty('File read cancelled.')); } };
    reader.readAsArrayBuffer(file);
  }
  function download(value, name, type = 'text/plain;charset=utf-8') {
    try {
      if (!owner.active || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$/u.test(name)) throw Error('Download filename refused.');
      const blob = new Blob([value], { type }); if (blob.size > SUITE_LIMITS.selfBytes) throw Error('Download exceeds 16 MiB.');
      const url = URL.createObjectURL(blob), anchor = document.createElement('a');
      owner.urls.set(url, setTimeout(() => owner.release(url), 1200));
      anchor.href = url; anchor.download = name; document.body.append(anchor); anchor.click(); anchor.remove();
      setState(previous => ({ ...previous, error: '', message: 'Download requested. Check the browser’s saved file; no save completion is assumed.' }));
    } catch (error) { fail(error); }
  }
  async function copy(value) {
    const token = owner.epoch;
    try {
      if (!navigator.clipboard?.writeText) throw Error('Clipboard unavailable. Use the explicit plaintext download.');
      await navigator.clipboard.writeText(value);
      if (owner.active && token === owner.epoch) { setState(previous => ({ ...previous, error: '', message: 'Copied to clipboard.' })); services.notify('Copied to clipboard.'); }
    } catch (error) { if (owner.active && token === owner.epoch) { fail(Error('Clipboard refused. Use the explicit download instead.')); services.notify('Clipboard refused; use the explicit download.', 'warning'); } }
  }
  return { ...state, owner, change, perform, run, read, download, copy, fail, stop: () => owner.stop() };
}
export function useNotice() { const { notify } = useContext(Context); return { notify }; }
export function useSelfDownload() { const tool = useAcmeTool(), { kit } = useContext(Context); return () => tool.download(kit.pristine, 'acme-suite-local.html', 'text/html;charset=utf-8'); }
export function RouteNote({ app }) {
  const { data } = useContext(Context), row = data.reviews.find(r => r.id === app.id);
  return <aside className="acme-route-note" role="note" data-route={app.id}><strong>{app.interactiveComponent ? 'Local adapted panel' : 'Manual only — not implemented'}.</strong><span>Supplied source review finding — not adapter behavior: {row.finding}</span><span>Supplied manual/history below is retained unverified text, not a statement of this adapter’s capabilities or license.</span></aside>;
}
function Button({ children, ...props }) { return <button type="button" {...props}>{children}</button>; }
function Field({ label, id, children }) { return <div className="acme-field"><label htmlFor={id}>{label}</label>{children}</div>; }
function Panel({ title, description, children, actions }) { return <section className="acme-panel p-4 flex flex-col gap-6 font-mono"><div className="bg-neutral-900 border border-neutral-700 rounded-lg p-6 shadow-xl flex flex-wrap items-center justify-between gap-4"><div><h3 className="text-lg font-bold text-amber-400">{title}</h3><p className="text-xs text-neutral-300 mt-2">{description}</p></div>{actions}</div>{children}</section>; }
function Status({ tool }) { return <div className="acme-status" role={tool.error ? 'alert' : 'status'} aria-live="polite" data-busy={tool.busy}>{tool.error || tool.message}{tool.busy && <Button onClick={tool.stop}>Cancel active operation</Button>}</div>; }
function Output({ value, id = 'acme-output' }) { return <pre id={id} className="acme-output" tabIndex="0">{value === null ? 'No completed result.' : typeof value === 'string' ? value : JSON.stringify(value, null, 2)}</pre>; }
function Export({ tool, value, name = 'acme-output.txt', type }) { return <div className="acme-actions"><Button disabled={value === null} onClick={() => tool.copy(value)}>Copy output</Button><Button disabled={value === null} onClick={() => tool.download(value, name, type)}>Save output</Button></div>; }
function Tabs({ value, set, items }) { return <nav className="acme-actions" aria-label="Tool modes">{items.map(([id, label]) => <Button key={id} aria-pressed={value === id} onClick={() => set(id)}>{label}</Button>)}</nav>; }

export function Phoon() {
  const [date, setDate] = useState(today), tool = useAcmeTool(), value = tool.result;
  const silhouette = value ? Array.from({ length: 15 }, (_, y) => Array.from({ length: 29 }, (_, x) => {
    const a = (x - 14) / 13, b = (y - 7) / 7; if (a * a + b * b > 1) return ' ';
    return a * Math.sin(value.phase * Math.PI * 2) + Math.sqrt(Math.max(0, 1 - a * a - b * b)) * -Math.cos(value.phase * Math.PI * 2) > 0 ? '#' : '.';
  }).join('')).join('\n') : '';
  return <Panel title="phoon / xphoon — illustrative Moon" description="Mean-lunation model sampled at noon UTC, 1900–2099. Approximate phase and schematic silhouettes, not an ephemeris, X11 port, exact event time or observation planner.">
    <Field id="moon-date" label="Gregorian date (noon UTC)"><input id="moon-date" type="date" value={date} onChange={e => tool.change(e.target.value, setDate, 10)} /></Field><div className="acme-actions"><Button onClick={() => tool.perform(() => meanMoon(date))}>Calculate approximate phase</Button><Button onClick={() => { tool.owner.stop(); setDate(today()); }}>Reset to today (UTC)</Button></div>
    <div className="acme-two"><Output value={value && `${value.name}\nIllustrative illumination: ${value.illuminationPercent.toFixed(1)}%\nMean phase fraction: ${value.phase.toFixed(4)}\n${value.sample}\n\n${silhouette}`} /><div className="acme-moon" role="img" aria-label={value ? `Schematic ${value.name}, not to scale` : 'Unstarted Moon illustration'} style={{ background: value ? `linear-gradient(90deg,#171717 ${100 - value.illuminationPercent}%,#fcd34d ${100 - value.illuminationPercent}%)` : '#171717' }} /></div><Status tool={tool} />
  </Panel>;
}
export function Globe() {
  const { data } = useContext(Context), [longitude, setLongitude] = useState('180'), [mode, setMode] = useState('ascii'), tool = useAcmeTool();
  const output = data.globe.map(line => [...line].map((c, i) => { const distance = Math.abs(i - Number(longitude) / 360 * line.length), lit = Math.min(distance, line.length - distance) < line.length / 4; return c === '.' ? lit ? '#' : '.' : c; }).join('')).join('\n');
  return <Panel title="globe — manually shaded illustration" description="Retained fixed ASCII art and decorative CSS shapes, not an orthographic map, solar geometry or real-time terminator.">
    <Field id="globe-shade" label={`Illustration slider: ${longitude} degrees (manual, not Sun position)`}><input id="globe-shade" type="range" min="0" max="360" value={longitude} onChange={e => tool.change(e.target.value, setLongitude, 3)} /></Field><Tabs value={mode} set={setMode} items={[["ascii", "ASCII"], ["visual", "Visual illustration"]]} />
    {mode === 'ascii' ? <Output value={output} /> : <div className="acme-globe" role="img" aria-label="Decorative Earth-like circle with manual shading"><div /><div /><span style={{ left: `${Number(longitude) / 360 * 100}%` }} /></div>}<Export tool={tool} value={output} name="globe-illustration.txt" /><Status tool={tool} />
  </Panel>;
}
export function Editor() {
  const { session } = useContext(Context), [name, setName] = useState('scratch.txt'), [, render] = useState(0), [needle, setNeedle] = useState(''), area = useRef(null), prefix = useRef(false), tool = useAcmeTool();
  const text = session.getBuffer(name), update = () => render(x => x + 1);
  function find() { try { suiteText(needle, 256); if (!needle) throw Error('Enter a nonempty literal to find.'); const a = area.current, from = a.selectionEnd; let index = text.indexOf(needle, from); if (index < 0) index = text.indexOf(needle); if (index < 0) throw Error('Literal not found.'); a.focus(); a.setSelectionRange(index, index + needle.length); } catch (e) { tool.fail(e); } }
  function key(event) {
    if (event.key === 'Escape') { prefix.current = false; return; }
    const ctrl = event.ctrlKey && !event.altKey && !event.metaKey;
    if (prefix.current) { prefix.current = false; if (ctrl && event.key.toLowerCase() === 's') { event.preventDefault(); tool.download(text, name); return; } }
    if (!ctrl) return;
    if (event.key.toLowerCase() === 'x') { event.preventDefault(); prefix.current = true; return; }
    if (['a', 'e'].includes(event.key.toLowerCase())) { event.preventDefault(); const a = area.current, p = a.selectionStart, index = event.key.toLowerCase() === 'a' ? (p === 0 ? 0 : text.lastIndexOf('\n', p - 1) + 1) : text.indexOf('\n', p); a.setSelectionRange(index < 0 ? text.length : index, index < 0 ? text.length : index); }
    if (event.key.toLowerCase() === 's') { event.preventDefault(); find(); }
  }
  return <Panel title="e — three independent plaintext buffers" description="Session memory only; explicit UTF-8/JSON files. Supported keys in this textarea: C-a line home, C-e line end, C-s literal find, C-x then C-s save; Escape cancels the prefix. Not full Emacs.">
    <Tabs value={name} set={value => { tool.owner.stop(); prefix.current = false; setName(value); }} items={session.bufferNames.map(n => [n, n])} /><div className="acme-actions"><Button onClick={() => tool.copy(text)}>Copy buffer</Button><Button onClick={() => tool.download(text, name)}>Save buffer UTF-8</Button><Button onClick={() => { tool.owner.stop(); session.setBuffer(name, ''); update(); }}>Clear selected buffer</Button><Button onClick={() => tool.download(session.exportBuffers(), 'acme-buffers.json', 'application/json')}>Save all buffers JSON (plaintext)</Button></div>
    <div className="acme-two"><Field id="editor-file" label="Replace selected buffer from a UTF-8 file"><input id="editor-file" type="file" onChange={e => { const file = e.target.files[0]; e.target.value = ''; tool.read(file, false, value => { session.setBuffer(name, value); update(); }); }} /></Field><Field id="editor-json" label="Replace all three buffers from plaintext JSON (≤2 MiB)"><input id="editor-json" type="file" accept=".json" onChange={e => { const file = e.target.files[0]; e.target.value = ''; tool.read(file, false, value => { session.importBuffers(value); update(); }, SUITE_LIMITS.collectionFileBytes); }} /></Field></div>
    <Field id="editor-text" label={`Buffer ${name} — maximum 65,536 UTF-16 units / 4,096 lines`}><textarea id="editor-text" ref={area} rows="14" value={text} spellCheck={false} onKeyDown={key} onChange={e => tool.change(e.target.value, value => { session.setBuffer(name, value); update(); })} /></Field>
    <div className="acme-actions"><Field id="editor-find" label="Case-sensitive literal"><input id="editor-find" value={needle} maxLength="256" onChange={e => tool.change(e.target.value, setNeedle, 256)} /></Field><Button onClick={find}>Find next</Button></div><p>{text.length} UTF-16 units · {text.split('\n').length} lines · {text.trim() ? text.trim().split(/\s+/u).length : 0} whitespace-delimited words</p><Status tool={tool} />
  </Panel>;
}
export function BigCal() {
  const { session } = useContext(Context), [month, setMonth] = useState(() => today().slice(0, 7)), [, render] = useState(0), tool = useAcmeTool();
  let calendar = null; try { calendar = core.calendar(month); } catch { /* Explicit action reports the error; rendering never guesses a date. */ }
  const notes = session.getNotes(), entries = Object.entries(notes).filter(([date]) => date.startsWith(month + '-')).sort(([a], [b]) => a.localeCompare(b));
  const output = calendar ? calendar.ascii + (entries.length ? '\nUnicode notes (outside the 78-column ASCII grid):\n' + entries.map(([date, text]) => date + ': ' + text).join('\n') + '\n' : '') : null;
  function move(delta) { tool.perform(() => { const c = core.calendar(month), first = month + '-01'; const next = core.offsetDate(first, String(delta < 0 ? -1 : c.days)).iso.slice(0, 7); setMonth(next); return null; }); }
  return <Panel title="bigcal — Gregorian calendar and dated notes" description="Sunday-first, real 78-column ASCII grid, years 0001–9999. Notes stay in session memory (256 dates, 120 UTF-16 units per single-line note); Unicode notes export separately below the grid or in plaintext JSON.">
    <div className="acme-actions"><Button onClick={() => move(-1)}>Previous month</Button><Field id="calendar-month" label="Month YYYY-MM"><input id="calendar-month" value={month} maxLength="7" onChange={e => tool.change(e.target.value, setMonth, 7)} /></Field><Button onClick={() => move(1)}>Next month</Button><Button onClick={() => tool.perform(() => core.calendar(month))}>Validate month</Button></div>
    {calendar && <div className="acme-scroll" tabIndex="0" role="region" aria-label="Editable calendar; scroll horizontally on narrow screens"><div className="acme-calendar"><div className="acme-week">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(s => <strong key={s}>{s}</strong>)}</div>{calendar.weeks.map((week, i) => <div className="acme-week" key={i}>{week.map((day, j) => { const date = month + '-' + String(day).padStart(2, '0'); return <div key={j}>{day !== null && <><strong>{day}</strong><label className="acme-sr" htmlFor={'note-' + date}>Note for {date}</label><textarea id={'note-' + date} rows="2" maxLength="120" value={notes[date] || ''} onChange={e => tool.change(e.target.value, value => { session.setNote(date, value); render(x => x + 1); }, SUITE_LIMITS.noteText)} /></>}</div>; })}</div>)}</div></div>}
    <Export tool={tool} value={output} name={'calendar-' + (calendar?.month || 'invalid') + '.txt'} /><Button onClick={() => tool.download(session.exportNotes(), 'acme-calendar-notes.json', 'application/json')}>Save all notes JSON (plaintext)</Button><Field id="calendar-notes-file" label="Replace all dated notes from plaintext JSON (≤2 MiB)"><input id="calendar-notes-file" type="file" accept=".json" onChange={e => { const file = e.target.files[0]; e.target.value = ''; tool.read(file, false, value => { session.importNotes(value); render(x => x + 1); }, SUITE_LIMITS.collectionFileBytes); }} /></Field><Output value={output} /><Status tool={tool} />
  </Panel>;
}
export function Fractions() {
  const [input, setInput] = useState('3.141592653589793'), [bound, setBound] = useState('100'), tool = useAcmeTool(), r = tool.result;
  return <Panel title="closest_fractions — exact best-bound rational" description="Exact decimal/fraction arithmetic, including a best-bound semiconvergent. Maximum denominator 1–1,000,000,000; 18 decimal places. No floating-point/exponent/partial parsing or engineering-accuracy certification.">
    <div className="acme-two"><Field id="fraction-input" label="Complete decimal or numerator/positive denominator"><input id="fraction-input" value={input} maxLength="96" onChange={e => tool.change(e.target.value, setInput, 96)} /></Field><Field id="fraction-bound" label="Maximum denominator"><input id="fraction-bound" value={bound} maxLength="10" inputMode="numeric" onChange={e => tool.change(e.target.value, setBound, 10)} /></Field></div><Button onClick={() => tool.run('fraction', input, bound)}>Find closest fraction</Button>
    {r && <div className="acme-result"><strong id="fraction-best">{r.closest.numerator} / {r.closest.denominator}</strong><p>Exact absolute error: {r.error.numerator} / {r.error.denominator}. {r.exact ? 'Exact input value.' : 'Best approximation within the stated bound.'}</p><h4>Continued-fraction convergents (the best-bound result above may be a semiconvergent)</h4><ul>{r.convergents.map((v, i) => <li key={i}>{v.numerator} / {v.denominator}</li>)}</ul></div>}<Output value={r} /><Export tool={tool} value={r && JSON.stringify(r, null, 2) + '\n'} name="closest-fraction.json" type="application/json" /><Status tool={tool} />
  </Panel>;
}
export function Factor() {
  const [input, setInput] = useState('314159265'), tool = useAcmeTool(), r = tool.result;
  return <Panel title="factor — exact bounded integer decomposition" description="Signed integer magnitude ≤9,999,999,999,999. Zero refuses; ±1 are units. Worker yields every 2,048 odd trials, refuses after 150,000 trials and has a fixed 4-second parent deadline. Not cryptographic key tooling.">
    <Field id="factor-input" label="Complete signed decimal integer"><input id="factor-input" value={input} maxLength="14" inputMode="text" onChange={e => tool.change(e.target.value, setInput, 14)} /></Field><div className="acme-actions"><Button onClick={() => tool.run('factor', input)}>Factor integer</Button><Button onClick={() => { tool.owner.stop(); setInput(String(Math.floor(Math.random() * 90000000) + 1000000)); }}>Toy random example</Button><Button onClick={tool.stop}>Stop factor work</Button></div>
    {r && <div className="acme-result" id="factor-result"><strong>{r.kind}</strong><p>Sign: {r.sign}. {r.kind === 'unit' ? 'No prime factors.' : r.factors.map(f => `${f.prime}^${f.exponent}`).join(' × ')}</p><p>A negative prime magnitude is not a claim that a negative integer is prime.</p></div>}<Output value={r} /><Status tool={tool} />
  </Panel>;
}
export function TextHtml() {
  const { data } = useContext(Context), [mode, setMode] = useState('pre'), [text, setText] = useState(data.textExample), [source, setSource] = useState(data.cssExample), tool = useAcmeTool();
  const output = mode === 'strip-css' ? tool.result?.source ?? null : tool.result;
  return <Panel title="texttohtml / DeCSS source transformation" description="Text exports are escaped inert HTML. DeCSS structurally removes style elements, stylesheet links and style attributes, including template contents; it is NOT script sanitization. CSS-stripped output stays source text and saves as .txt, never an active preview.">
    <Tabs value={mode} set={value => { tool.owner.stop(); setMode(value); }} items={[["pre", "Escaped preformatted HTML"], ["paragraphs", "Escaped paragraphs"], ["strip-css", "DeCSS source text (NOT sanitized)"]]} /><Field id="html-input" label={mode === 'strip-css' ? 'HTML source as inert text (65,536 units)' : 'Plain text (65,536 units)'}><textarea id="html-input" rows="12" value={mode === 'strip-css' ? source : text} maxLength="65536" onChange={e => tool.change(e.target.value, mode === 'strip-css' ? setSource : setText)} /></Field><Button onClick={() => mode === 'strip-css' ? tool.run('strip-css', source) : tool.run('text-html', text, mode)}>Transform source</Button><div className="acme-two"><Output value={output} />{mode === 'strip-css' && tool.result && <p>Removed {tool.result.removedElements} CSS elements and {tool.result.removedAttributes} style attributes. Scripts, handlers and other URLs may remain as text. NOT safe to execute.</p>}</div><Export tool={tool} value={output} name={mode === 'strip-css' ? 'css-stripped-source.txt' : 'escaped-text.html'} type={mode === 'strip-css' ? 'text/plain;charset=utf-8' : 'text/html;charset=utf-8'} /><Status tool={tool} />
  </Panel>;
}
export function TextTools() {
  const [mode, setMode] = useState('shuffle-lines'), [text, setText] = useState('Line 1: The quick brown fox.\nLine 2: ACME stream buffer.\nLine 3: Unicode 😀.\n'), [needle, setNeedle] = useState('.*'), [bytes, setBytes] = useState(null), tool = useAcmeTool();
  const output = mode === 'literal-highlight' ? tool.result?.parts.map(p => p.text).join('') ?? null : mode === 'byte-reverse' ? null : tool.result;
  return <Panel title="Text & stream manipulators" description="Stored-on-action toy shuffle; line/paragraph reversal normalizes CRLF/CR to LF and preserves one terminal LF. Unicode code-point reversal is NOT grapheme/byte reversal. hgrep is case-sensitive literal highlighting, not a regex engine or a separate implemented registry app.">
    <Tabs value={mode} set={value => { tool.owner.stop(); setMode(value); }} items={[["shuffle-lines", "randomize (toy)"], ["reverse-lines", "revl"], ["reverse-paragraphs", "revpar"], ["reverse-codepoints", "Unicode reversal"], ["byte-reverse", "brev — binary bytes"], ["literal-highlight", "hgrep — literal only"]]} />
    {mode === 'byte-reverse' ? <><Field id="bytes-file" label="Binary file, at most 1 MiB; never decoded"><input id="bytes-file" type="file" onChange={e => { const file = e.target.files[0]; e.target.value = ''; setBytes(null); tool.read(file, true, value => setBytes(value)); }} /></Field><p>{bytes ? `${bytes.byteLength} original bytes selected.` : 'No binary file selected.'}</p></> : <Field id="stream-input" label="Input text stream"><textarea id="stream-input" rows="10" maxLength="65536" value={text} onChange={e => tool.change(e.target.value, setText)} /></Field>}
    {mode === 'literal-highlight' && <Field id="literal-needle" label="Nonempty case-sensitive literal, ≤256 units; ≤1,024 matches"><input id="literal-needle" maxLength="256" value={needle} onChange={e => tool.change(e.target.value, setNeedle, 256)} /></Field>}
    <Button disabled={mode === 'byte-reverse' && !bytes} onClick={() => tool.run(mode, mode === 'byte-reverse' ? bytes : text, mode === 'literal-highlight' ? needle : undefined)}>Run selected transform</Button>
    {mode === 'literal-highlight' ? <div id="literal-output" className="acme-output" tabIndex="0">{tool.result ? <><p>{tool.result.occurrences} literal matches. Regex not executed.</p><pre>{tool.result.parts.map((part, i) => part.match ? <mark key={i}>{part.text}</mark> : <React.Fragment key={i}>{part.text}</React.Fragment>)}</pre></> : 'No completed result.'}</div> : mode === 'byte-reverse' ? <><Output value={tool.result && `${tool.result.byteLength} reversed bytes. First 64 bytes in hexadecimal:\n${[...tool.result.slice(0, 64)].map(v => v.toString(16).padStart(2, '0')).join(' ')}`} /><Button disabled={!tool.result} onClick={() => tool.download(tool.result, 'reversed.bin', 'application/octet-stream')}>Save reversed binary</Button></> : <Output value={output} />}
    {mode !== 'byte-reverse' && <Export tool={tool} value={output} name="stream-output.txt" />}<Status tool={tool} />
  </Panel>;
}
export function Country() {
  const { data } = useContext(Context), [count, setCount] = useState('3'), tool = useAcmeTool();
  return <Panel title="country — finite text line-pool generator" description="All six supplied English verse/chorus pools are retained as text. Generates only on explicit action with toy randomness; no singing, verified meter, upstream grammar/authenticity or rights approval."><Field id="country-count" label="Verse count"><select id="country-count" value={count} onChange={e => tool.change(e.target.value, setCount, 1)}>{[2, 3, 4, 5].map(n => <option key={n} value={n}>{n} verses</option>)}</select></Field><Button onClick={() => tool.perform(() => generateLyrics(data.lyrics, count))}>Generate new lyrics</Button><Output value={tool.result} /><Export tool={tool} value={tool.result} name="country-lyrics.txt" /><Status tool={tool} /></Panel>;
}
export function Palindrome() {
  const { data } = useContext(Context), [text, setText] = useState(data.palindromeSample), tool = useAcmeTool();
  return <Panel title="c.otto.c — literal symmetry check, NOT a compiler" description="Preserves the supplied sample, including its real mismatch. Compares Unicode code points without normalization or CR deletion; never compiles or executes C."><Field id="palindrome-text" label="Literal source/text to compare"><textarea id="palindrome-text" rows="10" maxLength="65536" value={text} onChange={e => tool.change(e.target.value, setText)} /></Field><div className="acme-actions"><Button onClick={() => tool.run('palindrome', text)}>Check literal symmetry</Button><Button onClick={() => { tool.owner.stop(); setText(data.palindromeSample); }}>Reset to supplied sample (unverified)</Button></div><Output value={tool.result} /><Status tool={tool} /></Panel>;
}
function localClock() { return new Date().toLocaleTimeString('en-GB', { hour12: false }); }
export function SayTime() {
  const tool = useAcmeTool(), [clock, setClock] = useState(localClock), [running, setRunning] = useState(true), [clockEpoch, setClockEpoch] = useState(0), [voices, setVoices] = useState([]), [choice, setChoice] = useState('0'), [pitch, setPitch] = useState('1'), [rate, setRate] = useState('0.9'), [speaking, setSpeaking] = useState(false), utterance = useRef(null);
  const synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
  function stopSpeech() { const u = utterance.current; utterance.current = null; if (u) { u.onstart = u.onend = u.onerror = null; synth?.cancel(); } setSpeaking(false); }
  function refreshVoices() { setVoices(synth ? synth.getVoices().filter(v => v.localService === true && /^en(?:-|$)/iu.test(v.lang)).slice(0, 64) : []); }
  useEffect(() => { refreshVoices(); synth?.addEventListener('voiceschanged', refreshVoices); return () => synth?.removeEventListener('voiceschanged', refreshVoices); }, [synth]);
  useEffect(() => { const stop = () => { stopSpeech(); setRunning(false); }; tool.owner.stops.add(stop); return () => { tool.owner.stops.delete(stop); stopSpeech(); }; }, [tool.owner]);
  useEffect(() => { if (!running || document.hidden) return; const token = tool.owner.epoch, timer = setInterval(() => { if (tool.owner.active && token === tool.owner.epoch) setClock(localClock()); }, 1000); return () => clearInterval(timer); }, [running, clockEpoch, tool.owner]);
  function announce() {
    try {
      stopSpeech(); refreshVoices(); const voice = voices[Number(choice)];
      if (!synth || !voice || !synth.getVoices().includes(voice) || !voice.localService || document.hidden) throw Error('No available browser-reported local English voice. Audio is unsupported; no cloud fallback.');
      const p = Number(pitch), r = Number(rate); if (!Number.isFinite(p) || p < 0.5 || p > 2 || !Number.isFinite(r) || r < 0.5 || r > 1.5) throw Error('Speech controls out of bounds.');
      const token = tool.owner.epoch, u = new SpeechSynthesisUtterance('The local device time is ' + localClock() + '.'); utterance.current = u; u.voice = voice; u.lang = voice.lang; u.pitch = p; u.rate = r;
      const live = () => tool.owner.active && token === tool.owner.epoch && utterance.current === u;
      u.onstart = () => { if (live()) setSpeaking(true); }; u.onend = () => { if (live()) { utterance.current = null; setSpeaking(false); } }; u.onerror = () => { if (live()) { utterance.current = null; setSpeaking(false); tool.fail(Error('Local speech failed. No fallback was attempted.')); } };
      synth.speak(u);
    } catch (error) { tool.fail(error); }
  }
  return <Panel title="saytime — local device clock / optional local voice" description="No SPARC/SunOS audio bridge. Only explicitly selected, browser-reported local English voices are eligible; that metadata is not independent proof of engine/network behavior. Never falls back to a cloud voice. Stop, background and navigation cancel owned speech/clock work."><div id="local-clock" className="acme-clock" aria-live="off">{clock}</div><div className="acme-actions"><Button onClick={() => { tool.owner.stop(); setClock(localClock()); setClockEpoch(n => n + 1); setRunning(true); }}>Start / refresh displayed clock</Button><Button onClick={tool.stop}>Stop clock and speech</Button><Button onClick={refreshVoices}>Check local voices</Button></div><p id="voice-support">{voices.length ? `${voices.length} browser-reported local English voices available.` : 'Local English speech unavailable. Displayed clock still works; no cloud fallback.'}</p><Field id="voice-choice" label="Available local English voice"><select id="voice-choice" value={choice} onChange={e => { stopSpeech(); setChoice(e.target.value); }} disabled={!voices.length}>{voices.length ? voices.map((v, i) => <option key={i} value={i}>{v.name} ({v.lang})</option>) : <option value="0">Unsupported in this environment</option>}</select></Field><div className="acme-two"><Field id="voice-pitch" label={`Pitch: ${pitch}`}><input id="voice-pitch" type="range" min="0.5" max="2" step="0.1" value={pitch} onChange={e => { stopSpeech(); setPitch(e.target.value); }} /></Field><Field id="voice-rate" label={`Rate: ${rate}`}><input id="voice-rate" type="range" min="0.5" max="1.5" step="0.1" value={rate} onChange={e => { stopSpeech(); setRate(e.target.value); }} /></Field></div><Button disabled={!voices.length || speaking} onClick={announce}>{speaking ? 'Announcing local time…' : 'Announce time with local voice'}</Button><Status tool={tool} /></Panel>;
}
export function Doodles() {
  const [mode, setMode] = useState('xantfarm'), [running, setRunning] = useState(false), canvas = useRef(null), paintedMode = useRef(null), tool = useAcmeTool();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => { const stop = () => setRunning(false); tool.owner.stops.add(stop); return () => tool.owner.stops.delete(stop); }, [tool.owner]);
  useEffect(() => {
    const c = canvas.current, ctx = c.getContext('2d'); if (!ctx) { tool.fail(Error('Canvas 2D unavailable.')); return; }
    if (!running && paintedMode.current === mode) return; // Stop freezes the last pixels; no surprise repaint.
    paintedMode.current = mode;
    let frame = 0, raf = null, active = true, start = performance.now(); const token = tool.owner.epoch;
    const objects = Array.from({ length: mode === 'xantfarm' ? 40 : 15 }, (_, i) => ({ x: 40 + i * 17 % 700, y: 70 + i * 19 % 330, vx: 1 + i % 3, vy: 1 + i % 2 }));
    const paint = now => {
      if (!active || !tool.owner.active || token !== tool.owner.epoch) return;
      frame++; c.dataset.frame = String(frame); c.dataset.mode = mode;
      ctx.fillStyle = mode === 'xsquig' ? 'rgba(0,0,0,0.12)' : '#171717'; ctx.fillRect(0, 0, 800, 480);
      if (mode === 'xantfarm') { ctx.fillStyle = '#064e3b'; ctx.fillRect(0, 0, 800, 40); }
      if (mode === 'xsquig') { ctx.strokeStyle = `hsl(${frame * 2 % 360},90%,60%)`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(400 + Math.sin(frame / 23) * 240, 240 + Math.cos(frame / 31) * 130, 30 + Math.sin(frame / 19) * 15, 0, Math.PI * 2); ctx.stroke(); }
      else objects.forEach((o, i) => { o.x += o.vx; o.y += o.vy; if (o.x < 10 || o.x > 750) o.vx *= -1; if (o.y < 50 || o.y > 430) o.vy *= -1; ctx.fillStyle = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6'][i % 4]; ctx.fillRect(o.x, o.y, mode === 'xantfarm' ? 4 : 25, mode === 'xantfarm' ? 4 : 25); });
      if (running && !document.hidden && now - start < 60000) raf = requestAnimationFrame(paint); else if (running) setRunning(false);
    };
    paint(start);
    return () => { active = false; if (raf !== null) cancelAnimationFrame(raf); };
  }, [mode, running, tool.owner]);
  return <Panel title="X11-named browser doodles" description="Actual bounded Canvas 2D ants/blocks/circles, not X11, a root window, a colony model or spline ports. Starts stopped; a run lasts at most 60 seconds and stops on mode, route, background or Stop. Reduced-motion preference never auto-starts animation."><p>{reduced ? 'Reduced motion requested; explicit Start is optional.' : 'Animation is initially stopped.'}</p><Tabs value={mode} set={value => { tool.owner.stop(); setMode(value); }} items={[["xantfarm", "xantfarm — ants demo"], ["xbouncebits", "xbouncebits — blocks demo"], ["xsquig", "xsquig / xsplinefun — circles demo"]]} /><div className="acme-actions"><Button onClick={() => setRunning(true)}>Start canvas demo</Button><Button onClick={tool.stop}>Stop canvas demo</Button></div><p id="canvas-state">{running ? 'Running (maximum 60 seconds).' : 'Stopped. No automatic resume.'}</p><canvas id="doodle-canvas" ref={canvas} width="800" height="480" role="img" aria-label={`Local ${mode} Canvas illustration`} /><Status tool={tool} /></Panel>;
}
export function TimeDate() {
  const [mode, setMode] = useState('countdown'), [seconds, setSeconds] = useState('60'), [date, setDate] = useState(today), [delta, setDelta] = useState('30'), [parse, setParse] = useState('1970-01-01T00:00:00Z'), [snapshot, setSnapshot] = useState(null), [running, setRunning] = useState(false), model = useRef(null), tool = useAcmeTool();
  if (!model.current) model.current = core.createCountdown();
  useEffect(() => { const stop = () => { setSnapshot(model.current.stop()); setRunning(false); }; tool.owner.stops.add(stop); return () => tool.owner.stops.delete(stop); }, [tool.owner]);
  useEffect(() => { if (!running) return; const token = tool.owner.epoch, timer = setInterval(() => { if (!tool.owner.active || token !== tool.owner.epoch) return; try { const value = model.current.sample(); setSnapshot(value); if (value.state !== 'running') setRunning(false); } catch (error) { setRunning(false); tool.fail(error); } }, 100); return () => clearInterval(timer); }, [running, tool.owner]);
  return <Panel title="countdown / date_offset / date_parse" description="Monotonic elapsed-time countdown, exact civil-day arithmetic and strict explicit-offset ISO parsing. No natural-language, locale, input-length or now-based guessing."><Tabs value={mode} set={value => { tool.owner.stop(); setMode(value); }} items={[["countdown", "countdown"], ["date-offset", "date_offset"], ["date-parse", "date_parse"]]} />
    {mode === 'countdown' ? <><Field id="countdown-seconds" label="Whole seconds, 1–86,400"><input id="countdown-seconds" disabled={running} value={seconds} maxLength="5" onChange={e => tool.change(e.target.value, setSeconds, 5)} /></Field><div className="acme-clock" id="countdown-state">{snapshot ? `${snapshot.remainingSeconds}s · ${snapshot.state}` : 'Unstarted'}</div><div className="acme-actions"><Button disabled={running} onClick={() => { try { tool.owner.stop(); setSnapshot(model.current.start(seconds)); setRunning(true); } catch (error) { tool.fail(error); } }}>Start new countdown</Button><Button onClick={tool.stop}>Stop countdown</Button><Button onClick={() => { tool.owner.stop(); setSnapshot(null); }}>Reset countdown</Button></div></> : mode === 'date-offset' ? <><Field id="offset-date" label="Base date YYYY-MM-DD"><input id="offset-date" value={date} maxLength="10" onChange={e => tool.change(e.target.value, setDate, 10)} /></Field><Field id="offset-days" label="Signed whole-day offset"><input id="offset-days" value={delta} maxLength="8" onChange={e => tool.change(e.target.value, setDelta, 8)} /></Field><Button onClick={() => tool.run('date-offset', date, delta)}>Calculate civil date</Button><Output value={tool.result} /></> : <><Field id="parse-date" label="YYYY-MM-DD or ISO timestamp with seconds and explicit Z/±HH:MM"><input id="parse-date" value={parse} maxLength="40" onChange={e => tool.change(e.target.value, setParse, 40)} /></Field><Button onClick={() => tool.run('date-parse', parse)}>Parse supported date</Button><Output value={tool.result} /></>}<Status tool={tool} />
  </Panel>;
}
export function SecurePage() {
  const tool = useAcmeTool();
  return <Panel title="SecurePage — unsafe operation REFUSED" description="No encryption or decryption implementation is exposed in this adapter. Do not enter secrets."><div className="acme-refusal"><h4>Base64 is not encryption.</h4><p>The supplied route embedded both plaintext and its password in a file, then inserted raw HTML. Neither a password prompt nor offline packaging protects that content.</p><p>A real authenticated format, KDF, CSPRNG, Unicode/inert plaintext handling and independent security review are prerequisites for any future replacement. This refusal panel is not a delivered security tool.</p><Button onClick={() => tool.fail(Error('SecurePage is refused: no encrypted output, password collection, raw HTML preview or fake decryption.'))}>Explain refusal</Button></div><Status tool={tool} /></Panel>;
}
const ART_LABELS = { nameplate: ['Occupant name', 'Office title'], dot_crypto: ['Novelty class text', 'Additional novelty text'], disk: ['Disk header', 'Disk subtitle'], cd_cover: ['CD artist', 'CD album'] };
export function VectorHacks() {
  const [mode, setMode] = useState('nameplate'), [fields, setFields] = useState({ nameplate: ['JEF POSKANZER', 'CHIEF ARCHITECT, ACME LABS'], dot_crypto: ['CLASS 9', 'NOVELTY ONLY'], disk: ['ACME 4.3 BSD UNIX', 'SYSTEM UTILITIES DISK #1'], cd_cover: ['THE UNIX DRIFTERS', 'LIVE AT ACME LABS'] }), [hazard, setHazard] = useState('crypto'), tool = useAcmeTool(), art = tool.result;
  const source = art && serializeVector(art);
  return <Panel title="PostScript-named hacks — fixed SVG novelty art" description="Actual format is SVG, NOT PostScript. Fixed shape tree and escaped text only; never raw user markup. Nameplate, novelty hazard diamond, disk and CD-cover layouts are not credentials, certified hazard signs, calibrated print dimensions or manufacturing acceptance. fake_ids was absent in the supplied route and remains unimplemented."><Tabs value={mode} set={value => { tool.owner.stop(); setMode(value); }} items={Object.keys(ART_LABELS).map(id => [id, id])} />{ART_LABELS[mode].map((label, i) => <Field key={i} id={'vector-field-' + i} label={label + ' (≤128 units)'}><input id={'vector-field-' + i} maxLength="128" value={fields[mode][i]} onChange={e => tool.change(e.target.value, value => setFields(previous => ({ ...previous, [mode]: previous[mode].map((s, index) => index === i ? value : s) })), 128)} /></Field>)}{mode === 'dot_crypto' && <Field id="vector-hazard" label="Novelty diamond type"><select id="vector-hazard" value={hazard} onChange={e => tool.change(e.target.value, setHazard, 12)}><option value="crypto">dot_crypto</option><option value="radioactive">dot_radioactive (NOT certified)</option></select></Field>}<Button onClick={() => tool.perform(() => vectorArt(mode, ...fields[mode], hazard))}>Create safe SVG art</Button>{art && <div className="acme-vector"><svg id="vector-preview" xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${art.width} ${art.height}`} width={art.width} height={art.height} role="img" aria-label="Generated SVG novelty preview">{art.elements.map((node, i) => React.createElement(node.tag, { key: i, ...Object.fromEntries(Object.entries(node.attrs).map(([k, v]) => [k.replace(/-([a-z])/gu, (_, c) => c.toUpperCase()), v])) }, node.text))}</svg></div>}<Output value={source} /><Export tool={tool} value={source} name={'novelty-' + mode + '.svg'} type="image/svg+xml;charset=utf-8" /><Status tool={tool} /></Panel>;
}
export function HttpTools() {
  const [mode, setMode] = useState('thttpd'), [port, setPort] = useState('8080'), [root, setRoot] = useState('/var/www/html'), [cgi, setCgi] = useState(''), [throttleFile, setThrottle] = useState(''), [chroot, setChroot] = useState(false), [target, setTarget] = useState('https://acme.com'), tool = useAcmeTool();
  return <Panel title="thttpd / mini_httpd configuration text · http_ping refused" description="No server, request, scan, DNS/TCP timing, status code or latency is fabricated. Configuration is a bounded local text subset checked against pinned documentation, NOT an installed-server syntax/security/deployment test. thttpd throttles names a FILE, not a bandwidth number."><Tabs value={mode} set={value => { tool.owner.stop(); setMode(value); }} items={[["thttpd", "thttpd text config"], ["mini_httpd", "mini_httpd text config"], ["http_ping", "http_ping — unavailable offline"]]} />{mode === 'http_ping' ? <div className="acme-refusal"><Field id="http-target" label="Illustrative target (text only; never requested)"><input id="http-target" value={target} maxLength="240" onChange={e => tool.change(e.target.value, setTarget, 240)} /></Field><Button onClick={() => tool.fail(Error('Offline http_ping refused. No request was sent; status, bytes, loss and latency are unknown.'))}>Refuse offline probe</Button><p>No live result exists. A real HTTP server/benchmark requires a separately authorized native/network environment.</p></div> : <><div className="acme-two"><Field id="http-port" label="Nonprivileged listen port, 1024–65535"><input id="http-port" value={port} maxLength="5" onChange={e => tool.change(e.target.value, setPort, 5)} /></Field><Field id="http-root" label="Absolute document-root path"><input id="http-root" value={root} maxLength="240" onChange={e => tool.change(e.target.value, setRoot, 240)} /></Field><Field id="http-cgi" label="Optional CGI pattern (external security review required)"><input id="http-cgi" value={cgi} maxLength="120" onChange={e => tool.change(e.target.value, setCgi, 120)} /></Field><Field id="http-throttle" label="Optional thttpd throttle FILE path (must be blank for mini_httpd)"><input id="http-throttle" value={throttleFile} maxLength="240" onChange={e => tool.change(e.target.value, setThrottle, 240)} /></Field></div><label className="acme-check"><input type="checkbox" checked={chroot} onChange={e => { tool.owner.stop(); setChroot(e.target.checked); }} />Emit chroot directive (does not establish a valid/safe jail)</label><Button onClick={() => tool.perform(() => serverConfig(mode, { port, root, cgi, throttleFile, chroot }))}>Generate local configuration text</Button><Output value={tool.result} /><Export tool={tool} value={tool.result} name={mode + '.conf'} /></>}<Status tool={tool} /></Panel>;
}
export function Quine() {
  const { data, kit } = useContext(Context), [language, setLanguage] = useState('c'), tool = useAcmeTool(), source = data.quines[language];
  return <Panel title="quine — inert supplied samples / pristine offline suite export" description="C/JS/Python/HTML samples are retained as unverified inert source; no sample is compiled, run or asserted byte-equal. Download Self exports the pristine initial offline suite, not the current DOM/session or a formal no-input quine."><Tabs value={language} set={setLanguage} items={[["c", "C sample"], ["js", "JS sample"], ["py", "Python sample"], ["html5", "HTML sample"]]} /><Output value={source} /><Export tool={tool} value={source} name={'quine-' + language + '-source.txt'} /><Button onClick={() => tool.download(kit.pristine, 'acme-suite-local.html', 'text/html;charset=utf-8')}>Download pristine suite HTML</Button><Status tool={tool} /></Panel>;
}
function Modal({ title, onClose, children, className = '' }) {
  const ref = useRef(null), previous = useRef(document.activeElement);
  useEffect(() => { ref.current.showModal(); return () => { ref.current?.close(); if (previous.current?.isConnected) previous.current.focus(); }; }, []);
  return <dialog ref={ref} className={'acme-dialog ' + className} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}><div><div className="acme-actions acme-dialog-heading"><h2>{title}</h2><Button aria-label={'Close ' + title} onClick={onClose}>Close</Button></div>{children}</div></dialog>;
}
export function About({ isOpen, onClose }) {
  const { kit } = useContext(Context);
  return isOpen ? <Modal title="About ACME local adaptation" onClose={onClose}><p>The complete supplied 23-row catalog, 17 route positions, manuals, history, card/list views, search, category/sort/favorites/recent/themes and local tool families are retained. Six registry rows are manual-only, and security/network/native refusals are not implemented tools.</p><p>This is an unofficial local adaptation, not an authenticated ACME distribution or a claim to port the entire upstream catalog. Source rights/provenance, independent security/accuracy, language, public packaging, applicable native/device/host gates remain OPEN. Dependencies’ licenses do not license the imported application.</p><p>No booted kernel/X11/server, implicit storage, telemetry, startup network, remote fonts, dynamic evaluation or CDN fallback. Plaintext files and clipboard are explicit actions. Stop/background/navigation invalidate owned work; this is not hostile-code/browser-vulnerability containment.</p><details><summary>Full exact dependency notices</summary><pre id="dependency-notices">{kit.notices}</pre></details><details><summary>Configuration / independent astronomy source references (not executed)</summary><pre>{kit.references}</pre></details></Modal> : null;
}
export function Palette({ isOpen, onClose, apps, onLaunch }) {
  const [query, setQuery] = useState(''), [selected, setSelected] = useState(0), input = useRef(null);
  useEffect(() => { if (isOpen) { setQuery(''); setSelected(0); input.current?.focus(); } }, [isOpen]);
  const q = query.toLowerCase(), matches = apps.filter(row => [row.id, row.name, row.shortDesc, row.category, ...row.tags].some(s => s.toLowerCase().includes(q))).slice(0, 10);
  const launch = row => { if (row) { onClose(); onLaunch(row.id, row.interactiveComponent ? 'app' : 'man'); } };
  return isOpen ? <Modal title="Quick launcher" onClose={onClose} className="acme-palette"><Field id="palette-input" label="Find a retained utility or manual"><input id="palette-input" ref={input} autoComplete="off" role="combobox" aria-expanded="true" aria-controls="palette-results" aria-activedescendant={matches[selected] ? 'palette-' + matches[selected].id : undefined} value={query} maxLength="240" onChange={e => { setQuery(e.target.value); setSelected(0); }} onKeyDown={e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setSelected(i => Math.max(0, Math.min(matches.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))); } if (e.key === 'Enter') { e.preventDefault(); launch(matches[selected]); } }} /></Field><div id="palette-results" role="listbox" aria-label="Matching utilities">{matches.length ? matches.map((row, i) => <Button id={'palette-' + row.id} key={row.id} role="option" aria-selected={selected === i} className="acme-palette-row" onMouseEnter={() => setSelected(i)} onClick={() => launch(row)}><strong>{row.name}</strong><span>{row.interactiveComponent ? 'Local adapted panel' : 'Manual only'}</span></Button>) : <p>No matching utility.</p>}</div><p>Arrow keys select · Enter opens · Escape closes. No automatic operation or sample execution.</p></Modal> : null;
}
export function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => { const scroll = () => setVisible(window.scrollY > 400); window.addEventListener('scroll', scroll, { passive: true }); return () => window.removeEventListener('scroll', scroll); }, []);
  return visible ? <Button className="acme-to-top" onClick={() => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>Back to top</Button> : null;
}
function Root({ Shell, data, kit }) {
  const [generation, setGeneration] = useState(0), [notices, setNotices] = useState([]), [services] = useState(() => ({ owners: new Set(), session: createAcmeSession(), data, kit, notify(message, type = 'info') { setNotices(previous => [...previous.slice(-2), { message: String(message).slice(0, 400), type }]); } }));
  function stop(reason = 'Stopped. No automatic replay.') { for (const owner of [...services.owners]) owner.stop(reason); }
  useEffect(() => {
    const hidden = () => { if (document.hidden) stop('Backgrounded: owned work stopped; no automatic resume.'); }, leave = () => stop('Page left: owned work stopped.');
    document.addEventListener('visibilitychange', hidden); window.addEventListener('pagehide', leave);
    return () => { document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', leave); stop(); };
  }, [services]);
  return <Context.Provider value={services}><aside className="acme-review" role="note"><details><summary>Local review only · 23 catalog rows / 17 routes / 6 manual-only · release gates OPEN</summary><p>Useful bounded local tools and explicit refusals, NOT a full Unix/X11/server/security port. Supplied manuals/history are unverified archive text. Source rights, independent security/accuracy/language, public packaging and native/device/host acceptance remain open. No startup network or automatic storage. Exports/clipboard are explicit plaintext actions.</p><p>Stop, navigation, clear and background cancel owned work. Download Self is a pristine session-free offline copy, not a live-DOM quine. View About for complete exact dependency notices and scope.</p></details><div className="acme-actions"><Button id="suite-stop" onClick={() => stop()}>Stop all active work</Button><Button id="suite-clear" onClick={() => { stop('Session cleared.'); services.session.clear(); setNotices([]); setGeneration(n => n + 1); }}>Clear all session state</Button></div></aside><div id="suite-content"><Shell key={generation} /></div><div className="acme-toasts" aria-live="polite">{notices.map((notice, i) => <div key={i} role="status"><span>{notice.message}</span><Button aria-label="Dismiss notification" onClick={() => setNotices(previous => previous.filter((_, j) => j !== i))}>×</Button></div>)}</div></Context.Provider>;
}
/** Capture ONCE before mounting, never on a download click. HTML parsing moves
 * trailing document whitespace into body; canonicalize only those container
 * boundary text nodes so repeated saved/reopened exports do not grow newlines.
 * Script/style/sample bytes inside their elements are never trimmed. */
export function captureAcmePristine(document) {
  if (!document.getElementById('root') || document.getElementById('root').childNodes.length !== 0) throw Error('Pristine capture requires the empty, unmounted initial suite.');
  const root = document.documentElement.cloneNode(true);
  for (const container of [root, root.querySelector('head'), root.querySelector('body')]) {
    if (!container) throw Error('Incomplete initial suite document.');
    for (const child of [...container.childNodes]) if (child.nodeType === 3 && /^\s*$/u.test(child.textContent)) child.remove();
  }
  return '<!doctype html>\n' + root.outerHTML + '\n';
}
export function startSuite(Shell, data, kit) { createRoot(document.getElementById('root')).render(<Root Shell={Shell} data={data} kit={kit} />); }
