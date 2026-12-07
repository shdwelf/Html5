/** Single-job data protocol for authored ACME core operations. This never
 * imports/evaluates a supplied app/project or makes network requests. */
export function createAcmeWorkerProtocol({ core, post, defer = callback => setTimeout(callback, 0) }) {
  if (!core || typeof post !== 'function' || typeof defer !== 'function') throw Error('Missing ACME worker services');
  let latest = 0, active = null, disposed = false;
  const idOk = id => Number.isSafeInteger(id) && id > 0 && id <= 1000000;
  function emit(job, value) { if (!disposed && active === job) post({ ...value, id: job.id }); }
  function terminal(job, value) { if (disposed || active !== job) return; active = null; post({ ...value, id: job.id }); }
  function execute(message) {
    const { operation, input, argument } = message;
    const noArgument = () => { if (argument !== undefined) throw Error('Unexpected operation argument'); };
    switch (operation) {
      case 'fraction': return core.closestFraction(input, argument);
      case 'date-offset': return core.offsetDate(input, argument);
      case 'text-html': return core.textToHtml(input, argument);
      case 'strip-css': noArgument(); if (typeof core.stripCssSource !== 'function') throw Error('CSS source parser is not installed in this computational worker.'); return core.stripCssSource(input);
      case 'literal-highlight': return core.highlightLiteral(input, argument);
      case 'date-parse': noArgument(); return core.parseDate(input);
      case 'calendar': noArgument(); return core.calendar(input);
      case 'reverse-lines': case 'reverse-codepoints': case 'shuffle-lines': case 'reverse-paragraphs': noArgument(); return core.transformText(input, operation);
      case 'byte-reverse': noArgument(); return core.reverseBytes(input);
      case 'palindrome': noArgument(); return core.palindrome(input);
      default: { const error = Error('Unsupported operation. No encryption, live HTTP/server, natural-language guessing or DeCSS sanitization is fabricated.'); error.code = 'operation'; throw error; }
    }
  }
  function tick(job) {
    if (disposed || active !== job) return;
    try {
      if (job.message.operation !== 'factor') { terminal(job, { type: 'result', value: execute(job.message) }); return; }
      if (job.message.argument !== undefined) throw Error('Unexpected factor argument');
      job.iterator ??= core.factor(job.message.input);
      const result = job.iterator.next();
      if (result.done) terminal(job, { type: 'result', value: result.value });
      else { emit(job, { type: 'progress', value: result.value }); defer(() => tick(job)); }
    } catch (error) {
      terminal(job, { type: 'error', error: { code: typeof error.code === 'string' ? error.code : 'refused', message: String(error.message || 'Operation refused').slice(0, 400) } });
    }
  }
  function handle(message) {
    if (disposed || !message || typeof message !== 'object' || Array.isArray(message) || !idOk(message.id)) return false;
    if (message.type === 'cancel') {
      if (Object.keys(message).some(k => !['type', 'id'].includes(k)) || active?.id !== message.id) return false;
      terminal(active, { type: 'cancelled' }); return true;
    }
    if (message.type !== 'run' || message.id <= latest || Object.keys(message).some(k => !['type', 'id', 'operation', 'input', 'argument'].includes(k))) return false;
    latest = message.id; const job = { id: latest, message }; active = job;
    // Defer even the first bounded step, allowing immediate cancel/replacement.
    defer(() => tick(job)); return true;
  }
  return Object.freeze({ handle, dispose() { disposed = true; active = null; }, get activeId() { return active?.id ?? null; } });
}
