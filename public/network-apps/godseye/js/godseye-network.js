// A per-session, revocable gate. Importing it performs no requests or probes.
export class PublicFeedGate {
  constructor({ base = globalThis.location?.href, fetcher = globalThis.fetch, maxBytes = 16 * 1024 * 1024 } = {}) {
    this.base = base;
    // Window.fetch requires the Window receiver (Node's fetch does not).
    this.fetcher = fetcher.bind(globalThis);
    this.maxBytes = maxBytes;
    this.allowed = false;
    this.epoch = 0;
    this.pending = new Set();
  }

  enable() { this.allowed = true; this.epoch++; return this.epoch; }
  disable() {
    this.allowed = false;
    this.epoch++;
    for (const controller of this.pending) controller.abort();
    this.pending.clear();
  }
  active(epoch) { return this.allowed && epoch === this.epoch; }

  async load(url, kind = 'json', { timeout = 15000, headers = {}, method = 'GET', keepalive = false } = {}) {
    const target = new URL(url, this.base);
    const local = target.origin === new URL(this.base).origin;
    const release = local && target.pathname === '/api/godseye/vessels/release' && method === 'POST';
    const live = !local || (target.pathname.startsWith('/api/godseye/') && !release);
    const epoch = this.epoch;
    if (target.username || target.password || (live && !this.allowed) || (!local && target.protocol !== 'https:')) {
      throw new Error('Public feeds are disconnected; enable them explicitly. Only credential-free HTTPS is allowed.');
    }
    if (!['json', 'text', 'blob'].includes(kind)) throw new Error('Unsupported feed format.');
    if (method !== 'GET' && !release) throw new Error('Only GET and local AIS revocation are allowed.');
    const controller = new AbortController();
    this.pending.add(controller);
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await this.fetcher(target.href, {
        signal: controller.signal, headers, method, keepalive,
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      });
      if (Number(response.headers.get('content-length')) > this.maxBytes) throw new Error('Feed exceeds the configured size limit.');
      const chunks = [];
      let length = 0;
      if (response.body?.getReader) {
        const stream = response.body.getReader();
        try {
          for (;;) {
            const { done, value } = await stream.read();
            if (done) break;
            length += value.length;
            if (length > this.maxBytes) { await stream.cancel(); throw new Error('Feed exceeds the configured size limit.'); }
            chunks.push(value);
          }
        } finally { stream.releaseLock(); }
      } else {
        const bytes = new Uint8Array(await response.arrayBuffer());
        length = bytes.length;
        if (length > this.maxBytes) throw new Error('Feed exceeds the configured size limit.');
        chunks.push(bytes);
      }
      if (controller.signal.aborted || (live && !this.active(epoch))) throw new Error('Public feed request cancelled.');
      const output = new Uint8Array(length);
      let offset = 0;
      for (const bytes of chunks) { output.set(bytes, offset); offset += bytes.length; }
      if (!response.ok) {
        let detail = '';
        if (local && target.pathname.startsWith('/api/godseye/') && length < 4096) {
          try { const body = JSON.parse(new TextDecoder().decode(output)); detail = typeof body.error === 'string' ? ': ' + body.error.slice(0, 200) : ''; }
          catch { /* An HTML 404/error page is not trusted provider diagnostics. */ }
        }
        const missingRelay = local && target.pathname.startsWith('/api/godseye/') && !release && [404, 405].includes(response.status) && !detail;
        const error = new Error(missingRelay
          ? `GodEye relay unavailable (HTTP ${response.status}). Start the GodEye backend or mount /api/godseye/ on this origin; a static page/APK cannot supply live feed routes.`
          : `HTTP ${response.status}${detail}`);
        // A missing local deployment is not an upstream CelesTrak 404 and must
        // not create a false provider-review latch. Existing latches are kept.
        error.status = missingRelay ? 503 : response.status;
        if (missingRelay) error.code = 'GODSEYE_RELAY_UNAVAILABLE';
        error.retryAfter = response.headers.get('retry-after');
        throw error;
      }
      if (kind === 'blob') return new Blob([output], { type: response.headers.get('content-type') || 'application/octet-stream' });
      const text = new TextDecoder().decode(output);
      if (local && target.pathname.startsWith('/api/godseye/') && !release && /^\s*</.test(text)) {
        throw Object.assign(new Error('GodEye relay unavailable: this origin returned HTML, not feed JSON. Start the GodEye backend or mount /api/godseye/ on this origin; a static page/APK cannot supply the relay.'), { status: 503, code: 'GODSEYE_RELAY_UNAVAILABLE' });
      }
      return kind === 'text' ? text : JSON.parse(text);
    } finally {
      clearTimeout(timer);
      controller.abort();
      this.pending.delete(controller);
    }
  }
}
