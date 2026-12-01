'use strict';
(() => {
  const status = document.getElementById('status');
  const gate = document.getElementById('gate');
  const boot = document.getElementById('boot');
  const consent = document.getElementById('consent');
  const container = document.getElementById('dosbox');
  let api;
  let started = false;
  // Diagnostics are strings/counts only. No file bytes, host bridge, credentials,
  // external URLs, fabricated gameplay result or host-acceptance flag.
  const diagnostics = { events: [], errors: [], messages: [], stdout: [], frames: 0, width: 0, height: 0, started: false, ready: false, exited: false };
  window.ramrodDiagnostics = diagnostics;
  function focus() {
    const canvas = container.querySelector('canvas');
    if (canvas) {
      canvas.tabIndex = 0;
      try { canvas.focus({ preventScroll: true }); } catch { canvas.focus(); }
    }
  }
  function clean(value) { return String(value).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, 300); }
  consent.addEventListener('change', () => { boot.disabled = !consent.checked || started; });
  container.addEventListener('pointerdown', focus, true);
  container.addEventListener('keydown', focus, true); // Same iframe-focus fence as Headline Harry.
  document.getElementById('inventoryButton').addEventListener('click', async () => {
    const label = document.getElementById('inventoryStatus');
    const text = document.getElementById('inventoryText');
    text.textContent = ''; label.textContent = 'Reading local build receipt…';
    try {
      const response = await fetch('./provenance.json', { credentials: 'omit' });
      if (!response.ok || Number(response.headers.get('content-length')) > 128 * 1024) throw Error('Inventory unavailable/oversize');
      const raw = await response.text();
      if (raw.length > 128 * 1024) throw Error('Inventory exceeds display bound');
      const data = JSON.parse(raw), members = data.preservation?.members;
      if (!Array.isArray(members) || !members.length || members.length > 64 || !['all-files', 'dos-only'].includes(data.contents)) throw Error('Unsupported inventory');
      for (const member of members) {
        if (typeof member.source !== 'string' || member.source.length > 256 || typeof member.directory !== 'boolean' || !Number.isSafeInteger(member.bytes) || member.bytes < 0 || !/^[a-f0-9]{64}$/.test(member.sha256 || '')) throw Error('Malformed inventory entry');
      }
      const files = members.filter(member => !member.directory).length;
      label.textContent = data.contents + ': ' + files + ' files + ' + (members.length - files) + ' directories recorded. No game code started by this action.';
      text.textContent = members.map(member => (member.directory ? 'DIR  ' : 'FILE ') + member.source + '\n  ' + member.bytes + ' bytes · SHA-256 ' + member.sha256).join('\n');
    } catch (error) { label.textContent = 'Could not read inventory: ' + clean(error.message); }
  });
  document.getElementById('reset').addEventListener('click', () => {
    try { api?.stop?.(); } finally { window.location.reload(); }
  });
  boot.addEventListener('click', () => {
    if (started || !consent.checked) return;
    started = diagnostics.started = true;
    boot.disabled = true;
    status.textContent = 'Loading the private local bundle. This can take a while.';
    if (typeof window.Dos !== 'function') {
      diagnostics.errors.push('Local js-dos loader unavailable');
      status.textContent = 'Local js-dos loader unavailable; nothing was launched.';
      return;
    }
    gate.hidden = true;
    container.classList.add('running');
    try {
      api = window.Dos(container, {
        url: './roms/ramrod.jsdos', pathPrefix: './js-dos/',
        autoStart: true, noCloud: true, kiosk: false,
        theme: 'dark', imageRendering: 'pixelated',
        onEvent(event, value) {
          diagnostics.events.push(clean(event));
          if (diagnostics.events.length > 64) diagnostics.events.shift();
          if (event === 'ci-ready') {
            diagnostics.ready = true;
            status.textContent = 'DOSBox-WASM is running. Emulator readiness is not full-game acceptance.';
            try {
              value.events().onFrameSize((width, height) => { diagnostics.width = width; diagnostics.height = height; });
              value.events().onFrame(() => { diagnostics.frames += 1; });
              value.events().onStdout(text => {
                diagnostics.stdout.push(clean(text));
                if (diagnostics.stdout.length > 64) diagnostics.stdout.shift();
              });
              value.events().onMessage((type, ...parts) => {
                diagnostics.messages.push(clean(type + ': ' + parts.join(' ')));
                if (diagnostics.messages.length > 128) diagnostics.messages.shift();
              });
              value.events().onExit(() => {
                diagnostics.exited = true;
                status.textContent = 'DOS emulator exited. Stop / reset to start again.';
              });
            } catch { /* Message hooks are optional, not a success criterion. */ }
            focus();
          } else if (['emu-error', 'bnd-error'].includes(event)) {
            diagnostics.errors.push(clean(value));
            if (diagnostics.errors.length > 64) diagnostics.errors.shift();
            status.textContent = 'Emulator/bundle error. No gameplay acceptance is claimed.';
          }
        },
      });
      setTimeout(focus, 0); // Headline Harry's post-render focus, plus ci-ready below.
    } catch (error) {
      diagnostics.errors.push(clean(error.message));
      status.textContent = 'Could not start local DOSBox-WASM. No gameplay acceptance is claimed.';
    }
  });
})();
