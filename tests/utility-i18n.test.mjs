import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { createUtilityI18n, validateUtilityMessages } from '../tools/utility-restoration/i18n.mjs';
import { DICE_LOCALES, DICE_MESSAGES } from '../tools/utility-restoration/dice-ball-locales.mjs';
const definition = (preferences = []) => ({ locales: DICE_LOCALES, messages: DICE_MESSAGES, preferences });
const tiny = () => ({ locales: [{ id: 'en', label: 'English', dir: 'ltr' }, { id: 'de', label: 'Deutsch', dir: 'ltr' }], messages: { en: { hello: 'Hello {name}', fallback: 'English fallback' }, de: { hello: 'Hallo {name}' } } });

test('language negotiation uses supported primary tags in preference order and rejects malformed/inherited tags', () => {
  const cases = [[['de-CH', 'es-MX'], 'de'], [['zz-ZZ', 'es-AR'], 'es'], [['FR', 'de-DE'], 'de'], [['ES-mx'], 'es'], [[], 'en'], [['de_DE', '__proto__', 'constructor', '<script>', ' en', 'de-' + 'x'.repeat(100)], 'en']];
  for (const [preferences, expected] of cases) assert.equal(createUtilityI18n(definition(preferences)).language, expected);
  const t = createUtilityI18n(definition(['es']));
  for (const bad of ['fr', null, {}, 1, '__proto__', 'constructor', 'de-DE\n']) { assert.equal(t.select(bad), false); assert.equal(t.language, 'es'); }
  assert.equal(t.select('DE-at'), true); assert.equal(t.language, 'de'); assert.equal(t.direction, 'ltr');
});

test('runtime English fallback copies its catalog, has no inherited keys and cannot be externally mutated', () => {
  const data = tiny(), t = createUtilityI18n({ ...data, preferences: ['de'] });
  assert.equal(t.text('fallback'), 'English fallback'); assert.equal(t.text('hello', { name: 'Ada' }), 'Hallo Ada');
  data.messages.de.hello = 'MUTATED'; data.messages.en.fallback = 'MUTATED'; data.locales[1].dir = 'rtl';
  assert.equal(t.text('hello', { name: 'Ada' }), 'Hallo Ada'); assert.equal(t.text('fallback'), 'English fallback'); assert.equal(t.direction, 'ltr');
  assert.equal(t.has('__proto__'), false); assert.equal(t.has('toString'), false);
  assert.throws(() => t.text('__proto__'), /Unknown translation key/u); assert.throws(() => { t.locales[0].id = 'xx'; }, TypeError);
  assert.throws(() => validateUtilityMessages(tiny()), /Incomplete shipped translation: de/u);
});

test('placeholder replacement preserves literal hostile text without HTML or recursive key/value expansion', () => {
  const t = createUtilityI18n({ ...tiny(), preferences: ['de'] }), hostile = '<img src="https://invalid.example/" onerror="globalThis.pwned=1">{name}';
  assert.equal(t.text('hello', { name: hostile }), 'Hallo ' + hostile); assert.equal(globalThis.pwned, undefined);
  assert.throws(() => t.text('hello'), /Missing or invalid/u);
  for (const name of [null, {}, [], () => {}, Infinity, NaN]) assert.throws(() => t.text('hello', { name }), /Missing or invalid/u);
  assert.throws(() => t.text('hello', Object.create({ name: 'inherited' })), /Missing or invalid/u);
  assert.equal(t.text('hello', { name: 3 }), 'Hallo 3');
});

test('catalog validation rejects invalid locales, unknown keys, wrong types, giant entries and changed placeholders', () => {
  const bad = [];
  const mutation = fn => { const data = tiny(); data.messages.de.fallback = 'Deutsch'; fn(data); bad.push(data); };
  mutation(d => d.locales.push({ ...d.locales[0] })); mutation(d => d.locales[1].dir = 'bad'); mutation(d => d.locales[1].id = '../de');
  mutation(d => d.messages.de.hello = 'Hallo {other}'); mutation(d => d.messages.de.hello = []); mutation(d => d.messages.de.extra = 'Unknown');
  mutation(d => d.messages.en.hello = ''); mutation(d => d.messages.de.hello = 'x'.repeat(8193)); mutation(d => d.messages.fr = {});
  for (const data of bad) assert.throws(() => validateUtilityMessages(data));
  assert.throws(() => createUtilityI18n()); assert.throws(() => createUtilityI18n({ locales: [], messages: {} }));
});

