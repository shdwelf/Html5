import { deriveBanano, randomBananoSeed } from './banano-core.mjs';
import { ACCESSORIES, probability } from '../../src/lib/monkey/accessories.ts';
import { accessoriesFor, monkeySvg } from '../../src/lib/monkey/generate.ts';
import { filterProbability, SOURCE_DEFAULT_SERVICE_SEED } from '../../src/lib/monkey/protocol.ts';

/** Uses the EXISTING account derivation and offline drawing, not another wallet generator. */
export function mountMiner(container, { onChooseAccount }) {
  container.innerHTML = `<section id="banano-miner" class="z-inset p-3 mt-4">
    <h3 class="z-title font-semibold">MonKey rare-attribute miner · offline</h3>
    <p class="z-muted text-sm">Search real throwaway accounts for selected accessories. Trait selection ports the pinned Appditto Go algorithm, including its discrete 8/12-bit odds. Offline SVG is independently drawn, <strong>not Appditto artwork</strong>. The live service can use a different configuration seed or vanity overrides: live-service matches are not verified.</p>
    <div class="banano-grid"><div><label for="monkey-targets">Target accessories (multiple selections allowed)</label><select id="monkey-targets" class="z-inset w-full p-2" multiple size="7"></select>
      <label for="monkey-mode">Match rule</label><select id="monkey-mode" class="z-inset p-2"><option value="any">Any selected accessory</option><option value="all">All selected accessories</option></select>
      <label for="monkey-limit">Candidate limit (1–20,000; also stops after 120 seconds or 20 matches)</label><input id="monkey-limit" class="z-inset p-2" type="number" min="1" max="20000" step="1" value="5000">
      <details><summary>Service configuration, not a wallet seed</summary><label for="monkey-service-seed">Public source-default MONKEY_SEED</label><input id="monkey-service-seed" class="z-inset w-full p-2" value="${SOURCE_DEFAULT_SERVICE_SEED}" maxlength="256" autocomplete="off"><p class="z-muted text-xs">This is a rendering configuration string, not a Banano private seed. A different live-service seed cannot be inferred or promised here.</p></details>
      <p id="monkey-odds" class="z-muted text-sm"></p>
      <div class="suite-actions"><button class="z-btn" id="monkey-start">Mine rare attributes</button><button class="z-btn" id="monkey-stop" disabled>Stop mining</button><button class="z-btn" id="monkey-clear">Clear mining session</button></div>
    </div><figure class="monkey-preview"><div id="monkey-preview"></div><figcaption id="monkey-preview-label">Derive an account above to see its offline SVG.</figcaption></figure></div>
    <p id="monkey-status" role="status" aria-live="polite">Ready. No candidates searched.</p><div id="monkey-results" class="monkey-results"></div>
    <p class="z-muted text-xs">Winning seeds remain in this tab's memory only. Select a winner to use the existing encrypted .bananovault export above. No mining result is automatically written to Files, browser storage or chat. Changing tabs clears the session.</p>
  </section>`;
  const $ = id => container.querySelector('#monkey-' + id);
  for (const a of [...ACCESSORIES].sort((a, b) => probability(a) - probability(b))) {
    const option = document.createElement('option'); option.value = a.id;
    option.textContent = `${a.name} · ${a.category} · about 1 in ${Math.round(1 / probability(a))}`;
    option.selected = a.id === 'flamethrower'; $('targets').append(option);
  }
  let running = false, revision = 0, frame = 0, disposed = false, hits = [], checked = 0, currentAddress = '';
  const selected = () => ACCESSORIES.filter(a => [...$('targets').selectedOptions].some(option => option.value === a.id));
  const report = text => { if (!disposed) $('status').textContent = text; };
  function odds() {
    const chance = filterProbability(selected(), $('mode').value);
    $('odds').textContent = chance ? `Pinned-model chance per candidate: about 1 in ${Math.round(1 / chance)}. Not a guarantee or live-service certificate.` : 'No possible match: select targets, and use Any when choosing alternatives within the same category.';
    $('start').disabled = running || !chance; return chance;
  }
  function stop(message) { revision++; running = false; cancelAnimationFrame(frame); $('stop').disabled = true; odds(); if (message) report(message); }
  function preview(address) {
    currentAddress = address || ''; const svg = $('preview'); svg.replaceChildren();
    if (!address) { $('preview-label').textContent = 'Derive an account above to see its offline SVG.'; return; }
    try {
      svg.innerHTML = monkeySvg(address, 240, $('service-seed').value);
      $('preview-label').textContent = 'Independent offline art · ' + accessoriesFor(address, $('service-seed').value).map(a => a.name).join(', ');
    } catch (error) { $('preview-label').textContent = 'Preview refused: ' + error.message; }
  }
  function rows() {
    $('results').replaceChildren();
    for (const hit of hits) {
      const card = document.createElement('article'); card.className = 'z-inset p-3';
      const image = document.createElement('div'); image.innerHTML = monkeySvg(hit.account.address, 140, hit.serviceSeed);
      const label = document.createElement('p'); label.textContent = hit.traits.map(a => a.name).join(' · ');
      const address = document.createElement('p'); address.className = 'z-mono'; address.textContent = hit.account.address;
      const choose = document.createElement('button'); choose.className = 'z-btn'; choose.textContent = 'Use winner for encrypted export';
      choose.onclick = () => { stop(); onChooseAccount(hit.seed, hit.account.index); preview(hit.account.address); report('Winner selected above. Use a unique passphrase and the existing encrypted-file export. No plaintext key download.'); };
      card.append(image, label, address, choose); $('results').append(card);
    }
  }
  function clear() { stop(); hits = []; checked = 0; rows(); report('Mining session cleared; downloaded files are not erased.'); }
  $('start').onclick = () => {
    if (!odds() || running) return;
    const limit = Number($('limit').value);
    if (!Number.isInteger(limit) || limit < 1 || limit > 20000) { report('Refused: candidate limit must be 1–20,000.'); return; }
    stop(); hits = []; checked = 0; rows(); running = true; odds(); $('stop').disabled = false;
    const token = revision, chosen = new Set(selected().map(a => a.id)), mode = $('mode').value, serviceSeed = $('service-seed').value, started = performance.now();
    const slice = () => {
      if (disposed || !running || revision !== token) return;
      try {
        for (let n = 0; n < 4 && checked < limit && hits.length < 20 && performance.now() - started < 120000; n++) {
          const seed = randomBananoSeed(), account = deriveBanano(seed, 0), traits = accessoriesFor(account.address, serviceSeed); checked++;
          const matched = traits.filter(a => chosen.has(a.id));
          if (mode === 'any' ? matched.length > 0 : matched.length === chosen.size) hits.push({ seed, account, traits, serviceSeed });
        }
        rows(); report(`Checked ${checked} of ${limit} candidate(s); ${hits.length} matching account(s). No network or persistence.`);
        if (checked >= limit || hits.length >= 20 || performance.now() - started >= 120000) { stop(); report(`Mining finished: ${checked} candidate(s), ${hits.length} match(es). Results are under the selected source configuration, not verified live traits.`); }
        else frame = requestAnimationFrame(slice);
      } catch (error) { stop(); report('Mining stopped: ' + error.message); }
    };
    frame = requestAnimationFrame(slice);
  };
  $('stop').onclick = () => stop(`Mining stopped after ${checked} candidate(s); no later candidate can commit.`);
  $('clear').onclick = clear;
  for (const id of ['targets', 'mode', 'limit', 'service-seed']) $(id).addEventListener('input', () => { clear(); odds(); if (id === 'service-seed' && currentAddress) preview(currentAddress); });
  odds();
  return { preview, clear, dispose() { stop(); disposed = true; hits = []; currentAddress = ''; container.replaceChildren(); } };
}
