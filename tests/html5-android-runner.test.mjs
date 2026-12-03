import assert from "node:assert/strict";
import { chmodSync, copyFileSync, existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const reporter = new URL("../scripts/report-html5-android-runner.py", import.meta.url);
function report(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "synthetic-android-report-"));
  try {
    for (const [name, contents] of Object.entries(files)) {
      const path = join(dir, name); mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, contents);
    }
    const run = spawnSync("python3", [reporter.pathname, dir], { encoding: "utf8", timeout: 10000 });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("empty testcase failures retain suite-level Android runner death, not just an empty failure label", () => {
  const output = report({ "instrumentation-reports/network-local-files/result.xml":
    '<testsuite><testcase classname="Synthetic" name="file"><failure/></testcase><system-err>Test run failed: Instrumentation process crashed. INSTRUMENTATION_RESULT: shortMsg=Process crashed.</system-err></testsuite>' });
  assert.match(output, /Android-runner-XML/);
  assert.match(output, /shortMsg=Process crashed/);
  assert.match(output, /network-local-files/);
});

test("native aborts and last touchscreen phases survive noisy WebView and Gradle tails", () => {
  const output = report({
    "android-webview-tests.log": "Test run failed to complete: expected 6 tests, received 1\n" + "at Gradle.task()\n".repeat(500),
    "android-webview-logcat.log": "Html5GestureSmoke: start: injecting ACTION_UP\nlibc: Fatal signal 6 (SIGABRT)\nAbort message: synthetic input deadlock\n" + "WebViewFactory: synthetic noise\n".repeat(500),
  });
  assert.match(output, /expected 6 tests, received 1/);
  assert.match(output, /Fatal signal 6/);
  assert.match(output, /synthetic input deadlock/);
  assert.match(output, /injecting ACTION_UP/);
});

test("recovery milestones survive later audio/game stages without exposing page values", () => {
  const output = report({ "android-webview-logcat.log":
    "Html5RecoverySmoke: actual progress received; native cancellation gesture next\n" +
    "Html5RecoverySmoke: cancellation settled; checking counters and hidden result\n" +
    "Html5GestureSmoke: start: touchscreen injection returned\n".repeat(120) });
  assert.match(output, /recovery milestones/);
  assert.match(output, /native cancellation gesture next/);
  assert.match(output, /cancellation settled/);
  assert.ok(output.length < 7000);
});

test("primary testcase failure and suppressed cleanup survive clipping and later test-stage noise", () => {
  const output = report({
    "instrumentation-reports/public-local-files/result.xml": '<testsuite><testcase classname="Synthetic" name="roundTrip"><failure message="primary callback timeout">at Synthetic.primary()\n' + "x".repeat(12000) + '\nSuppressed: secondary cleanup timeout at Synthetic.cleanup()</failure></testcase></testsuite>',
    "android-webview-logcat.log": "Html5LocalFileSmoke: message round trip: submit local decryption\n" +
      "Html5LocalFileSmoke: message round trip failed during wait for local decryption\n" +
      "Html5LocalFileSmoke: message round trip: cleanup failure retained as suppressed\n" +
      "Html5GestureSmoke: later game control\n".repeat(500),
  });
  assert.match(output, /Android-runner-testcase/);
  assert.match(output, /primary callback timeout/); assert.match(output, /Suppressed: secondary cleanup timeout/);
  assert.match(output, /local-file milestones/); assert.match(output, /failed during wait for local decryption/);
  assert.match(output, /submit local decryption/); assert.match(output, /cleanup failure retained as suppressed/);
  assert.ok(output.length < 10000);
});

test("annotation data is escaped and malformed or absent XML is not labeled a passing test", () => {
  const output = report({
    "instrumentation-reports/public-local-files/broken.xml": "<broken",
    "android-webview-tests.log": "Test run failed: 50%\n::notice title=untrusted::not a separate command\r\n",
  });
  assert.match(output, /50%25%0A::notice/);
  assert.equal(output.split("\n").filter((line) => line.startsWith("::notice")).length, 0);
  const absent = report();
  assert.match(absent, /does not establish success or a root cause/);
});

