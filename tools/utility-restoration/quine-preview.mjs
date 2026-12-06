/** The same authored runner is embedded in the viewer and each exported app.
 * Project HTML/code is never inserted into the runner's own DOM. This is a
 * compatibility sandbox for explicitly trusted projects, NOT hostile-code CPU,
 * memory, WebRTC, browser-vulnerability or comprehensive network containment. */
export function createQuinePreviewRunner({ libraries, lucide, tailwind, limitBytes = 16 * 1024 * 1024, previewMs = 15000 }) {
  const enc = new TextEncoder(); let frame = null, timer = null, generation = 0;
  // Parent-created Blob scripts are unreadable from a file:// opaque sandbox.
  // Explicit data scripts keep the child opaque and the export truly portable;
  // never grant allow-same-origin or put project code in this parent instead.
  const scriptData = value => { const bytes = enc.encode(value); let data = ''; for (let i = 0; i < bytes.length; i += 32768) data += String.fromCharCode(...bytes.subarray(i, i + 32768)); return 'data:text/javascript;base64,' + btoa(data); };
  function stop() {
    generation++; clearTimeout(timer); timer = null;
    if (frame) { frame.remove(); frame = null; }
  }
  function validate(payload) {
    if (payload?.schema !== 'quine-isolated-project/1' || typeof payload.document !== 'string' || !Array.isArray(payload.scripts) || !payload.scripts.every(s => typeof s === 'string') || payload.scripts.length > 512 || !Array.isArray(payload.css) || !payload.css.every(s => typeof s === 'string') || payload.css.length > 256 || enc.encode(JSON.stringify(payload)).length > 12 * 1024 * 1024) throw Error('Invalid/bounded isolated project payload');
  }
  function start(container, payload, { consent = false, onStop = () => {} } = {}) {
    stop();
    if (consent !== true) throw Error('Explicit trusted-project preview consent is required');
    validate(payload);
    const policy = "default-src 'none'; script-src data:; script-src-attr 'none'; style-src 'unsafe-inline' blob: data:; img-src blob: data:; font-src data: blob:; media-src data: blob:; connect-src 'none'; object-src 'none'; worker-src 'none'; child-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
    const errorCode = `window.addEventListener('error',function(event){let box=document.getElementById('__quine_runtime_error');if(!box){box=document.createElement('pre');box.id='__quine_runtime_error';box.style.cssText='padding:12px;white-space:pre-wrap;overflow-wrap:anywhere;color:#900;background:#fff2f2';document.body.append(box);}box.textContent='Project runtime error (not a compiler/security verdict): '+String(event.message||'Unknown').slice(0,1000);});`;
    const styles = `for(const css of ${JSON.stringify(payload.css)}){const style=document.createElement('style');${payload.tailwind ? "style.type='text/tailwindcss';" : ''}style.textContent=css;document.head.append(style);}`;
    const chunks = [errorCode, styles, ...(payload.tailwind ? [tailwind] : []), libraries, ...(payload.lucide ? [lucide] : []), ...payload.scripts];
    if (chunks.some(s => typeof s !== 'string') || chunks.reduce((n, s) => n + enc.encode(s).length, enc.encode(payload.document).length) > limitBytes) throw Error('Preview/output code exceeds 16 MiB');
    const encodedSize = chunks.reduce((n, s) => n + 4 * Math.ceil(enc.encode(s).length / 3) + 80, enc.encode(payload.document).length + 700);
    if (encodedSize > Math.min(limitBytes, 16 * 1024 * 1024)) throw Error('Encoded preview document exceeds 16 MiB');
    try {
      const scripts = chunks.map(code => '<script src="' + scriptData(code) + '"><\/script>').join('');
      const doc = '<!doctype html><meta http-equiv="Content-Security-Policy" content="' + policy + '">' + payload.document + scripts;
      if (enc.encode(doc).length > limitBytes) throw Error('Encoded preview document exceeds 16 MiB');
      frame = document.createElement('iframe'); frame.className = 'preview'; frame.title = 'Isolated trusted project preview';
      frame.setAttribute('sandbox', 'allow-scripts'); frame.setAttribute('referrerpolicy', 'no-referrer');
      frame.setAttribute('allow', "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; display-capture 'none'; payment 'none'; usb 'none'; serial 'none'; hid 'none'; fullscreen 'none'");
      frame.srcdoc = doc; container.append(frame);
      const token = generation;
      timer = setTimeout(() => { if (token !== generation) return; stop(); onStop('Preview stopped at its 15-second wall-timer limit'); }, Math.min(previewMs, 15000));
      return frame;
    } catch (error) { stop(); throw error; }
  }
  return Object.freeze({ start, stop, validate });
}

/** Keep byte-for-byte stable: its hash is allowed by both the viewer and the
 * exported wrapper, including when the latter is opened in a separate Blob tab. */
