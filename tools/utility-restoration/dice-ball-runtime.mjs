/** Authored DOM/session adapter. All imported answers are rendered as text. */
export function installDiceBall({ core, view, pristine }) {
  const byId = id => document.getElementById(id);
  const timers = { roll: null, ball: null }, urls = new Map();
  let active = true, suspended = false, userPaused = false, selected = 6;
  const animating = () => active && !suspended && !userPaused && !document.hidden;
  function message(text, error = false) {
    const node = byId('dice-feedback');
    node.textContent = text;
    node.dataset.error = String(error);
  }
  function clearTimer(kind) { clearTimeout(timers[kind]); timers[kind] = null; }
  function attempt(fn) {
    try { return fn(); }
    catch (error) { message('Refused: ' + error.message, true); return null; }
  }
  function renderTags(state) {
    const container = byId('custom-tags');
    container.replaceChildren();
    if (!state.custom.length) {
      const hint = document.createElement('span');
      hint.textContent = 'No custom answers added.';
      container.append(hint);
    }
    state.custom.forEach((answer, index) => {
      const tag = document.createElement('span'), button = document.createElement('button');
      tag.className = 'tag';
      tag.append(document.createTextNode(answer));
      button.type = 'button'; button.className = 'remove-tag'; button.textContent = '×';
      button.setAttribute('aria-label', `Remove custom answer ${index + 1}`);
      button.addEventListener('click', () => attempt(() => {
        // Detached/old-mode controls must not remove a new row or clear its timer.
        if (!button.isConnected || core.snapshot().mode !== state.mode) return;
        core.removeCustom(state.mode, index); clearTimer('ball'); refresh(); message('Custom answer removed. Pending oracle cancelled.');
      }));
      tag.append(button); container.append(tag);
    });
  }
  function renderHistory(state) {
    const wrapper = byId('history-wrapper');
    wrapper.replaceChildren();
    if (!state.history.length) {
      const empty = document.createElement('div'); empty.className = 'empty-history';
      empty.textContent = 'No rolls yet. Roll the dice or shake the 8-ball to begin.';
      wrapper.append(empty); return;
    }
    const table = document.createElement('table'), head = table.createTHead().insertRow(), body = table.createTBody();
    table.className = 'history-table';
    const labels = ['Time', 'Type', 'Detail', 'Roll', 'Oracle'];
    for (const label of labels) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = label; head.append(th); }
    for (const entry of state.history) {
      const row = body.insertRow(), dice = entry.type === 'dice';
      const values = [entry.timestamp, dice ? 'Dice' : '8-Ball', dice ? entry.diceType : entry.mode, dice ? entry.result : '—', dice ? '—' : entry.answer];
      values.forEach((value, index) => {
        const cell = row.insertCell(); cell.dataset.label = labels[index]; cell.textContent = String(value);
        if (index === 3 && dice) cell.className = 'roll-val';
        if (index === 4 && !dice) { cell.className = 'ball-answer'; cell.title = entry.answer; }
      });
    }
    wrapper.append(table);
  }
  function refresh() {
    const state = core.snapshot(), odds = core.odds(state.lastRoll?.sides ?? selected);
    byId('stat-rolls').textContent = String(state.count);
    byId('stat-avg').textContent = state.average.toFixed(1);
    byId('stat-ev').textContent = core.odds(selected).expected.toFixed(1);
    byId('stat-odds').textContent = `1/${odds.sides} (${odds.percent.toFixed(1)}%)`;
    const result = byId('dice-result-text'); result.replaceChildren();
    if (state.pendingRoll) result.textContent = 'Rolling…';
    else if (state.lastRoll) {
      const value = document.createElement('span'); value.className = 'result-value'; value.textContent = String(state.lastRoll.result);
      result.append(document.createTextNode('Result: '), value);
    } else result.textContent = 'Ready to roll';
    byId('roll-btn').disabled = Boolean(state.pendingRoll) || suspended || !active;
    byId('ball').classList.toggle('shake-animation', Boolean(state.pendingBall));
    byId('ball').setAttribute('aria-disabled', String(Boolean(state.pendingBall) || suspended || !active));
    byId('ball-text').textContent = state.pendingBall ? '…' : state.lastBall?.answer ?? '8';
    for (const mode of ['standard', 'hacker']) {
      byId('mode-' + mode).classList.toggle('active', state.mode === mode);
      byId('mode-' + mode).setAttribute('aria-pressed', String(state.mode === mode));
    }
    renderTags(state); renderHistory(state);
  }
  function resumeVisuals() { userPaused = false; if (!suspended && active) view.resume(); }
  function roll() {
    if (!active || suspended || document.hidden) return;
    attempt(() => {
      const value = core.sides(byId('dice-type').value), pending = core.beginRoll(value);
      if (!pending) return;
      selected = value;
      try { resumeVisuals(); view.roll(value, pending.result); }
      catch (error) { core.cancelRoll(); view.stopMotion(); refresh(); throw error; }
      refresh(); message('Rolling a toy random result; the mesh does not determine the outcome.');
      const timer = setTimeout(() => {
        if (timers.roll !== timer) return;
        timers.roll = null;
        if (!active || suspended || document.hidden) return;
        const record = core.finishRoll(pending.token);
        if (!record) return;
        view.settle(record.result); refresh(); message(`D${value} completed: ${record.result}.`);
      }, 1200);
      timers.roll = timer;
    });
  }
  function changeDice() {
    attempt(() => {
      const value = core.sides(byId('dice-type').value);
      clearTimer('roll'); core.cancelRoll(); view.stopMotion(); selected = value;
      view.create(value); resumeVisuals(); refresh(); message(`D${value} selected. Pending roll cancelled; previous completed statistics retained.`);
    });
  }
  function resetDiceStats() {
    clearTimer('roll'); core.resetStats(); view.stopMotion(); refresh();
    message('Dice statistics reset; pending roll cancelled. Completed history is retained.');
  }
  function shake() {
    if (!active || suspended || document.hidden) return;
    attempt(() => {
      const pending = core.beginBall(); if (!pending) return;
      refresh(); message('Entertainment only: selecting from the current answer pool.');
      const timer = setTimeout(() => {
        if (timers.ball !== timer) return;
        timers.ball = null;
        if (!active || suspended || document.hidden) return;
        if (!core.finishBall(pending.token)) return;
        refresh(); message('Oracle answer recorded; not a prediction or advice.');
      }, 600);
      timers.ball = timer;
    });
  }
  function setMode(mode) {
    attempt(() => {
      core.setMode(mode); if (!core.snapshot().pendingBall) clearTimer('ball'); refresh(); message(`${mode} mode selected; no live group or oracle service is contacted.`);
    });
  }
  function addAnswers() {
    attempt(() => {
      core.addCustom(byId('custom-input').value); clearTimer('ball'); byId('custom-input').value = '';
      refresh(); message('Custom answers added in memory. Exact duplicates ignored; pending oracle cancelled.');
    });
  }
  function clearAnswers() {
    core.clearCustom(); clearTimer('ball'); refresh(); message('Current mode custom answers cleared; pending oracle cancelled.');
  }
  function stop() {
    clearTimer('roll'); clearTimer('ball'); core.cancelAll(); userPaused = true; view.pause(); refresh();
    message('Animations and pending results stopped. Completed statistics/history retained.');
  }
  function clearHistory() {
    clearTimer('roll'); clearTimer('ball'); core.clearHistory(); view.stopMotion(); refresh();
    message('History cleared; both pending results cancelled. Dice statistics are separate.');
  }
  function download(content, type, name) {
    const blob = new Blob([content], { type }), url = URL.createObjectURL(blob), link = document.createElement('a');
    const release = () => { if (urls.has(url)) { clearTimeout(urls.get(url)); URL.revokeObjectURL(url); urls.delete(url); } };
    urls.set(url, setTimeout(release, 3000));
    link.href = url; link.download = name; document.body.append(link);
    try { link.click(); } finally { link.remove(); }
  }
  function exportHistory() {
    attempt(() => {
      if (!core.snapshot().history.length) { message('No history to export.'); return; }
      download(core.csv(), 'text/csv;charset=utf-8', 'dice-8ball-history.csv');
      message('Plaintext CSV download requested. Includes current history; formula starts are apostrophe-escaped.');
    });
  }
  function downloadSelf() {
    attempt(() => { download(pristine, 'text/html;charset=utf-8', 'dice-8ball-local.html'); message('Offline HTML download requested; history/custom answers are NOT included.'); });
  }
  function fallback(reason = 'CSS rendering selected') {
    if (!active) return;
    clearTimer('roll'); core.cancelRoll(); view.fallback(); refresh(); message(reason + '. Decorative cube only; text result is authoritative. Reload to retry WebGL.');
  }
  function suspend(dispose = false) {
    suspended = true; clearTimer('roll'); clearTimer('ball'); core.cancelAll(); view.pause(); refresh();
    if (dispose) {
      active = false; view.dispose();
      for (const [url, timer] of urls) { clearTimeout(timer); URL.revokeObjectURL(url); }
      urls.clear();
    }
  }
  function init() {
    const events = [
      ['dice-type', 'change', changeDice], ['roll-btn', 'click', roll], ['dice-reset', 'click', resetDiceStats],
      ['mode-standard', 'click', () => setMode('standard')], ['mode-hacker', 'click', () => setMode('hacker')],
      ['ball', 'click', shake], ['answers-add', 'click', addAnswers], ['answers-clear', 'click', clearAnswers],
      ['history-clear', 'click', clearHistory], ['history-export', 'click', exportHistory],
      ['dice-stop', 'click', stop], ['dice-self', 'click', downloadSelf], ['dice-css', 'click', () => fallback()],
    ];
    for (const [id, event, handler] of events) byId(id).addEventListener(event, handler);
    byId('ball').addEventListener('keydown', event => { if (!event.repeat && ['Enter', ' '].includes(event.key)) { event.preventDefault(); shake(); } });
    byId('dice-canvas').addEventListener('webglcontextlost', event => { event.preventDefault(); if (active && !suspended) fallback('WebGL context lost; switched to CSS'); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) suspend();
      else if (active) { suspended = false; if (!userPaused) view.resume(); refresh(); message('Visible again; pending results were cancelled, not replayed.'); }
    });
    window.addEventListener('pagehide', event => suspend(!event.persisted));
    window.addEventListener('pageshow', event => { if (event.persisted && active) { suspended = false; if (!userPaused) view.resume(); refresh(); } });
    try {
      view.init(); refresh();
      message('Local review ready. Math.random toy results; no storage, network, wagering, predictions or cryptographic use.');
    } catch (error) {
      active = false; core.cancelAll(); view.pause(); refresh();
      message('Initialization refused: ' + error.message, true);
    }
  }
  return Object.freeze({ init, animating, roll, changeDice, resetDiceStats, shake, setMode, addAnswers, clearAnswers, stop, clearHistory, exportHistory, downloadSelf, fallback, refresh });
}
