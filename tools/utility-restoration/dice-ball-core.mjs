/** Bounded entertainment-only state; no storage, imports, network or HTML. */
export function createDiceBallCore({ answers, random = Math.random, now = Date.now } = {}) {
  // Stable UI error keys preserve English diagnostics/API behavior and keep
  // translation out of random selection, payloads and machine-readable data.
  function refuse(code, message, values = {}) {
    const error = new Error(message); error.code = code; error.values = Object.freeze({ ...values }); throw error;
  }
  const SIDES = Object.freeze([4, 6, 8, 10, 12, 20, 100]);
  const limits = Object.freeze({ input: 4096, answer: 160, customPerMode: 32, history: 100 });
  const modes = ['standard', 'hacker'];
  const base = {}, custom = { standard: [], hacker: [] };
  for (const mode of modes) {
    const values = answers?.[mode];
    if (!Array.isArray(values) || !values.length || values.length > 100 || values.some(s => typeof s !== 'string' || !s.trim() || s.length > limits.answer)) refuse('error.pool', 'Invalid original answer pool');
    base[mode] = Object.freeze([...values]);
  }
  if (typeof random !== 'function' || typeof now !== 'function') refuse('error.provider', 'Missing random/clock provider');
  let mode = 'standard', history = [], count = 0, sum = 0, sequence = 0;
  let roll = null, ball = null, lastRoll = null, lastBall = null;
  const validMode = value => {
    if (!modes.includes(value)) refuse('error.mode', 'Unknown oracle mode');
    return value;
  };
  function sides(value) {
    if (typeof value === 'string' && /^(4|6|8|10|12|20|100)$/u.test(value)) value = Number(value);
    if (!SIDES.includes(value)) refuse('error.die', 'Choose a supported die');
    return value;
  }
  function odds(value) {
    const n = sides(value);
    return { sides: n, numerator: 1, denominator: n, percent: 100 / n, expected: (n + 1) / 2 };
  }
  function pick(length) {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) refuse('error.random', 'Random source refused');
    return Math.floor(value * length);
  }
  function timestamp() {
    const value = now();
    if (!Number.isSafeInteger(value) || value < 0 || value > 8640000000000000) refuse('error.clock', 'Clock refused');
    return new Date(value).toISOString();
  }
  function token() {
    if (sequence >= Number.MAX_SAFE_INTEGER) refuse('error.session', 'Session limit reached; reload');
    return ++sequence;
  }
  function record(entry) {
    history.unshift(Object.freeze(entry));
    if (history.length > limits.history) history.length = limits.history;
    return { ...entry };
  }
  function beginRoll(value) {
    const n = sides(value);
    if (roll) return null;
    if (count >= 1000000) refuse('error.rollLimit', 'One million rolls reached; reset the statistics');
    const result = pick(n) + 1, time = timestamp();
    roll = Object.freeze({ token: token(), sides: n, result, timestamp: time });
    return { ...roll };
  }
  function finishRoll(id) {
    if (!roll || id !== roll.token) return null;
    const pending = roll;
    roll = null;
    count++;
    sum += pending.result;
    lastRoll = record({ type: 'dice', diceType: `D${pending.sides}`, sides: pending.sides, result: pending.result, timestamp: pending.timestamp });
    return { ...lastRoll };
  }
  function pool(which = mode) {
    validMode(which);
    return [...base[which], ...custom[which]];
  }
  function beginBall() {
    if (ball) return null;
    const values = pool(), answer = values[pick(values.length)], time = timestamp();
    ball = Object.freeze({ token: token(), mode, answer, timestamp: time });
    return { ...ball };
  }
  function finishBall(id) {
    if (!ball || id !== ball.token) return null;
    const pending = ball;
    ball = null;
    lastBall = record({ type: '8ball', mode: pending.mode, answer: pending.answer, timestamp: pending.timestamp });
    return { ...lastBall };
  }
  function setMode(value) {
    validMode(value);
    if (value !== mode) { ball = null; lastBall = null; mode = value; }
    return mode;
  }
  function addCustom(text) {
    if (typeof text !== 'string' || text.length > limits.input) refuse('error.inputLimit', `At most ${limits.input} input characters`, { limit: limits.input });
    const entries = text.split(',').map(s => s.trim()).filter(Boolean);
    if (!entries.length || entries.some(s => s.length > limits.answer || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(s))) refuse('error.answerLimit', `Use nonempty answers of at most ${limits.answer} characters; no control bytes`, { limit: limits.answer });
    const combined = [...new Set([...custom[mode], ...entries])];
    if (combined.length > limits.customPerMode) refuse('error.customLimit', `At most ${limits.customPerMode} custom answers per mode; nothing added`, { limit: limits.customPerMode });
    custom[mode] = combined;
    ball = null;
    return [...combined];
  }
  function clearCustom() { custom[mode] = []; ball = null; }
  function removeCustom(which, index) {
    validMode(which);
    if (!Number.isInteger(index) || index < 0 || index >= custom[which].length) refuse('error.answer', 'Unknown custom answer');
    custom[which].splice(index, 1);
    if (ball?.mode === which) ball = null;
  }
  function cancelRoll() { roll = null; }
  function cancelBall() { ball = null; }
  function cancelAll() { cancelRoll(); cancelBall(); }
  function resetStats() { cancelRoll(); count = 0; sum = 0; lastRoll = null; }
  function clearHistory() { cancelAll(); history = []; }
  function snapshot() {
    return {
      mode, count, sum, average: count ? sum / count : 0,
      custom: [...custom[mode]], history: history.map(row => ({ ...row })),
      pendingRoll: roll ? { ...roll } : null, pendingBall: ball ? { ...ball } : null,
      lastRoll: lastRoll ? { ...lastRoll } : null, lastBall: lastBall ? { ...lastBall } : null,
    };
  }
  // Quote EVERY field, double quotes, and neutralize spreadsheet formula starts.
  function csvCell(value) {
    let text = String(value);
    if (/^[\s\uFEFF]*[=+@-]/u.test(text) || /^[\t\r\n]/u.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }
  function csv() {
    const rows = [['Time (UTC; request time)', 'Type', 'Detail', 'Roll', 'Oracle']];
    for (const row of history) rows.push(row.type === 'dice'
      ? [row.timestamp, 'Dice', row.diceType, row.result, '']
      : [row.timestamp, '8-Ball', row.mode, '', row.answer]);
    return rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }
  return Object.freeze({ limits, sides, odds, beginRoll, finishRoll, beginBall, finishBall, setMode, pool, addCustom, clearCustom, removeCustom, cancelRoll, cancelBall, cancelAll, resetStats, clearHistory, snapshot, csvCell, csv });
}
