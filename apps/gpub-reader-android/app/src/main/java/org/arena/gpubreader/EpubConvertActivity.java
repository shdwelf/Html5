package org.arena.gpubreader;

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
import android.text.InputType;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Native SAF flow for converting a user-picked EPUB to a Gempub file. */
public final class EpubConvertActivity extends Activity {
    private static final int PICK_EPUB = 101;
    private static final int PICK_METADATA = 102;
    private static final int SAVE_GPUB = 103;
    private static final long MAX_EPUB_BYTES = 128L * 1024L * 1024L;
    private static final long MAX_METADATA_BYTES = 1024L * 1024L;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private Button epubButton;
    private Button metadataButton;
    private Button clearMetadataButton;
    private Button convertButton;
    private Button saveButton;
    private EditText metadataEditor;
    private RadioGroup compressionOptions;
    private RadioButton deflateOption;
    private RadioButton storedOption;
    private RadioButton lzmaOption;
    private TextView status;
    private File epubFile;
    private File metadataFile;
    private File outputFile;
    private String epubName = "book.epub";
    private String suggestedOutput = "book.gpub";
    private boolean busy;

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        buildUi();
    }

    private void buildUi() {
        int pad = dp(18);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(pad, pad, pad, pad);
        page.setBackgroundColor(0xfff4f6fa);

        TextView title = new TextView(this);
        title.setText("EPUB → Gempub converter");
        title.setTextSize(23);
        title.setTextColor(0xff17233b);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        page.addView(title, matchWrap());

        TextView intro = new TextView(this);
        intro.setText("Convert an EPUB to an offline .gpub book. Metadata priority is EPUB OPF, embedded root metadata.txt, selected sidecar, then the editor below. The output always includes the required Gempub metadata.txt.");
        intro.setTextSize(15);
        intro.setTextColor(0xff34435b);
        intro.setPadding(0, dp(8), 0, dp(12));
        page.addView(intro, matchWrap());

        epubButton = button("Choose an .epub file");
        epubButton.setOnClickListener(v -> chooseInput(PICK_EPUB));
        page.addView(epubButton, matchWrap());

        metadataButton = button("Choose optional metadata.txt sidecar");
        metadataButton.setOnClickListener(v -> chooseInput(PICK_METADATA));
        page.addView(metadataButton, matchWrap());

        clearMetadataButton = button("Clear sidecar (use embedded / OPF metadata)");
        clearMetadataButton.setEnabled(false);
        clearMetadataButton.setOnClickListener(v -> {
            if (metadataFile != null) metadataFile.delete();
            metadataFile = null;
            setStatus("Sidecar cleared. An embedded metadata.txt will still be used if present; otherwise OPF fields will be used.");
            updateButtons();
        });
        page.addView(clearMetadataButton, matchWrap());

        TextView metadataLabel = new TextView(this);
        metadataLabel.setText("Metadata editor — Gempub metadata.txt format");
        metadataLabel.setTextSize(16);
        metadataLabel.setTextColor(0xff17233b);
        metadataLabel.setTypeface(null, android.graphics.Typeface.BOLD);
        metadataLabel.setPadding(0, dp(12), 0, dp(4));
        page.addView(metadataLabel, matchWrap());

        TextView metadataHelp = new TextView(this);
        metadataHelp.setText("Optional one key: value per line. Use title, author, language, license, version, or extension keys. Blank fields fall back through sidecar, embedded metadata.txt, and OPF. The app generates gpubVersion, index, and charset fields itself.");
        metadataHelp.setTextSize(13);
        metadataHelp.setTextColor(0xff59677b);
        page.addView(metadataHelp, matchWrap());

        metadataEditor = new EditText(this);
        metadataEditor.setGravity(Gravity.TOP | Gravity.START);
        metadataEditor.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        metadataEditor.setMinLines(5);
        metadataEditor.setMaxLines(10);
        metadataEditor.setTextSize(14);
        metadataEditor.setHint("title: My book\nauthor: Author name\nlanguage: en\nlicense: CC BY");
        metadataEditor.setPadding(dp(10), dp(8), dp(10), dp(8));
        page.addView(metadataEditor, matchWrap());

        TextView compressionLabel = new TextView(this);
        compressionLabel.setText("Output ZIP compression");
        compressionLabel.setTextSize(16);
        compressionLabel.setTextColor(0xff17233b);
        compressionLabel.setTypeface(null, android.graphics.Typeface.BOLD);
        compressionLabel.setPadding(0, dp(12), 0, dp(2));
        page.addView(compressionLabel, matchWrap());

        compressionOptions = new RadioGroup(this);
        compressionOptions.setOrientation(RadioGroup.VERTICAL);
        deflateOption = new RadioButton(this);
        deflateOption.setId(View.generateViewId());
        deflateOption.setText("Deflate — smaller output (default)");
        storedOption = new RadioButton(this);
        storedOption.setId(View.generateViewId());
        storedOption.setText("Store — no compression, widest ZIP compatibility");
        lzmaOption = new RadioButton(this);
        lzmaOption.setId(View.generateViewId());
        lzmaOption.setText("LZMA — high compression, requires a compatible reader");
        compressionOptions.addView(deflateOption, matchWrap());
        compressionOptions.addView(storedOption, matchWrap());
        compressionOptions.addView(lzmaOption, matchWrap());
        compressionOptions.check(deflateOption.getId());
        page.addView(compressionOptions, matchWrap());

        convertButton = button("Convert to .gpub");
        convertButton.setEnabled(false);
        convertButton.setOnClickListener(v -> convert());
        page.addView(convertButton, matchWrap());

        saveButton = button("Save converted .gpub…");
        saveButton.setEnabled(false);
        saveButton.setOnClickListener(v -> chooseSave());
        page.addView(saveButton, matchWrap());

        status = new TextView(this);
        status.setText("No EPUB selected. Everything is processed on-device.");
        status.setTextSize(14);
        status.setTextColor(0xff202b3c);
        status.setTextIsSelectable(true);
        status.setPadding(0, dp(14), 0, dp(14));
        page.addView(status, matchWrap());

        TextView privacy = new TextView(this);
        privacy.setText("No network or storage permission is used. The system file picker provides the files you select. Files are staged temporarily in app cache; cloud-backed providers may sync documents independently. The converter does not execute EPUB contents.");
        privacy.setTextSize(13);
        privacy.setTextColor(0xff59677b);
        page.addView(privacy, matchWrap());

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.addView(page);
        setContentView(scroll);
    }

    private Button button(String text) {
        Button button = new Button(this);
        button.setText(text);
        button.setAllCaps(false);
        button.setGravity(Gravity.CENTER);
        return button;
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
    }
    private int dp(int n) { return (int) (n * getResources().getDisplayMetrics().density + 0.5f); }

    private void chooseInput(int kind) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, kind == PICK_EPUB
                ? new String[]{"application/epub+zip", "application/zip", "application/octet-stream"}
                : new String[]{"text/plain", "application/octet-stream"});
        intent.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        startActivityForResult(intent, kind);
    }

    private void chooseSave() {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/zip");
        intent.putExtra(Intent.EXTRA_TITLE, suggestedOutput);
        startActivityForResult(intent, SAVE_GPUB);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (requestCode == PICK_EPUB) importInput(uri, true);
        else if (requestCode == PICK_METADATA) importInput(uri, false);
        else if (requestCode == SAVE_GPUB) saveOutput(uri);
    }

    private void importInput(Uri uri, boolean isEpub) {
        String name = queryDisplayName(uri);
        if (isEpub && !name.toLowerCase(Locale.ROOT).endsWith(".epub")) {
            setStatus("Please choose an .epub file.");
            return;
        }
        if (!isEpub && !name.toLowerCase(Locale.ROOT).endsWith(".txt")) {
            setStatus("Please choose a .txt metadata sidecar.");
            return;
        }
        setBusy(true, "Copying the selected " + (isEpub ? "EPUB" : "metadata.txt") + " to temporary app cache…");
        worker.execute(() -> {
            File staged = null;
            try {
                staged = File.createTempFile(isEpub ? "epub-source-" : "epub-metadata-", isEpub ? ".epub" : ".txt", getCacheDir());
                long limit = isEpub ? MAX_EPUB_BYTES : MAX_METADATA_BYTES;
                try (InputStream input = getContentResolver().openInputStream(uri)) {
                    if (input == null) throw new java.io.IOException("Could not open the selected document");
                    copyBounded(input, staged, limit);
                }
                File finalStaged = staged;
                main.post(() -> {
                    if (isEpub) {
                        if (epubFile != null) epubFile.delete();
                        if (outputFile != null) outputFile.delete();
                        epubFile = finalStaged;
                        epubName = name;
                        outputFile = null;
                        saveButton.setEnabled(false);
                        setStatus("Selected " + epubName + " (" + finalStaged.length() + " bytes). Choose an optional sidecar or convert now. An embedded metadata.txt is detected automatically.");
                    } else {
                        if (metadataFile != null) metadataFile.delete();
                        metadataFile = finalStaged;
                        setStatus("Selected metadata sidecar " + name + ". Its fields override embedded metadata.txt and EPUB OPF values.");
                    }
                    setBusy(false, null);
                    updateButtons();
                });
            } catch (Exception e) {
                if (staged != null) staged.delete();
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> setBusy(false, "Could not read selected file: " + error));
            }
        });
    }

    private void convert() {
        if (epubFile == null || !epubFile.isFile()) return;
        if (outputFile != null) outputFile.delete();
        try { outputFile = File.createTempFile("gpub-converted-", ".gpub", getCacheDir()); }
        catch (Exception e) { setStatus("Could not create temporary output file: " + e.getMessage()); return; }
        File destination = outputFile;
        File epubSource = epubFile;
        File sidecarSource = metadataFile;
        String editorText = metadataEditor.getText().toString();
        int compression = deflateOption.isChecked()
                ? Epub2GpubConverter.COMPRESSION_DEFLATED
                : storedOption.isChecked()
                    ? Epub2GpubConverter.COMPRESSION_STORED
                    : Epub2GpubConverter.COMPRESSION_LZMA;
        setBusy(true, "Converting EPUB on-device…");
        worker.execute(() -> {
            try {
                Epub2GpubConverter.Result result = Epub2GpubConverter.convert(
                        epubSource, sidecarSource, editorText, compression, destination);
                main.post(() -> {
                    suggestedOutput = result.suggestedName;
                    status.setText("Conversion complete.\nTitle: " + result.title +
                            "\nSpine items: " + result.spineItems + "\nChapters written: " + result.chapters +
                            "\nMetadata source: " + result.metadataSource +
                            "\nOutput: " + destination.length() + " bytes\n\nThe .gpub contains metadata.txt and can now be saved or opened in the reader.");
                    setBusy(false, null);
                    updateButtons();
                });
            } catch (Exception e) {
                destination.delete();
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> { outputFile = null; setBusy(false, "Conversion failed: " + error); updateButtons(); });
            }
        });
    }

    private void saveOutput(Uri destination) {
        File source = outputFile;
        if (source == null || !source.isFile()) return;
        setBusy(true, "Saving .gpub to the destination you selected…");
        worker.execute(() -> {
            try (InputStream input = new FileInputStream(source);
                 OutputStream output = getContentResolver().openOutputStream(destination, "w")) {
                if (output == null) throw new java.io.IOException("Could not open the selected output destination");
                byte[] buffer = new byte[32 * 1024];
                int n;
                while ((n = input.read(buffer)) >= 0) if (n > 0) output.write(buffer, 0, n);
                output.flush();
                main.post(() -> setBusy(false, "Saved " + suggestedOutput));
            } catch (Exception e) {
                String error = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                main.post(() -> setBusy(false, "Save failed: " + error));
            }
        });
    }

    private void copyBounded(InputStream input, File output, long limit) throws java.io.IOException {
        long total = 0;
        byte[] buffer = new byte[32 * 1024];
        try (OutputStream out = new FileOutputStream(output)) {
            int n;
            while ((n = input.read(buffer)) >= 0) {
                if (n == 0) continue;
                total += n;
                if (total > limit) throw new java.io.IOException("Selected file exceeds the " + limit + " byte limit");
                out.write(buffer, 0, n);
            }
        }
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

    private void updateButtons() {
        epubButton.setEnabled(!busy);
        metadataButton.setEnabled(!busy);
        clearMetadataButton.setEnabled(!busy && metadataFile != null);
        convertButton.setEnabled(!busy && epubFile != null && epubFile.isFile());
        saveButton.setEnabled(!busy && outputFile != null && outputFile.isFile());
        metadataEditor.setEnabled(!busy);
        for (int i = 0; i < compressionOptions.getChildCount(); i++)
            compressionOptions.getChildAt(i).setEnabled(!busy);
    }

    private void setBusy(boolean value, String message) {
        busy = value;
        if (message != null) status.setText(message);
        updateButtons();
    }
    private void setStatus(String message) { status.setText(message); }

    @Override protected void onDestroy() {
        worker.shutdownNow();
        if (epubFile != null) epubFile.delete();
        if (metadataFile != null) metadataFile.delete();
        if (outputFile != null) outputFile.delete();
        super.onDestroy();
    }
}
