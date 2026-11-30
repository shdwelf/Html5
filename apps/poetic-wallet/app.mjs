import { MAX_FILE_BYTES, MAX_RECORDS, decryptVault, encryptVault, mineHaiku, poemFor, validateMnemonic } from './core.mjs';
const $ = (id) => document.getElementById(id), names = { research: 'Haiku Research', 'zen-wallet': 'Zen Wallet (legacy alias)', 'bip39-haiku': 'BIP-39 Haiku (legacy alias)', haikuie: 'Haikuie (legacy alias)' };
$('app-title').textContent = names[document.body.dataset.variant] ?? 'Poetic Mnemonic Research';
let records = [], candidate = null, revision = 0, controller = null, busy = false;
const status = (message) => { $('status').textContent = message; };
function controls() { $('mine').disabled = busy || !$('research-ack').checked; $('cancel').disabled = !busy; $('export').disabled = busy || !records.length; $('keep').disabled = busy || !candidate || records.some((row) => row.mnemonic === candidate); $('public-vector').disabled = busy; }
function invalidate() { revision++; controller?.abort(); controller = null; busy = false; controls(); }
function renderCandidate() {
  $('candidate').hidden = !candidate;
  $('poem').textContent = candidate ? (poemFor(candidate)?.join('\n') ?? 'Public BIP-39 checksum test vector — not a haiku.') : '';
  $('mnemonic').textContent = candidate ?? ''; $('candidate').querySelector('details').open = false; controls();
}
function render() {
  $('records').replaceChildren(); $('record-count').textContent = `${records.length} / ${MAX_RECORDS}`;
  if (!records.length) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = 'Nothing retained in this session.'; $('records').append(empty); }
  records.forEach((row, index) => {
    const div = document.createElement('article'); div.className = 'record';
    const title = document.createElement('strong'); title.textContent = `Session record ${index + 1}`;
    const poem = document.createElement('p'); poem.className = 'poetic-lines'; poem.textContent = poemFor(row.mnemonic)?.join('\n') ?? 'Valid BIP-39 test/research mnemonic; no heuristic 5–7–5 split.';
    const detail = document.createElement('details'), summary = document.createElement('summary'), seed = document.createElement('p'); summary.textContent = 'Reveal mnemonic'; seed.className = 'mono'; seed.textContent = row.mnemonic; detail.append(summary, seed);
    const remove = document.createElement('button'); remove.textContent = 'Remove'; remove.addEventListener('click', () => { invalidate(); records.splice(index, 1); render(); status('Record removed from this session. Existing downloaded files are not changed.'); });
    div.append(title, poem, detail, remove); $('records').append(div);
  }); controls();
}
function clear() { invalidate(); records = []; candidate = null; $('passphrase').value = ''; $('vault-file').value = ''; renderCandidate(); render(); status('Session cleared and locked. JavaScript cannot guarantee erasure of immutable strings or previously downloaded files.'); }
$('research-ack').addEventListener('change', () => { invalidate(); candidate = null; renderCandidate(); });
$('grammar').addEventListener('change', () => { invalidate(); candidate = null; renderCandidate(); status('Search settings changed. Previous candidate invalidated.'); });
$('passphrase').addEventListener('input', () => { invalidate(); status('Passphrase changed. Pending import/export cancelled; no passphrase is stored.'); });
$('mine').addEventListener('click', async () => {
  if (!$('research-ack').checked) return;
  invalidate(); const run = revision; controller = new AbortController(); busy = true; candidate = null; renderCandidate(); status('Searching locally; bounded to 10,000 attempts / 5 seconds.');
  try {
    const result = await mineHaiku({ signal: controller.signal, grammar: $('grammar').checked, onProgress: (attempts) => { if (run === revision) status(`Searched ${attempts} candidates locally…`); } });
    if (run !== revision) return;
    if (result.found) { candidate = result.mnemonic; renderCandidate(); status(`Found a checksum-valid, heuristic 5–7–5 candidate after ${result.attempts} attempts. Remaining entropy is unmeasured: not for funds.`); }
    else status(`Stopped after ${result.attempts} attempts. No match in this bounded run; you may explicitly start another.`);
  } catch (error) { if (run === revision) status(error.name === 'AbortError' ? 'Search cancelled.' : error.message); }
  finally { if (run === revision) { busy = false; controller = null; controls(); } }
});
$('cancel').addEventListener('click', () => { invalidate(); candidate = null; renderCandidate(); status('Pending work cancelled. Late results cannot enter the session.'); });
$('public-vector').addEventListener('click', async () => {
  invalidate(); const run = revision;
  const value = await validateMnemonic('abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about');
  if (run !== revision) return;
  candidate = value; renderCandidate(); status('PUBLIC zero-entropy BIP-39 test fixture loaded. Everyone knows this mnemonic. Never use it for funds.');
});
$('keep').addEventListener('click', () => {
  if (!candidate || busy) return;
  if (records.length >= MAX_RECORDS) return status('The session limit is 20 records. Export and remove records first.');
  if (records.some((row) => row.mnemonic === candidate)) return;
  records.push({ mnemonic: candidate }); candidate = null; renderCandidate(); render(); status('Retained in memory only. Export an encrypted file before leaving; nothing was written to browser storage.');
});
$('lock').addEventListener('click', clear);
$('export').addEventListener('click', async () => {
  if (!records.length || busy) return;
  invalidate(); const run = revision, password = $('passphrase').value, payload = { schema: 1, records: records.map((row) => ({ ...row })) }; busy = true; controls();
  try {
    const encrypted = await encryptVault(payload, password); if (run !== revision) return;
    const url = URL.createObjectURL(new Blob([encrypted + '\n'], { type: 'text/plain;charset=utf-8' })), anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'poetic-research.haikuvault'; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    $('passphrase').value = ''; status('Encrypted download requested, not proof of a saved backup. Verify the saved file and passphrase. Choose on-device storage to avoid a cloud provider.');
  } catch (error) { if (run === revision) status(`Export refused. ${error.message}`); }
  finally { if (run === revision) { busy = false; controls(); } }
});
$('vault-file').addEventListener('change', async () => {
  const file = $('vault-file').files[0]; if (!file) return;
  invalidate(); const run = revision, password = $('passphrase').value; busy = true; controls(); status('Authenticating selected file before changing session records…');
  try {
    if (file.size > MAX_FILE_BYTES) throw new Error('Vault imports are limited to 64 KiB.');
    const input = await file.text(); if (run !== revision) return;
    const next = await decryptVault(input, password); if (run !== revision) return;
    records = next.records; candidate = null; renderCandidate(); render(); $('passphrase').value = ''; status(`Authenticated and validated ${records.length} records. Replaced session in memory only. No cookie or existing backup was changed.`);
  } catch (error) { if (run === revision) status(`Import refused; session unchanged. ${error.message}`); }
  finally { if (run === revision) { busy = false; $('vault-file').value = ''; controls(); } }
});
window.addEventListener('pagehide', clear);
window.addEventListener('pageshow', (event) => { if (event.persisted) clear(); });
render(); controls();

if (globalThis.webxdc) { const back = document.querySelector('header a'); if (back) { back.removeAttribute('href'); back.textContent = 'STANDALONE OFFLINE ARCHIVE'; } }
