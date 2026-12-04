/* Test APK only. Observe renderer geometry; never dispatch clicks or mutate consent. */
(() => {
  "use strict";
  if (window.__html5GestureProbe) return;
  let generation = 0;
  let state = { ready: false, failed: false, frames: 0, point: null };
  const round = (n) => Math.round(n * 100) / 100;
  function target(id) {
    const control = document.getElementById(id);
    if (!control) throw new Error("Missing test gesture control");
    // A checkbox's explicitly associated label is its real, larger touch target.
    // The browser, not this probe, must perform its default checked/input/change
    // action after the native touch. Never set checked or invoke click().
    const label = control instanceof HTMLInputElement && control.type === "checkbox"
      ? Array.from(control.labels || []).find((node) => node.control === control)
      : null;
    return { control, node: label || control };
  }
  function measure(id) {
    const { control, node } = target(id), r = node.getBoundingClientRect();
    const x = r.left + Math.min(r.width / 2, node === control ? 24 : 48);
    const y = r.top + Math.min(r.height / 2, node === control ? r.height / 2 : 18);
    const hit = document.elementFromPoint(x, y);
    const v = window.visualViewport || { width: innerWidth, offsetLeft: 0, offsetTop: 0 };
    return [round(x - v.offsetLeft), round(y - v.offsetTop), round(v.width),
      round(r.width), round(r.height), Boolean(hit && (hit === node || node.contains(hit))),
      !control.disabled];
  }
  function prepare(id) {
    const token = ++generation;
    state = { ready: false, failed: false, frames: 0, point: null };
    target(id).node.scrollIntoView({ behavior: "instant", block: "center", inline: "center" });
    let previous = "", stable = 0;
    function sample() {
      if (token !== generation) return;
      try {
        const point = measure(id), key = JSON.stringify(point);
        stable = key === previous ? stable + 1 : 1;
        previous = key;
        const frames = state.frames + 1, ready = stable >= 3 && point[5] && point[6];
        state = { ready, failed: !ready && frames >= 120, frames, point };
        if (!state.ready && !state.failed) requestAnimationFrame(sample);
      } catch {
        state = { ...state, failed: true };
      }
    }
    requestAnimationFrame(sample);
  }
  window.__html5GestureProbe = Object.freeze({
    prepare, measure,
    snapshot: () => ({ ...state, point: state.point ? [...state.point] : null }),
  });
})();
