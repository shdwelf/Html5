/** Offline, text-only UI translations. Never translates imported/user payloads,
 * wordlists, identifiers, ISO timestamps or machine-readable export schemas.
 * Self-contained so builders can embed the exact same implementation under CSP.
 */
export function createUtilityI18n({ locales, messages, preferences = [] } = {}) {
  const own = (value, key) => value !== null && typeof value === 'object' && Object.hasOwn(value, key);
  const tokenNames = text => [...new Set([...text.matchAll(/\{([a-zA-Z][a-zA-Z0-9]*)\}/gu)].map(m => m[1]))].sort().join(',');
  if (!Array.isArray(locales) || !locales.length || locales.length > 32 || !own(messages, 'en')) throw Error('Invalid offline translation catalog');
  const metadata = [], seen = new Set(), catalog = Object.create(null);
  for (const locale of locales) {
    if (!locale || typeof locale.id !== 'string' || !/^[a-z]{2,3}$/u.test(locale.id) || seen.has(locale.id) || typeof locale.label !== 'string' || !locale.label || locale.label.length > 80 || !['ltr', 'rtl'].includes(locale.dir) || !own(messages, locale.id)) throw Error('Invalid or duplicate translation locale');
    seen.add(locale.id); metadata.push(Object.freeze({ id: locale.id, label: locale.label, dir: locale.dir }));
  }
  if (!seen.has('en') || Object.keys(messages).some(id => !seen.has(id))) throw Error('Translation locales do not match messages');
  const keys = Object.keys(messages.en);
  if (!keys.length || keys.length > 512) throw Error('Invalid translation key count');
  for (const key of keys) {
    if (!/^[a-z][a-zA-Z0-9.]*$/u.test(key) || typeof messages.en[key] !== 'string' || !messages.en[key] || messages.en[key].length > 8192) throw Error('Invalid English translation entry');
  }
  for (const { id } of metadata) {
    const entries = messages[id];
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw Error('Invalid translation messages');
    catalog[id] = Object.create(null);
    for (const key of Object.keys(entries)) {
      const text = entries[key];
      if (!own(messages.en, key) || typeof text !== 'string' || !text || text.length > 8192 || tokenNames(text) !== tokenNames(messages.en[key])) throw Error('Translation key/type/placeholder mismatch: ' + id + '.' + key);
      catalog[id][key] = text;
    }
    Object.freeze(catalog[id]);
  }
  Object.freeze(catalog); Object.freeze(metadata);
  function resolve(value) {
    if (typeof value !== 'string' || value.length > 80 || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/iu.test(value)) return null;
    const id = value.toLowerCase().split('-')[0];
    return seen.has(id) ? id : null;
  }
  let current = 'en';
  if (Array.isArray(preferences)) for (const value of preferences.slice(0, 32)) {
    const id = resolve(value); if (id) { current = id; break; }
  }
  function select(value) {
    const id = resolve(value);
    if (!id) return false;
    current = id; return true;
  }
  function text(key, values = {}) {
    if (!own(catalog.en, key)) throw Error('Unknown translation key: ' + String(key).slice(0, 100));
    const template = own(catalog[current], key) ? catalog[current][key] : catalog.en[key];
    return template.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/gu, (_, name) => {
      if (!own(values, name) || !['string', 'number'].includes(typeof values[name]) || (typeof values[name] === 'number' && !Number.isFinite(values[name]))) throw Error('Missing or invalid translation placeholder: ' + name);
      return String(values[name]);
    });
  }
  function number(value, digits = 1) {
    if (!Number.isFinite(value) || !Number.isInteger(digits) || digits < 0 || digits > 5) throw Error('Invalid localized number');
    return new Intl.NumberFormat(current, { useGrouping: false, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  }
  return Object.freeze({ text, number, select, resolve, has: key => own(catalog.en, key), get language() { return current; }, get direction() { return metadata.find(m => m.id === current).dir; }, locales: metadata });
}

/** Build/review gate: shipped locales must be complete. Runtime still falls
 * back to English for a missing entry, so a later partial catalog fails here
 * rather than crashing an already saved offline app.
 */
export function validateUtilityMessages(definition) {
  const translator = createUtilityI18n(definition), expected = Object.keys(definition.messages.en).sort();
  for (const { id } of translator.locales) {
    if (JSON.stringify(Object.keys(definition.messages[id]).sort()) !== JSON.stringify(expected)) throw Error('Incomplete shipped translation: ' + id);
  }
  return Object.freeze({ locales: translator.locales.map(l => l.id), keys: expected.length, networkRequired: false, payloadTranslation: false });
}