export function bootQuineProduct() {
  const enc = new TextEncoder(), feedback = document.getElementById('product-feedback'); let runner;
  try {
    const data = document.getElementById('quine-product-data').textContent;
    if (enc.encode(data).length > 16 * 1024 * 1024) throw Error('Product data exceeds 16 MiB');
    const { payload, kit } = JSON.parse(data);
    runner = createQuinePreviewRunner(kit); runner.validate(payload);
    document.getElementById('product-title').textContent = payload.title;
    const checkbox = document.getElementById('product-consent'), start = document.getElementById('product-start');
    checkbox.addEventListener('change', () => { start.disabled = !checkbox.checked; if (!checkbox.checked) runner.stop(); });
    start.addEventListener('click', () => {
      try { runner.start(document.getElementById('product-preview'), payload, { consent: checkbox.checked, onStop: message => { feedback.textContent = message; } }); feedback.textContent = 'Trusted project running in an opaque sandbox. Stop or reload to end it. No security certification.'; }
      catch (error) { feedback.textContent = 'Refused: ' + String(error.message).slice(0, 500); }
    });
    document.getElementById('product-stop').addEventListener('click', () => { runner.stop(); feedback.textContent = 'Preview stopped'; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { runner.stop(); feedback.textContent = 'Preview stopped while hidden'; } });
    window.addEventListener('pagehide', () => { runner.stop(); checkbox.checked = false; start.disabled = true; });
    feedback.textContent = 'Offline file ready. Nothing in the project runs until you explicitly consent below.';
  } catch (error) { runner?.stop(); feedback.textContent = 'Refused: ' + String(error.message).slice(0, 500); }
}

/** Authored template only. Imported title/data are escaped, never executable
 * outer markup. hash is supplied by the build/UI's pinned SHA-256 path. */
export function makeQuineProduct(payload, kit, { runnerCode, productCode, productHash, notices }) {
  const escape = value => String(value).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const raw = JSON.stringify({ payload, kit }); let escapedBytes = new TextEncoder().encode(raw).length;
  if (escapedBytes > 16 * 1024 * 1024) throw Error('Escaped standalone product data exceeds 16 MiB');
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i); escapedBytes += c === 60 ? 5 : (c === 0x2028 || c === 0x2029) ? 3 : 0;
    if (escapedBytes > 16 * 1024 * 1024) throw Error('Escaped standalone product data exceeds 16 MiB');
  }
  const data = raw.replace(/</gu, '\\u003c').replace(/\u2028/gu, '\\u2028').replace(/\u2029/gu, '\\u2029');
  const policy = `default-src 'none'; script-src 'sha256-${productHash}' blob: data:; script-src-attr 'none'; style-src 'unsafe-inline' blob: data:; frame-src blob:; worker-src 'none'; connect-src 'none'; img-src data: blob:; font-src data: blob:; media-src data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'`;
  const code = runnerCode + '\n' + productCode;
  if (/<\/script/iu.test(code) || typeof productHash !== 'string' || !/^[a-z0-9+/]{43}=$/iu.test(productHash)) throw Error('Unsafe product template');
  const html = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(payload.title)} — isolated offline export</title><style>html,body{margin:0;max-width:100%;font:14px/1.5 system-ui,sans-serif;background:#101a2c;color:#edf4ff;overflow-wrap:anywhere}main{padding:14px;max-width:1100px;margin:auto}button{padding:10px;margin:5px;border:1px solid #91b7dd;border-radius:6px;background:#243e5b;color:inherit}button:disabled{opacity:.5}iframe{width:100%;height:65vh;min-height:200px;background:white;border:1px solid #8bb2d6}pre{white-space:pre-wrap;overflow-wrap:anywhere}label{display:block;margin:12px 0}:focus-visible{outline:3px solid #8cf}</style></head><body><main><h1 id="product-title">${escape(payload.title)}</h1><p>This is a local, consent-gated export, not a public release or a full Vite build. Source code is included as plaintext. Execute ONLY a project you trust and are authorized to run.</p><p>Preview uses sandbox="allow-scripts" without same-origin, forms, popups, downloads or top-navigation permission; restrictive CSP denies ordinary network/resource loads. It is NOT a hostile-code CPU/memory/network sandbox: browser bugs, self-navigation, WebRTC and resource exhaustion require independent review. A 15-second wall timer and Stop are best effort when JavaScript yields, not hard CPU isolation.</p><label><input id="product-consent" type="checkbox"> I trust this project and explicitly consent to running its code in the isolated preview.</label><button id="product-start" type="button" disabled>Run isolated preview</button><button id="product-stop" type="button">Stop preview</button><p id="product-feedback" role="status" aria-live="polite">Unstarted</p><div id="product-preview"></div><details><summary>Compile/inlining limits and warnings</summary><pre>${escape((payload.warnings || []).join('\n'))}</pre></details><details><summary>Pinned dependency notices</summary><pre>${escape(notices)}</pre></details></main><script id="quine-product-data" type="application/json">${data}<\/script><script>${code}<\/script></body></html>\n`;
  if (new TextEncoder().encode(html).length > 16 * 1024 * 1024) throw Error('Standalone product exceeds 16 MiB'); return html;
}
