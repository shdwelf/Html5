import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const root = new URL("../apps/html5-offline-launcher/app/src/main/", import.meta.url);
const script = readFileSync(new URL("assets/launcher/local-files.js", root), "utf8");
const java = readFileSync(new URL("java/org/arena/html5launcher/LocalFileExports.java", root), "utf8");
const activity = readFileSync(new URL("java/org/arena/html5launcher/MainActivity.java", root), "utf8");
const client = readFileSync(new URL("java/org/arena/html5launcher/OfflineAssetWebViewClient.java", root), "utf8");
function boot({ finishStatus = "saved", failChunk = false } = {}) {
  const dom = new JSDOM("<!doctype html><body><p>synthetic</p></body>", { url: "https://app-synthetic.invalid/index.html", runScripts: "outside-only" });
  const window = dom.window, chunks = [], calls = [], revoked = [];
  let blobCount = 0;
  window.Blob = Blob;
  window.URL.createObjectURL = () => `blob:https://app-synthetic.invalid/${++blobCount}`;
  window.URL.revokeObjectURL = (url) => revoked.push(url);
  window.prompt = (message, payload) => {
    assert.equal(message, "html5-local-file-v1");
    const data = JSON.parse(payload); calls.push(data);
    if (data.op === "begin") return JSON.stringify({ status: "ready", id: "synthetic-request-id" });
    assert.equal(data.id, "synthetic-request-id");
    if (data.op === "chunk") {
      if (failChunk) return JSON.stringify({ status: "error", message: "Synthetic disk-full refusal" });
      assert.equal(data.seq, chunks.length);
      const chunk = Buffer.from(data.base64, "base64"); assert.ok(chunk.length <= 32768);
      chunks.push(chunk); return JSON.stringify({ status: "chunk", seq: chunks.length });
    }
    if (data.op === "cancel") return JSON.stringify({ status: "canceled" });
    const bytes = Buffer.concat(chunks);
    return JSON.stringify({ status: finishStatus, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
  };
  window.eval(script);
  return { dom, window, chunks, calls, revoked, close: () => dom.window.close() };
}
const until = async (predicate) => {
  for (let i = 0; i < 100; i++) { if (predicate()) return; await new Promise((resolve) => setTimeout(resolve, 5)); }
  assert.fail("local file adapter did not settle");
};

test("native adapter sends exact binary/Unicode bytes in ordered bounded chunks and returns only a verified receipt", async () => {
  const ui = boot();
  try {
    const expected = Buffer.concat([Buffer.from("synthetic research — café 🔐\0\r\n"), Buffer.alloc(80000, 0x81)]);
    const receipt = await ui.window.Html5LocalFiles.save(new Blob([expected], { type: "application/pgp-encrypted" }), "synthetic.asc");
    assert.deepEqual(Buffer.concat(ui.chunks), expected);
    assert.equal(ui.calls[0].name, "synthetic.asc"); assert.equal(ui.calls[0].size, expected.length);
    assert.equal(receipt.status, "saved"); assert.equal(receipt.bytes, expected.length);
    assert.equal(receipt.sha256, createHash("sha256").update(expected).digest("hex"));
    assert.deepEqual(Object.keys(receipt).sort(), ["bytes", "sha256", "status"]);
    assert.equal(Object.isFrozen(ui.window.Html5LocalFiles), true);
  } finally { ui.close(); }
});

test("legacy Blob anchor exports survive immediate revoke and work when the anchor is detached", async () => {
  const ui = boot();
  try {
    const blob = new Blob(["synthetic preset only"], { type: "application/json" });
    const url = ui.window.URL.createObjectURL(blob), anchor = ui.window.document.createElement("a");
    anchor.href = url; anchor.download = "synthetic-settings.json";
    anchor.click(); ui.window.URL.revokeObjectURL(url);
    await until(() => ui.calls.some((call) => call.op === "finish"));
    assert.equal(Buffer.concat(ui.chunks).toString(), "synthetic preset only");
    assert.deepEqual(ui.revoked, [url]);
    assert.match(ui.window.document.getElementById("html5-local-save-status").textContent, /read-back verified/);
  } finally { ui.close(); }
});

test("actual delegated download clicks are intercepted, but remote/data downloads are not fetched or silently saved", async () => {
  const ui = boot();
  try {
    const anchor = ui.window.document.createElement("a");
    anchor.href = ui.window.URL.createObjectURL(new Blob(["synthetic clicked bytes"])); anchor.download = "clicked.txt";
    ui.window.document.body.append(anchor);
    const event = new ui.window.MouseEvent("click", { bubbles: true, cancelable: true });
    anchor.dispatchEvent(event); assert.equal(event.defaultPrevented, true);
    await until(() => ui.calls.some((call) => call.op === "finish"));
    assert.equal(Buffer.concat(ui.chunks).toString(), "synthetic clicked bytes");
    await until(() => ui.window.document.getElementById("html5-local-save-status").textContent.includes("read-back verified"));
    const before = ui.calls.length;
    const remote = ui.window.document.createElement("a");
    remote.download = "remote.asc"; remote.href = "https://remote.example.invalid/private.asc"; remote.click();
    assert.equal(ui.calls.length, before);
    assert.match(ui.window.document.getElementById("html5-local-save-status").textContent, /no local save is confirmed/);
    assert.doesNotMatch(script, /\bfetch\s*\(|XMLHttpRequest|FileReader|localStorage|sessionStorage|indexedDB/);
  } finally { ui.close(); }
});

test("cancellation, disk refusal, oversized files and overlapping requests never report save success", async () => {
  const cancel = boot({ finishStatus: "canceled" }), failure = boot({ failChunk: true }), limits = boot();
  try {
    const canceled = await cancel.window.Html5LocalFiles.save(new Blob(["not saved"]), "cancel.asc");
    assert.equal(canceled.status, "canceled"); assert.equal(canceled.sha256, undefined);
    await assert.rejects(failure.window.Html5LocalFiles.save(new Blob(["disk full"]), "fail.asc"), /disk-full/);
    assert.ok(failure.calls.some((call) => call.op === "cancel"));
    assert.equal(failure.calls.some((call) => call.op === "finish"), false);
    class OversizedBlob extends Blob { get size() { return 64 * 1024 * 1024 + 1; } }
    await assert.rejects(limits.window.Html5LocalFiles.save(new OversizedBlob(), "too-large.bin"), /64 MiB/);
    assert.equal(limits.calls.length, 0);
    const first = limits.window.Html5LocalFiles.save(new Blob(["first"]), "first.asc");
    await assert.rejects(limits.window.Html5LocalFiles.save(new Blob(["second"]), "second.asc"), /Another local save/);
    await first;
  } finally { cancel.close(); failure.close(); limits.close(); }
});

test("Android export and import are system-picker-only, bounded and scoped to matching packaged HTTPS origins", () => {
  assert.match(activity, /new LocalFileExports\(this, assetClient::isPackagedAppOrigin\)/);
  assert.match(activity, /onJsPrompt[\s\S]*localFiles\.handle\(view\.getUrl\(\), url/);
  assert.match(activity, /ACTION_OPEN_DOCUMENT/);
  assert.match(activity, /FLAG_GRANT_READ_URI_PERMISSION/);
  assert.match(activity, /"content"\.equals\(uri\.getScheme\(\)\)/);
  assert.match(client, /isPackagedAppOrigin[\s\S]*!CATALOG_HOST\.equalsIgnoreCase/);
  assert.match(java, /!trusted\.test\(caller\)/);
  assert.match(java, /!topOrigin\.equals\(origin\(caller\)\)/);
  assert.match(java, /uri\.getUserInfo\(\) != null/);
  assert.match(java, /MAX_BYTES = 64L \* 1024 \* 1024/);
  assert.match(java, /ACTION_CREATE_DOCUMENT/);
  assert.match(java, /openOutputStream\(destination, "wt"\)/);
  assert.match(java, /openInputStream\(destination\)/);
  assert.match(java, /MessageDigest\.isEqual\(expected, actual\.digest\(\)\)/);
  assert.match(java, /"content"\.equals\(data\.getData\(\)\.getScheme\(\)\)/);
  assert.match(java, /current\.file\.delete\(\)/);
  assert.doesNotMatch(activity + java, /addJavascriptInterface|DownloadManager|WRITE_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE|takePersistableUriPermission/);
});


test("a picker result canceled by navigation cannot fulfill a newer origin's export or file input", () => {
  assert.match(java, /pending != null \|\| pickerPending != null/);
  assert.match(java, /Pending current = pickerPending;\s*pickerPending = null;/);
  assert.match(java, /current == null \|\| current != pending \|\| current.canceled/);
  assert.match(activity, /if \(filePickerOpen\) \{\s*callback.onReceiveValue\(null\)/);
  assert.match(activity, /if \(requestCode != REQUEST_OPEN_FILE\) return;\s*filePickerOpen = false;/);
});


test("v6 Android save fixtures stay explicitly allowlisted and real gestures require our focused, visible app window", () => {
  const base = new URL("../apps/html5-offline-launcher/app/src/androidTest/java/org/arena/html5launcher/", import.meta.url);
  const provider = readFileSync(new URL("SyntheticDocumentProvider.java", base), "utf8");
  const gestures = readFileSync(new URL("WebViewTestInput.java", base), "utf8");
  const probe = readFileSync(new URL("../apps/html5-offline-launcher/app/src/androidTest/assets/webview-gesture-probe.js", import.meta.url), "utf8");
  const smoke = readFileSync(new URL("LocalFileExportSmokeTest.java", base), "utf8");
  for (const name of ["v6-full.asc", "v6-reduced.asc"]) assert.ok(provider.includes(`!"${name}".equals(name)`));
  assert.match(gestures, /web\.isShown\(\) && web\.hasWindowFocus\(\)/);
  assert.match(gestures, /targetPackage\.equals\(device\.getCurrentPackageName\(\)\)/);
  assert.match(gestures, /visible\.contains\(Math\.round\(x\), Math\.round\(y\)\)/);
  assert.match(gestures, /instrumentation\.sendPointerSync\(down\)/);
  assert.match(smoke, /appendQueryParameter\("__androidSmokeNavigation"/);
  assert.match(smoke, /web\.copyBackForwardList\(\)\.getCurrentItem\(\)/);
  assert.match(smoke, /requested\.equals\(documentUrlWithoutFragment\(current\.getUrl\(\)\)\)/);
  assert.match(smoke, /requested\.equals\(documentUrlWithoutFragment\(web\.getUrl\(\)\)\)/);
  assert.match(smoke, /Uri\.parse\(value\)\.buildUpon\(\)\.fragment\(null\)\.build\(\)\.toString\(\)/);
  assert.doesNotMatch(smoke, /clearQuery\(|\.query\(null\)/);
  assert.match(smoke, /web\.getProgress\(\) == 100/);
  assert.ok(smoke.indexOf("requested packaged document must finish native navigation") < smoke.indexOf("complete|\" + requested"));
  assert.match(gestures, /web\.requestFocus\(\); viewFocused\[0\] = web\.hasFocus\(\)/);
  assert.match(gestures, /window\.visualViewport/);
  assert.match(gestures, /x-v\.offsetLeft,y-v\.offsetTop,v\.width/);
  assert.match(gestures, /postVisualStateCallback/);
  assert.match(gestures, /web\.postOnAnimation\(\(\) -> web\.postOnAnimation\(drawn::countDown\)\)/);
  // Root geometry is now the exact shared renderer probe, while the framed
  // branch retains the Java-authored ancestor walk below. Require both, not a
  // stale copy of the old root expression inside Java or a removed hit test.
  assert.ok(gestures.includes('getAssets().open("webview-gesture-probe.js")'));
  assert.match(gestures, /awaitRendererPoint\(instrumentation, web, id\)/);
  assert.match(probe, /document\.elementFromPoint\(x, y\)/);
  assert.match(probe, /window\.visualViewport/);
  assert.match(probe, /round\(x - v\.offsetLeft\), round\(y - v\.offsetTop\), round\(v\.width\)/);
  assert.match(probe, /node\.control === control/);
  assert.match(probe, /stable >= 3 && point\[5\] && point\[6\]/);
  assert.doesNotMatch(probe, /\.checked\s*=|\.click\s*\(|dispatchEvent\(/);
  assert.match(gestures, /e\.scrollIntoView\(\{behavior:'instant',block:'center',inline:'center'\}\)/);
  assert.doesNotMatch(gestures, /frame\.scrollIntoView\(/, 'do not undo target scrolling by re-centering a taller ancestor iframe');
  assert.match(gestures, /hit=frame\.ownerDocument\.elementFromPoint\(x,y\);valid=valid&&hit===frame/);
  assert.match(gestures, /framed control must be nonempty, enabled and hit-testable through every ancestor/);
  assert.match(gestures, /gesture must hit the enabled HTML control/);
  assert.match(gestures, /MotionEvent\.obtain\(now, SystemClock\.uptimeMillis\(\), MotionEvent\.ACTION_UP/);
  assert.doesNotMatch(gestures, /MotionEvent\.obtain\(now, now \+ 80/);
  assert.match(smoke, /event\.isTrusted/);
  assert.match(smoke, /navigator\.userActivation\.isActive/);
  assert.match(smoke, /a real input gesture must open ACTION_OPEN_DOCUMENT/);
  assert.doesNotMatch(smoke, /@Ignore|Assume\.|assumeTrue/);
  assert.match(smoke, /Remembered PUBLIC certificates restored after revalidation/);
  assert.match(smoke, /v6PublicSubsetExportsSaveTwoPublicFilesAndRememberOnlyTheValidatedSubset/);
});

test("Android readiness tolerates hash tabs but still binds the exact document, query nonce and adapter", () => {
  const smoke = readFileSync(new URL("../apps/html5-offline-launcher/app/src/androidTest/java/org/arena/html5launcher/LocalFileExportSmokeTest.java", import.meta.url), "utf8");
  const literal = smoke.match(/private static final String DOCUMENT_READY = ("[^\n]+");/u)?.[1];
  assert.ok(literal, "execute the exact JavaScript used by native readiness, not an independent substitute");
  const expression = JSON.parse(literal);
  const ready = new Function("URL", "location", "document", "Html5LocalFiles", `return ${expression};`);
  const requested = "https://app-haiku-workbench.invalid/index.html?__androidSmokeNavigation=unique-test-nonce";
  const expected = `complete|${requested}|object`;
  for (const fragment of ["", "#tool=workbench", "#tool=banano", "#query=%23kept"]) {
    assert.equal(ready(URL, { href: requested + fragment }, { readyState: "complete" }, {}), expected);
  }
  for (const href of [
    requested.replace("haiku-workbench", "cybervault"),
    requested.replace("https:", "http:"),
    requested.replace("/index.html", "/other.html"),
    requested.replace("unique-test-nonce", "old-test-nonce"),
    requested.replace("?__androidSmokeNavigation=unique-test-nonce", ""),
    requested + "&unrequested=1#tool=workbench",
    requested + "%23not-a-fragment",
  ]) assert.notEqual(ready(URL, { href }, { readyState: "complete" }, {}), expected, `must not accept ${href}`);
  assert.notEqual(ready(URL, { href: requested }, { readyState: "loading" }, {}), expected);
  assert.notEqual(ready(URL, { href: requested }, { readyState: "complete" }, undefined), expected);
  assert.match(smoke, /await\(web, DOCUMENT_READY, "complete\|" \+ requested \+ "\|object"\)/);
});

test("Android message round-trip cleanup preserves primary failures and never swallows a cleanup-only failure", () => {
  const smoke = readFileSync(new URL("../apps/html5-offline-launcher/app/src/androidTest/java/org/arena/html5launcher/LocalFileExportSmokeTest.java", import.meta.url), "utf8");
  assert.match(smoke, /Throwable primaryFailure = null/);
  assert.match(smoke, /catch \(Exception \| AssertionError failure\) \{\s*primaryFailure = failure;/);
  assert.match(smoke, /if \(primaryFailure == null\) throw cleanupFailure;/);
  assert.match(smoke, /primaryFailure\.addSuppressed\(cleanupFailure\)/);
  assert.match(smoke, /message round trip failed during/);
  assert.match(smoke, /assertArrayEquals\(armor\.getBytes\(StandardCharsets\.UTF_8\), read\(destination\)\)/);
  assert.match(smoke, /assertEquals\(submitted, evaluate\(web, "document.getElementById\('decrypted-output'\).value"\)\)/);
  assert.match(smoke, /complete\.await\(10, TimeUnit\.SECONDS\)/, "the callback budget must not be increased just to hide this failure");
  assert.doesNotMatch(smoke, /@Ignore|Assume\.|assumeTrue/);
});