test('all three shipped Dice locales have the same 96 keys and placeholders, not an English-only language selector', () => {
  const result = validateUtilityMessages(definition());
  assert.deepEqual(result, { locales: ['en', 'de', 'es'], keys: 96, networkRequired: false, payloadTranslation: false });
  assert.equal(DICE_MESSAGES.de['action.roll'], 'Würfeln'); assert.equal(DICE_MESSAGES.es['action.roll'], 'Tirar dados');
  assert.equal(DICE_MESSAGES.de['die.result'], 'Ergebnis: '); assert.equal(DICE_MESSAGES.es['die.result'], 'Resultado: ');
  for (const id of ['de', 'es']) for (const key of Object.keys(DICE_MESSAGES.en)) assert.equal(typeof DICE_MESSAGES[id][key], 'string', `${id}.${key}`);
  const core = readFileSync(new URL('../tools/utility-restoration/dice-ball-core.mjs', import.meta.url), 'utf8');
  for (const [, key] of core.matchAll(/refuse\('(error\.[a-zA-Z]+)'/gu)) for (const id of ['en', 'de', 'es']) assert.ok(Object.hasOwn(DICE_MESSAGES[id], key), `${id}.${key}`);
  assert.equal(createUtilityI18n(definition(['es'])).text('error.inputLimit', { limit: 4096 }), 'Como máximo 4096 caracteres de entrada');
});

test('localized display decimals use offline Intl; invalid values cannot turn into misleading numeric UI', () => {
  const t = createUtilityI18n(definition(['en'])); assert.equal(t.number(3.5), '3.5'); assert.equal(t.number(50), '50.0');
  t.select('de'); assert.equal(t.number(3.5), '3,5'); assert.equal(t.number(1000.5), '1000,5');
  t.select('es'); assert.equal(t.number(50.5), '50,5'); assert.equal(t.number(2, 0), '2');
  for (const value of [NaN, Infinity, '1.5', null]) assert.throws(() => t.number(value), /Invalid localized number/u);
  for (const digits of [-1, 6, 1.5, '2']) assert.throws(() => t.number(1, digits), /Invalid localized number/u);
});

test('the exact serializable helper works without browser DOM/storage/network or imported executable dependencies', () => {
  const context = vm.createContext({ Intl });
  const t = vm.runInContext('(' + createUtilityI18n.toString() + ')(' + JSON.stringify(definition(['de-DE'])) + ')', context);
  assert.equal(t.language, 'de'); assert.equal(t.text('action.roll'), 'Würfeln'); assert.equal(t.number(3.5), '3,5');
  assert.equal(vm.runInContext('typeof document + ":" + typeof localStorage + ":" + typeof fetch', context), 'undefined:undefined:undefined');
});

test('synthetic RTL metadata and Unicode text are supported by the shared foundation without claiming a shipped Arabic translation', () => {
  const data = { locales: [{ id: 'en', label: 'English', dir: 'ltr' }, { id: 'ar', label: 'العربية', dir: 'rtl' }], messages: { en: { hello: 'Hello {name}' }, ar: { hello: 'مرحبًا {name}' } } };
  validateUtilityMessages(data); const t = createUtilityI18n({ ...data, preferences: ['ar-EG'] });
  assert.equal(t.direction, 'rtl'); assert.equal(t.text('hello', { name: 'שלום / Ada' }), 'مرحبًا שלום / Ada');
  t.select('en'); assert.equal(t.direction, 'ltr'); assert.deepEqual(DICE_LOCALES.map(l => l.id), ['en', 'de', 'es']);
});