test("suite diagnostics keep early cause and late context with bounded annotation count and size", () => {
  const files = {};
  for (let i = 0; i < 28; i++) files[`instrumentation-reports/synthetic/${i}.xml`] =
    `<testsuite><system-err>early synthetic cause ${"x".repeat(12000)} late context</system-err></testsuite>`;
  const output = report(files), annotations = output.trimEnd().split("\n");
  assert.equal(annotations.length, 12);
  for (const line of annotations) {
    assert.ok(line.length < 3200);
    assert.match(line, /early synthetic cause/);
    assert.match(line, /late context/);
    assert.match(line, /bounded middle omitted/);
  }
});

test("lost-emulator and bounded host evidence are retained without treating normal lmkd initialization as an OOM", () => {
  const output = report({
    "android-webview-logcat.log": "lowmemorykiller: lmkd updated properties successfully\nlowmemorykiller: closing lmkd data connection\n",
    "android-webview-tests.log": "com.android.ddmlib.AdbCommandRejectedException: device 'emulator-5554' not found\nTest run failed to complete. Expected 1 tests, received 0\n",
    "android-webview-host.log": "synthetic pre-teardown resource snapshot\nmemory.events: oom_kill 1\nOut of memory: Killed process synthetic qemu\n",
  });
  assert.match(output, /device 'emulator-5554' not found/);
  assert.match(output, /Android-runner-host/);
  assert.match(output, /oom_kill 1/);
  assert.doesNotMatch(output, /lmkd updated properties successfully|closing lmkd data connection/);
});

