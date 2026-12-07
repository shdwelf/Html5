# ACME — authored computational adapters

This is **real implementation of bounded operations**, not another launcher or a
claim that the supplied suite is complete. The original 498,003-byte bundle has
never run. No adapted suite UI, manual-only tool, cipher, live HTTP service,
PostScript generator, speech/astronomy/X11 fidelity or public app is delivered by
this core tranche. The later [complete retained local adaptation](acme-suite.md)
now wires these operations into the actual suite and has separate UI/file/
mobile/lifecycle tests. Keep its evidence distinct from this original core
fixture and the [all-row inert review](acme-review.md).

## Use and verify

```js
import { createAcmeCore } from './tools/utility-restoration/acme-core.mjs';
const core = createAcmeCore();
core.closestFraction('3.141592653589793', '100').closest;
// { numerator: '311', denominator: '99' } — a best-bound semiconvergent
core.offsetDate('1900-02-28', '1').iso; // '1900-03-01', not a leap year
core.transformText('one\ntwo\n', 'reverse-lines'); // 'two\none\n'
core.reverseBytes(Uint8Array.from([0, 255, 195, 169])); // [169, 195, 255, 0]
```

```sh
node --test tests/acme-core.test.mjs
node tests/acme-core-browser.mjs
```

**22 Node cases / five mandatory actual Chromium workflows pass, zero
failures/skips.** They are computational/client/worker controls, **not five suite
UI workflows**. The browser fixture is original, ignored and unbranded as a
replacement; it bundles only three authored worker files. It uses the same
`createAcmeJobClient` as the separate suite UI, real workers, actual completed downloads,
byte readback and saved-file reboot. No supplied source function or private
project is imported, repaired at runtime or executed to obtain coverage.

## Implemented semantics and boundaries

| API / worker operation | What is actually implemented |
| --- | --- |
| `closestFraction(text, maximum)` / `fraction` | Exact BigInt reduction, continued fractions **and a best-bound semiconvergent**; a reduced rational result and exact absolute error, not `parseFloat`/unconditional convergence. Maximum denominator 1–1,000,000,000. Decimal integers/fractions have at most 30 digits per integer and decimal inputs at most 18 places. No exponent, whitespace, partial parse or infinity. Equal errors choose smaller denominator then smaller absolute numerator. |
| `factor(text)` / `factor` | Exact signed, at-most-13-digit integer factorization iterator. Zero refuses; ±1 are units, negative sign is separate and `prime-magnitude` is not a claim that a negative integer is prime. At most **150,000 odd trials**, yielding every **2,048**; unfinished work returns an explicit error, never a prime remainder or partial-success result. Run through the worker, not by draining it on a UI thread. Not cryptographic key generation. |
| `civil`, `offsetDate`, `parseDate` / `date-offset`, `date-parse` | Strict proleptic Gregorian dates in years 0001–9999. Integer day offsets use UTC epoch days, not local DST mutation. Timestamps require seconds and explicit `Z`/±HH:MM, at most millisecond precision and offsets within ±14:00. Reject nonexistent dates, rollover, 24:00, leap seconds, year overflow, ambiguous forms and natural language; **no now/input-length guess**. Date-only results remain civil dates, not inferred local-midnight instants. |
| `calendar('YYYY-MM')` / `calendar` | Sunday-first six-week grid and an actual **78-column, ASCII-only** calendar. Leap centuries and years 1–99/9999 are covered. No notes/buffer persistence or translation of the machine text is implied; the separate suite UI now adds bounded memory notes and real calendar files. |
| `createCountdown(performanceNow)` | Monotonic elapsed-time countdown, 1–86,400 whole seconds; late ticks do not extend it. Stop retains the stopped remaining time; no replay/restart. Regressive/nonfinite/negative/overflow clocks refuse. Timer/visibility/route integration is tested separately in the suite UI. |
| `transformText` / `reverse-lines`, `shuffle-lines`, `reverse-codepoints` | Bounded text and line counts; CRLF/CR normalize to LF for line operations and a terminal LF is preserved. One-action Fisher–Yates **toy**, noncryptographic shuffle. Code-point reversal preserves surrogate pairs but is **not grapheme or byte reversal**; no Unicode normalization. |
| `reverseBytes` / `byte-reverse` | Exact reversal of a copied `Uint8Array`, including NUL/non-UTF-8 bytes. At most **1 MiB**. Node `Buffer` and offset views are copied too, not silently mutated/decoded. |
| `textToHtml` / `text-html` | Escaped text in `pre` or paragraph formatting inside an inert document with deny-all CSP. No raw payload markup, preview execution or sanitizer claim. Defined LF normalization; `pre` export preserves even leading/trailing newlines through actual HTML-parser readback. |
| `highlightLiteral` / `literal-highlight` | Non-overlapping **case-sensitive literal** matches, at most 256 code units per needle / 1,024 matches. Returns text/match segments, never HTML or user regex; exceeding the cap refuses instead of truncating. |
| `palindrome` / `palindrome` | Unicode-code-point comparison, explicit first mismatch, no normalization/implicit CR deletion/compiler/execution. It does not vindicate the supplied false C palindrome claim. |

