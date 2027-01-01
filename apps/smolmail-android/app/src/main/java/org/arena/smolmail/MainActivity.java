package org.arena.smolmail;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Sovereign Smolmail Client for Android (smolmail/1).
 * Features:
 *   - 32-byte Sovereign Identity Generation and Seed Import/Export
 *   - Recipient Address Resolution (64-hex fingerprints, user@host, and local contacts)
 *   - Spool Server Sync (Challenge-Response Ed25519 Authentication)
 *   - End-to-End Sealed Envelope Delivery
 */
public final class MainActivity extends Activity {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());

    private SmolMailbox mailbox;
    private SmolCrypto.Identity myIdentity;

    private static final String SETTINGS_FILE = "smolmail_settings";
    private String spoolHost = "127.0.0.1";
    private int spoolPort = 1984;

    private LinearLayout contentArea;
    private TextView statusText;

    private enum Tab { INBOX, COMPOSE, CONTACTS, IDENTITY }
    private Tab currentTab = Tab.INBOX;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        mailbox = new SmolMailbox(this);
        try {
            myIdentity = mailbox.loadOrCreateIdentity();
        } catch (Exception e) {
            Toast.makeText(this, "Failed to load identity: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
        android.content.SharedPreferences settings = getSharedPreferences(SETTINGS_FILE, MODE_PRIVATE);
        spoolHost = settings.getString("spool_host", spoolHost);
        spoolPort = settings.getInt("spool_port", spoolPort);
        if (!isValidHost(spoolHost)) spoolHost = "127.0.0.1";
        if (spoolPort < 1 || spoolPort > 65535) spoolPort = 1984;

        buildUi();
        showTab(Tab.INBOX);
    }

    private void buildUi() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xff0f172a); // Slate-900

        // Header bar
        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setPadding(dp(16), dp(16), dp(16), dp(12));
        header.setBackgroundColor(0xff1e293b); // Slate-800

        TextView title = new TextView(this);
        title.setText("Smolmail");
        title.setTextSize(20);
        title.setTextColor(0xff38bdf8); // Sky-400
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        header.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        statusText = new TextView(this);
        statusText.setText("Ready");
        statusText.setTextSize(12);
        statusText.setTextColor(0xff94a3b8);
        header.addView(statusText);

        root.addView(header);

        // Navigation tab bar
        LinearLayout navBar = new LinearLayout(this);
        navBar.setOrientation(LinearLayout.HORIZONTAL);
        navBar.setBackgroundColor(0xff1e293b);
        navBar.setPadding(dp(8), dp(0), dp(8), dp(8));

        Button btnInbox = createTabButton("Inbox", () -> showTab(Tab.INBOX));
        Button btnCompose = createTabButton("Compose", () -> showTab(Tab.COMPOSE));
        Button btnContacts = createTabButton("Contacts", () -> showTab(Tab.CONTACTS));
        Button btnId = createTabButton("Identity", () -> showTab(Tab.IDENTITY));

        navBar.addView(btnInbox, new LinearLayout.LayoutParams(0, dp(40), 1f));
        navBar.addView(btnCompose, new LinearLayout.LayoutParams(0, dp(40), 1f));
        navBar.addView(btnContacts, new LinearLayout.LayoutParams(0, dp(40), 1f));
        navBar.addView(btnId, new LinearLayout.LayoutParams(0, dp(40), 1f));

        root.addView(navBar);

        // Scrollable content area
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);

        contentArea = new LinearLayout(this);
        contentArea.setOrientation(LinearLayout.VERTICAL);
        contentArea.setPadding(dp(16), dp(16), dp(16), dp(16));

        scroll.addView(contentArea, new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        root.addView(scroll, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        setContentView(root);
    }

    private Button createTabButton(String text, Runnable action) {
        Button btn = new Button(this);
        btn.setText(text);
        btn.setTextColor(0xfff8fafc);
        btn.setBackgroundColor(0xff334155);
        btn.setTextSize(13);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(38), 1f);
        lp.setMargins(dp(2), dp(2), dp(2), dp(2));
        btn.setLayoutParams(lp);
        btn.setOnClickListener(v -> action.run());
        return btn;
    }

    private void showTab(Tab tab) {
        currentTab = tab;
        contentArea.removeAllViews();

        switch (tab) {
            case INBOX:
                renderInbox();
                break;
            case COMPOSE:
                renderCompose();
                break;
            case CONTACTS:
                renderContacts();
                break;
            case IDENTITY:
                renderIdentity();
                break;
        }
    }

    private boolean showRequestsTier = false;

    private View createPinningBanner() {
        TextView banner = new TextView(this);
        banner.setTextSize(12);
        banner.setPadding(dp(12), dp(8), dp(12), dp(8));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 0, 0, dp(12));
        banner.setLayoutParams(lp);

        String pinnedKey = mailbox.getPinnedServerKey(spoolHost);
        if (pinnedKey != null) {
            String fp = SmolCrypto.formatShortFingerprint(pinnedKey);
            banner.setText("🔒 Pinned Spool: " + spoolHost + "\nKey Fingerprint: " + fp);
            banner.setTextColor(0xff4ade80); // Green-400
            banner.setBackgroundColor(0xff064e3b); // Emerald-900
        } else {
            banner.setText("⚠️ Unpinned Spool: " + spoolHost + "\nServer key not verified. Pin operator key before REGISTER/FETCH (§4, §8).");
            banner.setTextColor(0xfffcd34d); // Amber-300
            banner.setBackgroundColor(0xff78350f); // Amber-900
        }
        return banner;
    }

    public void renderInbox() {
        contentArea.addView(createPinningBanner());

        // Tier toggle (Main Inbox vs Requests)
        LinearLayout tierBar = new LinearLayout(this);
        tierBar.setOrientation(LinearLayout.HORIZONTAL);
        tierBar.setPadding(0, 0, 0, dp(12));

        Button btnMain = new Button(this);
        btnMain.setText("Main Inbox");
        btnMain.setTextSize(12);
        btnMain.setTextColor(showRequestsTier ? 0xff94a3b8 : 0xff0f172a);
        btnMain.setBackgroundColor(showRequestsTier ? 0xff1e293b : 0xff38bdf8);
        btnMain.setOnClickListener(v -> { showRequestsTier = false; renderInbox(); });
        tierBar.addView(btnMain, new LinearLayout.LayoutParams(0, dp(36), 1f));

        Button btnReq = new Button(this);
        btnReq.setText("Requests (7-day)");
        btnReq.setTextSize(12);
        btnReq.setTextColor(showRequestsTier ? 0xff0f172a : 0xff94a3b8);
        btnReq.setBackgroundColor(showRequestsTier ? 0xff38bdf8 : 0xff1e293b);
        btnReq.setOnClickListener(v -> { showRequestsTier = true; renderInbox(); });
        tierBar.addView(btnReq, new LinearLayout.LayoutParams(0, dp(36), 1f));

        contentArea.addView(tierBar);

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView lbl = new TextView(this);
        lbl.setText(showRequestsTier ? "Pending Requests Tier" : "Accepted Inbox Tier");
        lbl.setTextSize(16);
        lbl.setTextColor(0xfff8fafc);
        lbl.setTypeface(null, android.graphics.Typeface.BOLD);
        topRow.addView(lbl, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        Button syncBtn = new Button(this);
        syncBtn.setText("Sync Spool");
        syncBtn.setTextColor(0xff0f172a);
        syncBtn.setBackgroundColor(0xff38bdf8);
        syncBtn.setOnClickListener(v -> syncSpool());
        topRow.addView(syncBtn);

        contentArea.addView(topRow);

        List<SmolMailbox.SavedMessage> messages = mailbox.listMessages(showRequestsTier);
        if (messages.isEmpty()) {
            TextView empty = new TextView(this);
            if (showRequestsTier) {
                empty.setText("\nNo pending requests.\nUnaccepted first-contact envelopes appear here and clear in 7 days (§6).");
            } else {
                empty.setText("\nNo messages in accepted inbox.\nTap 'Sync Spool' to check spool server at " + spoolHost + ":" + spoolPort);
            }
            empty.setTextColor(0xff94a3b8);
            empty.setGravity(Gravity.CENTER);
            contentArea.addView(empty);
            return;
        }

        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US);
        for (SmolMailbox.SavedMessage msg : messages) {
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setPadding(dp(12), dp(12), dp(12), dp(12));
            card.setBackgroundColor(0xff1e293b);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.setMargins(0, dp(8), 0, dp(4));
            card.setLayoutParams(lp);

            TextView subj = new TextView(this);
            subj.setText(msg.subject);
            subj.setTextSize(15);
            subj.setTextColor(0xfff8fafc);
            subj.setTypeface(null, android.graphics.Typeface.BOLD);
            card.addView(subj);

            TextView from = new TextView(this);
            from.setText("From: " + msg.senderAddress.substring(0, Math.min(16, msg.senderAddress.length())) + "…");
            from.setTextSize(12);
            from.setTextColor(0xff38bdf8);
            card.addView(from);

            TextView date = new TextView(this);
            date.setText(sdf.format(new Date(msg.timestamp * 1000L)));
            date.setTextSize(11);
            date.setTextColor(0xff64748b);
            card.addView(date);

            card.setOnClickListener(v -> showMessageDialog(msg));
            contentArea.addView(card);
        }
    }

    public void renderCompose() {
        contentArea.addView(createPinningBanner());

        TextView lblTo = new TextView(this);
        lblTo.setText("Recipient (Address e.g. user@host, contact alias, or 64-hex key):");
        lblTo.setTextColor(0xff94a3b8);
        contentArea.addView(lblTo);

        EditText editTo = new EditText(this);
        editTo.setHint("e.g. alice@smol.place or 8139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b394");
        editTo.setTextColor(0xfff8fafc);
        editTo.setBackgroundColor(0xff1e293b);
        editTo.setTextSize(13);
        contentArea.addView(editTo);

        // Address resolution status
        TextView resolutionStatus = new TextView(this);
        resolutionStatus.setText("Enter address or 64-character public key");
        resolutionStatus.setTextSize(11);
        resolutionStatus.setTextColor(0xff64748b);
        resolutionStatus.setPadding(dp(4), dp(4), dp(4), dp(4));
        contentArea.addView(resolutionStatus);

        editTo.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) {
                String input = s.toString().trim();
                if (input.isEmpty()) {
                    resolutionStatus.setText("Enter address or 64-character public key");
                    resolutionStatus.setTextColor(0xff64748b);
                    return;
                }
                SmolMailbox.ResolvedAddress res = mailbox.resolveAddress(input, spoolHost, spoolPort);
                if (res.isResolved) {
                    resolutionStatus.setText("✓ Resolved to " + res.pubKeyHex.substring(0, 16) + "… on " + res.host + ":" + res.port);
                    resolutionStatus.setTextColor(0xff4ade80); // Green
                } else {
                    resolutionStatus.setText("⚠ " + res.displayName);
                    resolutionStatus.setTextColor(0xfff87171); // Red
                }
            }
        });

        TextView lblSubj = new TextView(this);
        lblSubj.setText("\nSubject:");
        lblSubj.setTextColor(0xff94a3b8);
        contentArea.addView(lblSubj);

        EditText editSubj = new EditText(this);
        editSubj.setHint("Meeting at usual frequency");
        editSubj.setTextColor(0xfff8fafc);
        editSubj.setBackgroundColor(0xff1e293b);
        contentArea.addView(editSubj);

        TextView lblBody = new TextView(this);
        lblBody.setText("\nMessage Body:");
        lblBody.setTextColor(0xff94a3b8);
        contentArea.addView(lblBody);

        EditText editBody = new EditText(this);
        editBody.setHint("Write confidential smolmail message...");
        editBody.setTextColor(0xfff8fafc);
        editBody.setBackgroundColor(0xff1e293b);
        editBody.setMinLines(6);
        editBody.setGravity(Gravity.TOP);
        contentArea.addView(editBody);

        Button sendBtn = new Button(this);
        sendBtn.setText("Seal & Send to Spool");
        sendBtn.setTextColor(0xff0f172a);
        sendBtn.setBackgroundColor(0xff4ade80); // Green-400
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, dp(16), 0, 0);
        sendBtn.setLayoutParams(lp);

        sendBtn.setOnClickListener(v -> {
            String rawTo = editTo.getText().toString().trim();
            String subject = editSubj.getText().toString().trim();
            String body = editBody.getText().toString();

            SmolMailbox.ResolvedAddress res = mailbox.resolveAddress(rawTo, spoolHost, spoolPort);
            if (!res.isResolved || res.pubKeyHex == null || res.pubKeyHex.length() != 64) {
                Toast.makeText(this, "Could not resolve recipient address to 64-hex public key", Toast.LENGTH_SHORT).show();
                return;
            }

            sendMessage(res.pubKeyHex, subject, body, res.host, res.port);
        });

        contentArea.addView(sendBtn);
    }

    public void renderIdentity() {
        TextView lbl = new TextView(this);
        lbl.setText("Sovereign Identity Keypair (smolmail/1)");
        lbl.setTextSize(16);
        lbl.setTextColor(0xfff8fafc);
        lbl.setTypeface(null, android.graphics.Typeface.BOLD);
        contentArea.addView(lbl);

        TextView lblAddr = new TextView(this);
        lblAddr.setText("\nYour Smolmail Address (Ed25519 Public Key):");
        lblAddr.setTextColor(0xff94a3b8);
        contentArea.addView(lblAddr);

        TextView txtAddr = new TextView(this);
        txtAddr.setText(myIdentity != null ? myIdentity.address : "No identity");
        txtAddr.setTextColor(0xff38bdf8);
        txtAddr.setTextSize(12);
        txtAddr.setBackgroundColor(0xff1e293b);
        txtAddr.setPadding(dp(8), dp(8), dp(8), dp(8));
        contentArea.addView(txtAddr);

        Button copyBtn = new Button(this);
        copyBtn.setText("Copy Address to Clipboard");
        copyBtn.setTextColor(0xfff8fafc);
        copyBtn.setBackgroundColor(0xff334155);
        copyBtn.setOnClickListener(v -> {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("smolmail-address", myIdentity.address));
            Toast.makeText(this, "Address copied to clipboard", Toast.LENGTH_SHORT).show();
        });
        contentArea.addView(copyBtn);

        // 32-Byte Master Seed Backup Section
        TextView lblSeed = new TextView(this);
        lblSeed.setText("\nMaster Seed (32-byte secret backup):");
        lblSeed.setTextColor(0xff94a3b8);
        contentArea.addView(lblSeed);

        String seedHex;
        try {
            seedHex = mailbox.exportMasterSeedHex();
        } catch (Exception e) {
            seedHex = myIdentity != null ? SmolCrypto.bytesToHex(myIdentity.masterSeed) : "";
        }

        TextView txtSeed = new TextView(this);
        txtSeed.setText(seedHex != null ? seedHex : "Not available");
        txtSeed.setTextColor(0xfff59e0b); // Amber-500
        txtSeed.setTextSize(11);
        txtSeed.setBackgroundColor(0xff1e293b);
        txtSeed.setPadding(dp(8), dp(8), dp(8), dp(8));
        contentArea.addView(txtSeed);

        TextView seedNote = new TextView(this);
        seedNote.setText("One 32-byte seed generates everything. Back up these bytes to restore your identity across kirakira, gsmol, or fumi.");
        seedNote.setTextSize(11);
        seedNote.setTextColor(0xff64748b);
        contentArea.addView(seedNote);

        final String currentSeedHex = seedHex;
        Button copySeedBtn = new Button(this);
        copySeedBtn.setText("Copy Master Seed");
        copySeedBtn.setTextColor(0xfff8fafc);
        copySeedBtn.setBackgroundColor(0xff334155);
        copySeedBtn.setOnClickListener(v -> {
            if (currentSeedHex != null) {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                cm.setPrimaryClip(ClipData.newPlainText("smolmail-seed", currentSeedHex));
                Toast.makeText(this, "Master seed copied! Keep it secret.", Toast.LENGTH_SHORT).show();
            }
        });
        contentArea.addView(copySeedBtn);

        // Identity Generator & Import
        TextView lblGen = new TextView(this);
        lblGen.setText("\nIdentity Management:");
        lblGen.setTextColor(0xfff8fafc);
        lblGen.setTypeface(null, android.graphics.Typeface.BOLD);
        contentArea.addView(lblGen);

        Button genNewBtn = new Button(this);
        genNewBtn.setText("Generate New Identity");
        genNewBtn.setTextColor(0xff0f172a);
        genNewBtn.setBackgroundColor(0xff38bdf8);
        genNewBtn.setOnClickListener(v -> {
            new AlertDialog.Builder(this)
                .setTitle("Generate New Identity?")
                .setMessage("This will create a new 32-byte master seed. Ensure you have backed up your current seed first!")
                .setPositiveButton("Generate", (dialog, which) -> {
                    try {
                        myIdentity = mailbox.generateNewIdentity();
                        renderIdentity();
                        Toast.makeText(this, "Generated fresh smolmail identity!", Toast.LENGTH_SHORT).show();
                    } catch (Exception e) {
                        Toast.makeText(this, "Generation failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
                    }
                })
                .setNegativeButton("Cancel", null)
                .show();
        });
        contentArea.addView(genNewBtn);

        TextView lblImport = new TextView(this);
        lblImport.setText("\nImport Identity from 32-Byte Hex Seed:");
        lblImport.setTextColor(0xff94a3b8);
        contentArea.addView(lblImport);

        EditText editImportSeed = new EditText(this);
        editImportSeed.setHint("Paste 64-character hex master seed");
        editImportSeed.setTextColor(0xfff8fafc);
        editImportSeed.setBackgroundColor(0xff1e293b);
        editImportSeed.setTextSize(12);
        contentArea.addView(editImportSeed);

        Button importBtn = new Button(this);
        importBtn.setText("Import Master Seed");
        importBtn.setTextColor(0xfff8fafc);
        importBtn.setBackgroundColor(0xff334155);
        importBtn.setOnClickListener(v -> {
            String hex = editImportSeed.getText().toString().trim();
            if (hex.length() != 64) {
                Toast.makeText(this, "Seed must be exactly 64 hex characters (32 bytes)", Toast.LENGTH_SHORT).show();
                return;
            }
            try {
                myIdentity = mailbox.importIdentity(hex);
                renderIdentity();
                Toast.makeText(this, "Successfully imported smolmail identity!", Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "Import failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
            }
        });
        contentArea.addView(importBtn);

    }

    private void renderContacts() {
        TextView title = new TextView(this);
        title.setText("Contacts & Servers");
        title.setTextSize(16);
        title.setTextColor(0xfff8fafc);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        contentArea.addView(title);

        TextView serverLabel = new TextView(this);
        serverLabel.setText("\nDefault Spool Server");
        serverLabel.setTextColor(0xff94a3b8);
        contentArea.addView(serverLabel);

        EditText editHost = new EditText(this);
        editHost.setHint("Server host");
        editHost.setText(spoolHost);
        editHost.setTextColor(0xfff8fafc);
        editHost.setBackgroundColor(0xff1e293b);
        contentArea.addView(editHost);

        EditText editPort = new EditText(this);
        editPort.setHint("Server port");
        editPort.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
        editPort.setText(String.valueOf(spoolPort));
        editPort.setTextColor(0xfff8fafc);
        editPort.setBackgroundColor(0xff1e293b);
        contentArea.addView(editPort);

        Button saveConfigBtn = new Button(this);
        saveConfigBtn.setText("Save Default Server");
        saveConfigBtn.setTextColor(0xfff8fafc);
        saveConfigBtn.setBackgroundColor(0xff334155);
        saveConfigBtn.setOnClickListener(v -> {
            String host = editHost.getText().toString().trim();
            int port;
            try {
                port = Integer.parseInt(editPort.getText().toString().trim());
            } catch (NumberFormatException e) {
                Toast.makeText(this, "Server port must be a number from 1 to 65535", Toast.LENGTH_SHORT).show();
                return;
            }
            if (!isValidHost(host) || port < 1 || port > 65535) {
                Toast.makeText(this, "Enter a valid server host and port (1-65535)", Toast.LENGTH_SHORT).show();
                return;
            }
            spoolHost = host;
            spoolPort = port;
            getSharedPreferences(SETTINGS_FILE, MODE_PRIVATE).edit()
                .putString("spool_host", spoolHost)
                .putInt("spool_port", spoolPort)
                .apply();
            renderContacts();
            Toast.makeText(this, "Saved default server " + spoolHost + ":" + spoolPort, Toast.LENGTH_SHORT).show();
        });
        contentArea.addView(saveConfigBtn);

        // Server Key Pinning Management (SPEC §4, §8)
        TextView lblPin = new TextView(this);
        lblPin.setText("\nServer Operator Key Pinning (§4, §8):");
        lblPin.setTextColor(0xfff8fafc);
        lblPin.setTypeface(null, android.graphics.Typeface.BOLD);
        contentArea.addView(lblPin);

        String currentPin = mailbox.getPinnedServerKey(spoolHost);
        TextView txtPinStatus = new TextView(this);
        if (currentPin != null) {
            txtPinStatus.setText("Status: PINNED\nKey: " + currentPin + "\nFingerprint: " + SmolCrypto.formatShortFingerprint(currentPin));
            txtPinStatus.setTextColor(0xff4ade80);
        } else {
            txtPinStatus.setText("Status: UNPINNED\nWarning: Connections to " + spoolHost + " are unverified.");
            txtPinStatus.setTextColor(0xfffcd34d);
        }
        txtPinStatus.setTextSize(11);
        txtPinStatus.setBackgroundColor(0xff1e293b);
        txtPinStatus.setPadding(dp(8), dp(8), dp(8), dp(8));
        contentArea.addView(txtPinStatus);

        Button pinSmolPlaceBtn = new Button(this);
        pinSmolPlaceBtn.setText("Pin smol.place Default Key (po3c xpzj rt73 dypt 2rpl)");
        pinSmolPlaceBtn.setTextColor(0xff0f172a);
        pinSmolPlaceBtn.setBackgroundColor(0xff38bdf8);
        pinSmolPlaceBtn.setOnClickListener(v -> {
            try {
                mailbox.pinServer(SmolMailbox.DEFAULT_SERVER_HOST, SmolMailbox.DEFAULT_SERVER_KEY);
                spoolHost = SmolMailbox.DEFAULT_SERVER_HOST;
                getSharedPreferences(SETTINGS_FILE, MODE_PRIVATE).edit()
                    .putString("spool_host", spoolHost)
                    .apply();
                renderContacts();
                Toast.makeText(this, "Pinned smol.place key successfully!", Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "Pinning failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
            }
        });
        contentArea.addView(pinSmolPlaceBtn);

        EditText editCustomPin = new EditText(this);
        editCustomPin.setHint("Paste operator Base32 static key");
        editCustomPin.setTextColor(0xfff8fafc);
        editCustomPin.setBackgroundColor(0xff1e293b);
        editCustomPin.setTextSize(12);
        contentArea.addView(editCustomPin);

        Button pinCustomBtn = new Button(this);
        pinCustomBtn.setText("Pin Custom Server Key");
        pinCustomBtn.setTextColor(0xfff8fafc);
        pinCustomBtn.setBackgroundColor(0xff334155);
        pinCustomBtn.setOnClickListener(v -> {
            String key = editCustomPin.getText().toString().trim();
            if (key.length() < 32) {
                Toast.makeText(this, "Please enter valid operator key", Toast.LENGTH_SHORT).show();
                return;
            }
            try {
                mailbox.pinServer(spoolHost, key);
                renderContacts();
                Toast.makeText(this, "Pinned operator key for " + spoolHost, Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "Pinning failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
            }
        });
        contentArea.addView(pinCustomBtn);

        TextView contactsLabel = new TextView(this);
        contactsLabel.setText("\nSaved Contacts");
        contactsLabel.setTextColor(0xfff8fafc);
        contactsLabel.setTypeface(null, android.graphics.Typeface.BOLD);
        contentArea.addView(contactsLabel);

        List<SmolMailbox.Contact> contacts = mailbox.listContacts();
        if (contacts.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("No saved contacts. Add aliases to compose by name.");
            empty.setTextColor(0xff64748b);
            contentArea.addView(empty);
        }
        for (SmolMailbox.Contact contact : contacts) {
            String contactHost = contact.host.isEmpty() ? spoolHost : contact.host;
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setPadding(dp(8), dp(6), dp(8), dp(6));
            row.setBackgroundColor(0xff1e293b);
            LinearLayout.LayoutParams rowParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rowParams.setMargins(0, dp(4), 0, dp(4));
            row.setLayoutParams(rowParams);

            TextView info = new TextView(this);
            info.setText(contact.name + "\n" + contact.addressHex + "\n" + contactHost + ":" + contact.port);
            info.setTextColor(0xff38bdf8);
            info.setTextSize(12);
            row.addView(info, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            Button delete = new Button(this);
            delete.setText("Delete");
            delete.setTextSize(11);
            delete.setTextColor(0xfff87171);
            delete.setBackgroundColor(0xff334155);
            delete.setOnClickListener(v -> {
                try {
                    mailbox.deleteContact(contact.name);
                    renderContacts();
                } catch (Exception e) {
                    Toast.makeText(this, "Delete error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                }
            });
            row.addView(delete);
            contentArea.addView(row);
        }

        TextView addLabel = new TextView(this);
        addLabel.setText("\nAdd or Update Contact");
        addLabel.setTextColor(0xff94a3b8);
        contentArea.addView(addLabel);

        EditText editName = new EditText(this);
        editName.setHint("Contact name or alias");
        editName.setTextColor(0xfff8fafc);
        editName.setBackgroundColor(0xff1e293b);
        contentArea.addView(editName);

        EditText editKey = new EditText(this);
        editKey.setHint("64-hex Ed25519 public key");
        editKey.setTextColor(0xfff8fafc);
        editKey.setBackgroundColor(0xff1e293b);
        contentArea.addView(editKey);

        EditText editContactHost = new EditText(this);
        editContactHost.setHint("Contact's spool host");
        editContactHost.setText(spoolHost);
        editContactHost.setTextColor(0xfff8fafc);
        editContactHost.setBackgroundColor(0xff1e293b);
        contentArea.addView(editContactHost);

        EditText editContactPort = new EditText(this);
        editContactPort.setHint("Contact's spool port");
        editContactPort.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
        editContactPort.setText(String.valueOf(spoolPort));
        editContactPort.setTextColor(0xfff8fafc);
        editContactPort.setBackgroundColor(0xff1e293b);
        contentArea.addView(editContactPort);

        Button saveContactBtn = new Button(this);
        saveContactBtn.setText("Save Contact");
        saveContactBtn.setTextColor(0xfff8fafc);
        saveContactBtn.setBackgroundColor(0xff334155);
        saveContactBtn.setOnClickListener(v -> {
            String name = editName.getText().toString().trim();
            String key = editKey.getText().toString().trim();
            String host = editContactHost.getText().toString().trim();
            int port;
            try {
                port = Integer.parseInt(editContactPort.getText().toString().trim());
            } catch (NumberFormatException e) {
                Toast.makeText(this, "Contact server port must be a number from 1 to 65535", Toast.LENGTH_SHORT).show();
                return;
            }
            if (name.isEmpty() || name.contains("\t") || name.contains("\n")
                || !key.matches("[0-9a-fA-F]{64}") || !isValidHost(host)
                || port < 1 || port > 65535) {
                Toast.makeText(this, "Enter a name, 64-hex key, and valid contact server", Toast.LENGTH_SHORT).show();
                return;
            }
            try {
                mailbox.saveContact(name, key, host, port);
                renderContacts();
                Toast.makeText(this, "Saved contact: " + name, Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "Save error: " + e.getMessage(), Toast.LENGTH_LONG).show();
            }
        });
        contentArea.addView(saveContactBtn);
    }

    private boolean isValidHost(String host) {
        return host != null && !host.isEmpty() && host.length() <= 253
            && host.matches("[A-Za-z0-9.:%-]+");
    }

    public void syncSpool() {
        statusText.setText("Connecting...");
        worker.execute(() -> {
            SmolProtocol proto = new SmolProtocol(spoolHost, spoolPort);
            try {
                proto.connect(5000);
                boolean authed = proto.authenticate(myIdentity);
                if (!authed) {
                    throw new SmolCrypto.SmolmailException("Server rejected Ed25519 authentication: signature or key mismatch");
                }

                List<SmolProtocol.SpoolEntry> entries = proto.list();
                int fetchedCount = 0;

                for (SmolProtocol.SpoolEntry entry : entries) {
                    byte[] rawEnv = proto.recv(entry.id);
                    SmolCrypto.OpenedMessage opened = SmolCrypto.openEnvelope(rawEnv, myIdentity.masterSeed);
                    mailbox.saveMessage(entry.id, opened);
                    proto.delete(entry.id);
                    fetchedCount++;
                }

                proto.quit();
                final int count = fetchedCount;
                main.post(() -> {
                    statusText.setText("Ready (" + count + " new)");
                    Toast.makeText(MainActivity.this, "Synced " + count + " messages from spool", Toast.LENGTH_SHORT).show();
                    if (currentTab == Tab.INBOX) renderInbox();
                });
            } catch (Exception e) {
                proto.quit();
                main.post(() -> {
                    statusText.setText("Sync failed");
                    Toast.makeText(MainActivity.this, "Sync error: " + e.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    public void sendMessage(String toHex, String subject, String body) {
        sendMessage(toHex, subject, body, spoolHost, spoolPort);
    }

    public void sendMessage(String toHex, String subject, String body, String targetHost, int targetPort) {
        statusText.setText("Sealing envelope...");
        worker.execute(() -> {
            try {
                byte[] recip = SmolCrypto.hexToBytes(toHex);
                String fullMsg = "---\nSubject: " + subject + "\n---\n" + body;
                byte[] sealedEnv = SmolCrypto.seal(recip, myIdentity.masterSeed, fullMsg.getBytes(StandardCharsets.UTF_8), null);

                SmolProtocol proto = new SmolProtocol(targetHost, targetPort);
                proto.connect(5000);
                String envId = proto.sendEnvelope(toHex, sealedEnv);
                proto.quit();

                main.post(() -> {
                    statusText.setText("Message dispatched");
                    Toast.makeText(MainActivity.this, "Envelope delivered to spool (" + targetHost + ")! ID: " + envId, Toast.LENGTH_LONG).show();
                    showTab(Tab.INBOX);
                });
            } catch (Exception e) {
                main.post(() -> {
                    statusText.setText("Send failed");
                    Toast.makeText(MainActivity.this, "Send error: " + e.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void showMessageDialog(SmolMailbox.SavedMessage msg) {
        AlertDialog.Builder b = new AlertDialog.Builder(this);
        b.setTitle(msg.subject);
        boolean isAccepted = mailbox.isCorrespondentAccepted(msg.senderAddress);
        String details = "From: " + msg.senderAddress + "\n" +
                         "Signature: Verified (RFC 8032 Ed25519)\n" +
                         "Tier: " + (isAccepted ? "Accepted Inbox" : "Requests Tier (7-day spool)") + "\n\n" +
                         msg.body;
        b.setMessage(details);
        b.setPositiveButton("Close", null);
        if (!isAccepted) {
            b.setNeutralButton("Accept Sender", (dialog, which) -> {
                try {
                    mailbox.acceptCorrespondent(msg.senderAddress);
                    Toast.makeText(this, "Accepted correspondent! Future messages route to Inbox.", Toast.LENGTH_SHORT).show();
                    renderInbox();
                } catch (Exception ignored) {}
            });
        } else {
            b.setNeutralButton("Save Contact", (dialog, which) -> {
                showAddContactDialog(msg.senderAddress);
            });
        }
        b.setNegativeButton("Delete", (dialog, which) -> {
            mailbox.deleteMessage(msg.id);
            renderInbox();
        });
        b.show();
    }

    private void showAddContactDialog(String addressHex) {
        EditText input = new EditText(this);
        input.setHint("Alias or Contact Name");
        new AlertDialog.Builder(this)
            .setTitle("Add Contact")
            .setMessage("Save " + addressHex.substring(0, 16) + "… to contacts:")
            .setView(input)
            .setPositiveButton("Save", (d, w) -> {
                String name = input.getText().toString().trim();
                if (!name.isEmpty()) {
                    try {
                        mailbox.saveContact(name, addressHex, spoolHost, spoolPort);
                        Toast.makeText(this, "Saved contact: " + name, Toast.LENGTH_SHORT).show();
                    } catch (Exception e) {
                        Toast.makeText(this, "Save error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                    }
                }
            })
            .setNegativeButton("Cancel", null)
            .show();
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }
}
