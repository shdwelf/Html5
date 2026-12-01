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
    if (canvas) { canvas.tabIndex = 0; canvas.focus({ preventScroll: true }); }
  }
  function clean(value) { return String(value).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, 300); }
  consent.addEventListener('change', () => { boot.disabled = !consent.checked || started; });
  container.addEventListener('pointerdown', focus);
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
    } catch (error) {
      diagnostics.errors.push(clean(error.message));
      status.textContent = 'Could not start local DOSBox-WASM. No gameplay acceptance is claimed.';
    }
  });
})();
