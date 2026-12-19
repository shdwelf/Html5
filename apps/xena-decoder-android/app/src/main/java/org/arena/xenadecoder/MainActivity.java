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
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Offline Xena .xena binary-object un-wrapper. */
public final class MainActivity extends Activity {
    private static final int REQUEST_OPEN_XENA = 41;
    private static final int REQUEST_SAVE = 42;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextView status;
    private Button openButton;
    private Button saveButton;
    private File decodedFile;
    private String decodedName = "decoded.bin";
    private boolean busy;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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
        intro.setText("Unwrap a Xena .xena binary-object file to recover its original bytes. This app accepts .xena files only; it does not accept .GL or .EXE files and never executes file contents.");
        intro.setTextSize(16);
        intro.setTextColor(0xff34435b);
        intro.setPadding(0, dp(10), 0, dp(14));
        page.addView(intro, matchWrap());

        openButton = button("Open a .xena file");
        openButton.setOnClickListener(v -> chooseInput());
        page.addView(openButton, matchWrap());

        saveButton = button("Save decoded bytes…");
        saveButton.setEnabled(false);
        saveButton.setOnClickListener(v -> chooseSave());
        page.addView(saveButton, matchWrap());

        status = new TextView(this);
        status.setText("Ready. Choose a .xena file from the system picker.");
        status.setTextSize(14);
        status.setTextColor(0xff202b3c);
        status.setTextIsSelectable(true);
        status.setPadding(0, dp(18), 0, dp(18));
        page.addView(status, matchWrap());

        TextView note = new TextView(this);
        note.setText("Privacy and safety: no Android permissions, no network access, and no broad storage access. Input and output are opened only after you choose them in the system file picker and are staged temporarily in app cache. A cloud-backed provider may sync a selected file. Xena Base64 is packaging, not encryption or authentication.");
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
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/xena", "application/xml", "text/xml", "application/octet-stream"});
        intent.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        startActivityForResult(intent, REQUEST_OPEN_XENA);
    }

    private void chooseSave() {
        if (decodedFile == null) return;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/octet-stream");
        intent.putExtra(Intent.EXTRA_TITLE, XenaDecoder.sanitizeName(decodedName));
        startActivityForResult(intent, REQUEST_SAVE);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (requestCode == REQUEST_OPEN_XENA) decodeFile(uri);
        else if (requestCode == REQUEST_SAVE) saveFile(uri);
    }

    private void decodeFile(Uri uri) {
        String sourceName = queryDisplayName(uri);
        if (!sourceName.toLowerCase(java.util.Locale.ROOT).endsWith(".xena")) {
            setStatus("Choose an individual .xena wrapper. ZIP bundles must be opened separately and a .xena member selected; raw .GL and .EXE inputs are not accepted.");
            return;
        }
        setBusy(true, "Reading the selected .xena file…");
        worker.execute(() -> {
            File output = null;
            try {
                output = File.createTempFile("xena-decoded-", ".bin", getCacheDir());
                XenaDecoder.Result result;
                try (InputStream raw = getContentResolver().openInputStream(uri)) {
                    if (raw == null) throw new java.io.IOException("The selected .xena file could not be opened");
                    try (InputStream input = new BufferedInputStream(raw, 32 * 1024);
                         OutputStream out = new FileOutputStream(output)) {
                        result = XenaDecoder.decode(input, out);
                    }
                }
                File finalOutput = output;
                String finalName = result.outputName;
                main.post(() -> {
                    clearDecodedFile();
                    decodedFile = finalOutput;
                    decodedName = finalName;
                    saveButton.setEnabled(true);
                    status.setText("Xena binary-object decoded.\nName: " + result.outputName +
                            "\nBytes: " + result.byteCount + "\nSHA-256: " + result.sha256 +
                            "\n\nUse Save decoded bytes to choose where to write the result.");
                    setBusy(false, null);
                });
            } catch (Exception e) {
                if (output != null) output.delete();
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> setBusy(false, "Could not decode this .xena file: " + error));
            }
        });
    }

    private String queryDisplayName(Uri uri) {
        try (Cursor cursor = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0 && cursor.getString(index) != null) return cursor.getString(index);
            }
        } catch (Exception ignored) { }
        String path = uri.getLastPathSegment();
        return path == null ? "" : path;
    }

    private void saveFile(Uri destination) {
        File source = decodedFile;
        if (source == null || !source.isFile()) return;
        setBusy(true, "Writing the decoded file to the destination you selected…");
        worker.execute(() -> {
            try (InputStream input = new java.io.FileInputStream(source);
                 OutputStream output = getContentResolver().openOutputStream(destination, "w")) {
                if (output == null) throw new java.io.IOException("Could not open the selected destination");
                byte[] buffer = new byte[32 * 1024];
                int n;
                while ((n = input.read(buffer)) >= 0) if (n > 0) output.write(buffer, 0, n);
                output.flush();
                main.post(() -> setBusy(false, "Decoded file saved."));
            } catch (Exception e) {
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> setBusy(false, "Save failed: " + error));
            }
        });
    }

    private void setStatus(String message) { status.setText(message); }

    private void setBusy(boolean value, String message) {
        busy = value;
        if (message != null) status.setText(message);
        openButton.setEnabled(!busy);
        saveButton.setEnabled(!busy && decodedFile != null);
    }

    private void clearDecodedFile() {
        if (decodedFile != null) decodedFile.delete();
        decodedFile = null;
    }

    @Override
    protected void onDestroy() {
        worker.shutdownNow();
        clearDecodedFile();
        super.onDestroy();
    }
}