Text is limited to **65,536 UTF-16 code units / 4,096 lines** where applicable.
Unpaired surrogates refuse rather than silently encode replacements; nontext
control bytes belong in `reverseBytes`. All core methods are dependency-free,
serializable, sessionless and perform no DOM/storage/network/clock read except the
explicit countdown provider (and toy shuffle RNG). HTML is escaped output, not an
active sink. A future adapter must render all other values through text nodes.

## Worker ownership

`acme-worker-entry.mjs` imports only the authored core and allowlisted protocol.
Messages carry monotonically increasing bounded IDs and one operation; cancelled,
replaced, stale or disposed jobs cannot publish a result. Unknown operations,
including `securepage` and `http_ping`, **refuse** rather than invent security or
live connectivity. There is no code/package/config/plugin execution mode.

`acme-jobs.mjs` owns one fresh worker per job, its listeners, a fixed **4,000 ms**
parent deadline and a required URL-release callback. Result/error/cancel/replace/
dispose terminates the worker, clears its timer and releases the URL once.
Captured old messages/deadlines cannot terminate or repopulate a newer job.
The real browser deadline test terminates an **original synthetic infinite
worker**, not supplied or unknown code, and then successfully runs a normal job.
This is not a hostile-code containment/security claim: the parent/browser must
remain responsive, messages already incur structured-clone memory, native/device
scheduling differs and the UI must retain its separately tested input/route/background cleanup.

## Dependency plan, controls and remaining work

No third-party **runtime** is needed for this computational tranche. The browser
fixture's host-only esbuild **0.28.2** is already covered by the existing exact
Quine source/license lock and complete notices; full regression verifies that
lock. No bundled original React/DOM/Scheduler/Lucide/Tailwind lead is executed,
authenticated or newly approved by these core controls. The later suite adopts
its own exact legitimate JS/CSS/full-notice lock and separate linux-x64 host
binary identity lock; see `acme-suite.md`. Original app rights/provenance, full
native source audit and independent security/public/native gates stay open.

Independent controls include exhaustive denominator search for **19,703**
nonnegative fraction inputs with negative variants, a separate one-shot CPython
`fractions.Fraction` oracle on **1,200** deterministic large signed fractions
(zero mismatches; not additional test cases), a prime sieve/product check for
1–999, Zeller weekday/leap arithmetic and separate timezone subprocesses. The
initial **20 pass / two fail** unit receipt is retained: one expected fraction
was not reduced; actual HTML-parser readback also exposed an unwanted export
newline. Fixes retained exact readback, added leading/trailing-newline controls
and corrected the independent expected fraction; no assertion/deadline was lost.

Historical core receipts: `.cache/acme-core/`; current scoped aggregate commands
and logs are in `docs/backlog/queue.json`. The later [complete retained local
suite](acme-suite.md) integrates these operations with real text/binary/calendar
files, three buffers/dated notes, structural DeCSS source text, fixed safe SVG,
illustrative demos and pristine self-export, with separate actual UI acceptance.
Unsupported native/server/security capabilities and six manual-only rows stay
honest. Next is the independent hardware price/shipping/design/BOM workstream;
all original rights/public/security/full-native-source gates remain open.
