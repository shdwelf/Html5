package org.arena.xenadecoder;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Offline Xena .xena binary-object un-wrapper. */
public final class MainActivity extends Activity {
    private static final int REQUEST_OPEN_XENA = 41;
    private static final int REQUEST_SAVE = 42;
    private static final int MAX_PICKER_ROWS = 2048;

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
        intro.setText("Unwrap a Xena .xena binary-object file, or browse a ZIP bundle and select a .xena member. Raw .GL and .EXE inputs are not accepted, and recovered files are never executed.");
        intro.setTextSize(16);
        intro.setTextColor(0xff34435b);
        intro.setPadding(0, dp(10), 0, dp(14));
        page.addView(intro, matchWrap());

        openButton = button("Open .xena file or ZIP bundle");
        openButton.setOnClickListener(v -> chooseInput());
        page.addView(openButton, matchWrap());

        saveButton = button("Save decoded bytes…");
        saveButton.setEnabled(false);
        saveButton.setOnClickListener(v -> chooseSave());
        page.addView(saveButton, matchWrap());

        status = new TextView(this);
        status.setText("Ready. Choose a .xena wrapper or ZIP bundle from the system picker.");
        status.setTextSize(14);
        status.setTextColor(0xff202b3c);
        status.setTextIsSelectable(true);
        status.setPadding(0, dp(18), 0, dp(18));
        page.addView(status, matchWrap());

        TextView note = new TextView(this);
        note.setText("Privacy and safety: no Android permissions, no network access, and no broad storage access. Input and output are opened only after you choose them in the system file picker. ZIP members are streamed to temporary app cache, never extracted to shared storage. Store (0) and Deflate (8) are supported; encrypted ZIP, other methods, ACE archives, and raw .GL/.EXE inputs are not. Xena Base64 is packaging, not encryption or authentication.");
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
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/xena", "application/xml", "text/xml", "application/zip", "application/x-zip-compressed", "application/octet-stream"});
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
        String sourceName = queryDisplayName(uri).toLowerCase(java.util.Locale.ROOT);
        if (sourceName.endsWith(".zip")) {
            browseBundle(uri);
            return;
        }
        if (!sourceName.endsWith(".xena")) {
            setStatus("Choose an individual .xena wrapper or a ZIP bundle containing .xena wrappers. Raw .GL and .EXE inputs are not accepted.");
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
                publishDecoded(output, result, null);
            } catch (Exception e) {
                if (output != null) output.delete();
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> setBusy(false, "Could not decode this .xena file: " + error));
            }
        });
    }

    private void browseBundle(Uri uri) {
        setBusy(true, "Checking ZIP bundle and indexing .xena wrappers…");
        worker.execute(() -> {
            try {
                List<XenaZipBundle.Entry> entries;
                try (InputStream raw = getContentResolver().openInputStream(uri)) {
                    if (raw == null) throw new java.io.IOException("The selected ZIP bundle could not be opened");
                    entries = XenaZipBundle.listXenaEntries(new BufferedInputStream(raw, 32 * 1024));
                }
                main.post(() -> {
                    setBusy(false, null);
                    showBundlePicker(uri, entries);
                });
            } catch (Exception e) {
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> setBusy(false, "Could not inspect this ZIP bundle: " + error));
            }
        });
    }

    private void showBundlePicker(Uri uri, List<XenaZipBundle.Entry> entries) {
        if (entries.isEmpty()) {
            setStatus("This ZIP contains no .xena wrappers. Raw .GL and .EXE entries are not accepted as Xena inputs.");
            return;
        }
        if (entries.size() > MAX_PICKER_ROWS) {
            setStatus("This ZIP contains too many Xena wrappers to show safely.");
            return;
        }

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(12), dp(4), dp(12), dp(4));
        TextView hint = new TextView(this);
        hint.setText("Found " + entries.size() + " .xena wrappers. Search, then select one to decode. ZIP folders and other file types are not opened.");
        hint.setPadding(0, 0, 0, dp(8));
        content.addView(hint, matchWrap());

        EditText search = new EditText(this);
        search.setSingleLine(true);
        search.setHint("Filter by member name");
        content.addView(search, matchWrap());

        ArrayAdapter<XenaZipBundle.Entry> adapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, new ArrayList<>(entries));
        ListView list = new ListView(this);
        list.setAdapter(adapter);
        content.addView(list, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(420)));
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) { }
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) { adapter.getFilter().filter(s); }
            @Override public void afterTextChanged(Editable s) { }
        });

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle("Choose a .xena member")
                .setView(content)
                .setNegativeButton("Cancel", (d, which) -> { })
                .create();
        list.setOnItemClickListener((parent, view, position, id) -> {
            XenaZipBundle.Entry selected = adapter.getItem(position);
            dialog.dismiss();
            if (selected != null) decodeBundleMember(uri, selected.name);
        });
        dialog.show();
    }

    private void decodeBundleMember(Uri uri, String memberName) {
        setBusy(true, "Reading ZIP member " + memberName + "…");
        worker.execute(() -> {
            File stagedWrapper = null;
            File output = null;
            try {
                stagedWrapper = File.createTempFile("xena-member-", ".xena", getCacheDir());
                try (InputStream raw = getContentResolver().openInputStream(uri)) {
                    if (raw == null) throw new java.io.IOException("The selected ZIP bundle could not be reopened");
                    try (InputStream input = new BufferedInputStream(raw, 32 * 1024);
                         OutputStream wrapperOut = new FileOutputStream(stagedWrapper)) {
                        XenaZipBundle.copyXenaEntry(input, memberName, wrapperOut);
                    }
                }
                output = File.createTempFile("xena-decoded-", ".bin", getCacheDir());
                XenaDecoder.Result result;
                try (InputStream input = new BufferedInputStream(new java.io.FileInputStream(stagedWrapper), 32 * 1024);
                     OutputStream out = new FileOutputStream(output)) {
                    result = XenaDecoder.decode(input, out);
                }
                publishDecoded(output, result, memberName);
            } catch (Exception e) {
                if (output != null) output.delete();
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> setBusy(false, "Could not decode ZIP member " + memberName + ": " + error));
            } finally {
                if (stagedWrapper != null) stagedWrapper.delete();
            }
        });
    }

    private void publishDecoded(File output, XenaDecoder.Result result, String archiveMember) {
        String memberLine = archiveMember == null ? "" : "\nZIP member: " + archiveMember;
        main.post(() -> {
            clearDecodedFile();
            decodedFile = output;
            decodedName = result.outputName;
            saveButton.setEnabled(true);
            status.setText("Xena binary-object decoded." + memberLine + "\nName: " + result.outputName +
                    "\nBytes: " + result.byteCount + "\nSHA-256: " + result.sha256 +
                    "\n\nUse Save decoded bytes to choose where to write the result.");
            setBusy(false, null);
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