test("phase capture freezes only its bounded byte ranges before later phases overwrite the global tail", () => {
  const dir = mkdtempSync(join(tmpdir(), "synthetic-android-phase-"));
  try {
    const earlier = "earlier unrelated phase\n";
    const gradle = "=== public-local-files ===\nsynthetic public output\n=== public-local-files exit=124 ===\n";
    const logcat = "x".repeat(2 * 1024 * 1024 + 64) + "\nHtml5LocalFileSmoke: public still waiting for synthetic picker\n";
    writeFileSync(join(dir, "android-webview-tests.log"), earlier + gradle);
    writeFileSync(join(dir, "android-webview-logcat.log"), earlier + logcat);
    const result = spawnSync("python3", [reporter.pathname, "--capture-phase", dir, "public-local-files", String(Buffer.byteLength(earlier)), String(Buffer.byteLength(earlier))], { encoding: "utf8", timeout: 10000 });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(join(dir, "android-webview-public-local-files-gradle.log"), "utf8"), gradle);
    const captured = join(dir, "android-webview-public-local-files-logcat.log");
    assert.equal(statSync(captured).size, 2 * 1024 * 1024);
    assert.match(readFileSync(captured, "utf8"), /public still waiting/);
    assert.doesNotMatch(readFileSync(captured, "utf8"), /earlier unrelated/);
    writeFileSync(join(dir, "android-webview-logcat.log"), "Html5LocalFileSmoke: later network-only milestone\n".repeat(50000));
    const output = spawnSync("python3", [reporter.pathname, dir], { encoding: "utf8", timeout: 10000 });
    assert.equal(output.status, 0, output.stderr);
    const first = output.stdout.split("\n")[0];
    assert.match(first, /Android-runner-phase/); assert.match(first, /public-local-files: host exit=124/);
    assert.match(first, /public still waiting/); assert.doesNotMatch(first, /network-only/);
    assert.match(first, /not test counts or an established cause/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("phase capture rejects unknown names, negative/stale offsets and symlinked inputs or outputs", () => {
  const dir = mkdtempSync(join(tmpdir(), "synthetic-android-phase-negative-"));
  const capture = (label = "public-local-files", start = "0") => spawnSync("python3", [reporter.pathname, "--capture-phase", dir, label, start, "0"], { encoding: "utf8", timeout: 10000 });
  try {
    const source = join(dir, "android-webview-tests.log"), target = join(dir, "android-webview-public-local-files-gradle.log");
    writeFileSync(source, "synthetic\n"); writeFileSync(join(dir, "android-webview-logcat.log"), "synthetic\n");
    for (const [label, offset] of [["../../outside", "0"], ["public-local-files", "-1"], ["public-local-files", "999"], ["public-local-files", "not-a-number"]]) assert.equal(capture(label, offset).status, 1);
    symlinkSync(source, target); assert.equal(capture().status, 1); rmSync(target);
    const other = join(dir, "synthetic-other.log"); writeFileSync(other, "do not overwrite\n"); rmSync(source); symlinkSync(other, source);
    assert.equal(capture().status, 1); assert.equal(readFileSync(other, "utf8"), "do not overwrite\n");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("failed phase milestones take annotation priority over many XML reports and later passing phases", () => {
  const files = {
    "android-webview-public-local-files-gradle.log": "=== public-local-files exit=124 ===\n",
    "android-webview-public-local-files-logcat.log": "Html5LocalFileSmoke: public synthetic wait before timeout\nHtml5GestureSmoke: public native picker requested\n",
    "android-webview-network-local-files-gradle.log": "=== network-local-files exit=0 ===\n",
    "android-webview-network-local-files-logcat.log": "Html5LocalFileSmoke: network completed\n",
    "android-webview-logcat.log": "Html5GestureSmoke: later game event\n".repeat(60000),
  };
  for (let i = 0; i < 28; i++) files[`instrumentation-reports/synthetic/${i}.xml`] = '<testsuite><system-err>unrelated synthetic suite diagnostics</system-err></testsuite>';
  const lines = report(files).trimEnd().split("\n");
  assert.equal(lines.length, 12); assert.match(lines[0], /Android-runner-phase/);
  assert.match(lines[0], /public synthetic wait before timeout/); assert.match(lines[0], /public native picker requested/);
  assert.doesNotMatch(lines[0], /network completed|later game event/);
  assert.ok(lines.every(line => line.length < 4000));
});

test("real shell runner preserves a mocked exit 124, clears stale XML and isolates all five phase copies without device claims", () => {
  const dir = mkdtempSync(join(tmpdir(), "synthetic-android-shell-"));
  const cwd = join(dir, "apps/html5-offline-launcher");
  const executable = (path, text) => { mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, text); chmodSync(path, 0o755); };
  try {
    mkdirSync(join(cwd, "app/build/instrumentation-reports/public-local-files"), { recursive: true });
    writeFileSync(join(cwd, "app/build/instrumentation-reports/public-local-files/stale.xml"), "<testsuite/>");
    mkdirSync(join(dir, "scripts"), { recursive: true }); copyFileSync(reporter, join(dir, "scripts/report-html5-android-runner.py"));
    executable(join(dir, "bin/adb"), "#!/usr/bin/env bash\nexit 0\n");
    executable(join(dir, "bin/sudo"), "#!/usr/bin/env bash\nexit 1\n");
    executable(join(cwd, "gradlew"), `#!/usr/bin/env bash
set -eu
count=0
if [[ -f app/build/synthetic-count ]]; then read -r count < app/build/synthetic-count; fi
count=$((count + 1)); printf '%s\\n' "$count" > app/build/synthetic-count
labels=(public-local-files network-local-files public-openpgp-recovery public-audio-policy public-headline-harry)
label="\${labels[count - 1]}"
printf 'synthetic Gradle: %s\\n' "$label"
printf 'Html5LocalFileSmoke: synthetic %s milestone\\n' "$label" >> app/build/android-webview-logcat.log
if [[ "$count" == 1 ]]; then exit 124; fi
flavor=public; if [[ "$count" == 2 ]]; then flavor=network; fi
output="app/build/outputs/androidTest-results/connected/debug/flavors/$flavor"
mkdir -p "$output"; printf '<testsuite><testcase name="synthetic-only"/></testsuite>\\n' > "$output/result.xml"
`);
    const runner = new URL("../scripts/test-html5-android-webview.sh", import.meta.url);
    const result = spawnSync("bash", [runner.pathname], { cwd, env: { ...process.env, PATH: join(dir, "bin") + ":" + process.env.PATH }, encoding: "utf8", timeout: 15000 });
    assert.equal(result.status, 1, result.stderr);
    const log = readFileSync(join(cwd, "app/build/android-webview-tests.log"), "utf8");
    assert.match(log, /public-local-files exit=124/); assert.match(log, /public-headline-harry exit=0/);
    assert.equal((log.match(/=== [^\n]+ exit=/g) || []).length, 5);
    assert.equal(existsSync(join(cwd, "app/build/instrumentation-reports/public-local-files/stale.xml")), false);
    for (const phase of ["public-local-files", "network-local-files", "public-openpgp-recovery", "public-audio-policy", "public-headline-harry"]) {
      for (const kind of ["gradle", "logcat"]) {
        const text = readFileSync(join(cwd, `app/build/android-webview-${phase}-${kind}.log`), "utf8");
        assert.match(text, new RegExp(phase));
        for (const other of ["public-local-files", "network-local-files", "public-openpgp-recovery", "public-audio-policy", "public-headline-harry"].filter(p => p !== phase)) assert.ok(!text.includes(other), `${phase} must not include ${other}`);
      }
    }
    const workflow = readFileSync(new URL("../.github/workflows/html5-offline-launcher-build.yml", import.meta.url), "utf8");
    assert.match(workflow, /app\/build\/android-webview-\*\.log/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const buildWrapper = new URL("../scripts/run-html5-android-ci.sh", import.meta.url);
function build(script) {
  const dir = mkdtempSync(join(tmpdir(), "synthetic-android-build-"));
  try {
    const log = join(dir, "public-build.log");
    const result = spawnSync("bash", [buildWrapper.pathname, log, "--", "bash", "-c", script], { encoding: "utf8", timeout: 10000 });
    return { ...result, log: readFileSync(log, "utf8") };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("build wrapper preserves success and the original nonzero exit code without retries", () => {
  const good = build("printf 'synthetic build succeeded\\n'");
  assert.equal(good.status, 0); assert.match(good.stdout, /synthetic build succeeded/);
  assert.doesNotMatch(good.stdout, /::error/);
  const bad = build("printf 'FAILURE: synthetic build refused\\nCaused by: unavailable public dependency\\n' >&2; exit 23");
  assert.equal(bad.status, 23); assert.match(bad.stdout, /command exited 23/);
  assert.match(bad.stdout, /Caused by: unavailable public dependency/);
  assert.equal(bad.log.split("FAILURE:").length, 2);
});

test("build failure annotations escape untrusted log data and retain early causes before long stack tails", () => {
  const result = build("printf 'error: 50%% synthetic failure\\n::notice title=untrusted::not a command\\n'; for i in {1..1000}; do printf 'at synthetic.Gradle.task()\\n'; done; exit 1");
  assert.equal(result.status, 1); assert.match(result.stdout, /50%25 synthetic failure/);
  assert.match(result.stdout, /%0A::notice/);
  assert.equal(result.stdout.split("\n").filter((line) => line.startsWith("::notice")).length, 0);
  assert.ok(result.stdout.length < 13000);
});

const completeSummary = () => ({ schema: 1, phases: Object.entries({ "public-local-files": 8, "network-local-files": 8, "public-openpgp-recovery": 3, "public-audio-policy": 1, "public-headline-harry": 1 })
  .map(([phase, tests]) => ({ phase, exit: 0, tests, passed: tests, failed: 0, skipped: 0, firstFailure: null })) });
function validate(summary) {
  const dir = mkdtempSync(join(tmpdir(), "synthetic-android-complete-"));
  try {
    const path = join(dir, "summary.json");
    if (summary !== undefined) writeFileSync(path, typeof summary === "string" ? summary : JSON.stringify(summary));
    return spawnSync("python3", [reporter.pathname, "--require-complete", path], { encoding: "utf8", timeout: 10000 });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("Android completion gate requires all 21 passing actual results and five zero exits", () => {
  const result = validate(completeSummary());
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /21 passed, zero failed\/skipped/);
});

test("Android completion gate counts match every current local-file instrumentation test, including the binary-message and restored-app pickers", () => {
  const source = readFileSync(new URL("../apps/html5-offline-launcher/app/src/androidTest/java/org/arena/html5launcher/LocalFileExportSmokeTest.java", import.meta.url), "utf8");
  const actual = (source.match(/@Test\b/gu) || []).length;
  assert.equal(actual, 8);
  for (const phase of completeSummary().phases.filter((phase) => phase.phase.endsWith("local-files"))) assert.equal(phase.tests, actual);
  // An old seven-case result must not satisfy the expanded eight-case gate.
  const stale = completeSummary(); stale.phases[0].tests = 7; stale.phases[0].passed = 7;
  assert.equal(validate(stale).status, 1);
});

test("Android completion gate refuses partial/no results, skips, failures or nonzero phase exit even if a runner claims success", () => {
  for (const change of [
    (s) => { s.phases[0].tests = 5; s.phases[0].passed = 5; },
    (s) => { s.phases[1].skipped = 1; s.phases[1].passed = 5; },
    (s) => { s.phases[1].failed = 1; s.phases[1].passed = 5; },
    (s) => { s.phases[2].exit = 1; },
    (s) => { s.phases[3].exit = 1; },
    (s) => { s.phases[4].exit = null; s.phases[4].tests = 0; s.phases[4].passed = 0; },
    (s) => { s.phases[2].tests = 2; s.phases[2].passed = 2; },
    (s) => { s.phases[2].skipped = 1; s.phases[2].passed = 2; },
    (s) => { s.phases.splice(2, 1); },
    (s) => { s.phases[0].tests = true; },
  ]) {
    const summary = completeSummary(); change(summary);
    const result = validate(summary);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stdout, /Android-WebView-incomplete/);
  }
});

test("Android completion gate refuses malformed, missing, duplicate or unknown phase metadata", () => {
  for (const summary of [undefined, "{broken", {}, { schema: 1, phases: [] },
    { schema: true, phases: completeSummary().phases },
    { schema: 1, phases: [null, ...completeSummary().phases.slice(1)] },
    { schema: 1, phases: [completeSummary().phases[1], ...completeSummary().phases.slice(1)] },
    { schema: 1, phases: [{ phase: "untrusted\n::notice title=fake::no" }, ...completeSummary().phases.slice(1)] },
  ]) {
    const result = validate(summary);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stdout, /Android-WebView-incomplete/);
    assert.doesNotMatch(result.stdout, /::notice/);
  }
});

test("smoke orchestration runs every independent gate exactly once, preserves failures and never substitutes missing native acceptance", () => {
  for (const codes of [[0, 0, 0], [23, 0, 0], [0, 124, 0], [0, 0, 19], [17, 9, 1]]) {
    const dir = mkdtempSync(join(tmpdir(), "synthetic-android-gates-"));
    const cwd = join(dir, "apps/html5-offline-launcher");
    const executable = (path, text) => { mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, text); chmodSync(path, 0o755); };
    try {
      mkdirSync(cwd, { recursive: true });
      executable(join(dir, "bin/adb"), "#!/usr/bin/env bash\nexit 0\n");
      for (const [index, label, script] of [[0, "network-icons", "test-html5-network-icons.sh"], [1, "volume-coinstall", "test-html5-volume-coinstall.sh"], [2, "webview", "test-html5-android-webview.sh"]]) {
        executable(join(dir, "scripts", script), `#!/usr/bin/env bash\nset -eu\ntest -f app/build/android-webview-setup-logcat.log\nprintf '${label}\\n' >> app/build/synthetic-invocations\nexit ${codes[index]}\n`);
      }
      const result = spawnSync("bash", [new URL("../scripts/test-html5-android-smoke.sh", import.meta.url).pathname], { cwd, env: { ...process.env, PATH: join(dir, "bin") + ":" + process.env.PATH }, encoding: "utf8", timeout: 10000 });
      assert.equal(result.status, codes.some(Boolean) ? 1 : 0, result.stderr);
      assert.equal(readFileSync(join(cwd, "app/build/synthetic-invocations"), "utf8"), "network-icons\nvolume-coinstall\nwebview\n");
      const log = readFileSync(join(cwd, "app/build/android-webview-orchestration.log"), "utf8");
      for (const [index, label] of ["network-icons", "volume-coinstall", "webview"].entries()) assert.ok(log.includes(`=== smoke ${label} exit=${codes[index]} ===`));
      const gate = spawnSync("python3", [reporter.pathname, "--require-gates", join(cwd, "app/build/android-webview-orchestration.log")], { encoding: "utf8", timeout: 10000 });
      assert.equal(gate.status, codes.some(Boolean) ? 1 : 0, gate.stderr);
      if (codes.some(Boolean)) assert.doesNotMatch(gate.stdout, /Android-smoke-gates/);
      else {
        const receipt = JSON.parse(gate.stdout.split("::notice title=Android-smoke-gates::")[1]);
        assert.deepEqual(receipt, { schema: 1, gates: ["network-icons", "volume-coinstall", "webview"].map(name => ({ gate: name, exit: 0 })) });
      }
      assert.equal(validate(undefined).status, 1, "even three zero shell exits cannot replace the separate 21-result native completion gate");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
});

test("strict smoke gate validation refuses partial, duplicate, unknown, reordered, malformed, symlinked and oversized receipts", () => {
  const valid = ["network-icons", "volume-coinstall", "webview"].map((label) => `=== smoke ${label} exit=0 ===`).join("\n") + "\n";
  const dir = mkdtempSync(join(tmpdir(), "synthetic-android-gate-negative-"));
  const path = join(dir, "orchestration.log");
  const check = () => spawnSync("python3", [reporter.pathname, "--require-gates", path], { encoding: "utf8", timeout: 10000 });
  try {
    assert.equal(check().status, 1);
    for (const text of ["", valid.replace("=== smoke network-icons exit=0 ===\n", ""),
      valid + "=== smoke webview exit=0 ===\n", valid.replace("volume-coinstall", "network-icons"),
      valid.replace("volume-coinstall", "unknown"), valid.split("\n").reverse().join("\n"),
      valid.replace("exit=0", "exit=124"), valid.replace("exit=0", "exit=-1"), valid.replace("exit=0", "exit=00"),
      valid.replace("exit=0", "exit=untrusted\n::notice title=fake::no"), "x".repeat(65537) + valid]) {
      writeFileSync(path, text); const result = check();
      assert.equal(result.status, 1, text.slice(0, 120)); assert.match(result.stdout, /Android-smoke-incomplete/); assert.doesNotMatch(result.stdout, /::notice/);
    }
    writeFileSync(path, valid); assert.equal(check().status, 0);
    const source = join(dir, "source.log"); writeFileSync(source, valid); rmSync(path); symlinkSync(source, path); assert.equal(check().status, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("early co-install evidence stays visible even when all later WebView gates execute successfully", () => {
  const output = report({
    "android-webview-orchestration.log": "=== smoke network-icons exit=0 ===\n=== smoke volume-coinstall exit=17 ===\n=== smoke webview exit=0 ===\n",
    "android-webview-volume-coinstall.log": "Co-install: installing public APK on the CI emulator\nadb: failed to install synthetic APK: INSTALL_FAILED_SYNTHETIC\n" + "at synthetic.Gradle.task()\n".repeat(1000),
    "android-webview-setup-logcat.log": "Test run failed: synthetic early device failure\n",
    "android-webview-logcat.log": "Html5GestureSmoke: later passing game phase\n".repeat(3000),
  });
  assert.match(output.split("\n")[0], /Android-runner-gate.*volume-coinstall: smoke gate exit=17/);
  assert.match(output, /INSTALL_FAILED_SYNTHETIC/); assert.match(output, /Android-runner-setup/);
  assert.match(output, /not native test acceptance/);
  assert.ok(output.length < 10000);
});

function additionalGate(kind, { code = 0, xml, installCode = 0 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "synthetic-additional-android-gate-"));
  const cwd = join(dir, "apps/html5-offline-launcher");
  const flavor = kind === "network-icons" ? "network" : "volume2";
  const receipt = kind === "network-icons" ? "network-icons" : "volume2-catalog";
  const executable = (path, text) => { mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, text); chmodSync(path, 0o755); };
  try {
    mkdirSync(join(cwd, "app/build/instrumentation-reports", receipt), { recursive: true });
    writeFileSync(join(cwd, "app/build/instrumentation-reports", receipt, "stale.xml"), "<testsuite/>");
    for (const profile of ["public", "volume2"]) {
      const path = join(cwd, `app/build/outputs/apk/${profile}/debug/app-${profile}-debug.apk`);
      mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, "synthetic non-APK placeholder; never installed");
    }
    executable(join(dir, "bin/adb"), `#!/usr/bin/env bash\nif [[ "$1" == install ]]; then exit ${installCode}; fi\nprintf 'package:/synthetic/base.apk\\n'\n`);
    executable(join(cwd, "gradlew"), `#!/usr/bin/env bash\nset -eu\noutput=app/build/outputs/androidTest-results/connected/debug/flavors/${flavor}\nmkdir -p "$output"\nprintf '%s' "$SYNTHETIC_XML" > "$output/result.xml"\nprintf 'Synthetic Gradle exit=${code}\\n'\nexit ${code}\n`);
    const script = new URL(`../scripts/test-html5-${kind === "network-icons" ? "network-icons" : "volume-coinstall"}.sh`, import.meta.url);
    const result = spawnSync("bash", [script.pathname], { cwd, env: { ...process.env, PATH: join(dir, "bin") + ":" + process.env.PATH, SYNTHETIC_XML: xml || "<testsuite/>" }, encoding: "utf8", timeout: 10000 });
    return { ...result, stale: existsSync(join(cwd, "app/build/instrumentation-reports", receipt, "stale.xml")), copied: existsSync(join(cwd, "app/build/instrumentation-reports", receipt, "result.xml")) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const iconCase = '<testcase classname="org.arena.html5launcher.NetworkIconSmokeTest" name="everyAliasedIconServesOriginalPngAtItsOriginalAppOrigin"/>';
const volumeCases = ['independentPackageContainsOnlyOfflineVolumeTwo', 'volumeCatalogSearchAndPackagedMapEntrypointOpen'].map(name => `<testcase classname="org.arena.html5launcher.VolumeCatalogSmokeTest" name="${name}"/>`);

test("additional Android gate scripts retain failing XML and original exits instead of accepting passing-looking mock reports", () => {
  for (const [kind, cases] of [["network-icons", [iconCase]], ["volume-coinstall", volumeCases]]) {
    const xml = `<testsuite>${cases.join("")}</testsuite>`;
    const good = additionalGate(kind, { xml }); assert.equal(good.status, 0, good.stderr); assert.equal(good.stale, false); assert.equal(good.copied, true);
    const bad = additionalGate(kind, { xml, code: 23 }); assert.equal(bad.status, 23); assert.equal(bad.stale, false); assert.equal(bad.copied, true);
    for (const invalid of ["<testsuite/>", `<testsuite>${cases.join("")}${cases[0]}</testsuite>`, xml.replace("/>", "><skipped/></testcase>"), xml.replace("/>", "><failure/></testcase>")]) assert.notEqual(additionalGate(kind, { xml: invalid }).status, 0);
  }
  const installFailed = additionalGate("volume-coinstall", { installCode: 17 });
  assert.equal(installFailed.status, 17); assert.equal(installFailed.stale, false); assert.equal(installFailed.copied, false);
});
