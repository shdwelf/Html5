package org.arena.smolmail;

import android.content.Context;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Local mailbox manager and envelope persistence for Smolmail Android.
 */
public final class SmolMailbox {
    private final File baseDir;
    private final File seedFile;
    private final File messagesDir;

    public static class SavedMessage {
        public final String id;
        public final String senderAddress;
        public final long timestamp;
        public final String subject;
        public final String body;
        public boolean read;

        public SavedMessage(String id, String senderAddress, long timestamp, String subject, String body, boolean read) {
            this.id = id;
            this.senderAddress = senderAddress;
            this.timestamp = timestamp;
            this.subject = subject;
            this.body = body;
            this.read = read;
        }
    }

    public SmolMailbox(Context context) {
        this.baseDir = context.getFilesDir();
        this.seedFile = new File(baseDir, "smolmail_seed.bin");
        this.messagesDir = new File(baseDir, "inbox");
        this.messagesDir.mkdirs();
    }

    public SmolCrypto.Identity loadOrCreateIdentity() throws SmolCrypto.SmolmailException, IOException {
        if (seedFile.exists() && seedFile.length() == 32) {
            byte[] seed = new byte[32];
            try (FileInputStream fis = new FileInputStream(seedFile)) {
                fis.read(seed);
            }
            return SmolCrypto.generateIdentity(seed);
        }

        SmolCrypto.Identity id = SmolCrypto.generateIdentity(null);
        try (FileOutputStream fos = new FileOutputStream(seedFile)) {
            fos.write(id.masterSeed);
        }
        return id;
    }

    public void saveMessage(String id, SmolCrypto.OpenedMessage msg) throws IOException {
        File file = new File(messagesDir, id + ".msg");
        String subject = msg.headers.getOrDefault("subject", "(No Subject)");
        String serialized = msg.senderAddress + "\n" +
                           msg.timestamp + "\n" +
                           subject.replace("\n", " ") + "\n" +
                           msg.text;
        try (FileOutputStream fos = new FileOutputStream(file)) {
            fos.write(serialized.getBytes(StandardCharsets.UTF_8));
        }
    }

    public List<SavedMessage> listMessages() {
        File[] files = messagesDir.listFiles((dir, name) -> name.endsWith(".msg"));
        if (files == null) return Collections.emptyList();

        List<SavedMessage> list = new ArrayList<>();
        for (File f : files) {
            try (FileInputStream fis = new FileInputStream(f)) {
                byte[] data = new byte[(int) f.length()];
                fis.read(data);
                String content = new String(data, StandardCharsets.UTF_8);
                String[] lines = content.split("\n", 4);
                if (lines.length >= 4) {
                    String id = f.getName().replace(".msg", "");
                    String sender = lines[0];
                    long ts = Long.parseLong(lines[1]);
                    String subject = lines[2];
                    String body = lines[3];
                    list.add(new SavedMessage(id, sender, ts, subject, body, true));
                }
            } catch (Exception ignored) {}
        }

        Collections.sort(list, (a, b) -> Long.compare(b.timestamp, a.timestamp));
        return list;
    }

    public boolean deleteMessage(String id) {
        File f = new File(messagesDir, id + ".msg");
        return f.delete();
    }
}
