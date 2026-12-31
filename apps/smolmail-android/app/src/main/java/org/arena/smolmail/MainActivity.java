package org.arena.smolmail;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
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
 */
public final class MainActivity extends Activity {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());

    private SmolMailbox mailbox;
    private SmolCrypto.Identity myIdentity;

    private String spoolHost = "127.0.0.1";
    private int spoolPort = 1984;

    private LinearLayout contentArea;
    private TextView statusText;

    private enum Tab { INBOX, COMPOSE, IDENTITY }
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
        Button btnId = createTabButton("Identity", () -> showTab(Tab.IDENTITY));

        navBar.addView(btnInbox, new LinearLayout.LayoutParams(0, dp(40), 1f));
        navBar.addView(btnCompose, new LinearLayout.LayoutParams(0, dp(40), 1f));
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
            case IDENTITY:
                renderIdentity();
                break;
        }
    }

    private void renderInbox() {
        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView lbl = new TextView(this);
        lbl.setText("Mailbox Spool");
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

        List<SmolMailbox.SavedMessage> messages = mailbox.listMessages();
        if (messages.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("\nNo messages in local mailbox.\nTap 'Sync Spool' to check spool server at " + spoolHost + ":" + spoolPort);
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

    private void renderCompose() {
        TextView lblTo = new TextView(this);
        lblTo.setText("Recipient Smolmail Address (32-byte hex):");
        lblTo.setTextColor(0xff94a3b8);
        contentArea.addView(lblTo);

        EditText editTo = new EditText(this);
        editTo.setHint("e.g. 8139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b394");
        editTo.setTextColor(0xfff8fafc);
        editTo.setBackgroundColor(0xff1e293b);
        editTo.setTextSize(13);
        contentArea.addView(editTo);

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
            String toHex = editTo.getText().toString().trim();
            String subject = editSubj.getText().toString().trim();
            String body = editBody.getText().toString();

            if (toHex.length() != 64) {
                Toast.makeText(this, "Recipient address must be exactly 64 hex characters (32 bytes)", Toast.LENGTH_SHORT).show();
                return;
            }

            sendMessage(toHex, subject, body);
        });

        contentArea.addView(sendBtn);
    }

    private void renderIdentity() {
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

        TextView lblSpool = new TextView(this);
        lblSpool.setText("\nSpool Server Settings:");
        lblSpool.setTextColor(0xff94a3b8);
        contentArea.addView(lblSpool);

        EditText editHost = new EditText(this);
        editHost.setText(spoolHost);
        editHost.setTextColor(0xfff8fafc);
        editHost.setBackgroundColor(0xff1e293b);
        contentArea.addView(editHost);

        EditText editPort = new EditText(this);
        editPort.setText(String.valueOf(spoolPort));
        editPort.setTextColor(0xfff8fafc);
        editPort.setBackgroundColor(0xff1e293b);
        contentArea.addView(editPort);

        Button saveConfigBtn = new Button(this);
        saveConfigBtn.setText("Update Server Host & Port");
        saveConfigBtn.setTextColor(0xfff8fafc);
        saveConfigBtn.setBackgroundColor(0xff334155);
        saveConfigBtn.setOnClickListener(v -> {
            spoolHost = editHost.getText().toString().trim();
            try {
                spoolPort = Integer.parseInt(editPort.getText().toString().trim());
                Toast.makeText(this, "Updated spool target to " + spoolHost + ":" + spoolPort, Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "Invalid port number", Toast.LENGTH_SHORT).show();
            }
        });
        contentArea.addView(saveConfigBtn);
    }

    private void syncSpool() {
        statusText.setText("Connecting...");
        worker.execute(() -> {
            SmolProtocol proto = new SmolProtocol(spoolHost, spoolPort);
            try {
                proto.connect(5000);
                boolean authed = proto.authenticate(myIdentity);
                if (!authed) {
                    throw new SmolCrypto.SmolmailException("Server rejected Ed25519 authentication");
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

    private void sendMessage(String toHex, String subject, String body) {
        statusText.setText("Sealing envelope...");
        worker.execute(() -> {
            try {
                byte[] recip = SmolCrypto.hexToBytes(toHex);
                String fullMsg = "---\nSubject: " + subject + "\n---\n" + body;
                byte[] sealedEnv = SmolCrypto.seal(recip, myIdentity.masterSeed, fullMsg.getBytes(StandardCharsets.UTF_8), null);

                SmolProtocol proto = new SmolProtocol(spoolHost, spoolPort);
                proto.connect(5000);
                String envId = proto.sendEnvelope(toHex, sealedEnv);
                proto.quit();

                main.post(() -> {
                    statusText.setText("Message dispatched");
                    Toast.makeText(MainActivity.this, "Envelope delivered to spool! ID: " + envId, Toast.LENGTH_LONG).show();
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
        String details = "From: " + msg.senderAddress + "\n" +
                         "Signature: Verified (Ed25519)\n\n" +
                         msg.body;
        b.setMessage(details);
        b.setPositiveButton("Close", null);
        b.setNegativeButton("Delete", (dialog, which) -> {
            mailbox.deleteMessage(msg.id);
            renderInbox();
        });
        b.show();
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }
}
