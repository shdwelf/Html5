/** Authored DOM/session adapter. All imported answers/translations are text. */
export function installDiceBall({ core, view, pristine, i18n }) {
  const byId = id => document.getElementById(id), t = i18n.text;
  const timers = { roll: null, ball: null }, urls = new Map();
  let active = true, suspended = false, userPaused = false, selected = 6, feedback = null;
  const animating = () => active && !suspended && !userPaused && !document.hidden;
  // Only authored descriptors use translation keys. User/source strings never
  // become keys/markup, and an already displayed message changes with the UI.
  function renderMessage() {
    if (!feedback) return;
    const values = Object.fromEntries(Object.entries(feedback.values).map(([name, value]) => [name,
      value && typeof value === 'object' && Object.hasOwn(value, 'translationKey') ? t(value.translationKey, value.values ?? {}) : value]));
    const node = byId('dice-feedback'); node.textContent = t(feedback.key, values); node.dataset.error = String(feedback.error);
  }
  function message(key, values = {}, error = false) { feedback = { key, values, error }; renderMessage(); }
  function problem(error) {
    return typeof error?.code === 'string' && error.code.startsWith('error.') && i18n.has(error.code)
      ? { translationKey: error.code, values: error.values ?? {} }
      : { translationKey: 'error.browser', values: { detail: String(error?.message ?? error).slice(0, 512) } };
  }
  function clearTimer(kind) { clearTimeout(timers[kind]); timers[kind] = null; }
  function attempt(fn) {
    try { return fn(); }
    catch (error) { message('feedback.refused', { reason: problem(error) }, true); return null; }
  }
  function renderTags(state) {
    const container = byId('custom-tags'); container.replaceChildren();
    if (!state.custom.length) {
      const hint = document.createElement('span'); hint.textContent = t('custom.empty'); container.append(hint);
    }
    state.custom.forEach((answer, index) => {
      const tag = document.createElement('span'), button = document.createElement('button'), text = document.createElement('bdi');
      tag.className = 'tag'; text.textContent = answer; text.dir = 'auto'; tag.append(text);
      button.type = 'button'; button.className = 'remove-tag'; button.textContent = '×';
      button.setAttribute('aria-label', t('custom.remove', { index: index + 1 }));
      button.addEventListener('click', () => attempt(() => {
        // Detached/old-mode controls must not remove a new row or clear its timer.
        if (!button.isConnected || core.snapshot().mode !== state.mode) return;
        core.removeCustom(state.mode, index); clearTimer('ball'); refresh(); message('feedback.removed');
      }));
      tag.append(button); container.append(tag);
    });
  }
  function renderHistory(state) {
    const wrapper = byId('history-wrapper'); wrapper.replaceChildren();
    if (!state.history.length) {
      const empty = document.createElement('div'); empty.className = 'empty-history'; empty.textContent = t('history.empty');
      wrapper.append(empty); return;
    }
    const table = document.createElement('table'), head = table.createTHead().insertRow(), body = table.createTBody();
    table.className = 'history-table';
    const labels = ['time', 'type', 'detail', 'roll', 'oracle'].map(key => t('history.' + key));
    for (const label of labels) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = label; head.append(th); }
    for (const entry of state.history) {
      const row = body.insertRow(), dice = entry.type === 'dice';
      const values = [entry.timestamp, t(dice ? 'history.dice' : 'history.ball'), dice ? entry.diceType : t('mode.value.' + entry.mode), dice ? entry.result : '—', dice ? '—' : entry.answer];
      values.forEach((value, index) => {
        const cell = row.insertCell(); cell.dataset.label = labels[index]; cell.textContent = String(value); cell.dir = 'auto';
        if (index === 0) { cell.lang = 'en'; cell.dir = 'ltr'; }
        if (index === 3 && dice) cell.className = 'roll-val';
        if (index === 4 && !dice) { cell.className = 'ball-answer'; cell.title = entry.answer; }
      });
    }
    wrapper.append(table);
  }
  function refresh() {
    const state = core.snapshot(), odds = core.odds(state.lastRoll?.sides ?? selected);
    byId('stat-rolls').textContent = String(state.count);
    byId('stat-avg').textContent = i18n.number(state.average);
    byId('stat-ev').textContent = i18n.number(core.odds(selected).expected);
    byId('stat-odds').textContent = t('stat.ratio', { faces: odds.sides, percent: i18n.number(odds.percent) });
    const result = byId('dice-result-text'); result.replaceChildren();
    if (state.pendingRoll) result.textContent = t('die.rolling');
    else if (state.lastRoll) {
      const value = document.createElement('span'); value.className = 'result-value'; value.textContent = String(state.lastRoll.result);
      result.append(document.createTextNode(t('die.result')), value);
    } else result.textContent = t('die.ready');
    byId('roll-btn').disabled = Boolean(state.pendingRoll) || suspended || !active;
    byId('dice-language').disabled = !active;
    byId('ball').classList.toggle('shake-animation', Boolean(state.pendingBall));
    byId('ball').setAttribute('aria-disabled', String(Boolean(state.pendingBall) || suspended || !active));
    byId('ball-text').textContent = state.pendingBall ? '…' : state.lastBall?.answer ?? '8'; byId('ball-text').dir = 'auto';
    for (const mode of ['standard', 'hacker']) {
      byId('mode-' + mode).classList.toggle('active', state.mode === mode);
      byId('mode-' + mode).setAttribute('aria-pressed', String(state.mode === mode));
    }
    renderTags(state); renderHistory(state);
  }
  function localize() {
    document.documentElement.lang = i18n.language; document.documentElement.dir = i18n.direction;
    document.title = t('page.title'); byId('dice-language').value = i18n.language;
    for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
    for (const attribute of ['aria-label', 'placeholder']) for (const node of document.querySelectorAll('[data-i18n-' + attribute + ']')) {
      node.setAttribute(attribute, t(node.getAttribute('data-i18n-' + attribute)));
    }
    renderMessage(); refresh();
  }
  function changeLanguage() {
    if (!active) return;
    if (!i18n.select(byId('dice-language').value)) { byId('dice-language').value = i18n.language; return; }
    // Presentation only. Do not restart/cancel RNG, timers, input, history or URLs.
    localize();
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
      refresh(); message('feedback.rolling');
      const timer = setTimeout(() => {
        if (timers.roll !== timer) return;
        timers.roll = null;
        if (!active || suspended || document.hidden) return;
        const record = core.finishRoll(pending.token);
        if (!record) return;
        view.settle(record.result); refresh(); message('feedback.completed', { faces: value, result: record.result });
      }, 1200);
      timers.roll = timer;
    });
  }
  function changeDice() {
    attempt(() => {
      const value = core.sides(byId('dice-type').value);
      clearTimer('roll'); core.cancelRoll(); view.stopMotion(); selected = value;
      view.create(value); resumeVisuals(); refresh(); message('feedback.selected', { faces: value });
    });
  }
  function resetDiceStats() {
    clearTimer('roll'); core.resetStats(); view.stopMotion(); refresh(); message('feedback.reset');
  }
  function shake() {
    if (!active || suspended || document.hidden) return;
    attempt(() => {
      const pending = core.beginBall(); if (!pending) return;
      refresh(); message('feedback.shaking');
      const timer = setTimeout(() => {
        if (timers.ball !== timer) return;
        timers.ball = null;
        if (!active || suspended || document.hidden) return;
        if (!core.finishBall(pending.token)) return;
        refresh(); message('feedback.oracle');
      }, 600);
      timers.ball = timer;
    });
  }
  function setMode(mode) {
    attempt(() => {
      core.setMode(mode); if (!core.snapshot().pendingBall) clearTimer('ball'); refresh();
      message('feedback.mode', { mode: { translationKey: 'mode.value.' + mode } });
    });
  }
  function addAnswers() {
    attempt(() => {
      core.addCustom(byId('custom-input').value); clearTimer('ball'); byId('custom-input').value = '';
      refresh(); message('feedback.added');
    });
  }
  function clearAnswers() { core.clearCustom(); clearTimer('ball'); refresh(); message('feedback.clearedAnswers'); }
  function stop() {
    clearTimer('roll'); clearTimer('ball'); core.cancelAll(); userPaused = true; view.pause(); refresh(); message('feedback.stopped');
  }
  function clearHistory() {
    clearTimer('roll'); clearTimer('ball'); core.clearHistory(); view.stopMotion(); refresh(); message('feedback.clearedHistory');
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
      if (!core.snapshot().history.length) { message('feedback.emptyExport'); return; }
      download(core.csv(), 'text/csv;charset=utf-8', 'dice-8ball-history.csv'); message('feedback.csv');
    });
  }
  function downloadSelf() {
    attempt(() => { download(pristine, 'text/html;charset=utf-8', 'dice-8ball-local.html'); message('feedback.self'); });
  }
  function fallback(reasonKey = 'feedback.cssReason') {
    if (!active) return;
    clearTimer('roll'); core.cancelRoll(); view.fallback(); refresh();
    message('feedback.fallback', { reason: { translationKey: reasonKey } });
  }
  function suspend(dispose = false) {
    suspended = true; clearTimer('roll'); clearTimer('ball'); core.cancelAll(); view.pause(); refresh();
    if (dispose) {
      active = false; view.dispose(); refresh();
      for (const [url, timer] of urls) { clearTimeout(timer); URL.revokeObjectURL(url); }
      urls.clear();
    }
  }
  function init() {
    const events = [
      ['dice-type', 'change', changeDice], ['dice-language', 'change', changeLanguage], ['roll-btn', 'click', roll], ['dice-reset', 'click', resetDiceStats],
      ['mode-standard', 'click', () => setMode('standard')], ['mode-hacker', 'click', () => setMode('hacker')],
      ['ball', 'click', shake], ['answers-add', 'click', addAnswers], ['answers-clear', 'click', clearAnswers],
      ['history-clear', 'click', clearHistory], ['history-export', 'click', exportHistory],
      ['dice-stop', 'click', stop], ['dice-self', 'click', downloadSelf], ['dice-css', 'click', () => fallback()],
    ];
    for (const [id, event, handler] of events) byId(id).addEventListener(event, handler);
    byId('ball').addEventListener('keydown', event => { if (!event.repeat && ['Enter', ' '].includes(event.key)) { event.preventDefault(); shake(); } });
    byId('dice-canvas').addEventListener('webglcontextlost', event => { event.preventDefault(); if (active && !suspended) fallback('feedback.lostReason'); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) suspend();
      else if (active) { suspended = false; if (!userPaused) view.resume(); refresh(); message('feedback.visible'); }
    });
    window.addEventListener('pagehide', event => suspend(!event.persisted));
    window.addEventListener('pageshow', event => { if (event.persisted && active) { suspended = false; if (!userPaused) view.resume(); refresh(); } });
    try {
      localize(); view.init(); refresh(); message('feedback.ready');
    } catch (error) {
      active = false; core.cancelAll(); view.pause(); refresh(); message('feedback.init', { reason: problem(error) }, true);
    }
  }
  return Object.freeze({ init, animating, roll, changeDice, changeLanguage, resetDiceStats, shake, setMode, addAnswers, clearAnswers, stop, clearHistory, exportHistory, downloadSelf, fallback, refresh });
}
