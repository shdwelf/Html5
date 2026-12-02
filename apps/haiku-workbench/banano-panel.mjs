import { mountMiner } from './banano-miner.mjs';
import { MAX_BANANO_FILE_BYTES, decryptBananoVault, deriveBanano, encryptBananoVault, randomBananoSeed, validateIndex } from './banano-core.mjs';

/** Mounted inside the ORIGINAL tabbed Gen2 runtime; deliberately no separate app/catalog entry. */
export function mount(container) {
  container.innerHTML = `<section class="z-panel p-4 sm:p-5" id="banano-lab">
    <header><h2 class="z-title text-lg font-semibold">Banano Lab · MonKey miner + encrypted files</h2><p class="z-muted mt-2 text-sm">Legacy Banano seed + 32-bit account index → Blake2b-256 account secret → Ed25519-Blake2b public key → checksummed <code>ban_</code> address. Existing seed/index derivation, plus bounded rare-attribute search below. No RPC, balance lookup, signing or proof-of-work.</p></header>
    <p class="suite-warning">Research only; do not use for funds. This is not BIP-39 derivation or ordinary Ed25519. The original imported generator fabricated addresses and is NOT used here. This adapter has test-vector coverage, not an independent security audit or FIPS validation.</p>
    <div class="banano-grid"><div class="z-inset p-3">
      <label for="banano-seed">Legacy seed · exactly 64 hex characters</label><input class="z-inset z-mono w-full p-2" id="banano-seed" type="password" autocomplete="off" spellcheck="false" maxlength="64">
      <label class="suite-check"><input id="banano-reveal" type="checkbox"> Reveal input seed (private)</label>
      <label for="banano-index">Account index (0–4294967295)</label><input class="z-inset z-mono w-full p-2" id="banano-index" type="number" min="0" max="4294967295" step="1" value="0">
      <div class="suite-actions"><button class="z-btn" id="banano-random">New throwaway seed</button><button class="z-btn" id="banano-derive">Derive account</button><button class="z-btn" id="banano-clear">Clear session</button></div>
      <details><summary>Public protocol test fixture</summary><p>Everyone knows this zero seed. Never send funds to it.</p><button class="z-btn" id="banano-fixture">Load public zero-seed vector</button></details>
    </div><div class="z-inset p-3">
      <h3 class="z-title font-semibold">Derived account</h3><p id="banano-empty" class="z-muted">No account derived yet.</p>
      <dl id="banano-result" hidden><dt>Banano address · public</dt><dd id="banano-address" class="z-mono"></dd><dt>Public key</dt><dd id="banano-public-key" class="z-mono"></dd><dt>Index</dt><dd id="banano-derived-index"></dd></dl>
      <details id="banano-private" hidden><summary>Reveal account private key</summary><p class="z-mono" id="banano-private-key"></p></details>
      <div class="suite-actions"><button class="z-btn" id="banano-copy" disabled>Copy public address</button><button class="z-btn" id="banano-card" disabled>Download public address card</button></div>
      <p class="z-muted text-xs">The public card never contains the seed/private key. There is no automatic storage. Leaving this tab loses this session; downloaded files are not erased by clearing.</p>
    </div></div>
    <div id="banano-monkey-panel"></div>
    <section class="z-inset p-3 mt-4"><h3 class="z-title font-semibold">Authenticated encrypted file</h3><p class="z-muted text-sm">This stores the legacy seed and index. Use a unique passphrase; PBKDF2-SHA256 (600,000 iterations), random 16-byte salt, AES-256-GCM and random 12-byte IV. This configuration is not a CMVP certificate.</p>
      <label for="banano-password">File passphrase (12–1024 characters for export)</label><input class="z-inset w-full p-2" id="banano-password" type="password" autocomplete="new-password" maxlength="1024">
      <div class="suite-actions"><button class="z-btn" id="banano-export" disabled>Download encrypted .bananovault</button></div>
      <label for="banano-file">Import .bananovault (16 KiB maximum; authenticated before replacement)</label><input id="banano-file" type="file" accept=".bananovault,text/plain">
    </section><p class="z-inset p-3 mt-4" id="banano-status" role="status" aria-live="polite">Ready. No keys generated.</p>
  </section>`;
  const $ = (id) => container.querySelector('#' + id);
  let result = null, seed = '', revision = 0, disposed = false, busy = false, miner = null;
  const timers = new Set(), urls = new Set();
  function report(text) { if (!disposed) $('banano-status').textContent = text; }
  function controls() {
    for (const id of ['banano-copy', 'banano-card', 'banano-export']) $(id).disabled = busy || !result;
    $('banano-derive').disabled = busy;
  }
  function render() {
    $('banano-result').hidden = $('banano-private').hidden = !result;
    $('banano-empty').hidden = !!result; $('banano-private').open = false;
    $('banano-address').textContent = result?.address ?? '';
    $('banano-public-key').textContent = result?.publicKey ?? '';
    $('banano-private-key').textContent = result?.privateKey ?? '';
    $('banano-derived-index').textContent = result ? String(result.index) : '';
    miner?.preview(result?.address);
    controls();
  }
  function invalidate() { revision++; busy = false; result = null; seed = ''; render(); }
  function inputIndex() {
    const value = $('banano-index').value;
    if (!/^(0|[1-9][0-9]{0,9})$/u.test(value)) throw new Error('Enter a whole, nonnegative account index.');
    return validateIndex(Number(value));
  }
  function derive() {
    invalidate();
    try { const value = $('banano-seed').value; result = deriveBanano(value, inputIndex()); seed = value.toUpperCase(); render(); report('Derived one checksummed Banano account locally. Offline MonKey preview uses pinned-source selection; live service traits/balances are not verified.'); }
    catch (error) { report('Derivation refused. ' + error.message); }
  }
  function clear() {
    invalidate(); miner?.clear(); $('banano-seed').value = $('banano-password').value = $('banano-file').value = '';
    $('banano-index').value = '0'; $('banano-reveal').checked = false; $('banano-seed').type = 'password';
    report('Session cleared. JavaScript cannot promise erasure of immutable strings or downloaded files.');
  }
  function download(text, name, type) {
    const url = URL.createObjectURL(new Blob([text], { type })); urls.add(url);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click();
    const timer = setTimeout(() => { URL.revokeObjectURL(url); urls.delete(url); timers.delete(timer); }, 30000); timers.add(timer);
  }
  for (const id of ['banano-seed', 'banano-index']) $(id).addEventListener('input', () => { invalidate(); report('Inputs changed; previous result and pending file operation invalidated.'); });
  $('banano-password').addEventListener('input', () => { revision++; busy = false; controls(); });
  $('banano-reveal').addEventListener('change', () => { $('banano-seed').type = $('banano-reveal').checked ? 'text' : 'password'; });
  $('banano-derive').addEventListener('click', derive);
  $('banano-random').addEventListener('click', () => { clear(); $('banano-seed').value = randomBananoSeed(); derive(); });
  $('banano-fixture').addEventListener('click', () => { clear(); $('banano-seed').value = '0'.repeat(64); derive(); report('PUBLIC zero-seed protocol fixture. Its keys are known to everyone; never fund it.'); });
  $('banano-clear').addEventListener('click', clear);
  $('banano-copy').addEventListener('click', async () => {
    const run = revision, address = result?.address; if (!address) return;
    try { await navigator.clipboard.writeText(address); if (run === revision) report('Copied public address only.'); }
    catch { if (run === revision) report('Clipboard unavailable. Select the public address manually.'); }
  });
  $('banano-card').addEventListener('click', () => {
    if (!result || busy) return;
    const { address, publicKey, index } = result;
    download(JSON.stringify({ schema: 1, type: 'banano-public-address', address, publicKey, index, warning: 'Research only; no balance or custody assurance.' }, null, 2) + '\n', 'banano-public-address.json', 'application/json');
    report('Public address download requested. No seed/private key included; verify the saved file.');
  });
  $('banano-export').addEventListener('click', async () => {
    if (!result || busy) return;
    const run = ++revision, payload = { schema: 1, seed, index: result.index }, password = $('banano-password').value; busy = true; controls();
    try {
      const text = await encryptBananoVault(payload, password); if (disposed || run !== revision) return;
      download(text + '\n', 'banano-research.bananovault', 'text/plain;charset=utf-8'); $('banano-password').value = '';
      report('Encrypted download requested, not proof of a backup. Verify the saved file/passphrase. Nothing was written to browser storage.');
    } catch (error) { if (!disposed && run === revision) report('Export refused. ' + error.message); }
    finally { if (!disposed && run === revision) { busy = false; controls(); } }
  });
  $('banano-file').addEventListener('change', async () => {
    const file = $('banano-file').files[0]; if (!file) return;
    const run = ++revision, password = $('banano-password').value; busy = true; controls(); report('Authenticating file before replacing the session…');
    try {
      if (file.size > MAX_BANANO_FILE_BYTES) throw new Error('Import limit is 16 KiB.');
      const text = await file.text(); if (disposed || run !== revision) return;
      const payload = await decryptBananoVault(text, password); if (disposed || run !== revision) return;
      const next = deriveBanano(payload.seed, payload.index);
      seed = payload.seed; result = next; $('banano-seed').value = seed; $('banano-index').value = String(payload.index);
      $('banano-password').value = ''; $('banano-reveal').checked = false; $('banano-seed').type = 'password'; render();
      report('Authenticated and re-derived one account. Session replaced in memory only.');
    } catch (error) { if (!disposed && run === revision) report('Import refused; session unchanged. ' + error.message); }
    finally { if (!disposed && run === revision) { busy = false; $('banano-file').value = ''; controls(); } }
  });
  miner = mountMiner($('banano-monkey-panel'), { onChooseAccount(nextSeed, index) { invalidate(); $('banano-seed').value = nextSeed; $('banano-index').value = String(index); derive(); } });
  window.addEventListener('pagehide', clear);
  return () => { clear(); miner.dispose(); disposed = true; window.removeEventListener('pagehide', clear); for (const timer of timers) clearTimeout(timer); for (const url of urls) URL.revokeObjectURL(url); container.replaceChildren(); };
}
