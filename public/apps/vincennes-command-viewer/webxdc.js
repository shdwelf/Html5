/* webxdc simulator shim — a messenger overrides this file at runtime.
 * Present so the bundle also runs from a plain static server, where it is a
 * solo session: updates are accepted and never delivered to anyone. */
window.webxdc = window.webxdc || {
  selfAddr: "local@device",
  selfName: "local",
  sendUpdate() {},
  setUpdateListener: async () => 0,
  getAllUpdates: async () => [],
};
