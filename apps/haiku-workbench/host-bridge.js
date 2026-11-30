/* Same-origin nested exports use the existing TOP-LEVEL Android save adapter.
 * No new native capability, prompt protocol, automatic share, or fetch fallback.
 * A child Blob is copied into the ancestor's realm so its instanceof check and
 * object-URL receipt map remain authoritative. Browser downloads are unchanged.
 */
(() => {
  if (window.top === window) return;
  function host() {
    try {
      let ancestor = window.parent;
      for (let depth = 0; depth < 4; depth++) {
        if (ancestor.origin !== window.origin) return null;
        if (ancestor.Html5LocalFiles?.version === 1) return ancestor;
        if (ancestor === ancestor.parent) return null;
        ancestor = ancestor.parent;
      }
    } catch { /* Cross-origin embeds cannot borrow a native bridge. */ }
    return null;
  }
  const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL), click = HTMLAnchorElement.prototype.click;
  const owners = new Map();
  URL.createObjectURL = (blob) => {
    const target = host();
    if (!target || !(blob instanceof Blob)) return create(blob);
    const url = target.URL.createObjectURL(new target.Blob([blob], { type: blob.type })); owners.set(url, target); return url;
  };
  URL.revokeObjectURL = (url) => {
    const owner = owners.get(String(url)); owners.delete(String(url));
    if (owner) owner.URL.revokeObjectURL(url); else revoke(url);
  };
  function forward(anchor) {
    const owner = owners.get(anchor.href);
    if (!anchor.hasAttribute('download') || !owner) return false;
    const target = owner.document.createElement('a'); target.href = anchor.href; target.download = anchor.download; target.click(); return true;
  }
  HTMLAnchorElement.prototype.click = function () { if (!forward(this)) return click.call(this); };
  document.addEventListener('click', (event) => {
    const anchor = event.target.closest?.('a[download]');
    if (anchor && forward(anchor)) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('pagehide', () => { for (const [url, owner] of owners) owner.URL.revokeObjectURL(url); owners.clear(); });
})();
