/** Deadline/lifetime ownership for a trusted, authored ACME operation worker.
 * No arbitrary code API. The factory owns a pinned worker and releases its URL.
 * Termination is a browser control, not hostile-code/device security approval.
 */
export function createAcmeJobClient({ workerFactory, onEvent, setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = id => clearTimeout(id) }) {
  if (typeof workerFactory !== 'function' || typeof onEvent !== 'function' || typeof setTimer !== 'function' || typeof clearTimer !== 'function') throw Error('Missing ACME job services');
  const deadlineMilliseconds = 4000;
  let sequence = 0, current = null, disposed = false;
  function cleanup(job) {
    if (job.timer !== null) { clearTimer(job.timer); job.timer = null; }
    try {
      if (typeof job.worker?.removeEventListener === 'function') for (const [name, fn] of [['message', job.message], ['error', job.error], ['messageerror', job.error]]) if (fn) job.worker.removeEventListener(name, fn);
    } finally { try { if (typeof job.worker?.terminate === 'function') job.worker.terminate(); } finally { job.release?.(); } }
  }
  function finish(job, event) {
    if (disposed || current !== job) return;
    current = null; cleanup(job); onEvent({ ...event, id: job.id });
  }
  function cancel(reason = 'cancelled', report = true) {
    const job = current; if (!job) return false;
    current = null; cleanup(job); if (report && !disposed) onEvent({ type: 'cancelled', id: job.id, reason }); return true;
  }
  function run(operation, input, argument) {
    if (disposed) throw Error('ACME job client is disposed');
    cancel('replaced', false);
    if (sequence >= 1000000) throw Error('Reload after one million ACME jobs');
    const job = { id: ++sequence, timer: null, worker: null, release: null }; current = job;
    try {
      const owned = workerFactory();
      job.worker = owned?.worker; job.release = typeof owned?.release === 'function' ? owned.release : null;
      if (!job.release || !job.worker || ['addEventListener', 'removeEventListener', 'terminate', 'postMessage'].some(name => typeof job.worker[name] !== 'function')) throw Error('Expected an owned worker and URL release');
      job.message = event => {
        if (disposed || current !== job || event.data?.id !== job.id) return;
        const data = event.data;
        if (!['progress', 'result', 'error', 'cancelled'].includes(data.type)) { finish(job, { type: 'error', error: { code: 'protocol', message: 'Worker response refused.' } }); return; }
        if (data.type === 'progress') {
          if (!Number.isInteger(data.value?.trials) || data.value.trials < 0 || data.value.trials > 150000 || data.value.trialLimit !== 150000) { finish(job, { type: 'error', error: { code: 'protocol', message: 'Worker progress refused.' } }); return; }
          onEvent({ type: 'progress', id: job.id, value: data.value });
        } else finish(job, data);
      };
      job.error = event => { event.preventDefault?.(); finish(job, { type: 'error', error: { code: 'worker', message: 'Local worker failed; no result accepted.' } }); };
      job.worker.addEventListener('message', job.message); job.worker.addEventListener('error', job.error); job.worker.addEventListener('messageerror', job.error);
      job.timer = setTimer(() => finish(job, { type: 'error', error: { code: 'deadline', message: 'Four-second worker deadline reached; no completed result.' } }), deadlineMilliseconds);
      job.worker.postMessage({ type: 'run', id: job.id, operation, input, ...(argument === undefined ? {} : { argument }) });
    } catch {
      finish(job, { type: 'error', error: { code: 'worker-start', message: 'Local worker could not start; no result accepted.' } });
    }
    return job.id;
  }
  return Object.freeze({ run, cancel, dispose() { cancel('disposed', false); disposed = true; }, get activeId() { return current?.id ?? null; }, deadlineMilliseconds });
}
