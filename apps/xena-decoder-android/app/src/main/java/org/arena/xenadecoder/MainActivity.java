package org.arena.xenadecoder;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Small, offline SAF front-end for Xena and GRASP preservation files. */
public final class MainActivity extends Activity {
    private static final int REQUEST_OPEN = 41;
    private static final int REQUEST_SAVE_DECODED = 42;
    private static final int REQUEST_SAVE_GRASP = 43;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());

    private TextView status;
    private Button openButton;
    private Button saveDecodedButton;
    private Button extractGraspButton;
    private Button saveGraspButton;
    private File decodedFile;
    private File graspZip;
    private String decodedName = "decoded.bin";
    private String graspSuggestedName = "grasp-gl.zip";
    private GraspGlDecoder.Info graspInfo;
    private String pinnedExeSha256;
    private Map<String, String> pinnedMemberSha256 = new HashMap<>();
    private boolean busy;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        loadPinnedManifest();
        buildUi();
    }

    private void buildUi() {
        int pad = dp(20);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(pad, pad, pad, pad);
        page.setBackgroundColor(0xfff4f6fa);

        TextView title = new TextView(this);
        title.setText("Xena Decoder");
        title.setTextSize(28);
        title.setTextColor(0xff17233b);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        page.addView(title, matchWrap());

        TextView intro = new TextView(this);
        intro.setText("Unwrap a Xena binary-object file, or statically extract a GRASP GL library from a Sneakers EXE. Nothing is executed and no file is read until you choose it.");
        intro.setTextSize(16);
        intro.setTextColor(0xff34435b);
        intro.setPadding(0, dp(10), 0, dp(14));
        page.addView(intro, matchWrap());

        openButton = button("Open .xena, EXE, or .GL file");
        openButton.setOnClickListener(v -> chooseInput());
        page.addView(openButton, matchWrap());

        saveDecodedButton = button("Save decoded bytes…");
        saveDecodedButton.setEnabled(false);
        saveDecodedButton.setOnClickListener(v -> chooseSave(REQUEST_SAVE_DECODED, decodedName));
        page.addView(saveDecodedButton, matchWrap());

        extractGraspButton = button("Extract GRASP library to ZIP");
        extractGraspButton.setVisibility(View.GONE);
        extractGraspButton.setOnClickListener(v -> extractGrasp());
        page.addView(extractGraspButton, matchWrap());

        saveGraspButton = button("Save GRASP ZIP…");
        saveGraspButton.setEnabled(false);
        saveGraspButton.setOnClickListener(v -> chooseSave(REQUEST_SAVE_GRASP, graspSuggestedName));
        page.addView(saveGraspButton, matchWrap());

        status = new TextView(this);
        status.setText("Ready. Select a local file using Android's file picker.");
        status.setTextSize(14);
        status.setTextColor(0xff202b3c);
        status.setTextIsSelectable(true);
        status.setPadding(0, dp(18), 0, dp(18));
        page.addView(status, matchWrap());

        TextView note = new TextView(this);
        note.setText("Privacy and safety: no Android storage or network permission. Input and output are chosen through the system file picker and staged temporarily in app cache. Exporting to a cloud-backed destination may upload the file. Xena Base64 is packaging, not encryption. GRASP output is byte-decoded data; treat unknown files cautiously.");
        note.setTextSize(13);
        note.setTextColor(0xff59677b);
        page.addView(note, matchWrap());

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.addView(page);
        setContentView(scroll);
    }

    private Button button(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setAllCaps(false);
        button.setGravity(Gravity.CENTER);
        button.setPadding(dp(8), dp(8), dp(8), dp(8));
        return button;
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
    }

    private int dp(int value) { return (int) (value * getResources().getDisplayMetrics().density + 0.5f); }

    private void chooseInput() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        startActivityForResult(intent, REQUEST_OPEN);
    }

    private void chooseSave(int requestCode, String name) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(requestCode == REQUEST_SAVE_GRASP ? "application/zip" : "application/octet-stream");
        intent.putExtra(Intent.EXTRA_TITLE, XenaDecoder.sanitizeName(name));
        startActivityForResult(intent, requestCode);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (requestCode == REQUEST_OPEN) importFile(uri);
        else if (requestCode == REQUEST_SAVE_DECODED) saveFile(uri, decodedFile, "Decoded file saved.");
        else if (requestCode == REQUEST_SAVE_GRASP) saveFile(uri, graspZip, "GRASP ZIP saved.");
    }

    private void importFile(Uri uri) {
        setBusy(true, "Reading the selected file…");
        worker.execute(() -> {
            File newDecoded = null;
            try {
                String suggested = XenaDecoder.sanitizeName(queryDisplayName(uri));
                newDecoded = File.createTempFile("xena-decoded-", ".bin", getCacheDir());
                boolean wrapped;
                String decodedHash = null;
                long byteCount;
                try (InputStream raw = getContentResolver().openInputStream(uri)) {
                    if (raw == null) throw new java.io.IOException("The selected file could not be opened");
                    BufferedInputStream input = new BufferedInputStream(raw, 32 * 1024);
                    input.mark(4096);
                    int first = -1;
                    for (int i = 0; i < 4096; i++) {
                        int value = input.read();
                        if (value < 0) break;
                        if (i == 0 && value == 0xef) { // optional UTF-8 BOM
                            int b2 = input.read(); int b3 = input.read();
                            if (b2 != 0xbb || b3 != 0xbf) { first = value; break; }
                            i += 2;
                            continue;
                        }
                        if (value != ' ' && value != '\t' && value != '\r' && value != '\n') { first = value; break; }
                    }
                    input.reset();
                    wrapped = first == '<';
                    if (wrapped) {
                        try (OutputStream out = new FileOutputStream(newDecoded)) {
                            XenaDecoder.Result result = XenaDecoder.decode(input, out);
                            suggested = result.outputName;
                            decodedHash = result.sha256;
                            byteCount = result.byteCount;
                        }
                    } else {
                        byteCount = copyInput(input, newDecoded);
                    }
                }
                GraspGlDecoder.Info discovered = null;
                try { discovered = GraspGlDecoder.inspect(newDecoded); }
                catch (Exception ignored) { /* not an intact, supported GRASP library */ }
                File finalDecoded = newDecoded;
                String finalName = suggested;
                boolean finalWrapped = wrapped;
                long finalByteCount = byteCount;
                String finalHash = decodedHash;
                GraspGlDecoder.Info finalInfo = discovered;
                main.post(() -> {
                    clearOldFiles();
                    decodedFile = finalDecoded;
                    decodedName = finalName;
                    graspInfo = finalInfo;
                    graspZip = null;
                    saveDecodedButton.setEnabled(true);
                    saveGraspButton.setEnabled(false);
                    extractGraspButton.setVisibility(finalInfo == null ? View.GONE : View.VISIBLE);
                    StringBuilder message = new StringBuilder();
                    message.append(finalWrapped ? "Xena binary-object decoded." : "Raw file loaded (no Xena wrapper found).\n")
                            .append("Name: ").append(finalName).append("\nBytes: ").append(finalByteCount);
                    if (finalHash != null) message.append("\nDecoded SHA-256: ").append(finalHash);
                    if (finalInfo != null) {
                        message.append("\n\nGRASP library detected: ").append(finalInfo.members.size()).append(" members")
                                .append("\nLibrary offset: ").append(finalInfo.libraryOffset)
                                .append("\nKey word: 0x").append(String.format(java.util.Locale.ROOT, "%04x", finalInfo.keyWord));
                        if (finalInfo.sourceSha256.equalsIgnoreCase(pinnedExeSha256))
                            message.append("\nPinned Sneakers EXE recognized; all 224 member digests will be checked on extraction.");
                        else message.append("\nSource is not the pinned Sneakers EXE; hashes will be recorded, not externally authenticated.");
                    } else if (finalWrapped) {
                        message.append("\nNo supported GRASP GL library was detected.");
                    }
                    status.setText(message.toString());
                    setBusy(false, null);
                });
            } catch (Exception e) {
                if (newDecoded != null) newDecoded.delete();
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> { setBusy(false, "Could not decode file: " + error); });
            }
        });
    }

    private long copyInput(InputStream input, File output) throws java.io.IOException {
        long count = 0;
        byte[] buffer = new byte[32 * 1024];
        try (OutputStream out = new FileOutputStream(output)) {
            int n;
            while ((n = input.read(buffer)) >= 0) {
                if (n == 0) continue;
                count += n;
                if (count > 512L * 1024L * 1024L) throw new java.io.IOException("Input exceeds the 512 MiB safety limit");
                out.write(buffer, 0, n);
            }
        }
        return count;
    }

    private String queryDisplayName(Uri uri) {
        try (Cursor cursor = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0) return cursor.getString(index);
            }
        } catch (Exception ignored) { }
        String path = uri.getLastPathSegment();
        return path == null ? "decoded.bin" : path;
    }

    private void extractGrasp() {
        if (decodedFile == null || graspInfo == null) return;
        setBusy(true, "Decoding the GRASP library and checking member lengths and SHA-256…");
        worker.execute(() -> {
            File output = new File(getCacheDir(), "grasp-gl-" + System.nanoTime() + ".zip");
            try {
                GraspGlDecoder.Info extracted = GraspGlDecoder.extract(decodedFile, output, pinnedExeSha256, pinnedMemberSha256);
                main.post(() -> {
                    clearOldGraspZip();
                    graspZip = output;
                    graspSuggestedName = "grasp-gl-" + String.format(java.util.Locale.ROOT, "%04x", extracted.keyWord) + ".zip";
                    saveGraspButton.setEnabled(true);
                    boolean verified = extracted.sourceSha256.equalsIgnoreCase(pinnedExeSha256);
                    status.setText("GRASP extraction complete: " + extracted.members.size() + " members.\n" +
                            "Library offset: " + extracted.libraryOffset + "\nKey word: 0x" +
                            String.format(java.util.Locale.ROOT, "%04x", extracted.keyWord) + "\n" +
                            (verified ? "All 224 decoded member digests match the committed Sneakers manifest." :
                                    "Member SHA-256 values are recorded in MANIFEST.json; source is not pinned." ) +
                            "\nChoose Save GRASP ZIP to export it.");
                    setBusy(false, null);
                });
            } catch (Exception e) {
                output.delete();
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> { setBusy(false, "GRASP extraction failed: " + error); });
            }
        });
    }

    private void saveFile(Uri destination, File source, String successMessage) {
        if (source == null || !source.isFile()) return;
        setBusy(true, "Writing to the destination you selected…");
        worker.execute(() -> {
            try (InputStream input = new FileInputStream(source);
                 OutputStream output = getContentResolver().openOutputStream(destination, "w")) {
                if (output == null) throw new java.io.IOException("Could not open the selected destination");
                byte[] buffer = new byte[32 * 1024];
                int n;
                while ((n = input.read(buffer)) >= 0) if (n > 0) output.write(buffer, 0, n);
                output.flush();
                main.post(() -> { setBusy(false, successMessage); Toast.makeText(this, successMessage, Toast.LENGTH_SHORT).show(); });
            } catch (Exception e) {
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> { setBusy(false, "Save failed: " + error); });
            }
        });
    }

    private void loadPinnedManifest() {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                getAssets().open("sneakers-grasp-reference.json"), StandardCharsets.UTF_8))) {
            StringBuilder contents = new StringBuilder();
            char[] buffer = new char[8192];
            int n;
            while ((n = reader.read(buffer)) >= 0) contents.append(buffer, 0, n);
            JSONArray entries = new JSONObject(contents.toString()).getJSONArray("entries");
            for (int i = 0; i < entries.length(); i++) {
                JSONObject entry = entries.getJSONObject(i);
                String name = entry.getString("name");
                String hash = entry.getString("sha256");
                if ("SNEAKERS.EXE".equals(name)) pinnedExeSha256 = hash;
                else if (!"SNEAK.EXE".equals(name) && !"Sneakers_Promotional_Diskette.zip".equals(name))
                    pinnedMemberSha256.put(name, hash);
            }
        } catch (Exception e) {
            pinnedExeSha256 = null;
            pinnedMemberSha256.clear();
        }
    }

    private void setBusy(boolean value, String message) {
        busy = value;
        if (message != null) status.setText(message);
        openButton.setEnabled(!busy);
        saveDecodedButton.setEnabled(!busy && decodedFile != null);
        extractGraspButton.setEnabled(!busy && graspInfo != null);
        saveGraspButton.setEnabled(!busy && graspZip != null);
    }

    private void clearOldFiles() {
        if (decodedFile != null) decodedFile.delete();
        clearOldGraspZip();
    }

    private void clearOldGraspZip() {
        if (graspZip != null) graspZip.delete();
        graspZip = null;
    }

    @Override
    protected void onDestroy() {
        worker.shutdownNow();
        if (decodedFile != null) decodedFile.delete();
        if (graspZip != null) graspZip.delete();
        super.onDestroy();
    }
}
