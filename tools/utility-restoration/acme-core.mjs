/** Authored, dependency-free computational adapters for the pinned ACME review.
 * Not the supplied bundle, a complete suite UI, a cipher/server or a security
 * audit. No DOM, storage, source evaluation, imports or network. Serializable
 * by the worker builder; keep helpers inside this factory.
 */
export function createAcmeCore() {
  const limits = Object.freeze({ textCodeUnits: 65536, binaryBytes: 1048576, textLines: 4096, literalMatches: 1024, rationalCharacters: 96, denominator: '1000000000', factorMagnitude: '9999999999999', factorTrials: 150000, factorYieldEvery: 2048, countdownSeconds: 86400 });
  const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
  const abs = n => n < 0n ? -n : n;
  function gcd(a, b) { a = abs(a); while (b) { const r = a % b; a = b; b = r; } return a; }
  function reduce(n, d) { const g = gcd(n, d); return { n: n / g, d: d / g }; }
  const pair = value => ({ numerator: String(value.n), denominator: String(value.d) });
  function integer(value, maximum, { signed = false, zero = true } = {}) {
    if (typeof value !== 'string' || value.length > 32 || !(signed ? /^-?(?:0|[1-9][0-9]*)$/u : /^(?:0|[1-9][0-9]*)$/u).test(value)) fail('integer', 'Use a complete decimal integer, without spaces, prefixes, exponent or leading zeroes.');
    const n = BigInt(value);
    if (abs(n) > maximum || (!zero && n === 0n)) fail('range', 'Integer is outside the supported bound.');
    return n;
  }
  function rational(value) {
    if (typeof value !== 'string' || value.length > limits.rationalCharacters) fail('rational', 'Use a bounded decimal or numerator/positive-denominator fraction.');
    const fraction = /^(-?(?:0|[1-9][0-9]{0,29}))\/([1-9][0-9]{0,29})$/u.exec(value);
    if (fraction) return reduce(BigInt(fraction[1]), BigInt(fraction[2]));
    if (!/^-?(?:0|[1-9][0-9]{0,29})(?:\.[0-9]{1,18})?$/u.test(value)) fail('rational', 'Use a complete decimal (at most 18 places) or bounded exact fraction; exponents and NaN are unsupported.');
    const [whole, decimal = ''] = value.split('.'), d = 10n ** BigInt(decimal.length);
    const n = BigInt(whole) * d + (value.startsWith('-') ? -1n : 1n) * BigInt(decimal || '0');
    return reduce(n, d);
  }
  /** Exact continued-fraction/semiconvergent best approximation, not just a
   * truncated convergent. Equal errors prefer smaller denominator then |p|. */
  function closestFraction(value, maximum) {
    const original = rational(value), bound = integer(maximum, BigInt(limits.denominator), { zero: false });
    let n = abs(original.n), d = original.d, p0 = 0n, q0 = 1n, p1 = 1n, q1 = 0n;
    const convergents = [], sign = original.n < 0n ? -1n : 1n;
    for (let step = 0; step < 128; step++) {
      const a = n / d, p2 = p0 + a * p1, q2 = q0 + a * q1;
      if (q2 > bound) break;
      convergents.push(pair({ n: sign * p2, d: q2 }));
      [p0, q0, p1, q1] = [p1, q1, p2, q2];
      [n, d] = [d, n - a * d];
      if (d === 0n) return { input: pair(original), maximumDenominator: String(bound), closest: pair({ n: sign * p1, d: q1 }), error: pair({ n: 0n, d: 1n }), exact: true, convergents };
    }
    if (!q1) fail('fraction-work', 'Fraction iteration bound refused.');
    const k = (bound - q0) / q1, left = { n: p0 + k * p1, d: q0 + k * q1 }, right = { n: p1, d: q1 };
    const e1 = abs(abs(original.n) * left.d - left.n * original.d), e2 = abs(abs(original.n) * right.d - right.n * original.d);
    const compare = e1 * right.d - e2 * left.d;
    const selected = compare < 0n || (compare === 0n && (left.d < right.d || (left.d === right.d && abs(left.n) < abs(right.n)))) ? left : right;
    const result = reduce(sign * selected.n, selected.d), error = reduce(abs(original.n * result.d - result.n * original.d), original.d * result.d);
    return { input: pair(original), maximumDenominator: String(bound), closest: pair(result), error: pair(error), exact: error.n === 0n, convergents };
  }
  /** Iterator yields between bounded batches. A deadline-owning worker must
   * drain this, not the UI thread. Refusal never claims an unfinished factor is
   * prime; no probabilistic primality or cryptographic use is offered. */
  function* factor(value) {
    const input = integer(value, BigInt(limits.factorMagnitude), { signed: true });
    if (input === 0n) fail('zero-factors', 'Zero has no finite prime factorization.');
    let n = abs(input), trials = 0;
    const factors = [];
    if (n === 1n) return { input: String(input), sign: input < 0n ? -1 : 1, kind: 'unit', factors, trials };
    const add = p => { let exponent = 0; while (n % p === 0n) { n /= p; exponent++; } if (exponent) factors.push({ prime: String(p), exponent }); };
    add(2n);
    for (let candidate = 3n; candidate * candidate <= n; candidate += 2n) {
      if (++trials > limits.factorTrials) fail('factor-work', 'Exact trial budget reached; no completed factorization or prime claim. Use a separately reviewed native tool for this input.');
      add(candidate);
      if (trials % limits.factorYieldEvery === 0) yield { trials, trialLimit: limits.factorTrials };
    }
    if (n > 1n) factors.push({ prime: String(n), exponent: 1 });
    return { input: String(input), sign: input < 0n ? -1 : 1, kind: factors.length === 1 && factors[0].exponent === 1 ? 'prime-magnitude' : 'composite-magnitude', factors, trials };
  }
  function text(value) {
    if (typeof value !== 'string' || value.length > limits.textCodeUnits) fail('text-size', 'At most 65,536 UTF-16 code units of text.');
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value)) fail('text-control', 'Control characters other than tab/CR/LF require a byte operation.');
    for (const c of value) { const n = c.codePointAt(0); if (n >= 0xd800 && n <= 0xdfff) fail('text-unicode', 'Unpaired UTF-16 surrogate refused; no lossy replacement.'); }
    return value;
  }
  function lines(value) {
    const normalized = text(value).replace(/\r\n?/gu, '\n'), trailing = normalized.endsWith('\n');
    const items = (trailing ? normalized.slice(0, -1) : normalized).split('\n');
    if (items.length > limits.textLines) fail('text-lines', 'At most 4,096 lines.');
    return { items, trailing };
  }
  function transformText(value, operation, random = Math.random) {
    if (operation === 'reverse-codepoints') return [...text(value)].reverse().join(''); // Not byte or grapheme reversal.
    if (!['reverse-lines', 'shuffle-lines'].includes(operation)) fail('operation', 'Unsupported text operation.');
    const { items, trailing } = lines(value);
    if (operation === 'reverse-lines') items.reverse();
    else {
      if (typeof random !== 'function') fail('random', 'Missing toy shuffle source.');
      for (let i = items.length - 1; i > 0; i--) {
        const r = random(); if (!Number.isFinite(r) || r < 0 || r >= 1) fail('random', 'Toy shuffle source refused.');
        const j = Math.floor(r * (i + 1)); [items[i], items[j]] = [items[j], items[i]];
      }
    }
    return items.join('\n') + (trailing ? '\n' : '');
  }
  function reverseBytes(value) {
    if (!(value instanceof Uint8Array) || value.byteLength > limits.binaryBytes) fail('byte-size', 'Use a Uint8Array of at most 1 MiB; no text decoding.');
    return new Uint8Array(value).reverse(); // Also copies Node Buffer; Buffer.slice() would alias it.
  }
  const escape = value => value.replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function textToHtml(value, mode = 'pre') {
    const content = escape(text(value).replace(/\r\n?/gu, '\n'));
    if (!['pre', 'paragraphs'].includes(mode)) fail('operation', 'Choose pre or paragraphs.');
    const body = mode === 'pre' ? '<pre>\n' + content + '</pre>' : content.split(/\n[ \t]*\n/gu).map(p => '<p>' + p.replaceAll('\n', '<br>\n') + '</p>').join('\n');
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Escaped text export</title></head><body>' + body + '</body></html>';
  }
  function highlightLiteral(value, needle) {
    text(value); text(needle);
    if (!needle.length || needle.length > 256) fail('literal', 'Use a nonempty literal of at most 256 UTF-16 code units; regex is not executed.');
    const parts = []; let offset = 0, found = 0, index;
    while ((index = value.indexOf(needle, offset)) !== -1) {
      if (++found > limits.literalMatches) fail('literal-matches', 'At most 1,024 literal matches; no truncated result returned.');
      if (index > offset) parts.push({ text: value.slice(offset, index), match: false });
      parts.push({ text: value.slice(index, index + needle.length), match: true }); offset = index + needle.length;
    }
    if (offset < value.length || !parts.length) parts.push({ text: value.slice(offset), match: false });
    return { occurrences: found, parts, caseSensitive: true, regexExecuted: false };
  }
  function palindrome(value) {
    const units = [...text(value)]; let firstMismatch = null;
    for (let i = 0; i < Math.floor(units.length / 2); i++) if (units[i] !== units[units.length - i - 1]) { firstMismatch = i; break; }
    return { palindrome: firstMismatch === null, codePoints: units.length, firstMismatch, normalization: 'none', carriageReturns: 'preserved', compiledOrExecuted: false };
  }
  const DAY = 86400000, MIN_DAY = -719162, MAX_DAY = 2932896;
  function civil(value) {
    const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
    if (!match || match[1] === '0000') fail('date', 'Use a real Gregorian date YYYY-MM-DD, years 0001–9999.');
    const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]), date = new Date(0);
    date.setUTCHours(0, 0, 0, 0); date.setUTCFullYear(year, month - 1, day);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) fail('date', 'Nonexistent Gregorian date refused; no rollover.');
    return { iso: value, year, month, day, epochDay: date.getTime() / DAY, weekDay: date.getUTCDay() };
  }
  function offsetDate(value, delta) {
    const original = civil(value), offset = Number(integer(delta, 3660000n, { signed: true })), epochDay = original.epochDay + offset;
    if (epochDay < MIN_DAY || epochDay > MAX_DAY) fail('date-range', 'Date result is outside years 0001–9999.');
    return civil(new Date(epochDay * DAY).toISOString().slice(0, 10));
  }
  function parseDate(value) {
    if (typeof value !== 'string' || value.length > 40) fail('date-parse', 'Supported input: YYYY-MM-DD or strict ISO timestamp with seconds and explicit Z/±HH:MM offset. No natural-language guess.');
    if (/^\d{4}-\d{2}-\d{2}$/u.test(value)) return { kind: 'civil-date', ...civil(value) };
    const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/u.exec(value);
    if (!m) fail('date-parse', 'Unsupported/ambiguous date: no now-, length- or natural-language fallback.');
    const date = civil(m[1]), hours = Number(m[2]), minutes = Number(m[3]), seconds = Number(m[4]), millis = Number((m[5] || '').padEnd(3, '0'));
    const oh = Number(m[8] || 0), om = Number(m[9] || 0);
    if (hours > 23 || minutes > 59 || seconds > 59 || oh > 14 || om > 59 || (oh === 14 && om !== 0)) fail('date-time', 'Invalid clock/UTC offset; leap seconds and 24:00 are unsupported.');
    const offsetMinutes = (m[7] === '-' ? -1 : 1) * (oh * 60 + om), epochMilliseconds = date.epochDay * DAY + hours * 3600000 + minutes * 60000 + seconds * 1000 + millis - offsetMinutes * 60000;
    if (epochMilliseconds < MIN_DAY * DAY || epochMilliseconds >= (MAX_DAY + 1) * DAY) fail('date-range', 'UTC timestamp is outside years 0001–9999.');
    return { kind: 'instant', iso: new Date(epochMilliseconds).toISOString(), epochMilliseconds, offsetMinutes };
  }
  function calendar(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}$/u.test(value)) fail('date', 'Use YYYY-MM for the Sunday-first Gregorian calendar.');
    const first = civil(value + '-01'), after = first.month === 12 ? (first.year === 9999 ? { epochDay: MAX_DAY + 1 } : civil(String(first.year + 1).padStart(4, '0') + '-01-01')) : civil(String(first.year).padStart(4, '0') + '-' + String(first.month + 1).padStart(2, '0') + '-01');
    const days = after.epochDay - first.epochDay, weeks = Array.from({ length: 6 }, () => Array(7).fill(null));
    for (let day = 1; day <= days; day++) { const n = first.weekDay + day - 1; weeks[Math.floor(n / 7)][n % 7] = day; }
    const center = (s, size) => s.padStart(s.length + Math.floor((size - s.length) / 2), ' ').padEnd(size, ' '), rule = '+' + Array(7).fill('-'.repeat(10)).join('+') + '+';
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const rows = [center(value + ' - Gregorian / Sunday first', 78), rule, '|' + names.map(s => center(s, 10)).join('|') + '|', rule];
    for (const week of weeks) { rows.push('|' + week.map(day => (day === null ? '' : String(day)).padEnd(10, ' ')).join('|') + '|'); rows.push(rule); }
    return { month: value, days, weeks, weekStartsOn: 'Sunday', asciiColumns: 78, ascii: rows.join('\n') + '\n' };
  }
  /** A monotonic elapsed-time model. The caller supplies performance.now, not
   * Date.now; late interval ticks cannot extend a countdown. No auto restart. */
  function createCountdown(now = () => performance.now()) {
    if (typeof now !== 'function') fail('clock', 'Missing monotonic clock.');
    let token = 0, deadline = 0, previous = -Infinity, remaining = 0, state = 'idle';
    function readClock() { const value = now(); if (!Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER || value < previous) fail('clock', 'Monotonic clock refused.'); previous = value; return value; }
    function snapshot() { return { token, state, remainingMilliseconds: remaining, remainingSeconds: Math.ceil(remaining / 1000) }; }
    function sample() { if (state === 'running') { remaining = Math.max(0, deadline - readClock()); if (remaining === 0) state = 'completed'; } return snapshot(); }
    return Object.freeze({
      start(seconds) { const duration = Number(integer(seconds, BigInt(limits.countdownSeconds), { zero: false })); if (token >= 1000000) fail('countdown-limit', 'Reload after one million countdowns.'); const time = readClock(); if (time + duration * 1000 > Number.MAX_SAFE_INTEGER) fail('clock', 'Clock deadline overflow refused.'); token++; remaining = duration * 1000; deadline = time + remaining; state = 'running'; return snapshot(); },
      sample, stop() { sample(); if (state === 'running') state = 'stopped'; return snapshot(); },
    });
  }
  return Object.freeze({ limits, closestFraction, factor, transformText, reverseBytes, textToHtml, highlightLiteral, palindrome, civil, offsetDate, parseDate, calendar, createCountdown });
}
